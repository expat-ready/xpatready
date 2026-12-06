// PF-117 part 2 (R1.117; BACKLOG row PF-117; SA-7-22, SA-7-30, SA-2-26, SA-12-28): deactivation, the sign-in domain check
// and account managers. Each "Done when" line of part 2 with a pass and a fail:
//   • a staff member on an approved domain signs in; once that domain is removed from staff.approved_email_domains, their
//     next sign-in is refused in words and one REFUSED line is written (the stand-in's door and a Cognito session's guard);
//   • after deactivation the person's password and second step are gone and a sign-in is refused; if the factor delete
//     fails, nothing is deactivated (one transaction);
//   • an open support session ends with the deactivation;
//   • deactivating an account manager is never refused and lists their firms; a handover to an Admin or Owner reassigns
//     them (audited), and one to a Support member is refused;
//   • a firm not handed over shows "account manager inactive" to our staff, never on a firm route, and its storage alert
//     goes to the team inbox; once reassigned it goes to the new account manager;
//   • the migration applies, rolls back and applies again, and prisma migrate diff names nothing of it.
// One process: scratch databases, a small Nest app of PF-4's, PF-4s's, PF-115's and PF-17's own classes with a fake mail
// (nothing leaves the machine) on a fake clock. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf117_deactivate_handover.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, ModuleRef, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = readdirSync(MIG).find((d) => /^\d{14}_shared__pf117_account_manager$/.test(d)) ?? "";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf117b_${process.pid}`, EMPTY = `xr_studio_pf117b_empty_${process.pid}`;
const WORK = join(STUDIO, "var", `pf117b-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string, single = false) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const refusedBySql = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

type AM = { staffId: string; name: string; active: boolean; note: string | null } | null;
type Body = { code?: string; detail?: string; token?: string; staffId?: string; status?: string; factorsDestroyed?: { password: boolean; secondStep: boolean }; supportSessionsEnded?: number;
  accountManagerOf?: { firmId: string; name: string }[]; handover?: { firms: { firmId: string }[]; eligible: { staffId: string; roles: string[] }[] } | null;
  moved?: { firmId: string }[]; left?: { firmId: string }[]; accountManager?: AM; fields?: Record<string, string> };
type Res = { status: number; body: Body; text: string };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 800)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf117b-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: Body = { detail: text }; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body, text };
};

for (const d of [DB, EMPTY]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]); execFileSync(join(BIN, "createdb"), [...PG, d]); }
const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
for (const d of all) psqlFile(DB, join(MIG, d, "migration.sql"));
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { wallUnscopedQueries, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { DOMAIN_NOT_APPROVED, SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController, SystemInviteController, SystemStaffController } = await import("../api/src/platform/system-identity/routes.ts");
const { SystemStaffAccess } = await import("../api/src/platform/system-identity/staff.ts");
const { STAFF_INVITE_CONFIG, STAFF_INVITE_MAIL, StaffInvites } = await import("../api/src/platform/system-identity/invites.ts");
const { LocalStaffFactors, SYSTEM_IDENTITY_ADMIN, CognitoStaffFactors } = await import("../api/src/platform/system-identity/admin.ts");
const { AccountManagerController, SystemFirmsController } = await import("../api/src/platform/system-console/routes.ts");
const { SystemFirms } = await import("../api/src/platform/system-console/firms.ts");
const { AccountManagers, AM_INACTIVE } = await import("../api/src/platform/system-console/account-manager.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { PgCaseCount } = await import("../api/src/case-count.ts");
const { StorageWatch } = await import("../api/src/platform/entitlements/storage.ts");
const { TEAM_INBOX_SAMPLE } = await import("../api/src/platform/config/settings.ts");
const settingsFeature = (await import("../api/src/features/platform-settings-registry.ts")).default;
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------- the test app
  // The fake clock starts 10 minutes after the real time (whole seconds): the seeded role grants take the database's now(), and
  // a grant ended before it began breaks plat_system_role_grant_ends_later (a fixed start of 6 Dec 06:00 UTC failed every run
  // after it). The margin keeps a slow run's real time from overtaking the clock, which moves only when the test moves it.
  const clock = new (class extends PlatformClock { t = Math.ceil(Date.now() / 1000) * 1000 + 10 * 60_000; override now() { return this.t; } })();
  const mail = fakeMail({ clock: { now: () => new Date(clock.now()) } } as never);
  const firmLocal = new LocalIdentity("pf117b-firm-standin-key-0123456789abcd", () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf117b-system-standin-key-0123456789", () => clock.now());
  const config = { ttlHours: 72, appUrl: "http://studio.example", scrypt: { N: 1024, r: 8, p: 1, keyLen: 64, saltLen: 16 } };
  /** The identity admin port, switched to fail for the one-transaction case. */
  const factors = new (class extends LocalStaffFactors { failing = false; pool = false;
    override async destroyFactors(tx: never, id: string) { if (this.failing) throw new Error("pf117b: the identity admin call failed (Sample)"); return this.pool ? new CognitoStaffFactors().destroyFactors() : super.destroyFactors(tx, id); } })();
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, SystemStaffController, SystemInviteController, SystemFirmsController, AccountManagerController, ...settingsFeature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemStaffAccess, StaffInvites, { provide: STAFF_INVITE_MAIL, useValue: mail }, { provide: STAFF_INVITE_CONFIG, useValue: config },
      { provide: SYSTEM_IDENTITY_ADMIN, useValue: factors },
      { provide: SystemFirms, useFactory: (db: InstanceType<typeof Db>) => new SystemFirms({ db, now: () => clock.now(), cases: (firmKey, tx) => new PgCaseCount(tx, firmKey), deadLetters: async () => [] }), inject: [Db] },
      { provide: AccountManagers, useFactory: (db: InstanceType<typeof Db>, identity: InstanceType<typeof SystemIdentity>) => new AccountManagers({ db, identity, audit: auditEvent, now: () => new Date(clock.now()) }), inject: [Db, SystemIdentity] },
      SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...settingsFeature.providers] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(owner);
  const person = async (name: string, roles: string[], email = `${name.toLowerCase().replace(/\s+/g, ".")}.pf117b@expatready.com`) =>
    (await owner.platSystemStaff.create({ data: { email, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await person("Owner", ["platform-owner"]), OWNER2 = await person("Owner Two", ["platform-owner"]), ADMIN = await person("Admin", ["platform-admin"]);
  const SUPPORT = await person("Support", ["platform-support"]), DANA = await person("Dana", ["platform-support"]), GONE = await person("Gone", ["platform-support"]);
  const RESERVED = await person("Reserved", ["platform-support"], "reserved.pf117b@expatready.example.com");
  const emailOf = (id: string) => sql(`select email from plat_system_staff where id = '${id}'`);
  const signIn = (id: string) => { clock.t = Math.ceil(clock.t / 1000) * 1000 + 1000; return call(base, "POST", "/api/system/session/local", { body: { email: emailOf(id), secondStep: true } }); };
  const tokenOf = async (id: string) => { const r = await signIn(id); if (r.status !== 200) throw new Error(`sign-in ${id}: ${JSON.stringify(r.body)}`); return r.body.token as string; };
  const refusedLines = (id: string, code: string) => Number(sql(`select count(*) from plat_system_audit where staff_id = '${id}' and outcome = 'REFUSED' and code = '${code}'`));
  const setDomains = (v: string) => sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) select gen_random_uuid(), 'staff.approved_email_domains', max(version) + 1, '${v}', 'staff:${OWNER}', 'Sample Owner', 'pf117b check' from plat_setting_version where key = 'staff.approved_email_domains'`);
  const firms = sql(`select f.id from platform_firm f where exists (select 1 from platform_subscription s where s.firm_id = f.id and s.status <> 'ENDED') order by f.key limit 2`).split("\n");
  const [F1, F2] = firms, F3 = F1;   // the Sample seed has two firms: F1 carries the support session and is the second managed firm
  const trail = (firm: string, action: string) => Number(sql(`select count(*) from audit_event where firm_id = '${firm}' and action = '${action}'`));
  const credential = (id: string) => sql(`insert into plat_system_staff_credential (staff_id, hash, salt, params, set_at, second_step_set_at) values ('${id}', 'c2FtcGxl', 'c2FsdA', 'scrypt:N=1024,r=8,p=1,len=64', now(), now())`);
  const hasCredential = (id: string) => sql(`select count(*) from plat_system_staff_credential where staff_id = '${id}'`) === "1";
  const status = (id: string) => sql(`select status from plat_system_staff where id = '${id}'`);

  // ------------------------------------------------------- the sign-in domain check (SA-12-28)
  const before = await signIn(DANA);
  ok("PF-117 pass (SA-12-28): a staff member on an approved domain (expatready.com, the Sample go-live value) signs in", before.status === 200 && !!before.body.token, before.body);
  setDomains('["expatready.ca"]');   // expatready.com removed (Sample)
  const after = await signIn(DANA);
  ok("PF-117 fail (SA-12-28): once expatready.com is removed, their next sign-in is 401 EMAIL_DOMAIN_NOT_APPROVED in words, with exactly one REFUSED line naming them",
    after.status === 401 && after.body.code === "EMAIL_DOMAIN_NOT_APPROVED" && after.body.detail === DOMAIN_NOT_APPROVED && refusedLines(DANA, "EMAIL_DOMAIN_NOT_APPROVED") === 1 && !after.body.token, after.body);
  const reserved = await signIn(RESERVED);
  ok("PF-117 pass (stated): the local stand-in's door lets a reserved test name (expatready.example.com) through as a Sample person; no REFUSED line", reserved.status === 200 && refusedLines(RESERVED, "EMAIL_DOMAIN_NOT_APPROVED") === 0, reserved.body);
  // A Cognito session has no door here: the guard checks it (the same service, a pool-shaped port).
  const cognito = { via: "cognito" as const, verify: async () => ({ via: "cognito" as const, lookup: { staffId: DANA }, authTime: clock.now() / 1000, secondStep: true }) };
  const pooled = new SystemIdentity(app.get(Db), cognito as never, clock, undefined, app.get(ModuleRef));
  const seen: string[] = [];
  const guardRefusal = await pooled.authenticate("pool-token", async (_who, code) => { seen.push(code); }).then(() => null, (e: { getStatus?: () => number; getResponse?: () => { code?: string } }) => ({ status: e.getStatus?.(), code: e.getResponse?.().code }));
  const reservedPool = await new SystemIdentity(app.get(Db), { ...cognito, verify: async () => ({ ...(await cognito.verify()), lookup: { staffId: RESERVED } }) } as never, clock, undefined, app.get(ModuleRef))
    .authenticate("pool-token", async (_w, code) => { seen.push(`reserved:${code}`); }).then(() => "allowed", () => "refused");
  setDomains('["expatready.ca", "expatready.com"]');
  const poolOk = await pooled.authenticate("pool-token").then((s) => s.staffId, () => null);
  ok("PF-117 fail/pass (SA-12-28): a Cognito session on a removed domain is refused by the guard (401 EMAIL_DOMAIN_NOT_APPROVED, its REFUSED line asked for), with no reserved-name exception; with the domain back it passes",
    guardRefusal?.status === 401 && guardRefusal.code === "EMAIL_DOMAIN_NOT_APPROVED" && seen.includes("EMAIL_DOMAIN_NOT_APPROVED") && reservedPool === "refused" && seen.includes("reserved:EMAIL_DOMAIN_NOT_APPROVED") && poolOk === DANA, { guardRefusal, seen, reservedPool, poolOk });
  const back = await signIn(DANA);
  ok("PF-117 pass (SA-12-28): with expatready.com approved again the same person signs in at once (read at each sign-in)", back.status === 200, back.body);
  // Breaker r1 m4: a domains setting that cannot be read refuses the sign-in in words with its REFUSED line, never lets it in.
  // The setting's rows are taken out of this check's own copy (its append-only trigger set aside here only), then put back.
  sql(`alter table plat_setting_version disable trigger user; create table pf117b_keep as select * from plat_setting_version where key = 'staff.approved_email_domains'; delete from plat_setting_version where key = 'staff.approved_email_domains'`);
  const unreadable = await signIn(DANA);
  sql(`insert into plat_setting_version select * from pf117b_keep; drop table pf117b_keep; alter table plat_setting_version enable trigger user`);
  ok("PF-117 fail (breaker r1 m4): an unreadable approved-domains setting refuses the sign-in (401 DOMAINS_UNREADABLE) with exactly one REFUSED line; readable again, it signs in",
    unreadable.status === 401 && unreadable.body.code === "DOMAINS_UNREADABLE" && !unreadable.body.token && refusedLines(DANA, "DOMAINS_UNREADABLE") === 1 && (await signIn(DANA)).status === 200, unreadable.body);

  // ------------------------------------------- deactivation: the factors, one transaction, the support session (SA-7-22)
  credential(GONE); credential(DANA);
  const [sess] = sql(`select id from plat_support_session_start('${F1}', '${GONE}', 'Sample ticket pf117b')`).split("\n");
  ok("PF-117 setup: the person has a password and second step on the stand-in and an open support session in a firm", hasCredential(GONE) && !!sess && sql(`select count(*) from plat_support_session where staff_id = '${GONE}' and ended_at is null`) === "1");
  factors.failing = true;
  let o = await tokenOf(OWNER);
  const broken = await call(base, "POST", `/api/system/staff/${GONE}/deactivate`, { token: o, body: { reason: "Sample: left the team" } });
  ok("PF-117 fail (SA-7-22): when the factor delete fails, nothing is deactivated: still ACTIVE, password and second step kept, the support session still open, sessions not ended; one REFUSED line",
    broken.status >= 500 && status(GONE) === "ACTIVE" && hasCredential(GONE) && sql(`select count(*) from plat_support_session where staff_id = '${GONE}' and ended_at is null`) === "1"
    && sql(`select count(*) from plat_system_staff where id = '${GONE}' and sessions_ended_at is not null`) === "0"
    && Number(sql(`select count(*) from plat_system_audit where route = '/api/system/staff/:id/deactivate' and outcome = 'REFUSED' and target->>'id' = '${GONE}'`)) === 1, { broken: broken.body, status: status(GONE) });
  factors.failing = false;
  const signedBefore = await signIn(GONE);
  o = await tokenOf(OWNER);
  const done = await call(base, "POST", `/api/system/staff/${GONE}/deactivate`, { token: o, body: { reason: "Sample: left the team" } });
  const gone = await signIn(GONE);
  ok("PF-117 pass (SA-7-22): deactivation removes the password and the second step in its transaction; the answer says so; one ALLOWED line",
    done.status === 200 && done.body.status === "DEACTIVATED" && done.body.factorsDestroyed?.password === true && done.body.factorsDestroyed?.secondStep === true && !hasCredential(GONE) && status(GONE) === "DEACTIVATED"
    && Number(sql(`select count(*) from plat_system_audit where route = '/api/system/staff/:id/deactivate' and outcome = 'ALLOWED' and target->>'staffId' = '${GONE}'`)) === 1, done.body);
  ok("PF-117 fail (SA-7-22): after it, a sign-in is refused (401 STAFF_NOT_ACTIVE; the same person signed in just before)", signedBefore.status === 200 && gone.status === 401 && gone.body.code === "STAFF_NOT_ACTIVE" && !gone.body.token, gone.body);
  ok("PF-117 pass (SA-7-22): the open support session ended with the deactivation (end reason 'deactivated'), with one line on that firm's trail",
    done.body.supportSessionsEnded === 1 && sql(`select end_reason from plat_support_session where id = '${sess}'`) === "deactivated" && sql(`select (ended_at is not null)::text from plat_support_session where id = '${sess}'`) === "true"
    && trail(F1, "platform.support_session.ended") === 1, { ended: done.body.supportSessionsEnded });
  ok("PF-117 fail (SA-7-22): another person's open support session is not ended by it, and the end function is refused inside a firm's session",
    (() => { sql(`select id from plat_support_session_start('${F2}', '${SUPPORT}', 'Sample other')`); return sql(`select count(*) from plat_support_session where staff_id = '${SUPPORT}' and ended_at is null`) === "1"; })()
    && refusedBySql(`begin; select set_config('app.firm_id', '${F2}', true); select * from plat_support_session_end_for_staff('${SUPPORT}', 'x'); commit`, /only ExpatReady/, "xr_app")
    && sql(`select count(*) from plat_support_session where staff_id = '${SUPPORT}' and ended_at is null`) === "1");
  // Review r1 I1: on a Cognito server the pool's admin calls are R1.5's; the deactivation still happens, says the pool's
  // removal is pending, and the guard refuses the person's pool session from then on.
  const POOLED = await person("Pooled", ["platform-support"]);
  const poolOf = new SystemIdentity(app.get(Db), { via: "cognito", verify: async () => ({ via: "cognito", lookup: { staffId: POOLED }, authTime: clock.now() / 1000, secondStep: true }) } as never, clock, undefined, app.get(ModuleRef));
  const poolBefore = await poolOf.authenticate("pool-token").then(() => "allowed", () => "refused");
  factors.pool = true;
  o = await tokenOf(OWNER);
  const pooledOut = await call(base, "POST", `/api/system/staff/${POOLED}/deactivate`, { token: o, body: { reason: "Sample: left the team" } });
  factors.pool = false;
  clock.t += 2000;
  const poolAfter = await poolOf.authenticate("pool-token").then(() => "allowed", (e: { getResponse?: () => { code?: string } }) => e.getResponse?.().code);
  ok("PF-117 pass/fail (SA-7-22, review r1 I1): with Cognito's adapter (named, not built: R1.5) the person is still deactivated, the answer says the pool's removal is pending (never 'destroyed'), and the guard refuses their pool session after it",
    poolBefore === "allowed" && pooledOut.status === 200 && status(POOLED) === "DEACTIVATED" && pooledOut.body.factorsDestroyed?.password === false
    && (pooledOut.body.factorsDestroyed as { pendingPool?: boolean } | undefined)?.pendingPool === true && poolAfter === "STAFF_NOT_ACTIVE", { poolBefore, pooledOut: pooledOut.body, poolAfter });

  // -------------------------------------------------------------------------- account managers (SA-2-26, SA-7-30)
  o = await tokenOf(OWNER);
  const setSup = await call(base, "PUT", `/api/system/firms/${F1}/account-manager`, { token: o, body: { staffId: SUPPORT } });
  const s1 = await tokenOf(SUPPORT);
  const bySupport = await call(base, "PUT", `/api/system/firms/${F1}/account-manager`, { token: s1, body: { staffId: OWNER } });
  ok("PF-117 fail (SA-2-26): a Support member is not an eligible account manager (422 ACCOUNT_MANAGER_NOT_ELIGIBLE, the database refuses it too); a Support member cannot set one (403)",
    setSup.status === 422 && setSup.body.code === "ACCOUNT_MANAGER_NOT_ELIGIBLE" && bySupport.status === 403 && sql(`select count(*) from platform_firm_account_manager`) === "0"
    && refusedBySql(`insert into platform_firm_account_manager (firm_id, staff_id, assigned_by, assigned_at) values ('${F1}', '${SUPPORT}', 'ourstaff:${OWNER}', now())`, /account_manager_eligible/), [setSup.body, bySupport.status]);

  o = await tokenOf(OWNER);
  const setA1 = await call(base, "PUT", `/api/system/firms/${F2}/account-manager`, { token: o, body: { staffId: ADMIN } });
  o = await tokenOf(OWNER);
  const setA2 = await call(base, "PUT", `/api/system/firms/${F3}/account-manager`, { token: o, body: { staffId: ADMIN, reason: "Sample: new region" } });
  ok("PF-117 pass (SA-2-26): our Owner sets an Admin as two firms' account manager; each is one line on that firm's trail",
    setA1.status === 200 && setA2.status === 200 && setA1.body.accountManager?.staffId === ADMIN && trail(F2, "platform.firm.account_manager_set") === 1 && trail(F3, "platform.firm.account_manager_set") === 1, [setA1.body, setA2.body]);
  o = await tokenOf(OWNER);
  const deact = await call(base, "POST", `/api/system/staff/${ADMIN}/deactivate`, { token: o, body: { reason: "Sample: left the team" } });
  const listed = (deact.body.accountManagerOf ?? []).map((f) => f.firmId).sort().join();
  const eligible = (deact.body.handover?.eligible ?? []).map((e) => e.staffId);
  ok("PF-117 pass (SA-7-30): deactivating an account manager is never refused; the answer lists their two firms and offers only active Owners and Admins; each firm gets its fallback line",
    deact.status === 200 && status(ADMIN) === "DEACTIVATED" && listed === [F2, F3].sort().join() && eligible.includes(OWNER) && eligible.includes(OWNER2) && !eligible.includes(SUPPORT) && !eligible.includes(ADMIN)
    && trail(F2, "platform.firm.account_manager_inactive") === 1 && trail(F3, "platform.firm.account_manager_inactive") === 1, deact.body);
  o = await tokenOf(OWNER);
  const toSupport = await call(base, "POST", `/api/system/staff/${ADMIN}/handover`, { token: o, body: { to: SUPPORT } });
  o = await tokenOf(OWNER);
  const toGone = await call(base, "POST", `/api/system/staff/${ADMIN}/handover`, { token: o, body: { to: ADMIN } });
  o = await tokenOf(OWNER);
  const stray = await call(base, "POST", `/api/system/staff/${ADMIN}/handover`, { token: o, body: { to: OWNER2, firms: [F2, randomUUID()] } });
  ok("PF-117 fail (SA-2-26): a handover to a Support member, to the deactivated person, or of a firm they do not manage is refused; nothing moved",
    toSupport.status === 422 && toSupport.body.code === "ACCOUNT_MANAGER_NOT_ELIGIBLE" && toGone.status === 422 && stray.status === 422 && stray.body.code === "NOT_THEIR_FIRM"
    && sql(`select count(*) from platform_firm_account_manager where staff_id = '${ADMIN}'`) === "2" && trail(F2, "platform.firm.account_manager_reassigned") === 0, [toSupport.body, toGone.body.code, stray.body.code]);
  o = await tokenOf(OWNER);
  const moved = await call(base, "POST", `/api/system/staff/${ADMIN}/handover`, { token: o, body: { to: OWNER2, firms: [F3] } });
  ok("PF-117 pass (SA-2-26): a handover to an Owner reassigns the chosen firm, one line on its trail naming before and after; the other is left",
    moved.status === 200 && moved.body.moved?.map((f) => f.firmId).join() === F3 && moved.body.left?.map((f) => f.firmId).join() === F2
    && sql(`select staff_id from platform_firm_account_manager where firm_id = '${F3}'`) === OWNER2 && trail(F3, "platform.firm.account_manager_reassigned") === 1
    && sql(`select detail->>'accountManager_after' from audit_event where firm_id = '${F3}' and action = 'platform.firm.account_manager_reassigned'`) === OWNER2 && sql(`select detail->>'accountManager_before' from audit_event where firm_id = '${F3}' and action = 'platform.firm.account_manager_reassigned'`) === ADMIN, moved.body);

  o = await tokenOf(OWNER);
  const toSelf = await call(base, "POST", `/api/system/staff/${OWNER2}/handover`, { token: o, body: { to: OWNER2 } });
  ok("PF-117 fail (SA-2-26): a handover from an active account manager to themself is refused (422 ACCOUNT_MANAGER_NOT_ELIGIBLE); nothing moved, no line",
    toSelf.status === 422 && toSelf.body.code === "ACCOUNT_MANAGER_NOT_ELIGIBLE" && sql(`select staff_id from platform_firm_account_manager where firm_id = '${F3}'`) === OWNER2 && trail(F3, "platform.firm.account_manager_reassigned") === 1, toSelf.body);

  // Breaker r1 m1, r2 m2: the caller is read again under the staff lock: signed out, or their roles changed, while the change
  // waited → refused, nothing saved. The lock is held here while the caller's row changes, then let go.
  const raced = async (change: () => string) => {
    const t = await tokenOf(OWNER);
    let pending: Promise<Res> | undefined;
    await owner.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`select pg_advisory_xact_lock(hashtext('plat_system_staff_access'))`);
      pending = call(base, "PUT", `/api/system/firms/${F2}/account-manager`, { token: t, body: { staffId: OWNER } });
      await new Promise((r) => setTimeout(r, 700));
      await tx.$executeRawUnsafe(change());
    }, { timeout: 10_000 });
    return pending!;
  };
  const signedOut = await raced(() => `update plat_system_staff set sessions_ended_at = to_timestamp(${clock.now() / 1000}) where id = '${OWNER}'`);
  const rolesMoved = await raced(() => `insert into plat_system_role_grant (id, staff_id, role_code) values (gen_random_uuid(), '${OWNER}', 'platform-content-publisher')`);
  sql(`update plat_system_role_grant set ended_at = now() where staff_id = '${OWNER}' and role_code = 'platform-content-publisher' and ended_at is null`);
  ok("PF-117 fail (breaker r1 m1, r2 m2): a caller signed out (401 SESSION_REVOKED) or whose roles changed (409 ROLES_CHANGED) while the change waited for the lock is refused; nothing saved",
    signedOut.status === 401 && signedOut.body.code === "SESSION_REVOKED" && rolesMoved.status === 409 && rolesMoved.body.code === "ROLES_CHANGED"
    && sql(`select staff_id from platform_firm_account_manager where firm_id = '${F2}'`) === ADMIN, [signedOut.status, signedOut.body.code, rolesMoved.status, rolesMoved.body.code]);

  // -------------------------------------------- "account manager inactive": our staff only; alerts (SA-7-30, SA-2-26)
  o = await tokenOf(OWNER);
  const f2 = await call(base, "GET", `/api/system/firms/${F2}`, { token: o });
  const f3 = await call(base, "GET", `/api/system/firms/${F3}`, { token: o });
  ok("PF-117 pass (SA-7-30): our firm record shows \"account manager inactive\" for the firm not handed over, and the new active account manager for the other",
    f2.status === 200 && f2.body.accountManager?.note === AM_INACTIVE && f2.body.accountManager?.active === false && f3.body.accountManager?.staffId === OWNER2 && f3.body.accountManager?.note === null, [f2.body.accountManager, f3.body.accountManager]);
  const firmStaff = sql(`select s.email from platform_staff s where s.firm_id = '${F2}' and s.status = 'ACTIVE' order by s.email limit 1`);
  const firmSign = await call(base, "POST", "/api/platform/session/local", { body: { firmKey: sql(`select key from platform_firm where id = '${F2}'`), email: firmStaff, secondStep: true } });
  const ft = firmSign.body.token;
  const firmMe = await call(base, "GET", "/api/platform/me", { token: ft });
  const firmOnSystem = await call(base, "GET", `/api/system/firms/${F2}`, { token: ft });
  const firmReads = sql(`begin; select set_config('app.firm_id', '${F2}', true); select count(*) from plat_system_staff; commit`, "xr_app").split("\n").filter((l) => /^\d+$/.test(l)).join();
  ok("PF-117 fail (SA-7-30): never on a firm route: the firm's own staff get 403 on our firm record, their own answers never carry the words, and their session reads none of our staff",
    firmSign.status === 200 && firmMe.status === 200 && !firmMe.text.includes(AM_INACTIVE) && firmOnSystem.status === 403 && !firmOnSystem.text.includes(AM_INACTIVE) && firmReads === "0", { me: firmMe.status, sys: firmOnSystem.status, firmReads });

  const used = { bytes: 0 };
  const watch = new StorageWatch({ db: app.get(Db), files: { usedBytes: async () => used.bytes }, mail, now: () => clock.now() });
  sql(`update platform_plan_limit set limit_value = 1 where metric = 'STORAGE_MB' and plan_id in (select plan_id from platform_subscription where firm_id in ('${F1}', '${F2}'))`);
  const inbox = (to: string) => mail.inbox(to).filter((m) => m.templateKey === "platform.storage_over_team").length;
  used.bytes = 5 * 1024 * 1024;
  const teamBefore = inbox(TEAM_INBOX_SAMPLE);
  await withFirm(F2, () => watch.measure(F2));
  ok("PF-117 fail (SA-7-30): the firm whose account manager is inactive: its storage alert goes to the shared team inbox, not to them; the fallback is one line on its trail",
    inbox(TEAM_INBOX_SAMPLE) === teamBefore + 1 && inbox(emailOf(ADMIN)) === 0 && trail(F2, "platform.firm.account_manager_alert_fallback") === 1, { team: inbox(TEAM_INBOX_SAMPLE), admin: inbox(emailOf(ADMIN)) });
  await withFirm(F3, () => watch.measure(F3));
  ok("PF-117 pass (SA-2-26): a firm with an active account manager: its storage alert goes to them, not the team inbox, and no fallback line",
    inbox(emailOf(OWNER2)) === 1 && inbox(TEAM_INBOX_SAMPLE) === teamBefore + 1 && trail(F3, "platform.firm.account_manager_alert_fallback") === 0, { owner2: inbox(emailOf(OWNER2)) });
  o = await tokenOf(OWNER);
  const rest = await call(base, "POST", `/api/system/staff/${ADMIN}/handover`, { token: o, body: { to: OWNER } });
  used.bytes = 0; await withFirm(F2, () => watch.measure(F2));
  clock.t += 60_000; used.bytes = 5 * 1024 * 1024; await withFirm(F2, () => watch.measure(F2));
  o = await tokenOf(OWNER);
  const f2b = await call(base, "GET", `/api/system/firms/${F2}`, { token: o });
  ok("PF-117 pass (SA-2-26): once reassigned (all remaining firms, no list), the next alert goes to the new account manager and the firm no longer shows inactive",
    rest.status === 200 && rest.body.moved?.map((f) => f.firmId).join() === F2 && inbox(emailOf(OWNER)) === 1 && inbox(TEAM_INBOX_SAMPLE) === teamBefore + 1 && f2b.body.accountManager?.note === null && f2b.body.accountManager?.staffId === OWNER,
    { rest: rest.body, owner: inbox(emailOf(OWNER)), am: f2b.body.accountManager });

  // Review r1 (question): an account manager who loses the Owner or Admin role counts as inactive, as a deactivated one does.
  sql(`update plat_system_role_grant set ended_at = now() where staff_id = '${OWNER2}' and ended_at is null`);
  o = await tokenOf(OWNER);
  const lost = await call(base, "GET", `/api/system/firms/${F3}`, { token: o });
  const lostInbox = sql(`select coalesce(email, 'none') || '/' || active::text from platform_firm_account_manager_inbox('${F3}')`);
  // QA-887: dated by this check's app clock, as the app's own grants are (the database's now() is the real time).
  sql(`insert into plat_system_role_grant (id, staff_id, role_code, granted_at) values (gen_random_uuid(), '${OWNER2}', 'platform-owner', to_timestamp(${clock.now() / 1000}))`);
  o = await tokenOf(OWNER);
  const regained = await call(base, "GET", `/api/system/firms/${F3}`, { token: o });
  ok("PF-117 fail/pass (SA-2-26, review r1): an account manager whose Owner role ended shows \"account manager inactive\" and gets no alert email; with the role back, active again",
    lost.body.accountManager?.note === AM_INACTIVE && lostInbox === "none/false" && regained.body.accountManager?.active === true && regained.body.accountManager?.note === null, { lost: lost.body.accountManager, lostInbox, regained: regained.body.accountManager });

  // Breaker r1 m2: an empty list is a field to fix, never "manages no firms".
  o = await tokenOf(OWNER);
  const empty = await call(base, "POST", `/api/system/staff/${OWNER2}/handover`, { token: o, body: { to: OWNER, firms: [] } });
  ok("PF-117 fail (breaker r1 m2): a handover with an empty firm list is 422 naming firms, nothing moved", empty.status === 422 && !!empty.body.fields?.firms && sql(`select staff_id from platform_firm_account_manager where firm_id = '${F3}'`) === OWNER2, empty.body);
  // Breaker r1 M1: a role change that ends the last Owner or Admin role makes them inactive, with each firm's line and the prompt.
  const inactiveBefore = trail(F3, "platform.firm.account_manager_inactive");
  o = await tokenOf(OWNER);
  const demoted = await call(base, "PUT", `/api/system/staff/${OWNER2}/roles`, { token: o, body: { roles: ["platform-support"], reason: "Sample: moved to support" } });
  const demotedBody = demoted.body as Body & { roles?: string[] };
  o = await tokenOf(OWNER);
  const f3d = await call(base, "GET", `/api/system/firms/${F3}`, { token: o });
  ok("PF-117 fail (SA-7-30, breaker r1 M1): an account manager moved to Support: the answer lists their firm for the handover, the firm gets its fallback line and shows inactive",
    demoted.status === 200 && demotedBody.accountManagerOf?.map((f) => f.firmId).join() === F3 && !!demotedBody.handover?.eligible.length && trail(F3, "platform.firm.account_manager_inactive") === inactiveBefore + 1 && f3d.body.accountManager?.note === AM_INACTIVE, demoted.body);
  o = await tokenOf(OWNER);
  const plainRoles = await call(base, "PUT", `/api/system/staff/${SUPPORT}/roles`, { token: o, body: { roles: ["platform-support", "platform-content-publisher"] } });
  ok("PF-117 pass (breaker r1 M1): a role change of someone who manages no firm answers as before (no handover)", plainRoles.status === 200 && !("handover" in plainRoles.body), plainRoles.body);
  // QA-887: a grant dated a second after both the app's and the database's clocks (clock skew) still ends: 200, ended at its
  // own start (never before it), one ALLOWED line; before the fix this was a 500 (plat_system_role_grant_ends_later).
  const SKEW = await person("Skew", ["platform-support"]);
  sql(`insert into plat_system_role_grant (id, staff_id, role_code, granted_at) values (gen_random_uuid(), '${SKEW}', 'platform-content-publisher', greatest(now(), to_timestamp(${clock.now() / 1000})) + interval '1 second')`);
  o = await tokenOf(OWNER);
  const skewed = await call(base, "PUT", `/api/system/staff/${SKEW}/roles`, { token: o, body: { roles: ["platform-support"] } });
  ok("PF-117 fail (QA-887): a role removed from a grant dated a second in the future (clock skew) is 200, ended at its own start, one ALLOWED line; never a 500",
    skewed.status === 200 && sql(`select count(*) from plat_system_role_grant where staff_id = '${SKEW}' and role_code = 'platform-content-publisher' and ended_at is not null and ended_at = granted_at`) === "1"
    && sql(`select count(*) from plat_system_role_grant where staff_id = '${SKEW}' and ended_at is null`) === "1"
    && Number(sql(`select count(*) from plat_system_audit where route = '/api/system/staff/:id/roles' and outcome = 'ALLOWED' and target->>'staffId' = '${SKEW}'`)) === 1, skewed.body);
  // Breaker r1 M2: a reactivated account manager is a new hire: their firms are released (each its line), never theirs again.
  o = await tokenOf(OWNER);
  const off2 = await call(base, "POST", `/api/system/staff/${OWNER2}/deactivate`, { token: o, body: { reason: "Sample: left" } });
  o = await tokenOf(OWNER);
  const on2 = await call(base, "POST", `/api/system/staff/${OWNER2}/reactivate`, { token: o, body: { reason: "Sample: back" } });
  o = await tokenOf(OWNER);
  const f3r = await call(base, "GET", `/api/system/firms/${F3}`, { token: o });
  ok("PF-117 fail (SA-7-23, breaker r1 M2): reactivating a former account manager releases their firm (no account manager, one line on its trail); it never silently becomes theirs again",
    off2.status === 200 && on2.status === 200 && sql(`select count(*) from platform_firm_account_manager where staff_id = '${OWNER2}'`) === "0" && f3r.body.accountManager === null && trail(F3, "platform.firm.account_manager_released") === 1, { off2: off2.status, on2: on2.body, am: f3r.body.accountManager });

  // ------------------------------------------------------------------------------ the migration and its rollback
  ok(`PF-117 part 2: the migration has its own stamp, after every one before it`, !!NEW && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  const prior = all.filter((d) => d < NEW);
  for (const d of prior) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `create table if not exists "_prisma_migrations" ("migration_name" text)`);
  const shape = () => sqlOn(EMPTY, `select count(*) from pg_class c where c.relname = 'platform_firm_account_manager' and c.relrowsecurity and c.relforcerowsecurity`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_proc where proname in ('platform_firm_account_manager_eligible', 'platform_firm_account_manager_inbox', 'plat_support_session_end_for_staff')`);
  const s0 = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const s1b = shape();
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql"), true);
  const s2 = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const s3 = shape();
  ok("PF-117 pass/fail: the migration applies (one forced table, three functions), its rollback removes all of it in one transaction, and it applies again", s0 === "0/0" && s1b === "1/3" && s2 === "0/0" && s3 === "1/3", { s0, s1b, s2, s3 });
  for (const d of all.filter((x) => x > NEW)) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `drop table "_prisma_migrations"`);
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--script"], { cwd: STUDIO, encoding: "utf8" });
  const ours = `${diff.stdout}`.split("\n").filter((l) => /platform_firm_account_manager/.test(l));
  ok("PF-117 pass: prisma migrate diff between the fully migrated database and the schema names nothing of the account manager table", diff.status === 0 && ours.length === 0, `${ours.join("\n")}${diff.stderr}`.slice(0, 800));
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
