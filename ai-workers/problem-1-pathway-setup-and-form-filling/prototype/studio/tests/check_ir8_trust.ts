// IR-8 (concept product/screens/IR-8/concept.md BR-3 to BR-7, BR-9; Lead 44 on #5594; P-937): the Trust page's live checks,
// a pass and a fail each. A scratch database (every migration, PF-3's Sample firms, one firm of our own that is not a
// Sample firm) and a small Nest app built from PF-4's session classes, the guard, PF-12's walls interceptor, PF-23's request
// middleware and this row's own feature file. The walls' classes are the gate's own (tests/lib/walls-classes.ts): the
// page's "still to wall" must equal them on the same copy. No browser, no model call (US$0). Dropped at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ir8_trust.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { EXCEPTIONS, FIRM_ID_ELSEWHERE, unwalled } from "./lib/walls-classes.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ir8_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const call = async (base: string, path: string, token?: string, method = "GET"): Promise<Res> => {
  const r = await fetch(`${base}${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(method === "POST" ? { "content-type": "application/json" } : {}) }, body: method === "POST" ? "{}" : undefined });
  const text = await r.text(); let body: unknown = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: body as Res["body"] };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "PLATFORM_FILES", "PLATFORM_FILES_REGION"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local"; process.env.AWS_REGION = "ca-central-1";   // BR-5: this process's configured region

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { IDENTITY_ADMIN_PORT, LocalIdentityAdmin } = await import("../api/src/platform/identity/session/provider.ts");
const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
const { PlatformSession } = await import("../api/src/platform/identity/session/service.ts");
const { PlatformSessionController } = await import("../api/src/platform/identity/session/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const trustFeature = (await import("../api/src/features/trust.ts")).default;   // the row's own registration
const { TrustService, VERIFY_EVERY_MS, PROBE_EVERY_MS, SAMPLE_CHAIN_FIRMS } = await import("../api/src/platform/trust/service.ts");
const { PLATFORM_WIDE } = await import("../api/src/platform/trust/walls.ts");
const { probeWalls, PROBE_TABLES } = await import("../api/src/platform/firm-scope.ts");
const { loadPlatformConfig } = await import("../api/src/platform/config/settings.ts");

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const local = new LocalIdentity("ir8-check-signing-key-0123456789abcdef", () => clock.now());
const suiteSql = (q: string) => sql(q);
/** What the gate says is still to wall: its unwalled() plus the case side's tables it names with a reason (not walled yet). */
const suiteStill = () => { const notWalled = new Set(sql(`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
    and (not c.relrowsecurity or not c.relforcerowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))`).split("\n").filter(Boolean));
  const fid = new Set(sql(`select distinct c.relname from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname in ('firm_id', 'firm_key') and not a.attisdropped where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')`).split("\n").filter(Boolean));
  const caseSide = Object.keys(FIRM_ID_ELSEWHERE).filter((t) => !PLATFORM_WIDE.includes(t) && fid.has(t) && notWalled.has(t));
  return [...new Set([...unwalled(suiteSql), ...caseSide])].filter((t) => !t.includes(" (")).sort() as string[]; };

/** Holds a table locked (ACCESS EXCLUSIVE) for `ms` from a session of its own; resolves once the lock is held. */
async function lockFor(table: string, ms: number): Promise<{ released: Promise<void> }> {
  const held = new Promise<void>((done) => { spawn(join(BIN, "psql"), [urlOf(DB), "-X", "-q", "-c", `begin; lock table ${table} in access exclusive mode; select pg_sleep(${ms / 1000}); commit;`], { stdio: "ignore" }).on("exit", () => done()); });
  for (let i = 0; i < 100; i++) { if (sql(`select count(*) from pg_locks l join pg_class c on c.oid = l.relation where c.relname = '${table}' and l.mode = 'AccessExclusiveLock' and l.granted`) !== "0") break; await new Promise((r) => setTimeout(r, 50)); }
  return { released: held };   // an object: an async function returning the promise itself would wait for the release
}

let app: { close(): Promise<void> } | null = null;
try {
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: IDENTITY_ADMIN_PORT, useValue: new LocalIdentityAdmin(() => clock.now()) }, { provide: MAIL_PORT, useValue: fakeMail() }, PlatformSession, ...trustFeature.providers, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }];
  @Module({ controllers: [PlatformIdentityController, PlatformSessionController, ...trustFeature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false });
  nest.use(requestMiddleware());
  await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const svc = nest.get(TrustService);
  let skew = 0; svc.now = () => Date.now() + skew;
  const later = (ms: number) => { skew += ms; };

  await seedSampleFirms(owner);
  const staff = (actorId: string) => owner.platformStaff.findFirstOrThrow({ where: { actorId }, select: { id: true, firmId: true, firm: { select: { key: true } } } });
  const R = await staff("user-R"), O = await staff("user-O"), S = await staff("user-S");
  // Our own firm, not a Sample firm (its lines go on its own chain): an Owner and a Read-only person.
  const F = sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values (gen_random_uuid(), 'ir8-own', 'IR-8 check firm (Sample)', 'CA', 'ACTIVE', 'owner@ir8-own.example.com', now()) returning id`).split("\n")[0];
  const addStaff = (actor: string, role: string) => { const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${F}', '${actor}@ir8-own.example.com', '${actor} (Sample)', '${actor}', now()) returning id`).split("\n")[0];
    sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${F}', '${id}', '${role}', 'seed:ir8-check')`); return id; };
  addStaff("ir8-owner", "OWNER"); addStaff("ir8-reader", "READ_ONLY");
  const signIn = async (actorId: string, firmKey: string) => { const r = await fetch(`${base}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) }); const b = await r.json() as { token?: string }; return b.token ?? ""; };
  const tR = await signIn("user-R", R.firm.key), tO = await signIn("user-O", O.firm.key), tS = await signIn("user-S", S.firm.key);
  const tF = await signIn("ir8-owner", "ir8-own"), tFr = await signIn("ir8-reader", "ir8-own");
  ok("setup: two Sample firms and one of our own; every session signed in", !!(tR && tO && tS && tF && tFr) && R.firmId !== S.firmId, { tR: !!tR, tO: !!tO, tS: !!tS, tF: !!tF, tFr: !!tFr });

  // ------------------------------------------------------------------------- BR-3: the walls, classed as the gate classes them
  ok("BR-3: the page's platform-wide list is the gate's exceptions plus its two platform-wide tables (audit_event, module_event), nothing else",
    [...PLATFORM_WIDE].sort().join() === [...EXCEPTIONS, "audit_event", "module_event"].sort().join() && ["audit_event", "module_event"].every((t) => Object.hasOwn(FIRM_ID_ELSEWHERE, t)), { PLATFORM_WIDE });
  const a = await call(base, "/api/platform/trust/live", tR);
  const expected = suiteStill();
  ok(`BR-3 pass: an Owner's "still to wall" names equal the gate's on the same copy (${expected.length} tables) and the counts add up`,
    a.status === 200 && JSON.stringify([...a.body.walls.stillToWallNames].sort()) === JSON.stringify(expected)
      && a.body.walls.walled + a.body.walls.platformWide + a.body.walls.stillToWall.reduce((n: number, p: { count: number }) => n + p.count, 0) === a.body.walls.firmTables,
    { status: a.status, got: a.body?.walls?.stillToWallNames, expected });
  ok("BR-4 pass: the probe holds (no firm set, and as a random firm, nothing visible), read as the app role", a.body?.walls?.probe?.ok === true && !Number.isNaN(Date.parse(a.body.walls.probe.readAt)), a.body?.walls?.probe);
  sql(`create table ir8_gadget (id uuid primary key, firm_id uuid)`);
  later(PROBE_EVERY_MS + 1);
  const g = await call(base, "/api/platform/trust/live", tR);
  ok("BR-3 fail: a copy-only firm table with no policy appears in \"still to wall\" (and in the gate's list too)", g.body?.walls?.stillToWallNames?.includes("ir8_gadget") && suiteStill().includes("ir8_gadget"), g.body?.walls);
  sql(`drop table ir8_gadget`);

  // ------------------------------------------------------------------------- BR-4: the probe
  ok("BR-4: probeWalls takes no firm (one argument: the reader) and its table list is fixed, leaving out the tables a firm session reads with no firm",
    probeWalls.length === 1 && PROBE_TABLES.length >= 10 && !["platform_firm", "msg_template", "msg_template_version"].some((t) => (PROBE_TABLES as readonly string[]).includes(t)));
  const src = readFileSync(join(STUDIO, "api/src/platform/firm-scope.ts"), "utf8"), body = src.slice(src.indexOf("export async function probeWalls"));
  ok("BR-4: the probe never uses the bypass and never writes (no asBypass, BYPASS_ROLE, insert, update or delete in it)", !/asBypass|BYPASS_ROLE|bypass:|\binsert\b|\bupdate\b|\bdelete\b/i.test(body.slice(0, body.indexOf("\n}\n"))));
  const db = new Db();
  ok("BR-4 pass (direct): the probe reads as xr_app and sees nothing", (await probeWalls(db)).ok === true);
  sql(`create policy ir8_leak on platform_staff as permissive for select to xr_app using (true)`);
  const leak = await probeWalls(db);
  ok("BR-4 fail: with a planted policy that lets every session read platform_staff, the probe reports not ok and names the table", leak.ok === false && leak.seen.includes("platform_staff"), leak);
  later(PROBE_EVERY_MS + 1);
  const leakRoute = await call(base, "/api/platform/trust/live", tR);
  ok("BR-4 fail (route): the page's probe says not ok", leakRoute.body?.walls?.probe?.ok === false, leakRoute.body?.walls?.probe);
  sql(`drop policy ir8_leak on platform_staff`);
  // Fresh reviewer 2 I-1 (concept §6): the "as an unknown firm" half. A planted policy that shows rows to any session
  // with a firm set (and none without) is caught only by the read with the probe's own random firm.
  sql(`create policy ir8_anyfirm on platform_staff as permissive for select to xr_app using (coalesce(current_setting('app.firm_id', true), '') <> '')`);
  const anyFirm = await probeWalls(db);
  sql(`drop policy ir8_anyfirm on platform_staff`);
  ok("BR-4 fail (I-1): with a planted policy that shows platform_staff to any firm set, the probe's unknown-firm read reports not ok and names the table", anyFirm.ok === false && anyFirm.seen.includes("platform_staff"), anyFirm);
  const asOwnerRole = await probeWalls(owner);
  ok("BR-4 fail: read on a connection that is not the app role (the owner), the probe refuses to say the wall holds", asOwnerRole.ok === false && asOwnerRole.reason === "not-app-role", asOwnerRole);
  sql(`alter table plat_task no force row level security`);
  const unforced = await probeWalls(db);
  ok("BR-4 fail: a sampled table no longer forced: the probe says its sample changed (not ok)", unforced.ok === false && unforced.reason === "sample-changed", unforced);
  sql(`alter table plat_task force row level security`);
  // Break I-1: the probe's own statement time-out; a locked sampled table stops the read instead of holding a connection.
  const { released } = await lockFor("plat_task", 3000), t0 = Date.now();
  let stoppedProbe = false; try { await probeWalls(db, 200); } catch (e) { stoppedProbe = /57014|statement timeout/i.test(String((e as Error).message ?? e)); }
  const probeMs = Date.now() - t0;
  ok("BR-4 / break I-1 fail: with a sampled table locked, the probe is stopped by its statement time-out well before the lock ends (no connection held for long)", stoppedProbe && probeMs < 2000, { stoppedProbe, probeMs });
  await released;
  ok("BR-4 / break I-1 pass: with the lock gone the same probe reads and holds", (await probeWalls(db, 200)).ok === true);
  // Break R2-3: the walls read failing (the probe stopped by its time-out) fails the walls box only.
  later(PROBE_EVERY_MS + 1);
  const { released: again } = await lockFor("plat_task", 3500);
  const partial = await call(base, "/api/platform/trust/live", tR);
  await again;
  ok("break R2-3 fail side: with the probe stopped, the walls answer is null (not cached) while region, sign-in and Verify's state still answer (200)",
    partial.status === 200 && partial.body.walls === null && partial.body.region?.service === "ca-central-1" && typeof partial.body.signIn?.signedInLast7Days === "number" && partial.body.verify?.retryAfter === 0, partial.body);
  const after = await call(base, "/api/platform/trust/live", tR);
  ok("break R2-3 pass: the next read, lock gone, reads the walls again (a failure is never cached)", after.status === 200 && after.body.walls?.probe?.ok === true && after.body.walls.cached === false, after.body?.walls);
  await db.$disconnect();

  // Break I-1: one live read per firm at a time; 30 requests at once share it.
  later(PROBE_EVERY_MS + 1);
  const readsBefore = svc.liveReads;
  const stampede = await Promise.all(Array.from({ length: 30 }, () => call(base, "/api/platform/trust/live", tO)));
  ok("break I-1 pass: 30 parallel live reads by one firm after the cache ends run one read (the others share it), all 200",
    svc.liveReads - readsBefore === 1 && stampede.every((r) => r.status === 200) && stampede.filter((r) => r.body.walls.cached === false).length === 1, { reads: svc.liveReads - readsBefore, uncached: stampede.filter((r) => r.body?.walls?.cached === false).length });
  later(PROBE_EVERY_MS + 1);
  const two = await Promise.all([call(base, "/api/platform/trust/live", tO), call(base, "/api/platform/trust/live", tS)]);
  ok("break I-1 fail side: two firms at once each get their own read (sharing is per firm, never across firms)", svc.liveReads - readsBefore === 3 && two.every((r) => r.status === 200), svc.liveReads - readsBefore);

  // ------------------------------------------------------------------------- the cache and the names (n3, Lead 44 answer 2)
  later(PROBE_EVERY_MS + 1);
  const first = await call(base, "/api/platform/trust/live", tR), officer = await call(base, "/api/platform/trust/live", tO);
  ok("n3 pass: an Owner reads the names; a Case Officer reading in the same 10 s window gets the cached numbers and no names",
    first.status === 200 && Array.isArray(first.body.walls.stillToWallNames) && officer.status === 200 && officer.body.walls.cached === true && !("stillToWallNames" in officer.body.walls) && officer.body.walls.walled === first.body.walls.walled, officer.body?.walls);
  const reader = await call(base, "/api/platform/trust/live", tFr);
  ok("BR-9 pass: a Read-only person reads the page's live checks (200), without table names", reader.status === 200 && !("stillToWallNames" in reader.body.walls), reader);
  const none = await call(base, "/api/platform/trust/live");
  ok("BR-9 fail: no session → 401 (the page is staff only; the public /trust calls no route)", none.status === 401, none.status);

  // ------------------------------------------------------------------------- BR-5 and BR-7
  ok("BR-5 pass: with AWS_REGION=ca-central-1 the page shows that region", a.body?.region?.service === "ca-central-1" && a.body.region.files === null, a.body?.region);
  const bare = loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local" });
  let refused = false; try { loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", AWS_REGION: "Canada" }); } catch { refused = true; }
  ok("BR-5 fail: unset, the region is null (\"Local copy: not hosted\"); a value that is not a region is refused at start-up", bare.hosting?.region === null && refused);
  sql(`update platform_staff set last_sign_in_at = now() - interval '1 day' where firm_id = '${F}' and actor_id = 'ir8-owner'`);
  sql(`update platform_staff set last_sign_in_at = now() - interval '9 days' where firm_id = '${F}' and actor_id = 'ir8-reader'`);
  const own = await call(base, "/api/platform/trust/live", tF), solo = await call(base, "/api/platform/trust/live", tS);
  const soloCount = Number(sql(`select count(*) from platform_staff where firm_id = '${S.firmId}' and last_sign_in_at > now() - interval '7 days'`));
  ok("BR-7 pass: the firm's own count of staff signed in during the last 7 days (one in 1 day, one 9 days ago: 1)", own.body?.signIn?.signedInLast7Days === 1, own.body?.signIn);
  ok("BR-7 fail: another firm's session sees its own count, never this firm's", solo.body?.signIn?.signedInLast7Days === soloCount, { solo: solo.body?.signIn, soloCount });

  // ------------------------------------------------------------------------- BR-6: Verify now
  const WS = sql(`insert into workspace (id, key, label) values (gen_random_uuid(), 'ir8-check', 'IR-8 check lines') returning id`).split("\n")[0];
  const before = Number(sql(`select count(*) from audit_event where chain_key = '${F}'`));   // the sign-ins' own lines
  for (let i = 1; i <= 3; i++) sql(`insert into audit_event (id, workspace_id, at, actor, action, entity, entity_key, summary, firm_id) values (gen_random_uuid(), '${WS}', now(), 'staff:ir8', 'platform.setting.change', 'platform_firm_setting', 'k${i}', 'IR-8 secret summary ${i}', '${F}')`);
  const lines = before + 3;
  ok(`setup: three more lines on our firm's own chain (${lines} in all)`, Number(sql(`select count(*) from audit_event where chain_key = '${F}'`)) === lines, sql(`select chain_key, count(*) from audit_event group by 1`));
  const v1 = await call(base, "/api/platform/trust/verify-chain", tF, "POST");
  ok("BR-6 pass: Verify now on an untouched chain → no-break, every line read", v1.status === 200 && v1.body.result === "no-break" && v1.body.linesRead === lines, { v1, lines });
  const v2 = await call(base, "/api/platform/trust/verify-chain", tFr, "POST");
ok("BR-6 fail (bound): a second Verify for the same firm within 60 s → 429 TOO_SOON with retryAfter", v2.status === 429 && v2.body.code === "TOO_SOON" && v2.body.retryAfter > 0 && v2.body.retryAfter <= 60, v2);
  const st = (await call(base, "/api/platform/trust/live", tFr)).body?.verify, other = (await call(base, "/api/platform/trust/live", tS)).body?.verify;
  ok("break m-2, R2-1 pass: the live read carries the firm's last Verify answer and the seconds to wait, for any of its staff (a reload or a colleague sees it)",
    st?.last?.result === "no-break" && st.last.linesRead === lines && st.retryAfter > 0 && st.retryAfter <= 60 && st.running === false, st);
  ok("break m-2 fail side: another firm's live read never carries this firm's answer", other?.last === null && other?.retryAfter === 0, other);
  later(VERIFY_EVERY_MS + 1);
  const seam = svc as unknown as { verifyingFirm: string | null };
  seam.verifyingFirm = S.firmId;
  const busy = await call(base, "/api/platform/trust/verify-chain", tF, "POST");
  seam.verifyingFirm = F;
  const running = await call(base, "/api/platform/trust/verify-chain", tFr, "POST"), runningState = (await call(base, "/api/platform/trust/live", tF)).body?.verify;
  seam.verifyingFirm = null;
  ok("BR-6 fail (bound): while another firm's Verify runs on this task → 429 BUSY", busy.status === 429 && busy.body.code === "BUSY", busy);
  ok("break R2-2: while the firm's own Verify runs → 429 RUNNING (never an older answer as this one), and the live read says running",
    running.status === 429 && running.body.code === "RUNNING" && !("last" in running.body) && runningState?.running === true, { running, runningState });
  const seq2 = sql(`select id from audit_event where chain_key = '${F}' and seq = 2`);
  sql(`set session_replication_role = replica; update audit_event set summary = 'IR-8 altered line' where id = '${seq2}'`);
  const v3 = await call(base, "/api/platform/trust/verify-chain", tF, "POST");
  ok("BR-6 fail: one line altered on the copy (as its owner, triggers off) → mismatch from line 2, and no line's content in the answer",
    v3.status === 200 && v3.body.result === "mismatch" && v3.body.fromSeq === 2 && !JSON.stringify(v3.body).includes("IR-8"), v3);
  later(VERIFY_EVERY_MS + 1); svc.deadlineMs = 0;
  const v4 = await call(base, "/api/platform/trust/verify-chain", tF, "POST");
  svc.deadlineMs = 15_000;
  ok("BR-6 (deadline): with a deadline already passed, Verify stops between pages → stopped", v4.status === 200 && v4.body.result === "stopped", v4);
  // Reviewer I1: the per-page statement time-out (P-937's bound). A page read that waits past it answers "stopped".
  later(VERIFY_EVERY_MS + 1); svc.statementTimeoutMs = 200;
  const { released: auditLock } = await lockFor("audit_event", 3000), tv = Date.now();
  const v5 = await call(base, "/api/platform/trust/verify-chain", tF, "POST"); const verifyMs = Date.now() - tv;
  await auditLock; svc.statementTimeoutMs = 5000;
  ok("BR-6 fail (statement time-out): with the trail locked, a page read is stopped by its time-out → stopped, well before the lock ends", v5.status === 200 && v5.body.result === "stopped" && v5.body.linesRead === 0 && verifyMs < 2000, { v5, verifyMs });
  later(VERIFY_EVERY_MS + 1);
  const v6 = await call(base, "/api/platform/trust/verify-chain", tF, "POST");
  ok("BR-6 pass (statement time-out): unlocked, the same short time-out reads the whole chain", v6.status === 200 && v6.body.result === "mismatch" && v6.body.fromSeq === 2, v6);
  const vs = await call(base, "/api/platform/trust/verify-chain", tR, "POST");
  const chainFn = sql(`select pg_get_functiondef('aud_event_chain_key(uuid, uuid, jsonb)'::regprocedure)`);   // the function the database runs (reviewer R2-N1)
  const inMigration = /f\."key" IN \(([^)]*)\)/i.exec(chainFn)?.[1].match(/'([^']+)'/g)?.map((k) => k.slice(1, -1)).sort();
  ok("BR-6 (reviewer N2, R2-N1): the Sample firms the page names are exactly those the database's chain-key function puts on the demo's chain", JSON.stringify(inMigration) === JSON.stringify([...SAMPLE_CHAIN_FIRMS].sort()), { inMigration, SAMPLE_CHAIN_FIRMS });
  ok("BR-6 (Sample): a Sample firm gets the Sample-chain answer, nothing read", vs.status === 200 && vs.body.result === "sample" && vs.body.linesRead === 0, vs);
  const writes = Number(sql(`select count(*) from audit_event where chain_key = '${F}'`));
  ok("BR-6: Verify writes nothing (the chain keeps its length)", writes === lines, { writes, lines });
  const vNone = await call(base, "/api/platform/trust/verify-chain", undefined, "POST");
  ok("BR-6 fail: no session → 401 (never public)", vNone.status === 401, vNone.status);
} catch (e) {
  ok("the check ran to the end", false, String((e as Error).stack ?? e));
} finally {
  await app?.close().catch(() => undefined);
  await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\nIR-8 trust: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
