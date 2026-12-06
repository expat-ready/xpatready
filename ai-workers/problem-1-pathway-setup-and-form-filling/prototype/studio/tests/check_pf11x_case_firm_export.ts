// PF-11x (PF-11's "the case side registers its own"; map row 22; SA-2-33, AG-16-20; walls P-607): the case side's sections
// of the firm's full data download, on a scratch database, read as the app through PgFirmExport (withFirm, read-only
// transaction) and packed by PF-11's buildPackage. Each line a pass and a fail:
// * firm A's zip lists its cases, forms and documents (case-side/cases.csv, forms.csv, documents.csv, the clean file);
// * a firm B case planted in the copy never appears in firm A's zip (no entry holds its marker), and B's own zip has it;
// * a quarantined document is listed, not attached; a firm B CLEAN file under firm A's document key is never attached;
// * the feature file registers the module on PgFirmExport (a second registration is refused);
// * every firm or case-linked table of the case side's area files is exported or left out with a reason (a new table cannot slip by).
// Rows are written with the database's triggers off (replica role), as the exporter only reads them. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf11x_case_firm_export.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import PizZip from "pizzip";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf11x_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const seed = (what: string, q: string) => {
  try { return sql(`set session_replication_role = replica; ${q}`); }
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
const { PgFirmExport } = await import("../api/src/platform/firm-export/registry.ts");
const { buildPackage } = await import("../api/src/platform/firm-export/package.ts");
const { CASE_FIRM_MODULE, CASE_TABLES, CASE_LEFT_OUT, CASE_AREA_FILES, VIA_CASE, caseFirmSections } = await import("../api/src/case-export/firm-sections.ts");
const feature = (await import("../api/src/features/case-firm-export.ts")).default;

const db = new Db();
try {
  await seedSampleFirms(new (await import("@prisma/client")).PrismaClient({ adapter: new (await import("@prisma/adapter-pg")).PrismaPg({ connectionString: urlOf(DB) }) }));
  const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM_B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const KEY = new Map([[FIRM_A, "sample-firm"], [FIRM_B, "sample-solo"]]);
  for (const f of [FIRM_A, FIRM_B]) sql(`insert into fo_sales_setup (firm_id) values ('${f}') on conflict do nothing`);
  const uuid = () => crypto.randomUUID();
  const W = uuid(), COMB = uuid();
  seed("combination", `insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${COMB}', '${W}', gen_random_uuid(), 'pf11x.sample', 'Study permit (Sample)', '[]', 'seed:pf11x')`);
  let clientNo = 0, caseNo = 0;

  /** One case of `firm` carrying `m` in its reference, client, answer, filing, form, document names and note. Returns the
   *  document's storage key. `fileState` is the plat_file scan state of its document (null: never scanned). */
  const caseOf = (firm: string, m: string, fileState: string | null, docName = `${m}.pdf`) => {
    const fk = KEY.get(firm)!, client = uuid(), c = uuid(), party = uuid(), sub = uuid(), doc = uuid(), rev = uuid(), rv = uuid(), stage = uuid(), filing = uuid(), snap = uuid(), key = `cases/${uuid()}.pdf`;
    const person = sql(`insert into fo_person (firm_id, given_names, family_name, created_by, updated_at) values ('${firm}', '${m}', 'Sample', 'seed:pf11x', now()) returning id`).split("\n")[0];
    seed("client", `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${client}', '${W}', '${fk}', '${firm}', ${++clientNo}, '${m} client', 'PERSON', '${person}', 'seed:pf11x')`);
    seed("case", `insert into runtime_case (id, workspace_id, combination_id, case_number, reference, client_actor_id, created_by, firm_key, firm_id, client_id) values ('${c}', '${W}', '${COMB}', 'C-2026-${String(++caseNo).padStart(5, "0")}', '${m} ref', 'user-P', 'seed:pf11x', '${fk}', '${firm}', '${client}')`);
    seed("party", `insert into party (id, workspace_id, firm_id) values ('${party}', '${W}', '${firm}')`);
    seed("subject", `insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) values ('${sub}', '${W}', '${party}', 'principal', '${m} principal', '${firm}')`);
    seed("participant", `insert into case_participant (id, firm_id, workspace_id, case_id, subject_id, role, "order") values (gen_random_uuid(), '${firm}', '${W}', '${c}', '${sub}', 'principal', 1)`);
    seed("answer", `insert into client_canonical_answer (id, workspace_id, party_id, subject_id, canonical_field_id, canonical_field_key, value_json, status, source_json, firm_id) values (gen_random_uuid(), '${W}', '${party}', '${sub}', gen_random_uuid(), 'person.family_name', '"${m} answer"', 'DECLARED', '{}', '${firm}')`);
    seed("filing", `insert into filing (id, firm_id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, application_number, stage_id) values ('${filing}', '${firm}', '${W}', '${c}', gen_random_uuid(), '${sub}', 'pf11x.sample', 'files_own', '${m.slice(0, 30)}', '${stage}')`);
    seed("filing item", `insert into filing_item (id, firm_id, workspace_id, case_id, filing_id, kind, item_key, form_key, subject_id) values (gen_random_uuid(), '${firm}', '${W}', '${c}', '${filing}', 'form', 'IMM-${m}', 'IMM-${m}', '${sub}')`);
    seed("snapshot", `insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json, firm_id) values ('${snap}', '${W}', '${c}', '${sub}', 'IMM-${m}', repeat('d', 64), '{}', '${firm}')`);
    seed("form", `insert into form_instance (id, workspace_id, case_id, subject_id, form_number, config_release_id, snapshot_id, status, path, created_by, firm_id) values (gen_random_uuid(), '${W}', '${c}', '${sub}', 'IMM-${m}', gen_random_uuid(), '${snap}', 'GENERATED', '/srv/disk/${m}.pdf', 'seed:pf11x', '${firm}')`);
    seed("document", `insert into case_document (id, workspace_id, subject_id, document_type, file_name, media_type, size_bytes, sha256, firm_id, storage_key, path, uploaded_by) values ('${doc}', '${W}', '${sub}', 'passport', '${docName}', 'application/pdf', 10, repeat('a', 64), '${firm}', '${key}', '/srv/disk/${m}-doc.pdf', 'seed:pf11x')`);
    if (fileState) seed("file", `insert into plat_file (id, firm_id, key, door, sha256, size_bytes, media_type, scan_state, scanned_at) values (gen_random_uuid(), '${firm}', '${key}', 'STAFF', repeat('b', 64), 10, 'application/pdf', '${fileState}', now())`);
    // The four case-linked tables with no firm column (review r1 I1): each row carries `m`, so a stray one shows in the zip.
    seed("checklist", `insert into checklist_line (id, workspace_id, case_id, subject_id, document_type, lineage, state, providers, stage_id) values (gen_random_uuid(), '${W}', '${c}', '${sub}', 'passport-${m}', 'checklist', 'requested', '{}', '${stage}')`);
    seed("document read", `insert into document_review (id, workspace_id, case_id, subject_id, document_id, reader, unreadable, read_by) values ('${rev}', '${W}', '${c}', '${sub}', '${doc}', 'mrz', '["${m} unreadable"]', 'staff:seed')`);
    seed("read value", `insert into read_value (id, workspace_id, case_id, review_id, document_id, subject_id, fact, value_json, page, reader, confidence, review, checked, state) values ('${rv}', '${W}', '${c}', '${rev}', '${doc}', '${sub}', 'person.family_name', '"${m} read"', 1, 'mrz', 0.9, 'expanded', false, 'proposed')`);
    seed("answer check", `insert into answer_check (id, workspace_id, case_id, subject_id, fact, read_value_id, document_id, answer_id, typed_value_json, document_value_json, state, opened_by) values (gen_random_uuid(), '${W}', '${c}', '${sub}', 'person.family_name', '${rv}', '${doc}', gen_random_uuid(), '"${m} typed"', '"${m} on document"', 'open', 'staff:seed')`);
    seed("note", `insert into case_note (firm_id, workspace_id, case_id, note_key, version, text, author, by_actor) values ('${firm}', '${W}', '${c}', gen_random_uuid(), 1, '${m} note', 'staff:seed', 'staff:seed')`);
    return key;
  };
  caseOf(FIRM_A, "OwnCaseA", "CLEAN");
  caseOf(FIRM_A, "QuarantinedA", "QUARANTINED");
  const sharedKey = caseOf(FIRM_A, "StolenKeyA", null);
  caseOf(FIRM_B, "PlantedB", "CLEAN");
  caseOf(FIRM_A, "NamelessA", "CLEAN", "");
  caseOf(FIRM_A, "ScriptA", "CLEAN", "паспорт.pdf");
  // A firm B CLEAN file under firm A's document key: the file wall must still hold (the scan is read in firm A only).
  seed("firm B file under A's key", `insert into plat_file (id, firm_id, key, door, sha256, size_bytes, media_type, scan_state, scanned_at) values (gen_random_uuid(), '${FIRM_B}', '${sharedKey}', 'STAFF', repeat('c', 64), 10, 'application/pdf', 'CLEAN', now())`);

  const port = new PgFirmExport(db);
  const provider = (feature.providers as { useFactory: (p: unknown) => unknown }[])[0];
  ok("PF-11x pass: the feature file registers the case side on PgFirmExport", provider.useFactory(port) === true && port.modules().includes(CASE_FIRM_MODULE), port.modules());
  let twice = false; try { provider.useFactory(port); } catch { twice = true; }
  ok("PF-11x fail: a second registration of the case side is refused", twice);

  const zipOf = async (firm: string) => {
    const pkg = await buildPackage({ title: "t", madeAt: new Date(), modules: await port.collect(firm), file: async () => new TextEncoder().encode("%PDF sample"), cap: 50_000_000 });
    const zip = new PizZip(pkg.bytes);
    return { names: Object.keys(zip.files), text: (n: string) => zip.file(n)?.asText() ?? "", all: Object.values(zip.files).filter((f) => !f.dir).map((f) => `${f.name}\n${f.asText()}`).join("\n") };
  };
  const A = await zipOf(FIRM_A), B = await zipOf(FIRM_B);
  const every = [...CASE_TABLES.cases, ...CASE_TABLES.forms, ...CASE_TABLES.documents].map((t) => `${CASE_FIRM_MODULE}/${t[0]}.csv`);
  ok("PF-11x pass: firm A's zip has every case-side section file", every.every((n) => A.names.includes(n)), every.filter((n) => !A.names.includes(n)));
  ok("PF-11x pass: firm A's zip lists its cases (cases.csv holds its case, clients.csv its client, case-notes.csv its note)", A.text("case-side/cases.csv").includes("OwnCaseA ref") && A.text("case-side/clients.csv").includes("OwnCaseA client") && A.text("case-side/case-notes.csv").includes("OwnCaseA note"));
  ok("PF-11x pass: firm A's zip lists its forms (forms.csv, filing-items.csv, answers.csv)", A.text("case-side/forms.csv").includes("IMM-OwnCaseA") && A.text("case-side/filing-items.csv").includes("IMM-OwnCaseA") && A.text("case-side/answers.csv").includes("OwnCaseA answer"));
  ok("PF-11x pass (review r1 I1): firm A's zip lists its checklist, document reads, read values and answer checks", A.text("case-side/checklist.csv").includes("passport-OwnCaseA") && A.text("case-side/document-reads.csv").includes("OwnCaseA unreadable") && A.text("case-side/document-read-values.csv").includes("OwnCaseA read") && A.text("case-side/answer-checks.csv").includes("OwnCaseA typed"));
  ok("PF-11x pass: firm A's zip lists its documents (documents.csv) and attaches the clean one", A.text("case-side/documents.csv").includes("OwnCaseA.pdf") && A.names.some((n) => /^case-side\/files\/document-.*-OwnCaseA\.pdf$/.test(n)), A.names.filter((n) => n.includes("files/")));
  ok("PF-11x fail: a firm B case planted in the copy never appears in firm A's zip (no entry holds its marker)", !A.all.includes("PlantedB"), A.names.filter((n) => A.text(n).includes("PlantedB")));
  ok("PF-11x pass: firm B's own zip holds its case, never firm A's", B.text("case-side/cases.csv").includes("PlantedB ref") && !B.all.includes("OwnCaseA"));
  ok("PF-11x pass (break r1 minor): an empty or non-Latin document name still comes out with its extension, documents.csv keeps the real name", A.names.filter((n) => /^case-side\/files\/document-[0-9a-f-]{36}(-_+)?\.pdf$/.test(n)).length === 2 && A.text("case-side/documents.csv").includes("паспорт.pdf"), A.names.filter((n) => n.includes("files/")));
  ok("PF-11x fail: a quarantined document is listed in documents.csv and never attached", A.text("case-side/documents.csv").includes("QuarantinedA.pdf") && !A.names.some((n) => n.includes("QuarantinedA")));
  ok("PF-11x fail: firm B's CLEAN file under firm A's document key is never attached to firm A's zip", A.text("case-side/documents.csv").includes("StolenKeyA.pdf") && !A.names.some((n) => n.includes("StolenKeyA")));
  ok("PF-11x fail: a server disk path is never in the zip", !A.all.includes("/srv/disk/"));
  ok("PF-11x pass: every case-side row of firm A's zip names firm A in its firm_id (checkModuleExport passed it)", (await port.collect(FIRM_A)).find((m) => m.module === CASE_FIRM_MODULE)!.sections.every((s) => { const i = s.columns.findIndex((c) => c.key === "firm_id"); return i < 0 || s.rows.every((r) => r[i] === FIRM_A); }));

  // The exporter alone, with no firm scope set (no withFirm; the case tables' RLS is CS-W3/CS-W4's): its own reads name the
  // exporting firm, so even then firm A's sections hold firm A's rows only, and firm B's marker is nowhere.
  const viaCaseKeys = new Set(CASE_TABLES.documents.filter((t) => VIA_CASE.has(t[2])).map((t) => t[0]));
  const bare = await db.$transaction((tx) => caseFirmSections(FIRM_A, tx as never));
  ok("PF-11x fail: with no firm scope set, the exporter's own reads still return firm A's rows only", bare.sections.every((s) => { const i = s.columns.findIndex((c) => c.key === "firm_id"); return i >= 0 ? s.rows.every((r) => r[i] === FIRM_A) : viaCaseKeys.has(s.key) && s.rows.length === 5; }) && !JSON.stringify(bare).includes("PlantedB") && bare.sections.find((s) => s.key === "cases")!.rows.length === 5, bare.sections.map((s) => [s.key, s.rows.length]));
  ok("PF-11x fail: with no firm scope set, firm B's CLEAN file under firm A's key is still never attached", !(bare.files ?? []).some((f) => f.name.includes("StolenKeyA")), bare.files);
  // Coverage: every firm or case-linked table of the case side's area files is exported or left out with a reason.
  const tables = new Set([...CASE_TABLES.cases, ...CASE_TABLES.forms, ...CASE_TABLES.documents].map((t) => t[2]));
  const firmModels = CASE_AREA_FILES.flatMap((f) => [...readFileSync(join(STUDIO, "prisma", "schema", `${f}.prisma`), "utf8").matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].filter((m) => /^\s+(firmId|caseId)\s/m.test(m[2])).map((m) => m[1]));
  const missed = firmModels.filter((m) => !tables.has(m) && !(m in CASE_LEFT_OUT));
  ok("PF-11x pass: every firm or case-linked table of the case side's area files is exported or left out with its reason", missed.length === 0 && firmModels.length > 20, missed);
  ok("PF-11x fail: the left-out list names only real firm tables of those files", Object.keys(CASE_LEFT_OUT).every((m) => firmModels.includes(m)), Object.keys(CASE_LEFT_OUT).filter((m) => !firmModels.includes(m)));
} finally {
  await db.$disconnect().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
