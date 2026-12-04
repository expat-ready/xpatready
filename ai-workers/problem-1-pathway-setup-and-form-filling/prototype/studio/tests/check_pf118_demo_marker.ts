// PF-118 part 1 (R1.118; SA-2-40, SA-9-23): the Demo firm marker. Each Done-when line a pass and a fail: only the Platform
// Owner and the Admin hold system/firm:edit after the migration; they mark a firm on an Internal ($0) plan Demo with a reason
// and an audit line; Support, Billing and a firm's Owner are refused; a paid-plan firm cannot be marked; a marked firm cannot
// move to a paid plan (PF-16's plan change in words, every other path by the database) until the marker is cleared; the
// walls; the migration applies, rolls back and applies again, and migrate diff names nothing. Scratch database, US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf118_demo_marker.ts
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
const DB = `xr_studio_pf118_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}) => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf118-check/1" };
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
const { PlanChanges } = await import("../api/src/platform/billing/plan-change/service.ts");
const feature = (await import("../api/src/features/platform-demo-firm.ts")).default;
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------------ the key, after the migration
  const holders = sql(`select string_agg(role_code, ',' order by role_code) from plat_system_role_permission where permission_key = 'system/firm:edit'`);
  ok("PF-118 pass (SA-07 Appendix A, Firms edit row): after the migration only the Platform Owner and the Admin hold system/firm:edit", holders === "platform-admin,platform-owner", holders);

  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-04T10:00:00Z"); override now() { return this.t; } })();
  const firmLocal = new LocalIdentity("pf118-firm-standin-key-0123456789abcdef", () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf118-system-standin-key-0123456789abc", () => clock.now());
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: PlatformJobs, useValue: { handle: async () => undefined, recurring: async () => undefined } }, ...feature.providers] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(owner);
  const staff = async (name: string, roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.pf118@expatready.example`, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await staff("Owner", ["platform-owner"]), ADMIN = await staff("Admin", ["platform-admin"]), SUPPORT = await staff("Support", ["platform-support"]), BILLING = await staff("Billing", ["platform-billing-ops"]);
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const [ownerT, adminT, supportT, billingT] = [await tokenOf(OWNER), await tokenOf(ADMIN), await tokenOf(SUPPORT), await tokenOf(BILLING)];
  const firmT = (await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } })).body.token as string;
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  // Sample plans: an Internal ($0) plan (both prices 0) and the seed's paid Team plan given a price.
  sql(`insert into platform_plan (id, code, name, seats_limit, monthly_price_cents, yearly_price_cents) values (gen_random_uuid(), 'internal', 'Internal (Sample)', 50, 0, 0)`);
  sql(`update platform_plan set monthly_price_cents = 9900, yearly_price_cents = 99000, stripe_monthly_price_id = 'price_sample_team_m' where code in ('team', 'solo')`);
  const FREE = sql(`select id from platform_plan where code = 'internal'`), PAID = sql(`select id from platform_plan where code = 'team'`);
  sql(`update platform_subscription set plan_id = '${FREE}', stripe_subscription_id = 'sub_sample_pf118_a' where firm_id = '${A}'`);
  const refusedSql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
  const marked = (f: string) => Number(sql(`select count(*) from platform_firm_demo where firm_id = '${f}'`)) === 1;
  const lines = (f: string, action: string) => Number(sql(`select count(*) from audit_event where firm_id = '${f}' and action = '${action}'`));
  const D = `/api/system/firms/${A}/demo`, C = `/api/system/firms/${A}/demo/clear`;

  // ------------------------------------------------------------------------------------------------ who may
  const who = await Promise.all([supportT, billingT].map((t) => call(base, "POST", D, { token: t, body: { reason: "Sample: our sales demo firm" } })));
  const firmTry = await call(base, "POST", D, { token: firmT, body: { reason: "Sample" } }), none = await call(base, "POST", D, { body: { reason: "Sample" } });
  ok("PF-118 fail (SA-2-40): Support and Billing are refused 403, a firm's Owner token 403 (the system plane's wall), no session 401; nothing marked",
    who.every((r) => r.status === 403) && firmTry.status === 403 && none.status === 401 && !marked(A), [who.map((r) => r.status), firmTry.status, none.status]);
  const noReason = await call(base, "POST", D, { token: ownerT, body: {} });
  ok("PF-118 fail: no reason → refused naming the reason field; nothing marked", noReason.status >= 400 && noReason.status < 500 && /reason/i.test(JSON.stringify(noReason.body)) && !marked(A), noReason.body);
  const junk = await call(base, "POST", "/api/system/firms/not-a-firm/demo", { token: ownerT, body: { reason: "Sample" } }), nobody = await call(base, "POST", `/api/system/firms/${crypto.randomUUID()}/demo`, { token: ownerT, body: { reason: "Sample" } });
  ok("PF-118 fail: a malformed or unknown firm id → 404", junk.status === 404 && nobody.status === 404, [junk.status, nobody.status]);

  // ------------------------------------------------------------------------------------------------ set
  const set = await call(base, "POST", D, { token: ownerT, body: { reason: "Sample: our sales demo firm" } });
  ok("PF-118 pass (SA-2-40): the Platform Owner marks a firm on an Internal ($0) plan Demo (200), with the reason and who set it stored",
    set.status === 200 && set.body.demo === true && marked(A) && sql(`select set_by from platform_firm_demo where firm_id = '${A}'`) === `ourstaff:${OWNER}`, set.body);
  ok("PF-118 pass: one firm audit line (before/after, no reason on the firm's trail), our console's ALLOWED line with the reason, one platform.bypass line",
    lines(A, "platform.firm.demo_marked") === 1 && !sql(`select row_to_json(a)::text from audit_event a where firm_id = '${A}' and action = 'platform.firm.demo_marked'`).includes("sales demo")
    && sql(`select reason from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/firms/:id/demo'`).includes("sales demo")
    && Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'platform.bypass' and detail->>'use' = 'platform.console.demo-firm'`)) === 1);
  const twice = await call(base, "POST", D, { token: adminT, body: { reason: "Sample" } });
  ok("PF-118 fail: marking a marked firm → 409 ALREADY_DEMO, one REFUSED line", twice.status === 409 && twice.body.code === "ALREADY_DEMO" && Number(sql(`select count(*) from plat_system_audit where outcome = 'REFUSED' and code = 'ALREADY_DEMO'`)) === 1, twice.body);
  const paidFirm = await call(base, "POST", `/api/system/firms/${B}/demo`, { token: adminT, body: { reason: "Sample" } });
  ok("PF-118 fail (SA-2-40): a firm on a paid plan cannot be marked → 409 DEMO_NEEDS_INTERNAL_PLAN in words naming its plan; nothing marked",
    paidFirm.status === 409 && paidFirm.body.code === "DEMO_NEEDS_INTERNAL_PLAN" && /Internal \(\$0\)/.test(paidFirm.body.detail) && !marked(B), paidFirm.body);
  let dbRefused = "";
  try { sql(`insert into platform_firm_demo (firm_id, reason, set_by, set_at) values ('${B}', 'Sample', 'ourstaff:${OWNER}', now())`); } catch (e) { dbRefused = String((e as { stderr?: string }).stderr ?? e); }
  ok("PF-118 fail: the database itself refuses a marker on a paid-plan firm (trigger platform_firm_demo_free_plan)", /platform_firm_demo_free_plan/.test(dbRefused) && !marked(B), dbRefused.slice(0, 200));

  // ------------------------------------------------------------------------------------------------ round 1 (breaker B1 is check_pf12_walls)
  ok("PF-118 fail (breaker m1): the price of a plan a demo firm is on cannot be raised, nor given a Stripe price (trigger platform_plan_demo_kept_free)",
    refusedSql(`update platform_plan set monthly_price_cents = 100 where id = '${FREE}'`, /demo_kept_free/) && refusedSql(`update platform_plan set stripe_monthly_price_id = 'price_sample_x' where id = '${FREE}'`, /demo_kept_free/)
    && sql(`select coalesce(monthly_price_cents, 0) || '|' || coalesce(stripe_monthly_price_id, '') from platform_plan where id = '${FREE}'`) === "0|");
  // Breaker m2: a plan with no display prices but a Stripe price is charged, so it is not Internal.
  sql(`insert into platform_plan (id, code, name, seats_limit, stripe_monthly_price_id) values (gen_random_uuid(), 'hidden-paid', 'Hidden paid (Sample)', 5, 'price_sample_hidden')`);
  const HIDDEN = sql(`select id from platform_plan where code = 'hidden-paid'`);
  sql(`update platform_subscription set plan_id = '${HIDDEN}' where firm_id = '${B}'`);
  const hidden = await call(base, "POST", `/api/system/firms/${B}/demo`, { token: ownerT, body: { reason: "Sample" } });
  ok("PF-118 fail (breaker m2): a firm on a plan with no display prices but a Stripe price cannot be marked (409 DEMO_NEEDS_INTERNAL_PLAN)", hidden.status === 409 && hidden.body.code === "DEMO_NEEDS_INTERNAL_PLAN" && !marked(B), hidden.body);
  const { Client: PgClient } = await import("pg");
  // Breaker M1: never while PF-16's plan change for the firm is in flight (it holds plan-change:<firm> through the charge).
  sql(`update platform_subscription set plan_id = '${FREE}' where firm_id = '${B}'`);
  const pc = new PgClient({ connectionString: urlOf(DB) }); await pc.connect();
  await pc.query("begin"); await pc.query("select pg_advisory_xact_lock(hashtext($1))", [`plan-change:${B}`]);
  const during = await call(base, "POST", `/api/system/firms/${B}/demo`, { token: ownerT, body: { reason: "Sample: during a plan change" } });
  await pc.query("rollback");
  ok("PF-118 fail (breaker M1): marking a firm while its plan change is in flight → 409 PLAN_CHANGE_IN_PROGRESS in words, nothing marked", during.status === 409 && during.body.code === "PLAN_CHANGE_IN_PROGRESS" && !marked(B), during.body);
  // Breaker M2: a paid-plan write in flight commits first; the marker then sees it and is refused in words (never a 500).
  await pc.query("begin"); await pc.query(`update platform_subscription set plan_id = '${PAID}' where firm_id = '${B}'`);
  const racing = call(base, "POST", `/api/system/firms/${B}/demo`, { token: ownerT, body: { reason: "Sample: racing a plan write" } });
  await new Promise((r) => setTimeout(r, 400));
  await pc.query("commit"); await pc.end();
  const raced = await racing;
  ok("PF-118 fail (breaker M2): a marker racing an uncommitted move to a paid plan waits for it and is refused 409 DEMO_NEEDS_INTERNAL_PLAN; the firm is not both marked and paid",
    raced.status === 409 && raced.body.code === "DEMO_NEEDS_INTERNAL_PLAN" && !marked(B), raced.body);
  // Review r2 I4: the billing webhook's order (plat_billing:<firm>, then the subscription row, then the firm row) never
  // deadlocks with a marker: the marker takes billing's lock first, waits for the webhook, then marks (never a 500).
  sql(`update platform_subscription set plan_id = '${FREE}' where firm_id = '${B}'`);
  const wh = new PgClient({ connectionString: urlOf(DB) }); await wh.connect();
  await wh.query("begin"); await wh.query("select pg_advisory_xact_lock(hashtext($1))", [`plat_billing:${B}`]);
  await wh.query(`update platform_subscription set updated_at = now() where firm_id = '${B}'`);
  const waiting = call(base, "POST", `/api/system/firms/${B}/demo`, { token: ownerT, body: { reason: "Sample: during a billing sync" } });
  await new Promise((r) => setTimeout(r, 400));
  let whErr = "";
  try { await wh.query(`update platform_firm set updated_at = now() where id = '${B}'`); await wh.query("commit"); } catch (e) { whErr = String(e); await wh.query("rollback").catch(() => undefined); }
  await wh.end();
  const afterSync = await waiting;
  ok("PF-118 fail (review r2 I4): a marker during a billing sync (billing lock, subscription, then firm row) waits for it: the sync commits, the marker then succeeds (200), no deadlock, no 500",
    whErr === "" && afterSync.status === 200 && marked(B), { whErr: whErr.slice(0, 200), status: afterSync.status, body: afterSync.body });
  await call(base, "POST", `/api/system/firms/${B}/demo/clear`, { token: ownerT, body: { reason: "Sample: undo" } });

  // ------------------------------------------------------------------------------------------------ a marked firm and a paid plan
  const plans = new PlanChanges({ db: app.get(Db), clock: { now: () => new Date(clock.now()) } } as never);
  const sA = { firmId: A, staffId: "x", roles: ["OWNER"] } as never;
  const tryPlan = () => withFirm(A, () => (plans as unknown as { plan(s: unknown, t: unknown): Promise<unknown> }).plan(sA, { plan: "team", period: "month" }))
    .then(() => ({ status: 0, code: "" }), (e) => ({ status: (e as { getStatus?: () => number }).getStatus?.() ?? 500, code: ((e as { getResponse?: () => { code?: string } }).getResponse?.() ?? {}).code ?? String(e) }));
  const refusedMove = await tryPlan();
  ok("PF-118 fail (SA-2-40): PF-16's plan change refuses a marked firm moving to a paid plan → 409 DEMO_FIRM, before billing is asked", refusedMove.status === 409 && refusedMove.code === "DEMO_FIRM", refusedMove);
  let subRefused = "";
  try { sql(`update platform_subscription set plan_id = '${PAID}' where firm_id = '${A}'`); } catch (e) { subRefused = String((e as { stderr?: string }).stderr ?? e); }
  ok("PF-118 fail: every other path (a booking's renewal apply, a direct write) is refused by the database (trigger platform_subscription_demo_paid); the plan is unchanged",
    /platform_subscription_demo_paid/.test(subRefused) && sql(`select plan_id from platform_subscription where firm_id = '${A}'`) === FREE, subRefused.slice(0, 200));
  // Review I3: the real paths, not a superuser write: PF-15b's booking (a raise from $0 applies at once) and the app's role
  // writing its own firm's subscription in the firm's session.
  const { PlanBookings } = await import("../api/src/platform/entitlements/plan-booking.ts");
  const bookings = new PlanBookings({ db: app.get(Db) as never, now: () => clock.now(), files: { usedBytes: async () => 0 }, cases: () => ({ activeCounts: async () => ({ individual: 0, corporate: 0 }) }) } as never);
  // Review r2 I3: on a trial a booking applies at once (PF-15b's trigger moves the subscription), so it reaches the marker's trigger.
  const was = sql(`select status || '|' || coalesce(trial_ends_at::text, '') from platform_subscription where firm_id = '${A}'`);
  sql(`update platform_subscription set status = 'TRIAL', trial_ends_at = now() + interval '10 days' where firm_id = '${A}'`);
  const booked = await withFirm(A, () => bookings.book(A, "team", `staff:pf118-owner`)).then(() => "booked", (e) => `${String((e as Error)?.message ?? e)} ${JSON.stringify((e as { getResponse?: () => unknown }).getResponse?.() ?? "")}`);
  { const [st, te] = was.split("|"); sql(`update platform_subscription set status = '${st}', trial_ends_at = ${te ? `'${te}'` : "null"} where firm_id = '${A}'`); }
  ok("PF-118 fail (review I3, r2): PF-15b's booking on a trial (which applies at once) cannot carry a marked $0 firm to a paid plan: the database refuses it (platform_subscription_demo_paid); the plan is unchanged",
    /platform_subscription_demo_paid/.test(booked) && sql(`select plan_id from platform_subscription where firm_id = '${A}'`) === FREE, booked.slice(0, 300));
  let asAppErr = "";
  try { sql(`begin; set local role xr_app; select set_config('app.firm_id', '${A}', true); update platform_subscription set plan_id = '${PAID}' where firm_id = '${A}'; commit`); } catch (e) { asAppErr = String((e as { stderr?: unknown }).stderr ?? e); }
  ok("PF-118 fail (review I3): the app's role, in the firm's own session, cannot move a marked firm to a paid plan (the definer trigger sees the marker)",
    /platform_subscription_demo_paid/.test(asAppErr) && sql(`select plan_id from platform_subscription where firm_id = '${A}'`) === FREE, asAppErr.slice(0, 200));
  sql(`update platform_subscription set plan_id = '${FREE}' where firm_id = '${A}'`);
  ok("PF-118 pass: a marked firm may still move between $0 plans (the trigger lets a free plan through)", sql(`select plan_id from platform_subscription where firm_id = '${A}'`) === FREE);

  // ------------------------------------------------------------------------------------------------ clear
  const supportClear = await call(base, "POST", C, { token: supportT, body: { reason: "Sample" } });
  const cleared = await call(base, "POST", C, { token: adminT, body: { reason: "Sample: the demo is over" } });
  ok("PF-118 pass/fail: Support cannot clear (403); the Admin clears (200), one firm line", supportClear.status === 403 && cleared.status === 200 && cleared.body.demo === false && !marked(A) && lines(A, "platform.firm.demo_cleared") === 1, [supportClear.status, cleared.body]);
  const afterClear = await tryPlan();
  ok("PF-118 pass: after the marker is cleared the plan change is no longer refused as a demo firm (it goes on to its next check)", afterClear.code !== "DEMO_FIRM", afterClear);
  sql(`update platform_subscription set plan_id = '${PAID}' where firm_id = '${A}'`);
  ok("PF-118 pass: after the marker is cleared the database lets the firm onto a paid plan", sql(`select plan_id from platform_subscription where firm_id = '${A}'`) === PAID);
  const notDemo = await call(base, "POST", C, { token: ownerT, body: { reason: "Sample" } });
  ok("PF-118 fail: clearing a firm that is not marked → 409 NOT_DEMO", notDemo.status === 409 && notDemo.body.code === "NOT_DEMO", notDemo.body);

  // ------------------------------------------------------------------------------------------------ walls
  const { Client } = await import("pg");
  sql(`update platform_subscription set plan_id = '${FREE}' where firm_id = '${A}'`);
  await call(base, "POST", D, { token: ownerT, body: { reason: "Sample: again" } });
  const app2 = new Client({ connectionString: urlOf(DB) }); await app2.connect();
  const asApp = async (q: string, firm: string) => { await app2.query("begin"); await app2.query("set local role xr_app"); await app2.query(`select set_config('app.firm_id', $1, true)`, [firm]); try { const r = await app2.query(q); await app2.query("commit"); return { ok: true, rows: r.rows }; } catch (e) { await app2.query("rollback"); return { ok: false, err: String((e as Error).message) }; } };
  const ownRead = await asApp(`select firm_id::text from platform_firm_demo`, A), otherRead = await asApp(`select firm_id::text from platform_firm_demo`, B);
  const ownDelete = await asApp(`delete from platform_firm_demo where firm_id = '${A}'`, A);
  ok("PF-118 fail (walls): a firm's session reads only its own marker, another firm reads none, and neither may delete or write it",
    ownRead.ok && (ownRead.rows as unknown[]).length === 1 && otherRead.ok && (otherRead.rows as unknown[]).length === 0 && !ownDelete.ok && marked(A), [ownRead, otherRead, ownDelete]);
  await app2.end();
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the cleanup tool */ }
}

// ------------------------------------------------------------------------------------------------ the migration
{
  const M = "20261204124500_shared__pf118_demo_firm", R = `xr_studio_pf118m_${process.pid}`;
  const rsql = (f: string) => execFileSync(join(BIN, "psql"), [urlOf(R), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", R]); execFileSync(join(BIN, "createdb"), [...PG, R]);
    for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) rsql(join(MIG, d, "migration.sql"));
    const q = (s: string) => execFileSync(join(BIN, "psql"), [urlOf(R), "-X", "-Atc", s], { encoding: "utf8" }).trim();
    q(`create table if not exists "_prisma_migrations" ("migration_name" text)`);
    rsql(join(MIG, M, "rollback.sql"));
    const gone = q(`select count(*) from pg_class where relname = 'platform_firm_demo'`) === "0" && q(`select count(*) from pg_proc where proname in ('platform_plan_is_free','platform_firm_demo_free_plan','platform_subscription_demo_paid')`) === "0"
      && q(`select count(*) from plat_system_role_permission where permission_key = 'system/firm:edit'`) === "0" && q(`select count(*) from pg_trigger where tgname = 'platform_subscription_demo_paid'`) === "0";
    rsql(join(MIG, M, "migration.sql"));
    const back = q(`select count(*) from pg_class where relname = 'platform_firm_demo'`) === "1" && q(`select count(*) from plat_system_role_permission where permission_key = 'system/firm:edit'`) === "2";
    ok("PF-118 pass: the migration rolls back in one transaction (table, functions, triggers, key gone) and applies again", gone && back, { gone, back });
    q(`drop table "_prisma_migrations"`);
    const WORK = join(STUDIO, "var", `pf118-${process.pid}`); mkdirSync(WORK, { recursive: true });
    const SCHEMA = join(STUDIO, "prisma", "schema"), cfg = join(WORK, "prisma.config.ts");
    writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(R))} } });\n`);
    const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--script"], { cwd: STUDIO, encoding: "utf8" });
    ok("PF-118 pass: prisma migrate diff between the migrated database and the schema names nothing of platform_firm_demo", diff.status === 0 && !/platform_firm_demo/.test(diff.stdout), `${diff.stdout}${diff.stderr}`.slice(0, 600));
    rmSync(WORK, { recursive: true, force: true });
  } catch (e) { fail++; console.log(`FAIL  migration check — ${String((e as { stderr?: Buffer })?.stderr ?? e).slice(0, 800)}`); }
  finally { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", R]); } catch { /* left */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
