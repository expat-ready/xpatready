// PF-117 part 1 (R1.117; BACKLOG row PF-117; SA-7-4, SA-7-5, SA-7-6, SA-7-15, SA-7-23, SA-12-28): invites for ExpatReady's
// own staff. Each "Done when" line of part 1 with a pass and a fail: an invite on the Sample approved domain sends one link
// and one on another domain is a 422 naming the email with no mail; only system/platform-user:manage invites; the link
// sets a password and the second step at 71:59, and is refused at 72:01 and on a second use; Resend voids the earlier
// link and the new one works; a cancelled invite's link is refused; reactivation sends a fresh invite and refuses a domain
// no longer approved; the list filters by status, role and country and hides Deactivated unless asked; the database holds
// no raw token; the migration applies and rolls back, and prisma migrate diff is empty.
// One process: scratch databases, a small Nest app of PF-4's, PF-4s's and PF-115's own classes with a fake mail (PF-19p's
// fakeMail: nothing leaves the machine) on a fake clock. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf117_invites.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261204123000_shared__pf117_staff_invites";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf117_${process.pid}`, EMPTY = `xr_studio_pf117_empty_${process.pid}`;
const WORK = join(STUDIO, "var", `pf117-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string, single = false) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const refusedBySql = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

type Row = { staffId: string; name: string; email: string; status: string; roles: { code: string }[]; countries: string[]; lastSignInAt: string | null };
type Body = { code?: string; detail?: string; token?: string; staffId?: string; status?: string; next?: string; countries?: string[]; inviteExpiresAt?: string;
  fields?: Record<string, string | undefined>; staff?: Row[]; name?: string; email?: string };
type Res = { status: number; body: Body };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 800)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf117-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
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
const { SystemIdentityController, SystemInviteController, SystemStaffController } = await import("../api/src/platform/system-identity/routes.ts");
const { SystemStaffAccess } = await import("../api/src/platform/system-identity/staff.ts");
const { STAFF_INVITE_CONFIG, STAFF_INVITE_MAIL, StaffInvites, inviteTtlHours, statusOf } = await import("../api/src/platform/system-identity/invites.ts");
const settingsFeature = (await import("../api/src/features/platform-settings-registry.ts")).default;
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------- the test app
  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-04T06:00:00Z"); override now() { return this.t; } })();
  const mail = fakeMail({ clock: { now: () => new Date(clock.now()) } } as never);
  const firmLocal = new LocalIdentity("pf117-firm-standin-key-0123456789abcdef", () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf117-system-standin-key-0123456789ab", () => clock.now());
  // scrypt: the app's parameters are PF-4pa's (N=2^17); the check uses smaller ones, through the config only.
  const config = { ttlHours: 72, appUrl: "http://studio.example", scrypt: { N: 1024, r: 8, p: 1, keyLen: 64, saltLen: 16 } };
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, SystemStaffController, SystemInviteController, ...settingsFeature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemStaffAccess, StaffInvites, { provide: STAFF_INVITE_MAIL, useValue: mail }, { provide: STAFF_INVITE_CONFIG, useValue: config },
      SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...settingsFeature.providers] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(owner);
  const person = async (name: string, roles: string[], email = `${name.toLowerCase().replace(/\s+/g, ".")}.pf117@expatready.com`) =>
    (await owner.platSystemStaff.create({ data: { email, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await person("Owner", ["platform-owner"]), ADMIN = await person("Admin", ["platform-admin"]), SUPPORT = await person("Support", ["platform-support"]);
  const tokenOf = async (id: string) => {
    clock.t = Math.ceil(clock.t / 1000) * 1000 + 1000;   // a sign-in on a whole second, after anything before it
    const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email;
    const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } });
    if (r.status !== 200) throw new Error(`sign-in ${id}: ${JSON.stringify(r.body)}`);
    return r.body.token as string;
  };
  const S = "/api/system/staff", ACCEPT = "/api/system/invites/accept", LOOK = "/api/system/invites/look";
  const lines = (outcome: string, route: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and route = '${route}'`));
  const linkOf = (to: string) => { const m = mail.inbox(to).at(-1); const t = m ? /#token=([A-Za-z0-9_-]{43})/.exec(m.text)?.[1] : undefined; return t ?? ""; };
  const listOf = async (q = "", token?: string) => (await call(base, "GET", `${S}${q}`, { token: token ?? await tokenOf(OWNER) })).body.staff ?? [];
  const PW = "Sample-Passw0rd-long", T0 = clock.t;

  // --------------------------------------------------- invite on an approved domain (SA-7-5, SA-7-6, SA-12-28)
  let o = await tokenOf(OWNER);
  const sentBefore = mail.sent.length;
  const good = await call(base, "POST", S, { token: o, body: { email: "New@ExpatReady.com", displayName: "Sample New Person", roles: ["platform-support"] } });
  const NEWP = good.body.staffId as string, tokNew = linkOf("new@expatready.com");
  const m = mail.inbox("new@expatready.com");
  ok("PF-117 pass (SA-7-5, SA-7-6): an Owner invites new@expatready.com (the Sample approved domain) → 201 Invited, one platform account email with one link, one ALLOWED line",
    good.status === 201 && good.body.status === "Invited" && m.length === 1 && mail.sent.length === sentBefore + 1 && !!tokNew && m[0].platformAccount === true && m[0].class === "TRANSACTIONAL"
    && m[0].text.includes(`http://studio.example/system/accept-invite#token=${tokNew}`) && lines("ALLOWED", S) === 1, { good, sent: mail.sent.length });
  const exp = Date.parse(good.body.inviteExpiresAt ?? "");
  ok("PF-117 pass (SA-7-5): the link is valid 72 hours (INVITE_TTL_HOURS; unset reads 72, a bad value stops the start-up naming it)",
    exp - clock.t === 72 * 3_600_000 && inviteTtlHours({}) === 72 && inviteTtlHours({ INVITE_TTL_HOURS: "24" }) === 24
    && (() => { try { inviteTtlHours({ INVITE_TTL_HOURS: "0" }); return false; } catch (e) { return /INVITE_TTL_HOURS/.test(String(e)); } })(), { exp, now: clock.t });
  o = await tokenOf(OWNER);
  const sentBad = mail.sent.length;
  const bad = await call(base, "POST", S, { token: o, body: { email: "new@gmail.com", displayName: "Sample Outsider", roles: ["platform-support"] } });
  ok("PF-117 fail (SA-7-6, SA-12-28): an invite to new@gmail.com is 422 EMAIL_DOMAIN_NOT_APPROVED naming the email in the email field; no mail, nobody created, one REFUSED line",
    bad.status === 422 && bad.body.code === "EMAIL_DOMAIN_NOT_APPROVED" && /new@gmail\.com/.test(bad.body.fields?.email ?? "") && mail.sent.length === sentBad
    && sql(`select count(*) from plat_system_staff where email = 'new@gmail.com'`) === "0" && lines("REFUSED", S) === 1, bad);
  const sub = await call(base, "POST", S, { token: o, body: { email: "new@mail.expatready.com", displayName: "Sample Sub", roles: [] } });
  ok("PF-117 fail (SA-7-6): a subdomain of an approved domain is not approved (422)", sub.status === 422 && sub.body.code === "EMAIL_DOMAIN_NOT_APPROVED", sub);
  const pub = await call(base, "POST", S, { token: o, body: { email: "writer.pf117@expatready.com", displayName: "Sample Writer", roles: ["platform-content-publisher"] } });
  ok("PF-117 pass (SA-7-5): a Content publisher invited with no countries is pre-set to Canada (CA); countries given are kept",
    pub.status === 201 && JSON.stringify(pub.body.countries) === '["CA"]' && sql(`select string_agg(country_code, ',') from plat_system_staff_country where staff_id = '${pub.body.staffId}'`) === "CA", pub);

  // --------------------------------------------------------------- only system/platform-user:manage (SA-7-4)
  const a = await tokenOf(ADMIN), sentAdmin = mail.sent.length;
  const byAdmin = await call(base, "POST", S, { token: a, body: { email: "admin.made@expatready.com", displayName: "Sample Made", roles: [] } });
  ok("PF-117 fail (SA-7-4): an Admin (no system/platform-user:manage) inviting is 403 MISSING_PERMISSION; no mail, nobody created",
    byAdmin.status === 403 && byAdmin.body.code === "MISSING_PERMISSION" && mail.sent.length === sentAdmin && sql(`select count(*) from plat_system_staff where email = 'admin.made@expatready.com'`) === "0", byAdmin);
  const sup = await tokenOf(SUPPORT);
  const supResend = await call(base, "POST", `${S}/${NEWP}/resend-invite`, { token: sup, body: {} });
  ok("PF-117 fail (SA-7-4): Support resending is 403", supResend.status === 403, supResend);

  // ------------------------------------------- the link: 71:59 sets the password and second step; 72:01 refused
  const looked = await call(base, "POST", LOOK, { body: { token: tokNew } });
  ok("PF-117 pass: the link's page reads who it is for and that a password is next (no session)", looked.status === 200 && looked.body.email === "new@expatready.com" && looked.body.next === "password", looked);
  o = await tokenOf(OWNER);
  const late = await call(base, "POST", S, { token: o, body: { email: "late.pf117@expatready.com", displayName: "Sample Late", roles: ["platform-auditor"] } });
  const tokLate = linkOf("late.pf117@expatready.com");
  // NEWP's invite was sent at T0 + 1s (its Owner's sign-in second); late's a few seconds after. Move to 71:59 after NEWP's.
  const sentNew = Date.parse(sql(`select to_char(sent_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from plat_system_staff_invite where staff_id = '${NEWP}'`));
  clock.t = sentNew + (71 * 60 + 59) * 60_000;
  const pw1 = await call(base, "POST", ACCEPT, { body: { token: tokNew, password: PW } });
  const midStatus = (await listOf("?status=Setup%20incomplete")).some((r) => r.staffId === NEWP);
  clock.t = sentNew + (71 * 60 + 59) * 60_000 + 500;
  const step2 = await call(base, "POST", ACCEPT, { body: { token: tokNew, secondStep: true } });
  const cred = sql(`select (hash <> '') || ',' || (second_step_set_at is not null) || ',' || params from plat_system_staff_credential where staff_id = '${NEWP}'`);
  ok("PF-117 pass (SA-7-5): at 71:59 the link sets the password (next: second step; the list reads Setup incomplete), then the second step (done); the stand-in keeps a scrypt hash, never the password",
    pw1.status === 200 && pw1.body.next === "second-step" && midStatus && step2.status === 200 && step2.body.next === "done" && cred === "true,true,scrypt:N=1024,r=8,p=1,len=64"
    && sql(`select count(*) from plat_system_staff_credential where hash like '%${PW}%' or salt like '%${PW}%'`) === "0" && lines("ALLOWED", ACCEPT) === 2, { pw1, step2, cred, midStatus });
  const again = await call(base, "POST", ACCEPT, { body: { token: tokNew, password: PW, secondStep: true } });
  ok("PF-117 fail (SA-7-6): the same link a second time is refused in words (410 INVITE_USED), one REFUSED line naming the person",
    again.status === 410 && again.body.code === "INVITE_USED" && /already been used/.test(again.body.detail ?? "") && lines("REFUSED", ACCEPT) === 1, again);
  const sentLate = Date.parse(sql(`select to_char(sent_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from plat_system_staff_invite where staff_id = '${late.body.staffId}'`));
  clock.t = sentLate + (72 * 60 + 1) * 60_000;
  const expired = await call(base, "POST", ACCEPT, { body: { token: tokLate, password: PW, secondStep: true } });
  ok("PF-117 fail (SA-7-6): at 72:01 the link is refused in words (410 INVITE_EXPIRED); no password stored; the list reads Invite expired",
    expired.status === 410 && expired.body.code === "INVITE_EXPIRED" && /expired/.test(expired.body.detail ?? "") && sql(`select count(*) from plat_system_staff_credential where staff_id = '${late.body.staffId}'`) === "0"
    && (await listOf("?status=Invite%20expired")).some((r) => r.staffId === late.body.staffId), expired);
  const nobody = await call(base, "POST", ACCEPT, { body: { token: "x".repeat(43), password: PW } });
  const short = await call(base, "POST", ACCEPT, { body: { token: tokLate, password: "short" } });
  ok("PF-117 fail: an unknown token is 404 in words naming nobody; a password under 12 characters is 422 naming password",
    nobody.status === 404 && nobody.body.code === "INVITE_NOT_FOUND" && short.status === 422 && !!short.body.fields?.password, { nobody, short });

  // ---------------------------------------------------- Resend voids the earlier link; Cancel (SA-7-6)
  o = await tokenOf(OWNER);
  const re = await call(base, "POST", `${S}/${late.body.staffId}/resend-invite`, { token: o, body: {} });
  const tokLate2 = linkOf("late.pf117@expatready.com");
  const oldLink = await call(base, "POST", ACCEPT, { body: { token: tokLate, password: PW, secondStep: true } });
  const newLink = await call(base, "POST", ACCEPT, { body: { token: tokLate2, password: PW, secondStep: true } });
  ok("PF-117 pass/fail (SA-7-6): Resend sends a fresh link (one more email) and voids the earlier one (410 INVITE_REPLACED); the new link works",
    re.status === 200 && tokLate2 && tokLate2 !== tokLate && mail.inbox("late.pf117@expatready.com").length === 2 && oldLink.status === 410 && oldLink.body.code === "INVITE_REPLACED" && newLink.status === 200 && newLink.body.next === "done", { re, oldLink, newLink });
  o = await tokenOf(OWNER);
  const done = await call(base, "POST", `${S}/${NEWP}/resend-invite`, { token: o, body: {} });
  ok("PF-117 fail: Resend for someone already set up is 409 ALREADY_SET_UP", done.status === 409 && done.body.code === "ALREADY_SET_UP", done);
  const c = await call(base, "POST", S, { token: o, body: { email: "cancel.pf117@expatready.com", displayName: "Sample Cancelled", roles: ["platform-billing-ops"] } });
  const tokC = linkOf("cancel.pf117@expatready.com");
  const cancelled = await call(base, "POST", `${S}/${c.body.staffId}/cancel-invite`, { token: o, body: { reason: "hired elsewhere" } });
  const cLink = await call(base, "POST", ACCEPT, { body: { token: tokC, password: PW, secondStep: true } });
  const cTwice = await call(base, "POST", `${S}/${c.body.staffId}/cancel-invite`, { token: o, body: {} });
  ok("PF-117 pass/fail (SA-7-6): a pending invite is cancelled (200, audited with its reason); its link is refused (410 INVITE_CANCELLED); cancelling again is 409 NO_PENDING_INVITE",
    cancelled.status === 200 && cLink.status === 410 && cLink.body.code === "INVITE_CANCELLED" && cTwice.status === 409 && cTwice.body.code === "NO_PENDING_INVITE"
    && sql(`select reason from plat_system_audit where route = '/api/system/staff/:id/cancel-invite' and outcome = 'ALLOWED'`) === "hired elsewhere", { cancelled, cLink, cTwice });

  // --------------------------------- reactivation: a fresh invite, as a new hire; the domain checked again (SA-7-23)
  o = await tokenOf(OWNER);
  await call(base, "POST", `${S}/${NEWP}/deactivate`, { token: o, body: { reason: "left" } });
  const sentRe = mail.inbox("new@expatready.com").length;
  const react = await call(base, "POST", `${S}/${NEWP}/reactivate`, { token: o, body: {} });
  const tokRe = linkOf("new@expatready.com");
  ok("PF-117 pass (SA-7-23): reactivation sends a fresh invite (one more email; status Invited); the old password and second step are gone, and the new link sets new ones",
    react.status === 200 && react.body.status === "Invited" && mail.inbox("new@expatready.com").length === sentRe + 1 && tokRe !== tokNew
    && sql(`select count(*) from plat_system_staff_credential where staff_id = '${NEWP}'`) === "0" && (await listOf("?status=Invited")).some((r) => r.staffId === NEWP)
    && (await call(base, "POST", ACCEPT, { body: { token: tokRe, password: `${PW}-2`, secondStep: true } })).status === 200, react);
  // The Canadian domain approved for a while (a version through the registry's table), a person invited on it, then removed.
  const addDomains = (v: string) => sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) select gen_random_uuid(), 'staff.approved_email_domains', max(version) + 1, '${v}', 'staff:${OWNER}', 'Sample Owner', 'pf117 check' from plat_setting_version where key = 'staff.approved_email_domains'`);
  addDomains(`["expatready.ca", "expatready.com"]`);
  o = await tokenOf(OWNER);
  const ca = await call(base, "POST", S, { token: o, body: { email: "maple.pf117@expatready.ca", displayName: "Sample Maple", roles: ["platform-support"] } });
  await call(base, "POST", `${S}/${ca.body.staffId}/deactivate`, { token: o, body: { reason: "left" } });
  addDomains(`["expatready.com"]`);
  const sentCa = mail.sent.length;
  const caBack = await call(base, "POST", `${S}/${ca.body.staffId}/reactivate`, { token: o, body: {} });
  ok("PF-117 fail (SA-7-23, SA-7-6): reactivating someone whose domain is no longer approved is 422 naming the email; still Deactivated, no mail",
    ca.status === 201 && caBack.status === 422 && caBack.body.code === "EMAIL_DOMAIN_NOT_APPROVED" && /maple\.pf117@expatready\.ca/.test(caBack.body.fields?.email ?? "")
    && sql(`select status from plat_system_staff where id = '${ca.body.staffId}'`) === "DEACTIVATED" && mail.sent.length === sentCa, caBack);

  // ------------------------------------------------------------------------------- the staff list (SA-7-15)
  const everyone = await listOf();
  const withGone = await listOf("?showDeactivated=true");
  const auditors = await listOf("?role=platform-auditor"), inCa = await listOf("?country=ca"), gone = await listOf("?status=Deactivated");
  const ownerRow = everyone.find((r) => r.staffId === OWNER);
  ok("PF-117 pass (SA-7-15): the list gives name, email, roles, status, last sign-in and countries; Deactivated hidden unless showDeactivated=true",
    !!ownerRow && ownerRow.status === "Active" && !!ownerRow.lastSignInAt && ownerRow.roles[0].code === "platform-owner" && Array.isArray(ownerRow.countries)
    && !everyone.some((r) => r.status === "Deactivated") && withGone.some((r) => r.staffId === ca.body.staffId && r.status === "Deactivated"), { ownerRow, n: everyone.length });
  ok("PF-117 pass/fail (SA-7-15): filters by role (Auditor: only the late person), country (CA: only the Content publisher) and status (Deactivated)",
    auditors.length === 1 && auditors[0].staffId === late.body.staffId && inCa.length === 1 && inCa[0].staffId === pub.body.staffId && gone.length === 1 && gone[0].staffId === ca.body.staffId,
    { auditors: auditors.map((r) => r.name), inCa: inCa.map((r) => r.name), gone: gone.map((r) => r.name) });
  const supList = await call(base, "GET", S, { token: await tokenOf(SUPPORT) }), badQ = await call(base, "GET", `${S}?status=Sleeping`, { token: await tokenOf(OWNER) });
  ok("PF-117 fail (SA-7-15): Support (no system/platform-user:list) gets 403; an unknown status is 422", supList.status === 403 && badQ.status === 422, { supList, badQ });
  const now = new Date();
  ok("PF-117 pass: statusOf's words for each case (never invited Active; open Invited; password set Setup incomplete; past its time Invite expired; cancelled Setup incomplete; Deactivated)",
    statusOf({ status: "ACTIVE" }, null, now) === "Active" && statusOf({ status: "ACTIVE" }, { sentAt: now, expiresAt: new Date(now.getTime() + 1), passwordSetAt: null, usedAt: null, voidedAt: null, cancelledAt: null }, now) === "Invited"
    && statusOf({ status: "ACTIVE" }, { sentAt: now, expiresAt: new Date(now.getTime() + 1), passwordSetAt: now, usedAt: null, voidedAt: null, cancelledAt: null }, now) === "Setup incomplete"
    && statusOf({ status: "ACTIVE" }, { sentAt: now, expiresAt: now, passwordSetAt: null, usedAt: null, voidedAt: null, cancelledAt: null }, now) === "Invite expired"
    && statusOf({ status: "ACTIVE" }, { sentAt: now, expiresAt: new Date(now.getTime() + 1), passwordSetAt: null, usedAt: null, voidedAt: null, cancelledAt: now }, now) === "Setup incomplete"
    && statusOf({ status: "DEACTIVATED" }, null, now) === "Deactivated");

  // ------------------------------------------------------------------------------ no raw token (SA-7-6)
  const tokens = [tokNew, tokLate, tokLate2, tokC, tokRe].filter(Boolean);
  const hashes = sql(`select string_agg(token_hash, ',') from plat_system_staff_invite`).split(",");
  const everywhere = sql(`select string_agg(t::text, ' ') from (select row_to_json(i) t from plat_system_staff_invite i union all select row_to_json(a) from plat_system_audit a union all select row_to_json(c) from plat_system_staff_credential c) x`);
  ok("PF-117 pass/fail: the database holds only each link's SHA-256 (64 hex), never a token, in the invites, the audit lines or the credentials",
    tokens.length === 5 && tokens.every((t) => hashes.includes(createHash("sha256").update(t).digest("hex"))) && hashes.every((h) => /^[0-9a-f]{64}$/.test(h)) && tokens.every((t) => !everywhere.includes(t)), { n: tokens.length });

  // ----------------------------------------------------------------------------- the database's own rules
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  ok("PF-117 fail (database): two open invites for one person, a malformed hash, a staff id that names nobody, a lower-case country → refused",
    refusedBySql(`insert into plat_system_staff_invite (id, staff_id, token_hash, sent_by, kind, sent_at, expires_at) values (gen_random_uuid(), '${SUPPORT}', '${"a".repeat(64)}', '${OWNER}', 'INVITE', now(), now() + interval '1 hour'), (gen_random_uuid(), '${SUPPORT}', '${"b".repeat(64)}', '${OWNER}', 'INVITE', now(), now() + interval '1 hour')`, /open_once/)
    && refusedBySql(`insert into plat_system_staff_invite (id, staff_id, token_hash, sent_by, kind, sent_at, expires_at) values (gen_random_uuid(), '${SUPPORT}', 'raw-token', '${OWNER}', 'INVITE', now(), now() + interval '1 hour')`, /invite_facts/)
    && refusedBySql(`insert into plat_system_staff_credential (staff_id, hash, salt, params, set_at) values (gen_random_uuid(), 'h', 's', 'scrypt:N=1,r=1,p=1,len=1', now())`, /names no ExpatReady staff member/)
    && refusedBySql(`insert into plat_system_staff_country values ('${SUPPORT}', 'ca')`, /country_code/));
  ok("PF-117 fail (walls, SA-7-1): inside a firm's session the three tables read nothing; the app's role never deletes an invite",
    ["plat_system_staff_invite", "plat_system_staff_credential", "plat_system_staff_country"].every((t) => sql(`begin; select set_config('app.firm_id', '${A}', true); select count(*) from ${t}; commit`, "xr_app").split("\n").includes("0"))
    && refusedBySql(`begin; select set_config('app.firm_id', '', true); delete from plat_system_staff_invite; commit`, /permission denied/, "xr_app"));

  // ------------------------------------------------------------------------------ review round 1 (I1-I3, M1, M3, m1, m5, n1)
  // I1, I2: the app's real MessagesMail (PF-19p's platform account mail), not the fake: the invite's row is in the outbox, and
  // a change that fails after the email was queued sends nothing.
  {
    const { Messages } = await import("../api/src/platform/messages/send/messages.ts");
    const { MessagesMail } = await import("../api/src/platform/messages/send/mail.ts");
    const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
    const { localEmail } = await import("../api/src/platform/messages/channels/email/local.ts");
    const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
    const { LocalFiles } = await import("../api/src/front-office/files.ts");
    const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
    const { fakeAlerts } = await import("../ports/alert.ts");
    const { FakeClock } = await import("../ports/clock.ts");
    const { fakeJobs } = await import("../ports/jobs.ts");
    const mclock = new FakeClock(new Date(clock.now())), files = new LocalFiles(join(WORK, "files"));
    const messages = new Messages({ db: owner as never, consent: new ConsentStore(auditEvent, mclock), files, jobs: fakeJobs(mclock), alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock: mclock });
    await messages.register();
    const real = new MessagesMail({ db: owner as never, messages, files });
    @Module({ controllers: [SystemIdentityController, SystemStaffController, SystemInviteController] as never[],
      providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemStaffAccess, StaffInvites,
        { provide: STAFF_INVITE_MAIL, useValue: real }, { provide: STAFF_INVITE_CONFIG, useValue: config }, ...settingsFeature.providers,
        SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }] as never[] }) class RealMailApp {}
    const app2 = await NestFactory.create(RealMailApp, { logger: false });
    app2.use(requestMiddleware());
    await app2.listen(0, "127.0.0.1"); apps.push(app2);
    const base2 = `http://127.0.0.1:${(app2.getHttpServer().address() as { port: number }).port}`;
    const outbox = (to: string) => Number(sql(`select count(*) from msg_outbox where address = '${to}' and audience = 'PLATFORM_ACCOUNT' and firm_id is null`));
    const o2 = await (async () => { clock.t = Math.ceil(clock.t / 1000) * 1000 + 1000; const r = await call(base2, "POST", "/api/system/session/local", { body: { email: sql(`select email from plat_system_staff where id = '${OWNER}'`), secondStep: true } }); return r.body.token as string; })();
    const realInv = await call(base2, "POST", S, { token: o2, body: { email: "real.mail@expatready.com", displayName: "Sample Real Mail", roles: ["platform-support"] } });
    ok("PF-117 pass (review I1): through the app's real platform account mail an invite is 201 and its email is one PLATFORM_ACCOUNT outbox row (no firm), with one firm-less platform.bypass line for platform.system.staff-invite-mail",
      realInv.status === 201 && outbox("real.mail@expatready.com") === 1 && Number(sql(`select count(*) from audit_event where firm_id is null and action = 'platform.bypass' and detail->>'use' = 'platform.system.staff-invite-mail'`)) >= 1, realInv.body);
    // I2: the step after the email (the ALLOWED line) fails: the change rolls back and no email row stays behind.
    const RID = realInv.body.staffId as string, invitesBefore = Number(sql(`select count(*) from plat_system_staff_invite where staff_id = '${RID}'`));
    sql(`create function pf117_fail_allowed() returns trigger language plpgsql as $f$ begin if new.outcome = 'ALLOWED' and new.route like '%resend-invite' then raise exception 'pf117: the step after the email fails'; end if; return new; end $f$; create trigger pf117_fail_allowed before insert on plat_system_audit for each row execute function pf117_fail_allowed()`);
    const failed = await call(base2, "POST", `${S}/${RID}/resend-invite`, { token: o2, body: { reason: "Sample: resend" } });
    sql(`drop trigger pf117_fail_allowed on plat_system_audit; drop function pf117_fail_allowed()`);
    ok("PF-117 fail (review I2, breaker M2): when the step after the email fails, the Resend is refused, no second email row and no new invite stay (the email is in the change's transaction)",
      failed.status >= 500 && outbox("real.mail@expatready.com") === 1 && Number(sql(`select count(*) from plat_system_staff_invite where staff_id = '${RID}'`)) === invitesBefore, failed.body);
    const resent = await call(base2, "POST", `${S}/${RID}/resend-invite`, { token: o2, body: { reason: "Sample: resend" } });
    ok("PF-117 pass (review I1): a Resend through the real mail is 200 and queues its second email", resent.status === 200 && outbox("real.mail@expatready.com") === 2, resent.body);
  }
  // I3: the link's door is the stand-in's: with Cognito (or nothing) configured it is 404 STAND_IN_OFF and writes nothing.
  {
    const off = new StaffInvites(app.get(Db), app.get(SystemIdentity), clock, undefined, mail as never, config as never, {} as never);
    const errOf = (f: () => Promise<unknown>) => f().then(() => null, (e) => ({ status: (e as { getStatus?: () => number }).getStatus?.(), code: ((e as { getResponse?: () => { code?: string } }).getResponse?.() ?? {}).code }));
    const [l1, a1] = [await errOf(() => off.look({ token: "x".repeat(43) })), await errOf(() => off.accept({ token: "x".repeat(43), password: PW, secondStep: true }, { device: null }))];
    ok("PF-117 fail (review I3): where the stand-in is off, look and accept are 404 STAND_IN_OFF (no password written)", l1?.status === 404 && l1.code === "STAND_IN_OFF" && a1?.status === 404 && a1.code === "STAND_IN_OFF", [l1, a1]);
    // Breaker M1: an unknown token is answered before the slow hash.
    const on = new StaffInvites(app.get(Db), app.get(SystemIdentity), clock, undefined, mail as never, config as never, systemLocal as never);
    let hashed = 0; const cred = (on as unknown as { credential: { prepare: (p: string) => Promise<unknown> } }).credential, prep = cred.prepare.bind(cred);
    cred.prepare = async (pw: string) => { hashed++; return prep(pw); };
    const junk = await errOf(() => on.accept({ token: "z".repeat(43), password: PW }, { device: null }));
    ok("PF-117 fail (breaker M1): an unknown token is 404 without running the password hash", junk?.status === 404 && hashed === 0, { junk, hashed });
  }
  {
    o = await tokenOf(OWNER);
    const m1 = await call(base, "POST", S, { token: o, body: { email: "same.as.pw@expatready.com", displayName: "Sample Same", roles: ["platform-support"] } });
    const tokM = linkOf("same.as.pw@expatready.com"), M1ID = m1.body.staffId as string;
    const asEmail = await call(base, "POST", ACCEPT, { body: { token: tokM, password: "Same.As.PW@ExpatReady.com" } });
    ok("PF-117 fail (breaker m1): a password that is the person's email is 422 INVALID naming the password; nothing saved", asEmail.status === 422 && asEmail.body.code === "INVALID" && sql(`select count(*) from plat_system_staff_credential where staff_id = '${M1ID}'`) === "0", asEmail.body);
    const nothing = await call(base, "POST", ACCEPT, { body: { token: tokM } });
    ok("PF-117 fail (breaker n1): an accept with neither a password nor the second step is 422 NOTHING_TO_SET and writes no line", nothing.status === 422 && nothing.body.code === "NOTHING_TO_SET", nothing.body);
    // Breaker M3, review N1: an accept waits for the staff changes' lock, then reads the link again: a Resend that commits
    // first leaves the accept refused (410 INVITE_REPLACED), never set up with a live second link.
    const { Client } = await import("pg"); const held = new Client({ connectionString: urlOf(DB) }); await held.connect();
    await held.query("begin"); await held.query("select pg_advisory_xact_lock(hashtext('plat_system_staff_access'))");
    const racing = call(base, "POST", ACCEPT, { body: { token: tokM, password: PW, secondStep: true } });
    await new Promise((r) => setTimeout(r, 500));
    // Review r2 N1: the accept is seen waiting on the advisory lock itself (not merely not finished yet); r3 N1: in this
    // database, on this key (the cluster is shared with other copies).
    let waited = false;
    for (let i = 0; i < 40 && !waited; i++) { waited = Number(sql(`select count(*) from pg_locks where locktype = 'advisory' and not granted and database = (select oid from pg_database where datname = current_database()) and objid::text::bigint = (hashtext('plat_system_staff_access')::bigint & 4294967295)`)) > 0; if (!waited) await new Promise((r) => setTimeout(r, 100)); }
    waited &&= sql(`select count(*) from plat_system_staff_credential where staff_id = '${M1ID}'`) === "0";
    await held.query(`update plat_system_staff_invite set voided_at = now() where staff_id = '${M1ID}' and voided_at is null`); await held.query("commit"); await held.end();
    const raced = await racing;
    ok("PF-117 fail (breaker M3): an accept racing a Resend waits for its lock and is then refused 410 INVITE_REPLACED; no password is set",
      waited && raced.status === 410 && raced.body.code === "INVITE_REPLACED" && sql(`select count(*) from plat_system_staff_credential where staff_id = '${M1ID}'`) === "0", { waited, raced: raced.body });
    // Review r2 I1: on an open link the password may be sent again (one call, twice in a row, two at once): never a 500.
    const m2 = await call(base, "POST", S, { token: await tokenOf(OWNER), body: { email: "twice.pw@expatready.com", displayName: "Sample Twice", roles: ["platform-support"] } });
    const tokT = linkOf("twice.pw@expatready.com"), TID = m2.body.staffId as string;
    const t1 = await call(base, "POST", ACCEPT, { body: { token: tokT, password: PW } });
    clock.t += 1000;   // review r3 I1: a later time, so a second accept moves password_set_at (round 2's trigger refused that)
    const t2 = await call(base, "POST", ACCEPT, { body: { token: tokT, password: `${PW}-2` } });
    const clearOpen = refusedBySql(`update plat_system_staff_invite set password_set_at = null where staff_id = '${TID}'`, /invite_kept/);   // review r3 N2: on the open link too
    clock.t += 1000;
    const both = await Promise.all([call(base, "POST", ACCEPT, { body: { token: tokT, password: `${PW}-3` } }), call(base, "POST", ACCEPT, { body: { token: tokT, password: `${PW}-4` } })]);
    const done2 = await call(base, "POST", ACCEPT, { body: { token: tokT, password: `${PW}-5`, secondStep: true } });
    const again = await call(base, "POST", ACCEPT, { body: { token: tokT, password: `${PW}-6` } });
    ok("PF-117 pass (review r2 I1): on an open link the password is sent again, twice at once and with the second step: each 200 (never a 500); once used the link is 410 INVITE_USED",
      m2.status === 201 && [t1, t2, ...both, done2].every((r) => r.status === 200) && again.status === 410 && again.body.code === "INVITE_USED"
      && sql(`select (used_at is not null)::text from plat_system_staff_invite where staff_id = '${TID}'`) === "true", [t1.status, t2.status, both.map((r) => r.status), done2.status, again.body.code]);
    ok("PF-117 fail (review r2 I1, r3 N2): the password's time is never cleared (open or used), nor moved once the link is used",
      clearOpen && refusedBySql(`update plat_system_staff_invite set password_set_at = null where staff_id = '${TID}'`, /invite_kept/)
      && refusedBySql(`update plat_system_staff_invite set password_set_at = password_set_at + interval '1 hour' where staff_id = '${TID}'`, /invite_kept/));
    // Breaker m5: a used or replaced link never comes back, whoever writes.
    ok("PF-117 fail (breaker m5): clearing a replaced invite's moment or moving its expiry is refused by the database (the app's role and the owner alike)",
      refusedBySql(`update plat_system_staff_invite set voided_at = null where staff_id = '${M1ID}'`, /invite_kept/)
      && refusedBySql(`update plat_system_staff_invite set expires_at = expires_at + interval '100 years' where staff_id = '${M1ID}'`, /invite_kept/)
      && refusedBySql(`begin; select set_config('app.firm_id', '', true); update plat_system_staff_invite set used_at = null where used_at is not null; commit`, /invite_kept/, "xr_app"));
  }

  // ------------------------------------------------------------------------------ the migration and its rollback
  const prior = all.filter((d) => d < NEW);
  ok(`PF-117: the migration has its own stamp, after every one before it (newest before: ${prior.at(-1)})`, all.includes(NEW) && all.at(-1) === NEW || all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const d of prior) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `create table if not exists "_prisma_migrations" ("migration_name" text)`);
  const shape = () => sqlOn(EMPTY, `select count(*) from pg_class c where c.relname like 'plat_system_staff_%' and c.relrowsecurity and c.relforcerowsecurity`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_proc where proname in ('plat_system_staff_named', 'plat_system_staff_invite_kept')`);
  const before = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const applied = shape();
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql"), true);
  const rolled = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const again2 = shape();
  ok("PF-117 pass/fail: the migration applies (three forced tables, two functions), its rollback removes all of it in one transaction, and it applies again",
    before === "0/0" && applied === "3/2" && rolled === "0/0" && again2 === "3/2", { before, applied, rolled, again2 });
  for (const d of all.filter((x) => x > NEW)) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `drop table "_prisma_migrations"`);
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--script"], { cwd: STUDIO, encoding: "utf8" });
  const ours = `${diff.stdout}`.split("\n").filter((l) => /plat_system_staff_(invite|credential|country)/.test(l));
  ok("PF-117 pass: prisma migrate diff between the fully migrated database and the schema names none of the three tables", diff.status === 0 && ours.length === 0, `${ours.join("\n")}${diff.stderr}`.slice(0, 800));
  void T0;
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
