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
const svc = new ImportService({ db: db as never, audit: auditEvent, files: fakeFiles(), targets: targets as never, jobs: fakeJobs(new FakeClock()), notifications: fakeNotifications(), now: () => NOW, programs });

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
  ok("AG18-CASE DW2 fail: the database refuses Submitted without a submission date (and an imported starting stage on a case made in the app)",
    (() => { try { sql(`update runtime_case set start_stage = 'SUBMITTED' where id = '${c2?.id}'`); return false; } catch { /* refused */ } try { sql(`update runtime_case set start_stage = 'FIRST_DELIVERY' where id = '${probe.id}'`); return false; } catch { return true; } })());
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
  ok("AG18-CASE fixed clock: a submission date after 17 Nov 2026 is an error, the day itself is not",
    "reasons" in target.check({ clientEmail: emailB, submissionDate: "2026-11-18" }) && !("reasons" in target.check({ clientEmail: emailB, submissionDate: "2026-11-17" })));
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
