// PF-4ps part (b1) (R1.62, map row 62; concept screens/R1.62 §6, BR-7; FO-14 as merged): GET /api/portal/stream, the
// signed-in client's own progress stream and "last update". Each rule with a pass and a fail:
//   ST1 own items only: Client A reads their own sent updates, newest first; Client B's updates never appear for Client A
//   ST2 last update: a delivered update moves it; a NOT_SENT (suppressed) update, a queued one and a sign-in do not
//   ST3 the firm-zone date: an update at 23:30 firm time reads that day (YYYY-MM-DD), not the UTC day; a firm-zone change
//   ST4 `activity` never leaves the server (the answer's keys, exactly), though streamFor holds it
//   ST5 a case is named only when it is the client's own: own case → its number; another client's case → caseId and
//       caseNumber null, and its number in no answer
//   ST6 ?caseId= : own case → that case's updates; another client's, another firm's, a random and a malformed id → the
//       same 404 as GET /api/portal/cases/:id; an unknown query field → 422 naming it (PF-28's one input rule)
//   ST7 sign-in plane: no token 401; a staff token 401; a suspended client → 401 CLIENT_PAUSED in its words; a revoked
//       client → 401 CLIENT_REVOKED in its words; a signed-out session → 401
//   ST8 the feature file: the port bound by token to FO-14's Engagement, the route declared @PortalClient, and its query
//       reaches a zod parse as the PF-28 code sweep follows it (tests/lib/routes.ts)
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app of the features' own classes
// (FO-14's Engagement with the real Messages on the local channel) with PF-4's and PF-4p's guards and PF-12's interceptor.
// No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4ps_portal_stream.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { follows, routes as codeRoutes } from "./lib/routes.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), API = join(STUDIO, "api", "src");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf4ps_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a JSON answer, read by property
type Json = any;
type Res = { status: number; body: Json; text: string };
const call = async (base: string, path: string, token?: string, post?: unknown, key?: string): Promise<Res> => {
  const r = await fetch(`${base}${path}`, { method: post === undefined ? "GET" : "POST", headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(post === undefined ? {} : { "content-type": "application/json" }), ...(key ? { "idempotency-key": key } : {}) }, body: post === undefined ? undefined : JSON.stringify(post) });
  const text = await r.text();
  let body: Json = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body, text };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalController } = await import("../api/src/platform/client-identity/routes.ts");
const { PORTAL_ACCESS } = await import("../api/src/platform/client-identity/keys.ts");
const { PORTAL_STREAM, PortalStreamController } = await import("../api/src/platform/client-identity/stream.ts");
const activityFeature = (await import("../api/src/features/front-office-activity.ts")).default;
const feature = (await import("../api/src/features/platform-client-portal-stream.ts")).default;
const { Engagement } = await import("../api/src/front-office/activity/service.ts");
const { PgPortalActivity } = await import("../api/src/front-office/activity/adapter.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { localEmail } = await import("../api/src/platform/messages/channels/email/local.ts");
const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
const { Messages } = await import("../api/src/platform/messages/send/messages.ts");
const { MESSAGE_PORT } = await import("../api/src/features/platform-messages.ts");
const { fakeAlerts } = await import("../ports/alert.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeJobs } = await import("../ports/jobs.ts");

const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
const SIGNING = randomBytes(32).toString("hex");   // a throwaway key for this run's local token issuers (both planes derive their own)
const apps: { close(): Promise<void> }[] = [];
const db = new Db();
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = randomUUID(), CMB = randomUUID();
  const [PA, PB, PC, PS, PR] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];   // Client A, Client B (firm A), Client C (firm B), a suspended and a revoked client (firm A)
  const [KA, KB, KC] = [randomUUID(), randomUUID(), randomUUID()];
  const [A1, B1, C1] = [randomUUID(), randomUUID(), randomUUID()];
  sql(`set session_replication_role = replica;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values
      ('${PA}', '${FA}', 'Client', 'A', 'client.a@example.test', 'seed:pf4ps', now()), ('${PB}', '${FA}', 'Client', 'B', 'client.b@example.test', 'seed:pf4ps', now()),
      ('${PC}', '${FB}', 'Client', 'C', 'client.c@example.test', 'seed:pf4ps', now()), ('${PS}', '${FA}', 'Client', 'S', 'client.s@example.test', 'seed:pf4ps', now()),
      ('${PR}', '${FA}', 'Client', 'R', 'client.r@example.test', 'seed:pf4ps', now());
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'pf4ps', 'Sample work permit', '[]', 'seed:pf4ps');
    insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values
      ('${KA}', '${W}', 'sample-firm', '${FA}', 1, 'Client A', 'PERSON', '${PA}', 'seed:pf4ps'), ('${KB}', '${W}', 'sample-firm', '${FA}', 2, 'Client B', 'PERSON', '${PB}', 'seed:pf4ps'),
      ('${KC}', '${W}', 'sample-solo', '${FB}', 1, 'Client C', 'PERSON', '${PC}', 'seed:pf4ps');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id) values
      ('${A1}', '${W}', '${CMB}', 'user-P', 'seed:pf4ps', 'C-2026-00041', '${KA}', 'sample-firm', '${FA}'),
      ('${B1}', '${W}', '${CMB}', 'user-Q', 'seed:pf4ps', 'C-2026-00077', '${KB}', 'sample-firm', '${FA}'),
      ('${C1}', '${W}', '${CMB}', 'user-Q', 'seed:pf4ps', 'C-2026-00091', '${KC}', 'sample-solo', '${FB}');
    insert into platform_client_account (id, firm_id, person_id, email, status) values
      ('${randomUUID()}', '${FA}', '${PA}', 'client.a@example.test', 'ACTIVE'), ('${randomUUID()}', '${FA}', '${PB}', 'client.b@example.test', 'ACTIVE'),
      ('${randomUUID()}', '${FB}', '${PC}', 'client.c@example.test', 'ACTIVE'), ('${randomUUID()}', '${FA}', '${PS}', 'client.s@example.test', 'ACTIVE'),
      ('${randomUUID()}', '${FA}', '${PR}', 'client.r@example.test', 'ACTIVE');`);

  // The app: staff plane (to "Tell the client"), client plane, FO-14's feature and this part's feature, real Messages.
  const mclock = new FakeClock(new Date()), jobs = fakeJobs(mclock);
  const messages = new Messages({ db: db as never, consent: new ConsentStore(auditEvent, mclock), files: new LocalFiles(mkdtempSync(join(tmpdir(), "pf4ps-files-"))), jobs, alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock: mclock });
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: new LocalIdentity(SIGNING, () => clock.now()) }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: CLIENT_IDENTITY_PORT, useValue: new ClientLocalIdentity(SIGNING, () => clock.now()) }, ClientIdentity, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor },
    ...activityFeature.providers, { provide: MESSAGE_PORT, useValue: messages }, ...feature.providers];
  @Module({ controllers: [PlatformIdentityController, PortalController, ...activityFeature.controllers, ...feature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false }); apps.push(app);
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const staff = (await call(base, "/api/platform/session/local", undefined, { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body.token as string;
  const client = async (firmKey: string, email: string) => (await call(base, "/api/portal/session/local", undefined, { firmKey, email })).body.token as string;
  const [tA, tB, tC] = [await client("sample-firm", "client.a@example.test"), await client("sample-firm", "client.b@example.test"), await client("sample-solo", "client.c@example.test")];
  let kn = 0;
  const tell = (p: string, body: unknown, tok = staff) => call(base, `/api/front-office/people/${p}/updates`, tok, body, `pf4ps-${++kn}`);
  const work = (id: string, firm = FA) => withFirm(firm, async () => { for (let i = 0; i < 9; i++) { const r = await messages.deliver(firm, sql(`select outbox_id from fo_client_update where id = '${id}'`)).catch(() => ""); if (r) return r; } return ""; });
  const stream = (t: string, q = "") => call(base, `/api/portal/stream${q}`, t);
  const sent = async (p: string, body: unknown, tok = staff, firm = FA) => { const r = await tell(p, body, tok); if (r.status !== 201) throw new Error(`tell ${r.status} ${r.text}`); await work(r.body.id, firm); return r.body.id as string; };

  // ST1, ST2
  const none = await stream(tA);
  ok("PF-4ps ST2 fail: before any update, lastUpdate is null and the stream is empty", none.status === 200 && none.body.lastUpdate === null && Array.isArray(none.body.updates) && none.body.updates.length === 0, none.body);
  sql(`insert into fo_portal_activity_event (firm_id, person_id, kind, source) values ('${FA}', '${PA}', 'SIGN_IN', 'portal')`);
  ok("PF-4ps ST2 fail: a sign-in (an activity event) does not move lastUpdate", (await stream(tA)).body.lastUpdate === null);
  const u1 = await sent(PA, { text: "Your file was submitted.", caseId: A1 });
  const s1 = await stream(tA);
  ok("PF-4ps ST2 pass: a delivered update moves lastUpdate, which is that update's time", s1.status === 200 && typeof s1.body.lastUpdate === "string" && s1.body.updates.length === 1 && s1.body.updates[0].at === s1.body.lastUpdate && s1.body.updates[0].text === "Your file was submitted.", s1.body);
  const queued = await tell(PA, { text: "Not sent yet." });
  ok("PF-4ps ST2 fail: an update the outbox only queued (not SENT) does not move lastUpdate, nor shows", queued.body.state === "ACCEPTED" && (await stream(tA)).body.lastUpdate === s1.body.lastUpdate && (await stream(tA)).body.updates.length === 1, queued.body);
  await work(queued.body.id);
  sql(`insert into msg_firm (firm_id) values ('${FA}') on conflict do nothing; insert into msg_suppression (id, firm_id, channel, address, reason, created_by) values (gen_random_uuid(), '${FA}', 'EMAIL', 'client.a@example.test', 'HARD_BOUNCE', 'seed:pf4ps')`);
  const before = (await stream(tA)).body, supp = await tell(PA, { text: "To a suppressed address." });
  ok("PF-4ps ST2 fail: a refused (NOT_SENT, suppressed) update does not move lastUpdate, nor shows", supp.body.state === "NOT_SENT" && JSON.stringify((await stream(tA)).body) === JSON.stringify(before), [supp.body, before]);
  sql(`alter table msg_suppression disable trigger user; delete from msg_suppression where firm_id = '${FA}'; alter table msg_suppression enable trigger user`);
  await call(base, "/api/portal/session/local", undefined, { firmKey: "sample-firm", email: "client.a@example.test" });
  ok("PF-4ps ST2 fail: a fresh sign-in does not move lastUpdate", (await stream(tA)).body.lastUpdate === before.lastUpdate);
  const uB = await sent(PB, { text: "Client B private words.", caseId: B1 });
  const a2 = await stream(tA), b2 = await stream(tB);
  ok("PF-4ps ST1 pass: Client A reads their own sent updates, newest first", a2.body.updates.length === 2 && a2.body.updates[0].text === "Not sent yet." && a2.body.updates[1].text === "Your file was submitted.", a2.body);
  ok("PF-4ps ST1 fail: Client B's update never appears for Client A (and Client A's never for Client B)", !/Client B private/.test(a2.text) && b2.body.updates.length === 1 && b2.body.updates[0].text === "Client B private words." && !/submitted/.test(b2.text), [a2.body, b2.body]);
  // Review Nit 3: firm B has its own sent update, so the cross-firm check proves the wall and not an empty table.
  const ob = randomUUID();
  sql(`insert into platform_staff (id, firm_id, actor_id, email, display_name, updated_at) values ('${ob}', '${FB}', 'user-pf4psb', 'user-pf4psb@sample.invalid', 'Sample owner B', now()); insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FB}', '${ob}', 'OWNER', 'seed:pf4ps')`);
  const staffB = (await call(base, "/api/platform/session/local", undefined, { firmKey: "sample-solo", actorId: "user-pf4psb", secondStep: true })).body.token as string;
  await sent(PC, { text: "Firm B words for Client C.", caseId: C1 }, staffB, FB);
  const c2 = await stream(tC), a3 = await stream(tA);
  ok("PF-4ps ST1 pass: another firm's client reads their own firm's update, named with their own case", c2.body.updates.length === 1 && c2.body.updates[0].text === "Firm B words for Client C." && c2.body.updates[0].caseNumber === "C-2026-00091", c2.body);
  ok("PF-4ps ST1 fail: firm B's client reads none of firm A's updates, and firm A's client none of firm B's", !/submitted|Not sent yet|Client B private/.test(c2.text) && !/Firm B words|C-2026-00091/.test(a3.text) && a3.body.updates.length === 2, [c2.body, a3.body]);

  // ST3: the firm-zone date (America/Toronto, the Sample default): 23:30 on 10 Mar 2026 there is 03:30 UTC on 11 Mar.
  sql(`set session_replication_role = replica; update fo_client_update set created_at = '2026-03-10 23:30:00 America/Toronto' where id = '${u1}'`);
  const late = (await stream(tA)).body.updates.find((u: { text: string }) => u.text === "Your file was submitted.");
  ok("PF-4ps ST3 pass: an update at 23:30 firm time reads the firm's day (2026-03-10)", late?.date === "2026-03-10" && late?.at === "2026-03-11T03:30:00.000Z", late);
  ok("PF-4ps ST3 fail: it never reads the UTC day (2026-03-11)", late?.date !== "2026-03-11", late);
  sql(`set session_replication_role = replica; insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${FA}', 'platform.time_zone', '"Asia/Kolkata"', 'seed:pf4ps')`);
  const kol = (await stream(tA)).body.updates.find((u: { text: string }) => u.text === "Your file was submitted.");
  ok("PF-4ps ST3 pass: the firm's own zone setting is read (Asia/Kolkata: 09:00 on 2026-03-11)", kol?.date === "2026-03-11", kol);

  // ST4
  const full = await new Engagement(db, new PgPortalActivity(db), messages).streamFor(FA, PA);
  const keys = Object.keys(a2.body).sort().join(), itemKeys = [...new Set(a2.body.updates.map((u: object) => Object.keys(u).sort().join()))];
  ok("PF-4ps ST4 fail: `activity` is never in the answer, though streamFor holds the client's events", full.activity.length >= 1 && keys === "lastUpdate,updates" && !/SIGN_IN|activity/.test(a2.text), [keys, full.activity.length]);
  ok("PF-4ps ST4 pass: each update carries exactly at, date, text, caseId, caseNumber", itemKeys.length === 1 && itemKeys[0] === "at,caseId,caseNumber,date,text", itemKeys);

  // ST5
  const own = (await stream(tA)).body.updates.find((u: { text: string }) => u.text === "Your file was submitted.");
  ok("PF-4ps ST5 pass: an update on the client's own case names it (caseId and case number)", own?.caseId === A1 && own?.caseNumber === "C-2026-00041", own);
  ok("PF-4ps ST5 pass: an update with no case reads as general (both null)", a2.body.updates[0].caseId === null && a2.body.updates[0].caseNumber === null, a2.body.updates[0]);
  // An update of Client A's carrying Client B's case (set by SQL: tell refuses it; a merge or a moved case could leave one).
  sql(`set session_replication_role = replica; update fo_client_update set case_id = '${B1}' where id = (select id from fo_client_update where body = 'Not sent yet.')`);
  const cross = await stream(tA), crossItem = cross.body.updates.find((u: { text: string }) => u.text === "Not sent yet.");
  ok("PF-4ps ST5 fail: another client's case on the client's update is never named: caseId and caseNumber null, its number and id in no answer",
    crossItem && crossItem.caseId === null && crossItem.caseNumber === null && !cross.text.includes("C-2026-00077") && !cross.text.includes(B1), cross.body);
  ok("PF-4ps ST5 pass: Client B still reads their own case named", (await stream(tB)).body.updates[0]?.caseNumber === "C-2026-00077");

  // ST6
  const only = await stream(tA, `?caseId=${A1.toUpperCase()}`);
  ok("PF-4ps ST6 pass: ?caseId= one of the client's own cases keeps that case's updates only (any letter case)", only.status === 200 && only.body.updates.length === 1 && only.body.updates[0].caseId === A1 && only.body.lastUpdate === cross.body.lastUpdate, only.body);
  const refused = await Promise.all([`?caseId=${B1}`, `?caseId=${C1}`, `?caseId=${randomUUID()}`, "?caseId=abc", `?caseId=${"a".repeat(600)}`].map((q) => stream(tA, q)));
  const case404 = await call(base, `/api/portal/cases/${B1}`, tA);
  ok("PF-4ps ST6 fail: another client's case, another firm's, a random, a malformed and a 600-character id → the same 404 as GET /api/portal/cases/:id", refused.every((r) => r.status === 404 && r.text === case404.text) && case404.status === 404 && !refused.some((r) => /C-2026|private/.test(r.text)), refused.map((r) => [r.status, r.body]));
  const extra = await stream(tA, "?personId=" + PB), twice = await stream(tA, `?caseId=${A1}&caseId=${A1}`);
  ok("PF-4ps ST6 fail: an unknown query field → 422 naming it; a repeated caseId → 422 naming caseId (PF-28)", extra.status === 422 && extra.body.fields?.personId && twice.status === 422 && twice.body.fields?.caseId, [extra.body, twice.body]);
  // Breaker Major 1 (Lead 37: (a)): the case filter is FO-14's own query, its cap of 20 per case, so a quiet case keeps its
  // updates however many general ones come after.
  for (let n = 0; n < 21; n++) await sent(PB, { text: `General update ${n + 1} for Client B.` });
  const bAll = await stream(tB), bCase = await stream(tB, `?caseId=${B1}`);
  ok("PF-4ps ST6 fail (breaker Major 1): after 21 general updates the unfiltered stream holds the newest 20, the case's update not among them", bAll.body.updates.length === 20 && !bAll.body.updates.some((u: { caseId: string | null }) => u.caseId === B1), bAll.body.updates.length);
  ok("PF-4ps ST6 pass (breaker Major 1): ?caseId= a quiet own case still reads its update after 21 general ones; lastUpdate stays the person's", bCase.status === 200 && bCase.body.updates.length === 1 && bCase.body.updates[0].text === "Client B private words." && bCase.body.updates[0].caseNumber === "C-2026-00077" && bCase.body.lastUpdate === bAll.body.lastUpdate, bCase.body);

  // ST7
  const noTok = await stream(""), staffTok = await stream(staff);
  ok("PF-4ps ST7 fail: no token 401; a staff token 401 (the planes never mix)", noTok.status === 401 && staffTok.status === 401, [noTok.body, staffTok.body]);
  const [tS, tR] = [await client("sample-firm", "client.s@example.test"), await client("sample-firm", "client.r@example.test")];
  ok("PF-4ps ST7 pass: an active client reads their stream (before suspend and revoke)", (await stream(tS)).status === 200 && (await stream(tR)).status === 200);
  sql(`update platform_client_account set status = 'SUSPENDED' where person_id = '${PS}'; update platform_client_account set status = 'REVOKED' where person_id = '${PR}'`);
  const paused = await stream(tS), closed = await stream(tR);
  ok("PF-4ps ST7 fail: a suspended client → 401 CLIENT_PAUSED \"Your access to the portal is paused. Contact your firm.\"", paused.status === 401 && paused.body.code === "CLIENT_PAUSED" && paused.body.detail === "Your access to the portal is paused. Contact your firm." && !/updates/.test(paused.text), paused.body);
  ok("PF-4ps ST7 fail: a revoked client → 401 CLIENT_REVOKED \"This portal account is closed. Contact your firm.\"", closed.status === 401 && closed.body.code === "CLIENT_REVOKED" && closed.body.detail === "This portal account is closed. Contact your firm." && !/updates/.test(closed.text), closed.body);
  await call(base, "/api/portal/session/end", tB, {});
  ok("PF-4ps ST7 fail: a signed-out session → 401", (await stream(tB)).status === 401);

  // Breaker m2: never cached.
  const cacheOn = (await fetch(`${base}/api/portal/stream`, { headers: { authorization: `Bearer ${tA}` } })).headers.get("cache-control");
  ok("PF-4ps ST7 pass/fail (breaker m2): the stream answers Cache-Control: no-store, never a cacheable answer", cacheOn === "no-store", cacheOn);

  // ST8
  const bind = (feature.providers as { provide?: unknown; useExisting?: unknown }[]).find((p) => p.provide === PORTAL_STREAM);
  ok("PF-4ps ST8 pass: the feature registers the stream controller and binds PORTAL_STREAM useExisting FO-14's Engagement", feature.controllers.length === 1 && feature.controllers[0] === PortalStreamController && bind?.useExisting === Engagement);
  ok("PF-4ps ST8 pass: the route declares a signed-in client's access", Reflect.getMetadata(PORTAL_ACCESS, PortalStreamController.prototype.read)?.kind === "client");
  const route = codeRoutes(API).find((r) => r.verb === "GET" && r.path === "/api/portal/stream");
  const q = route?.inputs.find((i) => i.kind === "query");
  ok("PF-4ps ST8 pass (PF-28 code sweep): GET /api/portal/stream's query reaches a zod parse", !!route && !!q && follows(API, route.controller, route.node, q.name) !== null, route && { file: route.file, inputs: route.inputs });
  ok("PF-4ps ST8 fail: no other portal route answers the stream (PortalController untouched)", codeRoutes(API).filter((r) => /\/api\/portal\/stream/.test(r.path)).length === 1);
  void uB;
} catch (e) {
  ok("PF-4ps: the test ran to its end", false, e instanceof Error ? `${e.name}: ${e.message} ${e.stack?.split("\n").slice(1, 4).join(" ")}` : String(e));
} finally {
  for (const a of apps) await a.close().catch(() => {});
  await db.$disconnect().catch(() => {});
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for tools/prune-test-dbs.sh */ }
}
console.log(`\nPF-4ps (b1): ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
