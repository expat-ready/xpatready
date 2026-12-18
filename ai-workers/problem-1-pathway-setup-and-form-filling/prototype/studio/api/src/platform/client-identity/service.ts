// PF-4p part 1 (R1.62; P-584 (4); AG-15-3, -38, AG16-23; SA-2-35): who a client's token is, and what a client reads of their own. The guard
// asks this service; the rest runs as the account's firm under PF-12's wall (its firm via the definer lookup platform_client_account_firm).
// Own cases are those whose case-side client names the account's person (case_client.fo_person_id), in CaseSummaryPort's shape (contract
// §3.5); any other id is the same 404. Sessions: sessions_ended_at per account; a sign-in starts after the last sign-in and ending.
// The local stand-in runs with PLATFORM_IDENTITY=local; otherwise every client token is refused until the client Cognito pool is wired.
import { Inject, Injectable, Optional } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { platformConfig } from "../config/settings.ts";
import { enterFirm, firmScope, notInFirm, withFirm } from "../firm-scope.ts";
import { FIELD_ERROR_STATUS, parseInput, strict } from "../http/input.ts";
import { problem, unauthorized } from "../identity/keys.ts";
import { IdentityRefused, PlatformClock, type IdentityPort } from "../identity/port.ts";
import { IDENTITY_PORT } from "../identity/service.ts";
import { logPort } from "../observability/log.ts";
import { firmAllows } from "./firm-allows.ts";
import { clientActorWord, type ClientContext } from "./keys.ts";
import { ClientLocalIdentity } from "./local.ts";
import { portalOn } from "./portal-switch.ts";

type Tx = Prisma.TransactionClient;
export const CLIENT_IDENTITY_PORT = Symbol("ClientIdentityPort");
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ClientLocalSignInBody = strict({ firmKey: z.string().max(100), email: z.string().max(320) });
const UNKNOWN = "No client portal account signs in with that firm and email.";
export const PAUSED = "Your access to the portal is paused. Contact your firm.";
const ENDED = "This portal account is closed. Contact your firm.";
/** QA-1421: the line "Stay signed in" writes; the staff panel's "A session may be open now" reads its newest. */
export const KEPT_ACTION = "platform.client.session_kept";
/** QA-1421 (Sample, the Lead to confirm): Stay signed in at most 11 times per sign-in, so a session lasts at most 12 of its
 *  lengths (12 hours); WCAG 2.2 SC 2.2.1 asks to allow at least ten extensions. */
export const STAY_LIMIT = 11;
export const STAY_LIMIT_WORDS = "You've stayed signed in for as long as the portal allows. Sign in again to carry on.";
const FIRM_CLOSED = "This firm's portal is closed. Sign-in is no longer possible.";
/** The port this server's configuration names: the stand-in with PLATFORM_IDENTITY=local; otherwise one that refuses every
 *  client token, saying so (the client Cognito pool is not wired yet). */
export function clientIdentityPortFromConfig(clock: PlatformClock): IdentityPort {
  const c = platformConfig().identity;
  if (c.via === "local") return new ClientLocalIdentity(c.localSecret ? c.localSecret.reveal() : null, () => clock.now(), c.clientTestSessionSeconds);
  return { via: "cognito", async verify() { throw new IdentityRefused("Client sign-in is not set up on this server yet.", "SIGN_IN_NOT_SET_UP"); } };
}
/** An account's status as the words a client reads (401 at sign-in and at every request). */
function refuseStatus(status: string): never {
  if (status === "SUSPENDED") return problem(401, "Access paused", PAUSED, { code: "CLIENT_PAUSED" });
  if (status === "REVOKED") return problem(401, "Account closed", ENDED, { code: "CLIENT_REVOKED" });
  return problem(401, "Not active yet", "This portal account is not active yet. Open the invitation your firm sent you.", { code: "CLIENT_NOT_ACTIVE" });
}
/** PF-4pw (break M2): a merged-away record's account signs in no more; the firm invites the surviving record. */
function refuseMerged(): never {
  return problem(401, "Account moved", "Your firm has updated your client record, so this portal account no longer opens. Contact your firm for a new invitation.", { code: "CLIENT_MERGED" });
}
/** The email as stored: NFC, lower case, no space of any kind at either end (the database check refuses any inside). */
const EDGE_SPACE = new Set([..." \t\n\v\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u200b\u2028\u2029\u202f\u205f\u3000\ufeff"]);
const normalEmail = (v: string) => { const c = [...v.normalize("NFC")]; let i = 0, j = c.length; while (i < j && EDGE_SPACE.has(c[i])) i++; while (j > i && EDGE_SPACE.has(c[j - 1])) j--; return c.slice(i, j).join("").toLowerCase(); };   // a scan, not a regex (CodeQL: polynomial regex on input)
@Injectable()
export class ClientIdentity {
  constructor(@Inject(Db) private readonly db: Db, @Inject(CLIENT_IDENTITY_PORT) readonly port: IdentityPort, @Inject(PlatformClock) private readonly clock: PlatformClock,
    /** The firm staff's port, when this app serves it: only to prove the two are never one (P-584 (4)). */
    @Optional() @Inject(IDENTITY_PORT) firmPort?: IdentityPort) {
    if (firmPort && firmPort === port) throw new Error("PF-4p: clients' sign-in and the firm staff's must be two ports (P-584 (4))");
  }

  /** The guard's work: a bearer token → the client, or a 401 at once (unknown, not active, session ended, firm closed). */
  async authenticate(token: string | undefined): Promise<ClientContext> {
    if (!token) return unauthorized("Sign in to your client portal first.", "NOT_SIGNED_IN");
    let id;
    try { id = await this.port.verify(token); } catch (e) { if (e instanceof IdentityRefused) return unauthorized(e.detail, e.code); throw e; }
    const accountId = "staffId" in id.lookup && UUID.test(id.lookup.staffId) ? id.lookup.staffId.toLowerCase() : null;
    const firmId = accountId && (await this.db.$queryRaw<{ f: string | null }[]>`select platform_client_account_firm(${accountId}::uuid) as f`)[0]?.f;
    if (!accountId || !firmId) return unauthorized(UNKNOWN, "UNKNOWN_CLIENT");
    return withFirm(firmId, async () => {
      const a = await this.db.platClientAccount.findFirst({ where: firmScope(firmId, { id: accountId }) });
      const firm = await this.db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, status: true } });
      if (!a || !firm) return unauthorized(UNKNOWN, "UNKNOWN_CLIENT");
      if (firm.status === "DELETED") return problem(401, "Portal closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
      if (a.status !== "ACTIVE") return refuseStatus(a.status);
      if (await this.mergedAway(firmId, a.personId)) return refuseMerged();   // PF-4pw (break M2; FO-9b's columns.ts: "refused at sign-in by the guard's person check")
      if (a.sessionsEndedAt && id.authTime * 1000 <= a.sessionsEndedAt.getTime()) return unauthorized("This session was ended. Sign in again.", "SESSION_ENDED");
      if (!(await firmAllows(firmId, "portal.read"))) return problem(403, "Not available", "This isn't available right now. Contact your firm.", { code: "FIRM_NOT_AVAILABLE" });
      return { accountId: a.id, firmId, firmKey: firm.key, personId: a.personId, email: a.email, authTime: id.authTime, via: id.via };
    });
  }

  /** The local stand-in's sign-in (POST /api/portal/session/local): firm key and email of an ACTIVE account. The password
   *  and the invitation are part 2's (activation); until then this door exists only on a local copy. */
  async localSignIn(input: unknown) {
    if (!(this.port instanceof ClientLocalIdentity)) return problem(403, "Not available", "The local client sign-in stand-in is off on this server (PLATFORM_IDENTITY is not local).", { code: "LOCAL_SIGN_IN_OFF" });
    const body = parseInput(ClientLocalSignInBody, input);
    if (!body.firmKey) return problem(FIELD_ERROR_STATUS, "Choose the firm", "Give the firm key.", { code: "FIRM_REQUIRED" });
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${body.firmKey}) as f`)[0]?.f;
    if (!firmId) return unauthorized(UNKNOWN, "UNKNOWN_CLIENT");
    const firm = await withFirm(firmId, () => this.db.platformFirm.findUnique({ where: { id: firmId }, select: { id: true, key: true, status: true } }));
    if (!firm) return unauthorized(UNKNOWN, "UNKNOWN_CLIENT");
    if (firm.status === "DELETED") return problem(401, "Portal closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
    enterFirm(firm.id);   // PF-12: the rest of the sign-in runs as this firm
    const a = await this.db.platClientAccount.findFirst({ where: firmScope(firm.id, { email: normalEmail(body.email) }) });
    if (!a) { logPort.warn("client_sign_in_unknown", { firmId: firm.id }); return unauthorized(UNKNOWN, "UNKNOWN_CLIENT"); }   // no account, nothing to name on a line (an email never goes on one)
    if (a.status === "ACTIVE" && (await this.mergedAway(firm.id, a.personId))) {
      await this.db.$transaction((tx) => this.line(tx, a, "platform.client.sign_in_refused", "a client's sign-in was refused (the record was merged into another)", { status: "MERGED" }, null, null));
      return refuseMerged();
    }
    if (a.status !== "ACTIVE") {
      await this.db.$transaction((tx) => this.line(tx, a, "platform.client.sign_in_refused", `a client's sign-in was refused (account ${a.status.toLowerCase().replace(/_/g, " ")})`, { status: a.status }, null, null));
      return refuseStatus(a.status);
    }
    const out = await this.db.$transaction(async (tx): Promise<{ refused: string } | { at: number }> => {
      const [row] = await tx.$queryRaw<{ last: Date | null; ended: Date | null; status: string }[]>`select last_sign_in_at as last, sessions_ended_at as ended, status::text as status from platform_client_account where id = ${a.id}::uuid and firm_id = ${firm.id}::uuid for update`;
      if (!row) return { refused: "REVOKED" };
      if (row.status !== "ACTIVE") {   // suspended or revoked while signing in: its own words and its refused line (breaker m5)
        await this.line(tx, a, "platform.client.sign_in_refused", `a client's sign-in was refused (account ${row.status.toLowerCase().replace(/_/g, " ")})`, { status: row.status }, null, null);
        return { refused: row.status };
      }
      const at = Math.max(this.clock.now(), (row.last?.getTime() ?? 0) + 1, (row.ended?.getTime() ?? 0) + 1);
      await tx.platClientAccount.update({ where: { id: a.id }, data: { lastSignInAt: new Date(at) } });
      await this.line(tx, a, "platform.client.sign_in", "a client signed in to the portal (local stand-in)", { via: "local stand-in" }, { lastSignInAt: row.last?.toISOString() ?? null }, { lastSignInAt: new Date(at).toISOString() });
      return { at };
    });
    if ("refused" in out) return refuseStatus(out.refused);
    return { token: (this.port as ClientLocalIdentity).issue(a.id, { authTimeMs: out.at }), tokenType: "Bearer", expiresIn: (this.port as ClientLocalIdentity).ttlSeconds, firmKey: firm.key };
  }

  /** QA-1421 (WCAG 2.2 SC 2.2.1 Timing Adjustable): "Stay signed in" (POST /api/portal/session/stay). The guard has already
   *  checked this session (known, ACTIVE, not ended, firm open), so no password is asked. A new token for the same account and
   *  the same sign-in time, lasting the session's own length again: sign-out or a password change still end it, as any session
   *  (auth_time against sessions_ended_at); a pause refuses it while it lasts (breaker S2). It is not a sign-in: last_sign_in_at
   *  does not move. It writes one line, `platform.client.session_kept` with the session's sign-in time, as the client (review r1
   *  I2): the staff panel's "A session may be open now" reads its time (staff/service.ts), and each renewal is on the trail.
   *  At most STAY_LIMIT per sign-in (review r1 I3, breaker M1): a token taken from a page cannot keep an account open for ever;
   *  counted under the account's row lock, so parallel calls cannot pass it. The client Cognito pool is not wired
   *  (clientIdentityPortFromConfig): there, every client token is refused at the guard, so this route is never reached. */
  async stay(c: ClientContext) {
    if (!(this.port instanceof ClientLocalIdentity)) return problem(401, "Sign in again", "Client sign-in is not set up on this server yet.", { code: "SIGN_IN_NOT_SET_UP" });
    const port = this.port, authTime = String(c.authTime);
    const out = await this.db.$transaction(async (tx): Promise<"ended" | "limit" | "kept"> => {
      const [row] = await tx.$queryRaw<{ ended: Date | null }[]>`select sessions_ended_at as ended from platform_client_account where id = ${c.accountId}::uuid and firm_id = ${c.firmId}::uuid for update`;
      if (!row || (row.ended && c.authTime * 1000 <= row.ended.getTime())) return "ended";   // ended while this call waited for the lock
      const used = await tx.auditEvent.count({ where: { firmId: c.firmId, action: KEPT_ACTION, entity: "platform_client_account", entityKey: c.accountId, detail: { path: ["authTime"], equals: authTime } } });
      if (used >= STAY_LIMIT) return "limit";
      await this.line(tx, { id: c.accountId, firmId: c.firmId, personId: c.personId }, KEPT_ACTION, "a client chose Stay signed in; the session goes on", { authTime }, null, null);
      return "kept";
    });
    if (out === "ended") return unauthorized("This session was ended. Sign in again.", "SESSION_ENDED");
    if (out === "limit") return unauthorized(STAY_LIMIT_WORDS, "SESSION_MAX_AGE");
    return { token: port.issue(c.accountId, { authTimeMs: c.authTime * 1000 }), tokenType: "Bearer", expiresIn: port.ttlSeconds, firmKey: c.firmKey };
  }

  /** Sign out: every session of this account signed in until now ends (POST /api/portal/session/end). */
  async signOut(c: ClientContext) {
    await this.db.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<{ ended: Date | null; last: Date | null }[]>`select sessions_ended_at as ended, last_sign_in_at as last from platform_client_account where id = ${c.accountId}::uuid and firm_id = ${c.firmId}::uuid for update`;
      // At or after the newest sign-in too, so a session that started in this same millisecond ends as well (review m5).
      // Never before an earlier ending either (CP1-PASSWORD breaker R2-N1: a reset link is live only while it is newer than the last ending).
      const at = new Date(Math.max(this.clock.now(), c.authTime * 1000, row?.last?.getTime() ?? 0, row?.ended?.getTime() ?? 0));
      await tx.platClientAccount.update({ where: { id: c.accountId }, data: { sessionsEndedAt: at } });
      await this.line(tx, { id: c.accountId, firmId: c.firmId, personId: c.personId }, "platform.client.sign_out", "a client signed out of the portal", {}, { sessionsEndedAt: row?.ended?.toISOString() ?? null }, { sessionsEndedAt: at.toISOString() });
    });
    return { signedOut: true };
  }

  /** Who am I: the account, its firm's name and the person's own name. */
  async me(c: ClientContext) {
    const [p, f] = await Promise.all([
      this.db.foPerson.findFirst({ where: firmScope(c.firmId, { id: c.personId }), select: { givenNames: true, familyName: true } }),
      this.db.platformFirm.findUnique({ where: { id: c.firmId }, select: { key: true, operatingName: true } }),
    ]);
    return { accountId: c.accountId, email: c.email, name: [p?.givenNames, p?.familyName].filter(Boolean).join(" ") || null, firm: { key: f?.key ?? c.firmKey, name: f?.operatingName ?? null } };
  }

  /** The client's own cases, newest first: number, what it is, the stage as the client reads it, opened and closed. */
  async cases(c: ClientContext) {
    return (await this.ownCases(c)).map(view);
  }

  /** One of the client's own cases; anything else (another client's, another firm's, a malformed id) is the one 404. */
  async case(c: ClientContext, id: string) {
    if (!UUID.test(id)) return notInFirm("case");
    const [row] = await this.ownCases(c, id.toLowerCase());
    // CP1-PORTAL-SWITCH: the case's portal switch (its own value, else the firm's default), for the portal's later reads.
    return row ? { ...view(row), portalOn: await portalOn(this.db, c.firmId, row.id) } : notInFirm("case");
  }

  private async ownCases(c: ClientContext, caseId?: string) {
    const clients = await this.db.caseClient.findMany({ where: { firmId: c.firmId, foPersonId: c.personId }, select: { id: true } });
    if (!clients.length) return [];
    return this.db.case.findMany({
      where: { firmId: c.firmId, clientId: { in: clients.map((x) => x.id) }, ...(caseId ? { id: caseId } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: { id: true, caseNumber: true, createdAt: true, closedAt: true, combination: { select: { label: true } }, stages: { where: { state: "CURRENT" }, select: { clientName: true }, take: 1 } },
    });
  }

  /** PF-4pw (break M2): the account's person was merged into another record (FO-9b); the account stays with the old record. */
  private async mergedAway(firmId: string, personId: string) {
    return !(await this.db.foPerson.findFirst({ where: firmScope(firmId, { id: personId, mergedIntoId: null }), select: { id: true } }));
  }

  /** One audit line about a client's account, as the client (person:<id>, CLIENT; AG-15-38), in the caller's transaction. */
  private line(tx: Tx, a: { id: string; firmId: string; personId: string }, action: string, summary: string, detail: Record<string, string | null>, before: Record<string, string | null> | null, after: Record<string, string | null> | null) {
    return auditEvent.record(tx, { firmId: a.firmId, actor: clientActorWord(a.personId), action, entity: "platform_client_account", entityKey: a.id, summary, detail: { accountId: a.id, ...detail }, before, after });
  }
}
type CaseRow = { id: string; caseNumber: string; createdAt: Date; closedAt: Date | null; combination: { label: string }; stages: { clientName: string }[] };
const view = (r: CaseRow) => ({ caseId: r.id, caseNumber: r.caseNumber, title: r.combination.label, stage: r.stages[0]?.clientName ?? null, open: !r.closedAt, openedAt: r.createdAt.toISOString(), closedAt: r.closedAt?.toISOString() ?? null });
/** PF-4pa part 2 (sign-in.ts): the password door stores and reads emails, and says an account's status, in these same words. */
export { normalEmail as clientEmailOf, refuseStatus as refuseClientStatus };
