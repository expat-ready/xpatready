// CP1-PORTAL-SWITCH (R1.62, GJ10; BACKLOG row CP1-PORTAL-SWITCH; CP-1-30, CP-1-35, AG15-D9; SA-06 v3.20 agent/portal:
// configure-visibility, agent/portal:configure-policy): the file's portal switch, each rule with a pass and a fail.
// SW1 a staff member holding configure-visibility turns a case's switch on, and the client's own case read sees it (pass);
//     without the key → 403, nothing written (fail). SW2 another firm's case, an unknown and a malformed id → the one 404.
// SW3 the firm's default applies to a new case staff never set, under configure-policy (without it → 403); an existing case
//     keeps the value it had (SA-06 v3.20:1400 "on new cases"), with one line saying how many.
// SW4 each change writes one audit line (none for a no-change or a refusal); the default's through the settings home.
// SW5 the read port (portalOn) gives the case's own value over the default. SW6 the migration is additive and its stamp is
// later than every migration on main when the row was built (P-600); a wrong body is 422 with nothing written.
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app of PF-4's, PF-4p's and this
// feature's classes. US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp1_portal_switch.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cp1sw_scratch_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
type Body = { portalOn?: boolean; setOnCase?: boolean; firmDefault?: boolean; on?: boolean; caseId?: string; token?: string; code?: string; fields?: Record<string, string>; [k: string]: unknown };
type Res = { status: number; body: Body; text: string };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body = {} as Body; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body, text };
};

// SW6 (P-600): read before the scratch database, from the folder names alone.
const migs = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
const mine = migs.filter((m) => m.endsWith("_platform-client-identity__cp1_portal_switch"));
// P-600: later than every migration on main when the row was built (main's newest then: 20261212160000_shared__rq07_case_links).
// A fixed stamp, never "the newest of all": a later row's migration must not turn this check red (as RQ-04's did on #6649).
const MAIN_NEWEST_AT_BUILD = "20261212160000";
ok("CP1-PORTAL-SWITCH SW6 pass: one migration folder, its stamp later than every migration on main when the row was built (P-600)",
  mine.length === 1 && mine[0].slice(0, 14) > MAIN_NEWEST_AT_BUILD && migs.filter((m) => m !== mine[0] && m.slice(0, 14) === mine[0].slice(0, 14)).length === 0, { mine, last: migs.slice(-3) });
ok("CP1-PORTAL-SWITCH SW6 fail: a stamp not after main's newest at build would be refused (the same rule on 20261212160000)", !("20261212160000" > MAIN_NEWEST_AT_BUILD));
const body = readFileSync(join(MIG, mine[0] ?? "x", "migration.sql"), "utf8").split("\n").filter((l) => !/^\s*--/.test(l) && l.trim()).join("\n");
ok("CP1-PORTAL-SWITCH SW6 pass: the migration only adds one nullable column (no DROP, UPDATE, DELETE, NOT NULL or DEFAULT)",
  /^ALTER TABLE "platform_client_case_visibility" ADD COLUMN "portal_on" BOOLEAN;$/.test(body.trim()), body);

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of migs) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required, no default

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalController } = await import("../api/src/platform/client-identity/routes.ts");
const feature = (await import("../api/src/features/platform-client-portal-switch.ts")).default;
const { PortalSwitch, PortalSwitchController, VISIBILITY_KEY, POLICY_KEY, PORTAL_ON_DEFAULT } = await import("../api/src/platform/client-identity/portal-switch.ts");

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const SIGNING = "cp1sw-shared-local-secret-0123456789abcdef";
const apps: { close(): Promise<void> }[] = [];
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = randomUUID(), CMB = randomUUID();
  // Firm A: Client A with cases A1 and A2 (A2 opened later, never set by staff); firm B: Client C with case C1.
  const [PA, PC, KA, KC, A1, A2, C1] = Array.from({ length: 7 }, () => randomUUID());
  sql(`set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${FA}'), ('${FB}');
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${PA}', '${FA}', 'Client', 'A', 'client.a@example.test', 'seed:cp1sw', now()), ('${PC}', '${FB}', 'Client', 'C', 'client.c@example.test', 'seed:cp1sw', now());
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'cp1sw', 'Sample work permit', '[]', 'seed:cp1sw');
    insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values
      ('${KA}', '${W}', 'sample-firm', '${FA}', 1, 'Client', 'PERSON', '${PA}', 'seed:cp1sw'), ('${KC}', '${W}', 'sample-solo', '${FB}', 2, 'Client', 'PERSON', '${PC}', 'seed:cp1sw');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values
      ('${A1}', '${W}', '${CMB}', 'user-P', 'seed:cp1sw', 'C-2026-00001', '${KA}', 'sample-firm', '${FA}', now(), 'OPEN'),
      ('${A2}', '${W}', '${CMB}', 'user-P', 'seed:cp1sw', 'C-2026-00002', '${KA}', 'sample-firm', '${FA}', now(), 'OPEN'),
      ('${C1}', '${W}', '${CMB}', 'user-P', 'seed:cp1sw', 'C-2026-00003', '${KC}', 'sample-solo', '${FB}', now(), 'OPEN');
    set session_replication_role = origin;`);
  // Client A's portal account (ACTIVE), as PF-4p's tests make one.
  sql(`insert into platform_client_account (id, firm_id, person_id, email, status) values (gen_random_uuid(), '${FA}', '${PA}', 'client.a@example.test', 'ACTIVE')`);
  const firmLocal = new LocalIdentity(SIGNING, () => clock.now()), clientLocal = new ClientLocalIdentity(SIGNING, () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...feature.providers];
  @Module({ controllers: [PlatformIdentityController, PortalController, ...feature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false }); apps.push(app);
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const staff = async (firmKey: string, actorId: string) => (await call(base, "POST", "/api/platform/session/local", { body: { firmKey, actorId, secondStep: true } })).body.token as string;
  // user-T is the Sample firm's Case Manager (configure-visibility, not configure-policy); user-O a Case Officer (neither).
  const [tOwner, tManager, tReadOnly, tOther] = [await staff("sample-firm", "user-R"), await staff("sample-firm", "user-T"), await staff("sample-firm", "user-O"), await staff("sample-solo", "user-S")];
  const sw = (t: string, c: string, on?: unknown) => call(base, on === undefined ? "GET" : "PUT", `/api/platform/cases/${c}/portal-switch`, { token: t, body: on === undefined ? undefined : { on } });
  const def = (t: string, on?: unknown) => call(base, on === undefined ? "GET" : "PUT", "/api/platform/portal/default", { token: t, body: on === undefined ? undefined : { on } });
  const tClient = String((await call(base, "POST", "/api/portal/session/local", { body: { firmKey: "sample-firm", email: "client.a@example.test" } })).body.token);
  const clientCase = (c: string) => call(base, "GET", `/api/portal/cases/${c}`, { token: tClient });
  const caseLines = (c: string) => Number(sql(`select count(*) from audit_event where entity = 'platform_client_case_visibility' and detail->>'caseId' = '${c}'`));
  const defaultLines = () => Number(sql(`select count(*) from audit_event where action = 'platform.setting.change' and entity_key like '%:portal.portal_on_default'`));
  const rows = () => sql(`select coalesce(string_agg(case_id::text || '=' || coalesce(portal_on::text, 'null'), ',' order by case_id), '') from platform_client_case_visibility`);

  ok("CP1-PORTAL-SWITCH pass: the feature registers the controller and the read port; the keys are SA-06's", feature.controllers.includes(PortalSwitchController) && feature.providers.includes(PortalSwitch)
    && VISIBILITY_KEY === "agent/portal:configure-visibility" && POLICY_KEY === "agent/portal:configure-policy");
  ok("CP1-PORTAL-SWITCH pass: PF-3 seeds configure-visibility to Owner, Admin and Case Manager, configure-policy to Owner and Admin",
    sql(`select string_agg(role::text, ',' order by role::text) from platform_role_permission where permission_key = '${VISIBILITY_KEY}'`) === "ADMIN,CASE_MANAGER,OWNER"
      && sql(`select string_agg(role::text, ',' order by role::text) from platform_role_permission where permission_key = '${POLICY_KEY}'`) === "ADMIN,OWNER");

  // SW1: the key holder turns it on; the client's own read sees it
  const before = await clientCase(A1);
  ok("CP1-PORTAL-SWITCH SW1 pass: before any change the client's case reads portalOn false (the Sample default, off)", before.status === 200 && before.body.portalOn === false, before.body);
  const roSet = await sw(tReadOnly, A1, true);
  ok("CP1-PORTAL-SWITCH SW1 fail: a Case Officer (no configure-visibility) → 403, nothing written, no line", roSet.status === 403 && rows() === "" && caseLines(A1) === 0, roSet.body);
  const roRead = await sw(tReadOnly, A1);
  ok("CP1-PORTAL-SWITCH SW1 fail: without the key, reading the switch → 403 too", roRead.status === 403, roRead.body);
  ok("CP1-PORTAL-SWITCH SW1 fail: no staff token → 401; a client's token on the staff route → 401", (await call(base, "GET", `/api/platform/cases/${A1}/portal-switch`)).status === 401 && (await sw(tClient, A1)).status === 401);
  const on = await sw(tManager, A1, true);
  ok("CP1-PORTAL-SWITCH SW1 pass: a Case Manager (configure-visibility) turns case A1's switch on", on.status === 200 && on.body.portalOn === true && on.body.setOnCase === true && on.body.firmDefault === false && rows() === `${A1}=true`, on.body);
  const seen = await clientCase(A1);
  ok("CP1-PORTAL-SWITCH SW1 pass: the client's own case read now sees portalOn true", seen.status === 200 && seen.body.portalOn === true && seen.body.caseId === A1, seen.body);
  const read = await sw(tOwner, A1);
  ok("CP1-PORTAL-SWITCH SW1 pass: the Owner reads it back (on, set on the case)", read.status === 200 && read.body.portalOn === true && read.body.setOnCase === true, read.body);

  // SW2: one 404
  const other = await sw(tOther, A1, false), otherRead = await sw(tOther, A1), unknown = await sw(tOwner, randomUUID(), true), malformed = await sw(tOwner, "not-a-case", true), ownC1 = await sw(tOwner, C1, true);
  ok("CP1-PORTAL-SWITCH SW2 fail: another firm's staff on case A1, firm A on firm B's case, an unknown and a malformed id → the one 404, nothing changed",
    [other, otherRead, unknown, malformed, ownC1].every((r) => r.status === 404 && r.text === other.text) && rows() === `${A1}=true`, [other.text, otherRead.text, unknown.text, malformed.text, ownC1.text]);
  const otherFirm = await sw(tOther, C1, true);
  ok("CP1-PORTAL-SWITCH SW2 pass: firm B's Owner sets firm B's own case", otherFirm.status === 200 && otherFirm.body.portalOn === true, otherFirm.body);

  // SW3: the firm's default for a case staff never set
  ok("CP1-PORTAL-SWITCH SW3 pass: the default's setting is registered under configure-policy, Sample off", PORTAL_ON_DEFAULT.changePermission === POLICY_KEY && PORTAL_ON_DEFAULT.default === false);
  const a2Before = await clientCase(A2);
  ok("CP1-PORTAL-SWITCH SW3 pass: case A2 (never set) follows the firm's default: off", a2Before.body.portalOn === false && (await sw(tOwner, A2)).body.setOnCase === false, a2Before.body);
  const mgrDefault = await def(tManager, true);
  ok("CP1-PORTAL-SWITCH SW3 fail: a Case Manager (no configure-policy) setting the firm's default → 403, nothing written", mgrDefault.status === 403 && defaultLines() === 0 && (await def(tOwner)).body.on === false, mgrDefault.body);
  const setDef = await def(tOwner, true);
  ok("CP1-PORTAL-SWITCH SW3 pass: the Owner (configure-policy) turns the firm's default on", setDef.status === 200 && setDef.body.on === true && (await def(tOwner)).body.on === true, setDef.body);
  const a2After = await clientCase(A2), a2Staff = await sw(tOwner, A2);
  ok("CP1-PORTAL-SWITCH SW3 fail: the default is for new cases (SA-06 v3.20:1400): existing case A2, which followed the old default, stays off (kept on the case)",
    a2After.body.portalOn === false && a2Staff.body.portalOn === false && a2Staff.body.setOnCase === true && a2Staff.body.firmDefault === true && rows().split(",").includes(`${A2}=false`), [a2After.body, a2Staff.body, rows()]);
  ok("CP1-PORTAL-SWITCH SW3 pass: one line says how many existing cases kept their switch (firm A: A2 only; A1 was set by staff)",
    sql(`select count(*) || ' ' || string_agg(detail->>'cases', ',') || ' ' || string_agg(detail->>'portalOn_after', ',') from audit_event where action = 'platform.portal.default_kept_on_cases' and firm_id = '${FA}'`) === "1 1 false");
  ok("CP1-PORTAL-SWITCH SW3 pass: firm B's default is its own (still off)", (await def(tOther)).body.on === false);
  // A case created after the default is on reads on too.
  const A3 = randomUUID();
  sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${A3}', '${W}', '${CMB}', 'user-P', 'seed:cp1sw', 'C-2026-00004', '${KA}', 'sample-firm', '${FA}', now(), 'OPEN'); set session_replication_role = origin;`);
  ok("CP1-PORTAL-SWITCH SW3 pass: a new case opened after the default is on reads on", (await clientCase(A3)).body.portalOn === true);

  // SW5: the case's own value wins over the default
  const off = await sw(tManager, A1, false);
  ok("CP1-PORTAL-SWITCH SW5 pass: staff switch case A1 off while the default is on: the case's own value wins", off.status === 200 && off.body.portalOn === false && (await clientCase(A1)).body.portalOn === false, off.body);
  const port = new PortalSwitch(new Db());
  ok("CP1-PORTAL-SWITCH SW5 pass: the read port says the same (A1 off, A2 kept off, A3 on by the new default, firm B's C1 on)", await port.isOn(FA, A1) === false && await port.isOn(FA, A2) === false && await port.isOn(FA, A3) === true && await port.isOn(FB, C1) === true);
  // Firm B switches C1 off, the opposite of firm A's default (on), so a read across firms would show (review Nit 3).
  ok("CP1-PORTAL-SWITCH SW5 pass: firm B switches its case C1 off", (await sw(tOther, C1, false)).body.portalOn === false);
  ok("CP1-PORTAL-SWITCH SW5 fail: the read port never reads across firms: firm A asking for firm B's case C1 (off) gets firm A's default (on)", await port.isOn(FA, C1) === true && await port.isOn(FB, C1) === false);

  // SW6: a wrong body
  const bad = await sw(tOwner, A1, "yes"), extra = await call(base, "PUT", `/api/platform/cases/${A1}/portal-switch`, { token: tOwner, body: { on: true, by: "x" } });
  ok("CP1-PORTAL-SWITCH SW6 fail: \"on\" not a true/false, or an unknown field → 422 naming the field, nothing changed", bad.status === 422 && !!bad.body.fields?.on && extra.status === 422 && rows().split(",").includes(`${A1}=false`), [bad.body, extra.body]);
  // PF-28's order (its sweep probes with an id no case has): a bad body is 422 before the case is looked up; a malformed id
  // is the one 404 before the body is read.
  const unknownBad = await sw(tOwner, randomUUID(), "yes"), malformedBad = await sw(tOwner, "not-a-uuid", "yes");
  ok("CP1-PORTAL-SWITCH SW6 fail: PF-28's order: a wrong body on an unknown case id → 422; on a malformed id → the one 404", unknownBad.status === 422 && !!unknownBad.body.fields?.on && malformedBad.status === 404, [unknownBad.body, malformedBad.body]);

  // SW4: one audit line per change
  const trail = sql(`select string_agg(action || ' ' || regexp_replace(actor, '[0-9a-f-]{36}', 'id') || ' ' || coalesce(detail->>'portalOn_before', '-') || ' ' || coalesce(detail->>'portalOn_after', '-'), ' | ' order by at, id)
    from audit_event where entity = 'platform_client_case_visibility' and detail->>'caseId' = '${A1}'`);
  ok("CP1-PORTAL-SWITCH SW4 pass: case A1 has one line per change (on, then off), each the staff member's, with before and after",
    caseLines(A1) === 2 && /^platform\.portal\.switched_on \S+ - true \| platform\.portal\.switched_off \S+ true false$/.test(trail) && !trail.includes("system"), trail);
  const same = await sw(tManager, A1, false), sameDef = await def(tOwner, true);
  ok("CP1-PORTAL-SWITCH SW4 fail: setting the value it already has writes no line (case and default)", same.status === 200 && sameDef.status === 200 && caseLines(A1) === 2 && defaultLines() === 1, { a1: caseLines(A1), def: defaultLines() });
  ok("CP1-PORTAL-SWITCH SW4 pass: the default's change wrote one line through the settings home", defaultLines() === 1, defaultLines());
  ok("CP1-PORTAL-SWITCH SW4 fail: refused requests (403, 404, 422) wrote no line: firm A's case lines are for A1 only, firm B's for C1 only",
    sql(`select string_agg(distinct detail->>'caseId', ',') from audit_event where entity = 'platform_client_case_visibility' and firm_id = '${FA}'`) === A1
      && sql(`select string_agg(distinct detail->>'caseId', ',') from audit_event where entity = 'platform_client_case_visibility' and firm_id = '${FB}'`) === C1);
  // Two clicks at once (break F1, F2): the default writes one change and no "saved unchanged" line; a case's first write
  // from five requests at once answers 200 to each, with one row and one line.
  const race = await Promise.all([def(tOwner, false), def(tOwner, false)]);
  ok("CP1-PORTAL-SWITCH SW4 fail: two default changes at once write one settings line and one kept-cases line, not two",
    race.every((r) => r.status === 200) && defaultLines() === 2 && Number(sql(`select count(*) from audit_event where action = 'platform.portal.default_kept_on_cases' and firm_id = '${FA}'`)) === 2, { lines: defaultLines(), status: race.map((r) => r.status) });
  const A4 = randomUUID();
  sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${A4}', '${W}', '${CMB}', 'user-P', 'seed:cp1sw', 'C-2026-00005', '${KA}', 'sample-firm', '${FA}', now(), 'OPEN'); set session_replication_role = origin;`);
  const first = await Promise.all(Array.from({ length: 5 }, () => sw(tManager, A4, true)));
  ok("CP1-PORTAL-SWITCH SW4 fail: five first writes on a case at once: each 200, one row, one line",
    first.every((r) => r.status === 200 && r.body.portalOn === true) && rows().split(",").filter((x) => x.startsWith(A4)).join() === `${A4}=true` && caseLines(A4) === 1, { status: first.map((r) => r.status), lines: caseLines(A4) });
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
