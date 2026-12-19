// PF-117 part 1 (R1.117; SA-7-4, SA-7-5, SA-7-6, SA-7-15, SA-7-23; SA-12-28): the invite link for ExpatReady's own staff.
// * The email must be on an approved company domain: PF-115's staff.approved_email_domains, read through
//   PlatformSettingService.get; any other is a 422 naming the email (SA-7-6, SA-12-28).
// * One single-use link, valid INVITE_TTL_HOURS (deploy configuration, 72 by default, SA-7-5), sent by the platform's
//   account mail (PF-19p). Only the SHA-256 of its token is stored. A Resend voids the open link and sends a fresh one; an
//   open invite can be cancelled; reactivation sends a fresh one as for a new hire (SA-7-23). staff.ts makes those
//   changes (one transaction, one audit line each); this file issues the link and answers it.
// * The link leads to setting a password, then setting up the second step, on the local stand-in (PLATFORM_SYSTEM_IDENTITY
//   =local): the password as a scrypt hash (PF-4pa's parameters), never the password. With both done the link is used.
//   A used, replaced, cancelled or expired link is refused in words, and that refusal is a REFUSED line naming the person.
// * The staff list (SA-7-15): name, email, roles, status in words, last sign-in and countries; filters by status, role and
//   country; Deactivated hidden unless asked for.
// * The link's door (look, accept) opens only where the local stand-in is on (404 STAND_IN_OFF otherwise, as its sign-in).
// * Last sign-in reads the stand-in's sign-in lines only (/api/system/session/local); with Cognito it stays empty until
//   R1.5's callback writes its own line (review N3, breaker m6).
// Not here (part 2): the sign-in reading the stand-in's password, the domain check at sign-in, destroying the methods on
// deactivation. With Cognito the pool sends its own invite; that adapter's admin calls are R1.5's (held: AWS), so an
// invite on a Cognito server still records the link here and the person sets up through the pool (named, not built).
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { Db } from "../../core.ts";
import type { MailPort } from "../../../../ports/mail.ts";
import { ActivateBody } from "../client-identity/activation.ts";
import { LocalClientCredential, SCRYPT } from "../client-identity/credential.ts";
import { FIELD_ERROR_STATUS, parseInput, strict } from "../http/input.ts";
import { problem } from "../identity/keys.ts";
import { PlatformClock } from "../identity/port.ts";
import { PlatformSettingService } from "../platform-settings/service.ts";
import { SYSTEM_ROLES } from "./keys.ts";
import { SYSTEM_IDENTITY_PORT, SystemIdentity } from "./service.ts";
import { SystemLocalIdentity } from "./local.ts";

type Tx = Prisma.TransactionClient;
/** The messages feature's MESSAGES_MAIL (features/platform-messages.ts: the same Symbol.for key, PF-19p's platform account
 *  mail), named here so this file and the feature file import nothing of the messages feature (it starts its adapters on load). */
export const STAFF_INVITE_MAIL = Symbol.for("platform.MessagesMail");
export const STAFF_INVITE_CONFIG = Symbol.for("platform.StaffInviteConfig");
export type StaffInviteConfig = { ttlHours: number; appUrl: string; scrypt?: { N: number; r: number; p: number; keyLen: number; saltLen: number } };

/** SA-7-5: the link's validity, deploy configuration INVITE_TTL_HOURS (72 when unset). A whole number of hours, 1 to 720
 *  (the bounds Sample: no requirement gives them); anything else stops the start-up with its name. */
export function inviteTtlHours(env: NodeJS.ProcessEnv = process.env): number {
  const v = env.INVITE_TTL_HOURS?.trim();
  if (!v) return 72;
  const n = /^\d{1,4}$/.test(v) ? Number(v) : NaN;
  if (!(n >= 1 && n <= 720)) throw new Error(`INVITE_TTL_HOURS must be a whole number of hours from 1 to 720 (got ${JSON.stringify(v).slice(0, 40)})`);
  return n;
}
export const staffInviteConfigFromEnv = (env: NodeJS.ProcessEnv = process.env): StaffInviteConfig =>
  ({ ttlHours: inviteTtlHours(env), appUrl: (env.STUDIO_PUBLIC_URL ?? `http://localhost:${env.STUDIO_PORT ?? 4400}`).replace(/\/+$/, "") });

/** As PF-4pw's and PF-4pa's hashOf: the SHA-256 of the token's UTF-8 bytes, lower-case hex. */
export const inviteHashOf = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
/** 32 random bytes, base64url (43 characters). */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const newToken = () => randomBytes(32).toString("base64url");

/** The list's words for a person's state (SA-7-15). */
export const STAFF_STATUSES = ["Invited", "Invite expired", "Setup incomplete", "Active", "Deactivated"] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];
type InviteRow = { sentAt: Date; expiresAt: Date; passwordSetAt: Date | null; usedAt: Date | null; voidedAt: Date | null; cancelledAt: Date | null };
/** A person's status: Deactivated; else from their newest invite: open and in time (Invited, or Setup incomplete once the
 *  password is set), open and past its time (Invite expired), cancelled before setup (Setup incomplete: no way in until a
 *  Resend); used, or never invited (PF-4s's seeded staff), Active. */
export function statusOf(staff: { status: string }, newest: InviteRow | null, now: Date): StaffStatus {
  if (staff.status === "DEACTIVATED") return "Deactivated";
  if (!newest || newest.usedAt) return "Active";
  if (newest.cancelledAt || newest.voidedAt) return "Setup incomplete";
  if (now >= newest.expiresAt) return "Invite expired";
  return newest.passwordSetAt ? "Setup incomplete" : "Invited";
}

/** PF-4pa's password rule (12 to 256 characters, not only blanks, no lone surrogate), one copy. */
const OPTIONAL_PW_RULE = ActivateBody.shape.password.optional();
export const AcceptBody = strict({
  token: z.string().max(200),
  password: OPTIONAL_PW_RULE,
  secondStep: z.boolean().optional(),
});
export const LookBody = strict({ token: z.string().max(200) });
const ListQuery = z.strictObject({
  status: z.enum(STAFF_STATUSES).optional(),
  role: z.enum(Object.keys(SYSTEM_ROLES) as [string, ...string[]]).optional(),
  country: z.string().regex(/^[A-Za-z]{2}$/, "A two-letter country code, such as CA.").transform((c) => c.toUpperCase()).optional(),
  showDeactivated: z.enum(["true", "false"]).optional(),
});

/** As PF-4pa's activation: spaces and format marks ignored, case folded (a password that is the email, loosely). */
const loose = (v: string) => v.normalize("NFC").replace(/[\s\p{Cf}]/gu, "").toLowerCase();
const NOT_KNOWN = "This invite link is not one we know. Ask a Platform Owner to send you a new invite.";
const REFUSED_WORDS: Record<string, string> = {
  INVITE_USED: "This invite link has already been used. Sign in instead, or ask a Platform Owner for help.",
  INVITE_REPLACED: "A newer invite was sent to you, so this link no longer works. Use the link in the newest email.",
  INVITE_CANCELLED: "This invite was cancelled. Ask a Platform Owner if you still need access.",
  INVITE_EXPIRED: "This invite link has expired. Ask a Platform Owner to send it again.",
  STAFF_NOT_ACTIVE: "This ExpatReady staff account has been deactivated. Ask a Platform Owner.",
};

@Injectable()
export class StaffInvites {
  private readonly credential: LocalClientCredential;
  private readonly config: StaffInviteConfig;
  constructor(@Inject(Db) private readonly db: Db, @Inject(SystemIdentity) private readonly identity: SystemIdentity, @Inject(PlatformClock) private readonly clock: PlatformClock,
    @Optional() @Inject(PlatformSettingService) private readonly settings?: PlatformSettingService,
    @Optional() @Inject(STAFF_INVITE_MAIL) private readonly mail?: MailPort,
    @Optional() @Inject(STAFF_INVITE_CONFIG) config?: StaffInviteConfig,
    /** Review I3: the link's door sets the local stand-in's password, so it opens only where the stand-in is on. */
    @Optional() @Inject(SYSTEM_IDENTITY_PORT) private readonly port?: unknown) {
    this.config = config ?? staffInviteConfigFromEnv();
    this.credential = new LocalClientCredential(this.config.scrypt ?? SCRYPT);
  }

  /** SA-7-6, SA-12-28: the email's domain is one of the approved company domains (exactly; a subdomain is its own). */
  async mustBeApproved(email: string): Promise<void> {
    if (!this.settings) problem(503, "Not set up", "Staff invites need the approved email domains setting, which this server does not have.", { code: "INVITES_NOT_SET_UP" });
    const domains = await this.settings.get("staff.approved_email_domains");
    const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase();
    if (!domains.includes(domain)) {
      const words = `${email} is not on an approved company domain (${domains.join(", ")}). Invite a work email.`;
      problem(FIELD_ERROR_STATUS, "Not an approved domain", words, { code: "EMAIL_DOMAIN_NOT_APPROVED", fields: { email: words } });
    }
  }

  /** A fresh link for one person, in the caller's transaction: any open invite of theirs is voided first (SA-7-6), the new
   *  row keeps only the token's hash, and the email is queued last, so a refused email undoes the whole change. */
  async issue(tx: Tx, who: { id: string; email: string; displayName: string }, sentBy: string, kind: "INVITE" | "RESEND" | "REACTIVATE", now: Date) {
    if (!this.mail) problem(503, "Not set up", "Staff invites need the platform's account email, which this server does not have.", { code: "INVITES_NOT_SET_UP" });
    const voided = await tx.platSystemStaffInvite.updateMany({ where: { staffId: who.id, usedAt: null, voidedAt: null, cancelledAt: null }, data: { voidedAt: now } });
    const token = newToken(), expiresAt = new Date(now.getTime() + this.config.ttlHours * 3_600_000);
    const row = await tx.platSystemStaffInvite.create({ data: { staffId: who.id, tokenHash: inviteHashOf(token), sentBy, kind, sentAt: now, expiresAt }, select: { id: true } });
    const link = `${this.config.appUrl}/system/accept-invite#token=${token}`;
    const text = [`Hello ${who.displayName},`, "",
      kind === "REACTIVATE" ? "Your Expat Ready staff account has been reactivated. Set a new password and a new second step to sign in again." : "You have been invited to Expat Ready's staff console. Set your password and your second step to finish.",
      "", link, "", `This link works once and expires at ${expiresAt.toISOString().replace("T", " ").slice(0, 16)} UTC (${this.config.ttlHours} hours).`,
      "If you did not expect this email, ignore it."].join("\n");
    const message = { platformAccount: true, to: who.email, replyTo: "no-reply@expatready.com", subject: "Your Expat Ready staff invite", text, action: { label: kind === "REACTIVATE" ? "Set a new password" : "Set your password", url: link }, class: "TRANSACTIONAL", templateKey: "platform.staff.invite", idempotencyKey: `staff-invite:${row.id}` } as const;
    // Review I2: the outbox row in this transaction (PF-19r's MessagesMail.sendIn; the caller dispatches after its commit),
    // so a change that rolls back sends nothing. A MailPort without sendIn (a check's fake) sends at once.
    const inTx = (this.mail as MailPort & { sendIn?: (tx: Tx, m: typeof message) => Promise<{ dispatch: () => Promise<void> }> }).sendIn;
    const dispatch = inTx ? (await inTx.call(this.mail, tx, message)).dispatch : (await this.mail.send(message), async () => {});
    return { inviteId: row.id, expiresAt: expiresAt.toISOString(), voided: voided.count, dispatch };
  }

  /** The link's state, read without a session: who it is for and what is left to do. */
  async look(input: unknown) {
    const b = parseInput(LookBody, input);
    this.standInOn();
    const found = await this.open(b.token, new Date(this.clock.now()));
    if (!found.ok) return this.refuse(found, "POST", "/api/system/invites/look", null);
    return { name: found.staff.displayName, email: found.staff.email, next: found.invite.passwordSetAt ? "second-step" : "password", expiresAt: found.invite.expiresAt.toISOString() };
  }

  /** Sets the password (when given) and, with secondStep: true, the second step; with both done the link is used. */
  async accept(input: unknown, call: { device: string | null }) {
    const b = parseInput(AcceptBody, input);
    this.standInOn();
    const route = "/api/system/invites/accept";
    if (!b.password && b.secondStep !== true) problem(FIELD_ERROR_STATUS, "Nothing to set", "Send a password, the second step (secondStep: true), or both.", { code: "NOTHING_TO_SET", fields: { password: "Set a password, or the second step." } });
    // Breaker M1: the link is checked before the slow hash, so a junk token costs a lookup, not scrypt's 128 MiB.
    const first = await this.open(b.token, new Date(this.clock.now()));
    if (!first.ok) return this.refuse(first, "POST", route, call.device);
    // Breaker m1 (as PF-4pa's activation): the password is not the person's email.
    if (b.password && loose(b.password) === loose(first.staff.email)) problem(FIELD_ERROR_STATUS, "Check the details", "Choose a password that is not your email address. Nothing was saved.", { code: "INVALID", fields: { password: "Choose a password that is not your email address." } });
    const prepared = b.password ? await this.credential.prepare(b.password) : null;   // the slow part, before the transaction
    const out = await this.db.$transaction(async (tx) => {
      // Breaker M3, review N1: the staff changes' own lock (staff.ts), so a Resend, Cancel or deactivation and this accept
      // happen one after the other; the link is then read again under it.
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext('plat_system_staff_access'))`;
      const now = new Date(this.clock.now());
      const found = await this.open(b.token, now, tx);
      if (!found.ok) return found;
      const { invite, staff } = found;
      if (!prepared && !invite.passwordSetAt) {
        problem(FIELD_ERROR_STATUS, "Set a password", "Set a password first.", { code: "PASSWORD_REQUIRED", fields: { password: "Set a password first." } });
      }
      if (prepared) {
        await tx.platSystemStaffCredential.upsert({ where: { staffId: staff.id }, create: { staffId: staff.id, ...prepared, setAt: now }, update: { ...prepared, setAt: now, secondStepSetAt: null }, select: { staffId: true } });
      }
      const done = b.secondStep === true;
      if (done) await tx.platSystemStaffCredential.update({ where: { staffId: staff.id }, data: { secondStepSetAt: now }, select: { staffId: true } });
      await tx.platSystemStaffInvite.update({ where: { id: invite.id }, data: { ...(prepared ? { passwordSetAt: now } : {}), ...(done ? { usedAt: now } : {}) }, select: { id: true } });
      const next = done ? "done" : "second-step";
      await this.identity.audit({ staff: { staffId: staff.id, name: staff.displayName }, method: "POST", route, target: { staffId: staff.id, inviteId: invite.id, passwordSet: !!prepared, secondStepSet: done }, outcome: "ALLOWED", code: null, reason: null, device: call.device }, tx);
      return { ok: true as const, next, staffId: staff.id };
    });
    if (!out.ok) return this.refuse(out, "POST", route, call.device);
    return { next: out.next, staffId: out.staffId };
  }

  private standInOn(): void {
    if (!(this.port instanceof SystemLocalIdentity)) problem(404, "Not available", "The local sign-in stand-in for ExpatReady staff is not switched on here (PLATFORM_SYSTEM_IDENTITY=local, local environment only).", { code: "STAND_IN_OFF" });
  }

  /** The open invite a token names, under a row lock when in a transaction; or why it is refused. */
  private async open(token: string, now: Date, tx?: Tx) {
    const db = tx ?? this.db;
    const hash = TOKEN.test(token) ? inviteHashOf(token) : null;
    if (hash && tx) await tx.$executeRaw`select 1 from plat_system_staff_invite where token_hash = ${hash} for update`;
    const invite = hash ? await db.platSystemStaffInvite.findUnique({ where: { tokenHash: hash } }) : null;
    if (!invite) return { ok: false as const, refused: "INVITE_NOT_FOUND", staff: null };
    const staff = await db.platSystemStaff.findUniqueOrThrow({ where: { id: invite.staffId }, select: { id: true, displayName: true, email: true, status: true } });
    const code = invite.usedAt ? "INVITE_USED" : invite.voidedAt ? "INVITE_REPLACED" : invite.cancelledAt ? "INVITE_CANCELLED"
      : now >= invite.expiresAt ? "INVITE_EXPIRED" : staff.status !== "ACTIVE" ? "STAFF_NOT_ACTIVE" : null;
    return code ? { ok: false as const, refused: code, staff } : { ok: true as const, invite, staff };
  }

  /** A refusal in words: a known person's is one REFUSED line (SA-7-20); a token we do not know names nobody. */
  private async refuse(r: { refused: string; staff: { id: string; displayName: string } | null }, method: string, route: string, device: string | null): Promise<never> {
    if (!r.staff) return problem(404, "Link not working", NOT_KNOWN, { code: r.refused });
    await this.identity.audit({ staff: { staffId: r.staff.id, name: r.staff.displayName }, method, route, target: { staffId: r.staff.id }, outcome: "REFUSED", code: r.refused, reason: null, device });
    return problem(410, "Link not working", REFUSED_WORDS[r.refused] ?? NOT_KNOWN, { code: r.refused });
  }

  /** SA-7-15: the staff list, filtered; Deactivated people only when showDeactivated=true (or status=Deactivated). */
  async list(query: unknown) {
    const q = parseInput(ListQuery, query ?? {});
    const now = new Date(this.clock.now());
    const people = await this.db.platSystemStaff.findMany({ orderBy: [{ displayName: "asc" }, { email: "asc" }], include: { grants: { where: { endedAt: null }, select: { roleCode: true } } } });
    const ids = people.map((p) => p.id);
    const [invites, countries, signIns] = ids.length ? await Promise.all([
      this.db.platSystemStaffInvite.findMany({ where: { staffId: { in: ids } }, orderBy: { sentAt: "desc" } }),
      this.db.platSystemStaffCountry.findMany({ where: { staffId: { in: ids } }, orderBy: { countryCode: "asc" } }),
      this.db.platSystemAudit.groupBy({ by: ["staffId"], where: { staffId: { in: ids }, outcome: "ALLOWED", route: "/api/system/session/local" }, _max: { at: true } }),
    ]) : [[], [], []];
    const newest = new Map<string, InviteRow>(), lastIn = new Map(signIns.map((s) => [s.staffId, s._max.at]));
    for (const i of invites) if (!newest.has(i.staffId)) newest.set(i.staffId, i);
    const rows = people.map((p) => {
      const roles = p.grants.map((g) => g.roleCode).sort(), inv = newest.get(p.id) ?? null;
      return { staffId: p.id, name: p.displayName, email: p.email, roles: roles.map((code) => ({ code, name: SYSTEM_ROLES[code as keyof typeof SYSTEM_ROLES] ?? code })),
        status: statusOf(p, inv, now), lastSignInAt: lastIn.get(p.id)?.toISOString() ?? null, countries: countries.filter((c) => c.staffId === p.id).map((c) => c.countryCode),
        invite: inv && !inv.usedAt && !inv.voidedAt && !inv.cancelledAt ? { expiresAt: inv.expiresAt.toISOString() } : null };
    });
    const showGone = q.showDeactivated === "true" || q.status === "Deactivated";
    return { staff: rows.filter((r) => (showGone || r.status !== "Deactivated") && (!q.status || r.status === q.status)
      && (!q.role || r.roles.some((x) => x.code === q.role)) && (!q.country || r.countries.includes(q.country))) };
  }
}
