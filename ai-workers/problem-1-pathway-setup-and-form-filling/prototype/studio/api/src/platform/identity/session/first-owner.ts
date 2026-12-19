// PF-4bs part 4 (concept r3 §5; SA-6-10: the first user is granted the Owner role; AG-1-10: a single-use, expiring
// set-password invite sent by Mailer; AG-1-13: the seat check; AG-1-70: staff emails through the one send path): staging's
// first Owner. tools/first-owner.ts calls `firstOwner` once, run as the service's own image; the invitation's accept
// (session/service.ts) allows its inviter, `system:first-owner`, only under the same three conditions, under the firm's lock.
// Refused: in production; once any staff member of the firm has ever signed in; when the seat check refuses. `--resend`
// mails a new link: a new invitation (the open one revoked) while nobody has accepted it, else a new set-password link to
// the accepted Owner who has not set a password yet (the provider says FORCE_CHANGE_PASSWORD and holds the same address).
// The plain token and the code are only in the email; the tool prints neither (nor the address).
import type { Prisma, PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import type { MailPort } from "../../../../../ports/mail.ts";
import { auditEvent } from "../../audit/audit-event.ts";
import { seatLimitOf, seatsUsed } from "../../entitlements/limits.ts";
import { firmScope, withFirm } from "../../firm-scope.ts";
import { mailIn, mailReady } from "../../messages/send/mail.ts";
import { emailOf } from "../service.ts";
import { lockFirm, txClock, FIRM_TX, busyOnLockTimeout, roomForProvider } from "./firm-lock.ts";
import { publicLink } from "./links.ts";
import { SYSTEM_REPLY_TO } from "./mail.ts";
import type { IdentityAdminPort } from "./provider.ts";

type Tx = Prisma.TransactionClient;
export const FIRST_OWNER = "system:first-owner";
/** The audit detail's words (concept §5: staging's firm is Sample-seeded, so "Firm created" would be false). */
export const FIRST_OWNER_WORDS = "Staging first Owner (one-off task)";
export type FirstOwnerRefusal = "production" | "signed_in" | "no_seat";
export const FIRST_OWNER_REFUSED: Record<FirstOwnerRefusal, string> = {
  production: "Refused: the first-Owner tool never runs in production.",
  signed_in: "Refused: a staff member of this firm has already signed in, so its Owners invite people themselves.",
  no_seat: "Refused: the firm's plan has no free seat (active, suspended and invited people count).",
};

/** The three conditions, read in the caller's transaction (which holds the firm's row lock). `adding`: seats this step adds
 *  (1 for a new invitation; 0 at accept, where the invitation already holds its seat). */
export async function firstOwnerRefusal(tx: Tx, firmId: string, environment: string, adding: 0 | 1, now: () => number = Date.now): Promise<FirstOwnerRefusal | null> {
  if (environment === "production") return "production";
  if (await tx.platformStaff.findFirst({ where: firmScope(firmId, { lastSignInAt: { not: null } }), select: { id: true } })) return "signed_in";
  const { limit } = await seatLimitOf(tx, firmId, now), used = await seatsUsed(tx, firmId);
  if (limit !== null && used + adding > limit) return "no_seat";
  return null;
}

export type FirstOwnerDeps = { db: PrismaClient; mail: MailPort; admin: IdentityAdminPort; environment: string; now?: () => number; env?: NodeJS.ProcessEnv };
export type FirstOwnerArgs = { firm: string; email: string; name?: string | null; resend?: boolean };
export type FirstOwnerResult =
  | { ok: true; sent: "invitation" | "set-password-link"; invitationId?: string; held: boolean }
  | { ok: false; refused: FirstOwnerRefusal | "no_firm" | "bad_email" | "nothing_to_resend" | "already_invited" | "address_differs" | "password_set" | "no_account" | "not_owner" | "bad_name"; words: string };

const refusal = (refused: Exclude<FirstOwnerResult, { ok: true }>["refused"], words: string): FirstOwnerResult => ({ ok: false, refused, words });

/** Writes one Owner invitation (72 hours, `invited_by = system:first-owner`) and mails its absolute link, or with `resend`
 *  a new link; every refusal changes nothing. */
export async function firstOwner(d: FirstOwnerDeps, a: FirstOwnerArgs): Promise<FirstOwnerResult> {
  const now = d.now ?? Date.now;
  if (d.environment === "production") return refusal("production", FIRST_OWNER_REFUSED.production);
  let email: string;
  try { email = emailOf(a.email); } catch { return refusal("bad_email", "Refused: that is not an email address."); }
  const firmId = (await d.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${a.firm}) as f`)[0]?.f ?? null;
  if (!firmId) return refusal("no_firm", "Refused: no firm has that key.");
  if (a.name != null && /[\u0000-\u001f\u007f]/.test(a.name)) return refusal("bad_name", "Refused: the name holds a line break or another control character.");
  const link = (path: string) => publicLink(path, d.env ?? process.env, d.environment);
  link("/");   // no public address in production: refused before anything is written
  await mailReady(d.mail, firmId);
  return withFirm(firmId, async () => {
    let dispatch = async () => {};
    const out = await d.db.$transaction(async (tx) => txClock(async (): Promise<FirstOwnerResult> => {
      await lockFirm(tx, firmId);
      const firm = await tx.platformFirm.findFirstOrThrow({ where: { id: firmId }, select: { key: true, operatingName: true } });
      const why = await firstOwnerRefusal(tx, firmId, d.environment, 0, now);
      if (why) return refusal(why, FIRST_OWNER_REFUSED[why]);
      const open = await tx.$queryRaw<{ id: string }[]>`select id from platform_invitation where firm_id = ${firmId}::uuid and email = ${email} and invited_by = ${FIRST_OWNER} and accepted_at is null and revoked_at is null and expires_at > now() for update`;
      const staff = await tx.platformStaff.findFirst({ where: firmScope(firmId, { email }), select: { id: true, status: true, identitySubject: true, email: true } });
      if (a.resend && staff) {
        // Only the Owner the first-owner invitation made, still active (never another staff member's link).
        const owner = await tx.platformRoleGrant.findFirst({ where: firmScope(firmId, { staffId: staff.id, role: "OWNER" as const, endedAt: null }), select: { id: true } });
        if (staff.status !== "ACTIVE" || !owner) return refusal("not_owner", "Refused: --resend sends a set-password link only to an active Owner of this firm.");
        // The accepted Owner who has not set a password yet: a new set-password link (the address Cognito holds must be ours).
        const state = await (roomForProvider(tx), d.admin.passwordState({ staffId: staff.id, subject: staff.identitySubject, email: staff.email }));
        if (state.email === null) return refusal("no_account", "Refused: the sign-in provider holds no account for this person, so no set-password link can be sent.");
        if (state.email !== staff.email.toLowerCase()) return refusal("address_differs", "Refused: the sign-in account holds another address than the staff record.");
        if (!state.pending) return refusal("password_set", "Refused: this person has already set a password; they sign in, or use forgot password.");
        const hand = await d.admin.handOff(firm.key, staff.email);
        await auditEvent.record(tx, { firmId, actor: FIRST_OWNER, action: "platform.staff.set_password_link_sent", entity: "platform_staff", entityKey: staff.id, summary: "a new set-password link was sent (staging first Owner)", detail: { staffId: staff.id, why: FIRST_OWNER_WORDS }, before: null, after: { linkSent: true } });
        const m = await mailIn(d.mail, tx, setPasswordMail(firmId, staff.id, staff.email, firm.operatingName, link(hand.url)));
        dispatch = m.dispatch;
        return { ok: true, sent: "set-password-link", held: m.held };
      }
      if (staff) return refusal("already_invited", "Refused: this person is already on the firm's staff.");
      if (open.length && !a.resend) return refusal("already_invited", "Refused: this person already has an open first-Owner invitation; use --resend.");
      if (!open.length && a.resend) return refusal("nothing_to_resend", "Refused: there is no open first-Owner invitation for this address to resend.");
      for (const o of open) await tx.$executeRaw`update platform_invitation set revoked_at = now() where id = ${o.id}::uuid`;
      const seat = await firstOwnerRefusal(tx, firmId, d.environment, 1, now);   // after the old one is revoked: its seat is free again
      if (seat) return refusal(seat, FIRST_OWNER_REFUSED[seat]);
      const token = randomBytes(32).toString("base64url"), hash = createHash("sha256").update(token).digest("hex"), name = a.name?.trim().slice(0, 120) || null;
      const [row] = await tx.$queryRaw<{ id: string; expires_at: Date }[]>`insert into platform_invitation (id, firm_id, email, roles, token_hash, invited_by, expires_at, display_name)
        values (gen_random_uuid(), ${firmId}::uuid, ${email}, ${["OWNER"]}::"PlatformRole"[], ${hash}, ${FIRST_OWNER}, now() + interval '72 hours', ${name}) returning id, expires_at`;
      await auditEvent.record(tx, { firmId, actor: FIRST_OWNER, action: open.length ? "platform.invitation.resent" : "platform.invitation.created", entity: "platform_invitation", entityKey: row.id,
        summary: `an Owner invitation was sent (${FIRST_OWNER_WORDS}; 72 hours)`, detail: { invitationId: row.id, roles: ["OWNER"], reason: FIRST_OWNER_WORDS, ...(open.length ? { replaces: open[0].id } : {}) }, before: null, after: { email, displayName: name, roles: ["OWNER"], expiresAt: new Date(row.expires_at).toISOString() } });
      const invite = link(`/invitation#t=${token}`);   // MAIL-LOOK: also the email's button
      const m = await mailIn(d.mail, tx, { firmId, to: email, replyTo: SYSTEM_REPLY_TO, class: "TRANSACTIONAL", templateKey: "identity.invitation", action: { label: "Open your invitation", url: invite }, subject: `You are invited to join ${firm.operatingName}`.replace(/[\r\n]+/g, " ").slice(0, 200),
        text: `${name ? `Hello ${name},\n\n` : ""}You are invited to join ${firm.operatingName} on Expat Ready as its Owner.\nOpen your invitation: ${invite}\nIt works for 72 hours. If you did not expect this, ignore this email.` });
      dispatch = m.dispatch;
      return { ok: true, sent: "invitation", invitationId: row.id, held: m.held };
    }), FIRM_TX).catch((e: unknown) => busyOnLockTimeout(e));
    if (out.ok) await dispatch();
    return out;
  });
}

/** The set-password email (AG-1-70: ours, through the one send path), shared by the staff door and the tool. */
export function setPasswordMail(firmId: string, staffId: string, to: string, firmName: string, url: string) {
  return { firmId, to, replyTo: SYSTEM_REPLY_TO, class: "TRANSACTIONAL" as const, templateKey: "identity.set_password_link", subject: `Set your password for ${firmName}`.replace(/[\r\n]+/g, " ").slice(0, 200),
    person: { kind: "STAFF" as const, id: staffId }, action: { label: "Set your password", url },   // MAIL-LOOK: the button
    text: `Set your password to sign in to ${firmName} on Expat Ready: ${url}\nThis link works for 60 minutes. If it has expired, ask your firm's Owner or Admin for a new one. If you did not expect this, ignore this email.` };
}
