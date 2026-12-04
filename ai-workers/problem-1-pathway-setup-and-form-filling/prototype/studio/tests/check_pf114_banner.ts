// PF-114 part 1 (R1.114; BACKLOG row PF-114; SA-12-23, SA-12-25): the platform banner. Each "Done when" line of part 1
// with a pass and a fail, on a fake clock: absent at startAt − 1 minute, present at startAt, absent at endAt + 1 minute; no
// French message, an end before the start or an end in the past is a 422 naming the field; a second overlapping banner is
// a 409 "Another banner is active then", accepted after End now; no link field, a URL reads back as plain text; a dismissal
// holds for that person on a second device and not for another; a non-dismissible banner's dismissal is a 409; a client
// and a firm token cannot publish, an Admin and a Support member are refused and audited; each publish, edit and end
// writes one audit line with before and after; the migration applies and rolls back.
// One process: scratch databases, a small Nest app of PF-4's, PF-4p's and PF-4s's own classes and this feature. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf114_banner.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261204090000_shared__pf114_banner";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf114_${process.pid}`, EMPTY = `xr_studio_pf114_empty_${process.pid}`;
const WORK = join(STUDIO, "var", `pf114-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string, single = false) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const refusedBySql = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

// What the routes answer, as far as this check reads it (no explicit any).
type BannerBody = { id: string; version: number; messageEn: string; messageFr: string; severity: string; dismissible: boolean; startAt: string; endAt: string; status: string; endedAt: string | null };
type Body = Partial<BannerBody> & { code?: string; detail?: string; token?: string; fields?: Record<string, string | undefined>; dismissed?: boolean;
  banner?: (Record<string, unknown> & { id: string; messageEn: string; messageFr: string; severity: string; dismissible: boolean }) | null;
  current?: BannerBody | null; scheduled?: BannerBody[]; history?: BannerBody[]; canChange?: boolean };
type Res = { status: number; body: Body };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 800)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf114-check/1" };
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
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalController } = await import("../api/src/platform/client-identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const feature = (await import("../api/src/features/platform-banner.ts")).default;
const { OVERLAP_WORDS } = await import("../api/src/platform/banner/contract.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
const MIN = 60_000, T0 = Date.parse("2026-12-04T06:00:00Z");
try {
  // ------------------------------------------------------------------------------------------- the test app
  const clock = new (class extends PlatformClock { t = T0; override now() { return this.t; } })();
  const KEY = "pf114-shared-standin-key-0123456789abcdef";
  const firmLocal = new LocalIdentity(KEY, () => clock.now()), clientLocal = new ClientLocalIdentity(KEY, () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf114-system-standin-key-0123456789ab", () => clock.now());
  @Module({ controllers: [PlatformIdentityController, PortalController, SystemIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard },
      { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard },
      { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      ...feature.providers, { provide: PlatformClock, useValue: clock },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(owner);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key <> 'sample-firm' order by key limit 1`);
  const PA = randomUUID(), UA = randomUUID();
  sql(`set session_replication_role = replica;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${PA}', '${FA}', 'Client', 'A', 'client.a@example.test', 'seed:pf114', now());
    insert into platform_client_account (id, firm_id, person_id, email, status) values ('${UA}', '${FA}', '${PA}', 'client.a@example.test', 'ACTIVE');`);
  const staff = async (name: string, roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.pf114@expatready.example`, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await staff("Owner", ["platform-owner"]), ADMIN = await staff("Admin", ["platform-admin"]), SUPPORT = await staff("Support", ["platform-support"]);
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const firmTokenOf = async (actorId: string) => { const r = await call(base, "POST", "/api/platform/session/local", { body: { firmKey: "sample-firm", actorId, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  // A local token lasts an hour of the fake clock: everyone signs in again after each move of the clock.
  let ownerT = "", adminT = "", supportT = "", rT = "", oT = "", clientT = "", clientR: Res = { status: 0, body: {} };
  const signIn = async () => {
    [ownerT, adminT, supportT] = await Promise.all([tokenOf(OWNER), tokenOf(ADMIN), tokenOf(SUPPORT)]);
    [rT, oT] = await Promise.all([firmTokenOf("user-R"), firmTokenOf("user-O")]);
    clientR = await call(base, "POST", "/api/portal/session/local", { body: { firmKey: "sample-firm", email: "client.a@example.test" } });
    clientT = clientR.body.token as string;
  };
  const move = async (min: number) => { clock.t = T0 + min * MIN; await signIn(); };
  await signIn();
  const S = "/api/system/banners", F = "/api/platform/banner";
  const at = (min: number) => new Date(T0 + min * MIN).toISOString();
  const banners = () => Number(sql(`select count(*) from plat_banner`));
  const lines = (outcome: string, route: string, staffId?: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and method <> 'GET' and route = '${route}'${staffId ? ` and staff_id = '${staffId}'` : ""}`));
  const field422 = (r: Res, f: string) => r.status === 422 && typeof r.body?.fields?.[f] === "string";
  const firmRead = async (t: string) => (await call(base, "GET", F, { token: t })).body.banner ?? null;
  ok("PF-114 setup: the Owner, Admin and Support staff, two firm users and a client signed in", ownerT && adminT && supportT && rT && oT && clientR.status === 200, clientR);

  // ---------------------------------------------------------------------------------- 422s (SA-12-23), nothing written
  const EN = "Planned maintenance on Saturday. Details: https://example.com/status", FR = "Maintenance planifiée samedi. Détails : https://example.com/status";
  const good = { messageEn: EN, messageFr: FR, startAt: at(60), endAt: at(180) };
  const refusedBefore = lines("REFUSED", S, OWNER);
  const noFr = await call(base, "POST", S, { token: ownerT, body: { ...good, messageFr: undefined } });
  const blankFr = await call(base, "POST", S, { token: ownerT, body: { ...good, messageFr: "   " } });
  const endBefore = await call(base, "POST", S, { token: ownerT, body: { ...good, startAt: at(120), endAt: at(90) } });
  const endPast = await call(base, "POST", S, { token: ownerT, body: { ...good, startAt: at(-120), endAt: at(-1) } });
  const tooLong = await call(base, "POST", S, { token: ownerT, body: { ...good, messageEn: "x".repeat(301) } });
  const link = await call(base, "POST", S, { token: ownerT, body: { ...good, link: "https://example.com" } });
  const badSeverity = await call(base, "POST", S, { token: ownerT, body: { ...good, severity: "danger" } });
  ok("PF-114 fail (SA-12-23): no French message (or a blank one) → 422 naming messageFr; an end before the start, or an end in the past → 422 naming endAt; a 301-character message → 422 naming messageEn; a link field → 422 naming link (there is none); severity danger → 422; nothing written, each refusal one REFUSED line",
    field422(noFr, "messageFr") && noFr.body.fields?.messageFr === "Write the French message." && field422(blankFr, "messageFr") && field422(endBefore, "endAt") && /after the start/.test(endBefore.body.fields?.endAt ?? "")
    && field422(endPast, "endAt") && /in the past/.test(endPast.body.fields?.endAt ?? "") && field422(tooLong, "messageEn") && field422(link, "link") && field422(badSeverity, "severity")
    && banners() === 0 && lines("REFUSED", S, OWNER) === refusedBefore + 7,
    { noFr: noFr.body, endBefore: endBefore.body.fields, endPast: endPast.body.fields, link: link.body.fields, n: banners(), refused: lines("REFUSED", S, OWNER) - refusedBefore });

  // --------------------------------------------------------------------------------------- publish (the Owner only)
  const published = await call(base, "POST", S, { token: ownerT, body: good });
  const B1 = published.body.id as string;
  const pubLine = sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and route = '${S}'`);
  const pt = pubLine ? JSON.parse(pubLine) as { banner?: string; before?: unknown; after?: { messageFr?: string; startAt?: string } } : null;
  ok("PF-114 pass (SA-12-23, SA-12-25): the Owner publishes with both messages and a window → 201 scheduled, severity info and dismissible by default; one ALLOWED audit line with before null and the after",
    published.status === 201 && published.body.status === "scheduled" && published.body.severity === "info" && published.body.dismissible === true && published.body.version === 1
    && lines("ALLOWED", S) === 1 && pt?.banner === B1 && pt?.before === null && pt?.after?.messageFr === FR && pt?.after?.startAt === at(60), { published: published.body, pt });

  // ------------------------------------------------------------------------------------- who may (SA-12-27, SA-07)
  const who = await Promise.all([adminT, supportT, rT, clientT].map((t) => call(base, "POST", S, { token: t, body: { ...good, startAt: at(500), endAt: at(600) } })));
  ok("PF-114 fail (SA-07 App. A, Owner only): an Admin and a Support member → 403 MISSING_PERMISSION, each one REFUSED audit line; a firm token and a client token → 401 or 403; no banner written",
    who[0].status === 403 && who[0].body.code === "MISSING_PERMISSION" && who[1].status === 403 && who[1].body.code === "MISSING_PERMISSION" && [401, 403].includes(who[2].status) && [401, 403].includes(who[3].status)
    && lines("REFUSED", S, ADMIN) === 1 && lines("REFUSED", S, SUPPORT) === 1 && banners() === 1, who.map((r) => [r.status, r.body.code]));
  const listed = await call(base, "GET", S, { token: supportT });
  ok("PF-114 pass: a Support member (system/platform-config:view) reads the list: B1 scheduled, nothing current, canChange false",
    listed.status === 200 && listed.body.current === null && listed.body.scheduled?.[0]?.id === B1 && listed.body.canChange === false, listed.body);

  // -------------------------------------------------------------------------------------- the window, no job (fake clock)
  await move(59);
  const before = await firmRead(rT);
  await move(60);
  const startNow = await firmRead(rT);
  ok("PF-114 fail/pass (SA-12-23): a firm user reads nothing at startAt − 1 minute and the banner at startAt (no job: the read compares the clock)",
    before === null && startNow?.id === B1, { before, startNow });
  ok("PF-114 pass (SA-12-23 \"No link\"): the message with https://example.com reads back as typed, plain text; the answer has no link field and no author",
    startNow?.messageEn === EN && startNow?.messageFr === FR && !Object.keys(startNow ?? {}).some((k) => /link|url|href|createdBy/i.test(k)) && !/<a\b/i.test(JSON.stringify(startNow)), startNow);

  // ----------------------------------------------------------------------------------- one at a time (SA-12 §3.8, Q17)
  const second = { messageEn: "A second notice.", messageFr: "Un deuxième avis.", startAt: at(120), endAt: at(240) };
  const overlapped = await call(base, "POST", S, { token: ownerT, body: second });
  const raced = await Promise.all([1, 2].map((n) => call(base, "POST", S, { token: ownerT, body: { messageEn: `Race ${n}.`, messageFr: `Course ${n}.`, startAt: at(1000), endAt: at(1100) } })));
  ok("PF-114 fail (one banner at a time): a second banner overlapping the first → 409 BANNER_OVERLAP \"Another banner is active then\"; of two overlapping publishes at once exactly one is accepted",
    overlapped.status === 409 && overlapped.body.code === "BANNER_OVERLAP" && (overlapped.body.detail ?? "").includes(OVERLAP_WORDS)
    && raced.map((r) => r.status).sort().join(",") === "201,409" && banners() === 2, { overlapped: overlapped.body, raced: raced.map((r) => [r.status, r.body.code]) });
  const RACE = (raced.find((r) => r.status === 201)?.body.id) as string;
  ok("PF-114 fail (the database holds it too): a direct insert overlapping B1 is refused by plat_banner_one_at_a_time",
    refusedBySql(`insert into plat_banner (id, message_en, message_fr, start_at, end_at, created_by, created_by_name) values (gen_random_uuid(), 'x', 'y', '${at(100)}', '${at(130)}', 'staff:x', 'X')`, /plat_banner_one_at_a_time/));

  // ------------------------------------------------------------------------------------------------ edit (SA-12-25)
  const edited = await call(base, "PATCH", `${S}/${B1}`, { token: ownerT, body: { messageEn: "Planned maintenance on Saturday 6 December.", expectedVersion: 1, reason: "Sample: the date" } });
  const staleEdit = await call(base, "PATCH", `${S}/${B1}`, { token: ownerT, body: { messageFr: "Autre.", expectedVersion: 1 } });
  const moveStart = await call(base, "PATCH", `${S}/${B1}`, { token: ownerT, body: { startAt: at(70), expectedVersion: 2 } });
  const editPast = await call(base, "PATCH", `${S}/${B1}`, { token: ownerT, body: { endAt: at(30), expectedVersion: 2 } });
  const editLine = sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and route = '${S}/:id'`);
  const et = editLine ? JSON.parse(editLine) as { before?: { messageEn?: string; version?: number }; after?: { messageEn?: string; version?: number } } : null;
  ok("PF-114 pass (SA-12-25): an edit → 200 version 2; one ALLOWED audit line with the before (the old English message) and the after (the new one)",
    edited.status === 200 && edited.body.version === 2 && lines("ALLOWED", `${S}/:id`) === 1 && et?.before?.messageEn === EN && et?.after?.messageEn === "Planned maintenance on Saturday 6 December." && et?.before?.version === 1 && et?.after?.version === 2, { edited: edited.body, et });
  ok("PF-114 fail: an edit on a stale version → 409 STALE_VERSION; moving a started banner's start → 422 naming startAt; an end in the past on edit → 422 naming endAt; nothing changed (still version 2)",
    staleEdit.status === 409 && staleEdit.body.code === "STALE_VERSION" && field422(moveStart, "startAt") && field422(editPast, "endAt") && sql(`select version from plat_banner where id = '${B1}'`) === "2",
    { staleEdit: staleEdit.body.code, moveStart: moveStart.body.fields, editPast: editPast.body.fields });

  // -------------------------------------------------------------------------------- dismissals, per person (server-side)
  const dismissed = await call(base, "POST", `${F}/${B1}/dismiss`, { token: rT });
  const rAfter = await firmRead(rT), rT2 = await firmTokenOf("user-R"), rOther = await firmRead(rT2), oStill = await firmRead(oT);
  ok("PF-114 pass/fail: user R dismisses it → nothing on the next read and on a second device (a new sign-in); user O still gets it",
    dismissed.status === 200 && dismissed.body.dismissed === true && rAfter === null && rOther === null && oStill?.id === B1 && sql(`select count(*) from plat_banner_dismissal where banner_id = '${B1}'`) === "1",
    { dismissed: dismissed.body, rAfter, rOther, oStill });
  const again = await call(base, "POST", `${F}/${B1}/dismiss`, { token: rT2 }), notShowing = await call(base, "POST", `${F}/${RACE}/dismiss`, { token: oT });
  ok("PF-114: dismissing twice is still one dismissal (200); dismissing a banner that is not showing → 404",
    again.status === 200 && sql(`select count(*) from plat_banner_dismissal where banner_id = '${B1}'`) === "1" && notShowing.status === 404, [again.status, notShowing.status]);
  ok("PF-114 fail (walls): another firm's session sees no dismissal; a firm's session reads the banner but cannot add or change one",
    sql(`begin; select set_config('app.firm_id', '${FB}', true); select count(*) from plat_banner_dismissal; commit`, "xr_app").split("\n").includes("0")
    && sql(`begin; select set_config('app.firm_id', '${FA}', true); select count(*) from plat_banner; commit`, "xr_app").split("\n").includes("2")
    && refusedBySql(`begin; select set_config('app.firm_id', '${FA}', true); insert into plat_banner (id, message_en, message_fr, start_at, end_at, created_by, created_by_name) values (gen_random_uuid(), 'x', 'y', '${at(5000)}', '${at(5001)}', 'staff:x', 'X'); commit`, /row-level security/, "xr_app")
    && sql(`begin; select set_config('app.firm_id', '${FA}', true); with u as (update plat_banner set message_en = 'hacked', version = version + 1 returning id) select 'changed=' || count(*) from u; commit`, "xr_app").includes("changed=0")
    && sql(`select count(*) from plat_banner where message_en = 'hacked'`) === "0");
  ok("PF-114 fail (history kept): the database refuses deleting a banner or changing who published it",
    refusedBySql(`delete from plat_banner where id = '${B1}'`, /never deleted/) && refusedBySql(`update plat_banner set created_by_name = 'Someone', version = version + 1 where id = '${B1}'`, /never change/));

  // --------------------------------------------------------------------------------------------- End now (SA-12-25)
  const ended = await call(base, "POST", `${S}/${B1}/end`, { token: ownerT, body: { expectedVersion: 2, reason: "Sample: done early" } });
  const endLine = sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and route = '${S}/:id/end'`);
  const nt = endLine ? JSON.parse(endLine) as { before?: { endAt?: string; endedAt?: string | null }; after?: { endAt?: string; endedAt?: string | null } } : null;
  const oGone = await firmRead(oT);
  ok("PF-114 pass (End now, SA-12-25): → 200 ended, its end the present; firm user O reads nothing; one ALLOWED audit line with the before (end at +180 min) and the after (end now)",
    ended.status === 200 && ended.body.status === "ended" && ended.body.endAt === at(60) && oGone === null
    && lines("ALLOWED", `${S}/:id/end`) === 1 && nt?.before?.endAt === at(180) && nt?.before?.endedAt === null && nt?.after?.endAt === at(60) && nt?.after?.endedAt === at(60), { ended: ended.body, nt, oGone });
  const endTwice = await call(base, "POST", `${S}/${B1}/end`, { token: ownerT, body: { expectedVersion: 3 } }), editEnded = await call(base, "PATCH", `${S}/${B1}`, { token: ownerT, body: { messageEn: "x", expectedVersion: 3 } });
  ok("PF-114 fail: an ended banner cannot be ended again or edited (409 BANNER_ENDED)", endTwice.status === 409 && endTwice.body.code === "BANNER_ENDED" && editEnded.status === 409 && editEnded.body.code === "BANNER_ENDED", [endTwice.body.code, editEnded.body.code]);
  const secondOk = await call(base, "POST", S, { token: ownerT, body: second });
  const B2 = secondOk.body.id as string;
  ok("PF-114 pass: after End now the second banner (same window as before) is accepted → 201", secondOk.status === 201 && banners() === 3, secondOk.body);

  // --------------------------------------------------------------------------- the end of the window (fake clock)
  await move(239);
  const lastMinute = await firmRead(oT);
  await move(241);
  const afterEnd = await firmRead(oT);
  ok("PF-114 pass/fail (SA-12-23): the banner is there at endAt − 1 minute and gone at endAt + 1 minute (no job)", lastMinute?.id === B2 && afterEnd === null, { lastMinute, afterEnd });

  // ------------------------------------------------------------------------------------ a non-dismissible warning
  const warn = await call(base, "POST", S, { token: ownerT, body: { messageEn: "Read-only window.", messageFr: "Période en lecture seule.", startAt: at(241), endAt: at(300), severity: "warning", dismissible: false } });
  const seen = await firmRead(rT);
  const refuseDismiss = await call(base, "POST", `${F}/${warn.body.id}/dismiss`, { token: rT });
  ok("PF-114 fail (Advanced: dismissible no): a warning that cannot be dismissed shows (severity warning, dismissible false); its dismissal → 409 BANNER_NOT_DISMISSIBLE and it still shows",
    warn.status === 201 && seen?.severity === "warning" && seen?.dismissible === false && refuseDismiss.status === 409 && refuseDismiss.body.code === "BANNER_NOT_DISMISSIBLE" && (await firmRead(rT))?.id === warn.body.id,
    { warn: warn.body, seen, refuseDismiss: refuseDismiss.body });
  const scheduledEnd = await call(base, "POST", `${S}/${RACE}/end`, { token: ownerT, body: { expectedVersion: 1 } });
  ok("PF-114 pass: End now on a scheduled banner (not started) ends it with an empty window (end = start), which overlaps nothing",
    scheduledEnd.status === 200 && scheduledEnd.body.status === "ended" && scheduledEnd.body.endAt === scheduledEnd.body.startAt, scheduledEnd.body);

  // --------------------------------------------------------------------- one line per change, before and after (SA-12-25)
  ok("PF-114 pass (SA-12-25): every change wrote exactly one ALLOWED line (a read has the guard's own line, not counted here): 4 publishes (B1, the race winner, B2, the warning), 1 edit, 2 ends",
    lines("ALLOWED", S) === 4 && lines("ALLOWED", `${S}/:id`) === 1 && lines("ALLOWED", `${S}/:id/end`) === 2
    && Number(sql(`select count(*) from plat_system_audit where outcome = 'ALLOWED' and method <> 'GET' and route like '${S}%' and target ? 'before' and target ? 'after'`)) === 7,
    { all: sql(`select string_agg(route || ' ' || coalesce(target->>'banner', '-'), ' | ') from plat_system_audit where outcome = 'ALLOWED' and route like '${S}%'`), publish: lines("ALLOWED", S), edit: lines("ALLOWED", `${S}/:id`), end: lines("ALLOWED", `${S}/:id/end`) });

  // -------------------------------------------------------------------------------------- round 1 (breaker) regressions
  const overEmpty = await call(base, "POST", S, { token: ownerT, body: { messageEn: "Covers an ended one.", messageFr: "Couvre un avis terminé.", startAt: at(990), endAt: at(1010) } });
  ok("PF-114 pass (breaker M1): a window covering the start of a scheduled banner that was ended (its empty window) is accepted → 201, never blocked by it",
    overEmpty.status === 201, overEmpty.body);
  const LONG = await staff(`Owner${"n".repeat(240)}`, ["platform-owner"]), longT = await tokenOf(LONG);
  const longName = await call(base, "POST", S, { token: longT, body: { messageEn: "Long name.", messageFr: "Nom long.", startAt: at(2000), endAt: at(2010) } });
  ok("PF-114 pass (breaker m1): a Platform Owner whose display name is over 200 characters publishes → 201, the name kept at 200 characters (no 500)",
    longName.status === 201 && sql(`select char_length(created_by_name) from plat_banner where id = '${longName.body.id}'`) === "200", longName.body);
  const surrogate = await call(base, "POST", S, { token: ownerT, body: { messageEn: "Hi \ud800 there", messageFr: "Salut.", startAt: at(2100), endAt: at(2110) } });
  const joined = await call(base, "POST", S, { token: ownerT, body: { messageEn: "Family \u{1F468}\u200D\u{1F469}\u200D\u{1F467} and co\u00ADoperation.", messageFr: "Famille.", startAt: at(2200), endAt: at(2210) } });
  ok("PF-114 fail/pass (breaker m3, n2): a lone surrogate in a message → 422 naming messageEn (never saved as U+FFFD); an emoji sequence with joiners and a soft hyphen are ordinary text → 201",
    field422(surrogate, "messageEn") && joined.status === 201, { surrogate: surrogate.body, joined: joined.body });
  const invisible = await call(base, "POST", S, { token: ownerT, body: { messageEn: "\u200D\u00AD\u200D", messageFr: "Salut.", startAt: at(2300), endAt: at(2310) } });
  const blanks = await call(base, "POST", S, { token: ownerT, body: { messageEn: "Hello.", messageFr: "\u3164\u2800\u115F\u1160\uFFA0", startAt: at(2400), endAt: at(2410) } });
  ok("PF-114 fail (breaker round 2 Minor; round 3 Nit 1): a message of only zero-width joiners and soft hyphens, or only Hangul fillers and the blank braille pattern → 422 naming the field, never an empty box",
    field422(invisible, "messageEn") && invisible.body.fields?.messageEn === "Write the English message." && field422(blanks, "messageFr") && blanks.body.fields?.messageFr === "Write the French message.", { invisible: invisible.body, blanks: blanks.body });
  const badTime = await call(base, "POST", S, { token: ownerT, body: { ...good, startAt: "tomorrow", messageEn: "\u00A0\u00A0" } });
  const badId = await call(base, "PATCH", `${S}/not-a-uuid`, { token: ownerT, body: { messageEn: "x", expectedVersion: 1 } });
  ok("PF-114 fail (breaker n1, n4): a time not in the agreed form and a message of only no-break spaces are named in the contract's words; a malformed id → 404 BANNER_NOT_FOUND (the same code as a missing one)",
    badTime.body.fields?.startAt === "The start: a date and time with its zone, such as 2026-12-10T14:00:00Z." && badTime.body.fields?.messageEn === "Write the English message."
    && badId.status === 404 && badId.body.code === "BANNER_NOT_FOUND", { badTime: badTime.body.fields, badId: badId.body });
  sql(`insert into plat_banner (id, message_en, message_fr, start_at, end_at, created_by, created_by_name) select gen_random_uuid(), 'Many ' || i, 'Beaucoup ' || i, '${at(3000)}'::timestamptz + i * interval '2 minutes', '${at(3001)}'::timestamptz + i * interval '2 minutes', 'staff:seed', 'Seed' from generate_series(1, 250) i`);
  const many = await call(base, "GET", S, { token: supportT });
  ok("PF-114 pass (breaker m2): with 250+ scheduled banners the list still answers the current one and the history (200 scheduled at most, Sample)",
    many.body.current?.id === warn.body.id && (many.body.scheduled?.length ?? 0) === 200 && (many.body.history?.length ?? 0) >= 3, { current: many.body.current?.id, s: many.body.scheduled?.length, h: many.body.history?.length });

  // Review N3: the database's exclusion, not the service's check, refuses an overlap another writer has not yet committed:
  // the answer is still the 409 in words, with one REFUSED line.
  const held = { release: () => {} }, holding = new Promise<void>((r) => { held.release = r; });
  const inFlight = owner.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`insert into plat_banner (id, message_en, message_fr, start_at, end_at, created_by, created_by_name) values (gen_random_uuid(), 'Held', 'Retenu', '${at(4000)}', '${at(4010)}', 'staff:held', 'Held')`);
    await holding;
  }, { timeout: 20_000 });
  const refusedHeld = lines("REFUSED", S, OWNER);
  const blocked = call(base, "POST", S, { token: ownerT, body: { messageEn: "Behind a held one.", messageFr: "Derrière un avis retenu.", startAt: at(4005), endAt: at(4020) } });
  await new Promise((r) => setTimeout(r, 700));
  held.release(); await inFlight;
  const heldAnswer = await blocked;
  ok("PF-114 fail (review N3): an overlap committed by another writer while this publish waited on it → 409 BANNER_OVERLAP in words from the database's exclusion, one REFUSED line",
    heldAnswer.status === 409 && heldAnswer.body.code === "BANNER_OVERLAP" && (heldAnswer.body.detail ?? "").includes(OVERLAP_WORDS) && lines("REFUSED", S, OWNER) === refusedHeld + 1, heldAnswer.body);

  // ------------------------------------------------------------------------------ the migration and its rollback
  const prior = all.filter((d) => d < NEW);
  ok(`PF-114: the migration has its own stamp, after every one before it (newest before: ${prior.at(-1)})`, all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const d of prior) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `create table if not exists "_prisma_migrations" ("migration_name" text)`);
  const shape = () => sqlOn(EMPTY, `select count(*) from pg_class c where c.relname in ('plat_banner', 'plat_banner_dismissal') and c.relrowsecurity and c.relforcerowsecurity`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_proc where proname like 'plat_banner%'`) + "/" + sqlOn(EMPTY, `select count(*) from pg_policies where tablename like 'plat_banner%'`);
  const shapeBefore = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const applied = shape();
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql"), true);
  const rolled = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const reapplied = shape();
  ok("PF-114 pass/fail: the migration applies (two tables forced, three functions, four policies), its rollback removes all of it in one transaction, and it applies again",
    shapeBefore === "0/0/0" && applied === "2/3/4" && rolled === "0/0/0" && reapplied === "2/3/4", { shapeBefore, applied, rolled, reapplied });
  for (const d of all.filter((x) => x > NEW)) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `drop table "_prisma_migrations"`);
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("PF-114 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 800));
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
