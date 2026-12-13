// CS-W3 part 1 (Release 1 row R1.3; brief build-lead-c-briefs/CS-W3-1.md; spec design/cs-w3-spike-2026-11-16.md "Part 1's
// brief lines"; case-side contract v0.1 §8 step 5b; P-575, P-588 (4)): the case side's door. Once the walls are on
// (CS-W4), a case-side request that carries no firm reads nothing, so this guard finds the request's firm before the
// handler runs and only tags the request with it (PF-12's setRequestFirm). PF-4's enterRequest reads the tag, and PF-12's
// FirmWallsInterceptor, which runs after every guard, opens the handler's scope from it (inRequest): the handler and every
// query in it then run as that firm. No middleware, no second AsyncLocalStorage, no Db factory.
//   * /api/runtime/* with x-actor (the prototype's stand-in sign-in): staff → their firm in samples/firms.json, through
//     CS-W1's lookup (firmIdOfActor); a simulated client → the firm of the case in the path (case_firm_of_case), or of
//     the item, filing or review round in the path (QA1076-DOOR: that row's case's firm), else of their cases
//     (case_firm_of_client; cases in more than one firm → 409, Build Lead C's ruling 1); never on the case
//     list, which the handler refuses a client (403, the same whatever the cases asked for). A firm id is never
//     taken from a value the caller typed: x-actor names a person, and the firm comes from that person's membership.
//   * /api/link/*: open, code/send and code by the body token's case (case_firm_of_link), as those handlers act on it;
//     every other link route by the Bearer session's case (case_firm_of_link_session).
//   * Routes that declare permission keys get their firm from PF-4's guard and are left alone; /api/demo/* is part 3's.
//   * No firm found → the route answers as it does today in its area (a case 404, a link 404 or 401), except a list: a
//     case list with no firm is refused (403), never an empty 200 once the walls are on.
//   * A request already tagged with another firm (PF-25's host routing) is refused (404), never overwritten.
//   * QA-896 (R1.3): a browser signed in as firm staff sends its staff session beside the simulated person, as
//     x-staff-session (never Authorization, which is the link's). The door asks PF-4's identity who that session is; when
//     the firm it found (the simulated person's, or the case's) is not the signed-in firm, it refuses: a case in the path
//     404 (as another firm's lead), any other runtime route 403 SIMULATED_PERSON_OTHER_FIRM. The header only narrows: a
//     session that is not valid (expired, revoked, unknown) is read as no session, the same as leaving the header out.
//     A request with no session at all is the Studio's simulated-person door as before (Known gap Q2, QA-622).
//   * IJ-1 (P-841, the identity join, part 1): a valid staff session on /api/runtime/* IS the person. The door reads it
//     once (session/case-person.ts: PF-4's own check, then the person's name and actor id), runs the request as the
//     session's firm, and puts the staff member in the request's scope (setRequestPerson) with a one-request marker in place of x-actor, so core.ts
//     actorOf gives that staff member to every case route whatever x-actor named (the routes keep their shape). A case in the path of
//     another firm answers 404 in the route's words. A session that is not valid still reads as none: the simulated
//     person's door as before, with ConfigReadGuard's known-person check of the header asked here for a read (it leaves
//     a case read that carries the session header to this door).
// Features load in file-name order (features.ts registerFeatures), so this guard runs after core.ts's ConfigReadGuard and
// BEFORE PF-4's guard (platform-identity.ts); it is correct in either order, because it only tags the request and does
// its lookups (SECURITY DEFINER, firm-free) in its own fresh scope. Test: tests/check_csw3_firm_scope.ts.
import { HttpException, HttpStatus, Inject, Injectable, Optional, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { APP_GUARD, Reflector } from "@nestjs/core";
import { createHash } from "node:crypto";
import { ACTORS, CASE_SIDE, Db, forgetSignedIn, markSignedIn, RUNTIME_ACTORS, type Actor, type SignedIn, type StaffActor } from "../core.ts";
import type { Feature } from "../features.ts";
import { firmIdOfActor } from "../firms.ts";
import { currentFirm, inRequest, notInFirm, setRequestFirm, setRequestPerson } from "../platform/firm-scope.ts";
import { casePersonOf, forRequest } from "../platform/identity/session/case-person.ts";
import { PLATFORM_ACCESS, type PlatformAccess } from "../platform/identity/keys.ts";
import { PlatformIdentity } from "../platform/identity/service.ts";
import { ConfigRefused, platformConfig } from "../platform/config/settings.ts";

type DoorReq = { method?: string; path?: string; url?: string; headers: Record<string, string | string[] | undefined>; body?: unknown };
/** The four narrow lookups, each answering a firm id or null (case_firm_of_client may throw TwoFirms). */
export type DoorLookups = {
  ofActor(a: Actor): Promise<string | null>;
  ofCase(caseId: string): Promise<string | null>;
  ofClient(actorId: string): Promise<string | null>;
  /** QA1076-DOOR (QA-1076): the firm of the case of the filing item, filing or review round named in the path, when the
   *  client actorId has a case in that firm; else null (breaker Minor 1 on #6632). Absent: such a path falls back to the
   *  client's firms (ofClient), as before. */
  ofItem?(itemId: string, actorId: string): Promise<string | null>;
  ofFiling?(filingId: string, actorId: string): Promise<string | null>;
  ofReview?(roundId: string, actorId: string): Promise<string | null>;
  ofLink(tokenHash: string): Promise<string | null>;
  ofLinkSession(tokenHash: string): Promise<string | null>;
  /** QA-896: the firm of a valid staff session (PF-4's identity), or null for a session that is not valid. Absent: no
   *  staff sign-in on this server, so the header is never read. */
  ofStaffSession?(token: string): Promise<string | null>;
  /** IJ-1: the staff member of a valid session, as the case side's person, or null for a session that is not valid.
   *  Absent: the door only narrows by the session's firm (QA-896's ofStaffSession). */
  personOfStaffSession?(token: string): Promise<StaffActor | null>;
  /** QA-896 (Lead 43 on #5518): true when the loaded configuration is test or production, where a case route needs a valid staff session. */
  offLocal?(): boolean;
};
/** case_firm_of_client's refusal: the client's cases are in more than one firm. */
export class TwoFirms extends Error {}

const RUNTIME = /^\/api\/runtime(\/|$)/i, LINK = /^\/api\/link(\/|$)/i;
const CASE_IN_PATH = /^\/api\/runtime\/cases\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;
const CASE_LIST = /^\/api\/runtime\/cases\/?$/i;
/** QA1076-DOOR: a path naming one case's item, filing or review round; the door reads that row's case's firm. */
const CHILD_IN_PATH = /^\/api\/runtime\/(items|filings|reviews)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;
/** The link's own doors, which act on the body's token only (person-link.ts linkByToken), never on a session. */
const TOKEN_DOORS = /^\/api\/link\/(open|code\/send|code)\/?$/i;
const BEARER = /^Bearer ([A-Za-z0-9_-]{43})$/, TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** QA-896: the staff session's header; a value longer than any token is read as none (never sent to the identity port). */
const STAFF_SESSION = "x-staff-session", STAFF_TOKEN_MAX = 8192;
const sha = (x: string) => createHash("sha256").update(x).digest("hex");
const first = (h: string | string[] | undefined) => (Array.isArray(h) ? h[0] : h);
const pathOf = (req: DoorReq) => String(req.path ?? req.url ?? "").split("?")[0];
const actorNamed = (h: string | undefined): Actor | undefined => [...ACTORS, ...RUNTIME_ACTORS].find((x) => x.id === h || x.persona === h);

/** The firm this case-side request runs as: undefined when the door does not apply, null when none was found. */
export async function doorFirm(req: DoorReq, look: DoorLookups): Promise<string | null | undefined> {
  const path = pathOf(req);
  if (LINK.test(path)) {
    // The token doors read only the body's token, as their handlers do (breaker m1: a stray session header must not pick
    // the firm of a route that acts on the token); every other link route reads only the session.
    if (TOKEN_DOORS.test(path)) {
      const token = (req.body as { token?: unknown } | undefined)?.token;
      return typeof token === "string" && TOKEN.test(token) ? look.ofLink(sha(token)) : null;
    }
    const bearer = BEARER.exec(first(req.headers.authorization) ?? "");
    return bearer ? look.ofLinkSession(sha(bearer[1])) : null;
  }
  if (!RUNTIME.test(path)) return undefined;
  const actor = actorNamed(first(req.headers["x-actor"]));
  if (!actor) return undefined;   // nobody or an unknown name: the route answers 401 as today
  const duties = actor.duties as readonly string[];
  if (duties.includes("answer")) {
    // The case list is a staff read: a client without the case duty is refused there by the handler's own 403 (need),
    // the same answer whether or not the cases asked for exist or are theirs. The door looks nothing up for it, so it
    // can never answer 409 (two firms) or 403 NO_FIRM there and so hint at someone's cases (check_bk3_client_browser BR-1).
    if (CASE_LIST.test(path) && String(req.method ?? "GET").toUpperCase() !== "POST" && !duties.includes("case")) return undefined;
    const inPath = CASE_IN_PATH.exec(path);
    if (inPath) return look.ofCase(inPath[1].toLowerCase());
    // QA1076-DOOR (QA-1076): a path naming an item, filing or review round runs as that row's case's firm, so a client
    // whose cases sit in two firms reaches the route's own answer (an officer-only step: 403) instead of 409. Only a firm
    // the client has a case in (breaker Minor 1): another firm's row finds no firm, and the route answers 404.
    const child = CHILD_IN_PATH.exec(path);
    const ofChild = child ? { items: look.ofItem, filings: look.ofFiling, reviews: look.ofReview }[child[1].toLowerCase() as "items" | "filings" | "reviews"] : undefined;
    return child && ofChild ? ofChild.call(look, child[2].toLowerCase(), actor.id) : look.ofClient(actor.id);
  }
  return look.ofActor(actor);
}

/** The door's decision for one request, run in its own fresh scope (inRequest): it tags the request with its firm, or
 *  refuses. A request whose route declares permission keys is PF-4's and is never passed here. */
export async function passDoor(req: DoorReq, look: DoorLookups): Promise<void> {
  if (await sessionPerson(req, look)) return;
  await staffSessionRequired(req, look);
  await inRequest(req, async () => {
    let firm: string | null | undefined;
    try { firm = await doorFirm(req, look); } catch (e) {
      if (e instanceof TwoFirms) throw new HttpException({ type: "https://expatready.local/problems/client-in-two-firms", title: "More than one firm", status: 409, code: "CLIENT_IN_TWO_FIRMS", detail: "This client's cases are in more than one firm. A real client sign-in is needed to choose one; open a case from its own link." }, HttpStatus.CONFLICT);
      throw e;
    }
    if (firm === undefined) return;
    if (!firm) {
      if (CASE_LIST.test(pathOf(req)) && String(req.method ?? "GET").toUpperCase() !== "POST")
        throw new HttpException({ type: "https://expatready.local/problems/no-firm", title: "No firm", status: 403, code: "NO_FIRM", detail: "A case list needs a firm, and none was found for this person." }, HttpStatus.FORBIDDEN);
      return;   // the route answers as today in its area (no case is reached)
    }
    await staffSessionAgrees(req, firm, look);
    const already = currentFirm();   // the tag an earlier step set (inRequest opened this scope from it)
    if (already && already.toLowerCase() !== firm.toLowerCase()) notInFirm();
    setRequestFirm(req, firm);
  });
}

/** IJ-1: a case-side request (core.ts CASE_SIDE) with a valid staff session runs as that staff member, in their firm: true
 *  when it did. A case in the path of another firm is 404 in the route's own words (as a made-up id).
 *  IJ-3 (QA-622): a session header that is not valid (deactivated, removed, signed out everywhere, revoked, expired,
 *  made up) is refused 401 SESSION_ENDED on every copy, local included: it never falls back to the simulated person.
 *  The route then checks the staff member's duties as before. */
export async function sessionPerson(req: DoorReq, look: DoorLookups): Promise<boolean> {
  const path = pathOf(req), token = first(req.headers[STAFF_SESSION]);
  if (!look.personOfStaffSession || token === undefined || !CASE_SIDE.test(path)) return false;
  const found = token && token.length <= STAFF_TOKEN_MAX ? await look.personOfStaffSession(token) : null;
  if (!found) throw new HttpException({ type: "https://expatready.local/problems/session-ended", title: "Your session ended", status: 401, code: "SESSION_ENDED", detail: "Your sign-in is no longer valid (signed out, removed or deactivated). Sign in again to keep working on cases." }, HttpStatus.UNAUTHORIZED);
  const person = forRequest(found, req.method);   // a read with agent/case:show: the case duty (case-person.ts)
  await inRequest(req, async () => {
    const inPath = CASE_IN_PATH.exec(path), firm = person.staff.firmId;
    const caseFirm = inPath ? await look.ofCase(inPath[1].toLowerCase()) : null;
    if (caseFirm && caseFirm.toLowerCase() !== firm.toLowerCase()) throw new HttpException("No such case.", HttpStatus.NOT_FOUND);
    const already = currentFirm();   // the tag an earlier step set (PF-25's host routing)
    if (already && already.toLowerCase() !== firm.toLowerCase()) notInFirm();
    setRequestFirm(req, firm);
    // The request's own person: x-actor now carries a marker only this request's scope knows (core.ts actorOf), so
    // every route reads the staff member through its header, and a person named by id elsewhere is still looked up.
    const marker = markSignedIn(person);
    req.headers["x-actor"] = marker;
    setRequestPerson(req, { actor: person, marker } satisfies SignedIn);
  });
  return true;
}

/** QA-896: a runtime request that carries a valid staff session runs only for that session's firm. `firm` is the one the
 *  door found from the simulated person (or the case in the path); another firm → 404 for a case in the path, else 403. */
export async function staffSessionAgrees(req: DoorReq, firm: string, look: DoorLookups): Promise<void> {
  const token = first(req.headers[STAFF_SESSION]);
  if (!look.ofStaffSession || !token || token.length > STAFF_TOKEN_MAX || !RUNTIME.test(pathOf(req))) return;
  const signedIn = await look.ofStaffSession(token);
  if (!signedIn || signedIn.toLowerCase() === firm.toLowerCase()) return;
  // Breaker m1: the route's own words for a case not found (runtime.ts fail("No such case.", 404)), so a case of another
  // firm answers exactly as a made-up id does.
  if (CASE_IN_PATH.test(pathOf(req))) throw new HttpException("No such case.", HttpStatus.NOT_FOUND);
  throw new HttpException({ type: "https://expatready.local/problems/simulated-person-other-firm", title: "Not your firm", status: 403, code: "SIMULATED_PERSON_OTHER_FIRM", detail: "The simulated person chosen in this browser works for another firm than the one you are signed in to. Choose a person of your own firm in “Acting as” at the top of the page." }, HttpStatus.FORBIDDEN);
}

/** QA-896 (Lead 43 on #5518): off a local copy every case route (IJ-3: core.ts CASE_SIDE) needs a valid staff session;
 *  without one it is refused before any case is read. Since IJ-3, core.ts refuses x-actor itself off local (401) before
 *  this door, so this 403 answers only a case request with neither x-actor nor a session. Local copies, CI and the demo
 *  with no sign-in are unchanged (Q2). */
export async function staffSessionRequired(req: DoorReq, look: DoorLookups): Promise<void> {
  if (!CASE_SIDE.test(pathOf(req)) || !look.offLocal?.()) return;
  const token = first(req.headers[STAFF_SESSION]);
  if (look.ofStaffSession && token && token.length <= STAFF_TOKEN_MAX && (await look.ofStaffSession(token))) return;
  throw new HttpException({ type: "https://expatready.local/problems/simulated-person-refused", title: "Sign in first", status: 403, code: "SIMULATED_PERSON_REFUSED", detail: "Case pages need a signed-in staff member here: the simulated person's door is open only on a local copy. Sign in, then open the case again." }, HttpStatus.FORBIDDEN);
}

/** The lookups through the database's narrow functions (migration 20261121100000_csw3_case_door; CS-W1's for staff). */
export function dbLookups(db: Db, identity?: PlatformIdentity): DoorLookups {
  const one = async (rows: Promise<{ id: string | null }[]>) => (await rows)[0]?.id ?? null;
  return {
    // QA-896: off local is the loaded configuration's environment; a refused configuration is a test app, read as local
    // (as runtime.ts inProduction).
    offLocal: () => { try { return platformConfig().environment !== "local"; } catch (e) { if (e instanceof ConfigRefused) return false; throw e; } },
    // QA-896: PF-4's own check (deactivated, revoked, second step); its 401 means "no session" here, never a refusal.
    ...(identity ? { personOfStaffSession: (token: string) => casePersonOf(identity, db, token) } : {}),
    ...(identity ? { ofStaffSession: async (token: string) => {
      try { return (await identity.authenticate(token)).firmId; } catch (e) { if (e instanceof HttpException && e.getStatus() === HttpStatus.UNAUTHORIZED) return null; throw e; }
    } } : {}),
    ofActor: (a) => firmIdOfActor(db, a),
    ofCase: (id) => one(db.$queryRaw`select case_lookup.case_firm_of_case(${id}::uuid)::text as id`),
    ofClient: async (actorId) => {
      try { return await one(db.$queryRaw`select case_lookup.case_firm_of_client(${actorId})::text as id`); } catch (e) {
        // Prisma's raw-query error (P2010) carries the database's SQLSTATE in meta.code, as busy.ts reads it (review m2).
        const x = e as { code?: string; message?: string; meta?: { code?: string; message?: string } };
        if (x?.code === "P2010" && (x.meta?.code === "21000" || /case_firm_of_client: .*more than one firm/.test(x.meta?.message ?? x.message ?? ""))) throw new TwoFirms();
        throw e;
      }
    },
    // QA1076-DOOR: migration 20261213010100_shared__qa1076_door_children.
    ofItem: (id, actor) => one(db.$queryRaw`select case_lookup.case_firm_of_item(${id}::uuid, ${actor})::text as id`),
    ofFiling: (id, actor) => one(db.$queryRaw`select case_lookup.case_firm_of_filing(${id}::uuid, ${actor})::text as id`),
    ofReview: (id, actor) => one(db.$queryRaw`select case_lookup.case_firm_of_review(${id}::uuid, ${actor})::text as id`),
    ofLink: (h) => one(db.$queryRaw`select case_lookup.case_firm_of_link(${h})::text as id`),
    ofLinkSession: (h) => one(db.$queryRaw`select case_lookup.case_firm_of_link_session(${h})::text as id`),
  };
}

@Injectable()
export class CaseFirmDoor implements CanActivate {
  private readonly look: DoorLookups;
  constructor(@Inject(Db) db: Db, @Inject(Reflector) private readonly reflector: Reflector, @Optional() @Inject(PlatformIdentity) identity?: PlatformIdentity) { this.look = dbLookups(db, identity); }
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== "http") return true;
    const access = this.reflector.getAllAndOverride<PlatformAccess>(PLATFORM_ACCESS, [ctx.getHandler(), ctx.getClass()]);
    if (access) return true;   // PF-4's guard reads this route's firm from the staff session
    const req = ctx.switchToHttp().getRequest<DoorReq>();
    await passDoor(req, this.look);
    // IJ-1 (breaker B1): the signed-in marker lives until this response closes.
    const marker = req.headers["x-actor"];
    if (typeof marker === "string" && marker.startsWith("signed-in:")) ctx.switchToHttp().getResponse<{ once?: (e: string, f: () => void) => void }>().once?.("close", () => forgetSignedIn(marker));
    return true;
  }
}

export default { providers: [CaseFirmDoor, { provide: APP_GUARD, useExisting: CaseFirmDoor }] } satisfies Feature;
