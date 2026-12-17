// CP9-2b (GJ7, R1.80; BACKLOG CP9-2b; AG-15-11, -12, -47, AG-17-21; concept screens/CP-9-employer-portal BR-9, BR-12, BR-13,
// §6): the staff routes behind the seats panel, each rule with a pass and a fail. K keys: the roster toggle and the file's
// employer-items switch need agent/portal:manage (403 for a Case Officer, who holds agent/case:edit); the reads need
// agent/portal:list. F firms and files: another firm's file or company, another company's file, a case with no LMIA job,
// a malformed id → the one 404; a bad body → 422. A audit: each change one line, a repeat none. P the panel read lists
// this company's seats and LMIA files only. R BR-12: on and off, a repeat and a race write one row. S BR-13: the file
// header's read, the switch off by default, on while off the roster (m3), the portal switch untouched.
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app of PF-4's guard and this
// feature's classes. US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp9_2b_staff_routes.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cp92b_scratch_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

type Seat = { seatId: string; personId: string; name: string; email: string | null; kind: string; status: string; scope: string; lastSignIn: string | null };
type File = { caseId: string; fileNumber: string; occupation: string | null; step: string; onRoster: boolean; itemsOn: boolean };
type Body = { code?: string; companyId?: string; extraOn?: boolean; seats?: Seat[]; files?: File[]; caseId?: string; company?: { id: string; name: string }; onRoster?: boolean; employerItemsOn?: boolean; [k: string]: unknown };
type Res = { status: number; body: Body };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body = {} as Body; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body };
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required, no default

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
await import("../api/src/features/platform-company-seats.ts");   // registers the plan extra's setting before the seed
const rosterFeature = (await import("../api/src/features/platform-company-roster.ts")).default;
const { CompanyRosterController } = await import("../api/src/platform/client-identity/staff/routes.ts");
const { CompanyRoster } = await import("../api/src/platform/client-identity/staff/company-roster.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const apps: { close(): Promise<void> }[] = [];
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = randomUUID(), CMB = randomUUID();
  // Firm A: company CO with two LMIA files (F1, F2), a plain case with no LMIA job (F0) and a seat for its contact Pat;
  // company C2 with its own LMIA file (F3) and a seat; an individual's case (FI). Firm B: company CB with its LMIA file (FB).
  const [CO, C2, CB] = [randomUUID(), randomUUID(), randomUUID()];
  const [PP, P2, PI] = [randomUUID(), randomUUID(), randomUUID()];
  let n = 0;
  const file = (firm: string, key: string, kind: "PERSON" | "COMPANY", subject: string, job: boolean, occupation = "Sample cook") => {
    const k = randomUUID(), c = randomUUID(), loc = randomUUID(); n++;
    return { id: c, sql: `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, ${kind === "PERSON" ? "fo_person_id" : "fo_company_id"}, created_by) values ('${k}', '${W}', '${key}', '${firm}', ${n}, 'Sample client', '${kind}', '${subject}', 'seed:cp92b');
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${c}', '${W}', '${CMB}', 'user-P', 'seed:cp92b', 'C-2026-${String(n).padStart(5, "0")}', '${k}', '${key}', '${firm}', now() - interval '${n} minutes', 'OPEN');
      ${job ? `insert into corp_employer_location (id, firm_id, client_id, label, address, province, created_by) values ('${loc}', '${firm}', '${k}', 'Sample site', 'Sample address', 'ON', 'seed:cp92b');
      insert into corp_job (firm_id, case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, created_by)
        values ('${firm}', '${c}', '${loc}', '${occupation}', 3000, 'CAD', 40, 'Sample', 'Sample duties', 2, current_date + 90, 12, 'HIGH_WAGE', 'seed:cp92b');` : ""}` };
  };
  const F1 = file(FA, "sample-firm", "COMPANY", CO, true, "Sample cook"), F2 = file(FA, "sample-firm", "COMPANY", CO, true, "Sample baker"), F0 = file(FA, "sample-firm", "COMPANY", CO, false);
  const F3 = file(FA, "sample-firm", "COMPANY", C2, true), FI = file(FA, "sample-firm", "PERSON", PI, false), FBf = file(FB, "sample-solo", "COMPANY", CB, true);
  const [AP, A2, SP, S2, KP, K2] = Array.from({ length: 6 }, () => randomUUID());
  sql(`set session_replication_role = replica;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${PP}', '${FA}', 'Pat', 'Contact', 'pat.co@example.test', 'seed:cp92b', now()),
      ('${P2}', '${FA}', 'Sam', 'Other', 'sam.c2@example.test', 'seed:cp92b', now()), ('${PI}', '${FA}', 'Ind', 'Person', 'ind@example.test', 'seed:cp92b', now());
    insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${CO}', '${FA}', 'Sample Employer CO', 'sample employer co', 'seed:cp92b', now()),
      ('${C2}', '${FA}', 'Sample Employer C2', 'sample employer c2', 'seed:cp92b', now()), ('${CB}', '${FB}', 'Sample Employer B', 'sample employer b', 'seed:cp92b', now());
    insert into fo_company_contact (id, firm_id, company_id, person_id, role, created_by) values ('${KP}', '${FA}', '${CO}', '${PP}', 'PRIMARY', 'seed:cp92b'), ('${K2}', '${FA}', '${C2}', '${P2}', 'PRIMARY', 'seed:cp92b');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'cp92b', 'Sample LMIA', '[]', 'seed:cp92b');
    ${[F1, F2, F0, F3, FI, FBf].map((f) => f.sql).join("\n")}
    insert into platform_client_account (id, firm_id, person_id, email, status) values ('${AP}', '${FA}', '${PP}', 'pat.co@example.test', 'ACTIVE'), ('${A2}', '${FA}', '${P2}', 'sam.c2@example.test', 'ACTIVE');
    insert into platform_client_seat (id, firm_id, account_id, fo_company_id, fo_company_contact_id, kind, created_by) values ('${SP}', '${FA}', '${AP}', '${CO}', '${KP}', 'PRIMARY', 'seed:cp92b'),
      ('${S2}', '${FA}', '${A2}', '${C2}', '${K2}', 'PRIMARY', 'seed:cp92b');
    set session_replication_role = origin;`);

  const firmLocal = new LocalIdentity("cp92b-shared-local-secret-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...rosterFeature.providers];
  @Module({ controllers: [PlatformIdentityController, ...rosterFeature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false }); apps.push(app);
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const staff = async (firmKey: string, actorId: string) => (await call(base, "POST", "/api/platform/session/local", { body: { firmKey, actorId, secondStep: true } })).body.token as string;
  // user-R Owner, user-T Case Manager (both agent/portal:manage), user-O Case Officer (agent/case:edit, agent/portal:list, no :manage), user-S firm B's Owner.
  const [tOwner, tManager, tOfficer, tOther] = [await staff("sample-firm", "user-R"), await staff("sample-firm", "user-T"), await staff("sample-firm", "user-O"), await staff("sample-solo", "user-S")];
  const keysOf = (actor: string) => sql(`select string_agg(distinct p.permission_key, ',' order by p.permission_key) from platform_role_grant g join platform_role_permission p on p.role = g.role
    join platform_staff s on s.id = g.staff_id where s.actor_id = '${actor}' and g.ended_at is null and p.permission_key in ('agent/case:edit', 'agent/portal:list', 'agent/portal:manage')`);
  const panel = (t: string, co: string = CO) => call(base, "GET", `/api/platform/client-identity/companies/${co}/portal`, { token: t });
  const roster = (t: string, caseId: string, body: unknown, co: string = CO) => call(base, "PUT", `/api/platform/client-identity/companies/${co}/portal/roster/${caseId}`, { token: t, body });
  const header = (t: string, caseId: string) => call(base, "GET", `/api/platform/client-identity/files/${caseId}/portal`, { token: t });
  const items = (t: string, caseId: string, body: unknown) => call(base, "PUT", `/api/platform/client-identity/files/${caseId}/portal/employer-items`, { token: t, body });
  const rosterRows = (co: string = CO) => sql(`select coalesce(string_agg(case_id::text, ',' order by case_id), '') from platform_client_roster_file where fo_company_id = '${co}'`);
  const lines = (action: string, firm = FA) => Number(sql(`select count(*) from audit_event where action = '${action}' and firm_id = '${firm}'`));
  const allLines = () => Number(sql(`select count(*) from audit_event where action like 'platform.client.roster_file_%' or action like 'platform.portal.employer_items_%'`));
  const vis = (caseId: string) => sql(`select coalesce((select employer_items_on::text || ' ' || coalesce(portal_on::text, 'null') from platform_client_case_visibility where case_id = '${caseId}'), 'none')`);

  ok("CP9-2b pass: the feature registers the routes' controller and service", rosterFeature.controllers.includes(CompanyRosterController) && rosterFeature.providers.includes(CompanyRoster));
  ok("CP9-2b K pass: the Sample roles as the test reads them: Case Officer case:edit + portal:list, no portal:manage; Case Manager and Owner hold portal:manage",
    keysOf("user-O") === "agent/case:edit,agent/portal:list" && keysOf("user-T").includes("agent/portal:manage") && keysOf("user-R").includes("agent/portal:manage"), [keysOf("user-O"), keysOf("user-T")]);

  // K: keys
  const offRoster = await roster(tOfficer, F1.id, { on: true });
  ok("CP9-2b K fail: the roster toggle with agent/case:edit only (Case Officer) → 403, nothing written, no line", offRoster.status === 403 && rosterRows() === "" && allLines() === 0, offRoster.body);
  const offItems = await items(tOfficer, F1.id, { on: true });
  ok("CP9-2b K fail: the employer-items switch with agent/case:edit only → 403, no row, no line", offItems.status === 403 && vis(F1.id) === "none" && allLines() === 0, offItems.body);
  const offPanel = await panel(tOfficer), offHeader = await header(tOfficer, F1.id);
  ok("CP9-2b K pass: the reads need agent/portal:list only (Case Officer reads the panel and the file header)", offPanel.status === 200 && offHeader.status === 200, [offPanel.body, offHeader.body]);

  // P: the panel's read
  const p0 = await panel(tOwner);
  ok("CP9-2b P pass: the panel lists this company's seat only (Pat, PRIMARY, ACTIVE, all the roster; name and email from the person record) and the extra off",
    p0.status === 200 && p0.body.companyId === CO && p0.body.extraOn === false && p0.body.seats?.length === 1 && p0.body.seats[0].seatId === SP && p0.body.seats[0].name === "Pat Contact"
      && p0.body.seats[0].email === "pat.co@example.test" && p0.body.seats[0].kind === "PRIMARY" && p0.body.seats[0].status === "ACTIVE" && p0.body.seats[0].scope === "ALL_ROSTER" && p0.body.seats[0].lastSignIn === null, p0.body);
  ok("CP9-2b P pass: the panel lists this company's two LMIA files, newest first, each off the roster with items off, step Set-up; not its plain case, not C2's file",
    p0.body.files?.map((f) => f.caseId).join() === [F1.id, F2.id].join() && p0.body.files.every((f) => !f.onRoster && !f.itemsOn && f.step === "Set-up") && p0.body.files[0].occupation === "Sample cook", p0.body.files);
  const pB = await panel(tOther), pBad = await panel(tOwner, "nope"), pNone = await panel(tOwner, randomUUID());
  ok("CP9-2b P fail: another firm's staff reading this company's panel → 404; a malformed or unknown company → 404", pB.status === 404 && pBad.status === 404 && pNone.status === 404, [pB.status, pBad.status, pNone.status]);

  // R: BR-12 the roster toggle
  const on1 = await roster(tManager, F1.id, { on: true });
  ok("CP9-2b R pass: a Case Manager puts F1 on the roster → 200, the panel shows it on, one row, one line naming the file and company",
    on1.status === 200 && on1.body.files?.find((f) => f.caseId === F1.id)?.onRoster === true && on1.body.files.find((f) => f.caseId === F2.id)?.onRoster === false && rosterRows() === F1.id
      && lines("platform.client.roster_file_added") === 1 && sql(`select detail->>'companyId' || ' ' || (detail->>'caseId') || ' ' || case_id::text from audit_event where action = 'platform.client.roster_file_added'`) === `${CO} ${F1.id} ${F1.id}`, on1.body);
  const again = await roster(tOwner, F1.id, { on: true });
  ok("CP9-2b R fail: putting it on again → 200, still one row and one line (nothing changed, nothing written)", again.status === 200 && rosterRows() === F1.id && lines("platform.client.roster_file_added") === 1, again.body);
  const race = await Promise.all([roster(tOwner, F2.id, { on: true }), roster(tManager, F2.id, { on: true })]);
  ok("CP9-2b R fail: two clicks at once on F2 → both 200, one row, one line", race.every((r) => r.status === 200) && rosterRows() === [F1.id, F2.id].sort().join() && lines("platform.client.roster_file_added") === 2, race.map((r) => r.status));
  const other = await roster(tOwner, F3.id, { on: true }), plain = await roster(tOwner, F0.id, { on: true }), ind = await roster(tOwner, FI.id, { on: true });
  ok("CP9-2b F fail: C2's file on CO's roster → 404; CO's case with no LMIA job → 404; an individual's case → 404; nothing written",
    other.status === 404 && plain.status === 404 && ind.status === 404 && rosterRows() === [F1.id, F2.id].sort().join() && rosterRows(C2) === "", [other.status, plain.status, ind.status]);
  const fbFile = await roster(tOwner, FBf.id, { on: true }), fbCo = await roster(tOwner, FBf.id, { on: true }, CB), fromB = await roster(tOther, F1.id, { on: false });
  ok("CP9-2b F fail: another firm's file or company → 404, and firm B's owner cannot take firm A's file off (404, still on)",
    fbFile.status === 404 && fbCo.status === 404 && fromB.status === 404 && rosterRows().includes(F1.id) && rosterRows(CB) === "", [fbFile.status, fbCo.status, fromB.status]);
  const badId = await roster(tOwner, "nope", { on: true }), badBody = await roster(tOwner, F1.id, { on: "yes" }), extraKey = await roster(tOwner, F1.id, { on: false, all: true }), noBody = await roster(tOwner, F1.id, {});
  ok("CP9-2b F fail: a malformed file id → 404; { on: \"yes\" }, an extra key or no `on` → 422; F1 stays on", badId.status === 404 && badBody.status === 422 && extraKey.status === 422 && noBody.status === 422 && rosterRows().includes(F1.id),
    [badId.status, badBody.status, extraKey.status, noBody.status]);
  const off1 = await roster(tOwner, F1.id, { on: false });
  ok("CP9-2b R pass: off removes F1 from the roster (every seat reads the roster) → one line; F2 stays", off1.status === 200 && rosterRows() === F2.id && lines("platform.client.roster_file_removed") === 1
    && off1.body.files?.find((f) => f.caseId === F1.id)?.onRoster === false, off1.body);
  const off2 = await roster(tOwner, F1.id, { on: false });
  ok("CP9-2b R fail: off again → 200, no second line", off2.status === 200 && lines("platform.client.roster_file_removed") === 1, off2.body);

  // S: BR-13 the file header and the employer-items switch
  const h0 = await header(tOwner, F2.id);
  ok("CP9-2b S pass: the file header reads F2's company, on the roster, employer items off by default (no row)", h0.status === 200 && h0.body.company?.id === CO && h0.body.company.name === "Sample Employer CO"
    && h0.body.onRoster === true && h0.body.employerItemsOn === false && vis(F2.id) === "none", h0.body);
  const s1 = await items(tManager, F2.id, { on: true });
  ok("CP9-2b S pass: a Case Manager switches F2's employer items on → 200 employerItemsOn true; one line; the portal switch stays the firm's default (null)",
    s1.status === 200 && s1.body.employerItemsOn === true && s1.body.onRoster === true && vis(F2.id) === "true null" && lines("platform.portal.employer_items_on") === 1, [s1.body, vis(F2.id)]);
  const s2 = await items(tOwner, F2.id, { on: true });
  ok("CP9-2b S fail: on again → 200, no second line", s2.status === 200 && lines("platform.portal.employer_items_on") === 1, s2.body);
  const s3 = await items(tOwner, F1.id, { on: true });
  ok("CP9-2b S pass (m3): switching on F1 while it is off the roster is allowed and says so (onRoster false, employerItemsOn true)", s3.status === 200 && s3.body.onRoster === false && s3.body.employerItemsOn === true, s3.body);
  const p1 = await panel(tOwner);
  ok("CP9-2b P pass: the panel shows each file's roster and items state", p1.body.files?.find((f) => f.caseId === F1.id)?.itemsOn === true && p1.body.files.find((f) => f.caseId === F1.id)?.onRoster === false
    && p1.body.files.find((f) => f.caseId === F2.id)?.itemsOn === true && p1.body.files.find((f) => f.caseId === F2.id)?.onRoster === true, p1.body.files);
  const s4 = await items(tOwner, F2.id, { on: false });
  ok("CP9-2b S pass: switching F2's items off → 200 false, one off line", s4.status === 200 && s4.body.employerItemsOn === false && lines("platform.portal.employer_items_off") === 1, s4.body);
  const sPlain = await items(tOwner, F0.id, { on: true }), sInd = await items(tOwner, FI.id, { on: true }), sB = await items(tOwner, FBf.id, { on: true }), sFromB = await items(tOther, F2.id, { on: true });
  const sBad = await items(tOwner, "nope", { on: true }), sBody = await items(tOwner, F2.id, { on: 1 }), hB = await header(tOther, F2.id), hPlain = await header(tOwner, F0.id);
  ok("CP9-2b F fail: the switch on a case with no LMIA job, an individual's case, another firm's file (either way) or a malformed id → 404; a bad body → 422; the header of another firm's or a plain case → 404; nothing written",
    sPlain.status === 404 && sInd.status === 404 && sB.status === 404 && sFromB.status === 404 && sBad.status === 404 && sBody.status === 422 && hB.status === 404 && hPlain.status === 404
      && vis(F0.id) === "none" && vis(FI.id) === "none" && vis(FBf.id) === "none" && vis(F2.id) === "false null", [sPlain.status, sInd.status, sB.status, sFromB.status, sBad.status, sBody.status, hB.status, hPlain.status]);

  // A: audit
  ok("CP9-2b A pass: every change wrote exactly one line (2 added, 1 removed, 2 items on, 1 items off), each on firm A with the case id, none on firm B",
    lines("platform.client.roster_file_added") === 2 && lines("platform.client.roster_file_removed") === 1 && lines("platform.portal.employer_items_on") === 2 && lines("platform.portal.employer_items_off") === 1 && allLines() === 6
      && sql(`select count(*) from audit_event where (action like 'platform.client.roster_file_%' or action like 'platform.portal.employer_items_%') and (case_id is null or firm_id <> '${FA}')`) === "0");
  ok("CP9-2b A fail: no line holds an email address or a name", sql(`select count(*) from audit_event where (action like 'platform.client.roster_file_%' or action like 'platform.portal.employer_items_%') and (detail::text ~ '@|Pat|Contact' or summary ~ '@|Pat')`) === "0");

  // Round 1 fixes (review I1, I2, N3; break M1, m1, m2), each with its counts from here.
  const before = allLines();
  const sRace = await Promise.all(Array.from({ length: 8 }, (_, i) => items(i % 2 ? tManager : tOwner, F2.id, { on: true })));
  ok("CP9-2b S fail (review I2): eight \"on\" clicks at once on the switch → all 200, one line", sRace.every((r) => r.status === 200 && r.body.employerItemsOn === true) && allLines() === before + 1
    && lines("platform.portal.employer_items_on") === 3, sRace.map((r) => r.status));
  const neverOff = await items(tOwner, F3.id, { on: false });
  ok("CP9-2b S fail (break m1): \"off\" on a file never switched → 200 off, no row made, no line", neverOff.status === 200 && neverOff.body.employerItemsOn === false && vis(F3.id) === "none" && allLines() === before + 1, neverOff.body);
  const order1 = await roster(tOwner, "nope", { on: "yes" }), order2 = await items(tOwner, "nope", {}), order3 = await roster(tOwner, F1.id, { on: "yes" }, "nope");
  ok("CP9-2b F fail (review N3): a malformed id with a bad body → 404 (the id first), on both writes", order1.status === 404 && order2.status === 404 && order3.status === 404, [order1.status, order2.status, order3.status]);

  // Review I1, break m2: only files the caller may see (caseScope). user-T (Case Manager: portal:manage) loses view.all and
  // keeps view.own, with an open team row on F1 only: F1 is in the panel and changeable; F2 is left out and the one 404.
  sql(`delete from platform_role_permission where role = 'CASE_MANAGER' and permission_key = 'agent/case:view.all';
    insert into platform_role_permission (role, permission_key) values ('CASE_MANAGER', 'agent/case:view.own') on conflict do nothing;
    insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), '${FA}', '${W}', '${F1.id}', 'user-T', 'OFFICER', 'seed:cp92b')`);
  const tOwn = await staff("sample-firm", "user-T"), mid = allLines();
  const pOwn = await panel(tOwn), hOwn2 = await header(tOwn, F2.id), rOwn2 = await roster(tOwn, F2.id, { on: false }), iOwn2 = await items(tOwn, F2.id, { on: false });
  ok("CP9-2b K fail (review I1): view.own without a part on F2 → F2 left out of the panel; its header, toggle and switch → 404; nothing written",
    pOwn.status === 200 && pOwn.body.files?.map((f) => f.caseId).join() === F1.id && hOwn2.status === 404 && rOwn2.status === 404 && iOwn2.status === 404
      && rosterRows().includes(F2.id) && vis(F2.id) === "true null" && allLines() === mid, [pOwn.body.files, hOwn2.status, rOwn2.status, iOwn2.status]);
  const rOwn1 = await roster(tOwn, F1.id, { on: true }), iOwn1 = await items(tOwn, F1.id, { on: false });
  ok("CP9-2b K pass (review I1): with a team row on F1 the same person puts it on the roster and switches its items off → 200, two lines",
    rOwn1.status === 200 && rosterRows().includes(F1.id) && iOwn1.status === 200 && iOwn1.body.employerItemsOn === false && allLines() === mid + 2, [rOwn1.status, iOwn1.body]);

  // Break M1: CO merged into C2 (FO-9b keeps the files' client on CO). F2 can still be taken off through its own company id;
  // putting a file on a merged-away company's roster → 404; the merged-away company's panel → 404.
  sql(`set session_replication_role = replica; update fo_company set merged_into_id = '${C2}', merged_at = now() where id = '${CO}'; set session_replication_role = origin;`);
  const m0 = allLines();
  const mOff = await roster(tOwner, F2.id, { on: false }), mOn = await roster(tOwner, F1.id, { on: true }), mPanel = await panel(tOwner), mViaSurvivor = await roster(tOwner, F2.id, { on: false }, C2);
  ok("CP9-2b R pass (break M1): after a merge, F2 comes off through its own (merged-away) company → 200 with the file's line (onRoster false), one line",
    mOff.status === 200 && mOff.body.caseId === F2.id && mOff.body.onRoster === false && !rosterRows().includes(F2.id) && allLines() === m0 + 1 && lines("platform.client.roster_file_removed") === 2, mOff.body);
  ok("CP9-2b R fail (break M1): after a merge, \"on\" through the merged-away company → 404; its panel → 404; the survivor's id for CO's file → 404",
    mOn.status === 404 && mPanel.status === 404 && mViaSurvivor.status === 404 && allLines() === m0 + 1, [mOn.status, mPanel.status, mViaSurvivor.status]);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
