// CS-X1 (R1.34, PF-26 part 4; AG-2-93 rules 3, 4, 5; SA-11-36, SA-11-40): the case side's sections of one person's export,
// on a scratch database, read as the app in the firm's scope. Each line a pass and a fail (BACKLOG CS-X1's tests): a client
// with two cases gets both in the package; a spouse on the same case is not in it; a removed answer row is in it and marked;
// an infected file is listed and not attached (a clean one is, as its file-store reference: AG-2-93 rule 4); a party with no
// case-side client gets empty case sections, not an error; firm A's export never holds firm B's cases. Plus the exporter
// rules (exporterCases: the merged record's client in, a family member's never). Rows are written with the database's
// triggers off (replica role), as the exporter only reads them. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_csx1_export.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { exporterCases } from "../ports/contracts/person-export-port.contract.ts";
import { checkAnswer, type ExportSection } from "../ports/person-export.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_csx1_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const seed = (what: string, q: string) => {
  try { return sql(`set session_replication_role = replica; ${q}`).split("\n").filter(Boolean).pop() ?? ""; }
  catch (e) { throw new Error(`seed ${what}: ${String((e as { stderr?: unknown }).stderr ?? e)}`, { cause: e }); }
};

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 900)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { caseSideExporter } = await import("../api/src/case-export/exporter.ts");

type Item = Record<string, unknown>;
const db = new Db();
try {
  await seedSampleFirms(new (await import("@prisma/client")).PrismaClient({ adapter: new (await import("@prisma/adapter-pg")).PrismaPg({ connectionString: urlOf(DB) }) }));
  const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM_B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const KEY = new Map([[FIRM_A, "sample-firm"], [FIRM_B, "sample-solo"]]);
  for (const f of [FIRM_A, FIRM_B]) sql(`insert into fo_sales_setup (firm_id) values ('${f}') on conflict do nothing`);
  const person = (firm: string, given: string) => sql(`insert into fo_person (firm_id, given_names, family_name, created_by, updated_at) values ('${firm}', '${given}', 'Sample', 'seed:csx1', now()) returning id`).split("\n")[0];
  const run = <T>(firm: string, fn: (tx: never) => Promise<T>) => withFirm(firm, () => db.$transaction((tx) => fn(tx as never))) as Promise<T>;
  const uuid = () => crypto.randomUUID();
  const W = uuid(), COMB = uuid();
  seed("combination", `insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${COMB}', '${W}', gen_random_uuid(), 'csx1.sample', 'Study permit (Sample)', '[]', 'seed:csx1')`);
  let clientNo = 0, caseNo = 0;

  /** One client of the case side for the front-office person `p`, with `cases` cases; each case has the client as its
   *  principal (rows carrying `m`) and a spouse (rows carrying `spouse`). Returns the client id. */
  const caseRows = (firm: string, p: string, m: string, spouse: string, cases: number) => {
    const fk = KEY.get(firm)!, client = uuid();
    seed("client", `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${client}', '${W}', '${fk}', '${firm}', ${++clientNo}, '${m} client', 'PERSON', '${p}', 'seed:csx1')`);
    for (let n = 0; n < cases; n++) {
      const c = uuid(), me = uuid(), meSub = uuid(), sp = uuid(), spSub = uuid(), stage = uuid();
      seed("case", `insert into runtime_case (id, workspace_id, combination_id, case_number, reference, client_actor_id, created_by, firm_key, firm_id, client_id) values ('${c}', '${W}', '${COMB}', 'C-2026-${String(++caseNo).padStart(5, "0")}', '${m} ref ${n}', 'user-P', 'seed:csx1', '${fk}', '${firm}', '${client}')`);
      seed("parties", `insert into party (id, workspace_id, firm_id) values ('${me}', '${W}', '${firm}'), ('${sp}', '${W}', '${firm}')`);
      seed("subjects", `insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${meSub}', '${W}', '${me}', 'principal', '${m} principal'), ('${spSub}', '${W}', '${sp}', 'spouse_or_partner', '${spouse} spouse')`);
      seed("participants", `insert into case_participant (id, firm_id, workspace_id, case_id, subject_id, role, "order") values (gen_random_uuid(), '${firm}', '${W}', '${c}', '${meSub}', 'principal', 1), (gen_random_uuid(), '${firm}', '${W}', '${c}', '${spSub}', 'spouse_or_partner', 2)`);
      seed("relationship", `insert into party_relationship (id, workspace_id, from_party_id, to_party_id, firm_id, relationship_type) values (gen_random_uuid(), '${W}', '${me}', '${sp}', '${firm}', 'spouse')`);
      const now = uuid();
      seed("answers", `insert into client_canonical_answer (id, workspace_id, party_id, subject_id, canonical_field_id, canonical_field_key, value_json, status, source_json) values
        ('${now}', '${W}', '${me}', '${meSub}', gen_random_uuid(), 'person.family_name', '"${m} answer"', 'DECLARED', '{}'),
        (gen_random_uuid(), '${W}', '${sp}', '${spSub}', gen_random_uuid(), 'person.family_name', '"${spouse} answer"', 'DECLARED', '{}')`);
      seed("earlier answer", `insert into client_canonical_answer (id, workspace_id, party_id, subject_id, canonical_field_id, canonical_field_key, value_json, status, superseded_by_id, source_json) values
        (gen_random_uuid(), '${W}', '${me}', '${meSub}', gen_random_uuid(), 'person.family_name', '"${m} earlier"', 'DECLARED', '${now}', '{}')`);
      seed("fact rows", `insert into client_fact_record (id, workspace_id, subject_id, group_key, row_key, "order", tombstone, source_json) values
        (gen_random_uuid(), '${W}', '${meSub}', 'history.addresses', gen_random_uuid(), 1, true, '{"note":"${m} removed"}'),
        (gen_random_uuid(), '${W}', '${spSub}', 'history.addresses', gen_random_uuid(), 1, false, '{"note":"${spouse} row"}')`);
      const doc = (sub: string, name: string, state: string | null, type: string) => {
        const key = `cases/${uuid()}.pdf`;
        seed("document", `insert into case_document (id, workspace_id, subject_id, document_type, file_name, media_type, size_bytes, sha256, firm_id, storage_key, uploaded_by) values (gen_random_uuid(), '${W}', '${sub}', '${type}', '${name}', 'application/pdf', 10, repeat('a', 64), '${firm}', '${key}', 'seed:csx1')`);
        if (state) seed("file", `insert into plat_file (id, firm_id, key, door, sha256, size_bytes, media_type, scan_state, scanned_at) values (gen_random_uuid(), '${firm}', '${key}', 'STAFF', repeat('b', 64), 10, 'application/pdf', '${state}', now())`);
        return key;
      };
      doc(meSub, `${m} clean.pdf`, "CLEAN", "passport"); doc(meSub, `${m} infected.pdf`, "QUARANTINED", "birth_certificate"); doc(spSub, `${spouse} passport.pdf`, "CLEAN", "passport");
      seed("task", `insert into case_task (id, firm_id, workspace_id, case_id, kind, words, state, created_by, stage_id) values (gen_random_uuid(), '${firm}', '${W}', '${c}', 'after_filing_change', '${m} task', 'open', 'seed:csx1', '${stage}')`);
      seed("note", `insert into case_note (firm_id, workspace_id, case_id, note_key, version, text, author, by_actor) values ('${firm}', '${W}', '${c}', gen_random_uuid(), 1, '${m} note', 'staff:seed', 'staff:seed')`);
      const myFiling = uuid(), spFiling = uuid();
      seed("filing", `insert into filing (id, firm_id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, application_number, stage_id) values ('${myFiling}', '${firm}', '${W}', '${c}', gen_random_uuid(), '${meSub}', 'csx1.sample', 'files_own', '${m.slice(0, 30)}', '${stage}')`);
      seed("spouse filing", `insert into filing (id, firm_id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, application_number, stage_id) values ('${spFiling}', '${firm}', '${W}', '${c}', gen_random_uuid(), '${spSub}', 'csx1.sample', 'files_own', '${spouse.slice(0, 30)}', '${stage}')`);
      // QA review (R1.34 round 1): a task and a refusal on the spouse's own filing are the spouse's, not the person's; a decision on
      // the person's own filing and a case-level task (no filing) are the person's.
      seed("spouse filing task", `insert into case_task (id, firm_id, workspace_id, case_id, kind, words, state, created_by, stage_id, filing_id) values (gen_random_uuid(), '${firm}', '${W}', '${c}', 'after_filing_change', '${spouse} filing task', 'open', 'seed:csx1', '${stage}', '${spFiling}')`);
      seed("decisions", `insert into case_decision (id, firm_id, case_id, filing_id, kind, outcome, decided_on, note, recorded_by) values
        (gen_random_uuid(), '${firm}', '${c}', '${spFiling}', 'DECISION', 'REFUSED', current_date, '${spouse} refusal', 'staff:seed'),
        (gen_random_uuid(), '${firm}', '${c}', '${myFiling}', 'DECISION', 'APPROVED', current_date, '${m} approval', 'staff:seed')`);
    }
    return client;
  };

  let seen: ExportSection[] = [];
  for (const c of exporterCases(async () => ({
    exporter: caseSideExporter as never,
    run,
    async seed() {
      const k = uuid().slice(0, 8), me = person(FIRM_A, `C${k}`), old = person(FIRM_A, `D${k}`), fam = person(FIRM_A, `E${k}`), there = person(FIRM_B, `F${k}`);
      caseRows(FIRM_A, me, `Own${k}`, `Family${k}`, 2); caseRows(FIRM_A, old, `Merged${k}`, `Family${k}`, 1); caseRows(FIRM_A, fam, `Family${k}`, `Family${k}`, 1);
      caseRows(FIRM_B, there, `Elsewhere${k}`, `Elsewhere${k}`, 1);
      sql(`update fo_person set merged_into_id = '${me}', merged_at = now() where id = '${old}'`);
      seen = checkAnswer(caseSideExporter, await run(FIRM_A, (tx) => caseSideExporter.sections(tx, { firmId: FIRM_A, personId: me, records: [me, old] })));
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `Own${k}`, deletedMarker: null, mergedMarker: `Merged${k}`, familyMarker: `Family${k}`, otherFirmMarker: `Elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`CS-X1 exporterCases case-side: ${c.name}`, true); } catch (e) { ok(`CS-X1 exporterCases case-side: ${c.name}`, false, String((e as Error).message)); } }

  const sec = (n: string) => (seen.find((x) => x.name === n)?.items ?? []) as Item[];
  const text = JSON.stringify(seen);
  ok("CS-X1 pass: a client with two cases gets both in the package (and the merged record's client its one): 2 clients, 3 cases, each with its combination",
    sec("clients").length === 2 && sec("cases").length === 3 && sec("cases").every((c) => (c.combination as Item | null)?.label === "Study permit (Sample)"), seen.map((x) => [x.name, x.items.length]));
  ok("CS-X1 fail: a spouse on the same case is never in it (no spouse subject, answer, row, document or filing; the family link names the other party by id only)",
    !/Family[0-9a-f]{8}/.test(text) && !text.includes("spouse_or_partner") && sec("filings").length === 3 && sec("documents").length === 6
      && sec("family-links").length === 3 && sec("family-links").every((l) => typeof l.otherPartyId === "string" && Object.keys(l).length === 5), { filings: sec("filings").length, documents: sec("documents").length, links: sec("family-links") });
  const answers = sec("answers"), removed = answers.filter((a) => a.removed === true);
  ok("CS-X1 pass: a removed answer row is in it and marked removed; the earlier answer is in it as history (current false); nothing is marked deleted",
    removed.length === 3 && removed.every((r) => r.kind === "group-row") && answers.filter((a) => a.kind === "answer" && a.current === false).length === 3
      && answers.every((a) => !("deleted" in a)), answers.map((a) => [a.kind, a.current, a.removed]));
  const docs = sec("documents"), infected = docs.filter((d) => String(d.fileName).includes("infected")), clean = docs.filter((d) => String(d.fileName).includes("clean"));
  ok("CS-X1 pass/fail: an infected file is listed and not attached (no file reference at all); a clean file is attached as its file-store reference with its hash",
    infected.length === 3 && infected.every((d) => d.attached === false && d.file === null && d.scanState === "QUARANTINED" && !("storageKey" in d))
      && clean.length === 3 && clean.every((d) => d.attached === true && typeof (d.file as Item)?.key === "string" && (d.file as Item).sha256 === "b".repeat(64)), docs);
  ok("CS-X1 pass: the person's tasks and case notes on their cases are in it; a filing's record never carries filed_facts",
    sec("tasks").length === 3 && sec("notes").length === 3 && !text.includes("filedFacts"), [sec("tasks").length, sec("notes").length]);
  const decisions = sec("cases").flatMap((c) => (c.decisions as Item[] | undefined) ?? []);
  ok("CS-X1 fail (review R1.34 round 1): a decision or task on the spouse's own filing is never in it; the decision on the person's own filing is",
    decisions.length === 3 && decisions.every((d) => d.outcome === "APPROVED") && sec("tasks").every((t) => t.filingId === null), { decisions, tasks: sec("tasks").map((t) => t.filingId) });
  // Break R1.34 (finding 1, the Blocker): Make principal (C6.13) swaps the roles in place; the client stays the same person
  // (engine/runtime/filing-changes.ts clientPersonOf), so their package keeps their own answers, documents and filing.
  const sk = uuid().slice(0, 8), swapper = person(FIRM_A, `G${sk}`), swapClient = caseRows(FIRM_A, swapper, `Swap${sk}`, `Mate${sk}`, 1);
  const [mine, mate, swapCase, swapW] = sql(`select string_agg(cp.subject_id::text, ',' order by cp."order") || ',' || min(c.id::text) || ',' || min(c.workspace_id::text) from case_participant cp join runtime_case c on c.id = cp.case_id where c.client_id = '${swapClient}'`).split(",");
  seed("make principal", `update case_participant set role = 'spouse_or_partner' where subject_id = '${mine}'; update case_participant set role = 'principal' where subject_id = '${mate}';
    insert into filing_change (id, workspace_id, case_id, kind, subject_id, other_subject_id, roles_before, roles_after, reason, changed_by, firm_id) values (gen_random_uuid(), '${swapW}', '${swapCase}', 'make_principal', '${mate}', '${mine}', '{}', '{}', 'Sample swap', 'staff:seed', '${FIRM_A}')`);
  const swapped = checkAnswer(caseSideExporter, await run(FIRM_A, (tx) => caseSideExporter.sections(tx, { firmId: FIRM_A, personId: swapper, records: [swapper] })));
  const swapText = JSON.stringify(swapped), part = (n: string) => (swapped.find((x) => x.name === n)?.items ?? []) as Item[];
  ok("CS-X1 fail (break R1.34 finding 1): after Make principal swapped the roles, the client's package still holds their own answers, documents, filing and decision, and none of the new principal's",
    !swapText.includes(`Mate${sk}`) && swapText.includes(`Swap${sk} answer`) && part("documents").length === 2 && part("filings").length === 1
      && part("cases").flatMap((c) => (c.decisions as Item[]) ?? []).length === 1, swapped.map((x) => [x.name, x.items.length]));
  // CS-W3 census (Lead 18 on #4936): every case-table read is firm-scoped, not by case id alone. Rows stamped with firm B but
  // naming firm A's case are firm B's and never reach firm A's package. The database already refuses such a row on the
  // tables whose firm triggers always run (case_task, case_decision, case_milestone, case_participant, case_stage,
  // party_relationship: "a case_task row's firm must be its runtime_case row's firm"); the filing tables' triggers are
  // skipped with replication off, so a filing and a Make principal (which would turn the client into the spouse) are planted.
  const wk = uuid().slice(0, 8), walled = person(FIRM_A, `H${wk}`), wallClient = caseRows(FIRM_A, walled, `WallOwn${wk}`, `WallMate${wk}`, 1);
  const [wMine, wMate, wCase, wW] = sql(`select string_agg(cp.subject_id::text, ',' order by cp."order") || ',' || min(c.id::text) || ',' || min(c.workspace_id::text) from case_participant cp join runtime_case c on c.id = cp.case_id where c.client_id = '${wallClient}'`).split(",");
  seed("firm B rows on firm A's case", `insert into filing (id, firm_id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, application_number, stage_id) values (gen_random_uuid(), '${FIRM_B}', '${wW}', '${wCase}', gen_random_uuid(), '${wMine}', 'csx1.sample', 'files_own', 'Bfirm${wk}', gen_random_uuid());
    insert into filing_change (id, workspace_id, case_id, kind, subject_id, other_subject_id, roles_before, roles_after, reason, changed_by, firm_id, changed_at) values (gen_random_uuid(), '${wW}', '${wCase}', 'make_principal', '${wMine}', '${wMate}', '{}', '{}', 'Bfirm${wk}', 'staff:seed', '${FIRM_B}', now() - interval '1 day')`);
  const wallText = JSON.stringify(checkAnswer(caseSideExporter, await run(FIRM_A, (tx) => caseSideExporter.sections(tx, { firmId: FIRM_A, personId: walled, records: [walled] }))));
  ok("CS-X1 fail (CS-W3 census, Lead 18 on #4936): rows of firm B naming firm A's case (a filing, a Make principal) are never in firm A's package; the client's own answers still are",
    !wallText.includes(`Bfirm${wk}`) && !wallText.includes(`WallMate${wk}`) && wallText.includes(`WallOwn${wk} answer`), wallText.slice(0, 1500));
  // Break R1.34 round 2 (R2-1): a Make principal on one of the person's cases naming the spouse on their other case never
  // turns that spouse into the client (the client is matched per case).
  const xk = uuid().slice(0, 8), twoCases = person(FIRM_A, `J${xk}`), xClient = caseRows(FIRM_A, twoCases, `CrossOwn${xk}`, `CrossMate${xk}`, 2);
  const xRows = sql(`select string_agg(c.id::text || ':' || c.workspace_id::text || ':' || cp.subject_id::text || ':' || cp.role, ',' order by c.case_number, cp."order") from case_participant cp join runtime_case c on c.id = cp.case_id where c.client_id = '${xClient}'`).split(",").map((r) => r.split(":"));
  const [[xCase, xW]] = xRows, otherMate = xRows.find((r) => r[0] !== xCase && r[3] === "spouse_or_partner")![2];
  seed("cross-case make principal", `insert into filing_change (id, workspace_id, case_id, kind, subject_id, other_subject_id, roles_before, roles_after, reason, changed_by, firm_id) values (gen_random_uuid(), '${xW}', '${xCase}', 'make_principal', '${otherMate}', '${otherMate}', '{}', '{}', 'Sample stray', 'staff:seed', '${FIRM_A}')`);
  const crossText = JSON.stringify(checkAnswer(caseSideExporter, await run(FIRM_A, (tx) => caseSideExporter.sections(tx, { firmId: FIRM_A, personId: twoCases, records: [twoCases] }))));
  ok("CS-X1 fail (break R1.34 round 2, R2-1): a Make principal on one case naming the spouse of the person's other case never brings that spouse in",
    !crossText.includes(`CrossMate${xk}`), crossText.slice(0, 800));
  const nobody = person(FIRM_A, "NoCase");
  const empty = checkAnswer(caseSideExporter, await run(FIRM_A, (tx) => caseSideExporter.sections(tx, { firmId: FIRM_A, personId: nobody, records: [nobody] })));
  ok("CS-X1 pass: a party with no case-side client gets every case section, empty, not an error",
    empty.length === caseSideExporter.declares.length && empty.every((x) => x.items.length === 0), empty);
  const bView = checkAnswer(caseSideExporter, await run(FIRM_B, (tx) => caseSideExporter.sections(tx, { firmId: FIRM_B, personId: (sec("clients")[0]?.foPersonId as string) ?? nobody, records: [(sec("clients")[0]?.foPersonId as string) ?? nobody] })));
  ok("CS-X1 fail: firm A's person asked for in firm B's scope gets nothing of firm A's cases",
    bView.every((x) => x.items.length === 0), bView.map((x) => [x.name, x.items.length]));
} finally {
  await db.$disconnect().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
