// CP9-3 (GJ7, R1.98; BACKLOG CP9-3; AG-15-11, -12, -51, AG-17-21, -90; concept screens/CP-9-employer-portal BR-1, BR-3, BR-6,
// BR-7, §6): the employer's roster read, each rule with a pass and a fail. R1 a seat sees its company's 2 roster files and not
// the third. R2 before the decision no counts; after 3 of 4 approved "requested 4, approved 3, not approved 1". R3 every
// answer parses with §6's strict schema (no worker name, candidate or change request field) and carries no seeded worker's
// name. R4 a scoped seat sees only its listed file. R5 a worker's account sees no employer file and the employer sees no
// worker case. R6 a paused or ended seat → 403 SEAT_SUSPENDED / SEAT_REVOKED; another firm's file, a malformed id → 404.
// R9 the migration's rollback (P-601). R7 the new table's rule: a listing must be on the seat's own company's roster. R8 (BR-7, the Lead's ruling (1) on #6740):
// a seat-only account whose seats all ended is refused at the password door with 403 SEAT_REVOKED; a paused seat and a person
// with their own case still sign in (the latter's employer reads answer 403 SEAT_REVOKED, their own case stays).
// One process: a scratch database (every migration, PF-3's Sample seed) and a small Nest app of PF-4p's portal plane and this
// row's controller. Seats, roster and LMIA files are seeded in SQL (CP9-2's routes write seats; CP9-2b's the roster; CS-98b's
// the file). US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp9_3_employer_roster.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cp93_scratch_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
type Res = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text();
  let body: unknown = null; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body, text };
};

// §6's contract, strict (BR-3): an extra key fails the parse.
const Counts = z.object({ requested: z.number().int(), approved: z.number().int(), notApproved: z.number().int() }).strict();
const FileView = z.object({
  caseId: z.string().uuid(), fileNumber: z.string(), company: z.object({ id: z.string().uuid(), name: z.string() }).strict(), occupation: z.string().nullable(), location: z.string().nullable(),
  step: z.string().nullable(), status: z.enum(["OPEN", "DECIDED", "WITHDRAWN", "CLOSED"]), openedOn: z.string(), decidedOn: z.string().nullable(), closedOn: z.string().nullable(),
  itemsOwed: z.number().int().nullable(), counts: Counts.nullable(),
}).strict();
const FileDetail = FileView.extend({ items: z.array(z.object({ step: z.string(), label: z.string(), owed: z.array(z.object({ name: z.string(), dueOn: z.string().nullable() }).strict()),
  received: z.array(z.object({ name: z.string(), receivedOn: z.string() }).strict()) }).strict()).nullable() }).strict();
const Roster = z.array(FileView);

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";   // PF-24w: required, no default

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { ClientLocalIdentity } = await import("../api/src/platform/client-identity/local.ts");
const { CLIENT_IDENTITY_PORT, ClientIdentity } = await import("../api/src/platform/client-identity/service.ts");
const { ClientGuard } = await import("../api/src/platform/client-identity/guard.ts");
const { PortalController, PortalEmployerController } = await import("../api/src/platform/client-identity/routes.ts");
const { PortalSignInController } = await import("../api/src/platform/client-identity/routes.ts");
const { ClientPasswordSignIn } = await import("../api/src/platform/client-identity/sign-in.ts");
const { CLIENT_CREDENTIAL_PORT, LocalClientCredential } = await import("../api/src/platform/client-identity/credential.ts");
const { EmployerRoster, STEP_LABEL } = await import("../api/src/platform/client-identity/employer.ts");
const feature = (await import("../api/src/features/platform-client-identity.ts")).default;
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

const clock = new (class extends PlatformClock { t = Date.now(); override now() { return this.t; } })();
const SIGNING = "cp93-shared-local-secret-0123456789abcdef";
const apps: { close(): Promise<void> }[] = [];
try {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const W = randomUUID(), CMB = randomUUID();
  // Firm A: company CO with three LMIA files (FA1, FA2 on its roster; FA3 not), contacts Primary (seat ALL_ROSTER), Scoped
  // (seat LISTED: FA2 only), Paused (seat SUSPENDED), Ended (seat REVOKED); company C2 with its own roster file FX, where no
  // account here holds a seat. Worker: an individual client with their own case WK, named on FA1's position. Firm B: company
  // CB with a roster file FB1 and a seat for its own contact.
  const [CO, C2, CB] = [randomUUID(), randomUUID(), randomUUID()];
  const [PP, PS, PU, PE, PW, PB, PH, PM, PN] = Array.from({ length: 9 }, () => randomUUID());
  const [KP, KS, KU, KE, KB, KH, KM1, KM2, KN1, KN2] = Array.from({ length: 10 }, () => randomUUID());
  const [AP, AS, AU, AE, AW, AB, AH, AM, AN] = Array.from({ length: 9 }, () => randomUUID());
  const [SP, SS, SU, SE, SB, SH, SM1, SM2, SN1, SN2] = Array.from({ length: 10 }, () => randomUUID());
  const WORKER = "Canaryworkername";
  const people: [string, string, string, string][] = [[PP, FA, "Primary", "primary.co@example.test"], [PS, FA, "Scoped", "scoped.co@example.test"], [PU, FA, "Paused", "paused.co@example.test"],
    [PE, FA, "Ended", "ended.co@example.test"], [PW, FA, WORKER, "worker@example.test"], [PB, FB, "B", "primary.b@example.test"], [PH, FA, "Hr", "hr.co@example.test"], [PM, FA, "Multi", "multi@example.test"], [PN, FA, "Both", "both@example.test"]];
  let n = 0;
  const cases: Record<string, { id: string; client: string; firm: string; key: string }> = {};
  const caseOf = (name: string, firm: string, key: string, kind: "PERSON" | "COMPANY", subject: string) => {
    const k = randomUUID(), id = randomUUID(); n++;
    cases[name] = { id, client: k, firm, key };
    return `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, ${kind === "PERSON" ? "fo_person_id" : "fo_company_id"}, created_by) values ('${k}', '${W}', '${key}', '${firm}', ${n}, 'Sample client', '${kind}', '${subject}', 'seed:cp93');
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${id}', '${W}', '${CMB}', 'user-P', 'seed:cp93', 'C-2026-${String(n).padStart(5, "0")}', '${k}', '${key}', '${firm}', now() - interval '${n} days', 'OPEN');`;
  };
  const jobOf = (name: string, requested: number) => {
    const c = cases[name], loc = randomUUID();
    return `insert into corp_employer_location (id, firm_id, client_id, label, address, province, created_by) values ('${loc}', '${c.firm}', '${c.client}', 'Sample site ${name}', 'Sample address', 'ON', 'seed:cp93');
      insert into corp_job (firm_id, case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, current_step, created_by)
      values ('${c.firm}', '${c.id}', '${loc}', 'sample-occupation', 3000, 'CAD', 40, 'Sample', 'Sample duties', ${requested}, current_date + 60, 12, 'sample-stream', 'SUBMITTED', 'seed:cp93');`;
  };
  const account = (id: string, firm: string, person: string, email: string) => `('${id}', '${firm}', '${person}', '${email}', 'ACTIVE')`;
  const seat = (id: string, firm: string, acc: string, co: string, k: string, kind: string, status: string, scope: string) => `('${id}', '${firm}', '${acc}', '${co}', '${k}', '${kind}', '${status}', '${scope}', 'seed:cp93')`;
  const roster = (firm: string, co: string, name: string) => `('${randomUUID()}', '${firm}', '${co}', '${cases[name].id}', 'seed:cp93')`;
  const seeds = [caseOf("FA1", FA, "sample-firm", "COMPANY", CO), caseOf("FA2", FA, "sample-firm", "COMPANY", CO), caseOf("FA3", FA, "sample-firm", "COMPANY", CO),
    caseOf("FX", FA, "sample-firm", "COMPANY", C2), caseOf("WK", FA, "sample-firm", "PERSON", PW), caseOf("HC", FA, "sample-firm", "PERSON", PH), caseOf("FB1", FB, "sample-solo", "COMPANY", CB)].join("\n");
  sql(`set session_replication_role = replica;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ${people.map(([id, f, nm, e]) => `('${id}', '${f}', 'Contact', '${nm}', '${e}', 'seed:cp93', now())`).join(", ")};
    insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${CO}', '${FA}', 'Sample Employer CO', 'sample employer co', 'seed:cp93', now()),
      ('${C2}', '${FA}', 'Sample Employer C2', 'sample employer c2', 'seed:cp93', now()), ('${CB}', '${FB}', 'Sample Employer B', 'sample employer b', 'seed:cp93', now());
    insert into fo_company_contact (id, firm_id, company_id, person_id, role, created_by) values ('${KP}', '${FA}', '${CO}', '${PP}', 'PRIMARY', 'seed:cp93'), ('${KS}', '${FA}', '${CO}', '${PS}', 'HR', 'seed:cp93'),
      ('${KU}', '${FA}', '${CO}', '${PU}', 'OTHER', 'seed:cp93'), ('${KE}', '${FA}', '${CO}', '${PE}', 'OTHER', 'seed:cp93'), ('${KB}', '${FB}', '${CB}', '${PB}', 'PRIMARY', 'seed:cp93'), ('${KH}', '${FA}', '${CO}', '${PH}', 'HR', 'seed:cp93'),
      ('${KM1}', '${FA}', '${CO}', '${PM}', 'OTHER', 'seed:cp93'), ('${KM2}', '${FA}', '${C2}', '${PM}', 'OTHER', 'seed:cp93'),
      ('${KN1}', '${FA}', '${CO}', '${PN}', 'OTHER', 'seed:cp93'), ('${KN2}', '${FA}', '${C2}', '${PN}', 'OTHER', 'seed:cp93');
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'cp93', 'Sample LMIA', '[]', 'seed:cp93');
    ${seeds}
    ${jobOf("FA1", 4)} ${jobOf("FA2", 2)} ${jobOf("FA3", 1)} ${jobOf("FX", 1)} ${jobOf("FB1", 3)}
    insert into platform_client_account (id, firm_id, person_id, email, status) values ${[account(AP, FA, PP, "primary.co@example.test"), account(AS, FA, PS, "scoped.co@example.test"),
      account(AU, FA, PU, "paused.co@example.test"), account(AE, FA, PE, "ended.co@example.test"), account(AW, FA, PW, "worker@example.test"), account(AB, FB, PB, "primary.b@example.test"), account(AH, FA, PH, "hr.co@example.test"), account(AM, FA, PM, "multi@example.test"), account(AN, FA, PN, "both@example.test")].join(", ")};
    insert into platform_client_seat (id, firm_id, account_id, fo_company_id, fo_company_contact_id, kind, status, scope, created_by) values ${[seat(SP, FA, AP, CO, KP, "PRIMARY", "ACTIVE", "ALL_ROSTER"),
      seat(SS, FA, AS, CO, KS, "ADDITIONAL", "ACTIVE", "LISTED"), seat(SU, FA, AU, CO, KU, "ADDITIONAL", "SUSPENDED", "ALL_ROSTER"), seat(SE, FA, AE, CO, KE, "ADDITIONAL", "REVOKED", "ALL_ROSTER"),
      seat(SB, FB, AB, CB, KB, "PRIMARY", "ACTIVE", "ALL_ROSTER"), seat(SH, FA, AH, CO, KH, "ADDITIONAL", "REVOKED", "ALL_ROSTER"),
      seat(SM1, FA, AM, CO, KM1, "ADDITIONAL", "ACTIVE", "LISTED"), seat(SM2, FA, AM, C2, KM2, "ADDITIONAL", "ACTIVE", "ALL_ROSTER"),
      seat(SN1, FA, AN, CO, KN1, "ADDITIONAL", "ACTIVE", "ALL_ROSTER"), seat(SN2, FA, AN, C2, KN2, "ADDITIONAL", "ACTIVE", "ALL_ROSTER")].join(", ")};
    insert into platform_client_roster_file (id, firm_id, fo_company_id, case_id, created_by) values ${[roster(FA, CO, "FA1"), roster(FA, CO, "FA2"), roster(FA, C2, "FX"), roster(FB, CB, "FB1"),
      /* review I1: wrong rows a writer might make: CO's roster naming the worker's case and C2's file */ roster(FA, CO, "WK"), roster(FA, CO, "FX"),
      /* break M1: CO's file FA1 also on C2's roster */ roster(FA, C2, "FA1")].join(", ")};
    insert into platform_client_seat_file (id, firm_id, seat_id, roster_file_id, created_by) select gen_random_uuid(), '${FA}', '${SS}', r.id, 'seed:cp93' from platform_client_roster_file r where r.case_id = '${cases.FA2.id}';
    set session_replication_role = origin;`);
  // FA1's four positions, the first with the worker's own permit case (WK): the canary (BR-3) that must never reach an employer answer.
  sql(`set session_replication_role = replica; insert into corp_position (firm_id, case_id, sequence, status, linked_case_id) select '${FA}', '${cases.FA1.id}', g, 'REQUESTED', case when g = 1 then '${cases.WK.id}'::uuid end from generate_series(1, 4) g; set session_replication_role = origin;`);
  const credential = new LocalClientCredential({ N: 2 ** 10, r: 8, p: 1, keyLen: 64, saltLen: 16 });   // small settings: a test only (credential.ts)
  const clientLocal = new ClientLocalIdentity(SIGNING, () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: CLIENT_IDENTITY_PORT, useValue: clientLocal }, ClientIdentity, EmployerRoster,
    { provide: CLIENT_CREDENTIAL_PORT, useValue: credential }, ClientPasswordSignIn,
    ClientGuard, { provide: APP_GUARD, useExisting: ClientGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }];
  @Module({ controllers: [PortalController, PortalEmployerController, PortalSignInController] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false }); apps.push(app);
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const signIn = async (email: string, firmKey = "sample-firm") => (await call(base, "POST", "/api/portal/session/local", { body: { firmKey, email } })).body?.token as string;
  const [tP, tS, tU, tE, tW, tB] = [await signIn("primary.co@example.test"), await signIn("scoped.co@example.test"), await signIn("paused.co@example.test"), await signIn("ended.co@example.test"),
    await signIn("worker@example.test"), await signIn("primary.b@example.test", "sample-solo")];
  const tM = await signIn("multi@example.test");
  // Review r2 I4: the C2 seat newer than the CO seat (the seats query lists newest first).
  sql(`set session_replication_role = replica; update platform_client_seat set created_at = now() + interval '1 hour' where id = '${SN2}'; set session_replication_role = origin;`);
  const tN = await signIn("both@example.test");
  ok("CP9-3 set-up: every seeded account signs in on the portal plane", [tP, tS, tU, tE, tW, tB].every((t) => typeof t === "string" && t.length > 20));
  const files = (t: string) => call(base, "GET", "/api/portal/employer/files", { token: t });
  const file = (t: string, id: string) => call(base, "GET", `/api/portal/employer/files/${id}`, { token: t });
  const ids = (r: Res) => Array.isArray(r.body) ? (r.body as { caseId: string }[]).map((f) => f.caseId).sort() : r.body;
  const answers: Res[] = [];
  const keep = (r: Res) => { answers.push(r); return r; };

  ok("CP9-3 wiring: the client-identity feature mounts the employer controller and its service", feature.controllers.includes(PortalEmployerController) && feature.providers.includes(EmployerRoster));

  // R1: roster only
  const roster1 = keep(await files(tP));
  ok("CP9-3 R1 pass: a seat sees its company's 2 roster files", roster1.status === 200 && JSON.stringify(ids(roster1)) === JSON.stringify([cases.FA1.id, cases.FA2.id].sort()), roster1.body);
  ok("CP9-3 R1 fail: the company's third file (not on the roster) is not listed, and opening it → 404", !(ids(roster1) as string[]).includes(cases.FA3.id) && (await file(tP, cases.FA3.id)).status === 404);
  ok("CP9-3 R1 fail: another company's roster file (no seat there) → not listed, 404", !(ids(roster1) as string[]).includes(cases.FX.id) && (await file(tP, cases.FX.id)).status === 404);
  ok("CP9-3 R1 fail (review I1): a roster row naming the worker's case or another company's file is never shown as the seat's company's file (not listed, 404)",
    !(ids(roster1) as string[]).includes(cases.WK.id) && !(ids(roster1) as string[]).includes(cases.FX.id) && (await file(tP, cases.WK.id)).status === 404 && (await file(tP, cases.FX.id)).status === 404, roster1.body);
  const one = keep(await file(tP, cases.FA1.id));
  ok("CP9-3 R1 pass: one roster file reads with its number, company, location and step label", one.status === 200 && one.body.caseId === cases.FA1.id && one.body.company.id === CO
    && one.body.company.name === "Sample Employer CO" && one.body.location === "Sample site FA1" && one.body.step === STEP_LABEL.SUBMITTED && one.body.step === "Submitted" && one.body.status === "OPEN", one.body);

  // R2: counts after the decision only, from the decision as recorded
  ok("CP9-3 R2 fail: before the decision no counts (list and file)", one.body.counts === null && (roster1.body as { caseId: string; counts: unknown }[]).every((f) => f.counts === null), roster1.body);
  sql(`update corp_job set positions_approved = 3, current_step = 'DECISION' where case_id = '${cases.FA1.id}'`);
  const decided = keep(await file(tP, cases.FA1.id)), decidedList = keep(await files(tP));
  const listed = (decidedList.body as { caseId: string; counts: unknown; status: string }[]).find((f) => f.caseId === cases.FA1.id);
  ok("CP9-3 R2 pass: after 3 of 4 approved → requested 4, approved 3, not approved 1 (file and list), status DECIDED",
    JSON.stringify(decided.body.counts) === JSON.stringify({ requested: 4, approved: 3, notApproved: 1 }) && JSON.stringify(listed?.counts) === JSON.stringify(decided.body.counts) && decided.body.status === "DECIDED" && decided.body.step === "Decision", decided.body);
  sql(`update corp_position set status = 'WORKER_ASSIGNED' where case_id = '${cases.FA1.id}' and sequence <= 2`);
  ok("CP9-3 R2 pass: a position's later status never moves the counts (BR-6: the decision as recorded)", JSON.stringify((await file(tP, cases.FA1.id)).body.counts) === JSON.stringify({ requested: 4, approved: 3, notApproved: 1 }));
  ok("CP9-3 R2 fail: the undecided file still has no counts", (await file(tP, cases.FA2.id)).body.counts === null);

  sql(`update runtime_case set status = 'CLOSED', closed_at = now(), closed_reason = 'Sample', close_outcome = 'WITHDRAWN', withdrawn_at = now(), withdraw_reason = 'Sample' where id = '${cases.FA2.id}'`);
  const withdrawn = keep(await file(tP, cases.FA2.id)), afterW = keep(await files(tP));
  ok("CP9-3 R2 pass (break m3): a withdrawn file reads WITHDRAWN with its closed day and no counts, listed after the open file", withdrawn.body.status === "WITHDRAWN" && typeof withdrawn.body.closedOn === "string"
    && withdrawn.body.counts === null && JSON.stringify(ids(afterW)) !== "[]" && (afterW.body as { caseId: string }[])[1]?.caseId === cases.FA2.id, [withdrawn.body, afterW.body]);
  ok("CP9-3 R2 fail (break m3): a file closed otherwise reads CLOSED, not WITHDRAWN", (sql(`update runtime_case set close_outcome = 'CLOSED_BY_STAFF', withdrawn_at = null, withdraw_reason = null where id = '${cases.FA2.id}'`), (await file(tP, cases.FA2.id)).body.status === "CLOSED"));
  sql(`update runtime_case set status = 'OPEN', closed_at = null, closed_reason = null, close_outcome = null, withdrawn_at = null, withdraw_reason = null where id = '${cases.FA2.id}'`);

  // R2 day (utc-day-check, Lead 1 on #6779): openedOn is the firm's own day in its zone (Sample default America/Toronto),
  // never the UTC date: a file opened at 03:30 UTC on 2 June (23:30 on 1 June in Toronto) reads 1 June, the firm's day.
  const openedAt = sql(`select created_at from runtime_case where id = '${cases.FA1.id}'`);
  sql(`update runtime_case set created_at = '2026-06-02T03:30:00Z' where id = '${cases.FA1.id}'`);
  const early = await file(tP, cases.FA1.id);
  ok("CP9-3 R2 pass (firm day): a file opened at 03:30 UTC on 2 June reads openedOn 2026-06-01 in the firm's zone", early.body?.openedOn === "2026-06-01", early.body);
  ok("CP9-3 R2 fail (firm day): it never reads the UTC date 2026-06-02", early.body?.openedOn !== "2026-06-02", early.body);
  sql(`update runtime_case set created_at = '${openedAt}' where id = '${cases.FA1.id}'`);

  // R4: a scoped seat
  const scoped = keep(await files(tS));
  ok("CP9-3 R4 pass: a scoped seat sees only its listed file", scoped.status === 200 && JSON.stringify(ids(scoped)) === JSON.stringify([cases.FA2.id]) && keep(await file(tS, cases.FA2.id)).status === 200, scoped.body);
  ok("CP9-3 R4 fail: the scoped seat opening a roster file outside its list → 404", (await file(tS, cases.FA1.id)).status === 404);
  sql(`select set_config('app.firm_id', '${FA}', false); delete from platform_client_roster_file where case_id = '${cases.FA2.id}' and fo_company_id = '${CO}'`);
  const emptied = await files(tS);
  ok("CP9-3 R4 fail: its last listed file leaves the roster → an empty roster, never the other files (BR-12)", emptied.status === 200 && JSON.stringify(emptied.body) === "[]"
    && sql(`select count(*) from platform_client_seat_file where seat_id = '${SS}'`) === "0", emptied.body);

  const multi = keep(await files(tM));
  ok("CP9-3 R4 pass (break M1): seats at two companies (CO scoped with nothing listed, C2 all files) list only C2's own file", multi.status === 200 && JSON.stringify(ids(multi)) === JSON.stringify([cases.FX.id])
    && keep(await file(tM, cases.FX.id)).status === 200, multi.body);
  ok("CP9-3 R4 fail (break M1): CO's file on C2's roster too is neither listed nor opened for that account (list and file agree)", !(ids(multi) as string[]).includes(cases.FA1.id) && (await file(tM, cases.FA1.id)).status === 404);
  ok("CP9-3 R1 pass (break M1): the CO seat still reads FA1 once, under its own company", (ids(await files(tP)) as string[]).filter((x) => x === cases.FA1.id).length === 1 && (await file(tP, cases.FA1.id)).body.company.id === CO);

  const both = keep(await files(tN));
  ok("CP9-3 R1 pass (review r2 I4): all-roster seats at CO and C2 (C2's newer), CO's file FA1 also on C2's roster: listed once, under CO, and opens",
    both.status === 200 && (both.body as { caseId: string; company: { id: string } }[]).filter((f) => f.caseId === cases.FA1.id).map((f) => f.company.id).join() === CO
      && (await file(tN, cases.FA1.id)).status === 200, both.body);
  ok("CP9-3 R1 fail (review r2 I4): that account's list holds exactly CO's roster file and C2's own (FA1, FX; FA2 left the roster in R4), never a not-own row",
    JSON.stringify(ids(both)) === JSON.stringify([cases.FA1.id, cases.FX.id].sort()), both.body);

  // R5: a worker and the employer never cross
  const wk = keep(await files(tW));
  ok("CP9-3 R5 pass: a worker's account (no seat) reads the roster as [] (BR-8)", wk.status === 200 && JSON.stringify(wk.body) === "[]", wk.body);
  ok("CP9-3 R5 fail: a worker's account opening the employer's file → 404", (await file(tW, cases.FA1.id)).status === 404);
  ok("CP9-3 R5 pass: the worker still reads their own case on the portal", (await call(base, "GET", `/api/portal/cases/${cases.WK.id}`, { token: tW })).status === 200);
  ok("CP9-3 R5 fail: the employer's roster never lists the worker's case, and opening it → 404 (employer and portal case routes)",
    !(ids(decidedList) as string[]).includes(cases.WK.id) && (await file(tP, cases.WK.id)).status === 404 && (await call(base, "GET", `/api/portal/cases/${cases.WK.id}`, { token: tP })).status === 404);

  // R6: seat states, other firm, malformed ids
  const paused = await files(tU), pausedOne = await file(tU, cases.FA1.id);
  ok("CP9-3 R6 fail: a paused seat → 403 SEAT_SUSPENDED (list and file)", paused.status === 403 && paused.body.code === "SEAT_SUSPENDED" && pausedOne.status === 403 && pausedOne.body.code === "SEAT_SUSPENDED", [paused.body, pausedOne.body]);
  ok("CP9-3 R6 fail (break m1): a paused seat asking for a file not on its roster gets the one 404, not its seat state", (await file(tU, cases.FA3.id)).status === 404 && (await file(tU, cases.WK.id)).status === 404);
  const ended = await files(tE), endedOne = await file(tE, cases.FA1.id);
  ok("CP9-3 R6 fail: an ended seat → 403 SEAT_REVOKED (list and file), the company named", ended.status === 403 && ended.body.code === "SEAT_REVOKED" && /Sample Employer CO/.test(ended.body.detail) && endedOne.status === 403 && endedOne.body.code === "SEAT_REVOKED", [ended.body, endedOne.body]);
  const fb = keep(await files(tB));
  ok("CP9-3 R6 pass: firm B's seat sees firm B's roster file only", fb.status === 200 && JSON.stringify(ids(fb)) === JSON.stringify([cases.FB1.id]), fb.body);
  ok("CP9-3 R6 fail: another firm's roster file → 404, either way", (await file(tP, cases.FB1.id)).status === 404 && (await file(tB, cases.FA1.id)).status === 404);
  const bad = await Promise.all(["abc", "1", `${cases.FA1.id}x`, "00000000-0000-0000-0000-000000000000"].map((x) => file(tP, encodeURIComponent(x))));
  ok("CP9-3 R6 fail: a malformed or unknown id → the one 404, built from no part of the address", bad.every((r) => r.status === 404 && !/abc|00000000/.test(r.text)), bad.map((r) => [r.status, r.text]));
  ok("CP9-3 R6 fail: no session → 401", (await call(base, "GET", "/api/portal/employer/files")).status === 401);
  ok("CP9-3 read-only: the employer routes take no write (POST → 404)", (await call(base, "POST", "/api/portal/employer/files", { token: tP, body: {} })).status === 404);

  // R8: the password door after every seat ended (BR-7)
  const db8 = new Db();
  for (const [acc, pw] of [[AE, "ended-pass-0001"], [AU, "paused-pass-0001"], [AH, "hr-pass-000001"], [AP, "primary-pass-01"]] as const)
    await withFirm(FA, () => db8.$transaction((tx) => credential.setPassword(tx as never, { firmId: FA, accountId: acc }, pw)));
  const door = (email: string, password: string) => call(base, "POST", "/api/portal/session/sign-in", { body: { firmKey: "sample-firm", email, password } });
  const endedIn = await door("ended.co@example.test", "ended-pass-0001");
  ok("CP9-3 R8 fail: a seat-only account whose seat ended, right password → 403 SEAT_REVOKED in seatAccess's words, no session, one refusal line",
    endedIn.status === 403 && endedIn.body.code === "SEAT_REVOKED" && endedIn.body.detail === "Your access to Sample Employer CO's files has ended." && !endedIn.body.token
      && sql(`select count(*) from audit_event where action = 'platform.client.sign_in_refused' and entity_key = '${AE}' and detail->>'status' = 'SEAT_REVOKED'`) === "1", endedIn.body);
  const endedWrong = await door("ended.co@example.test", "wrong-pass-0001");
  ok("CP9-3 R8 fail: the same account with a wrong password → the one 401 SIGN_IN_REFUSED (the seat is said only after the password matches)", endedWrong.status === 401 && endedWrong.body.code === "SIGN_IN_REFUSED", endedWrong.body);
  const pausedIn = await door("paused.co@example.test", "paused-pass-0001");
  ok("CP9-3 R8 pass: a paused seat still signs in (its reads say SEAT_SUSPENDED)", pausedIn.status === 200 && typeof pausedIn.body.token === "string"
    && (await files(pausedIn.body.token)).body.code === "SEAT_SUSPENDED", pausedIn.body);
  const hrIn = await door("hr.co@example.test", "hr-pass-000001");
  const hrFiles = hrIn.status === 200 ? await files(hrIn.body.token) : null, hrCase = hrIn.status === 200 ? await call(base, "GET", `/api/portal/cases/${cases.HC.id}`, { token: hrIn.body.token }) : null;
  ok("CP9-3 R8 pass: a person with an ended seat and their own case signs in; employer reads → 403 SEAT_REVOKED, their own case 200 (Q2)",
    hrIn.status === 200 && hrFiles?.status === 403 && hrFiles.body.code === "SEAT_REVOKED" && hrCase?.status === 200, [hrIn.body, hrFiles?.body, hrCase?.status]);
  const primIn = await door("primary.co@example.test", "primary-pass-01");
  ok("CP9-3 R8 pass: an active seat signs in at the password door and reads its roster", primIn.status === 200 && (await files(primIn.body.token)).status === 200, primIn.body);
  await db8.$disconnect?.();

  // R3: the contract, strict; and no worker's name anywhere
  const parsed = answers.filter((r) => r.status === 200).map((r) => (Array.isArray(r.body) ? Roster : FileDetail).safeParse(r.body));
  ok(`CP9-3 R3 pass: every employer answer (${parsed.length}) parses with §6's strict schema: no worker name, candidate, position or change request field`, parsed.length >= 8 && parsed.every((p) => p.success),
    parsed.filter((p) => !p.success).map((p) => p.error?.issues[0]));
  ok("CP9-3 R3 fail: the strict schema refuses an answer with a worker field added (the check bites)", !FileView.safeParse({ ...one.body, workers: [WORKER] }).success && !FileView.safeParse({ ...one.body, changeRequests: [] }).success);
  ok("CP9-3 R3 pass: the worker's name (a canary) is in no employer answer", answers.every((r) => !r.text.includes(WORKER)) && sql(`select count(*) from fo_person where family_name = '${WORKER}'`) === "1");

  // R7: the new table's rule
  const db = new Db();
  const listOther = (() => { try { sql(`select set_config('app.firm_id', '${FA}', false); insert into platform_client_seat_file (id, firm_id, seat_id, roster_file_id, created_by)
    select gen_random_uuid(), '${FA}', '${SP}', id, 'test:cp93' from platform_client_roster_file where case_id = '${cases.FX.id}' and fo_company_id = '${C2}'`); return "written"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } })();
  ok("CP9-3 R7 fail: listing another company's roster file on a seat is refused by the database", /platform_client_seat_file_roster_fkey/.test(listOther), listOther);
  const listOwn = await withFirm(FA, async () => { try { await db.platClientSeatFile.create({ data: { firmId: FA, seatId: SP, rosterFileId: sql(`select id from platform_client_roster_file where case_id = '${cases.FA1.id}' and fo_company_id = '${CO}'`), createdBy: "test:cp93" } }); return "written"; } catch (e) { return String(e); } });
  ok("CP9-3 R7 pass: listing the seat's own company's roster file is written (as the firm, under PF-12's wall)", listOwn === "written", listOwn);
  const crossFirm = await withFirm(FB, async () => db.platClientSeatFile.count());
  ok("CP9-3 R7 fail: firm B reads none of firm A's listings (PF-12's policy)", crossFirm === 0, crossFirm);
  await db.$disconnect?.();

  // R9 (P-601): the migration's rollback runs in one transaction on this scratch database, then the migration applies again.
  const OWN = readdirSync(MIG).find((x) => /^\d{14}_platform-client-identity__cp93_seat_files$/.test(x)) ?? "";
  const psqlFile = (f: string) => { try { execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] }); return true; } catch { return false; } };
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${OWN}')`);
  const rolled = !!OWN && readFileSync(join(MIG, OWN, "rollback.sql"), "utf8").includes(`'${OWN}'`) && psqlFile(join(MIG, OWN, "rollback.sql"));
  ok("CP9-3 R9 pass (P-601): the rollback names its own folder, drops the table and its function, clears its row; CP9-1's tables stay",
    rolled && sql(`select count(*) from pg_tables where tablename = 'platform_client_seat_file'`) === "0" && sql(`select count(*) from pg_proc where proname = 'cp93_client_seat_file_ok'`) === "0"
      && sql(`select count(*) from "_prisma_migrations" where migration_name = '${OWN}'`) === "0" && sql(`select count(*) from pg_tables where tablename in ('platform_client_seat', 'platform_client_roster_file')`) === "2", OWN);
  ok("CP9-3 R9 fail (P-601): after the rollback the migration applies again (nothing left blocks it)", psqlFile(join(MIG, OWN, "migration.sql")) && sql(`select count(*) from pg_tables where tablename = 'platform_client_seat_file'`) === "1");
} catch (e) {
  fail++; console.log(`FAIL  CP9-3 run — ${String((e as Error).stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for inspection */ }
}
console.log(`\nCP9-3 employer roster: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
