// PF-4pa part 2 (R1.62, map row 62; AG-15-3, -38; FO-14): a client signs in again with email and password.
//   POST /api/portal/session/sign-in {firmKey, email, password} (@PortalSignIn) → a client session, as activation's.
// * A wrong password, an unknown email, an unknown firm and a try over the limit get one answer, 401 SIGN_IN_REFUSED in
//   one neutral set of words (Lead 6's ruling, QA-831 on #4738; OWASP's generic responses): never words that tell a person
//   their right password is wrong once the limit holds it. Never sooner than the staff door's MIN_REFUSAL_MS (identity/session/sign-in.ts), and an unknown email
//   costs one key derivation as a known one does, so a known email takes as long as an unknown one.
// * Only after the right password: a SUSPENDED account → PF-4p's 401 CLIENT_PAUSED, REVOKED → CLIENT_REVOKED (not active
//   yet → CLIENT_NOT_ACTIVE), a merged-away record (FO-9b) → #4572's CLIENT_MERGED words, a closed firm → FIRM_CLOSED;
//   a seat-only account whose company seats all ended → 403 SEAT_REVOKED in seatAccess's words (CP9-3, CP9-C BR-7).
// * A sign-in moves last_sign_in_at under the account's row lock, writes `platform.client.sign_in` as the client and one
//   SIGN_IN event (FO-14's recordPortalActivity), in one transaction. A refused try on a known account writes
//   `platform.client.sign_in_refused` (no password, no email); an unknown email, an unknown firm and a try over the limit
//   write no line.
// * Limit (Sample, as the staff door's per email and address): 5 tries per email and address in 15 minutes, counted before
//   any await, a success giving its try back; over it, the same 401 without asking the password port. Kept in this
//   task's memory, as the staff door's.
// * With sign-in not local (no client pool wired yet): 401 SIGN_IN_NOT_SET_UP before the body is read; nothing written.
// * The password is never logged, kept in clear, echoed or written on a line. Unconfirmed: no counsel.
import { Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { Db } from "../../core.ts";
import { recordPortalActivity } from "../../front-office/activity/adapter.ts";
import { auditEvent } from "../audit/audit-event.ts";
import { enterFirm, firmScope, withFirm } from "../firm-scope.ts";
import { parseInput, strict } from "../http/input.ts";
import { problem, unauthorized } from "../identity/keys.ts";
import { PlatformClock, type IdentityPort } from "../identity/port.ts";
import { MIN_REFUSAL_MS, Tries, WINDOW_MS } from "../identity/session/sign-in.ts";
import { CLIENT_CREDENTIAL_PORT, type ClientCredentialPort } from "./credential.ts";
import { clientActorWord } from "./keys.ts";
import { CLIENT_LOCAL_TTL_SECONDS, ClientLocalIdentity } from "./local.ts";
import { CLIENT_IDENTITY_PORT, clientEmailOf, refuseClientStatus } from "./service.ts";
import { seatAccess } from "./staff/company-seats.ts";

/** Sample, as the staff door's per email and address (LIMITS.emailAddress). */
export const CLIENT_SIGN_IN_LIMIT = 5;
export const ClientSignInBody = strict({ firmKey: z.string().max(100), email: z.string().max(320), password: z.string().max(1000) });
const FIRM_CLOSED = "This firm's portal is closed. Sign-in is no longer possible.";
/** #4572's words (PF-4pw, break M2) for a merged-away record's account; one copy once #4572 merges. */
export const MERGED = "Your firm has updated your client record, so this portal account no longer opens. Contact your firm for a new invitation.";
/** The one refusal (Lead 6, QA-831): the same for a wrong password, an unknown email or firm, and a try over the limit. */
export const CLIENT_SIGN_IN_REFUSED = "That didn't work. If you're sure of your password, wait 15 minutes and try again.";
const refused = () => unauthorized(CLIENT_SIGN_IN_REFUSED, "SIGN_IN_REFUSED");
const settle = async (since: number) => { const left = MIN_REFUSAL_MS - (performance.now() - since); if (left > 0) await new Promise((r) => setTimeout(r, left)); };
type Account = { id: string; firmId: string; personId: string; status: string };

@Injectable()
export class ClientPasswordSignIn {
  private readonly tries = new Tries(CLIENT_SIGN_IN_LIMIT, WINDOW_MS);
  constructor(@Inject(Db) private readonly db: Db, @Inject(CLIENT_IDENTITY_PORT) private readonly port: IdentityPort,
    @Inject(CLIENT_CREDENTIAL_PORT) private readonly credential: ClientCredentialPort, @Inject(PlatformClock) private readonly clock: PlatformClock) {}

  async signIn(input: unknown, address: string) {
    const since = performance.now();
    if (this.credential.via !== "local" || !(this.port instanceof ClientLocalIdentity)) return problem(401, "Sign in again", "Client sign-in is not set up on this server yet.", { code: "SIGN_IN_NOT_SET_UP" });
    const issuer = this.port, body = parseInput(ClientSignInBody, input), now = this.clock.now();
    const email = clientEmailOf(body.email), pair = `${email}\u0000${address}`;
    // Counted now, before any await, so parallel tries cannot slip past it; a success gives it back.
    const limited = !this.tries.take(pair, now);
    const refuse = async () => { await settle(since); return refused(); };
    if (limited || !body.password || !body.firmKey) return refuse();   // over the limit: the port is not asked, no line
    const firmId = (await this.db.$queryRaw<{ f: string | null }[]>`select platform_firm_of_key(${body.firmKey}) as f`)[0]?.f;
    return firmId ? withFirm(firmId, () => this.inFirm(firmId, email, body.password, pair, since, issuer)) : this.dummy(body.password, since);
  }

  /** An unknown firm or email still derives a key once, so it takes as long as a wrong password on a known account. */
  private async dummy(password: string, since: number) {
    await this.credential.prepare?.(password);
    await settle(since);
    return refused();
  }

  private async inFirm(firmId: string, email: string, password: string, pair: string, since: number, issuer: ClientLocalIdentity) {
    enterFirm(firmId);   // PF-12: the rest of the sign-in runs as this firm
    const firm = await this.db.platformFirm.findUnique({ where: { id: firmId }, select: { key: true, status: true } });
    const a = firm && (await this.db.platClientAccount.findFirst({ where: firmScope(firmId, { email }), select: { id: true, firmId: true, personId: true, status: true } }));
    if (!firm || !a) return this.dummy(password, since);
    // CP1-PASSWORD (review I1): the password set this check reads, so a reset or change that lands while scrypt runs is seen
    // under the account's lock below and this sign-in is refused, never a session that outlives "every session ended".
    const setBefore = (await this.db.platClientCredential.findFirst({ where: firmScope(firmId, { accountId: a.id }), select: { setAt: true } }))?.setAt.getTime() ?? null;
    if (!(await this.credential.verify(this.db as never, { firmId, accountId: a.id }, password))) {
      await this.db.$transaction((tx) => this.line(tx, a, "platform.client.sign_in_refused", "a client's sign-in was refused (wrong password)", { why: "wrong password" }, null, null));
      await settle(since);
      return refused();
    }
    // The right password: the account's own state is said (its try stays counted unless it signs in).
    if (firm.status === "DELETED") return problem(401, "Portal closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
    const out = await this.db.$transaction(async (tx): Promise<{ refused: string } | { at: number } | { stale: true }> => {
      // The firm read again under a share lock (Copilot on #4759): a closure waits, or has committed and is seen here, so no
      // token is issued and nothing is written for a firm closed while the password was checked.
      const [f] = await tx.$queryRaw<{ status: string }[]>`select status::text as status from platform_firm where id = ${firmId}::uuid for share`;
      if (!f || f.status === "DELETED") return { refused: "FIRM_CLOSED" };
      const [row] = await tx.$queryRaw<{ last: Date | null; ended: Date | null; status: string }[]>`select last_sign_in_at as last, sessions_ended_at as ended, status::text as status from platform_client_account where id = ${a.id}::uuid and firm_id = ${firmId}::uuid for update`;
      const [person] = await tx.$queryRaw<{ live: boolean }[]>`select merged_into_id is null as live from fo_person where id = ${a.personId}::uuid and firm_id = ${firmId}::uuid for share`;
      const [cred] = await tx.$queryRaw<{ set: Date }[]>`select set_at as set from platform_client_credential where account_id = ${a.id}::uuid and firm_id = ${firmId}::uuid`;
      if ((cred?.set.getTime() ?? null) !== setBefore) {   // Copilot on #6567: the refusal has its line, as a wrong password's
        await this.line(tx, a, "platform.client.sign_in_refused", "a client's sign-in was refused (the password changed while it was checked)", { why: "password changed" }, null, null);
        return { stale: true as const };
      }
      const why = !row ? "REVOKED" : row.status !== "ACTIVE" ? row.status : !person?.live ? "MERGED" : (await seatOnlyEnded(tx, firmId, a)) ? "SEAT_REVOKED" : null;
      if (why) {
        await this.line(tx, a, "platform.client.sign_in_refused", `a client's sign-in was refused (${why === "MERGED" ? "the record was merged into another" : why === "SEAT_REVOKED" ? "every company seat ended" : `account ${why.toLowerCase().replace(/_/g, " ")}`})`, { status: why }, null, null);
        return { refused: why };
      }
      const at = Math.max(this.clock.now(), (row!.last?.getTime() ?? 0) + 1, (row!.ended?.getTime() ?? 0) + 1);
      await tx.platClientAccount.update({ where: { id: a.id }, data: { lastSignInAt: new Date(at) } });
      await this.line(tx, a, "platform.client.sign_in", "a client signed in to the portal with a password", { via: "password" }, { lastSignInAt: row!.last?.toISOString() ?? null }, { lastSignInAt: new Date(at).toISOString() });
      await recordPortalActivity(tx, { firmId, personId: a.personId, kind: "SIGN_IN", source: "portal", sourceRef: a.id });
      return { at };
    });
    if ("stale" in out) { await settle(since); return refused(); }   // the password changed while it was checked: as a wrong one
    if ("refused" in out && out.refused === "FIRM_CLOSED") return problem(401, "Portal closed", FIRM_CLOSED, { code: "FIRM_CLOSED" });
    // CP9-3 (BR-7, the Lead's ruling (1) on #6740): seatAccess says the ended seat in its own words, "Your access to <company>'s files has ended."
    if ("refused" in out && out.refused === "SEAT_REVOKED") {
      await seatAccess(this.db, firmId, a.id, (await newestSeatCompany(this.db, firmId, a.id)) ?? "");
      return refused();   // review N3: a seat granted since the refusal was decided: the one 401, the person signs in again
    }
    if ("refused" in out) return out.refused === "MERGED" ? problem(401, "Account moved", MERGED, { code: "CLIENT_MERGED" }) : refuseClientStatus(out.refused);
    this.tries.give(pair);
    return { token: issuer.issue(a.id, { authTimeMs: out.at }), tokenType: "Bearer", expiresIn: CLIENT_LOCAL_TTL_SECONDS, firmKey: firm.key };
  }

  /** One audit line about the account, as the client (person:<id>, CLIENT; AG-15-38); never the password or the email. */
  private line(tx: Prisma.TransactionClient, a: Account, action: string, summary: string, detail: Record<string, string | null>, before: Record<string, string | null> | null, after: Record<string, string | null> | null) {
    return auditEvent.record(tx, { firmId: a.firmId, actor: clientActorWord(a.personId), action, entity: "platform_client_account", entityKey: a.id, summary, detail: { accountId: a.id, ...detail }, before, after });
  }
}

/** CP9-3 (BR-7, CP9-C §7 Q2): a seat-only account whose seats all ended: it has seats, none live, and its person is the
 *  principal client of no case. Such a sign-in is refused (403 SEAT_REVOKED) after the password matched, never an empty
 *  Home. A paused seat keeps signing in (its reads answer 403 SEAT_SUSPENDED); a person with their own case keeps theirs. */
async function seatOnlyEnded(tx: Prisma.TransactionClient, firmId: string, a: { id: string; personId: string }) {
  const [o] = await tx.$queryRaw<{ seats: number; live: number; principal: number }[]>`select
    (select count(*)::int from platform_client_seat s where s.firm_id = ${firmId}::uuid and s.account_id = ${a.id}::uuid) as seats,
    (select count(*)::int from platform_client_seat s where s.firm_id = ${firmId}::uuid and s.account_id = ${a.id}::uuid and s.status <> 'REVOKED') as live,
    (select count(*)::int from case_client k join runtime_case c on c.client_id = k.id and c.firm_id = k.firm_id where k.firm_id = ${firmId}::uuid and k.fo_person_id = ${a.personId}::uuid) as principal`;
  return !!o && o.seats > 0 && o.live === 0 && o.principal === 0;
}
async function newestSeatCompany(db: Db, firmId: string, accountId: string) {
  return (await db.platClientSeat.findFirst({ where: firmScope(firmId, { accountId }), orderBy: [{ createdAt: "desc" }, { id: "asc" }], select: { foCompanyId: true } }))?.foCompanyId;
}
