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
const { integrationChecks, plainError } = await import("../api/src/platform/integrations/adapters.ts");
const { notReadyOf } = await import("../api/src/features/platform-integrations.ts");
const { STALE_AFTER_MS } = await import("../api/src/platform/integrations/checks.ts");
const { redact } = await import("../api/src/platform/integrations/redact.ts");
const { JOBS_SCHEMA } = await import("../api/src/platform/jobs/pgboss-jobs.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
type Check = import("../api/src/platform/integrations/checks.ts").IntegrationCheck;
try {
  const holders = sql(`select string_agg(role_code, ',' order by role_code) from plat_system_role_permission where permission_key = 'system/integration:view'`);
  ok("PF-119 pass (SA8-D15; SA-07 Appendix A): after the migration the Owner, Admin and Support hold system/integration:view, nobody else", holders === "platform-admin,platform-owner,platform-support", holders);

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

  // ------------------------------------------------------------------------------------------------ review r1 I2 / breaker M2, m7, n2
  {
    const at = clock.t;
    clock.t = at + STALE_AFTER_MS + 60_000;
    const old = (await call(base, "GET", I, { token: await tokenOf(ids.owner) })).body;
    ok("PF-119 fail (review I2, breaker M2): when the checks stop, a row older than the age limit (Sample 15 min) reads Not working, out of date, with what to do (never the old Working)",
      old.items.every((x: any) => x.state === "NOT_WORKING" && x.stale === true && /checks have stopped/.test(x.whatToDo) && /Not checked since/.test(x.lastError?.words ?? "")), old.items.map((x: any) => [x.service, x.state, x.stale]));
    const never = new Integrations({ db: owner as never, checks: [{ service: "pf119-never", label: "Never run", run: async () => ({ state: "WORKING", facts: {} }) }], now: () => new Date(clock.t) });
    const fresh = (await never.list()).items[0] as any;
    clock.t += STALE_AFTER_MS + 60_000;
    const stuck = (await never.list()).items[0] as any;
    ok("PF-119 fail (breaker M2): \"Not checked yet\" turns Not working once the server has run past the age limit with no check",
      fresh.stateWords === "Not checked yet" && stuck.state === "NOT_WORKING" && stuck.stale === true, [fresh.stateWords, stuck.state]);
    clock.t = at;
    // m7: a row written by a newer run is never overwritten by an older one.
    const ahead = new Date(at + 60_000);
    await owner.platSystemIntegration.update({ where: { service: "email" }, data: { checkedAt: ahead, state: "WORKING", facts: { adapter: "newer" } } });
    await integrations.runAll();
    const kept = await owner.platSystemIntegration.findUniqueOrThrow({ where: { service: "email" } });
    ok("PF-119 fail (breaker m7): a run that started before the row's last write does not overwrite it", kept.checkedAt.getTime() === ahead.getTime() && (kept.facts as any).adapter === "newer", kept);
    // n2: one row that cannot be written does not stop the others.
    const bad = new Integrations({ db: { platSystemIntegration: { findUnique: (a: any) => owner.platSystemIntegration.findUnique(a), upsert: (a: any) => { if (a.where.service === "pf119-bad") throw new Error("write refused"); return owner.platSystemIntegration.upsert(a); } } } as never,
      checks: [{ service: "pf119-bad", label: "Bad", run: async () => ({ state: "WORKING", facts: {} }) }, { service: "pf119-good", label: "Good", run: async () => ({ state: "WORKING", facts: {} }) }], now: () => new Date(clock.t) });
    const wrote = await bad.runAll().then((r) => r.map((x) => x.service).join(","), (e) => `threw ${e}`);
    ok("PF-119 fail (breaker n2): one row that cannot be written leaves the others written (no throw)", wrote === "pf119-good", wrote);
    await owner.platSystemIntegration.deleteMany({ where: { service: { startsWith: "pf119-" } } });
  }

  // ------------------------------------------------------------------------------------------------ the checks on main (adapters.ts)
  // US$0: a check's inputs (CheckInputs) hold no model caller and no mail port; the only outside questions are the probes,
  // counted here, and the AI check's only read is the last live drafting job (counted).
  let probed = 0, aiReads = 0;
  const NR: Record<"email" | "firmSignIn" | "staffSignIn" | "billing" | "cardRail" | "ai", string | null> = { email: null, firmSignIn: null, staffSignIn: null, billing: null, cardRail: null, ai: null };
  const probes = { sesAccount: async () => { probed++; return { productionAccess: true, sendingEnabled: true }; }, headBucket: async () => { probed++; }, cognitoKeys: async () => { probed++; return 2; }, stripeBalance: async () => { probed++; return { livemode: false }; } };
  const cfg = (environment: string, o: Record<string, unknown> = {}) => ({ environment, ses: { region: null }, identity: { via: "local" }, systemIdentity: { via: "local", userPoolId: null }, cognito: { userPoolId: null }, stripe: { secretKey: null }, ...o }) as never;
  const lastAi = async () => { aiReads++; return { status: "COMPLETED", message: null, finishedAt: new Date(clock.now()) }; };
  const runOn = async (cs: Check[]) => Object.fromEntries(await Promise.all(cs.map(async (c) => [c.service, await c.run().then((r) => r.state, (e) => `NOT_WORKING:${(e as Error).message}`)])));
  const localSet = integrationChecks({ notReady: NR, config: cfg("local"), env: {}, emailProvider: "local", aiLive: false, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "" }), signingProvider: () => "FAKE", probes });
  const localStates = await runOn(localSet);
  ok("PF-119 pass: on a local copy every outside service on main is listed and reads Stand-in (jobs Working), with no provider asked",
    ["email", "files", "firm-sign-in", "staff-sign-in", "client-sign-in", "ai", "jobs", "payments", "e-signing", "virus-scan"].every((s) => s in localStates)
    && Object.entries(localStates).every(([s, v]) => (s === "jobs" ? v === "WORKING" : v === "STAND_IN")) && probed === 0, localStates);
  const { Secret } = await import("../api/src/platform/config/secret.ts");
  const key = new (Secret as unknown as new (v: string) => unknown)("sk_test_" + "x".repeat(24));
  const liveSet = integrationChecks({ notReady: NR, config: cfg("production", { ses: { region: "ca-central-1" }, identity: { via: "cognito" }, cognito: { userPoolId: "ca-central-1_sample" }, systemIdentity: { via: "cognito", userPoolId: "ca-central-1_sample2" }, stripe: { secretKey: key } }),
    env: { PLATFORM_FILES: "s3", PLATFORM_FILES_BUCKET: "sample-bucket" }, emailProvider: "ses", aiLive: true, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "" }), signingProvider: () => "FAKE", probes });
  const liveStates = await runOn(liveSet);
  ok("PF-119 pass (US$0): on a configured server the real checks ask only the free read-only probes; the AI check only reads the last live run (no model call) and the email check only asks SES for its account (no message sent)",
    liveStates.email === "WORKING" && liveStates.files === "WORKING" && liveStates["firm-sign-in"] === "WORKING" && liveStates.payments === "WORKING" && liveStates.ai === "WORKING" && probed === 5 && aiReads === 1, { liveStates, probed, aiReads });
  ok("PF-119 fail: on a server with no scanner, no client sign-in and the fake signer bound, those read Not set up, each with what to do",
    liveStates["virus-scan"] === "NOT_SET_UP" && liveStates["client-sign-in"] === "NOT_SET_UP" && liveStates["e-signing"] === "NOT_SET_UP" && liveSet.filter((c) => ["virus-scan", "client-sign-in", "e-signing"].includes(c.service)).every((c) => /engineer/.test(c.whenNotSetUp ?? "")), liveStates);
  const failedAi = integrationChecks({ notReady: NR, config: cfg("local"), env: {}, emailProvider: "local", aiLive: true, lastAiCall: async () => ({ status: "FAILED", message: "provider refused: overloaded", finishedAt: new Date(clock.now()) }), jobsReady: async () => ({ ok: false, words: "The job queue is not running" }), signingProvider: () => "FAKE", probes });
  const failedStates = await runOn(failedAi);
  ok("PF-119 fail: the last live AI run failed on the provider's side (overloaded) → Not working in fixed words (still no model call); the job queue not running → Not working", /^NOT_WORKING:The last live AI run was refused: the AI provider was busy/.test(failedStates.ai) && /^NOT_WORKING:The job queue/.test(failedStates.jobs), failedStates);
  const prodBare = await runOn(integrationChecks({ notReady: NR, config: cfg("production", { identity: { via: "none" }, systemIdentity: { via: "none", userPoolId: null } }), env: {}, emailProvider: "local", aiLive: false, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "" }), signingProvider: () => "FAKE", probes }));
  ok("PF-119 fail: a production server with nothing set reads Not set up for email, sign-in and payments (never Stand-in)", prodBare.email === "NOT_SET_UP" && prodBare["firm-sign-in"] === "NOT_SET_UP" && prodBare.payments === "NOT_SET_UP", prodBare);
  // ---------------------------------------------------------------------------- review I1 / breaker M1, m2, m3, m4: the adapter's own readiness
  const prodCfg = cfg("production", { ses: { region: "ca-central-1" }, identity: { via: "cognito" }, cognito: { userPoolId: "ca-central-1_sample" }, systemIdentity: { via: "cognito", userPoolId: "ca-central-1_sample2" }, stripe: { secretKey: key } });
  const withNR = (o: Partial<typeof NR>, x: Record<string, unknown> = {}) => runOn(integrationChecks({ notReady: { ...NR, ...o }, config: prodCfg, env: {}, emailProvider: "ses", aiLive: true, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "", waiting: 3, failed: 1 }), signingProvider: () => "FAKE", probes, ...x } as never));
  const r1 = await withNR({ email: "No verified sender is set, so Amazon SES refuses every email from this server.", billing: "Stripe's webhook secret is not set on this server", firmSignIn: "no Cognito pool and app client in ca-central-1 are configured", ai: "Live AI runs are on, but the AI provider's key file is missing on this server." });
  ok("PF-119 fail (review I1, breaker M1/m2/m3): SES with no sender, Stripe with no webhook secret and the AI with no key read Not working; a pool with no app client reads Not set up (never Working)",
    /^NOT_WORKING:No verified sender/.test(r1.email) && /^NOT_WORKING:Stripe's webhook/.test(r1.payments) && r1["firm-sign-in"] === "NOT_SET_UP" && /^NOT_WORKING:Live AI runs are on/.test(r1.ai), r1);
  const r2 = await withNR({ cardRail: "Card payments are not set up on this server" });
  ok("PF-119 fail (breaker m2): Stripe billing ready but the card rail not (no Connect webhook secret) → Payments Not working", /^NOT_WORKING:Card payments/.test(r2.payments), r2.payments);
  const content = await withNR({}, { lastAiCall: async () => ({ status: "FAILED", message: "No official document checklist was found for this program", finishedAt: new Date(clock.now()) }) });
  const limit = await withNR({}, { lastAiCall: async () => ({ status: "BLOCKED", message: "Blocked by the AI provider's account usage limit", finishedAt: new Date(clock.now()) }) });
  const costs = await Promise.all(["3 of 5 parts did not finish (2 checked). Cost US$0.12.", "Re-checked with today's rules (no model call, US$0): still not usable."].map((m) => withNR({}, { lastAiCall: async () => ({ status: "FAILED", message: m, finishedAt: new Date(clock.now()) }) }).then((r) => r.ai)));
  ok("PF-119 fail (review r2 I1): main's content failures that quote a cost (\"Cost US$0.12\", \"no model call, US$0\") leave the AI line Working (never \"spend cap\")", costs.every((x) => x === "WORKING"), costs);
  ok("PF-119 pass/fail (breaker m4): a run that stopped on its content leaves the AI line Working; the provider's usage limit (BLOCKED) reads Not working, in fixed words",
    content.ai === "WORKING" && /^NOT_WORKING:The last live AI run was blocked by the AI provider's account usage limit/.test(limit.ai), [content.ai, limit.ai]);
  const jobFacts = await integrationChecks({ notReady: NR, config: prodCfg, env: {}, emailProvider: "ses", aiLive: false, lastAiCall: lastAi, jobsReady: async () => ({ ok: true, words: "", waiting: 3, failed: 1 }), signingProvider: () => "FAKE", probes } as never).find((c) => c.service === "jobs")!.run();
  ok("PF-119 pass (SA-08 §3.2 \"Waiting · Failed\"): the jobs line carries the waiting and failed counts", jobFacts.facts.waiting === "3" && jobFacts.facts.failed === "1", jobFacts);
  // The feature's own rules, from main's choosers (notReadyOf): each reason appears exactly when main's adapter would refuse.
  const S = (v: string) => new (Secret as unknown as new (n: string, v: string) => unknown)("PF119_SAMPLE", v);
  const base0 = { environment: "production", ses: { region: "ca-central-1" }, identity: { via: "cognito", poolMfaRequired: true }, cognito: { userPoolId: "ca-central-1_Sample1", clientId: "abc123" }, systemIdentity: { via: "cognito", userPoolId: "ca-central-1_Sample2", clientId: "def456" }, stripe: { secretKey: S("sk_test_" + "y".repeat(20)), webhookSecret: S("wh" + "sec_" + "z".repeat(20)), connectWebhookSecret: S("wh" + "sec_" + "q".repeat(20)) }, billing: {} };
  const nr = (o: Record<string, unknown>) => notReadyOf({ ...base0, ...o } as never, false);
  const all = nr({}), noHook = nr({ stripe: { ...base0.stripe, webhookSecret: null } }), noConnect = nr({ stripe: { ...base0.stripe, connectWebhookSecret: null } });
  const noClient = nr({ cognito: { userPoolId: "ca-central-1_Sample1", clientId: null } }), mfaOff = nr({ identity: { via: "cognito", poolMfaRequired: false } }), local = nr({ environment: "local", ses: { region: null } });
  ok("PF-119 fail (review I1): the feature reads main's own rules: SES with no sender, Stripe without its webhook secret, the card rail without the Connect secret, a pool with no app client or with two-step off are each not ready; a local copy is not flagged",
    /sender/.test(all.email ?? "") && all.billing === null && all.cardRail === null && all.firmSignIn === null && all.staffSignIn === null && /webhook secret/.test(noHook.billing ?? "") && noConnect.cardRail !== null
    && /app client/.test(noClient.firmSignIn ?? "") && /two-step/.test(mfaOff.firmSignIn ?? "") && local.email === null, { all, noHook: noHook.billing, noConnect: noConnect.cardRail, noClient: noClient.firmSignIn, mfaOff: mfaOff.firmSignIn });
  // Review I4 / breaker m1, m5, n1.
  const pe = plainError({ name: "AccessDenied", message: "User: arn:aws:iam::123456789012:role/deploy is not authorized", $metadata: { httpStatusCode: 403 } });
  const denied = plainError({ name: "AccessDenied", $metadata: { httpStatusCode: 403 } }, { deployRole: true }).message, other = plainError({ name: "NoSuchBucket", $metadata: { httpStatusCode: 404 } }, { deployRole: true }).message;
  ok("PF-119 fail (tech lead's answer (2) on #4959): AWS refusing ses:GetAccount or s3:ListBucket reads \"Permission missing on the deploy role\"; another error keeps its name and status",
    denied === "Permission missing on the deploy role: AccessDenied (HTTP 403)" && other === "NoSuchBucket (HTTP 404)", [denied, other]);
  ok("PF-119 fail (review I4): a provider error is reduced to its name and HTTP status, never its message", pe.message === "AccessDenied (HTTP 403)" && plainError({ name: "<b>x</b>" }).message === "Error", pe.message);
  const shapes = ["arn:aws:iam::123456789012:role/deploy", "10.0.3.7:5432", "Bearer abc123", "cus_ABCdef123", "acct_1Habcdefg", "/var/lib/app/x.pdf", "pass" + "word=hunter2", "Basic dXNlcjpw", "a%40b.example", "ops@10.0.0.1", "0123456789abcdef0123456789abcde", "fe80::1ff:fe23:4567:890a", "fe80::1", "sk_li" + "ve_ab\u200bcdefghijklmnopqrstuvwxyz0123"];
  const leaked = shapes.filter((x) => redact(`refused: ${x} end`).includes(x.replace("\u200b", "").slice(0, 12)));
  const tStart = Date.now(); redact("x" + "a@".repeat(5_000)); const tRedact = Date.now() - tStart;
  ok("PF-119 fail (review I4, breaker m5, n1): AWS resource names, IP addresses, bearer and basic tokens, Stripe ids, paths, password= pairs, encoded emails, hex tokens and keys split by zero-width characters are hidden",
    leaked.length === 0, leaked);
  ok("PF-119 pass (review r2 n3): a clock time is not taken for an address", redact("at 12:00:05 UTC") === "at 12:00:05 UTC", redact("at 12:00:05 UTC"));
  ok("PF-119 fail (breaker m1): 10,000 characters of a slow shape are redacted in well under a second (the patterns run on the first 600 only)", tRedact < 500, tRedact);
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
    // Our pg-boss schema (JOBS_SCHEMA), as the API creates it at start; a fresh migrated database has none yet.
    if (JOBS_SCHEMA !== "platform_jobs") throw new Error(`rollback.sql names platform_jobs; JOBS_SCHEMA is ${JOBS_SCHEMA}`);
    q(`create schema if not exists platform_jobs; create table if not exists platform_jobs.schedule (name text); insert into platform_jobs.schedule values ('platform.integrations.check'), ('platform.other')`);
    rsql(join(MIG, M, "rollback.sql"));
    const gone = q(`select string_agg(name, ',') from platform_jobs.schedule`) === "platform.other" && q(`select count(*) from pg_class where relname = 'plat_system_integration'`) === "0" && q(`select count(*) from plat_system_role_permission where permission_key = 'system/integration:view'`) === "0";
    rsql(join(MIG, M, "migration.sql"));
    const back = q(`select count(*) from pg_class where relname = 'plat_system_integration' and relforcerowsecurity`) === "1" && q(`select count(*) from plat_system_role_permission where permission_key = 'system/integration:view'`) === "3";
    ok("PF-119 pass (breaker m6): the migration rolls back in one transaction (table, key and the check job's schedule gone, other schedules kept) and applies again", gone && back, { gone, back });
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
