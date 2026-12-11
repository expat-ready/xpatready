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
  const imp = (batchId: string, values: unknown[] = [{ subject: "principal", fact: FACT, value: "Importedsurname" }]) => ({ batchId, sourceName: "old-system.csv", importedBy: "staff:ag7-check", values });
  const releaseNow = Number(sql(`select max(version) from config_release where combination_id = '${VV}'`));

  // DW1
  const made = await run(() => inA(() => runtime.createImportedCase(officer, opening(`Sample Imported ${tag}`), imp(BA))));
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
  const today = new Date().toISOString().slice(0, 10);
  ok("AG7-IMPORTCASE DW3 fail: before the confirm the imported value fills no form (the question has no answer) and waits on Verify imported values as a proposal, with where, when and who",
    !before?.answer && list.status === 200 && list.body?.items?.length === 1 && item?.state === "PROPOSED" && item?.value === "Importedsurname" && item?.line === `Imported from old-system.csv, ${today}, by staff:ag7-check`,
    { answer: before?.answer, list: list.body });
  const byClient = await run(() => inA(() => runtime.confirmImportedValue(clientP, ID, item?.id)));
  const confirmed = await run(() => inA(() => runtime.confirmImportedValue(officer, ID, item?.id)));
  const now = await qOf();
  const listAfter = await inA(() => runtime.importedValues(officer, ID));
  ok("AG7-IMPORTCASE DW3 pass: confirmed on Verify imported values, the value is the person's answer and fills the form; the proposal is CONFIRMED with its answer",
    confirmed.status === 200 && JSON.stringify(now?.answer?.value) === JSON.stringify("Importedsurname") && (now?.fills?.length ?? 0) > 0 && listAfter.items[0].state === "CONFIRMED" && listAfter.items[0].answer_id === now?.answer?.id && listAfter.items[0].confirmed_by === "user-O",
    { status: confirmed.status, detail: confirmed.body?.detail, answer: now?.answer, fills: now?.fills, item: listAfter.items[0] });
  const twice = await run(() => inA(() => runtime.confirmImportedValue(officer, ID, item?.id)));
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
    made.status === 200 && /runtime_case_import_batch_fkey/.test(keyed), { keyed: keyed.slice(0, 200) });
} finally {
  await app.close();
}
process.exit(summary() ? 1 : 0);
