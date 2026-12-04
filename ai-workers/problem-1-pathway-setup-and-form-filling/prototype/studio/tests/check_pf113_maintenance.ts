// PF-113 part 1 (R1.113; BACKLOG PF-113; SA-12-20, SA-12-22, SA-12-25; P-842): platform-wide maintenance mode, schema and
// runtime. Each rule a pass and a fail: MM1 off, a firm and a portal route answer as usual; on, both answer 503
// MAINTENANCE_MODE with both messages and the end, Retry-After when an end is set. MM2 on, /api/system/me, /api/health and
// /api/health/ready still answer. MM3 on without the French message, without a reason, or with an end in the past → 422
// naming the field, state unchanged. MM4 a staff member without the key → 403, audited, state unchanged. MM5 each change one
// audit line with before, after and reason, and one email to each active Platform Owner (none to an inactive one). MM6 the
// guard sees a change within 5 seconds (fake clock on the cache); a failed read keeps the last value. MM7 after the
// migration only the Platform Owner holds system/maintenance-mode:toggle; after the rollback no role does. MM8 the
// migration applies and rolls back, right after itself, and the schema matches. Part 1b (Lead 6's ruling on Copilot's
// review of #4657): MM9 a hung read is cancelled by the database (statement_timeout) and frees its connection before the
// next try; MM10 every timestamp in the facts is finite (the database refuses infinity and -infinity) and the read path
// reads a non-finite end as none, never a throw. Scratch databases, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf113_maintenance.ts
import "reflect-metadata";
import { Controller, Get, Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAlerts } from "../ports/alert.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { FakeClock } from "../ports/clock.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261202233700_shared__pf113_maintenance", FINITE = "20261203060000_shared__pf113_finite_times";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf113_${process.pid}`, EMPTY = `xr_studio_pf113_empty_${process.pid}`, BACK = `xr_studio_pf113_back_${process.pid}`;
const WORK = join(STUDIO, "var", `pf113-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const refusedBySql = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
const refusedAsApp = (firm: string | null, q: string, like: RegExp) => refusedBySql(`begin; select set_config('app.firm_id', '${firm ?? ""}', true); ${q}; commit`, like, "xr_app");

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };
type Res = { status: number; body: unknown; retryAfter: string | null };
/** A value inside an answer's JSON, by a dotted path ("fields.messageFr", "history.0.on"). */
const at = (v: unknown, path: string): unknown => path.split(".").reduce<unknown>((o, k) => (o !== null && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), v);
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf113-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: unknown = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body, retryAfter: r.headers.get("retry-after") };
};

for (const d of [DB, EMPTY, BACK]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]); execFileSync(join(BIN, "createdb"), [...PG, d]); }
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
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalController } = await import("../api/src/platform/client-identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const { HealthController, HealthService } = await import("../api/src/health.ts");
const { LiveReadyController, Readiness } = await import("../api/src/platform/observability/health.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const { localEmail } = await import("../api/src/platform/messages/channels/email/local.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
const { Messages } = await import("../api/src/platform/messages/send/messages.ts");
const { MESSAGE_PORT } = await import("../api/src/features/platform-messages.ts");
const feature = (await import("../api/src/features/platform-maintenance.ts")).default;
const { MaintenanceGuard, closedDuringMaintenance, maintenanceAnswer, maintenanceGuard, UNKNOWN_RETRY_S } = await import("../api/src/platform/maintenance/guard.ts");
const { MaintenanceCache, PlatMaintenance, OFF, UNKNOWN, OUT_FORGET_MS, READ_STATEMENT_MS, READ_TIMEOUT_MS, REFRESH_MS, TOGGLE_KEY, finiteDate, readMaintenance } = await import("../api/src/platform/maintenance/state.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------- the test app
  // The real guards in main.ts's order (core.ts's, PF-4p's, PF-4's, then this row's, then PF-4s's), the real health routes,
  // and a firm-side case read guarded by core.ts as before.
  @Controller("api/runtime-probe") class ProbeController { @Get() read() { return { ok: true }; } }
  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-02T09:00:00Z"); override now() { return this.t; } })();
  const KEY = "pf113-shared-standin-key-0123456789abcdef";
  const firmLocal = new LocalIdentity(KEY, () => clock.now()), clientLocal = new ClientLocalIdentity(KEY, () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf113-system-standin-key-0123456789abc", () => clock.now());
  const files = new LocalFiles(join(WORK, "files")), jobs = fakeJobs(new FakeClock(new Date()));
  const realMessages = new Messages({ db: owner as never, consent: new ConsentStore(auditEvent, new FakeClock(new Date())), files, jobs, alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]) });
  // Review f-ba551dab: a switch to make every notice's write fail (the file store down, an address refused), the rest real.
  const noticeFails = { on: false };
  const messages = new Proxy(realMessages, { get: (t, k) => k === "send" && noticeFails.on ? () => Promise.reject(new Error("file store down")) : ((v) => typeof v === "function" ? v.bind(t) : v)(Reflect.get(t, k)) });
  @Module({ controllers: [ProbeController, HealthController, LiveReadyController, PlatformIdentityController, PortalController, SystemIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, HealthService, Readiness,
      { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard },
      { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      ...feature.providers, { provide: PlatformClock, useValue: clock }, { provide: MESSAGE_PORT, useValue: messages },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  ok("PF-113 pass: the feature registers the maintenance guard (installed on the HTTP server before every Nest guard) and the console's controller; main.ts is not needed, and it is no APP_GUARD (which would run after main.ts's and the earlier features' guards)",
    (feature.providers as unknown[]).includes(MaintenanceGuard) && !(feature.providers as unknown[]).some((p) => (p as { provide?: unknown }).provide === APP_GUARD) && feature.controllers.length === 1);
  await seedSampleFirms(owner);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), PA = randomUUID(), UA = randomUUID();
  sql(`set session_replication_role = replica;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${PA}', '${FA}', 'Client', 'A', 'client.a@example.test', 'seed:pf113', now());
    insert into platform_client_account (id, firm_id, person_id, email, status) values ('${UA}', '${FA}', '${PA}', 'client.a@example.test', 'ACTIVE');`);
  const staff = async (name: string, roles: string[], status: "ACTIVE" | "DEACTIVATED" = "ACTIVE") => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.pf113@expatready.example`, displayName: `Sample ${name}`, status, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await staff("Owner", ["platform-owner"]), OWNER2 = await staff("OwnerTwo", ["platform-owner", "platform-auditor"]), SUPPORT = await staff("Support", ["platform-support"]), ADMIN = await staff("Admin", ["platform-admin"]);
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return at(r.body, "token") as string; };
  const ownerT = await tokenOf(OWNER), supportT = await tokenOf(SUPPORT), adminT = await tokenOf(ADMIN);
  const GONE = await staff("OwnerGone", ["platform-owner"]);   // an inactive Platform Owner: no email
  sql(`update plat_system_staff set status = 'DEACTIVATED' where id = '${GONE}'`);
  const ENDED = await staff("OwnerEnded", ["platform-owner"]);   // a Platform Owner grant that ended: no email
  sql(`update plat_system_role_grant set ended_at = now() where staff_id = '${ENDED}'`);
  const firmT = at(await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } }), "body.token") as string;
  const clientT = at(await call(base, "POST", "/api/portal/session/local", { body: { firmKey: "sample-firm", email: "client.a@example.test" } }), "body.token") as string;
  const state = () => sql(`select is_on || '|' || coalesce(message_en, '-') || '|' || coalesce(message_fr, '-') || '|' || coalesce(estimated_end::text, '-') from plat_maintenance`);
  const events = () => Number(sql(`select count(*) from plat_maintenance_event`));
  const lines = (outcome: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and route = '/api/system/maintenance'`));
  const mails = (id: string) => Number(sql(`select count(*) from msg_outbox o join plat_system_staff s on s.email = o.address where o.audience = 'PLATFORM_ACCOUNT' and o.firm_id is null and s.id = '${id}'`));
  const M = "/api/system/maintenance";
  const EN = "ExpatReady is down for planned maintenance.", FR = "ExpatReady est en maintenance planifiée.";
  const END = new Date(clock.t + 45 * 60_000).toISOString(), END2 = new Date(clock.t + 10 * 86_400_000).toISOString();
  // ----------------------------------------------------------------------------------------------- MM1 off
  const offFirm = await call(base, "GET", "/api/platform/me", { token: firmT }), offPortal = await call(base, "GET", "/api/portal/me", { token: clientT });
  ok("PF-113 MM1 pass (SA-12-20): off, a firm route (GET /api/platform/me) and a portal route (GET /api/portal/me) answer as usual (200)",
    offFirm.status === 200 && offPortal.status === 200 && state().startsWith("false|"), { offFirm, offPortal, state: state() });
  // ----------------------------------------------------------------------------------------------- MM3 fields, MM4 who
  const refusedBefore = lines("REFUSED");
  const noFr = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, reason: "Sample: database upgrade" } });
  const blankFr = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: "  ​ ", reason: "Sample: database upgrade" } });
  const noReason = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR } });
  const pastEnd = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR, estimatedEnd: new Date(clock.t - 60_000).toISOString(), reason: "Sample: database upgrade" } });
  const tooLong = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: "x".repeat(501), messageFr: FR, reason: "Sample" } });
  const both = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN } });
  const farEnd = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR, estimatedEnd: new Date(clock.t + 31 * 86_400_000).toISOString(), reason: "Sample" } });
  const frWords = String(at(noFr.body, "fields.messageFr"));
  const field = (r: Res, f: string) => r.status === 422 && typeof at(r.body, `fields.${f}`) === "string";
  ok("PF-113 MM3 fail (SA-12-20): on without the French message (or a blank one), without a reason, with an end in the past or over 30 days ahead, or with a 501-character message → 422 naming that field (no French message and no reason: one 422 naming both; the French message's own words); the state is unchanged, no event, each refusal one REFUSED line",
    field(noFr, "messageFr") && frWords === "Write the French message." && field(blankFr, "messageFr") && field(noReason, "reason") && field(pastEnd, "estimatedEnd") && field(tooLong, "messageEn")
    && field(both, "messageFr") && field(both, "reason") && field(farEnd, "estimatedEnd")
    && state().startsWith("false|") && events() === 0 && lines("REFUSED") === refusedBefore + 7,
    { frWords, both: at(both.body, "fields"), farEnd: at(farEnd.body, "fields"), noFr: noFr.body, blankFr: at(blankFr.body, "fields"), noReason: at(noReason.body, "fields"), pastEnd: at(pastEnd.body, "fields"), tooLong: at(tooLong.body, "fields"), state: state(), refused: lines("REFUSED") - refusedBefore });
  const who = await Promise.all([supportT, adminT, firmT, clientT].map((t) => call(base, "POST", M, { token: t, body: { on: true, messageEn: EN, messageFr: FR, reason: "Sample" } })));
  const readWho = await call(base, "GET", M, { token: supportT });
  ok("PF-113 MM4 fail (key system/maintenance-mode:toggle): Support and Admin (no such key) → 403 MISSING_PERMISSION, each audited (REFUSED line); a firm's and a client's token → refused; reading the state without the key → 403; the state is unchanged",
    who[0].status === 403 && at(who[0].body, "code") === "MISSING_PERMISSION" && who[1].status === 403 && [401, 403].includes(who[2].status) && [401, 403].includes(who[3].status) && readWho.status === 403
    && Number(sql(`select count(*) from plat_system_audit where route = '${M}' and outcome = 'REFUSED' and code = 'MISSING_PERMISSION' and staff_id in ('${SUPPORT}', '${ADMIN}')`)) >= 3 && state().startsWith("false|") && events() === 0,
    { who: who.map((r) => [r.status, at(r.body, "code")]), readWho: readWho.status, state: state() });
  // ----------------------------------------------------------------------------------------------- turn on: MM5, MM1, MM2
  const on = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: ` ${EN} `, messageFr: FR, estimatedEnd: END, reason: "Sample: database upgrade" } });
  ok("PF-113 pass: the Platform Owner turns it on with both messages, an end and a reason → 200 with the state as the call left it (messages trimmed); one event",
    on.status === 200 && at(on.body, "on") === true && at(on.body, "messageEn") === EN && at(on.body, "messageFr") === FR && at(on.body, "estimatedEnd") === END && events() === 1, on.body);
  const line = JSON.parse(sql(`select json_build_object('target', target, 'reason', reason, 'staff', staff_id)::text from plat_system_audit where route = '${M}' and outcome = 'ALLOWED'`) || "null");
  ok("PF-113 MM5 pass (SA-12-25, SA-12-22): the change wrote one ALLOWED line with the before (off), the after (on, both messages, the end) and the reason; one email to each active Platform Owner (two); none to the deactivated one or to one whose grant ended",
    lines("ALLOWED") === 1 && line?.reason === "Sample: database upgrade" && line?.staff === OWNER && line?.target?.maintenance?.before?.on === false && line?.target?.maintenance?.after?.on === true
    && line?.target?.maintenance?.after?.messageFr === FR && line?.target?.maintenance?.after?.estimatedEnd === END
    && mails(OWNER) === 1 && mails(OWNER2) === 1 && mails(GONE) === 0 && mails(ENDED) === 0 && mails(SUPPORT) === 0 && jobs.jobs.filter((j) => j.payload?.platform === true).length === 2,
    { line, mails: [mails(OWNER), mails(OWNER2), mails(GONE), mails(ENDED)], jobs: jobs.jobs.length });
  const onFirm = await call(base, "GET", "/api/platform/me", { token: firmT }), onPortal = await call(base, "GET", "/api/portal/me", { token: clientT });
  const onCase = await call(base, "GET", "/API/PLATFORM/ME", { token: firmT }), onProbe = await call(base, "GET", "/api/runtime-probe");
  const onOptions = await call(base, "OPTIONS", "/api/platform/me"), onNone = await call(base, "GET", "/api/no-such-route"), onSignIn = await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId: "user-R", secondStep: true } });
  const is503 = (r: Res) => r.status === 503 && at(r.body, "code") === "MAINTENANCE_MODE" && at(r.body, "message.en") === EN && at(r.body, "message.fr") === FR && at(r.body, "estimatedEnd") === END && r.retryAfter === "2700";
  ok("PF-113 MM1 pass (SA-12-20): on, the firm route and the portal route (and, before any other guard, the firm route in capitals, a case-side read with no person, an unknown /api path, the firm sign-in and a preflight OPTIONS) answer 503 { code: MAINTENANCE_MODE, message: { en, fr }, estimatedEnd } with Retry-After 2700 (45 minutes)",
    is503(onFirm) && is503(onPortal) && is503(onCase) && is503(onProbe) && is503(onNone) && is503(onSignIn) && is503(onOptions), { onCase: [onCase.status, onCase.retryAfter], onProbe: [onProbe.status, onProbe.retryAfter, at(onProbe.body, "code")], onFirm: onFirm.retryAfter, onPortal: onPortal.retryAfter, onNone: onNone.status, onSignIn: onSignIn.status, onOptions: onOptions.status });
  const sysMe = await call(base, "GET", "/api/system/me", { token: ownerT }), sysCaps = await call(base, "GET", "/API/System/me", { token: ownerT });
  const health = await call(base, "GET", "/api/health"), live = await call(base, "GET", "/api/health/live"), ready = await call(base, "GET", "/api/health/ready");
  ok("PF-113 MM2 pass (SA-12-20): on, our console (GET /api/system/me, in any letter case) and the health routes (/api/health, /api/health/live, /api/health/ready) still answer 200",
    sysMe.status === 200 && sysCaps.status === 200 && health.status === 200 && live.status === 200 && ready.status === 200,
    { sysMe: sysMe.status, sysCaps: sysCaps.status, health: [health.status, at(health.body, "status")], live: live.status, ready: [ready.status, at(ready.body, "failing")] });
  const read = await call(base, "GET", M, { token: ownerT });
  ok("PF-113 pass: the Platform Owner reads the whole state (who, when, why) and the history, newest first",
    read.status === 200 && at(read.body, "state.on") === true && at(read.body, "state.changedBy") === `staff:${OWNER}` && at(read.body, "state.reason") === "Sample: database upgrade" && at(read.body, "history.length") === 1 && at(read.body, "history.0.on") === true, read.body);
  // PF-113 part 2 (concept BR-7, challenge M1): who by name, never an id on the screen.
  ok("PF-113 MM11 pass (part 2, BR-7): the read names who changed it (state.changedByName, history[].actorName: the staff member's display name), beside the stored actor",
    at(read.body, "state.changedByName") === "Sample Owner" && at(read.body, "history.0.actorName") === "Sample Owner" && at(read.body, "history.0.actor") === `staff:${OWNER}`, read.body);
  // PF-113 part 2 (concept BR-1, challenge M3; SA-12-22): the band for any signed-in staff member.
  const indS = await call(base, "GET", `${M}/indicator`, { token: supportT }), indO = await call(base, "GET", `${M}/indicator`, { token: ownerT });
  const indNone = await call(base, "GET", `${M}/indicator`), indFirm = await call(base, "GET", `${M}/indicator`, { token: firmT });
  const keysOf = (b: unknown) => b && typeof b === "object" ? Object.keys(b).sort().join(",") : "";
  ok("PF-113 MM12 pass (part 2, BR-1; SA-12-22): GET /api/system/maintenance/indicator answers any signed-in staff member, the key's holder or not (Support), with { on, estimatedEnd, known } only: on, the end, known",
    indS.status === 200 && indO.status === 200 && keysOf(indS.body) === "estimatedEnd,known,on" && at(indS.body, "on") === true && at(indS.body, "estimatedEnd") === END && at(indS.body, "known") === true, { indS, indO: indO.status });
  ok("PF-113 MM12 fail (part 2): no session → 401, a firm's token → refused (401 or 403); the answer never carries a message, a reason or who",
    indNone.status === 401 && [401, 403].includes(indFirm.status) && !/message|reason|changed|actor/i.test(JSON.stringify(indS.body)), { indNone: indNone.status, indFirm: indFirm.status });
  const cold = Object.assign(Object.create(PlatMaintenance.prototype) as { indicator(): Promise<{ on: boolean; known: boolean; estimatedEnd: string | null }> }, { cache: { get: async () => UNKNOWN } });
  const warm = Object.assign(Object.create(PlatMaintenance.prototype) as { indicator(): Promise<{ on: boolean; known: boolean; estimatedEnd: string | null }> }, { cache: { get: async () => OFF } });
  const coldI = await cold.indicator(), warmI = await warm.indicator();
  ok("PF-113 MM12 fail (part 2, challenge M3): before this process has read the state once (UNKNOWN, which the guard answers as closed), the band's answer is known: false and never on: true; read once and off, known: true, on: false",
    coldI.known === false && coldI.on === false && warmI.known === true && warmI.on === false, { coldI, warmI });
  const same = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR, estimatedEnd: END, reason: "Sample: again" } });
  ok("PF-113 fail: the same state again → 409 SAME_STATE, nothing written (no event, no email), a REFUSED line",
    same.status === 409 && at(same.body, "code") === "SAME_STATE" && events() === 1 && mails(OWNER) === 1 && Number(sql(`select count(*) from plat_system_audit where route = '${M}' and code = 'SAME_STATE'`)) === 1, same.body);
  // ----------------------------------------------------------------------------------------------- MM6 the cache
  // Another process turns it off (the definer as our staff would); this process's guard sees it within REFRESH_MS, not before.
  sql(`select result from plat_maintenance_set(false, null, null, null, 'Sample: from another process', 'staff:${OWNER}')`);
  clock.t += REFRESH_MS - 1000;
  const stale = await call(base, "GET", "/api/platform/me", { token: firmT });
  clock.t += 1000;
  const fresh = await call(base, "GET", "/api/platform/me", { token: firmT });
  ok(`PF-113 MM6 pass: a change made elsewhere is seen by the guard within ${REFRESH_MS / 1000} seconds (fake clock): still 503 at ${(REFRESH_MS - 1000) / 1000} s, 200 at ${REFRESH_MS / 1000} s`,
    stale.status === 503 && fresh.status === 200, { stale: stale.status, fresh: fresh.status });
  let t = 0, fails = false, reads = 0;
  const cache = new MaintenanceCache(async () => { reads++; if (fails) throw new Error("connection refused"); return { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => t);
  const first = await cache.get(); fails = true; t += REFRESH_MS;
  const kept = await cache.get(); t += REFRESH_MS;
  const keptAgain = await cache.get();
  let f0Reads = 0; const fresh0 = new MaintenanceCache(async () => { f0Reads++; throw new Error("connection refused"); }, () => 0);
  const none = await fresh0.get(), noneAgain = await fresh0.get();
  const many = new MaintenanceCache(async () => { reads++; await new Promise((r) => setTimeout(r, 20)); return { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => 0);
  const before = reads; const together = (await Promise.all([many.get(), many.get(), many.get()])).map((v) => v.on && !v.unknown);
  let resolveSlow: (v: { on: boolean; messageEn: string | null; messageFr: string | null; estimatedEnd: Date | null }) => void = () => undefined;
  const slowT = 0;
  const slow = new MaintenanceCache(() => new Promise((r) => { resolveSlow = r; }), () => slowT, 1000);
  const slowGet = slow.get(); slow.put({ on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }); resolveSlow({ on: false, messageEn: null, messageFr: null, estimatedEnd: null });
  await slowGet; const afterRace = await slow.get();
  let hangReads = 0;
  let hangT = 0; const hung = new MaintenanceCache(async () => { hangReads++; if (hangT > 0) return new Promise<never>(() => undefined); return { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => hangT, 50);
  await hung.get(); hangT = REFRESH_MS; const t0 = Date.now(), hungOn = await Promise.race([hung.get(), new Promise<{ on: false }>((r) => setTimeout(() => r({ on: false }), 1000))]), waited = Date.now() - t0;   // a read with no time limit would wait here for ever: it fails after 1 s
  const cap1s = <V,>(p: Promise<V>) => Promise.race([p, new Promise<{ on: false }>((r) => setTimeout(() => r({ on: false }), 1000))]);   // a hang fails the check, never the suite
  hangT += REFRESH_MS; const hungAgain = await cap1s(hung.get()); hangT += REFRESH_MS; await cap1s(hung.get());
  const readsWhileOut = hangReads; hangT = REFRESH_MS + OUT_FORGET_MS; await Promise.race([hung.get(), new Promise((r) => setTimeout(r, 200))]); const readsAfterForget = hangReads;
  ok("PF-113 MM6 fail: a failed read keeps the last value read (on stays on, twice), never opens or closes every route; before any read worked it answers closed (UNKNOWN) and asks again on the next request (two reads, Lead 5 option C); concurrent callers share one read and all get its answer, on (review R2-I1: a fresh process never answers off before its first read); a read that hangs counts as failed after its time limit (the last value, at once) and no second read starts while it is still out (breaker M1), for at most OUT_FORGET_MS (review R2-N2, breaker n2); a read that started before a change made here cannot undo it (review Nit 1)",
    first.on && kept.on && keptAgain.on && kept.messageFr === FR && reads - before === 1 && together.join() === "true,true,true" && readsWhileOut === 2 && readsAfterForget === 3 && hungOn.on && waited < 1000 && hungAgain.on && afterRace.on && none.on && none.unknown === true && noneAgain.unknown === true && f0Reads === 2, { f0Reads, noneUnknown: none.unknown, noneAgain: noneAgain.unknown, reads, together, readsWhileOut, readsAfterForget, hungOn: hungOn.on, waited, hungAgain: hungAgain.on, hangReads, afterRace: afterRace.on, first: first.on, kept: kept.on, keptAgain: keptAgain.on });
  // Review f-22eafd59: a fresh process's first read that answers late, or fails, never serves "off" for REFRESH_MS.
  let lateReads = 0; const late = new MaintenanceCache(async () => { lateReads++; await new Promise((r) => setTimeout(r, 150)); return { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => 0, 50);
  const lt0 = Date.now(), lateFirst = await Promise.race([late.get(), new Promise<{ on: false; unknown?: true }>((r) => setTimeout(() => r({ on: false }), 1000))]), lateWaited = Date.now() - lt0, lateWhileOut = await late.get();
  await new Promise((r) => setTimeout(r, 200)); const lateAfter = await late.get();
  // A first read that hangs: closed within its time limit, no second read while it is out, a new one after OUT_FORGET_MS.
  let ht = 0, hReads = 0; const hang0 = new MaintenanceCache(async () => { hReads++; return new Promise<never>(() => undefined); }, () => ht, 50);
  const h0 = Date.now(), hangFirst = await Promise.race([hang0.get(), new Promise<{ on: false }>((r) => setTimeout(() => r({ on: false }), 1000))]), hangWaited = Date.now() - h0;
  ht = REFRESH_MS; const hangNext = await Promise.race([hang0.get(), new Promise<{ on: false; unknown?: true }>((r) => setTimeout(() => r({ on: false }), 1000))]); const hReadsOut = hReads; ht = OUT_FORGET_MS; await Promise.race([hang0.get(), new Promise((r) => setTimeout(r, 200))]); const hReadsAfter = hReads;
  // The guard on an unknown state: 503 MAINTENANCE_MODE with Retry-After 5 (a fake response, the guard alone).
  const seen: Record<string, string> = {}; let gStatus = 0, gBody: unknown = null, passed = false;
  const fakeRes = { setHeader: (k: string, v: string) => { seen[k] = v; }, status(s: number) { gStatus = s; return this; }, type() { return this; }, json(b: unknown) { gBody = b; return this; } };
  await new Promise<void>((done) => { maintenanceGuard({ get: async () => UNKNOWN }, () => 0)({ path: "/api/platform/me", method: "GET", headers: {} } as never, new Proxy(fakeRes, { get: (o, k) => { const v = (o as Record<string | symbol, unknown>)[k]; if (k === "json") return (b: unknown) => { (v as (b: unknown) => unknown).call(o, b); done(); }; return v; } }) as never, () => { passed = true; done(); }); });
  // In steady state a read over its time limit keeps the last value, and its late answer is kept when it comes.
  let st = 0, stReads = 0; const steady = new MaintenanceCache(async () => { stReads++; if (stReads === 1) return { ...OFF }; await new Promise((r) => setTimeout(r, 150)); return { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => st, 50);
  await steady.get(); st = REFRESH_MS; const steadyKept = await steady.get(); await new Promise((r) => setTimeout(r, 250)); const steadyLate = await steady.get();
  let failOnce = true, retryReads = 0; const retry = new MaintenanceCache(async () => { retryReads++; if (failOnce) { failOnce = false; throw new Error("connection refused"); } return { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => 0);
  const retryFirst = await retry.get(), retryNext = await retry.get();
  // Review round 5 Nit 2: a read hung past OUT_FORGET_MS answers after a later read did; its older answer is dropped.
  let ot = 0, oReads = 0, freeOld: (v: { on: boolean; messageEn: string | null; messageFr: string | null; estimatedEnd: Date | null }) => void = () => undefined;
  const order = new MaintenanceCache(async () => { oReads++; if (oReads === 2) return new Promise((r) => { freeOld = r; }); return oReads === 1 ? { ...OFF } : { on: true, messageEn: EN, messageFr: FR, estimatedEnd: null }; }, () => ot, 50);
  await order.get(); ot = REFRESH_MS; await order.get(); ot = REFRESH_MS + OUT_FORGET_MS; const orderNew = await order.get();
  freeOld({ ...OFF }); await new Promise((r) => setTimeout(r, 20)); const orderAfter = await order.get();
  ok("PF-113 MM6 fail (review f-22eafd59, f-dd78193d; Lead 5 option C): until this process has read the state once it answers closed (UNKNOWN), never off: a slow first read answers closed within its time limit, a second request while it is out starts no read, and its late answer is kept when it comes (on, one read); a hung first read answers closed within its time limit and is asked again only after OUT_FORGET_MS; a failed one is asked again on the next request (on); the guard answers an unknown state 503 MAINTENANCE_MODE with Retry-After 5; in steady state a read over its time limit keeps the last value and its late answer is kept when it comes (on, two reads), but never over a later read's answer (review round 5 Nit 2)",
    lateFirst.unknown === true && lateWaited < 150 && lateWhileOut.unknown === true && lateAfter.on && !lateAfter.unknown && lateReads === 1
    && hangFirst.on && (hangFirst as { unknown?: true }).unknown === true && hangWaited < 1000 && hangNext.unknown === true && hReadsOut === 1 && hReadsAfter === 2
    && !passed && gStatus === 503 && seen["Retry-After"] === String(UNKNOWN_RETRY_S) && UNKNOWN_RETRY_S === 5 && at(gBody, "code") === "MAINTENANCE_MODE"
    && retryFirst.unknown === true && retryNext.on && !retryNext.unknown && retryReads === 2 && !steadyKept.on && steadyLate.on && stReads === 2 && orderNew.on && orderAfter.on && oReads === 3, { orderNew: orderNew.on, orderAfter: orderAfter.on, oReads, lateFirst, lateWaited, lateWhileOut: lateWhileOut.unknown, lateAfter, lateReads, hangFirst, hangWaited, hangNext: hangNext.unknown, hReadsOut, hReadsAfter, passed, gStatus, retryAfter: seen["Retry-After"], gBody, steadyKept: steadyKept.on, steadyLate: steadyLate.on, stReads, retryFirst: retryFirst.unknown, retryNext: retryNext.on, retryReads });
  // ----------------------------------------------------------------------------------------------- turn off: MM5, MM1
  clock.t += REFRESH_MS;
  await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR, reason: "Sample: on again, no end" } });
  const noEnd = await call(base, "GET", "/api/platform/me", { token: firmT });
  const edit = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR, estimatedEnd: END2, reason: "Sample: longer than planned" } });
  const capped = await call(base, "GET", "/api/platform/me", { token: firmT });
  const off = await call(base, "POST", M, { token: ownerT, body: { on: false, reason: "Sample: upgrade done" } });
  const offAgain = await call(base, "POST", M, { token: ownerT, body: { on: false, reason: "Sample: again" } });
  const back = await call(base, "GET", "/api/platform/me", { token: firmT }), backPortal = await call(base, "GET", "/api/portal/me", { token: clientT });
  const offLine = JSON.parse(sql(`select target::text from plat_system_audit where route = '${M}' and outcome = 'ALLOWED' and reason = 'Sample: upgrade done'`) || "null");
  ok("PF-113 pass: on with no end → 503 with estimatedEnd null and no Retry-After; an edit while on (end 10 days ahead) → Retry-After capped at 3600; turning off (a reason only) → 200, one ALLOWED line (before on with its end spelled as the after's, …Z; after off), one more email each per change to the two active Platform Owners; off again → 409; the firm and the portal route answer 200 at once",
    noEnd.status === 503 && at(noEnd.body, "estimatedEnd") === null && noEnd.retryAfter === null && off.status === 200 && at(off.body, "on") === false && at(off.body, "estimatedEnd") === null
    && edit.status === 200 && capped.retryAfter === "3600" && at(capped.body, "estimatedEnd") === END2
    && offLine?.maintenance?.before?.on === true && offLine?.maintenance?.before?.estimatedEnd === END2 && offLine?.maintenance?.after?.on === false && mails(OWNER) === 4 && mails(OWNER2) === 4 && mails(GONE) === 0
    && offAgain.status === 409 && back.status === 200 && backPortal.status === 200,
    { noEnd: [noEnd.status, at(noEnd.body, "estimatedEnd"), noEnd.retryAfter], off: off.body, offLine, edit: edit.status, capped: [capped.retryAfter, at(capped.body, "estimatedEnd")], mails: [mails(OWNER), mails(OWNER2)], offAgain: offAgain.status, back: back.status });
  ok("PF-113 pass/fail: the guard closes every /api path but those starting /api/system or /api/health (any case); /api/systems, /api/healthz, //api//platform and a path with an escape stay closed; //api/system (read as /api/system) and the web app's own files stay open",
    !closedDuringMaintenance("/api/system/me") && !closedDuringMaintenance("/API/HEALTH/ready") && !closedDuringMaintenance("/api/health") && closedDuringMaintenance("/api/systems/x") && closedDuringMaintenance("/api/healthz")
    && closedDuringMaintenance("/api/%73ystem/me") && closedDuringMaintenance("/api") && closedDuringMaintenance("/Api/platform/me") && !closedDuringMaintenance("//api/system/me") && closedDuringMaintenance("//api//platform/me") && !closedDuringMaintenance("/index.html") && !closedDuringMaintenance("/apix"));
  // Review f-ba551dab: the owners' notices cannot be written (every send fails): the switch still works both ways.
  clock.t += REFRESH_MS;
  const evBefore = events(), mailsBefore = mails(OWNER) + mails(OWNER2);
  noticeFails.on = true;
  const onNoMail = await call(base, "POST", M, { token: ownerT, body: { on: true, messageEn: EN, messageFr: FR, reason: "Sample: notices down, on" } });
  const closedNoMail = await call(base, "GET", "/api/platform/me", { token: firmT });
  const offNoMail = await call(base, "POST", M, { token: ownerT, body: { on: false, reason: "Sample: notices down, off" } });
  noticeFails.on = false;
  const openNoMail = await call(base, "GET", "/api/platform/me", { token: firmT });
  const linesNoMail = Number(sql(`select count(*) from plat_system_audit where route = '${M}' and outcome = 'ALLOWED' and reason like 'Sample: notices down, %'`));
  ok("PF-113 MM5 fail (review f-ba551dab): when no owner's notice can be written, turning on and off still answer 200, change the state (503, then 200), write each event and its ALLOWED line, and queue no email",
    onNoMail.status === 200 && closedNoMail.status === 503 && offNoMail.status === 200 && openNoMail.status === 200 && events() === evBefore + 2 && linesNoMail === 2 && mails(OWNER) + mails(OWNER2) === mailsBefore,
    { on: onNoMail.status, closed: closedNoMail.status, off: offNoMail.status, open: openNoMail.status, events: events() - evBefore, linesNoMail, mails: mails(OWNER) + mails(OWNER2) - mailsBefore });
  // ----------------------------------------------------------------------------------------------- the database's rules
  ok("PF-113 fail (database): the state is never deleted, a second row never inserted, an event never changed or deleted, nothing truncated",
    refusedBySql(`delete from plat_maintenance`, /kept/) && refusedBySql(`insert into plat_maintenance (id) values (2)`, /kept/) && refusedBySql(`update plat_maintenance_event set reason = 'x'`, /kept/)
    && refusedBySql(`delete from plat_maintenance_event`, /kept/) && refusedBySql(`truncate plat_maintenance_event`, /kept/));
  ok("PF-113 fail (database): on without the French message, a blank reason, a bare actor → refused by the database",
    refusedBySql(`select plat_maintenance_set(true, 'en', null, null, 'x', 'staff:x')`, /facts_set/) && refusedBySql(`select plat_maintenance_set(true, 'en', 'fr', null, ' ', 'staff:x')`, /facts_set/)
    && refusedBySql(`select plat_maintenance_set(true, 'en', 'fr', null, 'x', 'test')`, /facts_set/));
  ok("PF-113 pass/fail (walls): a firm's session reads the guard's view (plat_maintenance_current) but not who or why, the history or a change; xr_app cannot read either table directly",
    sqlOn(DB, `begin; select set_config('app.firm_id', '${FA}', true); select is_on::text from plat_maintenance_current(); commit`, "xr_app").includes("false")
    && refusedAsApp(FA, `select * from plat_maintenance_state()`, /only ExpatReady's own staff/) && refusedAsApp(FA, `select * from plat_maintenance_history(5)`, /only ExpatReady's own staff/)
    && refusedAsApp(FA, `select plat_maintenance_set(false, null, null, null, 'x', 'staff:x')`, /only ExpatReady's own staff/)
    && refusedAsApp(null, `select count(*) from plat_maintenance`, /permission denied/) && refusedAsApp(null, `set local role xr_staff_bypass; select count(*) from plat_maintenance_event`, /permission denied/));
  // Breaker M1: a lock held on the state makes the guard's read give up within its lock_timeout (900 ms), so the read's
  // pooled connection is returned, never held for the length of the lock.
  const holder = spawn(join(BIN, "psql"), [urlOf(DB), "-X", "-q", "-c", "begin; lock table plat_maintenance in access exclusive mode; select pg_sleep(6); commit;"], { stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 700));
  const t1 = Date.now();
  const gaveUp = refusedBySql(`begin; select set_config('app.firm_id', '${FA}', true); select is_on from plat_maintenance_current(); commit`, /lock timeout/, "xr_app"), took = Date.now() - t1;
  holder.kill(); await new Promise((r) => holder.once("exit", r));
  ok(`PF-113 MM6 fail (breaker M1): with the state's table locked, the guard's read gives up on its lock wait in under 2 s (${took} ms), so its connection goes back to the pool; the refresh and the read's limit together stay within 5 seconds (${REFRESH_MS} + ${READ_TIMEOUT_MS} ms)`,
    gaveUp && took < 2000 && REFRESH_MS + READ_TIMEOUT_MS <= 5000, { gaveUp, took });
  // ----------------------------------------------------------------------------------------------- MM9 a hung read (part 1b)
  // Copilot on #4657, Lead 6's item 1: forgetting a timed-out read never freed its connection. The read now runs in its own
  // transaction with statement_timeout, so the database cancels it. The guard's definer is made to hang (pg_sleep) on this
  // scratch database only, then put back from its own text.
  // The lock holder above: killing psql leaves its server session asleep with the lock held; end it first.
  sql(`select count(pg_terminate_backend(pid)) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and query ilike '%lock table plat_maintenance%'`);
  const appDb = app.get(Db) as unknown as Parameters<typeof readMaintenance>[0];
  const hungNow = () => Number(sql(`select count(*) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state <> 'idle' and query ilike '%plat_maintenance_current%'`));
  const realDef = sql(`select pg_get_functiondef('plat_maintenance_current()'::regprocedure)`);
  const liveRead = await readMaintenance(appDb)().then((v) => v, (e: unknown) => e);
  ok("PF-113 MM9 pass (part 1b): the guard's read, in its own transaction with its statement_timeout, answers the state through the app's walled client",
    !(liveRead instanceof Error) && (liveRead as { on?: unknown }).on === (sql(`select is_on from plat_maintenance`) === "t") && READ_STATEMENT_MS < READ_TIMEOUT_MS, { liveRead: String(liveRead) });
  sql(`create or replace function plat_maintenance_current() returns table (is_on boolean, message_en text, message_fr text, estimated_end timestamptz)
    language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $h$
    begin perform pg_sleep(5); return query select m.is_on, m.message_en, m.message_fr, m.estimated_end from plat_maintenance m where m.id = 1; end $h$`);
  let hungAnswer: unknown, hungTook = 0, hungAfter = -1, cacheFirst: unknown, cacheNext: unknown, cacheReads = 0, cacheHungAfter = -1;
  try {
    const t0 = Date.now();
    hungAnswer = await readMaintenance(appDb)().then(() => "answered", (e: unknown) => String((e as Error)?.message ?? e));
    hungTook = Date.now() - t0;
    hungAfter = hungNow();
    // Through the cache, as the guard reads: the hung first read answers closed (UNKNOWN), is cancelled by the database
    // and frees its connection; the next request's read starts at once (nothing still out) and answers the real state.
    let ct = 0; const read = readMaintenance(appDb);
    const cached = new MaintenanceCache(() => { cacheReads++; return read(); }, () => ct);
    cacheFirst = await cached.get();
    await new Promise((r) => setTimeout(r, 300));
    cacheHungAfter = hungNow();
    sql(realDef);
    ct += 1;
    cacheNext = await cached.get();
  } finally { sql(realDef); }
  ok(`PF-113 MM9 fail (part 1b; Copilot on #4657, Lead 6 item 1): a hung read is cancelled by the database within its statement_timeout (${hungTook} ms, limit ${READ_STATEMENT_MS} ms) and holds no connection after it; through the cache the hung first read answers closed, frees its connection before the next try, and the next request's read answers the state`,
    /statement timeout/i.test(String(hungAnswer)) && hungTook < READ_TIMEOUT_MS + 500 && hungAfter === 0 && cacheFirst === UNKNOWN && cacheHungAfter === 0 && cacheReads === 2
      && (cacheNext as { on?: unknown; unknown?: unknown }).unknown === undefined, { hungAnswer, hungTook, hungAfter, cacheFirst, cacheHungAfter, cacheReads, cacheNext });
  // Code Review f-18186f1b on #4740: on a full pool the read waits for its connection and stays "out" (no second checkout
  // queued every few seconds); a stand-in client that honours maxWait as Prisma does, with a checkout that takes 1.5 s.
  const poolOpts: { maxWait?: number }[] = []; let checkouts = 0;
  const fullPool = { $transaction: async <T>(fn: (tx: never) => Promise<T>, opts?: { maxWait?: number }) => {
    poolOpts.push(opts ?? {}); checkouts++;
    const wait = opts?.maxWait ?? 2_000;   // Prisma's default maxWait
    await new Promise<void>((ok2, no) => { const t1 = setTimeout(ok2, 1_500); if (wait < 1_500) setTimeout(() => { clearTimeout(t1); no(new Error("Unable to start a transaction in the given time")); }, wait); });
    return fn({ $executeRaw: async () => 0, $queryRaw: async () => [{ is_on: false, message_en: null, message_fr: null, estimated_end: null }] } as never);
  } };
  let pt = 0; const poolCache = new MaintenanceCache(readMaintenance(fullPool as never), () => pt);
  const poolFirst = await poolCache.get();            // closed after READ_TIMEOUT_MS: the checkout is still queued
  await new Promise((r) => setTimeout(r, 200));
  const poolSecond = await poolCache.get();           // 1.2 s: the read is still out, so no second checkout
  const checkoutsWhileOut = checkouts;
  await new Promise((r) => setTimeout(r, 600));       // the checkout came at 1.5 s and the read answered
  pt += REFRESH_MS; const poolLater = await poolCache.get();
  ok("PF-113 MM9 fail (part 1b; Code Review f-18186f1b on #4740): on a full pool the read waits for its connection up to OUT_FORGET_MS and stays out: closed at once, no second checkout queued while it waits, its answer kept when the connection comes",
    poolOpts[0]?.maxWait === OUT_FORGET_MS && poolFirst === UNKNOWN && poolSecond === UNKNOWN && checkoutsWhileOut === 1 && poolLater.on === false && poolLater.unknown === undefined,
    { poolOpts, poolFirst, poolSecond, checkoutsWhileOut, poolLater });
  // ----------------------------------------------------------------------------------------------- MM10 finite dates (part 1b)
  const finiteEnd = new Date(clock.t + 3_600_000).toISOString();
  const finiteSet = sql(`select result from plat_maintenance_set(true, 'en', 'fr', '${finiteEnd}', 'Sample: a finite end', 'staff:pf113')`);
  const finiteRead = await readMaintenance(appDb)();
  sql(`select result from plat_maintenance_set(false, null, null, null, 'Sample: off after the finite end', 'staff:pf113')`);
  ok("PF-113 MM10 pass (part 1b): a finite estimated end is kept by the database and read back as that date",
    finiteSet === "SET" && finiteRead.estimatedEnd?.toISOString() === finiteEnd, { finiteSet, end: finiteRead.estimatedEnd });
  ok("PF-113 MM10 fail (part 1b; Copilot on #4657, Lead 6 item 2): the database refuses infinity and -infinity in every timestamp of the facts: the end on a change (both tables), the event's time",
    refusedBySql(`select plat_maintenance_set(true, 'en', 'fr', 'infinity', 'Sample: infinite', 'staff:pf113')`, /plat_maintenance(_event)?_times_finite/)
    && refusedBySql(`select plat_maintenance_set(true, 'en', 'fr', '-infinity', 'Sample: infinite', 'staff:pf113')`, /plat_maintenance(_event)?_times_finite/)
    && refusedBySql(`insert into plat_maintenance_event (id, is_on, message_en, message_fr, estimated_end, reason, actor) values (gen_random_uuid(), true, 'en', 'fr', 'infinity', 'Sample', 'staff:pf113')`, /plat_maintenance_event_times_finite/)
    && refusedBySql(`insert into plat_maintenance_event (id, is_on, reason, actor, at) values (gen_random_uuid(), false, 'Sample', 'staff:pf113', '-infinity')`, /plat_maintenance_event_times_finite/)
    && sql(`select is_on from plat_maintenance`) === "f");
  // The read path on its own: whatever the driver hands back for a non-finite date reads as no end, never a throw.
  const fakeTx = (end: unknown) => ({ $transaction: async <T>(fn: (tx: never) => Promise<T>) => fn({ $executeRaw: async () => 0, $queryRaw: async () => [{ is_on: true, message_en: "en", message_fr: "fr", estimated_end: end }] } as never) });
  const odd: unknown[] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, new Date(Number.NaN), "infinity", "-infinity"];
  const oddViews = await Promise.all(odd.map((e) => readMaintenance(fakeTx(e) as never)().then((v) => v, (x: unknown) => x)));
  const oddAnswers = oddViews.map((v) => { try { return maintenanceAnswer(v as never, clock.t); } catch (x) { return x; } });
  ok("PF-113 MM10 fail (part 1b; Lead 6 item 2): a non-finite end from the driver (Infinity, -Infinity, an invalid Date, the text infinity) reads as no end: on, both messages, no Retry-After, never a throw; a finite one is kept",
    oddViews.every((v) => !(v instanceof Error) && (v as { on: boolean; estimatedEnd: unknown }).on === true && (v as { estimatedEnd: unknown }).estimatedEnd === null)
    && oddAnswers.every((a) => !(a instanceof Error) && (a as { retryAfter: unknown; body: { estimatedEnd: unknown } }).retryAfter === null && (a as { body: { estimatedEnd: unknown } }).body.estimatedEnd === null)
    && finiteDate(finiteEnd)?.toISOString() === finiteEnd && finiteDate(null) === null, { oddViews: oddViews.map(String), oddAnswers: oddAnswers.map((a) => JSON.stringify(a)) });
  // End to end, as the #4657 question's steps: with the checks lifted on this scratch database (as a database still
  // without this migration), an infinity end reaches the running app; the guard answers 503 with no end, the console reads
  // the state and history, and turning off works (it was a stopped process, then a 500). The checks are not put back:
  // the events are insert-only and this database is dropped at the end.
  sql(`alter table plat_maintenance drop constraint plat_maintenance_times_finite; alter table plat_maintenance_event drop constraint plat_maintenance_event_times_finite`);
  sql(`select result from plat_maintenance_set(true, '${EN}', '${FR}', 'infinity', 'Sample: an infinite end, as the question', 'staff:${OWNER}')`);
  clock.t += REFRESH_MS;
  const infGuard = await call(base, "GET", "/api/platform/me", { token: firmT });
  const infRead = await call(base, "GET", M, { token: ownerT });
  const infOff = await call(base, "POST", M, { token: ownerT, body: { on: false, reason: "Sample: off after the infinite end" } });
  const infAfter = await call(base, "GET", "/api/platform/me", { token: firmT });
  ok("PF-113 MM10 pass (part 1b, the #4657 question's steps): an infinity end already stored is read as none: the guard answers 503 MAINTENANCE_MODE with estimatedEnd null and no Retry-After, the console reads the state (end null), turning off answers 200 and the firm route answers again",
    infGuard.status === 503 && at(infGuard.body, "code") === "MAINTENANCE_MODE" && at(infGuard.body, "estimatedEnd") === null && infGuard.retryAfter === null
    && infRead.status === 200 && at(infRead.body, "state.on") === true && at(infRead.body, "state.estimatedEnd") === null && at(infRead.body, "history.0.estimatedEnd") === null
    && infOff.status === 200 && infAfter.status === 200, { infGuard, infRead: infRead.status, infOff, infAfter: infAfter.status });
  // ----------------------------------------------------------------------------------------------- MM7, MM8 the migration
  const prior = all.filter((d) => d < NEW);
  ok(`PF-113: the migration has its own stamp, after every one before it (newest before: ${prior.at(-1)})`, all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const d of prior) { psqlFile(EMPTY, join(MIG, d, "migration.sql")); psqlFile(BACK, join(MIG, d, "migration.sql")); }
  const holders = (d: string) => sqlOn(d, `select coalesce(string_agg(role_code, ',' order by role_code), '') from plat_system_role_permission where permission_key = '${TOGGLE_KEY}'`);
  const keyBefore = holders(BACK);
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql")); psqlFile(BACK, join(MIG, NEW, "migration.sql"));
  const shape = (d: string) => sqlOn(d, `select bool_and(c.relrowsecurity and c.relforcerowsecurity and not exists (select 1 from pg_policy p where p.polrelid = c.oid)) from pg_class c where c.relname in ('plat_maintenance', 'plat_maintenance_event')`)
    + "|" + sqlOn(d, `select is_on from plat_maintenance`) + "|" + sqlOn(d, `select count(*) from pg_proc p where p.proname like 'plat_maintenance%' and p.prosecdef and pg_get_userbyid(p.proowner) = 'xr_wall_reader'`);
  ok("PF-113 MM7 pass: before the migration no role holds system/maintenance-mode:toggle; right after it only the Platform Owner does; both tables forced with no policy, the one row off, the four definers xr_wall_reader's",
    keyBefore === "" && holders(BACK) === "platform-owner" && shape(BACK) === "t|f|4", { keyBefore, after: holders(BACK), shape: shape(BACK) });
  sqlOn(BACK, `select result from plat_maintenance_set(true, 'en', 'fr', null, 'Sample: on before the rollback', 'staff:pf113')`);
  const refusedWhileOn = (() => { try { psqlFile(BACK, join(MIG, NEW, "rollback.sql")); return false; } catch (e) { return /maintenance mode is on/.test(String((e as { stderr?: unknown }).stderr ?? e)); } })();
  const keptWhileOn = holders(BACK) === "platform-owner" && sqlOn(BACK, `select is_on from plat_maintenance_current()`) === "t";
  ok("PF-113 MM8 fail (breaker m7): the rollback is refused while maintenance mode is on, and changes nothing", refusedWhileOn && keptWhileOn, { refusedWhileOn, keptWhileOn });
  sqlOn(BACK, `select result from plat_maintenance_set(false, null, null, null, 'Sample: off for the rollback', 'staff:pf113')`);
  const rolledBack = (() => { try { psqlFile(BACK, join(MIG, NEW, "rollback.sql")); return true; } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300); } })();
  const rolledTwice = (() => { try { psqlFile(BACK, join(MIG, NEW, "rollback.sql")); return true; } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300); } })();
  const gone = sqlOn(BACK, `select coalesce(to_regclass('plat_maintenance')::text, '-') || coalesce(to_regclass('plat_maintenance_event')::text, '-') || (select count(*) from pg_proc where proname like 'plat_maintenance%')`);
  ok("PF-113 MM7/MM8 pass: after the rollback no role holds the key, both tables and every plat_maintenance function are gone; a second run of the rollback is harmless (review R2-N1)",
    rolledBack === true && rolledTwice === true && holders(BACK) === "" && gone === "--0", { rolledBack, rolledTwice, holders: holders(BACK), gone });
  const again = (() => { try { psqlFile(BACK, join(MIG, NEW, "migration.sql")); return true; } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300); } })();
  ok("PF-113 MM8 pass: the migration applies again after its rollback (the rollback left nothing behind)", again === true && holders(BACK) === "platform-owner" && shape(BACK) === "t|f|4", { again, holders: holders(BACK), shape: shape(BACK) });
  // Part 1b's migration: applies, rolls back (twice, harmlessly) and applies again; refused while a table holds infinity.
  const checks = (d: string) => sqlOn(d, `select count(*) from pg_constraint where conname in ('plat_maintenance_times_finite', 'plat_maintenance_event_times_finite')`);
  const run = (d: string, f: string) => { try { psqlFile(d, join(MIG, FINITE, f)); return true; } catch (e) { return String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300); } };
  const fin1 = run(BACK, "migration.sql"), finChecks = checks(BACK), finBack = run(BACK, "rollback.sql"), finBack2 = run(BACK, "rollback.sql"), finGone = checks(BACK), finAgain = run(BACK, "migration.sql");
  ok("PF-113 MM8 pass (part 1b): the finite-times migration adds its two checks, rolls back to none (a second run harmless) and applies again",
    fin1 === true && finChecks === "2" && finBack === true && finBack2 === true && finGone === "0" && finAgain === true && checks(BACK) === "2", { fin1, finChecks, finBack, finBack2, finGone, finAgain });
  psqlFile(BACK, join(MIG, FINITE, "rollback.sql"));
  sqlOn(BACK, `select result from plat_maintenance_set(true, 'en', 'fr', 'infinity', 'Sample: infinity before part 1b', 'staff:pf113')`);
  const finRefused = run(BACK, "migration.sql");
  ok("PF-113 MM8 fail (part 1b): the finite-times migration stops, naming its check, while the state holds an infinity end",
    typeof finRefused === "string" && /plat_maintenance_times_finite|plat_maintenance_event_times_finite/.test(finRefused) && checks(BACK) === "0", { finRefused });
  // Copilot on #4740: the documented way out (turn it off) leaves the infinity event behind, insert-only; the migration
  // then applies, the old event stays as written, a new infinity event is still refused.
  sqlOn(BACK, `select result from plat_maintenance_set(false, null, null, null, 'Sample: off before part 1b', 'staff:pf113')`);
  const finAfterOff = run(BACK, "migration.sql");
  const oldKept = sqlOn(BACK, `select count(*) from plat_maintenance_event where not isfinite(estimated_end)`);
  const newRefused = (() => { try { sqlOn(BACK, `insert into plat_maintenance_event (id, is_on, message_en, message_fr, estimated_end, reason, actor) values (gen_random_uuid(), true, 'en', 'fr', 'infinity', 'Sample', 'staff:pf113')`); return false; } catch (e) { return /plat_maintenance_event_times_finite/.test(String((e as { stderr?: unknown }).stderr ?? e)); } })();
  ok("PF-113 MM8 pass (part 1b; Copilot on #4740): after turning off, the finite-times migration applies though an infinity event is kept (insert-only, checked NOT VALID): the old event stays as written, a new infinity event is refused",
    finAfterOff === true && checks(BACK) === "2" && oldKept === "1" && newRefused, { finAfterOff, checks: checks(BACK), oldKept, newRefused });
  for (const d of all.filter((x) => x > NEW)) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("PF-113 MM8 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 800));
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  rmSync(WORK, { recursive: true, force: true });
  for (const d of [DB, EMPTY, BACK]) { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); } catch { /* left for the cleanup tool */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
