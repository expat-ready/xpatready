// PF-119 part 1 (R1.119; SA-8-26, SA-08 §3.2, SA8-D15): the Integrations status page's checks, store and read-only route.
// Each Done-when line a pass and a fail: a bound fake adapter reads Stand-in; a check that throws reads Not working with
// its time, redacted words and a what-to-do line; redaction; US$0 (0 model calls, 0 messages); a hanging check reads "did
// not answer in time" and the others still run; the last success time is kept; read-only verbs; the viewer key; the plane
// wall; the migration applies and rolls back. Scratch database, fake adapters, no outside call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf119_integrations.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf119_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}) => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf119-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: any = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { wallUnscopedQueries, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity, FIRM_LOCKED } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const { PlatformJobs } = await import("../api/src/platform/jobs/platform-jobs.ts");
const { IntegrationsController } = await import("../api/src/platform/integrations/routes.ts");
const { Integrations, TIMED_OUT } = await import("../api/src/platform/integrations/checks.ts");
const { integrationChecks } = await import("../api/src/platform/integrations/adapters.ts");
const { redact } = await import("../api/src/platform/integrations/redact.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
type Check = import("../api/src/platform/integrations/checks.ts").IntegrationCheck;
try {
  const holders = sql(`select string_agg(role_code, ',' order by role_code) from plat_system_role_permission where permission_key = 'system/integrations:view'`);
  ok("PF-119 pass (SA8-D15; SA-07 Appendix A): after the migration the Owner, Admin and Support hold system/integrations:view, nobody else", holders === "platform-admin,platform-owner,platform-support", holders);

  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-04T10:00:00Z"); override now() { return this.t; } })();
  // The checks under test: a stand-in, one that throws words holding a secret, one that hangs, one that works then fails.
  let flaky = true, hangs = 0;
  // Built from pieces so the repository holds no credential-shaped literal (the push guard reads each line).
  const SECRET_WORDS = "connect failed: postgres://admin" + ":" + "hunter2pass@db.internal:5432/x for ops.person@example.com with key " + "sk" + "_live_" + "51Habcdefghijklmnopqrstuv" + " and token " + "AbCdEfGhIjKlMnOpQrStUvWxYz" + "0123456789abcd";
  const checks: Check[] = [
    { service: "email", label: "Email", run: async () => ({ state: "STAND_IN", facts: { adapter: "Local mail (the demo inbox)" } }) },
    { service: "payments", label: "Payments (Stripe)", run: async () => { throw new Error(SECRET_WORDS); } },
    { service: "jobs", label: "Background jobs", run: () => { hangs++; return new Promise(() => undefined); } },
    { service: "files", label: "File storage", run: async () => { if (flaky) return { state: "WORKING", facts: { adapter: "Amazon S3", region: "ca-central-1" } }; throw new Error("HeadBucket answered 403"); } },
  ];
  const integrations = new Integrations({ db: owner as never, checks, now: () => new Date(clock.now()), limitMs: 300 });
  const systemLocal = new SystemLocalIdentity("pf119-system-standin-key-0123456789abc", () => clock.now());
  const firmLocal = new LocalIdentity("pf119-firm-standin-key-0123456789abcdef", () => clock.now());
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, IntegrationsController] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: PlatformJobs, useValue: { handle: async () => undefined, recurring: async () => undefined } }, { provide: Integrations, useValue: integrations }] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(owner);
  const staff = async (name: string, roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.pf119@expatready.example`, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const ids = { owner: await staff("Owner", ["platform-owner"]), admin: await staff("Admin", ["platform-admin"]), support: await staff("Support", ["platform-support"]), auditor: await staff("Auditor", ["platform-auditor"]), billing: await staff("Billing", ["platform-billing-ops"]) };
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const I = "/api/system/integrations";
  const item = (b: { items: { service: string }[] }, s: string) => b.items.find((x) => x.service === s) as any;

  // ------------------------------------------------------------------------------------------------ before any check
  const before = await call(base, "GET", I, { token: await tokenOf(ids.owner) });
  ok("PF-119 pass: before the first check each service says Not checked yet, with when the first check runs", before.status === 200 && before.body.items.length === 4 && before.body.items.every((x: any) => x.stateWords === "Not checked yet" && /5 minutes/.test(x.whatToDo)), before.body);

  // ------------------------------------------------------------------------------------------------ one run
  const t0 = Date.now(); const ran = await integrations.runAll(); const took = Date.now() - t0;
  const list = (await call(base, "GET", I, { token: await tokenOf(ids.owner) })).body;
  const email = item(list, "email"), pay = item(list, "payments"), jobs = item(list, "jobs"), files = item(list, "files");
  ok("PF-119 pass: a bound fake adapter reads Stand-in on this copy, with its adapter in the facts and a what-to-do line", email.state === "STAND_IN" && email.stateWords === "Stand-in on this copy" && email.facts.adapter === "Local mail (the demo inbox)" && /stand-in/i.test(email.whatToDo), email);
  ok("PF-119 fail: a check that throws reads Not working with its time, its redacted words and a what-to-do line",
    pay.state === "NOT_WORKING" && pay.stateWords === "Not working" && pay.lastError?.at === new Date(clock.now()).toISOString() && /connect failed/.test(pay.lastError.words) && /engineer/i.test(pay.whatToDo), pay);
  const stored = sql(`select last_error from plat_system_integration where service = 'payments'`) + JSON.stringify(list);
  ok("PF-119 fail (redaction): the error's address with a password, its email and its key-shaped strings are in neither the answer nor the table",
    !/hunter2pass|admin:|ops\.person@example\.com|sk_live_|AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd/.test(stored) && /\[address hidden\]/.test(pay.lastError.words) && /\[email hidden\]/.test(pay.lastError.words) && /\[key hidden\]/.test(pay.lastError.words), pay.lastError);
  ok("PF-119 pass/fail: redact() keeps plain words and hides each shape on its own", redact("HeadBucket answered 403") === "HeadBucket answered 403" && redact(["https://u", "p@h.example/x"].join(":")) === "[address hidden]" && redact("to a.b@c.example") === "to [email hidden]" && redact(["whsec", "abc123XYZ"].join("_")) === "[key hidden]" && redact(["AK", "IA", "ABCDEFGHIJKLMNOP"].join("")) === "[key hidden]");
  ok("PF-119 fail: a check that hangs past its limit reads Not working \"did not answer in time\", and the other checks still ran (the run took about the limit, not forever)",
    jobs.state === "NOT_WORKING" && jobs.lastError?.words === TIMED_OUT && hangs === 1 && files.state === "WORKING" && email.state === "STAND_IN" && took < 3_000 && ran.length === 4, { jobs, took });
  const firstSuccess = files.lastSuccessAt;
  clock.t += 5 * 60_000; flaky = false;
  await integrations.runAll();
  const files2 = item((await call(base, "GET", I, { token: await tokenOf(ids.owner) })).body, "files");
  ok("PF-119 pass/fail: when a later check fails, the row says Not working with the new error and keeps the last success time and its facts",
    files2.state === "NOT_WORKING" && files2.lastSuccessAt === firstSuccess && files2.lastError?.words === "HeadBucket answered 403" && files2.facts.region === "ca-central-1" && Number(sql(`select count(*) from plat_system_integration`)) === 4, files2);
  flaky = true; clock.t += 5 * 60_000; await integrations.runAll();
  const files3 = item((await call(base, "GET", I, { token: await tokenOf(ids.owner) })).body, "files");
  ok("PF-119 pass: working again, the row says Working with a new success time (one row per service, overwritten: no history)", files3.state === "WORKING" && files3.lastSuccessAt !== firstSuccess && files3.whatToDo === null && Number(sql(`select count(*) from plat_system_integration where service = 'files'`)) === 1, files3);

  // ------------------------------------------------------------------------------------------------ read-only, who may view
  const snapshot = () => sql(`select string_agg(service || state || checked_at::text, ',' order by service) from plat_system_integration`);
  const was = snapshot(), o = await tokenOf(ids.owner);
  const verbs = await Promise.all(["POST", "PUT", "PATCH", "DELETE"].flatMap((m) => [I, `${I}/payments`, `${I}/run`].map((p) => call(base, m, p, { token: o, body: { state: "WORKING" } }))));
  ok("PF-119 fail (read-only): POST, PUT, PATCH and DELETE under /api/system/integrations answer 404 or 405 and change nothing", verbs.every((r) => r.status === 404 || r.status === 405) && snapshot() === was, verbs.map((r) => r.status));
  const viewers = await Promise.all([ids.owner, ids.admin, ids.support].map(async (id) => (await call(base, "GET", I, { token: await tokenOf(id) })).status));
  const others = await Promise.all([ids.auditor, ids.billing].map(async (id) => (await call(base, "GET", I, { token: await tokenOf(id) })).status));
  ok("PF-119 pass/fail (SA8-D15): the Owner, Admin and Support read 200; the Auditor and Billing (no viewer key) get 403", viewers.every((s) => s === 200) && others.every((s) => s === 403), { viewers, others });
  const firmT = (await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } })).body.token as string;
  const firmTry = await call(base, "GET", I, { token: firmT }), none = await call(base, "GET", I);
  ok("PF-119 fail: a firm staff token is refused by the plane wall (403), no session 401", firmTry.status === 403 && none.status === 401, [firmTry.status, none.status]);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const refusedSql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
  ok("PF-119 fail (walls, SA-7-1): inside a firm's session the table reads nothing, and the app's role never deletes a row",
    sql(`begin; set local role xr_app; select set_config('app.firm_id', '${A}', true); select count(*) from plat_system_integration; commit`).split("\n").includes("0")
    && refusedSql(`begin; set local role xr_app; select set_config('app.firm_id', '', true); delete from plat_system_integration; commit`, /permission denied/));

  // ------------------------------------------------------------------------------------------------ the checks on main (adapters.ts)
  // US$0: a check's inputs (CheckInputs) hold no model caller and no mail port; the only outside questions are the probes,
  // counted here, and the AI check's only read is the last live drafting job (counted).
  let probed = 0, aiReads = 0;
  const probes = { sesAccount: async () => { probed++; return { productionAccess: true, sendingEnabled: true }; }, headBucket: async () => { probed++; }, cognitoKeys: async () => { probed++; return 2; }, stripeBalance: async () => { probed++; return { livemode: false }; } };
  const cfg = (environment: string, o: Record<string, unknown> = {}) => ({ environment, ses: { region: null }, identity: { via: "local" }, systemIdentity: { via: "local", userPoolId: null }, cognito: { userPoolId: null }, stripe: { secretKey: null }, ...o }) as never;
  const lastAi = async () => { aiReads++; return { status: "COMPLETED", message: null, finishedAt: new Date(clock.now()) }; };
  const runOn = async (cs: Check[]) => Object.fromEntries(await Promise.all(cs.map(async (c) => [c.service, await c.run().then((r) => r.state, (e) => `NOT_WORKING:${(e as Error).message}`)])));
  const localSet = integrationChecks({ config: cfg("local"), env: {}, emailProvider: "local", aiLive: false, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "" }), signingProvider: () => "FAKE", probes });
  const localStates = await runOn(localSet);
  ok("PF-119 pass: on a local copy every outside service on main is listed and reads Stand-in (jobs Working), with no provider asked",
    ["email", "files", "firm-sign-in", "staff-sign-in", "client-sign-in", "ai", "jobs", "payments", "e-signing", "virus-scan"].every((s) => s in localStates)
    && Object.entries(localStates).every(([s, v]) => (s === "jobs" ? v === "WORKING" : v === "STAND_IN")) && probed === 0, localStates);
  const { Secret } = await import("../api/src/platform/config/secret.ts");
  const key = new (Secret as unknown as new (v: string) => unknown)("sk_test_" + "x".repeat(24));
  const liveSet = integrationChecks({ config: cfg("production", { ses: { region: "ca-central-1" }, identity: { via: "cognito" }, cognito: { userPoolId: "ca-central-1_sample" }, systemIdentity: { via: "cognito", userPoolId: "ca-central-1_sample2" }, stripe: { secretKey: key } }),
    env: { PLATFORM_FILES: "s3", PLATFORM_FILES_BUCKET: "sample-bucket" }, emailProvider: "ses", aiLive: true, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "" }), signingProvider: () => "FAKE", probes });
  const liveStates = await runOn(liveSet);
  ok("PF-119 pass (US$0): on a configured server the real checks ask only the free read-only probes; the AI check only reads the last live run (no model call) and the email check only asks SES for its account (no message sent)",
    liveStates.email === "WORKING" && liveStates.files === "WORKING" && liveStates["firm-sign-in"] === "WORKING" && liveStates.payments === "WORKING" && liveStates.ai === "WORKING" && probed === 5 && aiReads === 1, { liveStates, probed, aiReads });
  ok("PF-119 fail: on a server with no scanner, no client sign-in and the fake signer bound, those read Not set up, each with what to do",
    liveStates["virus-scan"] === "NOT_SET_UP" && liveStates["client-sign-in"] === "NOT_SET_UP" && liveStates["e-signing"] === "NOT_SET_UP" && liveSet.filter((c) => ["virus-scan", "client-sign-in", "e-signing"].includes(c.service)).every((c) => /engineer/.test(c.whenNotSetUp ?? "")), liveStates);
  const failedAi = integrationChecks({ config: cfg("local"), env: {}, emailProvider: "local", aiLive: true, lastAiCall: async () => ({ status: "FAILED", message: "provider refused: overloaded", finishedAt: new Date(clock.now()) }), jobsReady: async () => ({ ok: false, words: "The job queue is not running" }), signingProvider: () => "FAKE", probes });
  const failedStates = await runOn(failedAi);
  ok("PF-119 fail: the last live AI run failed → Not working with its words (still no model call); the job queue not running → Not working", /^NOT_WORKING:provider refused/.test(failedStates.ai) && /^NOT_WORKING:The job queue/.test(failedStates.jobs), failedStates);
  const prodBare = await runOn(integrationChecks({ config: cfg("production", { identity: { via: "none" }, systemIdentity: { via: "none", userPoolId: null } }), env: {}, emailProvider: "local", aiLive: false, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "" }), signingProvider: () => "FAKE", probes }));
  ok("PF-119 fail: a production server with nothing set reads Not set up for email, sign-in and payments (never Stand-in)", prodBare.email === "NOT_SET_UP" && prodBare["firm-sign-in"] === "NOT_SET_UP" && prodBare.payments === "NOT_SET_UP", prodBare);
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the cleanup tool */ }
}

// ------------------------------------------------------------------------------------------------ the migration
{
  const M = "20261204130000_shared__pf119_integrations", R = `xr_studio_pf119m_${process.pid}`;
  const rsql = (f: string) => execFileSync(join(BIN, "psql"), [urlOf(R), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", R]); execFileSync(join(BIN, "createdb"), [...PG, R]);
    for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) rsql(join(MIG, d, "migration.sql"));
    const q = (s: string) => execFileSync(join(BIN, "psql"), [urlOf(R), "-X", "-Atc", s], { encoding: "utf8" }).trim();
    q(`create table if not exists "_prisma_migrations" ("migration_name" text)`);
    rsql(join(MIG, M, "rollback.sql"));
    const gone = q(`select count(*) from pg_class where relname = 'plat_system_integration'`) === "0" && q(`select count(*) from plat_system_role_permission where permission_key = 'system/integrations:view'`) === "0";
    rsql(join(MIG, M, "migration.sql"));
    const back = q(`select count(*) from pg_class where relname = 'plat_system_integration' and relforcerowsecurity`) === "1" && q(`select count(*) from plat_system_role_permission where permission_key = 'system/integrations:view'`) === "3";
    ok("PF-119 pass: the migration rolls back in one transaction (table and key gone) and applies again", gone && back, { gone, back });
    q(`drop table "_prisma_migrations"`);
    const WORK = join(STUDIO, "var", `pf119-${process.pid}`); mkdirSync(WORK, { recursive: true });
    const SCHEMA = join(STUDIO, "prisma", "schema"), cfgFile = join(WORK, "prisma.config.ts");
    writeFileSync(cfgFile, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(R))} } });\n`);
    const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfgFile, "--from-config-datasource", "--to-schema", SCHEMA, "--script"], { cwd: STUDIO, encoding: "utf8" });
    ok("PF-119 pass: prisma migrate diff between the migrated database and the schema names nothing of plat_system_integration", diff.status === 0 && !/plat_system_integration/.test(diff.stdout), `${diff.stdout}${diff.stderr}`.slice(0, 600));
    rmSync(WORK, { recursive: true, force: true });
  } catch (e) { fail++; console.log(`FAIL  migration check — ${String((e as { stderr?: Buffer })?.stderr ?? e).slice(0, 800)}`); }
  finally { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", R]); } catch { /* left */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
