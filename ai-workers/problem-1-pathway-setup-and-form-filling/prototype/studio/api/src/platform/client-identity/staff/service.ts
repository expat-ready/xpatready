// PF-4pw (R1.62 part 2, map row 62): the firm's staff manage one client's portal access, under
// /api/platform/clients/:personId/portal (routes.ts). Keys as the requirement's table (AG-15 §permissions, seeded by PF-3):
// agent/portal:invite invites and resends (AG-15-1, -2); agent/portal:manage suspends, unsuspends, revokes, ends sessions and
// re-invites a revoked client (AG-15-4, -6, -7, -8); agent/portal:list reads the access state (AG-15-9).
// * Only a principal applicant is invited: the person is the client of at least one of the firm's cases (case_client.
//   fo_person_id, A24-1: the case's client is its principal); a family member's record gives no login (AG-15-50).
//   CP9-2 (AG-15-10, -12) widens it by one rule: a company contact being seated at a company that is the client of an LMIA
//   file (company-seats.ts's `SeatHook`, whose check replaces the principal rule and whose seat is written with the account).
// * The invitation goes through MessagePort as TRANSACTIONAL, To the person only, in their language (AG-15-1, -28, -36). The
//   account moves to PENDING_ACTIVATION and the link's hash is kept only when the send path accepts it; refused (a suppressed
//   address), the account stays as it was and staff read "Invitation not sent: <reason>" (AG-15-1, §13 Q21). A resend voids
//   the earlier link only when its own send is accepted (AG-15-2).
// * The link is /portal/<firm key>/activate/<token> (never a query parameter); 7 days, once; only its SHA-256 is stored.
// * Suspend (reason required) and revoke end every session at once (sessions_ended_at) and block sign-in; nothing is deleted.
// * Nothing here runs by itself: every action is one staff request, recorded as that staff member's (AG-15-49, AG-18-43).
// Each action writes one audit line in its transaction (no email on any line). Legal reading Unconfirmed: no counsel.
import { Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { normaliseAddress } from "../../../../../ports/consent.ts";
import type { MessagePort, SendResult } from "../../../../../ports/messages.ts";
import { Db } from "../../../core.ts";
import { auditEvent } from "../../audit/audit-event.ts";
import { publicBaseUrl } from "../../branding/image-setting.ts";
import { firmScope, notInFirm, withFirm } from "../../firm-scope.ts";
import { parseInput, strict } from "../../http/input.ts";
import { actorWord } from "../../identity/audit.ts";
import { problem, type StaffContext } from "../../identity/keys.ts";
import { PlatformClock } from "../../identity/port.ts";
import { CLIENT_LOCAL_TTL_SECONDS } from "../local.ts";
import { KEPT_ACTION } from "../service.ts";

type Tx = Prisma.TransactionClient;
type Status = "NOT_INVITED" | "PENDING_ACTIVATION" | "ACTIVE" | "SUSPENDED" | "REVOKED";
/** CP9-2: a company seat made with the invitation (company-seats.ts): `check` replaces the principal rule, inside the
 *  invitation's transaction and before anything is sent; `make` writes the seat once the account exists (an accepted send). */
export type SeatHook = { check: (tx: Tx, personId: string) => Promise<void>; make: (tx: Tx, accountId: string) => Promise<void> };
type Account = { id: string; firmId: string; personId: string; email: string; status: Status; lastSignInAt: Date | null; sessionsEndedAt: Date | null };
export const INVITE_KEY = "agent/portal:invite", MANAGE_KEY = "agent/portal:manage", LIST_KEY = "agent/portal:list";
/** Bound useExisting MESSAGE_PORT (features/platform-client-portal-access.ts). */
export const PORTAL_INVITE_MESSAGES = Symbol.for("platform.PortalInviteMessages");
/** AG-15-1, BR-4: an invitation link works for 7 days, once. */
export const INVITATION_DAYS = 7;
/** The access state lists the newest 20 invitations and says when there are more (moreInvitations). */
export const HISTORY = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ACCEPTED: ReadonlySet<SendResult["state"]> = new Set(["QUEUED", "SENT", "DELIVERED"]);
// One line of ordinary text, as PF-26's reason: a letter or digit, no control or invisible character.
const Reason = z.string().trim().min(1, "Give a reason.").max(300, "At most 300 characters.").regex(/[\p{L}\p{N}]/u, "Give a reason in words.")
  .refine((s) => !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(s), "Remove control and invisible characters.")
  .refine((s) => !/[^\s@]+@[^\s@]+/.test(s), "Leave email addresses out of the reason: it goes on the audit trail.");
const WithReason = strict({ reason: Reason });
const MaybeReason = strict({ reason: Reason.optional() });
export const hashOf = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");
/** The gate's reason as staff read it: "unsubscribed" for a one-click unsubscribe or STOP, else the row's own words. */
const plainReason = (r: SendResult): string => {
  const why = r.reason ?? r.state;
  if (/UNSUBSCRIBE|STOP/.test(why)) return "unsubscribed";
  if (/HARD_BOUNCE/.test(why)) return "the address bounced";
  if (/COMPLAINT/.test(why)) return "the client marked an email as spam";
  if (/STAFF/.test(why)) return "the firm stopped emails to this address";
  return "the address cannot receive emails from the firm now";   // any other refusal (the gate's own code stays on the audit line)
};
const langOf = (l: string | null) => (/^fr\b/i.test(l ?? "") || /^fran[cç]ais$/i.test(l ?? "") ? "fr" : "en");
/** The invitation's words (Sample copy; en and fr, AG-15-36). The firm's branding is MessagePort's layout (PF-13). */
function words(lang: "en" | "fr", firmName: string, link: string) {
  if (lang === "fr") return { subject: `Votre portail client chez ${firmName}`, text: `Bonjour,\n\n${firmName} vous invite à son portail client, où vous suivrez votre dossier.\n\nOuvrez ce lien pour activer votre accès et choisir un mot de passe (valable ${INVITATION_DAYS} jours, une seule fois) :\n${link}\n\nSi vous n'attendiez pas ce courriel, ignorez-le.` };
  return { subject: `Your client portal at ${firmName}`, text: `Hello,\n\n${firmName} has invited you to its client portal, where you can follow your case.\n\nOpen this link to activate your access and choose a password (it works once, for ${INVITATION_DAYS} days):\n${link}\n\nIf you did not expect this email, you can ignore it.` };
}
/** A malformed person id is the one 404 before any body is read (PF-28's order). */
const idOk = (personId: unknown) => { if (typeof personId !== "string" || !UUID.test(personId)) notInFirm("person"); };
const live = (i: { usedAt: Date | null; voidedAt: Date | null; expiresAt: Date }, now: number) => !i.usedAt && !i.voidedAt && i.expiresAt.getTime() > now;

@Injectable()
export class ClientPortalAccess {
  constructor(@Inject(Db) private readonly db: Db, @Inject(PORTAL_INVITE_MESSAGES) private readonly messages: MessagePort, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  /** GET: the client's access state (AG-15-9): status, last sign-in, whether a session may be open, the invitations. */
  async state(ctx: StaffContext, personId: string) {
    return withFirm(ctx.firmId, async () => {
      const p = await this.person(this.db, ctx, personId);
      const a = await this.db.platClientAccount.findFirst({ where: firmScope(ctx.firmId, { personId: p.id }) });
      return this.view(this.db, ctx.firmId, p, a as Account | null);
    });
  }

  /** POST invite (agent/portal:invite): a principal applicant with no access yet (AG-15-1, -49, -50). */
  invite(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    parseInput(strict({}), input ?? {});
    return this.send(ctx, personId, "invite", (a) => {
      if (a && a.status !== "NOT_INVITED") return refuse(a.status, "invite");
    });
  }

  /** CP9-2: a company contact's invitation with their seat (company-seats.ts): "invite" for a person with no access yet,
   *  "resend" for one invited and not yet active, "reinvite" for a revoked account; the seat hook's company rule stands in for
   *  the principal rule. */
  inviteSeat(ctx: StaffContext, personId: string, kind: "invite" | "resend" | "reinvite", seat: SeatHook) {
    idOk(personId);
    return this.send(ctx, personId, kind, (a) => {
      const want = { invite: "NOT_INVITED", resend: "PENDING_ACTIVATION", reinvite: "REVOKED" }[kind];
      if ((a?.status ?? "NOT_INVITED") !== want) return refuse(a?.status ?? "NOT_INVITED", kind);
    }, seat);
  }

  /** POST resend (agent/portal:invite): a fresh link; the earlier one is void once the new one is accepted (AG-15-2). */
  resend(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    parseInput(strict({}), input ?? {});
    return this.send(ctx, personId, "resend", (a) => {
      if (a?.status !== "PENDING_ACTIVATION") return refuse(a?.status ?? "NOT_INVITED", "resend");
    });
  }

  /** POST reinvite (agent/portal:manage): a revoked client gets a fresh link (AG-15-8). */
  reinvite(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    parseInput(strict({}), input ?? {});
    return this.send(ctx, personId, "reinvite", (a) => {
      if (a?.status !== "REVOKED") return refuse(a?.status ?? "NOT_INVITED", "reinvite");
    });
  }

  /** POST suspend { reason } (agent/portal:manage): an ACTIVE client is paused; sessions end; data kept (AG-15-4). */
  suspend(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    const { reason } = parseInput(WithReason, input);
    return this.move(ctx, personId, ["ACTIVE"], "SUSPENDED", true, "platform.client.suspended", "a client's portal access was paused", reason);
  }

  /** POST unsuspend (agent/portal:manage): back to ACTIVE; the client signs in again (earlier sessions stay ended). */
  unsuspend(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    const { reason } = parseInput(MaybeReason, input ?? {});
    return this.move(ctx, personId, ["SUSPENDED"], "ACTIVE", false, "platform.client.unsuspended", "a client's portal access was restored", reason);
  }

  /** POST revoke { reason? } (agent/portal:manage): every session ends, sign-in is blocked, links void, the record stays (AG-15-6). */
  revoke(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    const { reason } = parseInput(MaybeReason, input ?? {});
    return this.move(ctx, personId, ["PENDING_ACTIVATION", "ACTIVE", "SUSPENDED"], "REVOKED", true, "platform.client.revoked", "a client's portal access was revoked", reason);
  }

  /** POST sessions/end (agent/portal:manage): the firm signs the client out everywhere (AG-15-7). */
  endSessions(ctx: StaffContext, personId: string, input: unknown) {
    idOk(personId);
    const { reason } = parseInput(MaybeReason, input ?? {});
    return this.move(ctx, personId, ["ACTIVE", "SUSPENDED"], null, true, "platform.client.sessions_ended", "the firm ended every portal session of a client", reason);
  }

  /** The client's link check (GET /api/portal/invitations/:firmKey/:token): a live link → its firm and expiry; anything
   *  else (unknown firm, another firm's link, used, voided, expired, malformed) is the one 404. */
  async link(firmKey: string, token: string) {
    if (typeof token !== "string" || !TOKEN.test(token) || typeof firmKey !== "string" || firmKey.length > 100) return notInFirm("invitation");
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${firmKey}) as f`)[0]?.f;
    if (!firmId) return notInFirm("invitation");
    return withFirm(firmId, async () => {
      const i = await this.db.platClientInvitation.findFirst({ where: firmScope(firmId, { tokenHash: hashOf(token) }), select: { expiresAt: true, usedAt: true, voidedAt: true, account: { select: { status: true, personId: true } } } });
      if (!i || !live(i, this.clock.now()) || i.account.status !== "PENDING_ACTIVATION") return notInFirm("invitation");
      // A record merged into another since the invitation: its link no longer works (the survivor is invited afresh).
      if (!(await this.db.foPerson.findFirst({ where: firmScope(firmId, { id: i.account.personId, mergedIntoId: null }), select: { id: true } }))) return notInFirm("invitation");
      const f = await this.db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, operatingName: true, status: true } });
      if (!f || f.status === "DELETED") return notInFirm("invitation");
      return { firm: { key: f.key, name: f.operatingName }, expiresAt: i.expiresAt.toISOString() };
    });
  }

  private async send(ctx: StaffContext, personId: string, kind: "invite" | "resend" | "reinvite", allowed: (a: Account | null) => void, seat?: SeatHook) {
    const by = actorWord(ctx.staffId), firm = ctx.firmId;
    const out = await withFirm(firm, () => this.db.$transaction(async (tx) => {
      const p = await this.person(tx, ctx, personId);
      // One writer per person: two clicks never make two accounts or two live links.
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firm}:${p.id}`}))`;
      const a = await this.locked(tx, firm, p.id);
      allowed(a);
      // CP9-2: a person with a live company seat on this account counts too (so a seat-only contact's link can be resent).
      const [principal] = seat ? [{ n: 1 }] : await tx.$queryRaw<{ n: number }[]>`select (select count(*)::int from case_client k join runtime_case c on c.client_id = k.id and c.firm_id = k.firm_id where k.firm_id = ${firm}::uuid and k.fo_person_id = ${p.id}::uuid)
        + (select count(*)::int from platform_client_seat s where s.firm_id = ${firm}::uuid and s.account_id = ${a?.id ?? null}::uuid and s.status <> 'REVOKED') as n`;
      if (seat) await seat.check(tx, p.id);   // CP9-2: the company rule instead (its own refusals)
      if (!principal?.n) problem(409, "Not a principal applicant", "Only the principal applicant on a case gets a portal login in Release 1; this person is not the client on any of the firm's cases. The principal applicant handles the family's to-dos, documents and questions.", { code: "NOT_PRINCIPAL" });
      // The one form MessagePort sends to and the consent gate looks up (normaliseAddress: NFKC, invisible characters and a
      // trailing dot removed, lower case), so the duplicate check, the stored account and the send all name one inbox (break M1).
      if (!p.email) problem(409, "No email address", "Add this client's email address first: the invitation goes by email.", { code: "NO_EMAIL" });
      let email = "";
      try { email = normaliseAddress("EMAIL", p.email); } catch { problem(409, "Not a valid email address", "This client's email address cannot receive email. Correct it on the client's record first.", { code: "NO_EMAIL" }); }
      const taken = await tx.platClientAccount.findFirst({ where: firmScope(firm, { email, NOT: { personId: p.id } }), select: { personId: true } });
      if (taken) {
        const merged = !(await tx.foPerson.findFirst({ where: firmScope(firm, { id: taken.personId, mergedIntoId: null }), select: { id: true } }));
        if (merged) problem(409, "Email held by a merged record", "This address belongs to the portal account of a record that was merged into another. That account no longer opens, but it still holds the address: use another address for this client for now.", { code: "EMAIL_TAKEN" });
        emailTaken();
      }
      const f = await tx.platformFirm.findUnique({ where: { id: firm }, select: { key: true, operatingName: true } });
      const token = randomBytes(32).toString("base64url"), invitationId = randomUUID(), now = this.clock.now();
      const link = `${publicBaseUrl().replace(/\/+$/, "")}/portal/${encodeURIComponent(f?.key ?? ctx.firmKey)}/activate/${token}`;
      const sent = await this.messages.send(tx, { firmId: firm, person: { kind: "FO_PERSON", id: p.id }, channel: "EMAIL", class: "TRANSACTIONAL", address: email,
        content: words(langOf(p.language), Array.from(f?.operatingName ?? "your firm").slice(0, 90).join(""), link), idempotencyKey: `portal-invitation:${invitationId}` });
      const before = { status: a?.status ?? "NOT_INVITED" };
      if (!ACCEPTED.has(sent.state)) {
        // Refused: nothing about the account changes (no account made, its address and links untouched; AG-15-1 §13 Q21,
        // AG-15-2). Only the outbox row (the send path's own record) and this line remain.
        const reason = plainReason(sent);
        await this.line(tx, firm, by, a?.id ?? null, p.id, "platform.client.invitation_not_sent", `a portal invitation was not sent (${reason})`, { kind, manual: true, outboxId: sent.outboxId, reason, gate: sent.reason ?? sent.state }, before, before);
        return { personId: p.id, sent: false as const, reason, queued: null };
      }
      // Accepted: the account is made (or takes the current address, before the client is active), earlier live links
      // void, the new link's hash is kept, and the account waits for activation.
      const id = a?.id ?? randomUUID();
      try {
        if (!a) await tx.platClientAccount.create({ data: { id, firmId: firm, personId: p.id, email, status: "PENDING_ACTIVATION" } });
        else await tx.platClientAccount.update({ where: { id }, data: { email, status: "PENDING_ACTIVATION" } });
      } catch (e) {   // another person's account took the address since the check (two staff at once): the unique key says so
        if ((e as { code?: string }).code === "P2002") emailTaken();
        throw e;
      }
      if (seat) await seat.make(tx, id);
      const voided = await tx.platClientInvitation.updateMany({ where: firmScope(firm, { accountId: id, usedAt: null, voidedAt: null }), data: { voidedAt: new Date(now) } });
      await tx.platClientInvitation.create({ data: { id: invitationId, firmId: firm, accountId: id, tokenHash: hashOf(token), expiresAt: new Date(now + INVITATION_DAYS * 86_400_000), createdBy: by, createdAt: new Date(now) } });
      const action = { invite: "platform.client.invited", resend: "platform.client.invitation_resent", reinvite: "platform.client.reinvited" }[kind];
      const summary = { invite: "a client was invited to the portal by a staff member", resend: "a client's portal invitation was sent again; the earlier link no longer works", reinvite: "a revoked client was invited to the portal again" }[kind];
      await this.line(tx, firm, by, id, p.id, action, summary, { kind, manual: true, invitationId, outboxId: sent.outboxId, voided: String(voided.count) }, before, { status: "PENDING_ACTIVATION" });
      return { personId: p.id, sent: true as const, reason: null, queued: sent.state === "QUEUED" ? sent.outboxId : null };
    }));
    if (out.queued) await this.messages.dispatch(firm, [out.queued]).catch(() => undefined);   // a lost dispatch is the outbox sweep's
    const message = out.sent ? null : `Invitation not ${kind === "resend" ? "re-sent" : "sent"}: ${out.reason}`;
    return { sent: out.sent, message, ...(await this.state(ctx, out.personId)) };
  }

  private async move(ctx: StaffContext, personId: string, from: Status[], to: Status | null, endSessions: boolean, action: string, summary: string, reason: string | undefined) {
    const by = actorWord(ctx.staffId), firm = ctx.firmId;
    const pid = await withFirm(firm, () => this.db.$transaction(async (tx) => {
      const p = await this.person(tx, ctx, personId);
      await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${`portal-access:${firm}:${p.id}`}))`;
      const a = await this.locked(tx, firm, p.id);
      const verb = action.split(".").pop()!;
      if (!a || !from.includes(a.status)) return refuse(a?.status ?? "NOT_INVITED", verb);
      const now = this.clock.now();
      // At or after the newest sign-in, so a session that started in this same millisecond ends too (as sign-out does).
      const ended = endSessions ? new Date(Math.max(now, a.lastSignInAt?.getTime() ?? 0, a.sessionsEndedAt?.getTime() ?? 0)) : a.sessionsEndedAt;
      await tx.platClientAccount.update({ where: { id: a.id }, data: { ...(to ? { status: to } : {}), sessionsEndedAt: ended } });
      // CP9-2 (break 4): a revoked person's company seats end with the account; a later re-invite never brings them back.
      const seatsEnded = to === "REVOKED" ? (await tx.platClientSeat.updateMany({ where: firmScope(firm, { accountId: a.id, NOT: { status: "REVOKED" as const } }), data: { status: "REVOKED" } })).count : 0;
      if (to === "REVOKED") await tx.platClientInvitation.updateMany({ where: firmScope(firm, { accountId: a.id, usedAt: null, voidedAt: null }), data: { voidedAt: new Date(now) } });
      await this.line(tx, firm, by, a.id, p.id, action, summary, { ...(reason ? { reason } : {}), ...(seatsEnded ? { seatsEnded: String(seatsEnded) } : {}) },
        { status: a.status, sessionsEndedAt: a.sessionsEndedAt?.toISOString() ?? null }, { status: to ?? a.status, sessionsEndedAt: ended?.toISOString() ?? null });
      return p.id;
    }));
    return this.state(ctx, pid);
  }

  /** The firm's own live (not merged-away) person; anything else is the one 404. */
  private async person(db: Tx | Db, ctx: StaffContext, personId: string) {
    if (typeof personId !== "string" || !UUID.test(personId)) return notInFirm("person");
    const p = await db.foPerson.findFirst({ where: firmScope(ctx.firmId, { id: personId.toLowerCase(), mergedIntoId: null }), select: { id: true, email: true, language: true, givenNames: true, familyName: true } });
    return p ?? notInFirm("person");
  }

  private async locked(tx: Tx, firm: string, personId: string): Promise<Account | null> {
    const [a] = await tx.$queryRaw<{ id: string; email: string; status: Status; last: Date | null; ended: Date | null }[]>`select id::text, email, status::text as status, last_sign_in_at as last, sessions_ended_at as ended
      from platform_client_account where firm_id = ${firm}::uuid and person_id = ${personId}::uuid for update`;
    return a ? { id: a.id, firmId: firm, personId, email: a.email, status: a.status, lastSignInAt: a.last, sessionsEndedAt: a.ended } : null;
  }

  private async view(db: Tx | Db, firm: string, p: { id: string }, a: Account | null) {
    const now = this.clock.now();
    if (!a) return { personId: p.id, status: "NOT_INVITED" as Status, lastSignInAt: null, sessionMayBeOpen: false, invitations: [], moreInvitations: false };
    const inv = await db.platClientInvitation.findMany({ where: firmScope(firm, { accountId: a.id }), orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: HISTORY + 1,
      select: { id: true, createdAt: true, createdBy: true, expiresAt: true, usedAt: true, voidedAt: true } });
    // QA-1421 (review r1 I2): "Stay signed in" keeps a session going without a sign-in; its newest line counts as one here.
    const kept = await db.auditEvent.findFirst({ where: { firmId: firm, action: KEPT_ACTION, entity: "platform_client_account", entityKey: a.id }, orderBy: [{ at: "desc" }, { id: "desc" }], select: { at: true } });
    const last = Math.max(a.lastSignInAt?.getTime() ?? 0, kept?.at.getTime() ?? 0);
    // The client plane keeps one "ended at" per account, not a row per session (PF-4p part 1): a session may be open when the
    // newest sign-in (or Stay signed in) is after it and within the session's hour.
    const open = a.status === "ACTIVE" && last > (a.sessionsEndedAt?.getTime() ?? 0) && last + CLIENT_LOCAL_TTL_SECONDS * 1000 > now;
    return { personId: p.id, status: a.status, lastSignInAt: a.lastSignInAt?.toISOString() ?? null, sessionMayBeOpen: open,
      moreInvitations: inv.length > HISTORY, invitations: inv.slice(0, HISTORY).map((i) => ({ id: i.id, sentAt: i.createdAt.toISOString(), sentBy: i.createdBy, expiresAt: i.expiresAt.toISOString(),
        state: i.usedAt ? "USED" : i.voidedAt ? "VOIDED" : i.expiresAt.getTime() <= now ? "EXPIRED" : "LIVE" })) };
  }

  /** One line about a client's portal access, as the staff member: on the account, or on the person when no account exists
   *  (a first invitation the gate refused). */
  private line(tx: Tx, firmId: string, actor: string, accountId: string | null, personId: string, action: string, summary: string, detail: Record<string, string | boolean | null>, before: Record<string, string | null> | null, after: Record<string, string | null> | null) {
    // Two literal entities (not one conditional), so check_case_feed.ts's sweep can read each line's entity.
    if (accountId) return auditEvent.record(tx, { firmId, actor, action, entity: "platform_client_account", entityKey: accountId, summary, detail: { accountId, personId, ...detail }, before, after });
    return auditEvent.record(tx, { firmId, actor, action, entity: "fo_person", entityKey: personId, summary, detail: { accountId, personId, ...detail }, before, after });
  }
}

const NEXT: Record<Status, string> = {
  NOT_INVITED: "This client has no portal access yet: use Invite.",
  PENDING_ACTIVATION: "This client is invited and has not activated yet: use Resend for a fresh link.",
  ACTIVE: "This client already has portal access.",
  SUSPENDED: "This client's access is paused: restore it, or revoke it.",
  REVOKED: "This client's access is revoked: use Re-invite.",
};
const emailTaken = (): never => problem(409, "Email used by another client", "Another client's portal account uses this email address. Give this client their own address.", { code: "EMAIL_TAKEN" });
/** 409 with the client's current state and what to do instead. The state is its own member, `accessState`: Problem Details'
 *  `status` stays the HTTP status, a number (RFC 9457 §3.1.4; QA-904). */
function refuse(status: Status | string, verb: string): never {
  return problem(409, "Not possible now", `You cannot ${verb.replace(/_/g, " ")} now. ${NEXT[status as Status] ?? ""}`.trim(), { code: "PORTAL_STATE", accessState: status });
}
