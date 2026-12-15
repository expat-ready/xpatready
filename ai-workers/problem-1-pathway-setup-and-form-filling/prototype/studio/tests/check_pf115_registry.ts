// PF-115 part 1 (R1.115; BACKLOG row PF-115; SA-12-17, SA-12-19, SA-12-27, SA-12-28, SA-7-10): ExpatReady's platform
// settings registry. Each "Done when" line of part 1 with a pass and a fail: the Owner, signed in under 5 minutes ago,
// changes the approved domains with a reason (version 2, get, one audit line with old and new values) and 5:01 is refused;
// Admin, Support and a firm Owner's token are refused (each staff refusal audited); a bad value is a 422 naming the field
// and writes no version; revert to version 1 writes version 3; the database refuses an update or delete of a version;
// staff.auto_logout's go-live value and its 422s; the keys' seed; the migration applies and rolls back.
// One process: scratch databases, a small Nest app of PF-4's and PF-4s's own classes and this feature. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf115_registry.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261203083300_shared__pf115_registry";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf115_${process.pid}`, EMPTY = `xr_studio_pf115_empty_${process.pid}`;
const WORK = join(STUDIO, "var", `pf115-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string, single = false) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const refusedBySql = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

// What the routes answer, as far as this check reads it (no explicit any: review n2).
type SettingRow = { key: string; version: number; valid: boolean; canChange: boolean; value: unknown; versions: { version: number }[] };
type Body = { code?: string; detail?: string; message?: string; token?: string; version?: number; revertOf?: number; on?: boolean;
  fields?: Record<string, string | undefined>; settings?: SettingRow[]; current?: { version: number; value: unknown } };
type Res = { status: number; body: Body };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 800)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}) => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf115-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  // The version the caller saw (expectedVersion, STANDARDS §1 optimistic concurrency): unless a case names its own (or sets it
  // to undefined to leave it out), a change or revert sends the newest version, as a person who just opened the page would.
  const k = /^\/api\/system\/platform-settings\/([^/]+)(?:\/revert)?$/.exec(path)?.[1];
  if (k && o.body && typeof o.body === "object" && !Array.isArray(o.body) && !("expectedVersion" in o.body)) {
    const seen = sql(`select coalesce(max(version), 1) from plat_setting_version where key = '${decodeURIComponent(k).replace(/[^a-z_.]/g, "")}'`);
    o = { ...o, body: { ...(o.body as object), expectedVersion: Number(seen) } };
  }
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
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const feature = (await import("../api/src/features/platform-settings-registry.ts")).default;
const { PlatformSettingService } = await import("../api/src/platform/platform-settings/service.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------- the test app
  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-03T06:00:00Z"); override now() { return this.t; } })();
  const firmLocal = new LocalIdentity("pf115-firm-standin-key-0123456789abcdef", () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf115-system-standin-key-0123456789ab", () => clock.now());
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...feature.providers] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const settings = app.get(PlatformSettingService);
  await seedSampleFirms(owner);
  const staff = async (name: string, roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.pf115@expatready.example`, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await staff("Owner", ["platform-owner"]), ADMIN = await staff("Admin", ["platform-admin"]), SUPPORT = await staff("Support", ["platform-support"]);
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const firmT = (await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } })).body.token as string;
  const D = "/api/system/platform-settings/staff.approved_email_domains", L = "/api/system/platform-settings/staff.auto_logout";
  const versions = (key: string) => sql(`select string_agg(version || '=' || value::text, ' | ' order by version) from plat_setting_version where key = '${key}'`);
  const lines = (outcome: string, route: string, staffId?: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and route = '${route}'${staffId ? ` and staff_id = '${staffId}'` : ""}`));
  const field422 = (r: Res, field: string) => r.status === 422 && typeof r.body?.fields?.[field] === "string";

  // ----------------------------------------------------------------- the seed: values and keys (after the migration)
  const v1Domains = versions("staff.approved_email_domains"), v1Logout = await settings.get("staff.auto_logout");
  ok("PF-115 pass (SA-12-28): the go-live versions: staff.approved_email_domains v1 [\"expatready.com\"]; staff.auto_logout v1 through get is 60, 720, ENFORCED",
    v1Domains === `1=["expatready.com"]` && JSON.stringify(v1Logout) === JSON.stringify({ idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" }) && versions("staff.auto_logout").startsWith("1="), { v1Domains, v1Logout });
  const holders = (k: string) => sql(`select string_agg(role_code, ',' order by role_code) from plat_system_role_permission where permission_key = '${k}'`);
  // IJ-4: three content roles (platform-content-author|reviewer|approver) join SA7-D8's six; they hold only the Studio's
  // system/content:* keys, so "every staff role" here is the six.
  const SIX = "platform-admin,platform-auditor,platform-billing-ops,platform-content-publisher,platform-owner,platform-support";
  ok("PF-115 pass/fail (SA-12-27): after the migration only the Platform Owner holds system/platform-config:manage; every one of the six staff roles holds :view",
    holders("system/platform-config:manage") === "platform-owner" && holders("system/platform-config:view") === SIX && sql(`select count(*) from plat_system_role where code = any(string_to_array('${SIX}', ','))`) === "6"
      && sql(`select count(*) from plat_system_role_permission where role_code in ('platform-content-author', 'platform-content-reviewer', 'platform-content-approver') and permission_key like 'system/platform-config:%'`) === "0",
    { manage: holders("system/platform-config:manage"), view: holders("system/platform-config:view") });
  const unknownGet = await settings.get("staff.nothing" as never).then(() => false, (e) => /no platform setting staff\.nothing/.test(String(e)));
  ok("PF-115 fail: get of an unknown key is an error, never a silent default", unknownGet);

  // ------------------------------------------------------------- the Owner's change, step-up (SA-7-10, under 5 minutes)
  const ownerT = await tokenOf(OWNER);
  clock.t += 299_000;   // 4:59 after the sign-in
  const changed = await call(base, "PUT", D, { token: ownerT, body: { value: ["expatready.com", "expatready.ca"], reason: "Sample: the Canadian domain joins" } });
  const got = await settings.get("staff.approved_email_domains");
  const line = sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key' and staff_id = '${OWNER}'`);
  const tl = line ? JSON.parse(line) : null;
  ok("PF-115 pass (SA-12-17, SA-12-27): the Owner signed in 4:59 ago changes the approved domains with a reason → version 2 holds the new value, get returns it, one ALLOWED audit line with the old and new values and the reason",
    changed.status === 200 && changed.body.version === 2 && JSON.stringify(got) === JSON.stringify(["expatready.com", "expatready.ca"])
    && versions("staff.approved_email_domains") === `1=["expatready.com"] | 2=["expatready.com", "expatready.ca"]`
    && lines("ALLOWED", "/api/system/platform-settings/:key", OWNER) === 1 && JSON.stringify(tl?.before?.value) === `["expatready.com"]` && JSON.stringify(tl?.after?.value) === `["expatready.com","expatready.ca"]` && tl?.version === 2
    && sql(`select reason from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key'`) === "Sample: the Canadian domain joins"
    && sql(`select changed_by || '|' || changed_by_name || '|' || reason from plat_setting_version where key = 'staff.approved_email_domains' and version = 2`) === `staff:${OWNER}|Sample Owner|Sample: the Canadian domain joins`,
    { changed, got, tl, versions: versions("staff.approved_email_domains") });
  const ownerStaleT = await tokenOf(OWNER);
  clock.t += 301_000;   // 5:01 after that sign-in
  const refusedBefore = lines("REFUSED", "/api/system/platform-settings/:key", OWNER);
  const stale = await call(base, "PUT", D, { token: ownerStaleT, body: { value: ["expatready.com"], reason: "Sample: too late" } });
  ok("PF-115 fail (SA-7-10): with a sign-in 5:01 old the change is refused (401 STEP_UP_REQUIRED, in words), audited, and no version is written",
    stale.status === 401 && stale.body?.code === "STEP_UP_REQUIRED" && /sign-in in the last 5 minutes/.test(stale.body?.detail ?? stale.body?.message ?? "")
    && lines("REFUSED", "/api/system/platform-settings/:key", OWNER) === refusedBefore + 1 && sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`) === "2", stale);

  // ------------------------------------------------------------------------------------- who may (SA-12-27)
  const adminT = await tokenOf(ADMIN), supportT = await tokenOf(SUPPORT);
  const who = await Promise.all([adminT, supportT, firmT].map((t) => call(base, "PUT", D, { token: t, body: { value: ["evil.example"], reason: "Sample" } })));
  const whoRevert = await Promise.all([adminT, supportT].map((t) => call(base, "POST", `${D}/revert`, { token: t, body: { version: 1, reason: "Sample" } })));
  ok("PF-115 fail (SA-12-27): an Admin and a Support member are refused (403 MISSING_PERMISSION, in words) on change and revert, each refusal one REFUSED audit line; a firm Owner's token is refused (403 FIRM_SESSION_REFUSED); no version is written",
    who[0].status === 403 && who[1].status === 403 && who[0].body?.code === "MISSING_PERMISSION" && /permission this needs \(system\/platform-config:manage\)/.test(who[0].body?.detail ?? "")
    && who[2].status === 403 && who[2].body?.code === "FIRM_SESSION_REFUSED" && whoRevert.every((r) => r.status === 403)
    && lines("REFUSED", "/api/system/platform-settings/:key", ADMIN) === 1 && lines("REFUSED", "/api/system/platform-settings/:key", SUPPORT) === 1
    && lines("REFUSED", "/api/system/platform-settings/:key/revert", ADMIN) === 1 && lines("REFUSED", "/api/system/platform-settings/:key/revert", SUPPORT) === 1
    && sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`) === "2", { who: who.map((r) => [r.status, r.body?.code]), whoRevert: whoRevert.map((r) => r.status) });
  const viewed = await Promise.all([supportT, adminT].map((t) => call(base, "GET", "/api/system/platform-settings", { token: t })));
  const firmView = await call(base, "GET", "/api/system/platform-settings", { token: firmT });
  ok("PF-115 pass/fail (SA-12-27): Support and Admin (system/platform-config:view) read every setting with its versions newest first, read-only (canChange false); a firm's token cannot read them (403)",
    viewed.every((r) => r.status === 200 && r.body.settings?.length === 2 && r.body.settings?.[0]?.key === "staff.approved_email_domains" && r.body.settings?.[0]?.version === 2 && r.body.settings?.[0]?.versions.map((v) => v.version).join() === "2,1" && r.body.settings?.every((s) => s.canChange === false))
    && firmView.status === 403, { viewed: viewed.map((r) => r.body), firm: firmView.status });

  // -------------------------------------------------------------------------------- the key's schema (422s)
  const ownerT2 = await tokenOf(OWNER);
  const bad = {
    empty: await call(base, "PUT", D, { token: ownerT2, body: { value: [], reason: "Sample" } }),
    notDomain: await call(base, "PUT", D, { token: ownerT2, body: { value: ["not a domain"], reason: "Sample" } }),
    upper: await call(base, "PUT", D, { token: ownerT2, body: { value: ["ExpatReady.com"], reason: "Sample" } }),
    dup: await call(base, "PUT", D, { token: ownerT2, body: { value: ["expatready.com", "expatready.com"], reason: "Sample" } }),
    noReason: await call(base, "PUT", D, { token: ownerT2, body: { value: ["expatready.com"] } }),
    both: await call(base, "PUT", D, { token: ownerT2, body: { value: [], reason: "​" } }),
    extra: await call(base, "PUT", D, { token: ownerT2, body: { value: ["expatready.com"], reason: "Sample", firmId: "x" } }),
  };
  ok("PF-115 fail (SA-12-17): an empty list, `not a domain`, an upper-case or a duplicate domain → 422 naming value (or value.0); a missing reason → 422 naming reason; both at once → one 422 naming both; an unknown field → 422 naming it; no version is written",
    field422(bad.empty, "value") && field422(bad.notDomain, "value.0") && field422(bad.upper, "value.0") && field422(bad.dup, "value") && field422(bad.noReason, "reason") && bad.noReason.body.code === "REASON_REQUIRED"
    && field422(bad.both, "value") && field422(bad.both, "reason") && field422(bad.extra, "firmId")
    && sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`) === "2", Object.fromEntries(Object.entries(bad).map(([k, r]) => [k, [r.status, r.body?.fields]])));
  const goodDomains = await call(base, "PUT", D, { token: ownerT2, body: { value: ["expatready.com", "expatready.ca"], reason: "Sample: the same again" } });
  const unknownKey = await call(base, "PUT", "/api/system/platform-settings/staff.nothing", { token: ownerT2, body: { value: 1, reason: "Sample" } });
  ok("PF-115 fail: the same value again → 409 SAME_VALUE (nothing written); an unknown setting → 404",
    goodDomains.status === 409 && goodDomains.body?.code === "SAME_VALUE" && unknownKey.status === 404 && sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`) === "2", { goodDomains, unknownKey });
  const lo = {
    idle0: await call(base, "PUT", L, { token: ownerT2, body: { value: { idleMinutes: 0, absoluteMinutes: 720, mode: "ENFORCED" }, reason: "Sample" } }),
    abs1441: await call(base, "PUT", L, { token: ownerT2, body: { value: { idleMinutes: 60, absoluteMinutes: 1441, mode: "ENFORCED" }, reason: "Sample" } }),
    notBelow: await call(base, "PUT", L, { token: ownerT2, body: { value: { idleMinutes: 120, absoluteMinutes: 120, mode: "ENFORCED" }, reason: "Sample" } }),
    mode: await call(base, "PUT", L, { token: ownerT2, body: { value: { idleMinutes: 30, absoluteMinutes: 600, mode: "OFF" }, reason: "Sample" } }),
    extra: await call(base, "PUT", L, { token: ownerT2, body: { value: { idleMinutes: 30, absoluteMinutes: 600, mode: "ENFORCED", foo: 1 }, reason: "Sample" } }),
  };
  ok("PF-115 fail (SA-12-28): staff.auto_logout with an idle of 0, an absolute of 1,441, an idle not below the absolute an unknown mode or an unknown field inside the value → 422 naming the field (value.foo, review n7); no version is written",
    field422(lo.idle0, "value.idleMinutes") && field422(lo.abs1441, "value.absoluteMinutes") && field422(lo.notBelow, "value.idleMinutes") && field422(lo.mode, "value.mode") && lo.extra.body?.fields?.["value.foo"] === "This field is not allowed here."
    && sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === "1", Object.fromEntries(Object.entries(lo).map(([k, r]) => [k, [r.status, r.body?.fields]])));
  const loOk = await call(base, "PUT", L, { token: ownerT2, body: { value: { idleMinutes: 30, absoluteMinutes: 600, mode: "ENFORCED" }, reason: "Sample: shorter" } });
  ok("PF-115 pass: a valid auto-logout change (30, 600, ENFORCED) is version 2 and get returns it",
    loOk.status === 200 && loOk.body.version === 2 && JSON.stringify(await settings.get("staff.auto_logout")) === JSON.stringify({ idleMinutes: 30, absoluteMinutes: 600, mode: "ENFORCED" }), loOk);

  // ---------------------------------------------------------------------------------------------- revert
  const v12 = sql(`select string_agg(id || value::text || reason || at::text, '|' order by version) from plat_setting_version where key = 'staff.approved_email_domains' and version <= 2`);
  const reverted = await call(base, "POST", `${D}/revert`, { token: ownerT2, body: { version: 1, reason: "Sample: back to the go-live value" } });
  const revertLine = JSON.parse(sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key/revert'`) || "null");
  ok("PF-115 pass (SA-12-17): revert to version 1 writes version 3 holding version 1's value and the reason; versions 1 and 2 stay unchanged; get returns it; one ALLOWED line with the old and new values",
    reverted.status === 200 && reverted.body.version === 3 && reverted.body.revertOf === 1
    && versions("staff.approved_email_domains") === `1=["expatready.com"] | 2=["expatready.com", "expatready.ca"] | 3=["expatready.com"]`
    && sql(`select reason || '|' || revert_of from plat_setting_version where key = 'staff.approved_email_domains' and version = 3`) === "Sample: back to the go-live value|1"
    && sql(`select string_agg(id || value::text || reason || at::text, '|' order by version) from plat_setting_version where key = 'staff.approved_email_domains' and version <= 2`) === v12
    && JSON.stringify(await settings.get("staff.approved_email_domains")) === `["expatready.com"]` && revertLine?.revertOf === 1 && revertLine?.before?.version === 2 && revertLine?.after?.version === 3,
    { reverted, revertLine });
  const rv = {
    none: await call(base, "POST", `${D}/revert`, { token: ownerT2, body: { version: 9, reason: "Sample" } }),
    current: await call(base, "POST", `${D}/revert`, { token: ownerT2, body: { version: 3, reason: "Sample" } }),
    noReason: await call(base, "POST", `${D}/revert`, { token: ownerT2, body: { version: 2 } }),
    badVersion: await call(base, "POST", `${D}/revert`, { token: ownerT2, body: { version: "two", reason: "Sample" } }),
  };
  clock.t += 301_000;
  const rvStale = await call(base, "POST", `${D}/revert`, { token: ownerT2, body: { version: 2, reason: "Sample" } });
  ok("PF-115 fail: revert to a version that does not exist → 404; to the current version → 409; without a reason → 422 naming reason; a version that is not a number → 422 naming version; 5:01 after the sign-in → 401 STEP_UP_REQUIRED; nothing written",
    rv.none.status === 404 && rv.current.status === 409 && field422(rv.noReason, "reason") && field422(rv.badVersion, "version") && rvStale.status === 401 && rvStale.body?.code === "STEP_UP_REQUIRED"
    && sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`) === "3", Object.fromEntries(Object.entries({ ...rv, rvStale }).map(([k, r]) => [k, [r.status, r.body?.code, r.body?.fields]])));

  // --------------------------------- one line per call, from the service's own refusals too (review I3; breaker M1, m1-m3, m5)
  const audited = async (f: () => Promise<Res>) => {
    const n0 = Number(sql(`select count(*) from plat_system_audit`)), r = await f(), n = Number(sql(`select count(*) from plat_system_audit`)) - n0;
    const got = n > 0 ? sql(`select string_agg(o, ',') from (select outcome || ':' || coalesce(code, '') as o from plat_system_audit order by at desc, id limit ${n}) x`) : "";
    return { status: r.status, code: r.body?.code, lines: got, fields: r.body?.fields };
  };
  const ownerT3 = await tokenOf(OWNER);
  const one = (r: { lines: string }, line: string) => r.lines === line;
  const svc = {
    field: await audited(() => call(base, "PUT", D, { token: ownerT3, body: { value: [], reason: "Sample" } })),
    reason: await audited(() => call(base, "PUT", D, { token: ownerT3, body: { value: ["expatready.ca"] } })),
    same: await audited(() => call(base, "PUT", D, { token: ownerT3, body: { value: ["expatready.com"], reason: "Sample" } })),
    sameLogout: await audited(() => call(base, "PUT", L, { token: ownerT3, body: { value: { mode: "ENFORCED", absoluteMinutes: 600, idleMinutes: 30 }, reason: "Sample: the same, keys in another order" } })),
    unknown: await audited(() => call(base, "PUT", "/api/system/platform-settings/staff.nothing", { token: ownerT3, body: { value: 1, reason: "Sample" } })),
    nul: await audited(() => call(base, "PUT", "/api/system/platform-settings/staff.auto_logout%00", { token: ownerT3, body: { value: ["x.com"], reason: "Sample" } })),
    nulRevert: await audited(() => call(base, "POST", "/api/system/platform-settings/%00/revert", { token: ownerT3, body: { version: 1, reason: "Sample" } })),
    bigVersion: await audited(() => call(base, "POST", `${D}/revert`, { token: ownerT3, body: { version: 2147483648, reason: "Sample" } })),
    noVersion: await audited(() => call(base, "POST", `${D}/revert`, { token: ownerT3, body: { version: 99, reason: "Sample" } })),
    allowed: await audited(() => call(base, "PUT", D, { token: ownerT3, body: { value: ["expatready.com", "expatready.org"], reason: "Sample: one more" } })),
  };
  ok("PF-115 pass/fail (SA-12-27, review I3): each refusal of the service's own writes exactly one REFUSED line with its code (422 INVALID / REASON_REQUIRED, 409 SAME_VALUE also for auto-logout with its keys in another order, 404 for an unknown key or one with a NUL, 422 naming a version over the integer range, 404 a missing version); a change writes exactly one ALLOWED line and no REFUSED one",
    svc.field.status === 422 && one(svc.field, "REFUSED:INVALID") && svc.reason.status === 422 && one(svc.reason, "REFUSED:REASON_REQUIRED")
    && svc.same.status === 409 && one(svc.same, "REFUSED:SAME_VALUE") && svc.sameLogout.status === 409 && one(svc.sameLogout, "REFUSED:SAME_VALUE")
    && svc.unknown.status === 404 && one(svc.unknown, "REFUSED:SETTING_NOT_FOUND") && svc.nul.status === 404 && one(svc.nul, "REFUSED:SETTING_NOT_FOUND") && svc.nulRevert.status === 404 && one(svc.nulRevert, "REFUSED:SETTING_NOT_FOUND")
    && svc.bigVersion.status === 422 && typeof svc.bigVersion.fields?.version === "string" && one(svc.bigVersion, "REFUSED:INVALID") && svc.noVersion.status === 404 && one(svc.noVersion, "REFUSED:VERSION_NOT_FOUND")
    && svc.allowed.status === 200 && one(svc.allowed, "ALLOWED:"), svc);
  ok("PF-115 pass (review n1): a refused value is named in the schema's own words",
    bad.empty.body?.fields?.value === "Keep at least one approved domain." && bad.dup.body?.fields?.value === "Each domain once." && /lower-case domain name/.test(bad.upper.body?.fields?.["value.0"] ?? "")
    && lo.notBelow.body?.fields?.["value.idleMinutes"] === "The idle minutes must be fewer than the absolute minutes (120).", { empty: bad.empty.body?.fields, upper: bad.upper.body?.fields, notBelow: lo.notBelow.body?.fields });
  // Breaker m3: a stored version that no longer passes the schema (written past the service) is refused in words, never a 500;
  // the list flags a current value that fails its schema.
  const nBad = Number(sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`)) + 1;
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), 'staff.auto_logout', ${nBad}, '{"idleMinutes": 0, "absoluteMinutes": 1, "mode": "OFF"}', 'staff:x', 'x', 'Sample: written past the service')`);
  const flagged = await call(base, "GET", "/api/system/platform-settings", { token: ownerT3 });
  const fixBack = await audited(() => call(base, "POST", `${L}/revert`, { token: ownerT3, body: { version: 1, reason: "Sample: back to go-live" } }));
  const toBad = await audited(() => call(base, "POST", `${L}/revert`, { token: ownerT3, body: { version: nBad, reason: "Sample" } }));
  ok("PF-115 fail (breaker m3, m4): the list flags a current value that fails its schema (valid false); reverting away from it works; reverting to it → 409 VERSION_NOT_VALID in words, one REFUSED line, nothing written",
    flagged.body?.settings?.find((s) => s.key === "staff.auto_logout")?.valid === false && flagged.body?.settings?.find((s) => s.key === "staff.approved_email_domains")?.valid === true
    && fixBack.status === 200 && one(fixBack, "ALLOWED:") && toBad.status === 409 && toBad.code === "VERSION_NOT_VALID" && one(toBad, "REFUSED:VERSION_NOT_VALID")
    && sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === String(nBad + 1), { flagged: flagged.body?.settings?.map((s) => [s.key, s.valid]), fixBack, toBad });
  // Breaker m5: the actor is checked again inside the change's transaction (a role ended, or the person deactivated, since the guard).
  const OWNER2 = await staff("Owner2", ["platform-owner"]);
  const ctx = { staffId: OWNER2, name: "Sample Owner2", email: "owner2.pf115@expatready.example", roles: ["platform-owner"], keys: ["system/platform-config:manage", "system/platform-config:view"], authTime: Math.floor(clock.now() / 1000), via: "local" as const };
  const lineFor = { staff: { staffId: OWNER2, name: "Sample Owner2" }, method: "PUT", route: "/api/system/platform-settings/:key", target: { key: "staff.approved_email_domains" }, reason: "Sample: after the role ended", device: null };
  sql(`update plat_system_role_grant set ended_at = now() where staff_id = '${OWNER2}'`);
  const roleGone = await settings.change(ctx, lineFor, "staff.approved_email_domains", { value: ["expatready.net"], expectedVersion: Number(sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`)), reason: "x" }).then(() => "written", (e) => String((e as { response?: { code?: string } })?.response?.code));
  sql(`insert into plat_system_role_grant (id, staff_id, role_code) values (gen_random_uuid(), '${OWNER2}', 'platform-owner'); update plat_system_staff set status = 'DEACTIVATED' where id = '${OWNER2}'`);
  const deactivated = await settings.change(ctx, lineFor, "staff.approved_email_domains", { value: ["expatready.net"], expectedVersion: Number(sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`)), reason: "x" }).then(() => "written", (e) => String((e as { response?: { code?: string } })?.response?.code));
  ok("PF-115 fail (breaker m5): an Owner whose role ended, or who was deactivated, after the guard let the call in is refused inside the transaction (MISSING_PERMISSION, SESSION_REVOKED); nothing written",
    roleGone === "MISSING_PERMISSION" && deactivated === "SESSION_REVOKED" && sql(`select count(*) from plat_setting_version where key = 'staff.approved_email_domains' and value ? 'expatready.net'`) === "0", { roleGone, deactivated });

  // ------------------------------------------------------- a stale save (STANDARDS §1; Code Review f-7c620fa6)
  const ownerT4 = await tokenOf(OWNER);
  const seenD = Number(sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`));
  const first = await call(base, "PUT", D, { token: ownerT4, body: { value: ["expatready.com", "expatready.io"], expectedVersion: seenD, reason: "Sample: first owner" } });
  const second = await audited(() => call(base, "PUT", D, { token: ownerT4, body: { value: ["expatready.com", "expatready.dev"], expectedVersion: seenD, reason: "Sample: second owner, from the same page" } }));
  const staleRevert = await audited(() => call(base, "POST", `${D}/revert`, { token: ownerT4, body: { version: 1, expectedVersion: seenD, reason: "Sample" } }));
  const noSeen = await call(base, "PUT", D, { token: ownerT4, body: { value: ["expatready.com"], expectedVersion: undefined, reason: "Sample" } });
  const staleBody = (await call(base, "PUT", D, { token: ownerT4, body: { value: ["expatready.com", "expatready.dev"], expectedVersion: seenD, reason: "Sample" } })).body;
  ok("PF-115 pass/fail (STANDARDS §1 optimistic concurrency): two edits from the same version: the first is written, the second (and a revert from that page) → 409 STALE_VERSION with the current version and value, one REFUSED line each, nothing written; no expectedVersion → 422 naming it",
    first.status === 200 && first.body.version === seenD + 1 && second.status === 409 && second.code === "STALE_VERSION" && one(second, "REFUSED:STALE_VERSION")
    && staleRevert.status === 409 && one(staleRevert, "REFUSED:STALE_VERSION") && staleBody?.current?.version === seenD + 1 && JSON.stringify(staleBody?.current?.value) === `["expatready.com","expatready.io"]`
    && field422(noSeen, "expectedVersion") && sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`) === String(seenD + 1), { first: first.status, second, staleRevert, staleBody, noSeen: noSeen.body?.fields });

  // ------------------------------------------------------------------------------------- the database's rules
  const keptBefore = versions("staff.approved_email_domains");
  ok("PF-115 fail (database, SA-12-17): a version is never updated, deleted or truncated (refused for the owner and for the app's role); the app's role cannot even ask",
    refusedBySql(`update plat_setting_version set value = '["evil.example"]' where version = 1`, /never changed or deleted/) && refusedBySql(`delete from plat_setting_version where version = 1`, /never changed or deleted/)
    && refusedBySql(`truncate plat_setting_version`, /never changed or deleted/) && refusedBySql(`update plat_setting_version set reason = 'x'`, /permission denied/, "xr_app") && refusedBySql(`delete from plat_setting_version`, /permission denied/, "xr_app")
    && versions("staff.approved_email_domains") === keptBefore);
  const ins = (key: string, version: number, value: string, o: { by?: string; reason?: string; revertOf?: number } = {}) => `insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason${o.revertOf ? ", revert_of" : ""}) values (gen_random_uuid(), '${key}', ${version}, '${value}', '${o.by ?? "staff:x"}', 'x', '${o.reason ?? "x"}'${o.revertOf ? `, ${o.revertOf}` : ""})`;
  const nextLogout = Number(sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`)) + 1;
  const nextD = Number(sql(`select max(version) from plat_setting_version where key = 'staff.approved_email_domains'`)) + 1;
  const goodLogout = `{"idleMinutes": 60, "absoluteMinutes": 720, "mode": "ENFORCED"}`;
  ok("PF-115 fail (database): a version that skips or repeats a number, a revert_of with no such version, a blank reason or a bad key → refused",
    refusedBySql(ins("staff.auto_logout", nextLogout + 5, goodLogout), /not the next one/) && refusedBySql(ins("staff.auto_logout", nextLogout - 1, goodLogout), /not the next one|duplicate key/)
    && refusedBySql(ins("staff.auto_logout", nextLogout, goodLogout, { revertOf: 99 }), /facts_set|no version/)
    && refusedBySql(ins("staff.auto_logout", nextLogout, goodLogout, { reason: " " }), /facts_set/) && refusedBySql(ins("Not A Key", 1, "[]"), /facts_set|known_key/));
  ok("PF-115 fail (database, breaker m4): an unknown key, a value of the wrong kind (an object for the domains, an empty list, an auto-logout missing a field), or a seed's author above version 1 → refused",
    refusedBySql(ins("staff.mfa_off", 1, "true"), /known_key/) && refusedBySql(ins("staff.approved_email_domains", nextD, `{"evil": true}`), /known_key/) && refusedBySql(ins("staff.approved_email_domains", nextD, "[]"), /known_key/)
    && refusedBySql(ins("staff.auto_logout", nextLogout, `{"evil": true}`), /known_key/) && refusedBySql(ins("staff.auto_logout", nextLogout, goodLogout, { by: "seed:pf115" }), /only a go-live version/));
  sql(`begin; ${ins("staff.auto_logout", nextLogout, goodLogout)}; commit`, "xr_app");
  ok("PF-115 pass (database, breaker m4): the app's role with no firm set reads both settings and adds the next version; its time is the database's, whatever the insert says",
    sql(`select count(distinct key) from plat_setting_version`, "xr_app") === "2" && sql(`select max(version) from plat_setting_version where key = 'staff.auto_logout'`) === String(nextLogout)
    && sql(`select (now() - at) < interval '1 minute' from plat_setting_version where key = 'staff.auto_logout' and version = ${nextLogout}`) === "t");
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  ok("PF-115 fail (walls, SA-12-17 global only): inside a firm's session the registry reads nothing and refuses a write",
    sql(`begin; select set_config('app.firm_id', '${A}', true); select count(*) from plat_setting_version; commit`, "xr_app").split("\n").includes("0")
    && refusedBySql(`begin; select set_config('app.firm_id', '${A}', true); ${ins("staff.auto_logout", 1, goodLogout)}; commit`, /row-level security|plat_setting_no_firm/, "xr_app"));   // version 1: the firm sees no row, so only the wall refuses it

  // ------------------------------------------------------------------------------ the migration and its rollback
  const prior = all.filter((d) => d < NEW);
  ok(`PF-115: the migration has its own stamp, after every one before it (newest before: ${prior.at(-1)})`, all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const d of prior) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `create table if not exists "_prisma_migrations" ("migration_name" text)`);
  const shape = () => sqlOn(EMPTY, `select count(*) from pg_class c where c.relname = 'plat_setting_version' and c.relrowsecurity and c.relforcerowsecurity`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_proc where proname like 'plat_setting_version%'`) + "/" + sqlOn(EMPTY, `select count(*) from plat_system_role_permission where permission_key like 'system/platform-config:%'`);
  const before = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const applied = shape(), seeded = sqlOn(EMPTY, `select string_agg(key || '@' || version, ',' order by key) from plat_setting_version`);
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql"), true);
  const rolled = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const again = shape();
  ok("PF-115 pass/fail: the migration applies (the table forced, two functions, seven key grants, both go-live versions), its rollback removes all of it in one transaction, and it applies again",
    before === "0/0/0" && applied === "1/2/7" && seeded === "staff.approved_email_domains@1,staff.auto_logout@1" && rolled === "0/0/0" && again === "1/2/7", { before, applied, seeded, rolled, again });
  for (const d of all.filter((x) => x > NEW)) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `drop table "_prisma_migrations"`);
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("PF-115 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 800));
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  rmSync(WORK, { recursive: true, force: true });
  for (const d of [DB, EMPTY]) { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); } catch { /* left for the cleanup tool */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
