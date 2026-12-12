// AG7-IMPORTCASE (R1.35; AG-7-63 rules 1, 2, 3, 8, AG-7-117): a case brought in by import is recorded as imported, bound
// to today's release, and its imported values wait for an officer's confirm. Each "Done when" line, a pass and a fail:
//   DW1 an imported case is origin IMPORT with its batch reference and bound to today's release (a direct case: DIRECT, no
//       batch; the database refuses a change of origin or batch);
//   DW2 a release published after the import does not move it (a case opened after that release pins the new one);
//   DW3 an imported value does not fill a form until confirmed on Verify imported values, and fills it after (a second
//       confirm, a client's confirm and a fact the release does not ask for are refused);
//   DW4 a source without a submission date never gets a submitted status: the case opens at its first stage, no stage done,
//       no recorded submission, no decision (an opening body marking a stage done is refused, nothing written);
//   DW5 another firm's batch reference is refused, nothing written (also an unknown one).
//   DW6-DW8 (review r1): a value the confirm could never save is refused at the import; an answer given since the import
//   is never replaced silently (409); two confirms at once write one answer. Also: a reused key, and the rollback's form.
//   DW9 (break r2): Start next stage waits while an imported value about the application is a proposal.
// Needs an isolated copy: the configured checkpoint gives a released, startable combination (Visitor visa, single). The
// openings go through an in-process app on the copy's database (the same Runtime, as check_csc1_count.ts). No browser, no
// model call (US$0).
//   zsh studio/tools/isolated.sh ag7_importcase 4731 start && tsx studio/tests/check_ag7_importcase.ts 4731 xr_studio_ag7_importcase
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { randomUUID } from "node:crypto";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4731), DBN = process.argv[3] ?? "xr_studio_ag7_importcase";
process.env.DATABASE_URL = `postgresql://xr_studio@127.0.0.1:54329/${DBN}`;
const { call, sql } = client(PORT, DBN);
const { ok, summary } = recorder();

const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const VV = comboId("vv.single")!;

const { Db, Workspace, Audit, actorOf } = await import("../api/src/core.ts");
const { Programs } = await import("../api/src/programs.ts");
const { Runtime } = await import("../api/src/runtime.ts");
const { FO_PERSON_PORT } = await import("../ports/fo-person.ts");
const { foPersonPort } = await import("../api/src/front-office/people/fo-person-port.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { fakeEntitlements } = await import("../ports/entitlement.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

// Programs' only use in Runtime is the startable check (S4); the copy's own server opens a case on the same combination.
@Module({ providers: [Db, Workspace, Audit, { provide: Programs, useValue: { startableMissing: async () => [] } }, Runtime, { provide: FO_PERSON_PORT, useValue: foPersonPort }] }) class ImportApp {}
const app = await NestFactory.createApplicationContext(ImportApp, { logger: false, abortOnError: false });
const runtime = app.get(Runtime), db = app.get(Db);
runtime.useEntitlements(fakeEntitlements());

type Out = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely, as in the other checks
/** A Runtime call as an HTTP answer would carry it: the value, or the refusal's status and words. */
const run = async (fn: () => Promise<unknown>): Promise<Out> => {
  try { return { status: 200, body: await fn() }; } catch (e) { const x = e as { getStatus?: () => number; getResponse?: () => unknown; message?: string }; return { status: x.getStatus?.() ?? 500, body: x.getResponse?.() ?? x.message }; }
};

try {
  await seedSampleFirms(db);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`)!, FB = sql(`select id from platform_firm where key = 'sample-solo'`)!;
  const firmA = await call("GET", "/runtime/firm", undefined, "user-O");
  const rep = (firmA.body?.users ?? []).find((u: { duties: string[] }) => u.duties.includes("representative"))?.id;
  const officer = actorOf("user-O"), clientP = actorOf("user-P");
  const inA = <T,>(fn: () => Promise<T>) => withFirm(FA, fn);
  const tag = Date.now().toString(36);
  const opening = (name: string, extra: Record<string, unknown> = {}) => ({ combinationId: VV, clientActor: "user-P", principal: { displayName: name }, ...(rep ? { representative: rep, caseOfficers: ["user-O"] } : {}), ...extra });
  // One import batch for each Sample firm (the engine's table; its importer is a staff member of the batch's firm).
  const batchOf = async (firm: string) => withFirm(firm, async () => {
    const staff = await db.platformStaff.create({ data: { firmId: firm, actorId: `ag7-imp-${tag}-${firm.slice(0, 4)}`, email: `ag7-imp-${tag}-${firm.slice(0, 4)}@sample.invalid`, displayName: "Sample Importer" } });
    return (await db.platImportBatch.create({ data: { firmId: firm, targetKey: "person", sourceName: "old-system.csv", fileKey: `ag7/${tag}/${firm.slice(0, 4)}`, fileSha256: "0".repeat(64), fileKind: "CSV", mapping: {}, importerStaffId: staff.id } })).id;
  });
  const BA = await batchOf(FA), BB = await batchOf(FB);
  ok("setup: the configured checkpoint, both Sample firms, one import batch in each", !!VV && !!FA && !!FB && !!BA && !!BB, { VV, FA, FB, BA, BB });

  // The fact to import: a principal question the officer may answer that fills a form box.
  const probe = await inA(() => runtime.createCase(officer, opening(`Sample Probe ${tag}`)));
  const probeView = await inA(() => runtime.view(officer, probe.id, "agent"));
  const principalSubject = probe.people.find((p: { role: string }) => p.role === "principal")!.subject_id;
  const q = probeView.sections.flatMap((s) => s.questions).find((x) => x.subjectId === principalSubject && x.fills.length > 0 && /family_name|surname|last_name/.test(x.fact))
    ?? probeView.sections.flatMap((s) => s.questions).find((x) => x.subjectId === principalSubject && x.fills.length > 0 && (x as { type?: string }).type === "text");
  const FACT = q?.fact ?? "";
  ok("setup: a principal fact that fills a form box", !!FACT, { FACT });
  const imp = (batchId: string, values: unknown[] = [{ subject: "principal", fact: FACT, value: "Importedsurname" }]) => ({ batchId, sourceName: "old-system.csv", values });
  const releaseNow = Number(sql(`select max(version) from config_release where combination_id = '${VV}'`));

  // DW1
  const made = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Imported ${tag}`), imp(BA), "staff:ag7-check")));
  const ID = made.body?.id as string;
  const row = ID ? sql(`select origin || '|' || coalesce(import_batch_id::text, '-') from runtime_case where id = '${ID}'`) : "";
  ok("AG7-IMPORTCASE DW1 pass: an imported case is origin IMPORT with its batch reference, read back as IMPORT, and pinned to today's release",
    made.status === 200 && row === `IMPORT|${BA}` && made.body?.origin === "IMPORT" && made.body?.pin?.release_version === releaseNow, { status: made.status, row, origin: made.body?.origin, pin: made.body?.pin, releaseNow, detail: made.body?.detail });
  const direct = sql(`select origin || '|' || coalesce(import_batch_id::text, '-') from runtime_case where id = '${probe.id}'`);
  let changed = "";
  try { sql(`update runtime_case set origin = 'DIRECT', import_batch_id = null where id = '${ID}'`); changed = "changed"; } catch (e) { changed = String((e as { stderr?: string }).stderr ?? e); }
  let forged = "";
  try { sql(`update runtime_case set origin = 'IMPORT', import_batch_id = '${BA}' where id = '${probe.id}'`); forged = "changed"; } catch (e) { forged = String((e as { stderr?: string }).stderr ?? e); }
  ok("AG7-IMPORTCASE DW1 fail: a case opened in the app is DIRECT with no batch; the database refuses turning an imported case direct, or a direct case imported",
    direct === "DIRECT|-" && /origin and import batch never change/.test(changed) && /origin and import batch never change/.test(forged), { direct, changed: changed.slice(0, 160), forged: forged.slice(0, 160) });

  // DW2: a later release (a copy of today's, version + 1) does not move the imported case; a case opened now pins it.
  const NEWER = randomUUID();
  sql(`insert into config_release select (jsonb_populate_record(r, jsonb_build_object('id', '${NEWER}', 'version', r.version + 1))).* from config_release r where r.combination_id = '${VV}' and r.version = ${releaseNow}`);
  const after = await inA(() => runtime.get(officer, ID));
  ok("AG7-IMPORTCASE DW2 pass: a release published after the import does not move the imported case", after.pin.release_version === releaseNow, { pin: after.pin, releaseNow });
  const later = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Imported Later ${tag}`), imp(BA, []))));
  ok("AG7-IMPORTCASE DW2 fail: a case imported after that release is bound to it (the release current at its import)", later.status === 200 && later.body?.pin?.release_version === releaseNow + 1, { status: later.status, pin: later.body?.pin, detail: later.body?.detail });

  // DW3
  const subjectOfImported = (await inA(() => runtime.get(officer, ID))).people.find((p: { role: string }) => p.role === "principal")!.subject_id;
  const qOf = async () => (await inA(() => runtime.view(officer, ID, "agent"))).sections.flatMap((s) => s.questions).find((x) => x.subjectId === subjectOfImported && x.fact === FACT);
  const before = await qOf();
  const list = await run(() => inA(() => runtime.importedValues(officer, ID)));
  const item = list.body?.items?.[0];
  // The line's date is the firm's own day in its zone (firm-day check), never the UTC date.
  const { localDate, readFirmCalendar } = await import("../api/src/platform/calendar/working-days.ts");
  const zoneA = await inA(async () => (await readFirmCalendar(db, FA)).zone);
  const today = localDate(zoneA, new Date());
  ok("AG7-IMPORTCASE DW3 fail: before the confirm the imported value fills no form (the question has no answer) and waits on Verify imported values as a proposal, with where, when and who",
    !before?.answer && list.status === 200 && list.body?.items?.length === 1 && item?.state === "PROPOSED" && item?.value === "Importedsurname" && item?.line === `Imported from old-system.csv, ${today}, by staff:ag7-check`,
    { answer: before?.answer, list: list.body });
  const byClient = await run(() => inA(() => runtime.confirmImportedValue(clientP, ID, item?.id, { expectedId: null })));
  const confirmed = await run(() => inA(() => runtime.confirmImportedValue(officer, ID, item?.id, { expectedId: item?.current?.id ?? null })));
  const now = await qOf();
  const listAfter = await inA(() => runtime.importedValues(officer, ID));
  ok("AG7-IMPORTCASE DW3 pass: confirmed on Verify imported values, the value is the person's answer and fills the form; the proposal is CONFIRMED with its answer",
    confirmed.status === 200 && JSON.stringify(now?.answer?.value) === JSON.stringify("Importedsurname") && (now?.fills?.length ?? 0) > 0 && listAfter.items[0].state === "CONFIRMED" && listAfter.items[0].answer_id === now?.answer?.id && listAfter.items[0].confirmed_by === "user-O",
    { status: confirmed.status, detail: confirmed.body?.detail, answer: now?.answer, fills: now?.fills, item: listAfter.items[0] });
  const twice = await run(() => inA(() => runtime.confirmImportedValue(officer, ID, item?.id, { expectedId: null })));
  const unasked = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Unasked ${tag}`), imp(BA, [{ subject: "principal", fact: "no_such.fact_ag7", value: "x" }]))));
  ok("AG7-IMPORTCASE DW3 fail: the client cannot confirm, a second confirm is refused, and a fact the release does not ask for refuses the whole opening",
    byClient.status >= 400 && byClient.status < 500 && twice.status === 409 && unasked.status === 422 && sql(`select count(*) from runtime_case c join case_participant p on p.case_id = c.id join answer_subject s on s.id = p.subject_id where s.label = 'Sample Unasked ${tag}'`) === "0",
    { byClient: byClient.status, twice: twice.status, unasked: [unasked.status, unasked.body?.detail] });

  // DW4
  const stages = sql(`select string_agg(state, ',' order by ord) from case_stage where case_id = '${ID}'`);
  const recorded = sql(`select (select count(*) from filing_record where case_id = '${ID}') + (select count(*) from case_decision where case_id = '${ID}') + (select count(*) from case_milestone where case_id = '${ID}')`);
  ok("AG7-IMPORTCASE DW4 pass: a source without a submission date gives no submitted status: the case is at its first stage, no stage done, no recorded submission, decision or government step",
    stages === "CURRENT" && recorded === "0", { stages, recorded });
  const countA = () => sql(`select count(*) from runtime_case where import_batch_id = '${BA}'`);
  const n0 = countA();
  const carried = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Carried ${tag}`, { earlier: [{ stage: "earlier", done: true }] }), imp(BA))));
  ok("AG7-IMPORTCASE DW4 fail: an opening that marks a stage done before we started (a status the source does not date) is refused, nothing written",
    carried.status === 422 && /opens with no stage marked done/.test(JSON.stringify(carried.body)) && countA() === n0, { status: carried.status, body: carried.body, n0, n1: countA() });

  // DW5
  const other = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Other ${tag}`), imp(BB))));
  const unknown = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Unknown ${tag}`), imp(randomUUID()))));
  ok("AG7-IMPORTCASE DW5 fail: another firm's batch reference (and an unknown one) is refused in words, nothing written",
    other.status === 404 && unknown.status === 404 && sql(`select count(*) from runtime_case where import_batch_id = '${BB}'`) === "0", { other: [other.status, other.body?.detail], unknown: unknown.status });
  let keyed = "";
  try { sql(`set session_replication_role = origin; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, firm_key, case_number, origin, import_batch_id) select gen_random_uuid(), workspace_id, combination_id, 'user-P', 'user-O', firm_key, 'C-2099-00001', 'IMPORT', '${BB}' from runtime_case where id = '${ID}'`); keyed = "inserted"; } catch (e) { keyed = String((e as { stderr?: string }).stderr ?? e); }
  ok("AG7-IMPORTCASE DW5 pass: the firm's own batch is accepted (DW1), and the database itself refuses a case naming another firm's batch",
    made.status === 200 && /import batch of its own firm/.test(keyed), { keyed: keyed.slice(0, 200) });

  // DW6 (review r1 I1): a value the confirm could never save is refused at the import, the whole opening, nothing written.
  const factWhere = (cond: string) => sql(`select x->>'${cond.startsWith("p.") ? "fact" : "id"}' from config_release r, jsonb_array_elements(r.snapshot->'${cond.startsWith("p.") ? "placements" : "canonical_fields"}') x where r.combination_id = '${VV}' and r.version = ${releaseNow} and ${cond.replace(/^p\./, "").replace(/^f\./, "")} limit 1`);
  const ROWFACT = factWhere("p.x->>'repeats' = 'per_row'"), DECL = factWhere("f.x->>'value_type' = 'declaration'");
  const named = (n: string) => sql(`select count(*) from runtime_case c join case_participant p on p.case_id = c.id join answer_subject s on s.id = p.subject_id where s.label = '${n}'`);
  const stuck = [
    ["rows", ROWFACT ? await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Rows ${tag}`), imp(BA, [{ subject: "principal", fact: ROWFACT, value: "x" }])))) : null, `Sample Rows ${tag}`, 422],
    ["level", await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Level ${tag}`), imp(BA, [{ subject: "case", fact: FACT, value: "x" }])))), `Sample Level ${tag}`, 422],
    ["blank", await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Blank ${tag}`), imp(BA, [{ subject: "principal", fact: FACT, value: "   " }, { subject: "case", fact: "case.ag7_x", value: {} }])))), `Sample Blank ${tag}`, 400],
    ["markup", await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Markup ${tag}`), { ...imp(BA), importedBy: "staff:someone-else" }))), `Sample Markup ${tag}`, 400],
    ["control", await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Ctl ${tag}`), imp(BA, [{ subject: "principal", fact: FACT, value: "a\u0007b" }])))), `Sample Ctl ${tag}`, 422],
  ] as const;
  // The Sample release asks no declaration, so that rule is checked on a one-fact release of the same shape.
  const { proposalProblem } = await import("../api/src/case-import.ts");
  const declSnap = { canonical_fields: [{ id: "person.sample_declaration", value_type: "declaration" }], placements: [{ fact: "person.sample_declaration", repeats: "once", section_id: "s", collected_from: "client" }] };
  const declWhy = DECL ? null : proposalProblem(declSnap, { subject: "principal", fact: "person.sample_declaration", value: true });
  const declOk = proposalProblem({ ...declSnap, canonical_fields: [{ id: "person.sample_declaration", value_type: "text" }] }, { subject: "principal", fact: "person.sample_declaration", value: "x" });
  const declCase = DECL ? await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Decl ${tag}`), imp(BA, [{ subject: "principal", fact: DECL, value: true }])))) : null;
  ok("AG7-IMPORTCASE DW6 fail (review r1 I1): a fact asked in rows, a person's fact filed on the application, a declaration and a value saveAnswer refuses are each refused at the import (422), and a blank value or an importer named by the caller (400, break r1 F4, r2 N2: who imports is the opening's own actor), nothing written",
    !!ROWFACT && (DECL ? declCase?.status === 422 : /declaration/.test(declWhy ?? "") && declOk === null) && stuck.every(([, r, n, want]) => r?.status === (want ?? 422) && named(n) === "0"), { ROWFACT, DECL, declWhy, declOk, declCase: declCase?.status, stuck: stuck.map(([k, r]) => [k, r?.status, r?.body?.detail]) });

  // DW7 (review r1 I2): an answer given after the import is shown beside the proposal and never replaced silently.
  const c7 = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Stale ${tag}`), imp(BA))));
  const s7 = (await inA(() => runtime.get(officer, c7.body?.id))).people.find((p: { role: string }) => p.role === "principal")!.subject_id;
  const typed = await run(() => inA(() => runtime.putAnswer(officer, c7.body?.id, s7, FACT, { value: "TypedSince", expectedId: null })));
  const l7 = (await inA(() => runtime.importedValues(officer, c7.body?.id))).items[0];
  const stale = await run(() => inA(() => runtime.confirmImportedValue(officer, c7.body?.id, l7.id, { expectedId: null })));
  const held7 = () => sql(`select value_json #>> '{}' from client_canonical_answer where subject_id = '${s7}' and canonical_field_key = '${FACT}' and superseded_by_id is null`);
  const kept = held7(), stateAfterStale = sql(`select state from case_imported_value where id = '${l7.id}'`);
  ok("AG7-IMPORTCASE DW7 fail (review r1 I2): a confirm that did not see the answer given since the import is refused (409); the answer and the proposal are unchanged",
    typed.status === 200 && l7.current?.value === "TypedSince" && stale.status === 409 && kept === "TypedSince" && stateAfterStale === "PROPOSED", { typed: typed.status, current: l7.current, stale: [stale.status, stale.body?.detail], kept, stateAfterStale });
  const seen7 = await run(() => inA(() => runtime.confirmImportedValue(officer, c7.body?.id, l7.id, { expectedId: l7.current?.id })));
  ok("AG7-IMPORTCASE DW7 pass: confirmed with the current answer it was shown, the imported value replaces it",
    seen7.status === 200 && held7() === "Importedsurname", { status: seen7.status, detail: seen7.body?.detail, held: held7() });

  // DW8 (review r1 I3): two confirms at the same moment write one answer; the proposal names that answer.
  const c8 = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Race ${tag}`), imp(BA))));
  const l8 = (await inA(() => runtime.importedValues(officer, c8.body?.id))).items[0];
  const both = await Promise.all([0, 1].map(() => run(() => inA(() => runtime.confirmImportedValue(officer, c8.body?.id, l8.id, { expectedId: null })))));
  const answers8 = sql(`select count(*) from client_canonical_answer where subject_id = '${l8.subject_id}' and canonical_field_key = '${FACT}'`);
  const linked8 = sql(`select count(*) from case_imported_value v join client_canonical_answer a on a.id = v.answer_id and a.superseded_by_id is null where v.id = '${l8.id}' and v.state = 'CONFIRMED'`);
  ok("AG7-IMPORTCASE DW8 pass (review r1 I3): two confirms at once: one is saved, the other refused (409); one answer, and the proposal names it",
    both.map((r) => r.status).sort().join(",") === "200,409" && answers8 === "1" && linked8 === "1", { both: both.map((r) => [r.status, r.body?.detail]), answers8, linked8 });

  // Review r2 Nit 1: a failure in the proposal's move leaves neither the answer nor the move (one transaction).
  const c8f = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Fail ${tag}`), imp(BA))));
  const l8f = (await inA(() => runtime.importedValues(officer, c8f.body?.id))).items[0];
  sql(`create function ag7_fail_move() returns trigger language plpgsql as $f$ begin raise exception 'ag7 check: the move fails'; end $f$; create trigger ag7_fail_move before update on case_imported_value for each row when (old.id = '${l8f.id}') execute function ag7_fail_move()`);
  let failed: Out;
  try { failed = await run(() => inA(() => runtime.confirmImportedValue(officer, c8f.body?.id, l8f.id, { expectedId: null }))); } finally { sql(`drop trigger ag7_fail_move on case_imported_value; drop function ag7_fail_move()`); }
  const answers8f = sql(`select count(*) from client_canonical_answer where subject_id = '${l8f.subject_id}' and canonical_field_key = '${FACT}'`), state8f = sql(`select state from case_imported_value where id = '${l8f.id}'`);
  const retry8f = await run(() => inA(() => runtime.confirmImportedValue(officer, c8f.body?.id, l8f.id, { expectedId: null })));
  ok("AG7-IMPORTCASE DW8 fail (review r2 Nit 1): a confirm whose proposal move fails saves no answer and leaves the proposal PROPOSED; a retry confirms it",
    failed.status >= 500 && answers8f === "0" && state8f === "PROPOSED" && retry8f.status === 200, { failed: failed.status, answers8f, state8f, retry: retry8f.status });

  // Review r1 Nit: a reused idempotency key with another import is refused, never the earlier case.
  const key = randomUUID();
  const k1 = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Key ${tag}`, { idempotencyKey: key }), imp(BA))));
  const k2 = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Key ${tag}`, { idempotencyKey: key }), imp(BA, []))));
  const k3 = await run(() => inA(() => runtime.createCase(officer, opening(`Sample Key ${tag}`, { idempotencyKey: key }))));
  ok("AG7-IMPORTCASE idempotency fail (review r1 Nit): the same key with other imported values, or as a direct opening, is refused (409), never the imported case",
    k1.status === 200 && k2.status === 409 && k3.status === 409, { k1: k1.status, k2: [k2.status, k2.body?.detail], k3: [k3.status, k3.body?.detail] });

  // DW9 (break r2 N1): an imported value about the application is confirmed before "Start next stage" ends it: the start
  // waits (409, nothing started) while it is a proposal, and goes once it is confirmed. On a route (Study, then work).
  const SP = comboId("sp.outside");
  const relSP = SP ? Number(sql(`select max(version) from config_release where combination_id = '${SP}'`)) : 0;
  const snapSP = SP ? JSON.parse(sql(`select snapshot::text from config_release where combination_id = '${SP}' and version = ${relSP}`)!) : { placements: [] };
  const CF = (snapSP.placements as { fact: string }[]).map((x) => x.fact).find((f) => proposalProblem(snapSP, { subject: "case", fact: f, value: "Stage one value" }) === null);
  const c9 = SP && CF ? await run(() => inA(() => runtime.createImportedCase(officer, { ...opening(`Sample Stage ${tag}`), combinationId: SP }, imp(BA, [{ subject: "case", fact: CF, value: "Stage one value" }])))) : null;
  const startNext = async () => {
    const pv = await call("GET", `/runtime/cases/${c9?.body?.id}/stages/next`, undefined, "user-O");
    const kd: Record<string, string> = {};
    for (const d of pv.body?.key_details ?? []) kd[d.field] = d.field === "person.uci" ? "12345678" : d.type === "DATE" ? "2027-06-30" : "Sample";
    return call("POST", `/runtime/cases/${c9?.body?.id}/stages/next`, { from_stage: pv.body?.from?.stage, stage_version: pv.body?.from?.version, key_details: kd, reason: "Sample reason for the check" }, "user-O");
  };
  const held9 = await startNext();
  const stages9 = () => sql(`select string_agg(state, ',' order by ord) from case_stage where case_id = '${c9?.body?.id}'`);
  const before9 = stages9();
  ok("AG7-IMPORTCASE DW9 fail (break r2 N1): Start next stage waits while an imported value about the application is a proposal (409 in words, nothing started)",
    c9?.status === 200 && held9.status === 409 && held9.body?.code === "imported_values_wait" && /Verify imported values/.test(held9.body?.detail ?? "") && before9?.startsWith("CURRENT"), { SP, CF, c9: c9?.status, held: [held9.status, held9.body?.code, held9.body?.detail], stages: before9 });
  const l9 = c9?.status === 200 ? (await inA(() => runtime.importedValues(officer, c9.body.id))).items[0] : null;
  const ok9 = l9 ? await run(() => inA(() => runtime.confirmImportedValue(officer, c9!.body.id, l9.id, { expectedId: l9.current?.id ?? null }))) : null;
  const went9 = await startNext();
  ok("AG7-IMPORTCASE DW9 pass: confirmed first, the next stage starts",
    ok9?.status === 200 && went9.status === 201 && /^ENDED_NEXT_STARTED,CURRENT/.test(stages9() ?? ""), { confirm: ok9?.status, went: [went9.status, went9.body?.detail], stages: stages9() });

  // Lead 7 on #6424 (firm-day check): an import made late in the evening in the firm's zone is dated that day, not the
  // next UTC day (03:00 UTC on 12 Dec is still 11 Dec in Toronto).
  const { importedLine } = await import("../api/src/case-import.ts");
  const late = importedLine({ sourceName: "old-system.csv", importedAt: new Date("2026-12-12T03:00:00Z"), importedBy: "user-O" }, "America/Toronto");
  ok("AG7-IMPORTCASE firm day fail (Lead 7): an import at 22:00 in Toronto (03:00 UTC the next day) reads the firm's day, never the UTC date",
    late === "Imported from old-system.csv, 2026-12-11, by user-O", { late });

  // Review r1 I4: the rollback is one transaction and clears the migration's own row (as the 13 before it).
  const { readFileSync } = await import("node:fs");
  const rb = readFileSync(new URL("../prisma/migrations/20261212030000_cases__ag7_importcase/rollback.sql", import.meta.url), "utf8");
  ok("AG7-IMPORTCASE rollback (review r1 I4): one transaction that drops the table, triggers, functions and columns and clears its _prisma_migrations row",
    /^BEGIN;/m.test(rb) && /^COMMIT;/m.test(rb) && /DELETE FROM "_prisma_migrations" WHERE migration_name = '20261212030000_cases__ag7_importcase'/.test(rb) && /DROP TABLE IF EXISTS "case_imported_value"/.test(rb) && /DROP COLUMN IF EXISTS "origin"/.test(rb), { lines: rb.split("\n").length });
} finally {
  await app.close();
}
process.exit(summary() ? 1 : 0);
