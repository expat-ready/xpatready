// PF-4 (contracts §1.2 as changed by §7, binding; trace t3 §2): who a token is, and the staff changes with their
// guardrails. Every change runs in one transaction that first locks the firm's row (so two Owners deactivating each other
// at once are taken one after the other and the only-Owner guard holds), writes its audit line in the same transaction
// (audit.ts; a failed line rolls the change back) and writes its module_event row last (PF-3 review m8). Invitation
// lifetimes and expiry are measured with the database's clock (`now()`), never a writer-set time (PF-3 review m6). A
// licence number never appears in an audit line, an event payload or an answer other than the person's own record.
import { HttpException, Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import { PlatformRole, type Prisma } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { Db } from "../../core.ts";
import { EVENT, StaffEventPayload } from "../../../../ports/events.ts";
import type { MailPort } from "../../../../ports/mail.ts";
import { enterFirm, firmScope, notInFirm, withFirm } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, parseInput, strict } from "../http/input.ts";
import { z } from "zod";
import { actorWord, auditInvitation, auditStaff } from "./audit.ts";
import { batchRowsOf, flagOf, overSeatWords } from "./batch-invite.ts";
import { publicLink } from "./session/links.ts";
import { bodyNamed, licenceWarning } from "./licence-format.ts";
import { readCatalogue } from "./catalogue.ts";
import { CognitoIdentity } from "./cognito.ts";
import { FIRM_KEY, dutiesOf, forbidden, problem, unauthorized, type StaffContext } from "./keys.ts";
import { LocalIdentity } from "./local.ts";
import { PgEntitlements, seatLimitOf, seatsUsed } from "../entitlements/limits.ts";
import { featureUsed, PLAN_GATED } from "../analytics/usage.ts";   // QA-877
import { writeMoneyKeysGranted } from "./money-line.ts";
import { IdentityRefused, PlatformClock, identityConfig, type IdentityPort, type VerifiedIdentity } from "./port.ts";
import { MAIL_PORT, SYSTEM_REPLY_TO } from "./session/mail.ts";
import { requireStepUp } from "./session/step-up.ts";
import { heldOf } from "../messages/send/mail.ts";
import { HELD_DAILY_LIMIT } from "../../../../ports/messages.ts";
import { logPort } from "../observability/log.ts";
import { handOverOnDeactivate } from "../tasks/handover.ts";
import { afterWork, applyWork, prepareWork, type WorkOutcome } from "./work-handover.ts";

type Tx = Prisma.TransactionClient;
export const IDENTITY_PORT = Symbol("IdentityPort");
export const ROLES = Object.values(PlatformRole) as PlatformRole[];
/** The only-Owner guard's words (contracts §7 §1.2; SA-6-44, AG-1-22): fixed, word for word. */
export const ONLY_OWNER = "This is your firm's only active Owner. Give the Owner role to another person first.";
export const ANOTHER_DEVICE = "You signed in on another device";
/** A Cognito sign-in that raced the person's deactivation (J-5 B2): refused, in the words a deactivated token gets. */
const NOT_ACTIVE_NOW = "This staff account has been deactivated. Ask your firm's Owner or Admin.";
/** R1.5 PF-4bp-lim: a Cognito sign-in made around our sign-in page (its token's every call). */
export const DOORLESS = "Sign in on the Expat Ready sign-in page, then try again.";
/** PF-11c: the words a closed firm's staff see at sign-in (our own fact only, SA-2-38). */
export const FIRM_CLOSED = "This firm's ExpatReady account is closed. Sign-in is no longer possible.";
/** PF-27 (SA-2-34): a locked firm's staff, at sign-in and on every request (the reason is never said). */
export const FIRM_LOCKED = "This firm's ExpatReady account is locked, so sign-in is not possible at the moment. ExpatReady will contact the firm's Owner.";
/** An Owner change needs an identity check this recent (AG-1-42). */
export { STEP_UP_SECONDS } from "./session/step-up.ts";
/** PF-28 part 2a: the local sign-in door's body (untrimmed: emailOf reads spaces). Read after the door's gate. */
export const LocalSignInBody = strict({ firmKey: z.string().max(100), email: z.string().max(320).optional(), actorId: z.string().max(200).optional(), secondStep: z.boolean().optional() });
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The port this server's configuration names (PLATFORM_IDENTITY). Unset: an adapter that refuses every token. */
export function identityPortFromConfig(clock: PlatformClock): IdentityPort {
  const c = identityConfig();
  if (c.identity === "local") return new LocalIdentity(c.localSecret, () => clock.now());
  if (c.identity === "cognito") return new CognitoIdentity(c.cognito);
  return { via: "cognito", async verify() { throw new IdentityRefused("Staff sign-in is not set up on this server (PLATFORM_IDENTITY is not set).", "SIGN_IN_NOT_SET_UP"); } };
}

// --------------------------------------------------------------------------------------------------------- input checks
/** PF-3 review m9: an email with any space, line break, control or invisible format character is refused (not trimmed),
 *  so two addresses that look the same can never sit side by side. */
/** No lone surrogate (broken text would be stored as a replacement character, break m7): encodeURIComponent refuses one. */
const wellFormed = (s: string) => { try { encodeURIComponent(s); return true; } catch { return false; } };
const HIDDEN = /[\s\p{Zs}\p{Zl}\p{Zp}\p{Cc}\p{Cf}\u00ad\u180e\u2000-\u200f\u2028-\u202f\u205f-\u2064\u3000\ufeff]/u;
export function emailOf(v: unknown): string {
  if (typeof v !== "string" || !v) return problem(FIELD_ERROR_STATUS, "Check the email", "Give the person's email address.", { code: "EMAIL_REQUIRED" });
  if (HIDDEN.test(v)) return problem(FIELD_ERROR_STATUS, "Check the email", "The email contains a space or an invisible character. Type it again without them.", { code: "EMAIL_INVALID" });
  if (v.length > 254 || !/^[^@]{1,64}@[^@.]+(\.[^@.]+)+$/.test(v) || /[<>()[\]\\,;:"]/.test(v)) return problem(FIELD_ERROR_STATUS, "Check the email", "That is not an email address (name@example.com).", { code: "EMAIL_INVALID" });
  // Break m5: one spelling per address. Letters typed in two ways (an accent as a separate mark) or full-width letters are
  // refused, so two addresses that look the same cannot both be stored.
  if (!wellFormed(v) || v.normalize("NFKC") !== v) return problem(FIELD_ERROR_STATUS, "Check the email", "The email has unusual characters (an accent typed as a separate mark, or full-width letters). Type it again.", { code: "EMAIL_INVALID" });
  return v.toLowerCase();
}
export function rolesOf(v: unknown): PlatformRole[] {
  if (!Array.isArray(v) || !v.length) return problem(FIELD_ERROR_STATUS, "Choose a role", "Give at least one role.", { code: "ROLES_REQUIRED" });
  const bad = v.filter((r) => !ROLES.includes(r as PlatformRole));
  // PF-4c1b break M1: a role that is not text ({"toString":1}) is named as such, never String()-ed (that threw: a 500 that
  // stopped a whole batch's good rows).
  if (bad.length) return problem(FIELD_ERROR_STATUS, "Choose a role", `Not a role: ${bad.map((r) => (typeof r === "string" ? r : "a value that is not text")).join(", ").slice(0, 120)}. Roles: ${ROLES.join(", ")}.`, { code: "ROLE_UNKNOWN" });
  if (new Set(v).size !== v.length) return problem(FIELD_ERROR_STATUS, "Choose a role", "Each role once.", { code: "ROLE_TWICE" });
  return v as PlatformRole[];
}
/** A reason of 1-200 characters (AG-1-15), after trimming; required where the rule says so. Invisible characters alone are
 *  no reason (break m3); control characters and broken text are refused (break m4, m7). */
const VISIBLE = (s: string) => s.replace(/[\s\p{Z}\p{Cf}]/gu, "").length > 0;
export function reasonOf(v: unknown, required: boolean, what = "reason"): string | null {
  if (v === undefined || v === null || (typeof v === "string" && !VISIBLE(v))) return required ? problem(FIELD_ERROR_STATUS, "Give a reason", `Give a ${what} (1 to 200 characters).`, { code: "REASON_REQUIRED" }) : null;
  if (typeof v !== "string") return problem(FIELD_ERROR_STATUS, "Give a reason", `The ${what} is text.`, { code: "REASON_REQUIRED" });
  if (/\p{Cc}/u.test(v) || !wellFormed(v)) return problem(FIELD_ERROR_STATUS, "Check the reason", `The ${what} contains a control character. Type it again.`, { code: "REASON_INVALID" });
  const t = v.trim();
  if ([...t].length > 200) return problem(FIELD_ERROR_STATUS, "Shorten the reason", `The ${what} is at most 200 characters.`, { code: "REASON_TOO_LONG" });
  return t;
}
/** PF-4dn (AG-1-10): the invitee's name, optional. Trimmed; 1-120 characters; no control, format or line-break character.
 *  Empty or spaces only is no name (accept then uses the part of the email before the @). */
export function displayNameOf(v: unknown): string | null {
  if (v === undefined || v === null || (typeof v === "string" && !v.trim() && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(v))) return null;   // a line or paragraph separator alone is refused, not "no name" (Devin)
  if (typeof v !== "string") return problem(FIELD_ERROR_STATUS, "Check the name", "The name is text.", { code: "DISPLAY_NAME_INVALID" });
  if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(v) || !wellFormed(v)) return problem(FIELD_ERROR_STATUS, "Check the name", "The name has a line break or an invisible character. Type it again on one line.", { code: "DISPLAY_NAME_INVALID" });
  const t = v.trim();
  if ([...t].length > 120) return problem(FIELD_ERROR_STATUS, "Shorten the name", "The name is at most 120 characters.", { code: "DISPLAY_NAME_TOO_LONG" });
  return t;
}
const textOf = (v: unknown, what: string) => {
  if (typeof v !== "string" || !v.trim() || [...v.trim()].length > 100 || /[\p{Cc}\p{Cf}]/u.test(v) || !wellFormed(v)) return problem(FIELD_ERROR_STATUS, "Check the licence record", `Give the ${what} (1 to 100 characters).`, { code: "CREDENTIAL_INVALID" });
  return v.trim();
};

// ---------------------------------------------------------------------------------------------------------- the service
@Injectable()
export class PlatformIdentity implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(IDENTITY_PORT) readonly port: IdentityPort, @Inject(PlatformClock) private readonly clock: PlatformClock,
    @Optional() @Inject(MAIL_PORT) private readonly mail?: MailPort) {}

  async onModuleInit() {
    // Keys warmed at start (tech gate entry 2). A pool that cannot be reached now is fetched on the first request instead.
    if (this.port instanceof CognitoIdentity && this.port.ready) await this.port.warm().catch((e) => logPort.error("cognito_keys_not_warmed", e));   /* they are fetched on the first sign-in */
  }

  /** PF-6b: the permission-key catalogue (the guard reads its LICENCE keys and checks the bundles once). */
  catalogue() { return readCatalogue(this.db); }
  /** PF-6b ruling 3 (SA-6-27, AG-1-30): a person is licensed when they have a licence record. */
  async isLicensed(firmId: string, staffId: string) { return !!(await this.db.platformStaffCredential.findFirst({ where: firmScope(firmId, { staffId }), select: { id: true } })); }

  /** The guard's work: a bearer token → the staff member, or a 401 at once (deactivated, revoked, no second step, or a
   *  Cognito sign-in that did not come through our doors: R1.5 PF-4bp-lim, below). */
  async authenticate(token: string | undefined): Promise<StaffContext> { return this.check(token, false); }
  /** R1.5 PF-4bp-lim: only our two sign-in doors (sign-in.ts's code step, passkey-door.ts's finish) call this, with the token
   *  Cognito just gave them after their own limits, refusal lines and same-answer refusals: the one place a new Cognito
   *  sign-in is recorded (the older session ended, the sign_in line). */
  async signedInAtDoor(token: string): Promise<StaffContext> { return this.check(token, true); }

  private async check(token: string | undefined, atDoor: boolean): Promise<StaffContext> {
    if (!token) return unauthorized("Sign in first: this needs a staff member's session (a bearer token).");
    let id;
    try { id = await this.port.verify(token); } catch (e) { if (e instanceof IdentityRefused) return unauthorized(e.detail, e.code); throw e; }
    if (!id.secondStep) return unauthorized("Two-step sign-in is required for every staff member: finish the second step, then try again.", "TWO_STEP_REQUIRED");
    const where: { id?: string; identitySubject?: string } | null = "staffId" in id.lookup ? (UUID.test(id.lookup.staffId) ? { id: id.lookup.staffId.toLowerCase() } : null) : { identitySubject: id.lookup.identitySubject };
    // PF-12b part 2: the person's firm through the narrow definer lookup (firm id only), then the rest runs as that firm.
    const firmId = where && (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${where.id ?? null}::uuid, ${where.identitySubject ?? null}::text) as f`)[0]?.f;
    if (!where || !firmId) return unauthorized("This sign-in is not a staff member of any firm here.", "UNKNOWN_STAFF");
    return withFirm(firmId, () => this.authenticateIn(firmId, where, id, atDoor));
  }

  /** R1.5 PF-4bp-lim: (staff id, sign-in time) pairs whose door-less refusal line this task has written (one line per such
   *  sign-in and task, however many calls its token makes); oldest first, capped. */
  private readonly doorlessLines = new Set<string>();
  private async doorlessRefused(firmId: string, firmKey: string, staffId: string, authMs: number) {
    const k = `${staffId}:${authMs}`;
    if (!this.doorlessLines.has(k)) {
      // Claimed before any await, so parallel calls write one line (review r2 I1); given back if the write fails, so the
      // next call writes it (review r1 Nit 1).
      this.doorlessLines.add(k);
      while (this.doorlessLines.size > 10_000) this.doorlessLines.delete(this.doorlessLines.values().next().value!);
      try { await this.db.$transaction((tx) => auditStaff(tx, { firmId, firmKey, actor: actorWord(staffId), action: "platform.staff.sign_in_refused", entityKey: staffId, summary: "a sign-in was refused (signed in outside our sign-in page)", detail: { staffId, why: "outside our sign-in page" }, before: null, after: null })); }
      catch (e) { this.doorlessLines.delete(k); throw e; }
    }
    return unauthorized(DOORLESS, "SIGN_IN_REFUSED");
  }

  /** authenticate, as the person's own firm (PF-12b part 2). */
  private async authenticateIn(firmId: string, where: { id?: string; identitySubject?: string }, id: VerifiedIdentity, atDoor = false): Promise<StaffContext> {
    const staff = await this.db.platformStaff.findFirst({ where: firmScope(firmId, where), include: { firm: { select: { key: true, status: true } }, grants: { where: { endedAt: null }, select: { role: true } } } });
    if (!staff) return unauthorized("This sign-in is not a staff member of any firm here.", "UNKNOWN_STAFF");
    // PF-11c (SA-2-21): a firm closed on day 90 refuses every sign-in, whatever the session.
    if (staff.firm.status === "DELETED") return problem(401, "Account closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
    // PF-27 (SA-2-34): a security lock ends every staff session at once: the guard refuses the next request.
    if (staff.firm.status === "SECURITY_LOCK") return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" });
    if (staff.status !== "ACTIVE") return unauthorized(staff.status === "DEACTIVATED" ? "This staff account has been deactivated. Ask your firm's Owner or Admin." : "This staff account is suspended. Ask your firm's Owner or Admin.", "STAFF_NOT_ACTIVE");
    const authMs = id.authTime * 1000;
    // Cognito: a session with a later sign-in time than the last one seen is a new sign-in, which ends the older one.
    if (id.via === "cognito" && (!staff.lastSignInAt || staff.lastSignInAt.getTime() < authMs)) {
      // R1.5 PF-4bp-lim (option "our limits and audit on the token's first API call"): since PF-4bp-stg (#6349) the public
      // App client allows USER_AUTH, so anyone holding its id can sign in at Cognito directly, around our doors' limits
      // (sign-in.ts LIMITS), refusal lines and same-answer refusals. Our doors record every sign-in they let through before
      // its token leaves them (signedInAtDoor), so a sign-in time later than the last recorded one, seen anywhere else, did
      // not come through them: refused on every call (its refresh keeps the same sign-in time), one sign_in_refused line,
      // and it records nothing (the person's own session is not ended by it).
      if (!atDoor) return this.doorlessRefused(staff.firmId, staff.firm.key, staff.id, authMs);
      const r = await this.recordSignIn(staff.firmId, staff.firm.key, staff.id, "cognito", (last) => (last !== null && last >= authMs ? null : authMs));
      if (r === "inactive") return unauthorized(NOT_ACTIVE_NOW, "STAFF_NOT_ACTIVE");
      if (r === "locked") return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" });   // locked while signing in (round 3 breaker M1)
    }
    const rev = await this.db.platformSessionRevocation.findFirst({ where: firmScope(staff.firmId, { staffId: staff.id }), orderBy: { revokedAt: "desc" } });
    // A session that started at or before the person's last revocation is refused (deactivation, a newer sign-in).
    if (rev && authMs <= rev.revokedAt.getTime()) return unauthorized(rev.reason === "another-device" ? ANOTHER_DEVICE : "This session was ended. Sign in again.", rev.reason === "another-device" ? "SIGNED_IN_ELSEWHERE" : "SESSION_REVOKED");
    const roles = staff.grants.map((g) => g.role);
    const keys = (await this.db.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k));
    const set = new Set(keys);
    return { staffId: staff.id, firmId: staff.firmId, firmKey: staff.firm.key, roles, keys: [...set].sort(), duties: dutiesOf(set), authTime: id.authTime, via: id.via };
  }

  /** A new sign-in ends every older session of the person (one session at a time, AG-1-55): one revocation 1 ms before
   *  the new session's sign-in time, so a session that started earlier is refused and this one is not. The person's row is
   *  locked while the time is chosen, so parallel sign-ins are taken one after the other and each ends the one before it
   *  (break m1). atOf: the new session's time (ms) from the last sign-in and the last revocation, or null for none.
   *  R1.5 (J-5 break B1, B2): no firm lock here. Staff changes hold the firm's row FOR NO KEY UPDATE (`inFirm`), which
   *  never conflicts with the key-share lock this transaction's inserts take on it, so a sign-in and a deactivation never
   *  deadlock and a stream of sign-ins never starves a staff change (re-break R1: an explicit key share here did). They
   *  meet only on the person's row; under that lock the person must still be active, so a sign-in that raced a
   *  deactivation is refused ("inactive") rather than dated after it, where reactivation would bring its token back. */
  private async recordSignIn(firmId: string, firmKey: string, staffId: string, via: string, atOf: (lastMs: number | null, revokedMs: number | null) => number | null): Promise<number | null | "inactive" | "locked"> {
    return this.db.$transaction(async (tx) => {
      const fid = firmScope(firmId).firmId;
      const [row] = await tx.$queryRaw<{ last: Date | null; status: string }[]>`select last_sign_in_at as last, status::text as status from platform_staff where id = ${staffId}::uuid and firm_id = ${fid}::uuid for update`;
      if (!row) return null;
      if (row.status !== "ACTIVE") return "inactive" as const;
      // PF-27 (round 3 breaker M1): the firm's status again, under the person's row lock. A sign-in that passed the door's
      // check before a lock committed is refused here, not dated after the lock's revocation (a plain read: the lock holds
      // this row before it commits, so its status is seen; no lock on the firm row, so J-5 B1's order is kept).
      const [firm] = await tx.$queryRaw<{ status: string }[]>`select status::text as status from platform_firm where id = ${fid}::uuid`;
      if (firm?.status === "SECURITY_LOCK" || firm?.status === "DELETED") return "locked" as const;
      const rev = await tx.platformSessionRevocation.findFirst({ where: firmScope(firmId, { staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
      const atMs = atOf(row.last?.getTime() ?? null, rev?.revokedAt.getTime() ?? null);
      if (atMs === null) return null;   // another request recorded this sign-in already
      const at = new Date(atMs), hadSession = row.last !== null;
      await tx.platformStaff.update({ where: { id: staffId }, data: { lastSignInAt: at } });
      // Always, even on a first recorded sign-in (review r2-m1): an older session that never made a call (Cognito device A
      // signed in before device B) is ended too.
      await tx.platformSessionRevocation.create({ data: { firmId, staffId, revokedAt: new Date(atMs - 1), reason: "another-device" } });
      await auditStaff(tx, { firmId, firmKey, actor: actorWord(staffId), action: "platform.staff.sign_in", entityKey: staffId, summary: `a staff member signed in (${via}); ${hadSession ? "their older session was ended" : "first session"}`, detail: { staffId, via, at: at.toISOString() }, before: { lastSignInAt: row.last?.toISOString() ?? null }, after: { lastSignInAt: at.toISOString() } });
      return atMs;
    });
  }

  /** The local stand-in's sign-in (POST /api/platform/session/local). */
  async localSignIn(input: unknown) {
    if (!(this.port instanceof LocalIdentity)) return problem(403, "Not available", "The local sign-in stand-in is off on this server (PLATFORM_IDENTITY is not local).", { code: "LOCAL_SIGN_IN_OFF" });
    // PF-28 part 2a: the door's own gate first (closed in production: 403 whatever the body; check_forms_qa53, QA-621), then
    // the body through the one input rule (batch 44935069729).
    const body = parseInput(LocalSignInBody, input);
    if (typeof body.firmKey !== "string" || !body.firmKey) return problem(FIELD_ERROR_STATUS, "Choose the firm", "Give the firm key.", { code: "FIRM_REQUIRED" });
    // PF-12b part 2: the firm through the narrow definer lookup (its id only), then its row is read as that firm.
    const key = body.firmKey, firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${key}) as f`)[0]?.f;
    const firm = firmId ? await withFirm(firmId, () => this.db.platformFirm.findUnique({ where: { key }, select: { id: true, key: true, status: true } })) : null;
    // PF-11c (break m1): a closed firm's door issues no token and writes no sign-in line.
    if (firm?.status === "DELETED") return problem(401, "Account closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
    if (firm?.status === "SECURITY_LOCK") return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" });
    if (firm) enterFirm(firm.id);   // PF-12: the rest of the sign-in runs as this firm
    const who = typeof body.actorId === "string" && body.actorId ? { actorId: body.actorId } : { email: emailOf(body.email) };
    const staff = firm && await this.db.platformStaff.findFirst({ where: firmScope(firm.id, who) });
    if (!firm || !staff) return unauthorized("No staff member signs in with that firm key and work email.", "UNKNOWN_STAFF");
    if (staff.status !== "ACTIVE") return unauthorized("This staff account is not active. Ask your firm's Owner or Admin.", "STAFF_NOT_ACTIVE");
    if (body.secondStep !== true) return unauthorized("Two-step sign-in is required for every staff member: finish the second step (secondStep: true).", "TWO_STEP_REQUIRED");
    // The new session starts after the last sign-in and the last revocation (a deactivation in the same millisecond).
    const authMs = await this.recordSignIn(firm.id, firm.key, staff.id, "local stand-in", (last, revoked) => Math.max(this.clock.now(), (last ?? 0) + 1, (revoked ?? 0) + 1));
    if (authMs === "inactive") return unauthorized("This staff account is not active. Ask your firm's Owner or Admin.", "STAFF_NOT_ACTIVE");   // deactivated while signing in (J-5 B2)
    if (authMs === "locked") return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" });   // locked while signing in (round 3 breaker M1)
    if (authMs === null) return unauthorized("No staff member signs in with that firm key and work email.", "UNKNOWN_STAFF");
    return { token: this.port.issue(staff.id, { authTimeMs: authMs, secondStep: true }), tokenType: "Bearer", expiresIn: 3600, staffId: staff.id, firmKey: firm.key };
  }

  /** PF-4bs part 2a: after the sign-in page's password and code (session/sign-in.ts), the local stand-in's session. The
   *  sign-in is recorded as at the local door (older session ended, one audit line), read as the person's firm. */
  /** `via` (PF-4bp part 3): how the person proved it, on the sign-in audit line ("passkey, local stand-in" from the passkey door). */
  async localSessionAfterCode(staffId: string, via = "sign-in page, local stand-in") {
    if (!(this.port instanceof LocalIdentity)) return problem(403, "Not available", "The local sign-in stand-in is off on this server (PLATFORM_IDENTITY is not local).", { code: "LOCAL_SIGN_IN_OFF" });
    const firmId = UUID.test(staffId) ? (await this.db.$queryRaw<{ f: string | null }[]>`select platform_staff_firm(${staffId}::uuid, null::text)::text as f`)[0]?.f : null;
    const firm = firmId ? await withFirm(firmId, () => this.db.platformFirm.findUnique({ where: { id: firmId }, select: { id: true, key: true, status: true } })) : null;
    if (!firm) return unauthorized("That email and password don't match.", "SIGN_IN_REFUSED");
    if (firm.status === "DELETED") return problem(401, "Account closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
    if (firm.status === "SECURITY_LOCK") return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" });   // PF-27: locked between the two steps
    const authMs = await withFirm(firm.id, () => this.recordSignIn(firm.id, firm.key, staffId, via, (last, revoked) => Math.max(this.clock.now(), (last ?? 0) + 1, (revoked ?? 0) + 1)));
    if (authMs === "inactive") return unauthorized("This staff account is not active. Ask your firm's Owner or Admin.", "STAFF_NOT_ACTIVE");
    if (authMs === "locked") return problem(401, "Account locked", FIRM_LOCKED, { code: "FIRM_LOCKED" });   // locked while the sign-in is recorded (PF-27 round 3 M1)
    if (authMs === null) return unauthorized("That email and password don't match.", "SIGN_IN_REFUSED");
    return { token: this.port.issue(staffId, { authTimeMs: authMs, secondStep: true }), tokenType: "Bearer", expiresIn: 3600 };
  }

  async me(s: StaffContext) {
    const staff = await this.db.platformStaff.findFirst({ where: firmScope(s.firmId, { id: s.staffId }), include: { credential: { select: { id: true } } } });
    if (!staff) return notInFirm("staff member");
    return { staffId: s.staffId, firmId: s.firmId, firmKey: s.firmKey, displayName: staff.displayName, email: staff.email, roles: s.roles, keys: s.keys, duties: s.duties, licensed: !!staff.credential, via: s.via };
  }

  // ------------------------------------------------------------------------------------------------------ shared rules
  /** One transaction holding the firm's row lock. Under the lock the actor is checked again (break m2): a request already
   *  past the guard when its sender was deactivated, or signed in elsewhere, changes nothing. */
  private inFirm<T>(actor: StaffContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
    const id = firmScope(actor.firmId).firmId;
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`select id from platform_firm where id = ${id}::uuid for no key update`;   // serializes staff changes; never blocks a sign-in's key share (J-5 B1)
      const me = await tx.platformStaff.findFirst({ where: firmScope(id, { id: actor.staffId }), select: { status: true, grants: { where: { endedAt: null }, select: { role: true } } } });
      const rev = await tx.platformSessionRevocation.findFirst({ where: firmScope(id, { staffId: actor.staffId }), orderBy: { revokedAt: "desc" }, select: { revokedAt: true } });
      if (me?.status !== "ACTIVE" || (rev && actor.authTime * 1000 <= rev.revokedAt.getTime())) unauthorized("Your session ended before this change was made. Sign in again.", "SESSION_REVOKED");
      // Review m3: roles changed since the guard read them (someone who just lost the Owner role cannot still give it).
      if ([...me.grants.map((g) => g.role)].sort().join() !== [...actor.roles].sort().join()) problem(409, "Your roles changed", "Your roles changed while this was being sent. Nothing was saved; try again.", { code: "ROLES_CHANGED" });
      return fn(tx);
    });
  }

  /** Seats used = ACTIVE + SUSPENDED staff + invitations neither accepted, revoked nor expired (database clock); the
   *  limit is the live subscription's plan (AG-1-13, AG1-D3), read through EntitlementPort's real adapter in this same
   *  transaction (PF-15: the one plan-limit check; fail closed with no live plan). One check for `adding` more people:
   *  `fit` is how many of them the plan takes (all of them when allowed). Shared by seatCheck and the batch (PF-4c1b). */
  private async seatRoom(tx: Tx, firmId: string, adding: number) {
    const now = () => this.clock.now(), limits = new PgEntitlements(tx, now);
    const plan = await seatLimitOf(tx, firmId, now);   // the limit and the plan it is (a booked lower plan: that plan, QA-774)
    const used = await seatsUsed(tx, firmId);
    const r = await limits.check(firmId, "seats", used + Math.max(adding, 1) - 1);   // one more is allowed below the limit, so `adding` fit while used + adding - 1 is below it
    const limit = r.allowed ? (plan.limit ?? 0) : r.limit;
    return { allowed: r.allowed, limit, used, fit: r.allowed ? adding : Math.max(0, Math.min(adding, limit - used)), plan };
  }

  /** The single-person seat check: over the limit 409 PLAN_LIMIT_REACHED, with the seats after this addition and how many
   *  to remove. Answers the seat line. */
  private async seatCheck(tx: Tx, firmId: string, adding = 1) {
    const { allowed, limit, used, plan } = await this.seatRoom(tx, firmId, adding);
    const afterInvites = used + adding, removeCount = allowed ? 0 : Math.max(1, afterInvites - limit);
    if (!allowed) problem(409, "Plan limit reached", plan.planCode
      ? `Your ${plan.booked ? "booked plan" : "plan"} (${plan.limitPlanName}) allows ${limit} ${limit === 1 ? "person" : "people"}, counting active, suspended and invited people (${used} now). Revoke a pending invitation or deactivate someone first, or change the plan.`
      : "Your firm has no live subscription, so nobody can be added.", { code: "PLAN_LIMIT_REACHED", metric: "seats", limit, used, upgradePath: "Change the plan in Settings, Billing.", seatsLimit: limit, seatsUsed: used, afterInvites, removeCount });
    return { seatsLimit: limit, seatsUsed: used, afterInvites };
  }

  /** The guardrails on giving or removing roles (contracts §7 §1.2; SA-6-29, AG-1-60, -66, -42). */
  private async roleRules(actor: StaffContext, targetId: string | null, added: PlatformRole[], removed: PlatformRole[], reason: string | null, tx: Tx) {
    if (targetId === actor.staffId) forbidden("Nobody changes their own roles. Ask another Owner or Admin.", "OWN_ROLES");
    if (added.includes("OWNER") || removed.includes("OWNER")) {
      if (!actor.roles.includes("OWNER")) forbidden("Only an Owner gives or removes the Owner role.", "OWNER_ONLY");
      if (!reason) problem(FIELD_ERROR_STATUS, "Give a reason", "Giving or removing the Owner role needs a written reason.", { code: "REASON_REQUIRED" });
      this.stepUp(actor, "giving or removing the Owner role");
    }
    if (added.length) {
      const held = new Set(actor.keys);
      const needed = await tx.platformRolePermission.findMany({ where: { role: { in: added } }, select: { role: true, permissionKey: true } });
      const beyond = [...new Set(needed.filter((k) => !held.has(k.permissionKey)).map((k) => k.role))];
      if (beyond.length) forbidden(`You can give only roles whose every permission you hold yourself; ${beyond.join(", ")} holds permissions you do not.`, "ROLE_BEYOND_OWN_KEYS");
    }
  }

  /** An Owner-level change needs an identity check (sign-in) in the last 5 minutes (AG-1-42): 401, sign in again (PF-4b). */
  private stepUp(actor: StaffContext, what: string) { requireStepUp(actor, this.clock.now(), what); }

  /** The only-Owner guard (SA-6-44, AG-1-22, BR-27): refusing writes an audit line of its own, kept although the change is
   *  refused. Called inside the locked transaction; returns true when the change must be refused. */
  private async onlyOwner(tx: Tx, actor: StaffContext, targetId: string): Promise<boolean> {
    const owners = await tx.platformRoleGrant.findMany({ where: firmScope(actor.firmId, { role: "OWNER" as const, endedAt: null, staff: { status: "ACTIVE" as const } }), select: { staffId: true } });
    return owners.length === 1 && owners[0].staffId === targetId;
  }
  private async refuseOnlyOwner(actor: StaffContext, targetId: string, attempted: string): Promise<never> {
    await this.db.$transaction(async (tx) => auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.only_owner_refused", entityKey: targetId, summary: `refused: ${attempted} the firm's only active Owner`, detail: { staffId: targetId, attempted }, before: null, after: null }));
    return forbidden(ONLY_OWNER, "ONLY_OWNER");
  }

  private async target(tx: Tx, firmId: string, id: string) {
    if (!UUID.test(id)) return notInFirm("staff member");
    const t = await tx.platformStaff.findFirst({ where: firmScope(firmId, { id: id.toLowerCase() }), include: { grants: { where: { endedAt: null } } } });
    return t ?? notInFirm("staff member");
  }

  // --------------------------------------------------------------------------------------------------------- the changes
  async changeRoles(actor: StaffContext, id: string, body: { roles?: unknown; reason?: unknown }) {
    const to = rolesOf(body.roles), reason = reasonOf(body.reason, false);
    let refuse = false;
    const out = await this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);
      const from = t.grants.map((g) => g.role);
      const added = to.filter((r) => !from.includes(r)), removed = from.filter((r) => !to.includes(r));
      await this.roleRules(actor, t.id, added, removed, reason, tx);
      if (!added.length && !removed.length) return { staffId: t.id, roles: from, changed: false };
      if (removed.includes("OWNER") && t.status === "ACTIVE" && await this.onlyOwner(tx, actor, t.id)) { refuse = true; return null; }
      const now = new Date(this.clock.now());
      for (const g of t.grants.filter((g) => removed.includes(g.role))) await tx.platformRoleGrant.update({ where: { id: g.id }, data: { endedAt: now, endedBy: actorWord(actor.staffId), endReason: reason ?? "roles changed" } });
      for (const role of added) await tx.platformRoleGrant.create({ data: { firmId: actor.firmId, staffId: t.id, role, grantedBy: actorWord(actor.staffId), grantedAt: now } });
      await auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.roles_changed", entityKey: t.id, summary: `roles changed: ${from.join(", ") || "none"} → ${to.join(", ")}`, detail: { staffId: t.id, before: from, after: to, reason }, before: { roles: from }, after: { roles: to } });
      // PF-6b ruling 2 (b): a role that brings money keys writes its own line (the one shared helper, PF-6m).
      await writeMoneyKeysGranted(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), staffId: t.id, roles: added });
      await tx.moduleEvent.create({ data: { firmId: actor.firmId, type: EVENT.STAFF_ROLES_CHANGED, subjectId: t.id, payload: StaffEventPayload.parse({ staffId: t.id }) } });   // last (m8)
      return { staffId: t.id, roles: to, changed: true };
    });
    if (refuse) return this.refuseOnlyOwner(actor, id.toLowerCase(), "removing the Owner role from");
    return out!;
  }

  async deactivate(actor: StaffContext, id: string, body: { reason?: unknown; tasks?: unknown; work?: unknown }) {
    const reason = reasonOf(body.reason, true, "deactivation reason")!;
    // AG1-LEAVER: `work` covers every module, tasks included, so the two are never sent together.
    if (body.work !== undefined && body.tasks !== undefined) problem(FIELD_ERROR_STATUS, "Nothing changed", "Send work (all their open work) or tasks, not both.", { code: "INVALID", fields: { work: "Send work or tasks, not both." } });
    let refuse = false, after: (() => Promise<void>)[] = [];
    // AG1-LEAVER (fresh-review I1): a module's outside reads (the new host's calendar) run fresh before the transaction.
    const prepared = await prepareWork(this.db, { firmId: actor.firmId, firmKey: actor.firmKey, leaverId: id }, body.work);
    const out = await this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);
      if (t.status === "DEACTIVATED") return problem(409, "Already deactivated", "This person is already deactivated.", { code: "ALREADY_DEACTIVATED" });
      const isOwner = t.grants.some((g) => g.role === "OWNER");
      // An Owner is deactivated only by an Owner (the Owner role is protected the same way, SA-6-29; else an Admin could
      // remove an Owner by deactivating them).
      if (isOwner && !actor.roles.includes("OWNER")) forbidden("Only an Owner deactivates an Owner.", "OWNER_ONLY");
      if (isOwner) this.stepUp(actor, "deactivating an Owner");   // break M3: the same check as removing the Owner role
      if (isOwner && t.status === "ACTIVE" && await this.onlyOwner(tx, actor, t.id)) { refuse = true; return null; }
      await tx.platformStaff.update({ where: { id: t.id }, data: { status: "DEACTIVATED", deactivationReason: reason } });
      // Read after the update: it waited for any sign-in holding the person's row, so that sign-in is seen here, and later
      // ones wait for this change and find them deactivated. Never before their latest sign-in (the stand-in may date one a
      // few ms ahead of the clock): every session they have ends (J-5 B2).
      const last = (await tx.platformStaff.findFirst({ where: firmScope(actor.firmId, { id: t.id }), select: { lastSignInAt: true } }))?.lastSignInAt?.getTime() ?? 0;
      const now = new Date(Math.max(this.clock.now(), last));
      await tx.platformSessionRevocation.create({ data: { firmId: actor.firmId, staffId: t.id, revokedAt: now, reason: "deactivated" } });
      // PF-29e: the request's `tasks` choice moves their open tasks in this transaction (a refusal rolls it all back).
      const tasks = await handOverOnDeactivate(tx, { firmId: actor.firmId, actor: actorWord(actor.staffId), leaverId: t.id }, body.tasks);
      // AG1-LEAVER: "Hand all open work to ___" (or skip), every module in this transaction, never blocking the lock-out:
      // a module's refusal or failure moves nothing and the person is still deactivated (applyWork's savepoint).
      const work = await applyWork(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), leaverId: t.id, leaverName: t.displayName, prepared }, body.work, true);
      after = work?.after ?? [];
      await auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.deactivated", entityKey: t.id, summary: "a staff member was deactivated; their sessions ended at once", detail: { staffId: t.id, from: t.status, reason }, before: { status: t.status, deactivationReason: t.deactivationReason }, after: { status: "DEACTIVATED", deactivationReason: reason } });
      await tx.moduleEvent.create({ data: { firmId: actor.firmId, type: EVENT.STAFF_DEACTIVATED, subjectId: t.id, payload: StaffEventPayload.parse({ staffId: t.id }) } });   // last (m8)
      return { staffId: t.id, status: "DEACTIVATED" as const, tasksMoved: tasks?.moved ?? 0, ...(work ? { work: work.outcome } : {}) } as { staffId: string; status: "DEACTIVATED"; tasksMoved: number; work?: WorkOutcome };
    });
    if (refuse) return this.refuseOnlyOwner(actor, id.toLowerCase(), "deactivating");
    await afterWork(after);   // a moved booking's emails and calendar events, once committed
    return out!;
  }

  async reactivate(actor: StaffContext, id: string, body: { reason?: unknown }) {
    const reason = reasonOf(body.reason, true, "reactivation reason")!;
    return this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);
      if (t.status !== "DEACTIVATED") return problem(409, "Not deactivated", "Only a deactivated person can be reactivated.", { code: "NOT_DEACTIVATED" });
      if (t.grants.some((g) => g.role === "OWNER") && !actor.roles.includes("OWNER")) forbidden("Only an Owner reactivates an Owner.", "OWNER_ONLY");
      if (t.grants.some((g) => g.role === "OWNER")) this.stepUp(actor, "reactivating an Owner");   // break M3
      await this.seatCheck(tx, actor.firmId);
      await tx.platformStaff.update({ where: { id: t.id }, data: { status: "ACTIVE", deactivationReason: null } });
      await auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.reactivated", entityKey: t.id, summary: "a staff member was reactivated (they sign in again)", detail: { staffId: t.id, reason }, before: { status: t.status, deactivationReason: t.deactivationReason }, after: { status: "ACTIVE", deactivationReason: null } });
      return { staffId: t.id, status: "ACTIVE" as const };
    });
  }

  /** A person's licence record (AG-1-30, -31): their own without a key, anyone's with agent/firm-credential:manage. */
  async saveCredential(actor: StaffContext, id: string, body: { representativeType?: unknown; licensingBody?: unknown; licenceNumber?: unknown }) {
    const own = id.toLowerCase() === actor.staffId;
    const data = { representativeType: textOf(body.representativeType, "representative type"), licensingBody: textOf(body.licensingBody, "licensing body"), licenceNumber: textOf(body.licenceNumber, "licence number") };
    const saved = await this.inFirm(actor, async (tx) => {
      const t = await this.target(tx, actor.firmId, id);   // another firm's id: 404 first, whatever the key (break m6)
      if (!own && !actor.keys.includes("agent/firm-credential:manage")) forbidden("You can change only your own licence record.", "NOT_ALLOWED");
      const before = await tx.platformStaffCredential.findFirst({ where: firmScope(actor.firmId, { staffId: t.id }) });
      const changed = (Object.keys(data) as (keyof typeof data)[]).filter((k) => !before || before[k] !== data[k]);
      await tx.platformStaffCredential.upsert({ where: { firmId_staffId: { firmId: actor.firmId, staffId: t.id } }, create: { firmId: actor.firmId, staffId: t.id, ...data, updatedBy: actorWord(actor.staffId) }, update: { ...data, updatedBy: actorWord(actor.staffId) } });
      // R1.8 (QA-594): the licence record's type and body before and after; the licence number itself is never written to
      // an audit line (AG-1-31: licence numbers are never logged; BR-8): only whether it changed (a question for the tech
      // lead on #2527, P-687 against AG-1-31).
      await auditStaff(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.staff.credential_saved", entityKey: t.id, summary: `a licence record was ${before ? "changed" : "added"} (${own ? "their own" : "by an Owner or Admin"})`, detail: { staffId: t.id, fieldsChanged: changed, own },
        before: before ? { representativeType: before.representativeType, licensingBody: before.licensingBody } : null,
        after: { representativeType: data.representativeType, licensingBody: data.licensingBody, licenceNumberChanged: !before || before.licenceNumber !== data.licenceNumber } });
      return { staffId: t.id, representativeType: data.representativeType, licensingBody: data.licensingBody, saved: true };
    });
    // PF-4c part 2 (AG-1-34): a number that does not match the body's format in the pack is saved with a soft warning,
    // never refused; no validity, expiry or register look-up (AG1-D19). The warning names the body, never the number.
    // Read after the commit (review m1): the pattern never runs while the firm's row is locked.
    const warning = licenceWarning(bodyNamed(data.licensingBody), data.licenceNumber);
    return warning ? { ...saved, warning } : saved;
  }

  // ------------------------------------------------------------------------------------------------------- invitations
  private static token() { const token = randomBytes(32).toString("base64url"); return { token, hash: createHash("sha256").update(token).digest("hex") }; }

  /** Inserts an invitation measured from the database's clock (72 hours from now()); the token is kept only as a hash and
   *  is not returned (contracts §7: no token returned by a route; PF-4b's MailPort sends the link). */
  private async insertInvitation(tx: Tx, firmId: string, email: string, roles: PlatformRole[], by: string, displayName: string | null = null) {
    const { token, hash } = PlatformIdentity.token();
    const [row] = await tx.$queryRaw<{ id: string; expires_at: Date; created_at: Date }[]>`insert into platform_invitation (id, firm_id, email, roles, token_hash, invited_by, expires_at, display_name)
      values (gen_random_uuid(), ${firmId}::uuid, ${email}, ${roles}::"PlatformRole"[], ${hash}, ${by}, now() + interval '72 hours', ${displayName}) returning id, expires_at, created_at`;
    return { ...row, token };
  }

  /** PF-4b: the invitation email, after the commit (a rolled-back invite sends nothing). The plain token is never in a
   *  table or a log line; it is in the email's link, which since PF-19r is the rendered message MessagePort keeps under
   *  msg/<firm>/outbox/ until it is sent (unsealed: question to the tech lead on the PF-19r PR). A failed send leaves the
   *  invitation pending (resend sends a new link). `emailHeld`: the firm's daily cap holds it until the next day.
   *  PF-4bs part 4: the link is absolute (session/links.ts); in production with no public address nothing is sent. */
  private async emailInvitation(actor: StaffContext, to: string, token: string, name: string | null = null): Promise<{ emailed: boolean; emailHeld?: typeof HELD_DAILY_LIMIT }> {
    if (!this.mail) return { emailed: false };
    try {
      const firm = await this.db.platformFirm.findUnique({ where: { id: actor.firmId }, select: { operatingName: true } });
      const sent = await this.mail.send({ firmId: actor.firmId, to, replyTo: SYSTEM_REPLY_TO, class: "TRANSACTIONAL", templateKey: "identity.invitation", subject: `You are invited to join ${firm?.operatingName ?? "your firm"}`.replace(/[\r\n]+/g, " ").slice(0, 200),
        text: `${name ? `Hello ${name},\n\n` : ""}You are invited to join ${firm?.operatingName ?? "a firm"} on Expat Ready.\nOpen your invitation: ${publicLink(`/invitation#t=${token}`)}\nIt works for 72 hours. If you did not expect this, ignore this email.` });
      return heldOf(sent) ? { emailed: true, emailHeld: HELD_DAILY_LIMIT } : { emailed: true };
    } catch { return { emailed: false }; }
  }

  /** One person's invitation checks, shared by the single invite and every row of the batch (PF-4c): the role rules, then
   *  already on the staff, then already invited. Throws the refusal (the batch turns it into the row's flag). */
  private async rowCheck(tx: Tx, actor: StaffContext, email: string, roles: PlatformRole[], reason: string | null) {
    await this.roleRules(actor, null, roles, [], reason, tx);
    await this.personCheck(tx, actor, email);
  }
  /** The person half of rowCheck: already on the staff, then already invited. */
  private async personCheck(tx: Tx, actor: StaffContext, email: string) {
    if (await tx.platformStaff.findFirst({ where: firmScope(actor.firmId, { email }), select: { id: true } })) problem(409, "Already on your staff", "This person is already on your firm's staff.", { code: "ALREADY_STAFF" });
    const [{ open }] = await tx.$queryRaw<{ open: number }[]>`select count(*)::int as open from platform_invitation where firm_id = ${actor.firmId}::uuid and email = ${email} and accepted_at is null and revoked_at is null and expires_at > now()`;
    if (open) problem(409, "Already invited", "This person already has a pending invitation: resend it instead.", { code: "ALREADY_INVITED" });
  }

  async invite(actor: StaffContext, body: { email?: unknown; roles?: unknown; reason?: unknown; displayName?: unknown }) {
    const email = emailOf(body.email), roles = rolesOf(body.roles), reason = reasonOf(body.reason, false), displayName = displayNameOf(body.displayName);
    const out = await this.inFirm(actor, async (tx) => {
      await this.rowCheck(tx, actor, email, roles, reason);
      await this.seatCheck(tx, actor.firmId);
      const row = await this.insertInvitation(tx, actor.firmId, email, roles, actorWord(actor.staffId), displayName);
      await auditInvitation(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.invitation.created", entityKey: row.id, summary: `an invitation was sent (${roles.join(", ")}; 72 hours)`, detail: { invitationId: row.id, roles, reason }, before: null, after: { email, displayName, roles, expiresAt: new Date(row.expires_at).toISOString() } });
      return { id: row.id, email, roles, status: "PENDING" as const, expiresAt: row.expires_at, token: row.token };
    });
    const { token, ...answer } = out;
    await featureUsed(actor.firmId, PLAN_GATED.staffInvite);   // QA-877 (SA-9-9a): one usage line
    return { ...answer, ...(await this.emailInvitation(actor, email, token)) };
  }

  /** PF-4c part 1b (P-727, AG-1-69; reverses part 1's all-or-nothing): one form of 1-50 rows in one locked transaction
   *  (the firm's row lock takes two batches, or a batch and a single invite, one after the other). Every row is checked
   *  and flagged on its own row; the seat limit is read once, through EntitlementPort, for the rows with no flag, and
   *  those rows take the free seats in row order: the rows past the limit are flagged OVER_SEAT_LIMIT. Every row with no
   *  flag gets one invitation and one audit line in the transaction, and one email after the commit (a failed send
   *  leaves that invitation pending, emailed: false). Answers 200 with `invited` and `flagged` (each flagged row with its
   *  reason; nothing flagged is sent). No Owner in a batch. */
  async inviteBatch(actor: StaffContext, body: { rows?: unknown }) {
    const rows = batchRowsOf(body, actor.roles.includes("OWNER"));
    const out = await this.inFirm(actor, async (tx) => {
      // rowCheck's two halves, each run whenever its input is valid, so every problem of a row shows at once (review m1).
      for (const r of rows) {
        if (r.roles && !r.roles.includes("OWNER")) try { await this.roleRules(actor, null, r.roles, [], null, tx); } catch (e) { r.flags.push(flagOf(e)); }
        if (r.email && !r.flags.some((f) => f.code === "DUPLICATE_IN_FORM")) try { await this.personCheck(tx, actor, r.email); } catch (e) { r.flags.push(flagOf(e)); }
      }
      const valid = rows.filter((r) => !r.flags.length);
      const room = await this.seatRoom(tx, actor.firmId, valid.length);   // the form's one EntitlementPort check (seatRoom)
      const over = overSeatWords(room.limit, room.plan.planCode ? room.plan.limitPlanName : null, room.plan.booked);
      for (const r of valid.slice(room.fit)) r.flags.push({ code: "OVER_SEAT_LIMIT", detail: over });
      const made = [];
      for (const r of valid.slice(0, room.fit)) {
        const row = await this.insertInvitation(tx, actor.firmId, r.email!, r.roles!, actorWord(actor.staffId), r.name);   // R1.20: the row's name is kept, as the single invite's (PF-4dn)
        await auditInvitation(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.invitation.created", entityKey: row.id, summary: `an invitation was sent (${r.roles!.join(", ")}; 72 hours; one of ${room.fit} in one form)`, detail: { invitationId: row.id, roles: r.roles, reason: null, batch: true }, before: null, after: { email: r.email!, displayName: r.name, roles: r.roles!, expiresAt: new Date(row.expires_at).toISOString() } });
        made.push({ row: r.row, id: row.id, email: r.email!, roles: r.roles!, status: "PENDING" as const, expiresAt: row.expires_at, token: row.token, name: r.name });
      }
      return { made, seatsLimit: room.limit, seatsUsed: room.used + made.length };
    });
    if (out.made.length) await featureUsed(actor.firmId, PLAN_GATED.staffInvite);   // QA-877 (SA-9-9a): one usage line
    const invited = [];
    for (const { token, name, ...m } of out.made) invited.push({ ...m, ...(await this.emailInvitation(actor, m.email, token, name)) });
    const flagged = rows.filter((r) => r.flags.length).map((r) => ({ row: r.row, email: r.email, reason: r.flags[0].code, detail: r.flags[0].detail, flags: r.flags }));
    // PF-19r (DW5): the rows the daily cap holds, by their form row (they go out with the next day's first sends).
    const held = invited.filter((i) => i.emailHeld).map((i) => i.row);
    return { invited, flagged, seatsLimit: out.seatsLimit, seatsUsed: out.seatsUsed, ...(held.length ? { heldRows: held } : {}) };
  }

  async invitations(actor: StaffContext) {
    const firmId = firmScope(actor.firmId).firmId;
    const rows = await this.db.$queryRaw<{ id: string; email: string; roles: PlatformRole[]; created_at: Date; expires_at: Date; status: string }[]>`select id, email, roles::text[] as roles, created_at, expires_at,
      case when accepted_at is not null then 'ACCEPTED' when revoked_at is not null then 'REVOKED' when expires_at <= now() then 'EXPIRED' else 'PENDING' end as status
      from platform_invitation where firm_id = ${firmId}::uuid order by created_at desc, id`;
    return { invitations: rows.map((r) => ({ id: r.id, email: r.email, roles: r.roles, status: r.status, createdAt: r.created_at, expiresAt: r.expires_at })) };
  }

  private async openInvitation(tx: Tx, firmId: string, id: string) {
    if (!UUID.test(id)) return notInFirm("invitation");
    const inv = await tx.platformInvitation.findFirst({ where: firmScope(firmId, { id: id.toLowerCase() }) });
    if (!inv) return notInFirm("invitation");
    if (inv.acceptedAt || inv.revokedAt) return problem(409, "Not pending", `This invitation was already ${inv.acceptedAt ? "accepted" : "revoked"}.`, { code: "INVITATION_CLOSED" });
    return inv;
  }

  /** Resend: the old link is void (revoked) and a new one runs 72 hours from now; the seat is checked again (an expired
   *  invitation held no seat). */
  async resend(actor: StaffContext, id: string, body: { reason?: unknown } = {}) {
    const reason = reasonOf(body.reason, false);
    const out = await this.inFirm(actor, async (tx) => {
      const old = await this.openInvitation(tx, actor.firmId, id);
      // Break M2: resending gives the invitation's roles again, so the same rules as inviting apply (an Admin cannot resend
      // an Owner invitation, nor one with a role holding keys it lacks).
      await this.roleRules(actor, null, old.roles, [], reason, tx);
      await tx.$executeRaw`update platform_invitation set revoked_at = now() where id = ${old.id}::uuid`;
      await this.seatCheck(tx, actor.firmId);
      const row = await this.insertInvitation(tx, actor.firmId, old.email, old.roles, actorWord(actor.staffId), old.displayName);   // PF-4dn: the name goes with the new link
      await auditInvitation(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.invitation.resent", entityKey: row.id, summary: "an invitation was sent again; the old link no longer works", detail: { invitationId: row.id, replaces: old.id, roles: old.roles }, before: null, after: { email: old.email, displayName: old.displayName, roles: old.roles, expiresAt: new Date(row.expires_at).toISOString(), replaces: old.id } });
      return { id: row.id, replaces: old.id, email: old.email, roles: old.roles, status: "PENDING" as const, expiresAt: row.expires_at, token: row.token };
    });
    const { token, ...answer } = out;
    return { ...answer, ...(await this.emailInvitation(actor, answer.email, token)) };
  }

  async revoke(actor: StaffContext, id: string) {
    return this.inFirm(actor, async (tx) => {
      const inv = await this.openInvitation(tx, actor.firmId, id);
      await tx.$executeRaw`update platform_invitation set revoked_at = now() where id = ${inv.id}::uuid`;
      await auditInvitation(tx, { firmId: actor.firmId, firmKey: actor.firmKey, actor: actorWord(actor.staffId), action: "platform.invitation.revoked", entityKey: inv.id, summary: "an invitation was revoked (its seat is free)", detail: { invitationId: inv.id }, before: { status: "PENDING" }, after: { status: "REVOKED" } });
      return { id: inv.id, status: "REVOKED" as const };
    });
  }
}
