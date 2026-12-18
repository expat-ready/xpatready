// STAGING-NO-SEED-DEMO (P-1100 (3), P-1096 (4); founder 18 Dec "Yes, three fixes"): staging's seeded firms stay for
// automated checks only and never show in a demo. The staging reset (tools/staging-reset.ts, step a) loads them as before
// and marks each one check-only (the firm setting platform.check_only, api/src/platform/check-only.ts; no migration);
// every firm list a staging viewer meets leaves a check-only firm out; signing in never reads the mark. One pass and one
// fail per line:
//   R1  the reset's firms step marks the three seeded firms (sample-firm, sample-solo, sample-demo), one audited write
//       each (actor system:staging-reset), and not the qa test firm;
//   R2  the reset's settings step (resetSampleFirmSettings) keeps the mark (it is not a seed value);
//   R3  a second firms step marks nothing again (no second audit line);
//   P1  firm pickers: our console's Firms page list, GET /api/system/firms (also the two privacy firm pickers' search,
//       ?q=), has no check-only firm and still has the qa test firm; one firm by its id still opens;
//   P2  the support queue (GET /api/system/support/tickets, its firm filter built from these rows, and its ticket count) has no check-only
//       firm's ticket and still has the qa test firm's; one such ticket by its id still opens;
//   P3  (guards: these paths hold no seeded firm on main) the front door, its footer and the Try page: no link names a
//       seeded firm and no Try page lists firms on main;
//       the one seeded-firm demo link (DEMO_MENU's /book/sample-firm) is drawn only on a Local copy;
//   P4  (a guard) a signed-in firm member (the qa test firm's Owner) meets no firm list: the console's firm list refuses a firm
//       session (403), and the firm's own session reads only its own firm;
//   S1  the automated sign-in to a check-only firm still works: sample-firm's Owner (user-R) and sample-solo's
//       representative (user-S) each get a session, and it reads its own firm (GET /api/platform/me 200);
//   L1  a Local copy is unchanged: the start-up seed and the Local demo reset's settings step mark nothing, and the
//       console lists the seeded firms as before.
// Mutation (named in the PR): drop `AND NOT ${checkOnlyFirmSql("f")}` from system-console/firms.ts → P1 fails; drop the
// clause from support.ts's list or its count → P2 fails; drop the CHECK_ONLY skip in identity/demo-reset.ts → R2 fails; drop markCheckOnly
// from the reset's firms step → R1 fails.
// One process, a scratch database (dropped at the end), a small Nest app. No model call, no AWS, US$0.
//   tsx --tsconfig api/tsconfig.json tests/check_staging_no_seed_demo.ts   (from studio/)
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), WEB = join(STUDIO, "web", "src");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_noseed_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a JSON answer read field by field below
type Res = { status: number; body: any };
const call = async (base: string, path: string, token?: string, body?: unknown): Promise<Res> => {
  const r = await fetch(`${base}${path}`, { method: body === undefined ? "GET" : "POST", headers: { "user-agent": "noseed-check/1", "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as Res.body
  const text = await r.text(); let b: any = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort())
  execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms, seedSampleSettings, seedDemoFirm, DEMO_FIRM_KEY } = await import("../api/src/platform/seed-sample-firms.ts");
const { resetSampleFirmSettings } = await import("../api/src/platform/identity/demo-reset.ts");
const { CHECK_ONLY } = await import("../api/src/platform/settings.ts");
const { CHECK_ONLY_ACTOR, checkOnlyFirmKeys } = await import("../api/src/platform/check-only.ts");
const { realSteps } = await import("../tools/staging-reset.ts");
const { inRequest } = await import("../api/src/platform/firm-scope.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const { SystemFirms } = await import("../api/src/platform/system-console/firms.ts");
const { SystemFirmsController } = await import("../api/src/platform/system-console/routes.ts");
const { SystemSupport } = await import("../api/src/platform/system-console/support.ts");
const { SupportService } = await import("../api/src/platform/support/support.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { PgCaseCount } = await import("../api/src/case-count.ts");

const SEEDED = [...checkOnlyFirmKeys()].sort();
// The qa test firm a staging walk signs in as (not Maple, not seeded): made by the seed's own code, every value Sample.
const QA_FIRM = { key: "qa-walk-firm", name: "QA walk firm (Sample)", solo: true, office: { country: "Canada" },
  users: [{ id: "qa-walk-owner", name: "QA walk owner (Sample)", email: "owner@qa-walk-firm.example.com", duties: ["firm_admin", "represent"], licence: null }] };
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
const unused = new Proxy({}, { get: () => { throw new Error("not used by the queue"); } }) as never;
const apps: { close(): Promise<void> }[] = [];
const marks = () => sql(`select string_agg(f.key, ',' order by f.key) from platform_firm_setting s join platform_firm f on f.id = s.firm_id where s.key = '${CHECK_ONLY.key}' and s.value = 'true'::jsonb`);
const markLines = () => Number(sql(`select count(*) from audit_event where action = 'platform.setting.change' and actor = '${CHECK_ONLY_ACTOR}'`));
const idOf = (key: string) => sql(`select id from platform_firm where key = '${key}'`);
try {
  // ------------------------------------------------------------------ a Local copy's start: the seed as start-up runs it
  await seedSampleFirms(owner); await seedSampleSettings(owner); await seedDemoFirm(owner);
  await seedSampleFirms(owner, [QA_FIRM] as never);
  ok("set-up: the three seeded firms and the qa test firm are there", sql(`select string_agg(key, ',' order by key) from platform_firm`) === [...SEEDED, QA_FIRM.key].sort().join(","), sql(`select string_agg(key, ',' order by key) from platform_firm`));
  ok("set-up: the check-only firms are the seed's Sample firms and QA-871's Demo firm", SEEDED.join(",") === ["sample-demo", "sample-firm", "sample-solo"].join(",") && SEEDED.includes(DEMO_FIRM_KEY), SEEDED);

  const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
  const deadLetters = async () => [];
  const firms = new SystemFirms({ db: owner, cases: (k, tx) => new PgCaseCount(tx, k), now: () => clock.now(), deadLetters });
  const support = new SystemSupport({ db: owner, support: new SupportService({ db: owner, files: unused, audit: auditEvent, mail: unused }) });
  const firmCaller = { staffId: "noseed", keys: ["system/firm:read"] }, supportCaller = { staffId: "noseed", keys: ["system/support:list", "system/support:manage"] };
  const listKeys = async (q?: string) => {
    const page = await inRequest({ method: "GET", path: "/api/system/firms" }, () => firms.list(firmCaller, q ? { q } : {}));
    return page.firms.map((f: { id: string }) => sql(`select key from platform_firm where id = '${f.id}'`)).sort();
  };
  let queueTotal = 0;
  const queueKeys = async () => {
    const page = await inRequest({ method: "GET", path: "/api/system/support/tickets" }, () => support.list(supportCaller, {}));
    queueTotal = page.total === page.tickets.length ? page.total : -1;   // -1: "N tickets" would count tickets the queue does not list
    return [...new Set(page.tickets.map((t) => t.firm.key))].sort();
  };
  // Tickets as PF-18b raises one (the ticket and its first message): one for a seeded firm, one for the qa test firm.
  const raise = async (key: string, actorId: string) => {
    const firmId = idOf(key), staffId = sql(`select id from platform_staff where firm_id = '${firmId}' and actor_id = '${actorId}'`);
    const t = await owner.platformSupportTicket.create({ data: { firmId, raisedBy: staffId, page: "/platform/me" } });
    await owner.platformSupportMessage.create({ data: { firmId, ticketId: t.id, authorKind: "FIRM_STAFF", authorId: staffId, body: `Sample question from ${key}` } });
    return t.id;
  };
  const seededTicket = await raise("sample-firm", "user-R"), qaTicket = await raise(QA_FIRM.key, "qa-walk-owner");

  // ------------------------------------------------------------------------------------ L1: a Local copy is unchanged
  await resetSampleFirmSettings(owner);   // the Local demo reset's settings step
  const localList = await listKeys(), localQueue = await queueKeys();
  ok("L1 pass: on a Local copy (start-up seed and the demo reset's settings step) nothing is marked check-only", marks() === "" && markLines() === 0, { marks: marks(), lines: markLines() });
  ok("L1 fail-guard: the Local copy's console lists every seeded firm and the qa test firm, and its support queue both firms' tickets, as before",
    localList.join(",") === [...SEEDED, QA_FIRM.key].sort().join(",") && localQueue.join(",") === ["qa-walk-firm", "sample-firm"].join(",") && queueTotal === 2, { localList, localQueue, queueTotal });

  // ------------------------------------------------------------------------- R1-R3: the staging reset's own steps
  const steps = realSteps(owner, urlOf(DB), "no content staff sessions in this check");
  const said = await steps.firms();
  ok("R1 pass: the reset's firms step marks the three seeded firms check-only and says so", marks() === SEEDED.join(",") && SEEDED.every((k) => said.includes(k)), { marks: marks(), said });
  ok("R1 fail-guard: one audited write per firm (actor system:staging-reset), and the qa test firm is not marked", markLines() === 3 && !marks().split(",").includes(QA_FIRM.key), { lines: markLines() });
  await steps.settings();
  ok("R2 pass: the reset's settings step keeps every mark (the mark is not a seed value)", marks() === SEEDED.join(","), marks());
  const again = await steps.firms();
  ok("R3 pass/fail: a second firms step marks nothing again: no second audit line, and it says every seeded firm is already check-only",
    markLines() === 3 && /already check-only/.test(again), { lines: markLines(), again });

  // ------------------------------------------------------------------------------- P1: firm pickers (console list)
  const stagingList = await listKeys(), searched = await listKeys("Sample");
  ok("P1 pass: our console's Firms page list (GET /api/system/firms) still has the qa test firm", stagingList.includes(QA_FIRM.key), stagingList);
  ok("P1 fail: it has no check-only firm, and the privacy firm pickers' search (?q=Sample) finds none either", !stagingList.some((k) => SEEDED.includes(k)) && !searched.some((k) => SEEDED.includes(k)) && searched.includes(QA_FIRM.key), { stagingList, searched });
  const one = await inRequest({ method: "GET", path: `/api/system/firms/${idOf("sample-firm")}` }, () => firms.one(firmCaller, idOf("sample-firm")));
  ok("P1 pass: one check-only firm asked for by its id still opens (an automated check's own read)", one.id === idOf("sample-firm"), one.id);

  // ------------------------------------------------------------------------------------------- P2: support queue
  const stagingQueue = await queueKeys();
  ok("P2 pass/fail: the support queue (and its firm filter, built from these rows) has the qa test firm's ticket and no check-only firm's", stagingQueue.join(",") === QA_FIRM.key, stagingQueue);
  ok("P2 pass/fail: the queue's count (\"Page x of y · N tickets\") counts only the tickets it lists: 1", queueTotal === 1, queueTotal);
  const oneTicket = await inRequest({ method: "GET", path: `/api/system/support/tickets/${seededTicket}` }, () => support.one(supportCaller, seededTicket));
  ok("P2 pass: a check-only firm's ticket asked for by its id still opens", oneTicket.id === seededTicket && qaTicket !== seededTicket, oneTicket.id);

  // ------------------------------------------------------------------------- P3: front door, footer, Try page, demo link
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []);
  const frontDoor = [...walk(join(WEB, "modules", "front-door")), join(WEB, "components", "public-footer.tsx")];
  const named = frontDoor.filter((f) => /sample-(firm|solo|demo)\b/.test(readFileSync(f, "utf8")));
  ok("P3 pass/fail: the front door and its footer link to no seeded firm (no sample-firm, sample-solo or sample-demo in any of their files)", frontDoor.length > 3 && named.length === 0, named);
  const routes = walk(WEB).filter((f) => /routes\.tsx$|App\.tsx$/.test(f)).map((f) => readFileSync(f, "utf8")).join("\n");
  ok("P3 (Try page): main has no Try page route that lists firms (TRY-PAGE-WHOS-WHO builds it; it reads checkOnlyFirmKeys)", !/path:\s*["']\/try\b|path=["']\/try\b/.test(routes));
  const frame = readFileSync(join(WEB, "modules", "platform", "frame.tsx"), "utf8"), menu = readFileSync(join(WEB, "modules", "platform", "home", "release-one-menu.ts"), "utf8");
  ok("P3 pass/fail: the one seeded-firm demo link (DEMO_MENU's /book/sample-firm) is drawn only on a Local copy (useDemoOn, not while recording)",
    /\/book\/sample-firm/.test(menu) && /const local = useDemoOn\(\)[^;]*;[^]*?const demoOn = local && !recording/.test(frame) && /demoOn\s*&&[^\n]*DEMO_MENU|DEMO_MENU[^]*?demoOn/.test(frame));

  // ------------------------------------------------------------------- P4 and S1: sign-in through the product's door
  const firmLocal = new LocalIdentity("noseed-firm-standin-key-0123456789abcdef", () => clock.now());
  const systemLocal = new SystemLocalIdentity("noseed-system-standin-key-0123456789ab", () => clock.now());
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, SystemFirmsController] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor },
      { provide: SystemFirms, useFactory: (db: InstanceType<typeof Db>) => new SystemFirms({ db, cases: (k, tx) => new PgCaseCount(tx, k), now: () => clock.now(), deadLetters }), inject: [Db] }] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const signIn = (firmKey: string, actorId: string) => call(base, "/api/platform/session/local", undefined, { firmKey, actorId, secondStep: true });
  const seededIn = await signIn("sample-firm", "user-R"), soloIn = await signIn("sample-solo", "user-S");
  const seededMe = await call(base, "/api/platform/me", seededIn.body?.token);
  ok("S1 pass: the automated sign-in to a check-only firm still works: sample-firm's Owner and sample-solo's representative each get a session, and it reads its own firm (GET /api/platform/me 200)",
    seededIn.status < 300 && typeof seededIn.body?.token === "string" && soloIn.status < 300 && typeof soloIn.body?.token === "string" && seededMe.status === 200, { seededIn: seededIn.status, soloIn: soloIn.status, me: seededMe.status });
  const qaIn = await signIn(QA_FIRM.key, "qa-walk-owner");
  const qaFirms = await call(base, "/api/system/firms", qaIn.body?.token), qaMe = await call(base, "/api/platform/me", qaIn.body?.token);
  ok("P4 pass/fail: a signed-in member of the qa test firm meets no firm list: the console's firm list refuses a firm session (403), and their own session reads only their own firm",
    qaIn.status < 300 && qaFirms.status === 403 && qaMe.status === 200 && !SEEDED.some((k) => JSON.stringify(qaMe.body).includes(k)), { qaIn: qaIn.status, qaFirms: qaFirms.status, me: qaMe.status });
  const sysToken = async () => {
    const s = await owner.platSystemStaff.create({ data: { email: "owner.noseed@expatready.example", displayName: "Sample Owner noseed", grants: { create: [{ roleCode: "platform-owner" }] } } });
    return (await call(base, "/api/system/session/local", undefined, { email: s.email, secondStep: true })).body.token as string;
  };
  const viaHttp = await call(base, "/api/system/firms", await sysToken());
  const httpKeys = (viaHttp.body?.firms ?? []).map((f: { id: string }) => sql(`select key from platform_firm where id = '${f.id}'`));
  ok("P1 (through the route) pass/fail: our Platform Owner's GET /api/system/firms lists the qa test firm and no check-only firm",
    viaHttp.status === 200 && httpKeys.includes(QA_FIRM.key) && !httpKeys.some((k: string) => SEEDED.includes(k)), { status: viaHttp.status, httpKeys });
} catch (e) {
  fail++; console.log(`FAIL  the check stopped: ${(e as Error).stack?.slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\nSTAGING-NO-SEED-DEMO: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
