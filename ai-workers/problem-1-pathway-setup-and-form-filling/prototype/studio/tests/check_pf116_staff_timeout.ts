// PF-116 part 1 (R1.116; BACKLOG row PF-116; SA-12-27 to SA-12-29, SA-12-19, SA-7-10): our own staff's auto-logout. Each
// "Done when" line of part 1 with a pass and a fail, on a fake clock: idle (59:59 passes, 60:01 is 401 SESSION_IDLE in
// words); absolute (active every 5 minutes, 11:59:59 passes, 12:00:01 is 401 SESSION_MAX_AGE); a background read does not
// reset the idle clock and a person's request does; the Platform Owner changes the policy (step-up 5:00 passes, 5:01 is
// refused; Admin and Support 403, audited; no reason 422; out of range and idle ≥ absolute 422 naming the range);
// DISABLED with PLATFORM_ENVIRONMENT=test signs nobody out, and with production it is refused and a stored one still
// signs out at 60:01; a firm token and a client token at 61 minutes idle still work; the migration applies and rolls back.
// One process: scratch databases, two small Nest apps (one per deployment) of PF-4's and PF-4s's own classes, PF-115's
// registry and this feature. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf116_staff_timeout.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261205184500_shared__pf116_staff_session";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf116_${process.pid}`, EMPTY = `xr_studio_pf116_empty_${process.pid}`;
const WORK = join(STUDIO, "var", `pf116-${process.pid}`);
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string, single = false) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => sqlOn(DB, q);

type Session = { id: string; startedAt: string; lastActiveAt: string; mode: string; idleEndsAt: string | null; maxEndsAt: string | null; idleEndsInMs: number | null; maxEndsInMs: number | null };
type Body = { offAllowed?: boolean; code?: string; detail?: string; token?: string; expiresIn?: number; version?: number; fields?: Record<string, string | undefined>; session?: Session; staffId?: string };
type Res = { status: number; body: Body };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 800)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown; background?: boolean } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf116-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.background) headers["x-xr-background"] = "1";
  // A policy change sends the version the caller saw (STANDARDS §1), unless a case names its own.
  if (/^\/api\/system\/platform-settings\/[^/]+(\/revert)?$/.test(path) && o.body && typeof o.body === "object" && !("expectedVersion" in o.body))
    o = { ...o, body: { ...(o.body as object), expectedVersion: Number(sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`)) } };
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: Body = { detail: text }; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body };
};

for (const d of [DB, EMPTY]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]); execFileSync(join(BIN, "createdb"), [...PG, d]); }
const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
for (const d of all) psqlFile(DB, join(MIG, d, "migration.sql"));
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { wallUnscopedQueries } = await import("../api/src/platform/firm-scope.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const registry = (await import("../api/src/features/platform-settings-registry.ts")).default;
const timeout = (await import("../api/src/features/platform-staff-timeout.ts")).default;
const { STAFF_DEPLOYMENT } = await import("../api/src/platform/system-identity/session-policy.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
const MIN = 60_000;
try {
  // ------------------------------------------------------------------------------- two test apps, one clock, one database
  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-04T06:00:00Z"); override now() { return this.t; } })();
  const FIRM_KEY = "pf116-firm-standin-key-0123456789abcdef", SYSTEM_KEY = "pf116-system-standin-key-0123456789ab";
  const firmLocal = new LocalIdentity(FIRM_KEY, () => clock.now());
  const systemLocal = new SystemLocalIdentity(SYSTEM_KEY, () => clock.now());
  const appFor = async (environment: "test" | "production") => {
    const own = (timeout.providers as unknown[]).filter((p) => (p as { provide?: unknown }).provide !== STAFF_DEPLOYMENT);
    @Module({ controllers: [PlatformIdentityController, SystemIdentityController, ...registry.controllers, ...timeout.controllers] as never[],
      providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
        { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
        { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...registry.providers, { provide: STAFF_DEPLOYMENT, useValue: { environment } }, ...own] as never[] }) class TestApp {}
    const app = await NestFactory.create(TestApp, { logger: false });
    app.use(requestMiddleware());
    await app.listen(0, "127.0.0.1"); apps.push(app);
    return `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  };
  const base = await appFor("test"), prod = await appFor("production");
  await seedSampleFirms(owner);
  let n = 0;
  const staff = async (roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `s${++n}.pf116@expatready.example`, displayName: `Sample Staff ${n}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  /** Signs in (the door's one-hour token), then "Stay signed in" at once (the session's token, as the console does). */
  const signIn = async (id: string, at = base) => {
    const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email;
    const r = await call(at, "POST", "/api/system/session/local", { body: { email, secondStep: true } });
    if (r.status !== 200) throw new Error(JSON.stringify(r.body));
    const s = await call(at, "POST", "/api/system/session/stay", { token: r.body.token });
    if (s.status !== 200 || !s.body.token) throw new Error(JSON.stringify(s.body));
    return { first: r.body.token as string, token: s.body.token, stay: s };
  };
  const refusedLines = (id: string, code: string) => Number(sql(`select count(*) from plat_system_audit where staff_id = '${id}' and outcome = 'REFUSED' and code = '${code}'`));
  const L = "/api/system/platform-settings/staff.auto_logout";
  const me = (token: string, o: { at?: string; background?: boolean } = {}) => call(o.at ?? base, "GET", "/api/system/me", { token, background: o.background });

  // ------------------------------------------------------------------------- the session row and the token's sid
  const s0 = await staff(["platform-support"]);
  const first = await signIn(s0);
  const row = sql(`select started_at = last_active_at and ended_at is null from plat_system_session where staff_id = '${s0}'`);
  ok("PF-116 pass: a sign-in starts one session row (started = last active, not ended); \"Stay signed in\" gives a token for the same session that runs to 5 minutes past the longest absolute end the policy allows (24 h 5 min)",
    row === "t" && first.stay.body.session?.id === sql(`select id from plat_system_session where staff_id = '${s0}'`) && first.stay.body.expiresIn === 1445 * 60 && first.stay.body.session?.mode === "ENFORCED", { row, stay: first.stay.body });
  const forged = systemLocal.issue(s0, { authTimeMs: clock.now(), secondStep: true, sessionId: "00000000-0000-4000-8000-000000000000" });
  const unknown = await me(forged);
  ok("PF-116 fail: a token naming no session row is 401 SESSION_UNKNOWN (\"Sign in again\")", unknown.status === 401 && unknown.body.code === "SESSION_UNKNOWN" && /Sign in again/.test(unknown.body.detail ?? ""), unknown);
  const noSid = await me(systemLocal.issue(s0, { authTimeMs: clock.now() - 1000, secondStep: true }));
  const sidless = systemLocal.issue(s0, { authTimeMs: clock.now() - 2000, secondStep: true });
  const burst = await Promise.all(Array.from({ length: 12 }, () => me(sidless)));
  ok("PF-116 pass (Cognito's shape): a token without a session id is found by its sign-in time, recorded once; 12 parallel first requests on one such token all pass and make one row (review I1)",
    noSid.status === 200 && burst.every((r) => r.status === 200) && sql(`select count(*) from plat_system_session where staff_id = '${s0}' and external_key is not null`) === "2", { noSid, burst: burst.map((r) => r.status) });

  // --------------------------------------------------------------------- the exact boundaries pass (review nit 3)
  const sx = await staff(["platform-support"]), x = await signIn(sx), xStart = clock.t;
  clock.t = xStart + 60 * MIN;
  const exact60 = await me(x.token, { background: true });
  ok("PF-116 pass: exactly 60:00 after the last request still passes (one millisecond more is refused, below)", exact60.status === 200, exact60);
  const sz = await staff(["platform-support"]), z = await signIn(sz), zStart = clock.t;
  for (let k = 1; k <= 12; k++) { clock.t = zStart + k * 60 * MIN; await me(z.token); }
  const exact12 = await me(z.token);
  clock.t = zStart + 720 * MIN + 1;
  const over12 = await me(z.token);
  ok("PF-116 pass/fail: exactly 12:00:00 after the sign-in still passes; 12:00:00.001 is 401 SESSION_MAX_AGE", exact12.status === 200 && over12.status === 401 && over12.body.code === "SESSION_MAX_AGE", { exact12, over12 });

  // ------------------------------------------------------------------------------------------- idle (60 minutes)
  const s1 = await staff(["platform-support"]), i = await signIn(s1);
  clock.t += 59 * MIN + 59_000;
  const at5959 = await me(i.token);
  clock.t += 60 * MIN + 1000;
  const at6001 = await me(i.token);
  ok("PF-116 pass (SA-12-27): a request 59:59 after the last one passes", at5959.status === 200, at5959);
  ok("PF-116 fail (SA-12-27): one 60:01 after the last is 401 SESSION_IDLE, in words that say which and \"Sign in again\", audited REFUSED",
    at6001.status === 401 && at6001.body.code === "SESSION_IDLE" && /1 hour without activity\. Sign in again\./.test(at6001.body.detail ?? "") && refusedLines(s1, "SESSION_IDLE") === 1
    && sql(`select ended_code from plat_system_session where staff_id = '${s1}'`) === "SESSION_IDLE", { at6001, lines: refusedLines(s1, "SESSION_IDLE") });
  const after = await call(base, "POST", "/api/system/session/stay", { token: i.token });
  ok("PF-116 fail: once ended, the session stays ended (\"Stay signed in\" is refused too, SESSION_IDLE)", after.status === 401 && after.body.code === "SESSION_IDLE", after);

  // --------------------------------------------------------------------------------------- absolute (12 hours)
  const s2 = await staff(["platform-support"]), a = await signIn(s2);
  const start = clock.t; let every5 = 0;
  for (let k = 1; k <= 143; k++) { clock.t = start + k * 5 * MIN; if ((await me(a.token)).status === 200) every5++; }
  clock.t = start + 720 * MIN - 1000;
  const at115959 = await me(a.token);
  clock.t = start + 720 * MIN + 1000;
  const at120001 = await me(a.token);
  ok("PF-116 pass (SA-12-27): a session active every 5 minutes passes each time, and at 11:59:59", every5 === 143 && at115959.status === 200, { every5, at115959 });
  ok("PF-116 fail (SA-12-27): at 12:00:01 it is 401 SESSION_MAX_AGE, in words (\"12 hours\", \"Sign in again\"), audited REFUSED",
    at120001.status === 401 && at120001.body.code === "SESSION_MAX_AGE" && /more than 12 hours ago\. Sign in again\./.test(at120001.body.detail ?? "") && refusedLines(s2, "SESSION_MAX_AGE") === 1, at120001);

  // ------------------------------------------------------------------------------- background reads (the marker)
  const s3 = await staff(["platform-support"]), b = await signIn(s3), bStart = clock.t;
  clock.t += 30 * MIN;
  const bg30 = await me(b.token, { background: true }), read = await call(base, "GET", "/api/system/session", { token: b.token });
  const lastAfterBg = sql(`select (extract(epoch from last_active_at) * 1000)::bigint from plat_system_session where staff_id = '${s3}'`);
  clock.t = bStart + 60 * MIN + 1000;
  const bg6001 = await me(b.token, { background: true });
  ok("PF-116 pass: a background read (x-xr-background: 1) and GET /api/system/session pass without moving the last activity",
    bg30.status === 200 && read.status === 200 && Number(lastAfterBg) === bStart && read.body.session?.lastActiveAt === new Date(bStart).toISOString() && read.body.session?.idleEndsAt === new Date(bStart + 60 * MIN).toISOString() && read.body.session?.idleEndsInMs === 30 * MIN && read.body.session?.maxEndsInMs === 690 * MIN && read.body.offAllowed === true, { bg30, read, lastAfterBg, bStart });
  ok("PF-116 fail: background reads alone reach the idle sign-out (60:01 after the person's last request: 401 SESSION_IDLE)", bg6001.status === 401 && bg6001.body.code === "SESSION_IDLE", bg6001);
  const s4 = await staff(["platform-support"]), p = await signIn(s4), pStart = clock.t;
  clock.t += 30 * MIN;
  const person30 = await me(p.token);
  clock.t = pStart + 60 * MIN + 1000;
  const p6001 = await me(p.token, { background: true });
  ok("PF-116 pass: a person's request resets the idle clock (at 30:00; then 60:01 after the sign-in, 30:01 after it, passes)", person30.status === 200 && p6001.status === 200, { person30, p6001 });

  // ------------------------------------------------------------------- the policy: who changes it, step-up, values
  const OWNER = await staff(["platform-owner"]), ADMIN = await staff(["platform-admin"]), SUPPORT = await staff(["platform-support"]);
  const o1 = await signIn(OWNER);
  clock.t += 5 * MIN + 1000;
  const stale = await call(base, "PUT", L, { token: o1.token, body: { value: { idleMinutes: 30, absoluteMinutes: 600, mode: "ENFORCED" }, reason: "Sample: shorter" } });
  ok("PF-116 fail (SA-7-10): the Owner with a sign-in 5:01 old is refused (401 STEP_UP_REQUIRED), no version written", stale.status === 401 && stale.body.code === "STEP_UP_REQUIRED" && sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === "1", stale);
  const o2 = await signIn(OWNER);
  clock.t += 5 * MIN;
  const changed = await call(base, "PUT", L, { token: o2.token, body: { value: { idleMinutes: 30, absoluteMinutes: 600, mode: "ENFORCED" }, reason: "Sample: shorter" } });
  const line = sql(`select target::text || '|' || coalesce(reason, '') from plat_system_audit where staff_id = '${OWNER}' and outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key'`);
  ok("PF-116 pass (SA-12-29): at 5:00 the Owner's change is version 2 of staff.auto_logout, with one ALLOWED audit line holding the old and new values and the reason",
    changed.status === 200 && changed.body.version === 2 && sql(`select value::text from plat_setting_version where key = 'staff.auto_logout' and version = 2`) === `{"mode": "ENFORCED", "idleMinutes": 30, "absoluteMinutes": 600}`
    && line.split("\n").length === 1 && /"idleMinutes": ?60/.test(line) && /"idleMinutes": ?30/.test(line) && line.endsWith("|Sample: shorter"), { changed, line });
  const idle30 = await call(base, "GET", "/api/system/session", { token: o2.token });
  ok("PF-116 pass: the new policy applies at once (the session's idle end is now 30 minutes after the last activity)", idle30.body.session?.idleEndsAt === new Date(Date.parse(idle30.body.session?.lastActiveAt ?? "") + 30 * MIN).toISOString(), idle30);
  for (const [who, id] of [["Admin", ADMIN], ["Support", SUPPORT]] as const) {
    const t = (await signIn(id)).token, r = await call(base, "PUT", L, { token: t, body: { value: { idleMinutes: 45, absoluteMinutes: 600, mode: "ENFORCED" }, reason: "Sample" } });
    ok(`PF-116 fail (SA-12-27): ${who} is refused (403 in words: "manage the platform settings", never the key), the refusal audited`, r.status === 403 && r.body.code === "MISSING_PERMISSION" && /manage the platform settings/.test(r.body.detail ?? "") && !/platform-config:/.test(r.body.detail ?? "") && refusedLines(id, "MISSING_PERMISSION") === 1, r);
  }
  const put = async (value: unknown, reason: string | null = "Sample", at = base) => { const t = (await signIn(OWNER, at)).token; return call(at, "PUT", L, { token: t, body: reason === null ? { value } : { value, reason } }); };
  const noReason = await put({ idleMinutes: 45, absoluteMinutes: 600, mode: "ENFORCED" }, null);
  ok("PF-116 fail: a change with no reason is a 422 naming it", noReason.status === 422 && typeof noReason.body.fields?.reason === "string", noReason);
  const low = await put({ idleMinutes: 4, absoluteMinutes: 600, mode: "ENFORCED" }), high = await put({ idleMinutes: 60, absoluteMinutes: 1441, mode: "ENFORCED" }), cross = await put({ idleMinutes: 120, absoluteMinutes: 120, mode: "ENFORCED" });
  ok("PF-116 fail: out-of-range values are refused naming the range (idle 4 → \"At least 5 minutes\"; absolute 1,441 → \"At most 1,440\")",
    low.status === 422 && /At least 5 minutes/.test(low.body.fields?.["value.idleMinutes"] ?? "") && high.status === 422 && /At most 1,440/.test(high.body.fields?.["value.absoluteMinutes"] ?? ""), { low, high });
  ok("PF-116 fail: idle ≥ absolute is refused, naming it", cross.status === 422 && /fewer than the absolute/.test(cross.body.fields?.["value.idleMinutes"] ?? ""), cross);
  ok("PF-116: none of the refused changes wrote a version", sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === "2");

  // ------------------------------------------------------------------- DISABLED: test vs production (SA-12-29)
  const prodOff = await put({ idleMinutes: 60, absoluteMinutes: 720, mode: "DISABLED" }, "Sample", prod);
  ok("PF-116 fail (SA-12-29): with PLATFORM_ENVIRONMENT=production a change to DISABLED is a 422 naming value.mode, no version written",
    prodOff.status === 422 && /cannot be turned off in production/.test(prodOff.body.fields?.["value.mode"] ?? "") && sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === "2", prodOff);
  const testOff = await put({ idleMinutes: 60, absoluteMinutes: 720, mode: "DISABLED" });
  const s5 = await staff(["platform-support"]), d = await signIn(s5);
  clock.t += 61 * MIN;
  const off61 = await me(d.token);
  ok("PF-116 pass (SA-12-29): with PLATFORM_ENVIRONMENT=test DISABLED is accepted (version 3) and nobody is signed out after 61 minutes", testOff.status === 200 && testOff.body.version === 3 && off61.status === 200, { testOff, off61 });
  const s6 = await staff(["platform-support"]), pr = await signIn(s6, prod);
  clock.t += 59 * MIN + 59_000;
  const prod5959 = await me(pr.token, { at: prod });
  clock.t += 60 * MIN + 1000;
  const prod6001 = await me(pr.token, { at: prod }), prodRead = await call(prod, "GET", "/api/system/session", { token: (await signIn(s6, prod)).token });
  ok("PF-116 pass/fail (SA-12-29): with production a stored DISABLED is ignored: 59:59 passes, 60:01 is 401 SESSION_IDLE", prod5959.status === 200 && prod6001.status === 401 && prod6001.body.code === "SESSION_IDLE" && prodRead.body.offAllowed === false && prodRead.body.session?.mode === "ENFORCED", { prod5959, prod6001, prodRead });
  const ownerProd = (await signIn(OWNER, prod)).token;
  await put({ idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" });   // version 4
  const revertOff = await call(prod, "POST", `${L}/revert`, { token: ownerProd, body: { version: testOff.body.version, reason: "Sample: back to off" } });
  ok("PF-116 fail: in production a revert to the DISABLED version is refused (409 VERSION_NOT_ALLOWED, in words), no version written",
    revertOff.status === 409 && revertOff.body.code === "VERSION_NOT_ALLOWED" && /production/.test(revertOff.body.detail ?? "") && sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === "4", revertOff);

  // ------------------------------------------------------------ firm staff and clients: not theirs (SA-12-28)
  const firmIn = async () => { const r = await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const fStart = clock.t, f1 = await firmIn(), firm0 = await call(base, "GET", "/api/platform/me", { token: f1 });
  const sys = await signIn(await staff(["platform-support"]));
  clock.t = fStart + 2 * MIN;
  const f2 = await firmIn();   // the firm token refreshed at 2 minutes (no request: the person is idle from 0:00)
  const clientLocal = new ClientLocalIdentity(FIRM_KEY, () => clock.now()), clientT = clientLocal.issue("11111111-1111-4111-8111-111111111111", { authTimeMs: clock.now(), secondStep: true });
  clock.t = fStart + 61 * MIN;
  const firm61 = await call(base, "GET", "/api/platform/me", { token: f2 }), sys61 = await me(sys.token);
  const client61 = await clientLocal.verify(clientT).then(() => true, () => false);
  ok("PF-116 pass (SA-12-28): a firm staff token at 61 minutes idle still works (their own rule), while our staff's session at the same 61 minutes is 401 SESSION_IDLE",
    firm0.status === 200 && firm61.status === 200 && sys61.status === 401 && sys61.body.code === "SESSION_IDLE", { firm0: firm0.status, firm61, sys61 });
  const policyReaders = ["identity", "client-identity"].flatMap((dir) => readdirSync(join(STUDIO, "api/src/platform", dir), { recursive: true }).map(String).filter((f) => f.endsWith(".ts")).map((f) => join(dir, f)))
    .filter((f) => /session-policy|staff\.auto_logout|SYSTEM_SESSION_POLICY/.test(readFileSync(join(STUDIO, "api/src/platform", f), "utf8")));
  ok("PF-116 pass (SA-12-28): a client token at 61 minutes idle still verifies, and no file of the firm or client sign-in reads this policy", client61 && policyReaders.length === 0, { client61, policyReaders });

  // ----------------------------------------------------- Stay signed in is always the person's (breaker m1)
  const sm = await staff(["platform-support"]), m = await signIn(sm), mStart = clock.t;
  clock.t += 50 * MIN;
  const stayBg = await call(base, "POST", "/api/system/session/stay", { token: m.token, background: true });
  clock.t = mStart + 60 * MIN + 1000;
  const afterStay = await me(m.token, { background: true });
  ok("PF-116 pass: \"Stay signed in\" sent with the background header still resets the idle clock (a change is never a background read)", stayBg.status === 200 && afterStay.status === 200, { stayBg: stayBg.status, afterStay });

  // ------------------------------------------- a stored value that fails its schema never locks the console (breaker M2)
  const goodMax = Number(sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`));
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, at, reason) select gen_random_uuid(), key, ${goodMax + 1}, '{"idleMinutes": 3, "absoluteMinutes": 720, "mode": "ENFORCED"}'::jsonb, changed_by, changed_by_name, now(), 'Sample: a value written past the service' from plat_setting_version where key = 'staff.auto_logout' and version = ${goodMax}`);
  const sb = await staff(["platform-support"]), bad1 = await signIn(sb), badMe = await me(bad1.token), badRead = await call(base, "GET", "/api/system/session", { token: bad1.token });
  const fixed = await put({ idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" }, "Sample: repair");
  ok("PF-116 pass (breaker M2): with a stored staff.auto_logout that fails its schema the console still works on the go-live policy (60 min idle), and the Owner's repair saves",
    badMe.status === 200 && badRead.body.session?.idleEndsAt === new Date(Date.parse(badRead.body.session?.lastActiveAt ?? "") + 60 * MIN).toISOString() && fixed.status === 200, { badMe: badMe.status, badRead, fixed });

  // ------------------------------------------------------------------------------ the migration and its rollback
  const prior = all.filter((x) => x < NEW);
  // Review d2a74e4 I1: a later migration on main must not turn this red, so no "newest" check and the later ones are
  // applied before the schema diff (as check_pf21d_fo_eraser.ts after CS-W2).
  ok(`PF-116: the migration has its own stamp, after every one before it (newest before: ${prior.at(-1)})`, all.includes(NEW) && all.filter((x) => x.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const x of prior) psqlFile(EMPTY, join(MIG, x, "migration.sql"));
  sqlOn(EMPTY, `create table if not exists "_prisma_migrations" ("migration_name" text)`);
  const shape = () => sqlOn(EMPTY, `select count(*) from pg_class c where c.relname = 'plat_system_session' and c.relrowsecurity and c.relforcerowsecurity`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_constraint where conrelid = to_regclass('plat_system_session') and contype = 'c'`);
  const before = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const applied = shape();
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql"), true);
  const rolled = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const again = shape();
  ok("PF-116 pass/fail: the migration applies (the table forced, its two checks), its rollback removes it in one transaction, and it applies again",
    before === "0/0" && applied === "1/2" && rolled === "0/0" && again === "1/2", { before, applied, rolled, again });
  const bad = (q: string) => { try { return `ran: ${sql(q)}`; } catch (e) { return /plat_system_session_ended_whole/.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
  const noCode = bad(`update plat_system_session set ended_at = now() where staff_id = '${s0}'`), wrongCode = bad(`update plat_system_session set ended_at = now(), ended_code = 'NOPE' where staff_id = '${s0}'`);
  ok("PF-116 fail: the database refuses a session's end without its code, and an unknown code", noCode === true && wrongCode === true, { noCode, wrongCode });
  for (const x of all.filter((y) => y > NEW)) psqlFile(EMPTY, join(MIG, x, "migration.sql"));
  sqlOn(EMPTY, `drop table "_prisma_migrations"`);
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("PF-116 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 800));
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const x of apps) await x.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  rmSync(WORK, { recursive: true, force: true });
  for (const x of [DB, EMPTY]) { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", x]); } catch { /* left for the cleanup tool */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
