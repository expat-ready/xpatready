// HUMAN-REVIEW-1 (R1.85; GJ8, QA-1073; Program Charter V2 :27, :430): a person's request for a human review of an
// automated result is logged in the register of requests made to ExpatReady (PF-21b part 3), worked like the other
// requests, and closed with the reviewer's outcome. Each line a pass or a fail: logging (kind and reference required on a
// Human review, refused on the other types), the key (403), completing (the outcome required, then shown), the daily
// check, the erasure definers (DELETION only), the database's own rules, the migration on empty and demo-data copies and
// its rollback.sql. Legal reading Unconfirmed: no counsel. One process, scratch databases (dropped at the end), no model
// call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf21b_human_review.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAlerts } from "../ports/alert.ts";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261213140000_platform-register__human_review";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_hr1_${process.pid}`, EMPTY = `xr_studio_hr1_empty_${process.pid}`, DEMO = `xr_studio_hr1_demo_${process.pid}`;
const WORK = join(STUDIO, "var", `hr1-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const errOf = (f: () => unknown) => { try { f(); return ""; } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e); } };
const refusedBySql = (q: string, like: RegExp) => like.test(errOf(() => sql(q)));

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };
const DAY = 86_400_000;
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other register checks
type Res = { status: number; body: any };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "hr1-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body: Res["body"] = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body };
};

// ------------------------------------------------------------------------------------------- the scratch databases
for (const d of [DB, EMPTY, DEMO]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]); execFileSync(join(BIN, "createdb"), [...PG, d]); }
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
const { DataRequests, DATA_REQUEST_ALERTS } = await import("../api/src/platform/register/requests/service.ts");
const feature = (await import("../api/src/features/platform-register-requests.ts")).default;
const web = await import("../web/src/modules/system/privacy/requests.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------------ the test app
  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-13T14:00:00Z"); override now() { return this.t; } })();
  const alerts = fakeAlerts();
  const firmLocal = new LocalIdentity("hr1-firm-standin-key-0123456789abcdefgh", () => clock.now());
  const systemLocal = new SystemLocalIdentity("hr1-system-standin-key-0123456789abcdef", () => clock.now());
  const stubJobs = { handle: async () => undefined, recurring: async () => undefined };
  const { PlatformJobs } = await import("../api/src/platform/jobs/platform-jobs.ts");
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: DATA_REQUEST_ALERTS, useValue: alerts }, { provide: PlatformJobs, useValue: stubJobs }, ...feature.providers] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const svc = app.get(DataRequests);
  await seedSampleFirms(owner);
  const person = async (name: string, roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.hr1@expatready.example`, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await person("Owner", ["platform-owner"]), SUPPORT = await person("Support", ["platform-support"]);
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const ownerT = await tokenOf(OWNER), supportT = await tokenOf(SUPPORT);
  const sampleFirm = sql(`select id from platform_firm where key = 'sample-firm'`);
  const P = "/api/system/register/requests", S = `${P}/:id/status`;
  const count = () => Number(sql(`select count(*) from plat_data_request`));
  const lines = (outcome: string, route: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and route = '${route}'`));
  const kinds = (id: string) => sql(`select string_agg(kind::text, ',' order by seq) from plat_data_request_event where request_id = '${id}'`);
  const today = () => dayOf(clock.t);
  const base0 = { requester: "Sample Requester", requesterEmail: "requester.hr1@example.com", receivedOn: today() };
  const review = { kind: "ASSESSMENT_RESULT", ref: "Sample case C-1042, eligibility score" };
  const hr = { ...base0, type: "HUMAN_REVIEW", review };

  // ------------------------------------------------------------------------------------------------- logging
  const logged = await call(base, "POST", P, { token: ownerT, body: hr });
  const id = logged.body.id as string;
  const listed = await call(base, "GET", P, { token: ownerT });
  const mine = listed.body.requests?.find((r: { id: string }) => r.id === id);
  ok("HUMAN-REVIEW-1 pass: staff with system/compliance:dsr-manage log a Human review (kind ASSESSMENT_RESULT and a reference) → 201, PENDING, target = received + 30 days, one RECEIVED step; listed as \"Human review\"",
    logged.status === 201 && logged.body.type === "HUMAN_REVIEW" && logged.body.status === "PENDING" && logged.body.targetDate === dayOf(clock.t + 30 * DAY)
    && logged.body.review?.kind === "ASSESSMENT_RESULT" && logged.body.review?.ref === review.ref && logged.body.review?.outcome === null && kinds(id) === "RECEIVED"
    && mine && web.TYPE_WORDS[web.RequestList.parse(listed.body).requests.find((r) => r.id === id)!.type] === "Human review", { logged: logged.body, mine });
  const before = count();
  const refused = await Promise.all([
    { ...base0, type: "HUMAN_REVIEW" }, { ...hr, review: { ref: review.ref } }, { ...hr, review: { kind: "ASSESSMENT_RESULT" } }, { ...hr, review: { kind: "ASSESSMENT_RESULT", ref: "   " } },
    { ...hr, review: { kind: "SOMETHING_ELSE", ref: "x" } }, { ...hr, review: { ...review, ref: "x".repeat(201) } },
    // Breaker m1-m3: only invisible marks, a line break or tab, a broken character.
    { ...hr, review: { ...review, ref: "\u200b" } }, { ...hr, review: { ...review, ref: "\u2060\ufeff" } }, { ...hr, review: { ...review, ref: "line1\nline2" } },
    { ...hr, review: { ...review, ref: "a\tb" } }, { ...hr, review: { ...review, ref: "\ud83d\ud83d" } },
  ].map((b) => call(base, "POST", P, { token: ownerT, body: b })));
  ok("HUMAN-REVIEW-1 fail: a Human review without the kind or the reference (none, kind only, reference only, a blank one, an unknown kind, over 200 characters, only invisible marks, a line break, a tab, a broken character) → 422 with words on the field, nothing written",
    refused.every((r) => r.status === 422 && r.body.code === "DATA_REQUEST_FIELDS" && Object.keys(r.body.fields ?? {}).some((k) => k.startsWith("review")) && Object.values(r.body.fields).every((w) => typeof w === "string" && (w as string).length > 5)) && count() === before,
    refused.map((r) => [r.status, r.body.fields]));
  const onAccess = await call(base, "POST", P, { token: ownerT, body: { ...base0, type: "ACCESS", review } });
  ok("HUMAN-REVIEW-1 fail: a kind and reference on an ACCESS request → 422 \"Only a Human review names a result to review.\", nothing written",
    onAccess.status === 422 && onAccess.body.fields?.review === "Only a Human review names a result to review." && count() === before, onAccess);
  const access = await call(base, "POST", P, { token: ownerT, body: { ...base0, type: "ACCESS" } });
  ok("HUMAN-REVIEW-1 pass: an ACCESS request is logged as before, with no review facts", access.status === 201 && access.body.review === null, access.body);
  const noKey = await call(base, "POST", P, { token: supportT, body: hr }), noKeyMove = await call(base, "POST", `${P}/${id}/status`, { token: supportT, body: { status: "IN_PROGRESS" } });
  ok("HUMAN-REVIEW-1 fail: without the key (our Support) → 403 to log and to move; nothing written", noKey.status === 403 && noKeyMove.status === 403 && count() === before + 1 && kinds(id) === "RECEIVED", { noKey, noKeyMove });

  // ------------------------------------------------------------------------------------------------- completing
  const start = await call(base, "POST", `${P}/${id}/status`, { token: ownerT, body: { status: "IN_PROGRESS" } });
  const refusedBefore = lines("REFUSED", S);
  const noOutcome = await call(base, "POST", `${P}/${id}/status`, { token: ownerT, body: { status: "COMPLETED", actionsTaken: "Sample: a reviewer re-checked the score" } });
  ok("HUMAN-REVIEW-1 fail: moving it to COMPLETED without an outcome → 422 \"Say whether the result was kept or changed.\", status unchanged (IN_PROGRESS), no step, a REFUSED line",
    start.status === 200 && noOutcome.status === 422 && noOutcome.body.fields?.outcome === "Say whether the result was kept or changed." && sql(`select status from plat_data_request where id = '${id}'`) === "IN_PROGRESS"
    && kinds(id) === "RECEIVED,STATUS_CHANGED" && lines("REFUSED", S) === refusedBefore + 1, noOutcome);
  const outcomeEarly = await call(base, "POST", `${P}/${id}/status`, { token: ownerT, body: { status: "HELD", outcome: "KEPT" } });
  const accessOutcome = await call(base, "POST", `${P}/${access.body.id}/status`, { token: ownerT, body: { status: "COMPLETED", actionsTaken: "Sample: sent the records", outcome: "KEPT" } });
  ok("HUMAN-REVIEW-1 fail: an outcome on a move that does not complete, or on an ACCESS request → 422, nothing changed",
    outcomeEarly.status === 422 && accessOutcome.status === 422 && accessOutcome.body.fields?.outcome && sql(`select status from plat_data_request where id = '${access.body.id}'`) === "PENDING"
    && sql(`select status from plat_data_request where id = '${id}'`) === "IN_PROGRESS", { outcomeEarly, accessOutcome });
  const allowedBefore = lines("ALLOWED", S);
  const done = await call(base, "POST", `${P}/${id}/status`, { token: ownerT, body: { status: "COMPLETED", outcome: "CHANGED", actionsTaken: "Sample: a reviewer re-checked the score and corrected it on the assessment" } });
  const read = await call(base, "GET", `${P}/${id}`, { token: ownerT });
  const shown = web.RequestOne.parse(read.body);
  ok("HUMAN-REVIEW-1 pass: with CHANGED and actions taken → 200, COMPLETED, one STATUS_CHANGED step and one audit line (naming the outcome); the request page's words read \"Changed\"",
    done.status === 200 && done.body.status === "COMPLETED" && done.body.review?.outcome === "CHANGED" && done.body.actionsTaken?.startsWith("Sample: a reviewer")
    && kinds(id) === "RECEIVED,STATUS_CHANGED,STATUS_CHANGED" && lines("ALLOWED", S) === allowedBefore + 1
    && sql(`select target->>'outcome' from plat_system_audit where outcome = 'ALLOWED' and route = '${S}' order by at desc limit 1`) === "CHANGED"
    && shown.review?.outcome === "CHANGED" && web.REVIEW_OUTCOME_WORDS[shown.review.outcome] === "Changed" && web.REVIEW_KIND_WORDS[shown.review.kind] === "An assessment's result or score", { done: done.body, read: read.body });
  const afterDone = await call(base, "POST", `${P}/${id}/status`, { token: ownerT, body: { status: "HELD" } });
  ok("HUMAN-REVIEW-1 fail: a completed Human review never moves again (409)", afterDone.status === 409, afterDone);
  const ai = await call(base, "POST", P, { token: ownerT, body: { ...hr, review: { kind: "AI_READ_VALUE", ref: "Sample case C-1042, passport expiry read by the AI assist" } } });
  const aiDone = await call(base, "POST", `${P}/${ai.body.id}/status`, { token: ownerT, body: { status: "COMPLETED", outcome: "KEPT", actionsTaken: "Sample: the value matched the document" } });
  ok("HUMAN-REVIEW-1 pass: a Human review of an AI-read value completes as Kept straight from PENDING", ai.status === 201 && aiDone.status === 200 && aiDone.body.review?.outcome === "KEPT" && aiDone.body.review?.kind === "AI_READ_VALUE", aiDone.body);

  // ------------------------------------------------------------------------------------------------- the daily check
  const late = await call(base, "POST", P, { token: ownerT, body: { ...hr, requesterEmail: "late.hr1@example.com", receivedOn: dayOf(clock.t - 3 * DAY) } });
  clock.t += 31 * DAY;
  const swept = await svc.sweep();
  ok("HUMAN-REVIEW-1 pass: the daily check marks an overdue Human review OVERDUE with one alert, as for the other types",
    swept.overdue.includes(late.body.id) && sql(`select status from plat_data_request where id = '${late.body.id}'`) === "OVERDUE"
    && kinds(late.body.id).endsWith("STATUS_CHANGED,OVERDUE_ALERTED") && alerts.raised.filter((a) => a.detail.entityKey === late.body.id && a.detail.rule === "NFR5-14.overdue").length === 1, { swept, k: kinds(late.body.id) });
  await svc.sweep();
  ok("HUMAN-REVIEW-1 fail: a second run raises nothing more for it", alerts.raised.filter((a) => a.detail.entityKey === late.body.id && a.detail.rule === "NFR5-14.overdue").length === 1);

  // ------------------------------------------------------------------------------------------------- never erased
  const lid = late.body.id as string;
  const approve = sql(`select plat_data_request_erasure_approve('${lid}', '${dayOf(clock.t + 7 * DAY)}', 'staff:${OWNER}')`);
  ok("HUMAN-REVIEW-1 fail: the erasure approval on a Human review → refused (NOT_DELETION), no ERASURE_* step, nothing scheduled",
    approve === "NOT_DELETION" && !/ERASURE_/.test(kinds(lid)) && sql(`select coalesce(erase_on::text, 'none') from plat_data_request where id = '${lid}'`) === "none", { approve, k: kinds(lid) });

  // ------------------------------------------------------------------------------------------------- the database
  const ins = (cols: string, vals: string) => `insert into plat_data_request (id, type, requester_name, requester_email, received_on, target_date, recorded_by${cols}) values (gen_random_uuid(), ${vals}, 'S', 's@example.com', '2026-01-01', '2026-01-31', 'staff:x')`
    .replace(/values \(gen_random_uuid\(\), (.*?), 'S', 's@example.com', '2026-01-01', '2026-01-31', 'staff:x'\)/, (_m, v: string) => { const [t, ...rest] = v.split(" | "); return `values (gen_random_uuid(), ${t}, 'S', 's@example.com', '2026-01-01', '2026-01-31', 'staff:x'${rest.length ? `, ${rest.join(", ")}` : ""})`; });
  ok("HUMAN-REVIEW-1 fail: straight into the table, a bad kind, a Human review with no kind or reference, a kind on an ACCESS request, a blank (tab-only) or two-line reference are refused by the database",
    refusedBySql(ins(", review_subject_kind, review_subject_ref", "'HUMAN_REVIEW' | 'SOMETHING' | 'r'"), /invalid input value for enum/)
    && refusedBySql(ins("", "'HUMAN_REVIEW'"), /plat_data_request_review_set/)
    && refusedBySql(ins(", review_subject_kind, review_subject_ref", "'ACCESS' | 'ASSESSMENT_RESULT' | 'r'"), /plat_data_request_review_set/)
    && refusedBySql(ins(", review_subject_kind, review_subject_ref", "'HUMAN_REVIEW' | 'ASSESSMENT_RESULT' | E' \\t '"), /plat_data_request_review_set/)
    && refusedBySql(ins(", review_subject_kind, review_subject_ref", "'HUMAN_REVIEW' | 'ASSESSMENT_RESULT' | E'a\\nb'"), /plat_data_request_review_set/));
  ok("HUMAN-REVIEW-1 fail: a Human review COMPLETED with no outcome (the earlier 6-argument move, or an UPDATE) is refused by the database; an outcome on an open one too",
    refusedBySql(`select plat_data_request_move('${lid}', 'COMPLETED', 'Sample: done', null, 'staff:x', '2026-12-13')`, /plat_data_request_review_set/)
    && refusedBySql(`update plat_data_request set status = 'COMPLETED', completed_on = '2026-12-13', actions_taken = 'x' where id = '${lid}'`, /plat_data_request_review_set/)
    && refusedBySql(`update plat_data_request set review_outcome = 'KEPT' where id = '${lid}'`, /plat_data_request_review_set/)
    && sql(`select status from plat_data_request where id = '${lid}'`) === "OVERDUE");
  ok("HUMAN-REVIEW-1 fail: what a Human review is about never changes; the earlier 8-argument log cannot write a Human review without its facts",
    refusedBySql(`update plat_data_request set review_subject_ref = 'other' where id = '${lid}'`, /never changes/)
    && refusedBySql(`select plat_data_request_log('HUMAN_REVIEW', 'S', 's@example.com', '2026-01-01', '2026-01-31', null, null, 'staff:x')`, /plat_data_request_review_set/));
  ok("HUMAN-REVIEW-1 fail (walls): the new definers are refused inside a firm's session",
    [`select plat_data_request_reviews(array['${lid}'::uuid])`, `select plat_data_request_log('HUMAN_REVIEW', 'S', 's@example.com', '2026-01-01', '2026-01-31', null, null, 'staff:x', 'AI_READ_VALUE', 'r')`,
     `select plat_data_request_move('${lid}', 'COMPLETED', 'x', null, 'staff:x', '2026-12-13', 'KEPT')`]
      .every((q) => /only ExpatReady's own staff/.test(errOf(() => sql(`begin; select set_config('app.firm_id', '${sampleFirm}', true); ${q}; commit`, "xr_app")))));

  // ------------------------------------------------------------------------------------------------- the migration
  const prior = all.filter((d) => d < NEW);
  // Newest when it landed (P-600); a later folder (CS-98b's 20261213140100, …) must not break it, so only its own stamp and its place after main's then-newest are checked (as check_cs98a does: "never assuming it is the newest").
  ok(`HUMAN-REVIEW-1: the migration's stamp is its own and after main's newest when it landed (P-600; newest before: ${prior.at(-1)})`, all.includes(NEW) && prior.includes("20261213010100_shared__qa1076_door_children") && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const d of prior) { psqlFile(EMPTY, join(MIG, d, "migration.sql")); psqlFile(DEMO, join(MIG, d, "migration.sql")); }
  const demo = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DEMO), options: "-c TimeZone=UTC" }) });
  try { await seedSampleFirms(demo); } finally { await demo.$disconnect(); }
  sqlOn(DEMO, `select plat_data_request_log('ACCESS', 'Sample Demo', 'demo@example.com', '2026-12-01', '2026-12-31', null, null, 'seed:demo')`);
  const typesOf = (d: string) => sqlOn(d, `select string_agg(enumlabel, ',' order by enumsortorder) from pg_enum where enumtypid = '"PlatDataRequestType"'::regtype`);
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql")); psqlFile(DEMO, join(MIG, NEW, "migration.sql"));
  ok("HUMAN-REVIEW-1 pass: the migration applies on an empty copy and on a demo-data copy (its request kept, readable as before); four types; the three new definers xr_wall_reader's",
    typesOf(EMPTY) === "ACCESS,CORRECTION,DELETION,HUMAN_REVIEW" && typesOf(DEMO) === typesOf(EMPTY)
    && sqlOn(DEMO, `select count(*) from plat_data_request_list(null, null, null, 10)`) === "1"
    && sqlOn(EMPTY, `select count(*) from pg_proc p where p.proname in ('plat_data_request_log', 'plat_data_request_move', 'plat_data_request_reviews') and p.prosecdef and pg_get_userbyid(p.proowner) = 'xr_wall_reader'`) === "5");
  sqlOn(EMPTY, `create table if not exists _prisma_migrations (migration_name text); insert into _prisma_migrations values ('${NEW}'), ('kept')`);   // Prisma's ledger, as a deploy leaves it
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql")); psqlFile(DEMO, join(MIG, NEW, "rollback.sql"));
  ok("HUMAN-REVIEW-1 pass: rollback.sql restores the three-type enum and drops the columns and the new definers (empty and demo copies), and this folder's row of _prisma_migrations (breaker m6); the demo request kept",
    typesOf(EMPTY) === "ACCESS,CORRECTION,DELETION" && typesOf(DEMO) === typesOf(EMPTY) && sqlOn(DEMO, `select count(*) from plat_data_request_list(null, null, null, 10)`) === "1"
    && sqlOn(EMPTY, `select count(*) from information_schema.columns where table_name = 'plat_data_request' and column_name like 'review%'`) === "0"
    && sqlOn(EMPTY, `select count(*) from pg_proc where proname = 'plat_data_request_reviews'`) === "0"
    && sqlOn(EMPTY, `select string_agg(migration_name, ',') from _prisma_migrations`) === "kept");
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const rb = errOf(() => psqlFile(DB, join(MIG, NEW, "rollback.sql")));
  ok("HUMAN-REVIEW-1 fail: rollback.sql stops in words where a Human review is logged, and changes nothing; the migration applies again after a rollback",
    /Rollback stopped: \d+ human review request\(s\) are on the register/.test(rb) && typesOf(DB) === "ACCESS,CORRECTION,DELETION,HUMAN_REVIEW" && typesOf(EMPTY) === "ACCESS,CORRECTION,DELETION,HUMAN_REVIEW", rb.slice(0, 300));
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(DB))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("HUMAN-REVIEW-1 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 800));
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  rmSync(WORK, { recursive: true, force: true });
  for (const d of [DB, EMPTY, DEMO]) { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); } catch { /* left for the cleanup tool */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
