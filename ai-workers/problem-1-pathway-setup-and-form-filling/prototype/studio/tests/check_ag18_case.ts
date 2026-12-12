// AG18-CASE (R1.35; AG-18-23, AG-18-24, AG-18-95, AG-18-102; Lead 14's answers): a firm's open cases import from a
// spreadsheet as real cases, on the one engine, through AG7-IMPORTCASE's opening. On a fixed clock (17 Nov 2026), each
// "Done when" line with a pass and a fail:
//   DW1 Client B's row (found by email: Lead 14 (1) moves the old client number match to AG18-PEOPLE; old case OF-2219,
//       "PR" mapped, submission date 12 Oct 2026) → one case for that client, imported, Not started, at Submitted, findable
//       by "OF-2219" (OF-9999 finds nothing), Old system number kept and the case number its own; the trial run says
//       "Starts at: Submitted";
//   DW2 a row with no dates → the first delivery stage ("Starts at: First delivery stage"), never Submitted;
//   DW3 a row "Approved" with no decision date → the stage its dates support, and a warning (a dated "Submitted" row: none);
//   DW4 an unknown client → a row error and no case (a case batch never makes a client);
//   DW5 an unmapped program → "No program or service: not imported as a case", no case, the client unchanged;
//   DW6 the same batch resumed after a crash → no second case (the case committed, the engine's row not: the job run again
//       finds the case by the batch and row key; a job run a third time writes nothing);
//   DW7 a row with a deactivated owner → unassigned (no current case officer); an active owner → that officer;
//   DW8 another firm's client email → a row error, no case;
//   DW9 (rule 4, BR-4; AG-18 scene 4) another country → a row error (the firm's own, by code: imported); a date written
//       03/04/2026 → a row error naming the field (day and month cannot be told apart).
// The engine (ImportService) runs in process with fake files, jobs and notifications, the real case target and the copy's
// own Runtime (as tests/check_ag7_importcase.ts); the programs offered are the configured checkpoint's "vv.single" (Sample).
// `tests/check_pf10*` pass unchanged (run on their own). US$0, no network, no browser.
//   zsh studio/tools/isolated.sh ag18_case 4741 start && tsx studio/tests/check_ag18_case.ts 4741 xr_studio_ag18_case
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4741), DBN = process.argv[3] ?? "xr_studio_ag18_case";
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${DBN}`;
const { call, sql } = client(PORT, DBN);
const { ok, summary } = recorder();

const comboKey = "vv.single";
const comboId = () => sql(`select c.id from combination c where c.combination_key='${comboKey}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId()) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const VV = comboId()!;

const { Db, Workspace, Audit, actorOf } = await import("../api/src/core.ts");
const { Programs } = await import("../api/src/programs.ts");
const { Runtime } = await import("../api/src/runtime.ts");
const { FO_PERSON_PORT } = await import("../ports/fo-person.ts");
const { foPersonPort } = await import("../api/src/front-office/people/fo-person-port.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { fakeEntitlements } = await import("../ports/entitlement.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { ImportService, NO_PROGRAM_LINE, reasonWords } = await import("../api/src/platform/import/engine.ts");
const { ImportTargets } = await import("../ports/import-target.ts");
const { fakeFiles } = await import("../ports/files.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { FakeClock } = await import("../ports/clock.ts");
const { fakeNotifications } = await import("../ports/notifications.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { CaseImportTarget, readDate } = await import("../api/src/case-import-target.ts");
const { ImportRowRefused } = await import("../ports/import-target.ts");
const { findQueryOf } = await import("../ports/find.ts");
const { localDate, readFirmCalendar } = await import("../api/src/platform/calendar/working-days.ts");
const { HttpException } = await import("@nestjs/common");
const { CasePartySearch } = await import("../api/src/search/party-search.ts");
const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");

@Module({ providers: [Db, Workspace, Audit, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }] }) class ImportApp {}
const app = await NestFactory.createApplicationContext(ImportApp, { logger: false, abortOnError: false });
const runtime = app.get(Runtime), db = app.get(Db);
runtime.useEntitlements(fakeEntitlements());

const NOW = new Date("2026-11-17T14:00:00Z");   // the fixed clock: Tue 17 Nov 2026 (AG-18 scene 4)
const target = new CaseImportTarget(runtime, () => NOW);
const targets = new ImportTargets<unknown>();
targets.register(target as never);
// The programs the map may name (AG18-CLOSEDa's port): the configured checkpoint's one program (Sample), always offered.
const programs = { listFor: async () => ({ programs: [{ key: comboKey, label: "Visitor visa (Sample)", version: 1 }], services: [] }), offeredCheck: async () => async () => true };
const files = fakeFiles();   // one store: the services of the breaker r1 tests read the same batch files
const svc = new ImportService({ db: db as never, audit: auditEvent, files, targets: targets as never, jobs: fakeJobs(new FakeClock()), notifications: fakeNotifications(), now: () => NOW, programs });

try {
  await seedSampleFirms(db);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`)!, FB = sql(`select id from platform_firm where key = 'sample-solo'`)!;
  const inA = <T,>(fn: () => Promise<T>) => withFirm(FA, fn);
  const tag = Date.now().toString(36);
  // The importer: the Sample firm's Owner (the import's three keys and the case keys), as the guard would give them.
  const ownerId = sql(`select s.id from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${FA}' and g.role = 'OWNER' and s.status = 'ACTIVE' order by s.created_at limit 1`);
  const ctxOf = (staffId: string, firmId: string, firmKey: string) => {
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${staffId}' and ended_at is null`).split(",").filter(Boolean);
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text in (${roles.map((r) => `'${r}'`).join(",") || "''"})`).split(",").filter((k) => k.startsWith("agent/"));
    return { staffId, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: Math.floor(NOW.getTime() / 1000), via: "local" as const };
  };
  const S = ctxOf(ownerId, FA, "sample-firm");
  ok("setup: the configured checkpoint, both Sample firms, the firm's Owner with the import and case keys", !!VV && !!FA && !!FB && !!ownerId && S.keys.includes("agent/import:run") && S.duties.includes("case"), { VV, FA, FB, ownerId, keys: S.keys.length });

  // Client B: a person client of the Sample firm, its front-office person carrying the email the file names (Sample).
  const officer = actorOf("user-O");
  const probe = await inA(() => runtime.createCase(officer, { combinationId: VV, clientActor: "user-P", principal: { displayName: `Sample Client B ${tag}` } }));
  const clientB = sql(`select client_id from runtime_case where id = '${probe.id}'`);
  const emailB = `client-b-${tag}@sample.invalid`;
  sql(`update fo_person set email = '${emailB}' where id = (select fo_person_id from case_client where id = '${clientB}')`);
  // Another firm's client with its own email (only there).
  const solo = actorOf("user-S");
  const probeB = await withFirm(FB, () => runtime.createCase(solo, { combinationId: VV, clientActor: "user-P", principal: { displayName: `Sample Solo Client ${tag}` } }));
  const emailOther = `solo-${tag}@sample.invalid`;
  sql(`update fo_person set email = '${emailOther}' where id = (select fo_person_id from case_client where id = (select client_id from runtime_case where id = '${probeB.id}'))`);
  // Owners: user-O's staff row (active, works on cases) and a deactivated colleague (Sample).
  const officerEmail = sql(`select email from platform_staff where firm_id = '${FA}' and actor_id = 'user-O'`);
  const goneEmail = `gone-${tag}@sample.invalid`;
  const gone = await inA(() => db.platformStaff.create({ data: { firmId: FA, email: goneEmail, displayName: "Sample Former Officer" } }));
  sql(`update platform_staff set status = 'DEACTIVATED' where id = '${gone.id}'`);
  const clientBefore = sql(`select row_to_json(c)::text from (select id, display_name, fo_person_id, client_number from case_client where id = '${clientB}') c`);
  ok("setup: Client B (email on its person), a client only in the other firm, an active and a deactivated owner",
    !!clientB && !!officerEmail && sql(`select count(*) from case_client where firm_id = '${FA}' and fo_person_id in (select id from fo_person where lower(email) = '${emailB}')`) === "1", { clientB, officerEmail });

  // Owner's attestation for personal data (AG-18-49), once.
  await inA(() => svc.attest(S as never, { version: "2026-11-25.1", confirm: true }));
  const MAP = { groups: [{ names: ["PR"], to: { kind: "PROGRAM" as const, key: comboKey }, confirmed: true }, { names: ["Citizenship"], to: null, confirmed: true }] };
  const COLS = { "Client email": "clientEmail", "Case no.": "oldSystemNumber", Program: "program", "Submitted on": "submissionDate", Status: "status", Owner: "owner", Country: "country" };
  const csvOf = (rows: string[][]) => new TextEncoder().encode([Object.keys(COLS).join(","), ...rows.map((r) => r.join(","))].join("\n") + "\n");
  const OF = (n: number) => `OF-${tag.toUpperCase()}-${n}`;
  const rows = [
    /* 1 */ [emailB, "OF-2219-" + tag, "PR", "2026-10-12", "Submitted", officerEmail, "CA"],
    /* 2 */ [emailB, OF(2), "PR", "", "", "", ""],
    /* 3 */ [emailB, OF(3), "PR", "", "Approved", officerEmail, ""],
    /* 4 */ [`nobody-${tag}@sample.invalid`, OF(4), "PR", "2026-10-12", "", officerEmail, ""],
    /* 5 */ [emailB, OF(5), "Citizenship", "", "", officerEmail, ""],
    /* 6 */ [emailB, OF(6), "PR", "", "", goneEmail, ""],
    /* 7 */ [emailOther, OF(7), "PR", "", "", officerEmail, ""],
    /* 8 */ [emailB, OF(8), "PR", "", "", officerEmail, "United States"],
    /* 9 */ [emailB, OF(9), "PR", "03/04/2026", "", officerEmail, ""],
  ];
  const batch = async (r: string[][], source: string) => {
    const up = await inA(() => svc.upload(S as never, { target: "case", source, name: undefined } as never, csvOf(r)));
    const dry = await inA(() => svc.dryRun(S as never, up.id, { columns: COLS, programs: MAP }));
    const prev = await inA(() => svc.rows(S as never, up.id, {}));
    return { id: up.id as string, dry, prev: prev.rows as { row: number; outcome: string; reasons: { field: string; rule: string; words: string }[] }[] };
  };
  const b1 = await batch(rows, `maple-cases-${tag}.csv`);
  const pv = (n: number) => b1.prev.find((x) => x.row === n)!;
  const words = (n: number) => pv(n).reasons.map((x) => x.words);
  ok("trial run: every case row shows its starting stage; rows 4, 7, 8 and 9 are errors, row 5 is skipped, nothing is written",
    [1, 2, 3, 6].every((n) => pv(n).outcome === "CREATE" && words(n).some((w) => w.startsWith("Starts at: "))) && [4, 7, 8, 9].every((n) => pv(n).outcome === "ERROR") && pv(5).outcome === "SKIP"
    && sql(`select count(*) from runtime_case where import_batch_id = '${b1.id}'`) === "0", b1.prev);

  await inA(() => svc.run(S as never, b1.id, { dryRunHash: b1.dry.dryRunHash }));
  await inA(() => svc.work(FA, b1.id));
  const done = await inA(() => svc.rows(S as never, b1.id, { phase: "RUN" }));
  const rn = (n: number) => (done.rows as { row: number; outcome: string; recordId: string | null; reasons: { rule: string; words: string }[] }[]).find((x) => x.row === n)!;
  const caseOf = (n: number) => rn(n)?.recordId ? JSON.parse(sql(`select row_to_json(c)::text from (select id, case_number, client_id, origin, import_batch_id, automation_state, start_stage, submitted_on::text, old_system_number from runtime_case where id = '${rn(n).recordId}') c`)) : null;
  const officers = (caseId: string) => sql(`select count(*) from case_team_member where case_id = '${caseId}' and role = 'OFFICER' and ended_at is null`);

  // DW1
  const c1 = caseOf(1);
  const search = new CasePartySearch(db as never);
  const found = await inA(() => search.find({ firmId: FA, staffId: S.staffId, keys: S.keys }, { caseNumber: ("OF-2219-" + tag).toUpperCase() }));
  const none = await inA(() => search.find({ firmId: FA, staffId: S.staffId, keys: S.keys }, { caseNumber: "OF-9999" }));
  ok("AG18-CASE DW1 pass: Client B's row → one case for that client, imported (origin IMPORT, this batch), Not started, at Submitted (12 Oct 2026), Old system number kept, its own case number; the trial run said \"Starts at: Submitted\"",
    rn(1).outcome === "CREATE" && c1?.client_id === clientB && c1.origin === "IMPORT" && c1.import_batch_id === b1.id && c1.automation_state === "NOT_STARTED" && c1.start_stage === "SUBMITTED" && c1.submitted_on === "2026-10-12"
    && c1.old_system_number === "OF-2219-" + tag && /^C-\d{4}-\d{5}$/.test(c1.case_number) && words(1)[0] === "Starts at: Submitted" && sql(`select count(*) from runtime_case where import_batch_id = '${b1.id}' and client_id = '${clientB}' and old_system_number = '${"OF-2219-" + tag}'`) === "1", { c1, w: words(1) });
  ok("AG18-CASE DW1 pass/fail: a search for the old number finds that case (exact); OF-9999 finds nothing",
    found.cases.length === 1 && found.cases[0].caseId === c1?.id && found.cases[0].exact && none.cases.length === 0, { found, none });
  ok("AG18-CASE DW1 fail: a case opened in the app is ACTIVE, with no old number and no starting stage (the import's fields are the import's)",
    sql(`select automation_state || '|' || coalesce(old_system_number, '-') || '|' || coalesce(start_stage, '-') from runtime_case where id = '${probe.id}'`) === "ACTIVE|-|-");
  // DW2
  const c2 = caseOf(2);
  ok("AG18-CASE DW2 pass: a row with no dates → the first delivery stage (\"Starts at: First delivery stage\"), no submission date",
    c2?.start_stage === "FIRST_DELIVERY" && c2.submitted_on === null && words(2)[0] === "Starts at: First delivery stage", { c2, w: words(2) });
  ok("AG18-CASE DW2 fail: the database refuses Submitted without a submission date (and an imported starting stage, or Not started, on a case made in the app)",
    (() => { try { sql(`update runtime_case set start_stage = 'SUBMITTED' where id = '${c2?.id}'`); return false; } catch { /* refused */ } try { sql(`update runtime_case set start_stage = 'FIRST_DELIVERY' where id = '${probe.id}'`); return false; } catch { /* refused */ } try { sql(`update runtime_case set automation_state = 'NOT_STARTED' where id = '${probe.id}'`); return false; } catch { return true; } })());
  // DW3
  const c3 = caseOf(3);
  ok("AG18-CASE DW3 pass: \"Approved\" with no decision date → the stage its dates support (first delivery) and a warning on the row",
    c3?.start_stage === "FIRST_DELIVERY" && words(3).some((w) => w.startsWith("Warning: the status names a later step")) && rn(3).reasons.some((r) => r.rule === "status_not_dated"), { c3, w: words(3) });
  ok("AG18-CASE DW3 fail: a dated \"Submitted\" row carries no warning", !words(1).some((w) => w.startsWith("Warning")), words(1));
  // DW4
  ok("AG18-CASE DW4 pass/fail: an unknown client → a row error naming the field and the rule, no case, no client made; the known client's rows made cases",
    rn(4).outcome === "ERROR" && rn(4).recordId === null && words(4).join() === "Client's email: no client of your firm has this email (a case import never creates a client)"
    && sql(`select count(*) from fo_person where lower(email) = 'nobody-${tag}@sample.invalid'`) === "0" && [1, 2, 3, 6].every((n) => rn(n).outcome === "CREATE"), { r4: rn(4), w: words(4) });
  // DW5
  const clientAfter = sql(`select row_to_json(c)::text from (select id, display_name, fo_person_id, client_number from case_client where id = '${clientB}') c`);
  ok("AG18-CASE DW5 pass: an unmapped program → \"No program or service: not imported as a case\", skipped, no case; the client unchanged",
    rn(5).outcome === "SKIP" && rn(5).recordId === null && rn(5).reasons.some((r) => r.words === NO_PROGRAM_LINE) && clientAfter === clientBefore && b1.dry.noProgram === 1, { r5: rn(5), clientBefore, clientAfter });
  ok("AG18-CASE DW5 fail: a mapped program on the same client imports (row 2), and only the mapped rows have cases (4 in this batch)",
    rn(2).outcome === "CREATE" && sql(`select count(*) from runtime_case where import_batch_id = '${b1.id}'`) === "4");
  // DW7
  const c6 = caseOf(6);
  ok("AG18-CASE DW7 pass: a deactivated owner → an unassigned case (no current case officer) and the row says so; no owner (row 2) → unassigned too",
    c6 && officers(c6.id) === "0" && words(6).includes("The owner is deactivated: the case is unassigned") && officers(c2!.id) === "0" && words(2).includes("No owner: the case is unassigned"), { c6, w: words(6) });
  ok("AG18-CASE DW7 fail: an active owner → that officer on the case (one current case officer, user-O)",
    sql(`select string_agg(user_id, ',') from case_team_member where case_id = '${c1?.id}' and role = 'OFFICER' and ended_at is null`) === "user-O");
  // DW8
  ok("AG18-CASE DW8 pass/fail: another firm's client email → a row error, no case in either firm; the other firm's client keeps its one case",
    rn(7).outcome === "ERROR" && words(7).join().startsWith("Client's email: no client of your firm") && sql(`select count(*) from runtime_case where client_id = (select client_id from runtime_case where id = '${probeB.id}')`) === "1", { r7: rn(7) });
  // DW9
  ok("AG18-CASE DW9 pass/fail: another country → a row error (\"Country: is not your firm's country\"); the firm's own (CA) imports (row 1)",
    rn(8).outcome === "ERROR" && words(8).join() === "Country: is not your firm's country" && rn(1).outcome === "CREATE", { w: words(8) });
  ok("AG18-CASE DW9 pass/fail: 03/04/2026 → a row error naming the field; 2026-10-12, 12 Oct 2026 and October 12, 2026 read as one day; 31 Feb is no date",
    rn(9).outcome === "ERROR" && words(9).join() === "Submission date: is not a date written without doubt (write 2026-10-12 or 12 Oct 2026)"
    && readDate("2026-10-12") === "2026-10-12" && readDate("12 Oct 2026") === "2026-10-12" && readDate("October 12, 2026") === "2026-10-12" && readDate("31 Feb 2026") === null && readDate("03/04/2026") === null, { w: words(9) });
  const resolveOf = (t: InstanceType<typeof CaseImportTarget>, cells: Record<string, string>, q: unknown = db) => inA(async () => { const c = t.check(cells, { program: `PROGRAM:${comboKey}` }); return "reasons" in c ? c : t.resolve(q as never, FA, c.values); });
  const rulesOf = (r: unknown) => ("reasons" in (r as object) ? (r as { reasons: { rule: string }[] }).reasons.map((x) => x.rule) : []);
  ok("AG18-CASE fixed clock: a submission date after 17 Nov 2026 is an error, the day itself is not",
    rulesOf(await resolveOf(target, { clientEmail: emailB, submissionDate: "2026-11-18" })).includes("date_in_future") && !rulesOf(await resolveOf(target, { clientEmail: emailB, submissionDate: "2026-11-17" })).length);
  // Breaker r1 m3: "after today" is the firm's own day. At 03:00 UTC on 18 Nov it is still 17 Nov west of UTC (and 18 Nov east).
  const zoneA = (await inA(() => readFirmCalendar(db as never, FA))).zone, late = new Date("2026-11-18T03:00:00Z"), dayA = localDate(zoneA, late);
  const lateTarget = new CaseImportTarget(runtime, () => late);
  ok("AG18-CASE breaker r1 m3: \"after today\" is the firm's day (its zone), not the UTC day: the firm's today passes, its tomorrow is an error",
    !rulesOf(await resolveOf(lateTarget, { clientEmail: emailB, submissionDate: dayA })).length && rulesOf(await resolveOf(lateTarget, { clientEmail: emailB, submissionDate: dayA === "2026-11-17" ? "2026-11-18" : "2026-11-19" })).includes("date_in_future"), { zoneA, dayA });
  ok("AG18-CASE breaker r1 m2: a month's name must be a month (\"12 Octopus 2026\", \"Junk 12 2026\", \"Mayday 1 2026\" are no date); \"12 Sept 2026\" and \"1 March 2026\" are",
    readDate("12 Octopus 2026") === null && readDate("1 Marchxyz 2026") === null && readDate("Junk 12 2026") === null && readDate("Mayday 1 2026") === null && readDate("12 Sept 2026") === "2026-09-12" && readDate("1 March 2026") === "2026-03-01");
  ok("AG18-CASE: the batch ends PARTIAL (4 created, 1 skipped, 4 errors), one audit line per case opened, each with its starting stage",
    sql(`select state || '|' || created_count || '|' || skipped_count || '|' || error_count from plat_import_batch where id = '${b1.id}'`) === "PARTIAL|4|1|4"
    && sql(`select count(*) from audit_event where action = 'imported' and entity = 'case' and summary like '%case created by import%' and detail->>'batchId' = '${b1.id}'`) === "4", sql(`select state, created_count, skipped_count, error_count from plat_import_batch where id = '${b1.id}'`));

  // DW6: a crash between the case's own commit and the engine's row: the job run again opens nothing new.
  const b2 = await batch([[emailB, OF(21), "PR", "2026-10-12", "", officerEmail, ""], [emailB, OF(22), "PR", "", "", officerEmail, ""]], `maple-resume-${tag}.csv`);
  await inA(() => svc.run(S as never, b2.id, { dryRunHash: b2.dry.dryRunHash }));
  // The crash: row 1's case was opened (its own transaction committed) and the engine's row never written.
  const v1 = await inA(async () => { const c = target.check({ clientEmail: emailB, oldSystemNumber: OF(21), submissionDate: "2026-10-12", owner: officerEmail }, { program: `PROGRAM:${comboKey}` }); return target.resolve(db as never, FA, (c as { values: Record<string, string> }).values); });
  const crashed = await inA(() => target.create(db as never, { firmId: FA, actor: `staff:${S.staffId}`, batchId: b2.id, sourceName: `maple-resume-${tag}.csv`, declared: false, rowNumber: 1 }, (v1 as { values: Record<string, string> }).values));
  ok("AG18-CASE DW6 setup: the crashed row's case exists and the engine has no row for it",
    sql(`select count(*) from runtime_case where import_batch_id = '${b2.id}'`) === "1" && sql(`select count(*) from plat_import_row where batch_id = '${b2.id}' and phase = 'RUN'`) === "0");
  await inA(() => svc.work(FA, b2.id));
  const r2 = await inA(() => svc.rows(S as never, b2.id, { phase: "RUN" }));
  const row1 = (r2.rows as { row: number; recordId: string | null; outcome: string }[]).find((x) => x.row === 1);
  ok("AG18-CASE DW6 pass: the resumed batch makes no second case: row 1 is the crashed row's case, row 2 its own; two cases in all",
    row1?.outcome === "CREATE" && row1.recordId === crashed.id && sql(`select count(*) from runtime_case where import_batch_id = '${b2.id}'`) === "2" && sql(`select count(*) from audit_event where action = 'imported' and entity = 'case' and summary like '%case created by import%' and detail->>'batchId' = '${b2.id}'`) === "2", { row1, crashed });
  await inA(() => svc.work(FA, b2.id));   // a job delivered again (PF-14 at-least-once): the finished batch writes nothing
  ok("AG18-CASE DW6 fail: another row number is another case (row 2 ≠ row 1), and a third run of the job writes nothing",
    (r2.rows as { row: number; recordId: string | null }[]).find((x) => x.row === 2)?.recordId !== crashed.id && sql(`select count(*) from runtime_case where import_batch_id = '${b2.id}'`) === "2");

  // Breaker r1 B1 / review I1: `_` and `%` in an email are characters, never wildcards.
  const probeX = await inA(() => runtime.createCase(officer, { combinationId: VV, clientActor: "user-P", principal: { displayName: `Sample Client X ${tag}` } }));
  sql(`update fo_person set email = 'jxdoe-${tag}@sample.invalid' where id = (select fo_person_id from case_client where id = (select client_id from runtime_case where id = '${probeX.id}'))`);
  const wild1 = await resolveOf(target, { clientEmail: `j_doe-${tag}@sample.invalid` }), wild2 = await resolveOf(target, { clientEmail: `%-${tag}@sample.invalid` });
  const wild3 = await resolveOf(target, { clientEmail: emailB, owner: "%@%.%" }), exact = await resolveOf(target, { clientEmail: `jxdoe-${tag}@sample.invalid` });
  ok("AG18-CASE breaker r1 B1: j_doe-… and %-… find no client (the firm's client is jxdoe-…), and an owner %@%.% is no staff member; the exact email finds the client",
    rulesOf(wild1).includes("client_not_found") && rulesOf(wild2).includes("client_not_found") && rulesOf(wild3).includes("owner_not_found") && !rulesOf(exact).length, { wild1, wild2, wild3, exact });

  // Breaker r1 M1: the opening commits, the engine's row write fails after it (a slow opening): the row is the case, created.
  const slow = new CaseImportTarget(runtime, () => NOW);
  const failAfter = Object.assign(Object.create(slow), { create: async (...a: Parameters<typeof slow.create>) => { await slow.create(...a); throw new Error("the row's transaction expired (simulated)"); } });
  const targets2 = new ImportTargets<unknown>(); targets2.register(failAfter as never);
  const svc2 = new ImportService({ db: db as never, audit: auditEvent, files, targets: targets2 as never, jobs: fakeJobs(new FakeClock()), notifications: fakeNotifications(), now: () => NOW, programs });
  const b3 = await batch([[emailB, OF(31), "PR", "", "", officerEmail, ""]], `maple-slow-${tag}.csv`);
  await inA(() => svc.run(S as never, b3.id, { dryRunHash: b3.dry.dryRunHash }));
  await inA(() => svc2.work(FA, b3.id));
  const r3 = sql(`select outcome || '|' || coalesce(record_id::text, '-') || '|' || (select string_agg(x->>'rule', ',') from jsonb_array_elements(reasons) x) from plat_import_row where batch_id = '${b3.id}' and phase = 'RUN' and row_number = 1`);
  const case3 = sql(`select id from runtime_case where import_batch_id = '${b3.id}'`);
  ok("AG18-CASE breaker r1 M1: a case committed by an opening whose row write then failed is recorded as created (that case, with the trial run's words: breaker r2 m5), never \"nothing of it was imported\"; one case",
    !!case3 && r3 === `CREATE|${case3}|${sql(`select string_agg(x->>'rule', ',') from plat_import_row, jsonb_array_elements(reasons) x where batch_id = '${b3.id}' and phase = 'DRY_RUN' and row_number = 1`)}` && sql(`select count(*) from runtime_case where import_batch_id = '${b3.id}'`) === "1" && sql(`select state || '|' || created_count from plat_import_batch where id = '${b3.id}'`) === "COMPLETED|1", { r3, case3 });

  // Breaker r1 M2: the crash, then the client renamed before the job resumes: the resumed row is the crashed row's case.
  const b4 = await batch([[emailB, OF(41), "PR", "", "", officerEmail, ""]], `maple-renamed-${tag}.csv`);
  await inA(() => svc.run(S as never, b4.id, { dryRunHash: b4.dry.dryRunHash }));
  const v4 = await resolveOf(target, { clientEmail: emailB, oldSystemNumber: OF(41), owner: officerEmail });
  const crashed4 = await inA(() => target.create(db as never, { firmId: FA, actor: `staff:${S.staffId}`, batchId: b4.id, sourceName: `maple-renamed-${tag}.csv`, declared: false, rowNumber: 1 }, (v4 as { values: Record<string, string> }).values));
  const nameB = sql(`select display_name from case_client where id = '${clientB}'`);
  sql(`update case_client set display_name = 'Sample Client B renamed ${tag}' where id = '${clientB}'`);
  await inA(() => svc.work(FA, b4.id));
  sql(`update case_client set display_name = '${nameB}' where id = '${clientB}'`);
  ok("AG18-CASE breaker r1 M2: a crash, then the client renamed, then the resume: row 1 is the crashed row's case (created), no second case, no error",
    sql(`select outcome || '|' || coalesce(record_id::text, '-') from plat_import_row where batch_id = '${b4.id}' and phase = 'RUN' and row_number = 1`) === `CREATE|${crashed4.id}` && sql(`select count(*) from runtime_case where import_batch_id = '${b4.id}'`) === "1");

  // Review r2 I4: the crash, then the program no longer offered before the resume: still the crashed row's case, no error.
  const b7 = await batch([[emailB, OF(71), "PR", "", "", officerEmail, ""]], `maple-gone-${tag}.csv`);
  await inA(() => svc.run(S as never, b7.id, { dryRunHash: b7.dry.dryRunHash }));
  const crashed7 = await inA(() => target.create(db as never, { firmId: FA, actor: `staff:${S.staffId}`, batchId: b7.id, sourceName: `maple-gone-${tag}.csv`, declared: false, rowNumber: 1 }, (v4 as { values: Record<string, string> }).values));
  const svcGone = new ImportService({ db: db as never, audit: auditEvent, files, targets: targets as never, jobs: fakeJobs(new FakeClock()), notifications: fakeNotifications(), now: () => NOW, programs: { ...programs, offeredCheck: async () => async () => false } });
  await inA(() => svcGone.work(FA, b7.id));
  ok("AG18-CASE review r2 I4: a crash, then the program no longer offered, then the resume: row 1 is the crashed row's case (created, the trial run's \"Starts at\"), the batch COMPLETED, one case",
    sql(`select outcome || '|' || coalesce(record_id::text, '-') || '|' || (reasons->0->>'rule') from plat_import_row where batch_id = '${b7.id}' and phase = 'RUN' and row_number = 1`) === `CREATE|${crashed7.id}|starts_first_delivery`
    && sql(`select state from plat_import_batch where id = '${b7.id}'`) === "COMPLETED" && sql(`select count(*) from runtime_case where import_batch_id = '${b7.id}'`) === "1");

  // Breaker r1 M3: an Old system number is found as typed, whatever its shape, through the find door's reading.
  const shapes = [`${tag.toUpperCase()}117234`, String(Date.now() % 1e9), `OF/${tag}/36`, `OF ${tag} 39`];
  const b5 = await batch(shapes.map((n) => [emailB, n, "PR", "", "", officerEmail, ""]), `maple-shapes-${tag}.csv`);
  await inA(() => svc.run(S as never, b5.id, { dryRunHash: b5.dry.dryRunHash }));
  await inA(() => svc.work(FA, b5.id));
  const findAs = async (typed: string) => { const q = findQueryOf(typed); return inA(() => search.find({ firmId: FA, staffId: S.staffId, keys: S.keys }, { caseNumber: q.number, oldNumber: q.text })); };
  const hits = await Promise.all(shapes.map(async (n) => (await findAs(n.toLowerCase())).cases.filter((c) => c.exact).length));
  const near = await findAs(`${shapes[0]}9`);
  ok("AG18-CASE breaker r1 M3: Old system numbers with no dash, digits only, slashes and spaces are each found exactly as typed (any case); one more digit finds none",
    hits.every((h) => h === 1) && near.cases.filter((c) => c.exact).length === 0, { shapes, hits });

  // Review r1 I2, breaker r1 m1: an opening's refusal is the row's named reason, never only "could not be saved".
  const refusing = (e: unknown) => new CaseImportTarget({ createImportedCase: async () => { throw e; } } as never, () => NOW);
  const refusedAs = async (e: unknown) => { try { await inA(() => refusing(e).create(db as never, { firmId: FA, actor: `staff:${S.staffId}`, batchId: b4.id, sourceName: "x.csv", declared: false, rowNumber: 9 }, (v4 as { values: Record<string, string> }).values)); return "none"; } catch (x) { return x instanceof ImportRowRefused ? x.reason.rule : `other:${String(x)}`; } };
  const plan = await refusedAs(new HttpException({ code: "PLAN_LIMIT_REACHED", status: 409 }, 409));
  const kind = await refusedAs(new HttpException({ code: "CLIENT_KIND_MISMATCH", status: 409 }, 409));
  const rep = await refusedAs(new HttpException({ status: 400, errors: [{ field: "representative", message: "more than one" }] }, 400));
  const forb = await refusedAs(new HttpException("You see only your own cases", 403));
  const crash = await refusedAs(new Error("connection lost"));
  ok("AG18-CASE review r1 I2: the plan limit, a client's kind, no default representative and the importer's own refusal are each named; any other error stays an error",
    plan === "plan_limit" && kind === "client_kind_mismatch" && rep === "no_representative" && forb === "importer_cannot_open" && crash.startsWith("other:"), { plan, kind, rep, forb, crash });
  const targets3 = new ImportTargets<unknown>(); targets3.register(refusing(new HttpException({ code: "PLAN_LIMIT_REACHED", status: 409 }, 409)) as never);
  const svc3 = new ImportService({ db: db as never, audit: auditEvent, files, targets: targets3 as never, jobs: fakeJobs(new FakeClock()), notifications: fakeNotifications(), now: () => NOW, programs });
  const b6 = await batch([[emailB, OF(61), "PR", "", "", officerEmail, ""]], `maple-limit-${tag}.csv`);
  await inA(() => svc.run(S as never, b6.id, { dryRunHash: b6.dry.dryRunHash }));
  await inA(() => svc3.work(FA, b6.id));
  const r6 = await inA(() => svc.rows(S as never, b6.id, { phase: "RUN" }));
  const w6 = (r6.rows as { row: number; outcome: string; reasons: { words: string }[] }[]).find((x) => x.row === 1);
  ok("AG18-CASE breaker r1 m1: a plan limit reached at the write is that row's error in words (\"your plan's limit of active cases is reached\"), no case",
    w6?.outcome === "ERROR" && w6.reasons.some((r) => r.words.includes("plan's limit of active cases")) && sql(`select count(*) from runtime_case where import_batch_id = '${b6.id}'`) === "0", w6);
  // A Corporate program (its Pathway's client type), read inside a rolled-back transaction: the trial run names it.
  const corp = await inA(() => db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`update program_def set client_type = 'CORPORATE', name_key = name_key || '-corporate-probe' where node_kind = 'PATHWAY' and id in (with recursive up as (select p.* from program_def p join combination x on x.program_def_id = p.id where x.id = '${VV}' union all select p.* from program_def p join up on p.workspace_id = up.workspace_id and p.program_node_key = up.parent_node_key) select id from up)`);
    const r = await target.resolve(tx as never, FA, (target.check({ clientEmail: emailB }, { program: `PROGRAM:${comboKey}` }) as { values: Record<string, string> }).values);
    throw Object.assign(new Error("rollback"), { r });
  }).catch((e: { r?: unknown }) => e.r ?? { error: String(e) }));
  ok("AG18-CASE review r1 I2: a person client's row mapped to a Corporate program is a row error in the trial run (\"an employer's (Corporate) program\")",
    rulesOf(corp).includes("client_kind_mismatch") && reasonWords(target as never, { field: "program", rule: "client_kind_mismatch" }).includes("employer's (Corporate) program"), corp);

  // Words of a target's own rule and line (the engine's reasonWords).
  ok("AG18-CASE words: a target's line is said as it is; its rule follows the field's label; an engine rule keeps its words",
    reasonWords(target as never, { field: "submissionDate", rule: "starts_submitted" }) === "Starts at: Submitted" && reasonWords(target as never, { field: "owner", rule: "owner_not_found" }) === "Case owner's email: is not a staff member of your firm" && reasonWords(target as never, { field: "clientEmail", rule: "required" }) === "Client's email: is required");
  ok("AG18-CASE undo: an imported case is kept by an undo (listed with its reason, never removed here)", (await target.workedOnSince()) === "case_kept");
} catch (e) {
  ok("the check ran to its end", false, String((e as Error)?.stack ?? e));
} finally {
  await app.close();
}
process.exit(summary());
