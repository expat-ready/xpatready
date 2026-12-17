// Shared application services: database, paths, simulated users and duties, the demo workspace, audit events and
// versioned edits. Plain classes registered as NestJS providers (explicit @Inject, so no decorator metadata is needed).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { HttpException, HttpStatus, Inject, Injectable, SetMetadata, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PLATFORM_ACCESS, type PlatformAccess } from "./platform/identity/keys.ts";
import { currentPerson, oneQueryPerCaller, walledPool } from "./platform/firm-scope.ts";
import type { Prisma } from "@prisma/client";
import { auditEvent } from "./platform/audit/audit-event.ts";
import { CASE_ENTITIES, caseOf } from "./case-feed.ts";
import { offLocal } from "./demo-off.ts";   // IJ-3: the one "off a local copy" check (DEMO-OFF's, the case door's)
import { contentActorById, OURSTAFF } from "./platform/system-identity/content-staff.ts";
import { requestScope } from "./platform/observability/log.ts";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const STUDIO = join(import.meta.dirname, "..", "..");
export const PROTOTYPE = join(STUDIO, "..");
export const SOLUTION = join(PROTOTYPE, "..");
export const ROOT = join(SOLUTION, "..", "..");
export const OFFICIAL = join(SOLUTION, "official-sources", "ircc");
export const PY = join(ROOT, ".tools", "solution-1-prototype", ".venv", "bin", "python");
export const NODE = process.execPath;
export const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://xr_studio@127.0.0.1:54329/xr_studio_demo";
/** The demo workspace's key: the one workspace where Sample content passes, released as a Demo release (P-240, G3). */
export const DEMO_WORKSPACE_KEY = "demo";
/** G2/G1 (the tech lead on #558, #568): an isolated copy may run as another, non-demo workspace
 *  (STUDIO_WORKSPACE_KEY=firm), where Sample content never releases (P-240). Default and every demo copy: "demo". */
export const WORKSPACE_KEY = (() => { const k = process.env.STUDIO_WORKSPACE_KEY?.trim() || "demo"; if (!/^[a-z][a-z0-9_-]{0,39}$/.test(k)) throw new Error(`STUDIO_WORKSPACE_KEY "${k}": use lower-case letters, digits, _ or -`); return k; })();
/** Whether this server's workspace is the demo workspace (G1's Sample source condition; G2's Demo release). */
export const isDemoWorkspace = () => WORKSPACE_KEY === DEMO_WORKSPACE_KEY;
/** Working files (uploads, outputs, reset log). STUDIO_VAR lets an isolated copy (the 100-program scale database) keep its
 *  own files, so its reset can never touch the demo workspace's files. */
export const VAR_ROOT = process.env.STUDIO_VAR ?? join(STUDIO, "var");
export const VAR = (ws: string) => join(VAR_ROOT, "workspaces", ws);

@Injectable()
export class Db extends PrismaClient {
  // The driver adapter sends times without a zone; the session time zone is UTC so PostgreSQL stores the real moment,
  // whatever the server's own zone (QA-5: it was Asia/Kolkata, so every write landed 5 h 30 min early).
  constructor() { super({ adapter: new PrismaPg(walledPool(DATABASE_URL), { disposeExternalPool: true }) }); oneQueryPerCaller(this); }   // PF-12: as xr_app, each query in its caller's firm (platform/firm-scope.ts)
}

/** Simulated people (labelled "Simulated" on every screen). Roles follow the team's staff roles; the SME is a duty of
 *  a content publisher, not another role (D254). No real sign-in: the persona switch is a demonstration control. */
export const ACTORS = [
  { id: "user-A", persona: "author", name: "Configuration author", role: "Super Admin · content publisher", duties: ["author", "review"], area: "studio" },
  { id: "user-C", persona: "sme", name: "Content reviewer", role: "Content publisher · Immigration SME duty", duties: ["review", "sme"], area: "studio" },
  { id: "user-B", persona: "approver", name: "Approver", role: "Content publisher · second person", duties: ["review", "approve"], area: "studio" },
] as const;
/** Simulated case people (runtime lane, R1): the firm's case officer and two client logins (Sample households). They
 *  hold no configuration duty; configuration people hold no case duty. */
export const RUNTIME_ACTORS = [
  { id: "user-O", persona: "officer", name: "Case officer", role: "Firm staff · case officer", duties: ["case"], area: "runtime", firmKey: "sample-firm" },
  // C6.11 (BR-20, SI-9): the Sample firm's representative (also its firm admin) and the Sample solo firm's one person,
  // who holds all three duties. IJ-2: `firmKey` is the firm each works in; their licence and roles are that firm's platform
  // rows (the Local seed writes them from samples/firms.json; api/src/firms.ts reads them).
  { id: "user-R", persona: "representative", name: "Representative", role: "Firm staff · representative · firm admin", duties: ["case", "represent", "firm_admin"], area: "runtime", firmKey: "sample-firm" },
  { id: "user-T", persona: "representative-2", name: "Second representative", role: "Firm staff · representative", duties: ["case", "represent"], area: "runtime", firmKey: "sample-firm" },
  // SE-2 (A629): the Sample firm's front office and accounts person (Admin + Billing and finance on the platform). As this simulated
  // person they hold no case duty (the case door refuses them), though as Admin they may run the case team's hand-over
  // (team.ts, audited as user-F); signed in, their Admin keys let them work cases (Lead 7 on #6896; breaker r2 m1).
  { id: "user-F", persona: "front-office", name: "Front office", role: "Firm staff · front office · accounts", duties: ["front_office", "billing"], area: "runtime", firmKey: "sample-firm" },
  { id: "user-S", persona: "solo", name: "Solo representative", role: "Solo firm · representative · case officer · firm admin", duties: ["case", "represent", "firm_admin"], area: "runtime", firmKey: "sample-solo" },
  { id: "user-P", persona: "client", name: "Client A", role: "Client · principal applicant", duties: ["answer"], area: "client" },
  { id: "user-Q", persona: "client-b", name: "Client B", role: "Client · principal applicant", duties: ["answer"], area: "client" },
] as const;
/** IJ-1 (P-841; design/front-door-concept-2026-11-25.md §5): the signed-in firm staff member a case request runs as. The
 *  case door (features/case-firm-door.ts) reads PF-4's session; this is that person in the shape every case route already
 *  takes. `id` is the case side's id for them: their actor id where the Sample seed gave one (`user-R`, so the case team,
 *  firms.json and the audit trail read as before), otherwise their staff id. `duties` come from their permission keys
 *  (platform/identity/keys.ts dutiesOf), never from a header. */
export type StaffActor = {
  id: string; persona: "staff"; name: string; role: string; duties: readonly string[]; area: "runtime";
  staff: { staffId: string; firmId: string; firmKey: string; roles: readonly string[]; keys: readonly string[] };
};
/** IJ-4 (P-841 ruling 4): one of our own staff (PF-4s) signed in to the Studio, the person every configuration route
 *  runs as (features/studio-staff-door.ts). `id` is their audit word, `ourstaff:<staff id>`, so a configuration line
 *  names them as our staff (AUD-3a); `duties` come from their system/content:* keys only (system-identity/keys.ts
 *  contentDutiesOf), never from a header. */
export type ContentStaffActor = {
  id: `ourstaff:${string}`; persona: "content-staff"; name: string; role: string; duties: readonly string[]; area: "studio";
  systemStaff: { staffId: string; roles: readonly string[]; keys: readonly string[] };
};
export type SimulatedActor = (typeof ACTORS)[number] | (typeof RUNTIME_ACTORS)[number];
export type Actor = SimulatedActor | StaffActor | ContentStaffActor;
/** IJ-1: is this the signed-in staff member (not a simulated person)? */
export const isStaffActor = (a: Actor): a is StaffActor => (a as { persona: string }).persona === "staff" && "staff" in a;
/** IJ-4: is this one of our own staff signed in to the Studio? */
export const isContentStaffActor = (a: Actor): a is ContentStaffActor => (a as { persona: string }).persona === "content-staff" && "systemStaff" in a;
/** IJ-1: the case door's one-request markers, each the staff member of its request, while that request is open
 *  (forgotten when its response closes, and after 15 minutes at most). A marker is a random UUID the server made: never
 *  typed by a caller (a made-up one is an unknown name, 401). IJ-4: the Studio door marks our content staff the same way. */
const MARKER = "signed-in:", MARKED = new Map<string, StaffActor | ContentStaffActor>(), MARK_MS = 15 * 60_000;
export function markSignedIn(actor: StaffActor | ContentStaffActor): string {
  const m = `${MARKER}${randomUUID()}`;
  MARKED.set(m, actor);
  setTimeout(() => MARKED.delete(m), MARK_MS).unref();
  return m;
}
export const forgetSignedIn = (marker: string) => { MARKED.delete(marker); };
/** IJ-1: what the case door puts in the request's scope: the staff member, and the one-request marker it put in place of
 *  the request's own `x-actor` value. */
export type SignedIn = { actor: StaffActor; marker: string };
/** Deny by default (STANDARDS §6, S-1): a missing or unknown actor is refused, never treated as the author.
 *  IJ-1: on a case request with a signed-in staff session the case door replaced the request's `x-actor` with a marker
 *  only it knows, so the request's own person (every `actorOf(<the header>)`) is that staff member, whatever the header
 *  named. A lookup of another person by id (a client login, a stored actor's name) never matches the marker and reads
 *  as before. */
export function actorOf(header: string | undefined): Actor {
  const signedIn = currentPerson() as SignedIn | undefined;
  if (signedIn && header === signedIn.marker && isStaffActor(signedIn.actor)) return signedIn.actor;
  // Breaker B1 (#6409): a route guard (case-checklist.ts CaseActorGuard) runs before the handler's scope is opened, so
  // the door also keeps its marker in MARKED until the response closes (an unknown marker is an unknown name: 401).
  const marked = header?.startsWith(MARKER) ? MARKED.get(header) : undefined;
  if (marked) return marked;
  const a = [...ACTORS, ...RUNTIME_ACTORS].find((x) => x.id === header || x.persona === header);
  if (!a) throw new HttpException({ type: "https://expatready.local/problems/unknown-actor", title: "Who is this?", status: 401, detail: "Choose a simulated person first: the request named no known person." }, HttpStatus.UNAUTHORIZED);
  return a;
}

/** IJ-4 (review finding 5): a queued step or a background run starts on its own, never inside the request that happened
 *  to start it or the step that ended before it, so its lines are its starter's (starterOf), never another person's. */
/*  Review finding 8: it runs in a scope of its own, as observeJob's jobs do (correlation id `job:<key>`, no firm, no actor),
 *  so its audit and log lines still carry a correlation id (SA-11-2, NFR5-14). */
export function apartFromRequest<T>(key: string, fn: () => Promise<T>): Promise<T> {
  return requestScope.run({ correlationId: `job:${key}`, firmId: () => undefined }, fn);
}

/** IJ-4 (breaker M1 on #6888): the person a configuration step's stored starter id names (a form finder run's or an AI
 *  draft's `startedBy`), for a step that runs after the request that started it. A simulated person's id reads as
 *  before (an unknown id, the first configuration person, as before); `ourstaff:<id>` is that staff member as they are
 *  now (contentActorById: a deactivated one holds no duty, so the step's own duty check refuses it); one who no longer
 *  exists stops the step in words, never run as a simulated person. */
export async function starterOf(db: Parameters<typeof contentActorById>[0], id: string): Promise<Actor> {
  if (!id.startsWith(OURSTAFF)) return ACTORS.find((a) => a.id === id) ?? ACTORS[0];
  return (await contentActorById(db, id)) ?? fail("The ExpatReady staff member who started this step no longer exists, so it was stopped.", HttpStatus.FORBIDDEN);
}

/** Break m8 (27 Oct): reads of the configuration (catalogue, Structure, path options, where-used, the name check) are
 *  denied by default like writes: a known configuration person reads; nobody, an unknown name or a case person does not. */
export function readerOf(header: string | undefined): Actor {
  const a = actorOf(header);
  if (a.area !== "studio") throw new HttpException({ type: "https://expatready.local/problems/not-configuration", title: "Not for case people", status: 403, detail: `${a.name} (simulated) works on cases; the configuration is read in the Product Studio by its own people.` }, HttpStatus.FORBIDDEN);
  return a;
}

/** QA-53 (STANDARDS §6, deny by default): every GET under /api is a configuration read, refused to nobody (401) and to
 *  case people (403) by the one guard below, unless the route is marked as one of the few reads that are not. A new
 *  route is therefore guarded without anyone remembering to. Writes keep their own duty checks (need). */
export const READ_SCOPE = "studio:read-scope";
/** A read case people make as well, left exactly as it was: the runtime controllers, the releases Open a case lists, and
 *  the activity feed (its own rule admits the case officer). */
export const CaseRead = () => SetMetadata(READ_SCOPE, "case");
/** A read with no person: who-am-I before a person is chosen (also the copies' health check), and file links the browser
 *  opens without the person header (their ids are random and only reached from a guarded page). */
export const OpenRead = (_why: string) => SetMetadata(READ_SCOPE, "open");
/** QA-65: a configuration read made by POST (a plan or a check that changes nothing): guarded like a GET. */
export const ConfigRead = () => SetMetadata(READ_SCOPE, "config");
@Injectable()
export class ConfigReadGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<{ method: string; path?: string; url?: string; headers: Record<string, string | string[] | undefined> }>();
    // C6.16 (challenge M2, BR-5): an adult's link session (a Bearer token) reaches /api/link/* only; anywhere else it is
    // refused, never read as nobody or mixed with a simulated person.
    const auth = req.headers.authorization, path = req.path ?? req.url ?? "";
    if (/^\/api\/(platform|front-office)(\/|$)/.test(path)) return true;   // PF-4 (Lead 43 OK on #1744): these paths belong to the platform guard (api/src/platform/identity/guard.ts)
    if (/^\/api\/system(\/|$)/i.test(path)) return true;   // PF-4s (Lead 1's OK on #2885, 22 Nov): our own staff's paths, in any letter case, belong to the system guard (api/src/platform/system-identity/guard.ts)
    if (/^\/api\/portal(\/|$)/i.test(path)) return true;   // PF-4p (R1.62): clients' own paths, in any letter case, belong to the client guard (api/src/platform/client-identity/guard.ts)
    if (path.startsWith("/api/runtime/") && this.reflector.getAllAndOverride<PlatformAccess>(PLATFORM_ACCESS, [ctx.getHandler(), ctx.getClass()])?.kind === "keys") return true;   // CS-C1a (Lead 58's OK, #1818 comment 6892215478): a case route declaring permission keys (never AnyStaff or StaffSignIn) is the platform guard's; exact case only (PF-4 break M1)
    if (typeof auth === "string" && /^bearer\s/i.test(auth) && !path.startsWith("/api/link/")) throw new HttpException({ type: "https://expatready.local/problems/link-only", title: "Not for a link session", status: 403, detail: "A person's own link reaches only their own questions, never the firm's or the client's pages." }, HttpStatus.FORBIDDEN);
    // IJ-4 (P-841): a configuration request that carries one of our staff's sessions (x-system-session), or a firm
    // staff session (refused there), is the Studio door's (features/studio-staff-door.ts), which runs next: it reads the
    // session, refuses what is not one of our content staff, and makes that person the request's own.
    if (studioSessionRequest(req.headers, path)) return true;
    const scope = this.reflector.getAllAndOverride<string>(READ_SCOPE, [ctx.getHandler(), ctx.getClass()]);
    // IJ-3: before the open reads too: who-am-I (GET /api/session) answers as the person the header names.
    refuseActorHeader(req.headers, path);
    if (scope === "open") return true;
    if (req.method !== "GET" && req.method !== "HEAD" && scope !== "config") return true;
    const h = req.headers["x-actor"], who = Array.isArray(h) ? h[0] : h;
    // IJ-1: a case read with a staff session is the case door's (features/case-firm-door.ts): it reads the session after
    // this guard and, when the session is not valid, asks this same known-person check of the header (actorOf).
    // IJ-3: the two case reads outside /api/runtime (CASE_SIDE) are the door's too.
    if (scope === "case" && CASE_SIDE.test(path) && req.headers["x-staff-session"] !== undefined) return true;
    // QA-65: a case read still needs a known person (nobody and an unknown name 401); only an open read needs none.
    if (scope === "case") actorOf(who); else readerOf(who);
    return true;
  }
}

/** IJ-4 (P-841): the paths other guards own (the platform's, our staff console's, the client portal's, a link's), the
 *  health checks and webhooks, and the demo's actions (/api/demo: Local-only developer tooling, 404 off a local copy,
 *  DEMO-OFF; its story writes each step as the simulated person whose step it is, so it never runs as one signed-in
 *  person: breaker M2 on #6888). Every other /api path that is not on the case side (CASE_SIDE) is the Studio's: the
 *  configuration. */
const NOT_STUDIO = /^\/api\/(platform|front-office|system|portal|link|health|public|hooks|demo)(\/|$)/i;
export const STUDIO_SIDE = (path: string) => /^\/api(\/|$)/i.test(path) && !NOT_STUDIO.test(path) && !CASE_SIDE.test(path);
/** IJ-4: our staff's session header on a Studio request (never Authorization: a bearer token of our staff is walled to
 *  /api/system, guard.ts SystemPlaneWall); a firm staff session header there is the door's too, to refuse. */
export const SYSTEM_SESSION = "x-system-session", FIRM_SESSION = "x-staff-session";
export const studioSessionRequest = (headers: Record<string, string | string[] | undefined>, path: string) =>
  (headers[SYSTEM_SESSION] !== undefined || headers[FIRM_SESSION] !== undefined) && STUDIO_SIDE(path);

/** IJ-3 (P-841; QA-622): the case paths where a signed-in staff member's session (x-staff-session) decides who the
 *  person is (features/case-firm-door.ts sessionPerson): every /api/runtime/* route, and the two case reads outside it
 *  (the releases Open a case lists, the activity feed). */
export const CASE_SIDE = /^\/api\/(runtime(\/|$)|releases\/?$|activity\/?$)/i;
/** IJ-3 (P-841; QA-622): `x-actor` names a simulated person, scaffolding open only on a local copy. Off a local copy (the
 *  test environment, production) a request that carries it is refused 401 on every case and Studio route, before any
 *  handler reads it; a case path that also carries a staff session is the case door's, which runs as the session's staff
 *  member (or refuses a session that is not valid). Open reads are refused too (who-am-I answers as the person the header
 *  names; file links send no header); link routes (a client's own Bearer session) and the health checks (/api/health/*,
 *  which name nobody and which smoke runs and suites call with the header set) ignore it. */
export function refuseActorHeader(headers: Record<string, string | string[] | undefined>, path: string): void {
  if (headers["x-actor"] === undefined || !offLocal() || /^\/api\/(link|health)(\/|$)/i.test(path)) return;
  if (CASE_SIDE.test(path) && headers["x-staff-session"] !== undefined) return;
  if (studioSessionRequest(headers, path)) return;   // IJ-4: the Studio door's: the session decides, x-actor is replaced
  throw new HttpException({ type: "https://expatready.local/problems/actor-header-refused", title: "Sign in first", status: 401, code: "ACTOR_HEADER_REFUSED", detail: "Simulated people work only on a local copy. Sign in as yourself, then try again." }, HttpStatus.UNAUTHORIZED);
}

export function need(a: Actor, duty: string) {
  if (!(a.duties as readonly string[]).includes(duty)) throw new HttpException(`${a.name}${isStaffActor(a) || isContentStaffActor(a) ? "" : " (simulated)"} does not hold the ${duty} duty`, HttpStatus.FORBIDDEN);
}
export const fail = (msg: string, status = HttpStatus.BAD_REQUEST): never => { throw new HttpException(msg, status); };

/** The built-in starting person roles, an import file (STANDARDS §3.1), not constants in code. */
export const STARTING_ROLES = (JSON.parse(readFileSync(join(STUDIO, "samples", "person-roles.json"), "utf8")) as { roles: { key: string; label: string; meaning: string; takesPartInCase: boolean; mayBeApplicant: boolean }[] }).roles;

@Injectable()
export class Workspace {
  private cached: string | null = null;
  constructor(@Inject(Db) private readonly db: Db) {}
  /** C3.13 red check (nightly 41381724752, #493's CI 41419363380): on an empty database the page's first calls and a
   *  sample load each created the workspace at once; the losers' duplicate (P2002) answered 409 "Already in progress or
   *  already exists". Concurrent callers now share one creation, and a duplicate from another process re-reads the row. */
  private creating: Promise<string> | null = null;
  async id(): Promise<string> {
    if (this.cached) { const ok = await this.db.workspace.findUnique({ where: { id: this.cached } }); if (ok) return this.cached; }
    this.creating ??= this.create().finally(() => { this.creating = null; });
    return this.creating;
  }
  private async create(): Promise<string> {
    const make = () => this.db.workspace.upsert({ where: { key: WORKSPACE_KEY }, update: {}, create: { key: WORKSPACE_KEY, label: isDemoWorkspace() ? "Demo workspace (disposable)" : `Workspace ${WORKSPACE_KEY} (not the demo)` } });
    const w = await make().catch((e: { code?: string }) => { if (e?.code === "P2002") return make(); throw e; });
    // S5 (M3): a workspace starts with the six built-in person roles (Reset keeps them; Sample until the expert confirms).
    if (!(await this.db.personRole.count({ where: { workspaceId: w.id } }))) await this.db.personRole.createMany({ skipDuplicates: true, data: STARTING_ROLES.map((r, i) => ({ workspaceId: w.id, roleKey: r.key, label: r.label, meaning: r.meaning, takesPartInCase: r.takesPartInCase, mayBeApplicant: r.mayBeApplicant, builtIn: true, displayOrder: i + 1 })) });
    this.cached = w.id;
    return w.id;
  }
  forget() { this.cached = null; }
}

/** AUD-1m: the two bare actor words case-side callers pass today (the form finder's "system"; findings.ts's and
 *  review-runs.ts's "rules"), as AuditPort's typed words. Readers that name them use actorWordOf (below). */
const TYPED_WORD: Readonly<Record<string, string>> = { system: "system:studio", rules: "system:rules" };
/** The word a reader shows for a stored actor: a mapped word reads as its bare word, as before AUD-1m. */
export const actorWordOf = (actor: string) => Object.keys(TYPED_WORD).find((k) => TYPED_WORD[k] === actor) ?? actor;
/** IJ-5 (P-841; P-65, P-266): the one key a second-person rule compares. A stored actor word and a person's id are the
 *  same person when their keys match: a typed word (`ourstaff:<id>`, `staff:<id>`) compares its id in lower case, so one
 *  staff member is one key however their id was spelt; a simulated person's id (`user-A`) compares as written. Never a
 *  name: two staff members with one display name are two people. Empty is nobody, never anybody. */
export const actorKey = (word: string | null | undefined): string => {
  const w = String(word ?? "").trim(), m = /^(ourstaff|staff):(.+)$/i.exec(w);
  return m ? `${m[1].toLowerCase()}:${m[2].toLowerCase()}` : w;
};
export const sameActor = (a: string | null | undefined, b: string | null | undefined) => { const x = actorKey(a); return x !== "" && x === actorKey(b); };
/** IJ-5: the name a reader shows for a stored actor word. A simulated person's id keeps its simulated name (older history:
 *  `user-A` reads "Configuration author", QA-74); one of our staff reads their name from `names` (content-staff.ts
 *  ourStaffNames, read by the caller) or as the one word `names` gives (a role, for a reader firm staff reach), else
 *  "ExpatReady staff member", never their raw id; any other word as before. */
export const OUR_STAFF_WORDS = "ExpatReady staff member";
/** IJ-5 (Lead 8 on #6888): one of our staff's configuration lines as a firm's staff member reads it: what was done, to
 *  which item, never who by name (the line's own words begin with the staff member's name, Audit.log's convention). */
export const ourStaffLineWords = (e: { action: string; entity: string; entityKey: string | null }) =>
  `${OUR_STAFF_WORDS} ${e.action} the ${e.entity}${e.entityKey ? ` "${e.entityKey}"` : ""}`.slice(0, 600);
export function actorNameOf(word: string, names?: ReadonlyMap<string, string> | string): string {
  const w = word.trim(), sim = [...ACTORS, ...RUNTIME_ACTORS].find((p) => p.id === w);
  if (sim) return sim.name;
  if (/^ourstaff:/i.test(w)) return typeof names === "string" ? names : names?.get(actorKey(w)) ?? OUR_STAFF_WORDS;
  return actorWordOf(w);
}
/** IJ-1: a signed-in staff member with no actor id acts on cases under their staff id; the trail's word for them is
 *  `staff:<id>` (FIRM_STAFF), never a bare id (the insert trigger has no type for one). */
const STAFF_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const wordOf = (actor: string) => TYPED_WORD[actor] ?? (STAFF_ID.test(actor) ? `staff:${actor}` : actor);
/** AUD-1m: the case a line is about, as a full id. Its 8 characters are read as case-feed.ts's caseOf reads them (the
 *  "case" entity keyed by the case id, else the first "case <8>" in its words); the full id is the one case of the
 *  line's workspace whose id starts with them, read in the caller's transaction (one indexed range on the primary key).
 *  None, or more than one, gives no case id: never guessed (the trail has no foreign key, SA-11 BR-8). R1.8 (breaker M1 on
 *  #2527): only a case entity (case-feed.ts CASE_ENTITIES) is read for its case; a configuration line's words ("… see case
 *  bbbbbbbb", a reason or a note anyone types) never name a case, so they never put the line on that case's firm trail. */
export async function caseIdOf(db: Pick<Db, "case">, workspaceId: string, entity: string, entityKey: string | null, summary: string): Promise<string | undefined> {
  if (!CASE_ENTITIES.has(entity)) return undefined;
  const short = caseOf({ entity, entityKey, summary });
  if (!short || !/^[0-9a-f]{8}$/.test(short) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(workspaceId)) return undefined;
  const found = await db.case.findMany({ where: { workspaceId, id: { gte: `${short}-0000-0000-0000-000000000000`, lte: `${short}-ffff-ffff-ffff-ffffffffffff` } }, select: { id: true }, take: 2 });
  return found.length === 1 ? found[0].id.toLowerCase() : undefined;
}

@Injectable()
export class Audit {
  /** db is the API's client, or the caller's transaction (`new Audit(tx)`): the line is written inside a transaction only
   *  when the caller passes one. */
  constructor(@Inject(Db) private readonly db: Db) {}
  /** combinationId: the configuration row an edit belongs to (review derives every draft author from these events).
   *  AUD-1m: the signature is unchanged; the line goes through AuditPort (platform/audit/audit-event.ts) as a CaseEntry,
   *  with the request's or job's firm, correlation and actor type, and its case id when its entity or words name one. */
  async log(workspaceId: string, actor: string, action: string, entity: string, entityKey: string | null, summary: string, detail?: unknown, combinationId?: string) {
    const words = summary.slice(0, 600), caseId = await caseIdOf(this.db, workspaceId, entity, entityKey, words);
    await auditEvent.record(this.db as unknown as Prisma.TransactionClient, {
      workspaceId, actor: wordOf(actor), action, entity, entityKey, summary: words, combinationId: combinationId ?? null,
      ...(detail === undefined ? {} : { detail }), ...(caseId ? { caseId } : {}),
    });
  }
}

/** Versioned edit: a DRAFT row changes in place; a PUBLISHED row gets a new DRAFT version that supersedes it, so a
 *  released configuration (a frozen snapshot) never changes under case work. Returns the draft row. */
export async function revise<T extends { id: string; version: number; status: string }>(
  delegate: any, rows: T[], changes: Record<string, unknown>, by: string, copy: (r: T) => Record<string, unknown>,
): Promise<{ row: T; created: boolean }> {
  const newest = [...rows].sort((a, b) => b.version - a.version)[0];
  if (!newest) fail("no such definition", HttpStatus.NOT_FOUND);
  if (newest.status === "DRAFT") return { row: await delegate.update({ where: { id: newest.id }, data: { ...changes, updatedBy: by } }), created: false };
  return { row: await delegate.create({ data: { ...copy(newest), ...changes, version: newest.version + 1, status: "DRAFT", supersedesId: newest.id, updatedBy: by } }), created: true };
}

/** Removes a row's own bookkeeping columns before it is copied into a new version. */
export const strip = (r: any) => { const { id, version, status, supersedesId, updatedAt, updatedBy, ...rest } = r; void id; void version; void status; void supersedesId; void updatedAt; void updatedBy; return rest; };
