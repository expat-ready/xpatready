// CS-W2 part answers (Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 4; contract v0.1 §8 steps 2,
// 2a, conditions 1 and 3; P-575, P-588 (4)): the platform firm on the eight tables of answers.prisma. Each named case has a
// pass and a fail.
//   1. a scratch database: every migration before 20261205014100_shared__csw2_answers_firm_id, two Sample firms, a case of
//      each (party, subject, stage, filing, item, two snapshots, a form copy, its validated copy, a portal section, an
//      answer and the answer superseding it, a group row, a "none apply"), and a party with no firm with one subject and
//      one answer; then the migration and every later one before CS-W4 part 2 (its walls refuse that party's answer, see
//      the last line of this scratch). DW4.1 (backfill, required on the case side, empty under a
//      party with no firm), DW4.2 (fill), DW4.3 (each composite key, the fixed firm), DW4.4 (names, INVOKER, ALWAYS, the
//      freeze guards). A second scratch database: a firm A portal section on firm B's item stops the migration with words.
//   2. the isolated copy this suite runs on: W4, a case opened through the API, a date of birth answered and a form copy
//      generated (unchanged): every row of the eight tables carries its case's firm.
// Releases Visitor visa on the copy when missing (tests/runtime/setup_visitor_visa.ts, then acceptance/lib/setup_vv_m3.ts).
// `migrate diff` empty is check_prisma_schema.ts's (M). No model call (US$0).
//   zsh studio/tools/isolated.sh rt_csw2a 4433 start && tsx studio/tests/check_csw2_answers.ts 4433 xr_studio_rt_csw2a
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { answer, generateCopy, needVisitorVisa, openCase, sql as copySql } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), NEW = "20261205014100_shared__csw2_answers_firm_id";
const WALLS_2 = "20261207100000_shared__csw4_case_walls_2";
const BIN = "/opt/homebrew/opt/postgresql@18/bin", HOST = "127.0.0.1:54329", pg = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SHA = "0".repeat(64);
const CASE_SIDE = ["answer_snapshot", "form_instance", "entered_section", "validated_copy"];
const PARTY_SIDE = ["answer_subject", "client_canonical_answer", "client_fact_record", "client_group_answer"];
const TABLES = [...CASE_SIDE, ...PARTY_SIDE];
const [W, CMB, F1, F2, REL, CF, P0, S0, A0] = [u(1), u(2), u(3), u(4), u(5), u(6), u(7), u(8), u(9)];

function scratch(name: string) {
  const DB = `xr_studio_csw2a_${name}_${process.pid}`, url = (user = "xr_studio") => `postgresql://${user}@${HOST}/${DB}`;
  const psql = (args: string[], user?: string) => execFileSync(join(BIN, "psql"), [url(user), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const sql = (q: string, user?: string) => psql(["-Atc", q], user);
  const err = (q: string, user?: string) => { try { sql(q, user); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
  const file = (f: string) => psql(["-f", f]);
  execFileSync(join(BIN, "dropdb"), [...pg, "--if-exists", "--force", DB]);
  execFileSync(join(BIN, "createdb"), [...pg, DB]);
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
  for (const d of all.filter((x) => x < NEW)) file(join(MIG, d, "migration.sql"));
  // CS-W4 part 2 walls client_canonical_answer and refuses, by design (Lead 44 on #5534), a row with no firm: this scratch
  // keeps one on purpose (DW4.1, the answer under the party with no firm), so it stops before that migration and proves the
  // refusal instead (its last line, Lead 46 on #5534).
  return { sql, err, file, drop: () => execFileSync(join(BIN, "dropdb"), [...pg, "--if-exists", "--force", DB]), rest: () => { for (const d of all.filter((x) => x > NEW && x < WALLS_2)) file(join(MIG, d, "migration.sql")); } };
}

const ids = (n: number) => ({ K: u(10 + n), ST: u(20 + n), G: u(30 + n), FL: u(40 + n), IT: u(50 + n), P: u(60 + n), APP: u(70 + n), S: u(80 + n),
  SN: u(90 + n), SN2: u(100 + n), FI: u(110 + n), VC: u(120 + n), ES: u(130 + n), CA: u(140 + n), CA2: u(150 + n), FR: u(160 + n), GA: u(170 + n) });
const answerRow = (id: string, party: string, subject: string, firm = "", key = `f.${id.slice(-3)}`, sup = "") =>
  `insert into client_canonical_answer (id, workspace_id, party_id, subject_id, canonical_field_id, canonical_field_key, value_json, status, source_json${firm ? ", firm_id" : ""}${sup ? ", superseded_by_id" : ""}) values ('${id}', '${W}', '${party}', '${subject}', '${CF}', '${key}', '"1990-01-01"', 'DECLARED', '{}'${firm ? `, '${firm}'` : ""}${sup ? `, '${sup}'` : ""})`;
const caseRows = (n: number, key: string, firm: string) => {
  const i = ids(n), f = `'${firm}'`;
  return `
    insert into party (id, workspace_id, firm_id) values ('${i.P}', '${W}', ${f});
    insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id) values ('${i.K}', '${W}', '${CMB}', 'W2A-${n}', 'user-P', 'user-O', '${key}', 'C-2026-0000${n}', ${f});
    insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${i.APP}', '${W}', '${i.P}', 'case', 'The application'), ('${i.S}', '${W}', '${i.P}', 'principal', 'Client ${n}');
    insert into case_stage (id, workspace_id, case_id, firm_key, ord, stage_key, staff_name, client_name, combination_id, state, application_subject_id, started_from, firm_id) values ('${i.ST}', '${W}', '${i.K}', '${key}', 1, 'vv', 'V', 'V', '${CMB}', 'CURRENT', '${i.APP}', 'BEGIN', ${f});
    insert into submission_group (id, workspace_id, case_id, kind, stage_id, firm_id) values ('${i.G}', '${W}', '${i.K}', 'FAMILY', '${i.ST}', ${f});
    insert into filing (id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, stage_id, firm_id) values ('${i.FL}', '${W}', '${i.K}', '${i.G}', '${i.S}', 'vv.single', 'files_own', '${i.ST}', ${f});
    insert into filing_item (id, workspace_id, case_id, filing_id, kind, item_key, subject_id, firm_id) values ('${i.IT}', '${W}', '${i.K}', '${i.FL}', 'form', 'IMM 5257', '${i.S}', ${f});
    insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json) values ('${i.SN}', '${W}', '${i.K}', '${i.S}', 'IMM 5257', '${SHA}', '[]'), ('${i.SN2}', '${W}', '${i.K}', '${i.S}', 'IMM 5257', '${SHA}', '[]');
    insert into form_instance (id, workspace_id, case_id, subject_id, form_number, config_release_id, snapshot_id, status, created_by) values ('${i.FI}', '${W}', '${i.K}', '${i.S}', 'IMM 5257', '${REL}', '${i.SN}', 'GENERATED', 'user-O');
    insert into validated_copy (id, workspace_id, form_instance_id, path, sha256, facts_hash, read_back, read_by) values ('${i.VC}', '${W}', '${i.FI}', 'v.pdf', '${SHA}', '${SHA}', '{}', 'user-O');
    insert into entered_section (id, workspace_id, case_id, item_id, section_key, snapshot_id, entered_by) values ('${i.ES}', '${W}', '${i.K}', '${i.IT}', 'SectionA', '${i.SN2}', 'user-O');
    ${answerRow(i.CA2, i.P, i.S, "", "person.date_of_birth")}; ${answerRow(i.CA, i.P, i.S, "", "person.date_of_birth", i.CA2)};
    insert into client_fact_record (id, workspace_id, subject_id, group_key, row_key, "order", source_json) values ('${i.FR}', '${W}', '${i.S}', 'history', '${i.FR}', 1, '{}');
    insert into client_group_answer (id, workspace_id, subject_id, group_key, none_apply, status, source_json) values ('${i.GA}', '${W}', '${i.S}', 'history', true, 'DECLARED', '{}');`;
};
const seedBase = `set session_replication_role = replica;
  insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('${F1}', 'sample-firm', 'Sample Firm', 'CA', 'a@sample-firm.example.com', now()), ('${F2}', 'sample-solo', 'Sample Solo', 'CA', 'a@sample-solo.example.com', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${W}', 'vv.single', 'Visitor visa', '[]', 't');
  insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis) values ('${REL}', '${W}', '${CMB}', 1, 'RELEASED', '{}', '${SHA}', '{}', 'a', 'b', 'c', 'SAMPLE');
  insert into canonical_field (id, workspace_id, canonical_field_key, version, status, meaning, value_type, data_type, scope, subject_kind, origin, updated_by) values ('${CF}', '${W}', 'person.date_of_birth', 1, 'PUBLISHED', 'Date of birth', 'date', 'DATE', 'CLIENT_LEVEL', 'person', 'HUMAN', 't');
  insert into party (id, workspace_id) values ('${P0}', '${W}');
  insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${S0}', '${W}', '${P0}', 'principal', 'No firm');
  ${answerRow(A0, P0, S0)};`;

// ------------------------------------------------------------------------------------------ 1. the scratch database
const A = scratch("mig");
try {
  A.sql(seedBase + caseRows(1, "sample-firm", F1) + caseRows(2, "sample-solo", F2) + caseRows(3, "sample-firm", F1));
  const procs = () => A.sql(`select string_agg(p.proname, ',' order by 1) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`).split(",");
  const before = new Set(procs());
  A.file(join(MIG, NEW, "migration.sql"));
  const added = procs().filter((p) => !before.has(p));
  A.rest();
  const [a, b, g] = [ids(1), ids(2), ids(3)];

  // ---------------------------------------------------------------- DW4.1: the backfill, required on the case side
  const firmsOf = (t: string, extra = "") => A.sql(`select count(*) filter (where firm_id = '${F1}') || '/' || count(*) filter (where firm_id = '${F2}') || '/' || count(*) filter (where firm_id is null) from ${t} ${extra}`);
  const expect: Record<string, string> = { answer_snapshot: "4/2/0", form_instance: "2/1/0", entered_section: "2/1/0", validated_copy: "2/1/0",
    answer_subject: "4/2/1", client_canonical_answer: "4/2/1", client_fact_record: "2/1/0", client_group_answer: "2/1/0" };
  const got1 = TABLES.map((t) => `${t}=${firmsOf(t)}`);
  ok("CS-W2 DW4.1 pass: after the migration every row of the eight tables carries its case's (or its party's) firm; only the subject and answer under the party with no firm stay empty",
    TABLES.every((t, k) => got1[k] === `${t}=${expect[t]}`), got1);
  const parentOf: Record<string, [string, string]> = { answer_snapshot: ["runtime_case", "case_id"], form_instance: ["runtime_case", "case_id"],
    entered_section: ["runtime_case", "case_id"], validated_copy: ["form_instance", "form_instance_id"], answer_subject: ["party", "party_id"],
    client_canonical_answer: ["answer_subject", "subject_id"], client_fact_record: ["answer_subject", "subject_id"], client_group_answer: ["answer_subject", "subject_id"] };
  const wrong = TABLES.map((t) => A.sql(`select count(*) from ${t} c join ${parentOf[t][0]} p on p.id = c.${parentOf[t][1]} where c.firm_id is distinct from p.firm_id`)).join("");
  ok("CS-W2 DW4.1 fail: no row of the eight tables took a firm other than its parent's (review r1 n2: all eight)", wrong === "00000000", wrong);
  const empty = CASE_SIDE.map((t) => A.err(`begin; alter table ${t} disable trigger user; update ${t} set firm_id = null where firm_id = '${F1}'; rollback;`));
  ok("CS-W2 DW4.1 fail: on the case side the firm is required at the database: emptying it is refused by each table's check (fill and guards set aside)",
    empty.every((e, k) => new RegExp(`violates check constraint "${CASE_SIDE[k]}_firm_id_present"`).test(e)), empty.map((e) => e.slice(0, 110)));
  const replica = A.sql(`set session_replication_role = replica; insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json) values ('${u(200)}', '${W}', '${b.K}', '${b.S}', 'IMM 5257', '${SHA}', '[]') returning firm_id`);
  ok("CS-W2 DW4.1 pass: a replica-mode insert (the suites' restore-style seeds) is still filled with its case's firm (the fill fires ALWAYS)", replica === F2, replica);

  // ---------------------------------------------------------------- DW4.2: the fill on insert
  const ins: Record<string, (id: string, firm?: string) => string> = {
    answer_snapshot: (id, firm = "") => `insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', '${a.S}', 'IMM 5257', '${SHA}', '[]'${firm ? `, '${firm}'` : ""})`,
    form_instance: (id, firm = "") => `insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json) values ('${u(Number(id.slice(-3)) + 400)}', '${W}', '${a.K}', '${a.S}', 'X', '${SHA}', '[]'); insert into form_instance (id, workspace_id, case_id, subject_id, form_number, config_release_id, snapshot_id, created_by${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', '${a.S}', 'X', '${REL}', '${u(Number(id.slice(-3)) + 400)}', 'user-O'${firm ? `, '${firm}'` : ""})`,
    entered_section: (id, firm = "") => `insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json) values ('${u(Number(id.slice(-3)) + 400)}', '${W}', '${a.K}', '${a.S}', 'X', '${SHA}', '[]'); insert into entered_section (id, workspace_id, case_id, item_id, section_key, snapshot_id, entered_by${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', '${a.IT}', 'SectionB', '${u(Number(id.slice(-3)) + 400)}', 'user-O'${firm ? `, '${firm}'` : ""})`,
    validated_copy: (id, firm = "") => `insert into validated_copy (id, workspace_id, form_instance_id, path, sha256, facts_hash, read_back, read_by${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.FI}', 'w.pdf', '${SHA}', '${SHA}', '{}', 'user-O'${firm ? `, '${firm}'` : ""})`,
    answer_subject: (id, firm = "") => `insert into answer_subject (id, workspace_id, party_id, subject_kind, label${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.P}', 'child', 'X'${firm ? `, '${firm}'` : ""})`,
    client_canonical_answer: (id, firm = "") => answerRow(id, a.P, a.S, firm),
    client_fact_record: (id, firm = "") => `insert into client_fact_record (id, workspace_id, subject_id, group_key, row_key, "order", source_json${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.S}', 'history', '${id}', 2, '{}'${firm ? `, '${firm}'` : ""})`,
    client_group_answer: (id, firm = "") => `insert into client_group_answer (id, workspace_id, subject_id, group_key, none_apply, status, source_json${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.S}', 'other', true, 'DECLARED', '{}'${firm ? `, '${firm}'` : ""})`,
  };
  const pre = "set local session_replication_role = replica;";   // the area's own insert checks (stage, release) set aside; the fill is ALWAYS
  const got = TABLES.map((t, k) => `${t}=${A.sql(`begin; ${pre} ${ins[t](u(300 + k))} returning firm_id; rollback;`).split("\n").pop()}`);
  ok("CS-W2 DW4.2 pass: an insert with no firm gets its parent's firm, in each of the eight tables", got.every((x) => x.endsWith(`=${F1}`)), got);
  const named = TABLES.map((t, k) => A.err(`begin; ${pre} ${ins[t](u(310 + k), F2)}; rollback;`));
  ok("CS-W2 DW4.2 fail: an insert naming the other Sample firm is refused, in each of the eight tables",
    named.every((e) => /case_(answers_)?firm_fill: a \w+ row's firm must be its \w+ row's firm/.test(e)), named.map((e) => e.slice(0, 100)));
  const asB = [A.err(`begin; set local app.firm_id = '${F2}'; ${pre} ${ins.answer_snapshot(u(320))}; rollback;`), A.err(`begin; set local app.firm_id = '${F2}'; ${pre} ${ins.client_canonical_answer(u(321))}; rollback;`)];
  ok("CS-W2 DW4.2 fail: with app.firm_id set to firm B, a snapshot on a firm A case and an answer about a firm A person are refused", asB.every((e) => /firm_fill/.test(e)), asB.map((e) => e.slice(0, 100)));
  ok("CS-W2 DW4.2 pass: with app.firm_id set to firm A, the same two go in", A.err(`begin; set local app.firm_id = '${F1}'; ${pre} ${ins.answer_snapshot(u(322))}; ${ins.client_canonical_answer(u(323))}; rollback;`) === "");
  const none = A.sql(`begin; set local app.firm_id = '${F1}'; ${pre} ${answerRow(u(324), P0, S0)} returning coalesce(firm_id::text, 'empty'); rollback;`).split("\n").pop();
  ok("CS-W2 DW4.2 pass: an answer about a person whose party has no firm stays empty even with a session firm (one parent: nothing crosses firms)", none === "empty", none);

  // Break r1 M1: a parent the fill cannot find (another firm's behind row-level security; here a missing one, with the plain
  // keys set aside by replica mode) is refused in the fill's words, never taken for a parent with no firm.
  const unseen = ["answer_subject", "client_fact_record", "client_group_answer"].map((t, k) => A.err(`begin; ${pre} ${ins[t](u(360 + k)).replace(t === "answer_subject" ? `'${a.P}'` : `'${a.S}'`, `'${u(999)}'`)}; rollback;`));
  ok("CS-W2 DW4.2 fail: an insert under a parent that is not found is refused, never left with an empty firm (break r1 M1)",
    unseen.every((e) => /case_answers_firm_fill: a \w+ row's \w+ row is not found/.test(e)), unseen.map((e) => e.slice(0, 110)));

  // ---------------------------------------------------------------- DW4.3: each composite key (fill and guards set aside), the fixed firm
  // A fresh snapshot of case a (firm A) per key case, made with its own fill on; then the table's own triggers set aside.
  const snap = (n: number) => `insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json) values ('${u(600 + n)}', '${W}', '${a.K}', '${a.S}', 'X', '${SHA}', '[]');`;
  const keyCase = (n: number, t: string, fk: string, q: string) => {
    const e = A.err(`begin; ${snap(n)} alter table ${t} disable trigger user; ${q}; set constraints all immediate; rollback;`);   // the chain keys are deferred
    return [fk, new RegExp(`violates foreign key constraint "${fk}"`).test(e) ? "refused" : e.slice(0, 160)] as const;
  };
  const fi = (n: number, k = a.K, sn = u(600 + n)) => `insert into form_instance (id, workspace_id, case_id, subject_id, form_number, config_release_id, snapshot_id, created_by, firm_id) values ('${u(330 + n)}', '${W}', '${k}', '${a.S}', 'X', '${REL}', '${sn}', 'user-O', '${F1}')`;
  const es = (n: number, k = a.K, it = a.IT, sn = u(600 + n)) => `insert into entered_section (id, workspace_id, case_id, item_id, section_key, snapshot_id, entered_by, firm_id) values ('${u(330 + n)}', '${W}', '${k}', '${it}', 'SectionB', '${sn}', 'user-O', '${F1}')`;
  const keys = [
    keyCase(1, "answer_snapshot", "answer_snapshot_case_id_firm_id_fkey", ins.answer_snapshot(u(331), F1).replace(`'${a.K}'`, `'${b.K}'`)),
    keyCase(2, "form_instance", "form_instance_case_id_firm_id_fkey", fi(2, b.K)),
    keyCase(3, "form_instance", "form_instance_snapshot_id_firm_id_fkey", fi(3, a.K, b.SN2)),
    keyCase(4, "entered_section", "entered_section_case_id_firm_id_fkey", es(4, b.K)),
    keyCase(5, "entered_section", "entered_section_item_id_firm_id_fkey", es(5, a.K, b.IT)),
    keyCase(6, "entered_section", "entered_section_snapshot_id_firm_id_fkey", es(6, a.K, a.IT, b.SN)),
    keyCase(7, "validated_copy", "validated_copy_form_instance_id_firm_id_fkey", ins.validated_copy(u(337), F1).replace(`'${a.FI}'`, `'${b.FI}'`)),
    keyCase(8, "answer_subject", "answer_subject_party_id_firm_id_fkey", ins.answer_subject(u(338), F1).replace(`'${a.P}'`, `'${b.P}'`)),
    keyCase(9, "client_canonical_answer", "client_canonical_answer_subject_id_firm_id_fkey", answerRow(u(339), b.P, b.S, F1)),
    keyCase(10, "client_fact_record", "client_fact_record_subject_id_firm_id_fkey", ins.client_fact_record(u(340), F1).replace(`'${a.S}'`, `'${b.S}'`)),
    keyCase(11, "client_group_answer", "client_group_answer_subject_id_firm_id_fkey", ins.client_group_answer(u(341), F1).replace(`'${a.S}'`, `'${b.S}'`)),
    keyCase(12, "client_canonical_answer", "client_canonical_answer_superseded_by_id_firm_id_fkey", `update client_canonical_answer set superseded_by_id = '${b.CA2}' where id = '${g.CA2}'`),
    keyCase(13, "client_fact_record", "client_fact_record_superseded_by_id_firm_id_fkey", `update client_fact_record set superseded_by_id = '${b.FR}' where id = '${a.FR}'`),
    keyCase(14, "client_group_answer", "client_group_answer_superseded_by_id_firm_id_fkey", `update client_group_answer set superseded_by_id = '${b.GA}' where id = '${a.GA}'`),
  ];
  ok("CS-W2 DW4.3 fail: through each of the fourteen composite keys, a firm A row cannot name a firm B parent (fill and guards set aside)", keys.length === 14 && keys.every(([, r]) => r === "refused"), keys.filter(([, r]) => r !== "refused"));
  ok("CS-W2 DW4.3 pass: the same rows with every parent of their own firm go in (a portal section, a supersede in the chain)",
    A.err(`begin; ${snap(15)} alter table entered_section disable trigger user; alter table form_instance disable trigger user; alter table client_fact_record disable trigger user; ${es(15)}; insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json) values ('${u(616)}', '${W}', '${a.K}', '${a.S}', 'X', '${SHA}', '[]'); ${fi(16)}; update client_fact_record set superseded_by_id = '${g.FR}' where id = '${a.FR}'; rollback;`) === "");
  // CS-W4 part 1 (Lead 34): as the API writes, in the row's firm (firm-scope.ts); on a walled table the first gate refuses a
  // row naming another firm before any other trigger (PF-12's 42501), which holds the same rule.
  const asFirm = (f: string, q: string) => A.err(q.startsWith("begin;") ? q.replace("begin;", `begin; select set_config('app.firm_id', '${f}', true);`) : `begin; select set_config('app.firm_id', '${f}', true); ${q}; commit;`, "xr_app");
  const moved = [
    asFirm(F1, `update answer_snapshot set firm_id = '${F2}' where id = '${a.SN}'`),
    asFirm(F1, `update form_instance set firm_id = '${F2}' where id = '${a.FI}'`),
    asFirm(F1, `update answer_subject set party_id = '${b.P}', firm_id = '${F2}' where id = '${a.S}'`),
    A.err(`update client_canonical_answer set firm_id = '${F1}' where id = '${A0}'`),
  ];
  ok("CS-W2 DW4.3 fail: a row's firm never changes, not with its parent moved to the other firm's together (which the keys alone would let through), nor from empty to a firm",
    moved.every((e) => /case_cases_firm_fixed: a \w+ row keeps its firm|new row violates row-level security policy for table "(answer_snapshot|answer_subject)"/.test(e)), moved.map((e) => e.slice(0, 100)));
  ok("CS-W2 DW4.3 pass: an update that keeps the firm still works (a chain link to a row of the same firm; a copy locked)",
    A.err(`begin; update client_canonical_answer set superseded_by_id = '${g.CA}' where id = '${g.CA2}'; rollback;`) === "" &&
    A.err(`begin; update form_instance set locked_kind = 'filed', locked_at = now(), locked_by = 'user-O' where id = '${a.FI}'; rollback;`) === "");
  // Review r1 I1: a supersede as the routes do it (runtime.ts, case-changes.ts, case-documents.ts, ...): the current row is
  // stamped with the new row's id first, then the new row inserted, in one transaction; the chain keys are checked at commit.
  const newRow: Record<string, (id: string, k: ReturnType<typeof ids>) => string> = {
    // The same field, row and group for the case's own person; another of each for the other firm's (its own are current).
    client_canonical_answer: (id, k) => answerRow(id, k.P, k.S, "", k === g ? "person.date_of_birth" : `f.${id.slice(-3)}`),
    client_fact_record: (id, k) => `insert into client_fact_record (id, workspace_id, subject_id, group_key, row_key, "order", source_json) values ('${id}', '${W}', '${k.S}', 'history', '${k === g ? k.FR : id}', ${k === g ? 1 : 9}, '{}')`,
    client_group_answer: (id, k) => `insert into client_group_answer (id, workspace_id, subject_id, group_key, none_apply, status, source_json) values ('${id}', '${W}', '${k.S}', '${k === g ? "history" : "other"}', false, 'DECLARED', '{}')`,
  };
  const current = { client_canonical_answer: g.CA2, client_fact_record: g.FR, client_group_answer: g.GA } as Record<string, string>;
  const routeOrder = (t: string, k: ReturnType<typeof ids>, n: number) => asFirm(F1, `begin; update ${t} set superseded_by_id = '${u(700 + n)}' where id = '${current[t]}'; ${newRow[t](u(700 + n), k)}; set constraints all immediate; rollback;`);   // CS-W4: in the case's firm, as the routes run
  const chains = Object.keys(newRow);
  const same = chains.map((t, n) => `${t}=${routeOrder(t, g, n) || "ok"}`);
  ok("CS-W2 DW4.3 pass: a supersede in the routes' order (stamp the current row, then insert the new one) works in each chain table, as xr_app (review r1 I1)", same.every((x) => x.endsWith("=ok")), same.map((x) => x.slice(0, 160)));
  const cross = chains.map((t, n) => routeOrder(t, b, 10 + n));
  ok("CS-W2 DW4.3 fail: the same supersede whose new row is another firm's person is refused at commit by the chain's key, in each chain table",
    // CS-W4: with the subject walled, the INVOKER fill cannot see the other firm's person and refuses first (Lead 34).
    cross.every((e, n) => new RegExp(`violates foreign key constraint "${chains[n]}_superseded_by_id_firm_id_fkey"|case_answers_firm_fill: a ${chains[n]} row's answer_subject row is not found`).test(e)), cross.map((e) => e.slice(0, 140)));
  A.sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id) values ('${u(14)}', '${W}', '${CMB}', 'W2A-4', 'user-P', 'user-O', 'sample-firm', 'C-2026-00004', '${F1}');
    insert into answer_snapshot (id, workspace_id, case_id, subject_id, form_number, input_hash, facts_json, firm_id) values ('${u(24)}', '${W}', '${u(14)}', '${a.S}', 'X', '${SHA}', '[]', '${F1}')`);
  const moveCase = A.err(`begin; alter table runtime_case disable trigger case_firm_fixed; update runtime_case set firm_id = '${F2}' where id = '${u(14)}'; rollback;`);   // CS-W1 part 2's guard set aside, so the key answers
  ok("CS-W2 DW4.3 fail: a case's firm cannot move while its snapshot names it (ON UPDATE RESTRICT on answer_snapshot's key)", /violates RESTRICT setting of foreign key constraint "answer_snapshot_case_id_firm_id_fkey"/.test(moveCase), moveCase.slice(0, 160));

  // ---------------------------------------------------------------- DW4.4: names, rights, ALWAYS, the freeze guards
  ok("CS-W2 DW4.4 pass: the migration adds exactly one function, case_answers_firm_fill", added.join(",") === "case_answers_firm_fill", added);
  const defs = A.sql(`select string_agg(proname || ':' || prosecdef || ':' || coalesce(array_to_string(proconfig, ';'), ''), ' | ' order by proname) from pg_proc where proname like 'case_answers_%'`);
  ok("CS-W2 DW4.4 fail: it is not SECURITY DEFINER and pins its search_path with pg_temp last", !defs.includes(":true:") && defs.split(" | ").every((d) => /search_path=pg_catalog, public, pg_temp$/.test(d)), defs);
  const trig = A.sql(`select string_agg(c.relname || ':' || t.tgname || ':' || t.tgenabled::text, ',' order by 1) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname in ('case_answers_firm_fill', 'case_cases_firm_fixed') and c.relname = any('{${TABLES.join(",")}}')`).split(",");
  ok("CS-W2 DW4.4 pass: the fill and the fixed-firm guard are on each of the eight tables and fire ALWAYS (A)", trig.length === 16 && trig.every((x) => x.endsWith(":A")), trig);
  const frozen = [
    A.err(`update answer_snapshot set facts_json = '[1]' where id = '${a.SN}'`),
    A.err(`update validated_copy set read_by = 'x' where id = '${a.VC}'`),
    A.err(`update client_group_answer set status = 'VERIFIED', verified_by = 'x', verified_at = now() where id = '${a.GA}'`),
    A.err(`update form_instance set path = 'x' where id = '${a.FI}'`),
  ];
  ok("CS-W2 DW4.4 fail: the freeze guards still refuse every other update (only the migration's fill from empty got past them)",
    /runtime_snapshot_frozen/.test(frozen[0]) && /validated_copy_guard/.test(frozen[1]) && /runtime_answer_append_only/.test(frozen[2]) && /runtime_form_instance_guard/.test(frozen[3]), frozen.map((e) => e.slice(0, 90)));
  // CS-W4 part 2 on this backfilled state: its guard refuses, naming the answer under the party with no firm, and walls nothing.
  let walls = "";
  try { A.file(join(MIG, WALLS_2, "migration.sql")); } catch (e) { walls = String((e as { stderr?: string }).stderr ?? e); }
  ok("CS-W2 DW4.1 fail (CS-W4 part 2, Lead 46 on #5534): walling the answers over the answer with no firm is refused, naming client_canonical_answer: 1, and no wall goes on",
    /rows with no firm[\s\S]*\bclient_canonical_answer: 1\b/.test(walls) && A.sql("select relforcerowsecurity from pg_class where relname = 'client_canonical_answer'") === "f", walls.slice(0, 300));
} finally { A.drop(); }

const B = scratch("bad");
try {
  const [a, b] = [ids(1), ids(2)];
  B.sql(seedBase + caseRows(1, "sample-firm", F1) + caseRows(2, "sample-solo", F2) + `
    set session_replication_role = replica; update entered_section set item_id = '${b.IT}', section_key = 'SectionZ' where id = '${a.ES}';`);
  let stop = "";
  try { B.file(join(MIG, NEW, "migration.sql")); } catch (e) { stop = String((e as { stderr?: string }).stderr ?? e); }
  ok("CS-W2 DW4.1 fail: a sample-firm portal section on sample-solo's item stops the migration, naming the row and how to migrate again",
    new RegExp(`CS-W2 answers stopped: .*entered_section ${a.ES} \\(item_id names a row of another firm\\).*migrate resolve --rolled-back ${NEW}`).test(stop), stop.slice(0, 300));
  const half = TABLES.map((t) => B.sql(`select count(*) filter (where firm_id is not null) from ${t}`)).join(",");
  ok("CS-W2 DW4.1 pass: the stop is one transaction with the backfill: no row of the eight tables was filled", half === "0,0,0,0,0,0,0,0", half);
} finally { B.drop(); }

// ------------------------------------------------------------------------------------------ 2. W4 on the copy (API)
if (!copySql(`select 1 from combination c join config_release r on r.combination_id = c.id where c.combination_key = 'vv.single' limit 1`)) {
  const tsx = join(STUDIO, "node_modules", ".bin", "tsx"), ts = ["--tsconfig", join(STUDIO, "api", "tsconfig.json")], args = [process.argv[2] ?? "4440", process.argv[3] ?? "xr_studio_accept"];
  // Their own checks may report a known failure (exit 1); the release they make is what this suite needs, checked below.
  for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"]) spawnSync(tsx, [...ts, join(STUDIO, f), ...args], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 });
}
const vv = needVisitorVisa();
const c = await openCase(vv);
const principal = Object.values(c.subjects)[0] ?? "";
const copy = await generateCopy(c.id, "IMM 5257", principal);
// Review r1 I1/I2: a changed answer supersedes the first (openCase answered the date of birth); before the fix, a 500.
const changed = await answer(c.id, principal, "person.date_of_birth", "1985-05-05");
const chain = copySql(`select count(*) filter (where superseded_by_id is not null) || ':' || count(*) filter (where superseded_by_id is null) from client_canonical_answer where subject_id = '${principal}' and canonical_field_key = 'person.date_of_birth'`);
ok("CS-W2 W4 pass: changing an answer through the API (the date of birth again) saves (200) and supersedes the first, both of the case's firm", changed.status === 200 && chain === "1:1", { status: changed.status, chain, body: changed.status === 200 ? "" : changed.body });
const firm = copySql(`select firm_id from runtime_case where id = '${c.id}'`);
const of = (t: string, where: string) => `${t}=${copySql(`select count(*) || ':' || count(*) filter (where firm_id is distinct from '${firm}') from ${t} where ${where}`)}`;
const subjects = `subject_id in (select subject_id from case_participant where case_id = '${c.id}')`;
const rows = [of("answer_subject", `id in (select subject_id from case_participant where case_id = '${c.id}')`), of("client_canonical_answer", subjects),
  of("answer_snapshot", `case_id = '${c.id}'`), of("form_instance", `case_id = '${c.id}'`)];
ok("CS-W2 W4 pass: a case opened through the API, a date of birth answered and a form copy generated (unchanged): its people, their answers, the snapshot and the copy each carry the case's firm",
  !!firm && !!copy && rows.every((r) => /=[1-9]\d*:0$/.test(r)), { copy, rows });
const wrongOnCopy = CASE_SIDE.filter((t) => t !== "validated_copy").map((t) => `${t}=${copySql(`select count(*) from ${t} x join runtime_case k on k.id = x.case_id where x.firm_id is distinct from k.firm_id`)}`)
  .concat(`validated_copy=${copySql(`select count(*) from validated_copy v join form_instance f on f.id = v.form_instance_id where v.firm_id is distinct from f.firm_id`)}`);
ok("CS-W2 W4 fail: no case-side row of the four tables on the copy is of a firm other than its case's, or empty", wrongOnCopy.every((x) => x.endsWith("=0")), wrongOnCopy);
process.exit(summary() ? 1 : 0);
