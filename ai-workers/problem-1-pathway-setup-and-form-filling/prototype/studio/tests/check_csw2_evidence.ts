// CS-W2 part evidence (part 7; Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 7; Lead 40 on #5429,
// 6 Dec: QA-897, the case side's evidence tables not walled at the database; contract v0.1 §8 steps 2, 2a, conditions 1 and
// 3; P-575, P-588 (4)): the platform firm on the five tables of evidence.prisma. Each named case has a pass and a fail.
//   1. a scratch database: every migration before 20261206173000_shared__csw2_evidence_firm_id, two Sample firms, a case of
//      each (and a second firm A case) with a checklist line, a document on it, its read, a read value and a check (case 3's
//      resolved, so the backfill passes c65's guard), and a document of the person whose party has no firm; then the
//      migration and every later one. DW7.1 (backfill, required), DW7.2 (fill), DW7.3 (each composite key, the match
//      trigger, the fixed firm), DW7.4 (names, INVOKER, ALWAYS, c65's guard). A second scratch database: a read on another
//      firm's document stops the migration with words, nothing filled.
//   2. the isolated copy this suite runs on: W7, a case opened through the API, a typed passport number, the passport
//      uploaded on its checklist line, read, Confirm & use (a check opens), the check resolved (unchanged): every evidence
//      row of the case carries its firm.
// Releases Visitor visa on the copy when missing (tests/runtime/setup_visitor_visa.ts, then acceptance/lib/setup_vv_m3.ts).
// `migrate diff` empty is check_prisma_schema.ts's (M). Synthetic Sample documents only (P-133). No model call (US$0).
//   zsh studio/tools/isolated.sh rt_csw2e 4433 start && tsx studio/tests/check_csw2_evidence.ts 4433 xr_studio_rt_csw2e
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { FAMILY, FIXED, OFFICER, PORT, agent, answer, call, needVisitorVisa, openCase, sql as copySql } from "../acceptance/lib/m3.ts";
import { passportPdf, upload } from "../acceptance/lib/fixtures.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), NEW = "20261206173000_shared__csw2_evidence_firm_id";
const BIN = "/opt/homebrew/opt/postgresql@18/bin", HOST = "127.0.0.1:54329", pg = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SHA = "0".repeat(64);
const CASE_SIDE = ["checklist_line", "document_review", "read_value", "answer_check"];
const TABLES = ["checklist_line", "case_document", "document_review", "read_value", "answer_check"];
const [W, CMB, F1, F2, CF, P0, S0, D0] = [u(1), u(2), u(3), u(4), u(6), u(7), u(8), u(9)];

function scratch(name: string) {
  const DB = `xr_studio_csw2e_${name}_${process.pid}`, url = (user = "xr_studio") => `postgresql://${user}@${HOST}/${DB}`;
  const psql = (args: string[], user?: string) => execFileSync(join(BIN, "psql"), [url(user), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const sql = (q: string, user?: string) => psql(["-Atc", q], user);
  const err = (q: string, user?: string) => { try { sql(q, user); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
  const file = (f: string) => psql(["-f", f]);
  execFileSync(join(BIN, "dropdb"), [...pg, "--if-exists", "--force", DB]);
  execFileSync(join(BIN, "createdb"), [...pg, DB]);
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
  for (const d of all.filter((x) => x < NEW)) file(join(MIG, d, "migration.sql"));
  return { sql, err, file, drop: () => execFileSync(join(BIN, "dropdb"), [...pg, "--if-exists", "--force", DB]), rest: () => { for (const d of all.filter((x) => x > NEW)) file(join(MIG, d, "migration.sql")); } };
}

const ids = (n: number) => ({ K: u(10 + n), ST: u(20 + n), P: u(30 + n), S: u(40 + n), CA: u(50 + n), CL: u(60 + n), CD: u(70 + n), DR: u(80 + n), RV: u(90 + n), AC: u(100 + n), APP: u(110 + n) });
type Ids = ReturnType<typeof ids>;
const FACT = "person.date_of_birth";
const lineRow = (id: string, k: Ids, firm = "", type = "passport", stage = k.ST, kase = k.K) =>
  `insert into checklist_line (id, workspace_id, case_id, subject_id, document_type, lineage, stage_id${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${kase}', '${k.S}', '${type}', 'L', '${stage}'${firm ? `, '${firm}'` : ""})`;
const docRow = (id: string, subject: string, firm = "", line = "", type = "passport") =>
  `insert into case_document (id, workspace_id, subject_id, document_type, checklist_line_id, file_name, media_type, size_bytes, sha256, storage_key, uploaded_by${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${subject}', '${type}', ${line ? `'${line}'` : "null"}, 'p.pdf', 'application/pdf', 1, '${SHA}', 'k/${id.slice(-6)}', 'user-O'${firm ? `, '${firm}'` : ""})`;
const readRow = (id: string, k: Ids, doc: string, firm = "", kase = k.K) =>
  `insert into document_review (id, workspace_id, case_id, subject_id, document_id, reader, unreadable, read_by${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${kase}', '${k.S}', '${doc}', 'mrz', '[]', 'user-O'${firm ? `, '${firm}'` : ""})`;
const valueRow = (id: string, k: Ids, review: string, doc: string, firm = "", fact = FACT, kase = k.K) =>
  `insert into read_value (id, workspace_id, case_id, review_id, document_id, subject_id, fact, value_json, page, reader, confidence, review, checked${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${kase}', '${review}', '${doc}', '${k.S}', '${fact}', '"1990-01-02"', 1, 'mrz', 1, 'collapsed', true${firm ? `, '${firm}'` : ""})`;
const checkRow = (id: string, k: Ids, rv: string, doc: string, firm = "", resolved = false, kase = k.K) =>
  `insert into answer_check (id, workspace_id, case_id, subject_id, fact, read_value_id, document_id, answer_id, typed_value_json, document_value_json, opened_by${resolved ? ", state, kept, reason, resolved_by, resolved_at" : ""}${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${kase}', '${k.S}', '${FACT}', '${rv}', '${doc}', '${k.CA}', '"1990-01-01"', '"1990-01-02"', 'user-O'${resolved ? ", 'resolved', 'answer', 'Typed from the form (Sample)', 'user-O', now()" : ""}${firm ? `, '${firm}'` : ""})`;
const caseRows = (n: number, key: string, firm: string) => {
  const k = ids(n), f = `'${firm}'`;
  return `
    insert into party (id, workspace_id, firm_id) values ('${k.P}', '${W}', ${f});
    insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id) values ('${k.K}', '${W}', '${CMB}', 'W2E-${n}', 'user-P', 'user-O', '${key}', 'C-2026-0000${n}', ${f});
    insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${k.APP}', '${W}', '${k.P}', 'case', 'The application'), ('${k.S}', '${W}', '${k.P}', 'principal', 'Client ${n}');
    insert into case_stage (id, workspace_id, case_id, firm_key, ord, stage_key, staff_name, client_name, combination_id, state, application_subject_id, started_from, firm_id) values ('${k.ST}', '${W}', '${k.K}', '${key}', 1, 'vv', 'V', 'V', '${CMB}', 'CURRENT', '${k.APP}', 'BEGIN', ${f});
    insert into client_canonical_answer (id, workspace_id, party_id, subject_id, canonical_field_id, canonical_field_key, value_json, status, source_json) values ('${k.CA}', '${W}', '${k.P}', '${k.S}', '${CF}', '${FACT}', '"1990-01-01"', 'DECLARED', '{}');
    ${lineRow(k.CL, k)}; ${docRow(k.CD, k.S, firm, k.CL)}; ${readRow(k.DR, k, k.CD)}; ${valueRow(k.RV, k, k.DR, k.CD)}; ${checkRow(k.AC, k, k.RV, k.CD, "", n === 3)};`;
};
const seedBase = `set session_replication_role = replica;
  insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('${F1}', 'sample-firm', 'Sample Firm', 'CA', 'a@sample-firm.example.com', now()), ('${F2}', 'sample-solo', 'Sample Solo', 'CA', 'a@sample-solo.example.com', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${W}', 'vv.single', 'Visitor visa', '[]', 't');
  insert into canonical_field (id, workspace_id, canonical_field_key, version, status, meaning, value_type, data_type, scope, subject_kind, origin, updated_by) values ('${CF}', '${W}', '${FACT}', 1, 'PUBLISHED', 'Date of birth', 'date', 'DATE', 'CLIENT_LEVEL', 'person', 'HUMAN', 't');
  insert into party (id, workspace_id) values ('${P0}', '${W}');
  insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${S0}', '${W}', '${P0}', 'principal', 'No firm');
  ${docRow(D0, S0, F1)};`;

// ------------------------------------------------------------------------------------------ 1. the scratch database
const A = scratch("mig");
try {
  A.sql(seedBase + caseRows(1, "sample-firm", F1) + caseRows(2, "sample-solo", F2) + caseRows(3, "sample-firm", F1));
  const procs = () => A.sql(`select string_agg(p.proname, ',' order by 1) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`).split(",");
  const before = new Set(procs());
  A.file(join(MIG, NEW, "migration.sql"));
  const added = procs().filter((p) => !before.has(p)).sort();
  A.rest();
  const [a, b, g] = [ids(1), ids(2), ids(3)];

  // ---------------------------------------------------------------- DW7.1: the backfill, required
  const firmsOf = (t: string) => A.sql(`select count(*) filter (where firm_id = '${F1}') || '/' || count(*) filter (where firm_id = '${F2}') || '/' || count(*) filter (where firm_id is null) from ${t}`);
  const expect: Record<string, string> = { checklist_line: "2/1/0", case_document: "3/1/0", document_review: "2/1/0", read_value: "2/1/0", answer_check: "2/1/0" };
  const got1 = TABLES.map((t) => `${t}=${firmsOf(t)}`);
  ok("CS-W2 DW7.1 pass: after the migration every row of the five tables carries its case's firm (a resolved check too, past c65's guard), none empty",
    TABLES.every((t, k) => got1[k] === `${t}=${expect[t]}`), got1);
  const wrong = CASE_SIDE.map((t) => A.sql(`select count(*) from ${t} c join runtime_case p on p.id = c.case_id where c.firm_id is distinct from p.firm_id`)).join("")
    + A.sql(`select count(*) from case_document c join answer_subject p on p.id = c.subject_id where p.firm_id is not null and c.firm_id is distinct from p.firm_id`);
  ok("CS-W2 DW7.1 fail: no row took a firm other than its case's (a document: its person's)", wrong === "00000", wrong);
  const empty = CASE_SIDE.map((t) => A.err(`begin; alter table ${t} disable trigger user; update ${t} set firm_id = null where firm_id = '${F1}'; rollback;`));
  ok("CS-W2 DW7.1 fail: the firm is required at the database: emptying it is refused by each table's check (fill and guards set aside)",
    empty.every((e, k) => new RegExp(`violates check constraint "${CASE_SIDE[k]}_firm_id_present"`).test(e)), empty.map((e) => e.slice(0, 110)));
  const replica = A.sql(`set session_replication_role = replica; ${lineRow(u(200), b, "", "visa")} returning firm_id`);
  ok("CS-W2 DW7.1 pass: a replica-mode insert (the suites' restore-style seeds) is still filled with its case's firm (the fill fires ALWAYS)", replica === F2, replica);

  // ---------------------------------------------------------------- DW7.2: the fill on insert
  const ins: Record<string, (id: string, firm?: string) => string> = {
    checklist_line: (id, firm = "") => lineRow(id, a, firm, `t${id.slice(-3)}`),
    case_document: (id, firm = "") => docRow(id, a.S, firm, "", `t${id.slice(-3)}`),
    document_review: (id, firm = "") => readRow(id, a, u(Number(id.slice(-3)) + 500), firm),
    read_value: (id, firm = "") => valueRow(id, a, a.DR, a.CD, firm, `f.${id.slice(-3)}`),
    answer_check: (id, firm = "") => checkRow(id, a, a.RV, u(Number(id.slice(-3)) + 500), firm),   // another document id: one open check per person, fact and document
  };
  const pre = "set local session_replication_role = replica;";   // the tables' own guards and plain keys set aside; the fill is ALWAYS
  const got = TABLES.map((t, k) => `${t}=${A.sql(`begin; ${pre} ${ins[t](u(300 + k))} returning firm_id; rollback;`).split("\n").pop()}`);
  ok("CS-W2 DW7.2 pass: an insert with no firm gets its parent's firm (the case's; a document its person's), in each of the five tables", got.every((x) => x.endsWith(`=${F1}`)), got);
  const named = TABLES.map((t, k) => A.err(`begin; ${pre} ${ins[t](u(310 + k), F2)}; rollback;`));
  ok("CS-W2 DW7.2 fail: an insert naming the other Sample firm is refused, in each of the five tables",
    named.every((e) => /case_(evidence_document_)?firm_fill: a \w+ row's firm must be its \w+ row's firm/.test(e)), named.map((e) => e.slice(0, 100)));
  const asB = [A.err(`begin; set local app.firm_id = '${F2}'; ${pre} ${ins.checklist_line(u(320))}; rollback;`), A.err(`begin; set local app.firm_id = '${F2}'; ${pre} ${ins.case_document(u(321))}; rollback;`),
    A.err(`begin; set local app.firm_id = '${F2}'; ${pre} ${ins.answer_check(u(322))}; rollback;`)];
  ok("CS-W2 DW7.2 fail: with app.firm_id set to firm B, a line on a firm A case, a document of a firm A person and a check on a firm A case are refused", asB.every((e) => /firm_fill/.test(e)), asB.map((e) => e.slice(0, 100)));
  ok("CS-W2 DW7.2 pass: with app.firm_id set to firm A, the same three go in",
    A.err(`begin; set local app.firm_id = '${F1}'; ${pre} ${ins.checklist_line(u(323))}; ${ins.case_document(u(324))}; ${ins.answer_check(u(325))}; rollback;`) === "");
  // CS-W3-r1 (20261209120000_shared__csw3r1_party_firm_repair, replayed by rest()): S0's only link is D0, a firm A document,
  // so the repair gave S0's party, and S0, firm A. A person still with no firm is seeded fresh here (as the backfill left them).
  ok("CS-W3-r1 (replayed): the person with no firm whose one document is firm A's now has firm A (party and person record)",
    A.sql(`select coalesce(p.firm_id::text, '-') || ',' || coalesce(s.firm_id::text, '-') from party p join answer_subject s on s.party_id = p.id where s.id = '${S0}'`) === `${F1},${F1}`);
  const [PN, SN] = [u(328), u(329)];
  const none = A.sql(`begin; ${pre} insert into party (id, workspace_id) values ('${PN}', '${W}'); insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${SN}', '${W}', '${PN}', 'principal', 'No firm');
    ${docRow(u(326), SN, F2, "", "visa")} returning firm_id; rollback;`).split("\n").pop();
  ok("CS-W2 DW7.2 pass: a document of a person whose party has no firm keeps the firm the code gives (nothing to take; CS-W4's sweep closes it)", none === F2, none);
  const unseen = A.err(`begin; ${pre} ${docRow(u(327), u(999), F1, "", "visa")}; rollback;`);
  ok("CS-W2 DW7.2 fail: a document whose person is not found (another firm's behind the walls; here a missing one) is refused, never filled from nothing",
    /case_evidence_document_firm_fill: a case_document row's answer_subject row is not found/.test(unseen), unseen.slice(0, 120));

  // ---------------------------------------------------------------- DW7.3: each composite key (fill and guards set aside), the match trigger, the fixed firm
  // Rows needed only by one key case are made first with every trigger on; then the table's own triggers are set aside.
  const keyCase = (t: string, fk: string, q: string, setup = "") => {
    const e = A.err(`begin; ${setup} alter table ${t} disable trigger user; ${q}; rollback;`);
    return [fk, new RegExp(`violates foreign key constraint "${fk}"`).test(e) ? "refused" : e.slice(0, 160)] as const;
  };
  const [docA, docB] = [u(400), u(401)];
  const keys = [
    keyCase("checklist_line", "checklist_line_case_id_firm_id_fkey", lineRow(u(410), a, F1, "k1", a.ST, b.K)),
    keyCase("checklist_line", "checklist_line_stage_id_firm_id_fkey", lineRow(u(411), a, F1, "k2", b.ST)),
    keyCase("document_review", "document_review_case_id_firm_id_fkey", readRow(u(412), a, docA, F1, b.K), `${docRow(docA, a.S, "", "", "k3")};`),
    keyCase("document_review", "document_review_document_id_firm_id_fkey", readRow(u(413), a, docB, F1), `${docRow(docB, b.S, "", "", "k4")};`),
    keyCase("read_value", "read_value_case_id_firm_id_fkey", valueRow(u(414), a, a.DR, a.CD, F1, "f.k5", b.K)),
    keyCase("read_value", "read_value_review_id_firm_id_fkey", valueRow(u(415), a, b.DR, a.CD, F1, "f.k6")),
    keyCase("answer_check", "answer_check_case_id_firm_id_fkey", checkRow(u(416), a, a.RV, u(916), F1, false, b.K)),
    keyCase("answer_check", "answer_check_read_value_id_firm_id_fkey", checkRow(u(417), a, b.RV, u(917), F1)),
  ];
  ok("CS-W2 DW7.3 fail: through each of the eight composite keys, a firm A row cannot name a firm B parent (fill and guards set aside)", keys.length === 8 && keys.every(([, r]) => r === "refused"), keys.filter(([, r]) => r !== "refused"));
  ok("CS-W2 DW7.3 pass: the same rows with every parent of their own firm go in",
    A.err(`begin; ${docRow(docA, a.S, "", "", "k7")}; alter table checklist_line disable trigger user; alter table document_review disable trigger user; alter table read_value disable trigger user; alter table answer_check disable trigger user;
      ${lineRow(u(420), a, F1, "k8")}; ${readRow(u(421), a, docA, F1)}; ${valueRow(u(422), a, a.DR, a.CD, F1, "f.k9")}; ${checkRow(u(423), a, a.RV, u(923), F1)}; rollback;`) === "");
  const match = [A.err(`begin; ${docRow(u(430), a.S, "", b.CL, "m1")}; rollback;`), A.err(`update case_document set checklist_line_id = '${b.CL}' where id = '${a.CD}'`)];
  ok("CS-W2 DW7.3 fail: a document cannot sit on another firm's checklist line (SetNull: the match trigger, not a key), on insert and on update",
    match.every((e) => /case_evidence_firm_match: a case_document row's checklist line must be of its firm/.test(e)), match.map((e) => e.slice(0, 110)));
  ok("CS-W2 DW7.3 pass: a document on its own firm's line goes in; a line deleted sets the document's line to empty and keeps its firm",
    A.err(`begin; ${docRow(u(431), a.S, "", a.CL, "m2")}; rollback;`) === "" &&
    A.sql(`begin; alter table checklist_line disable trigger trg_checklist_line_stage_current; delete from checklist_line where id = '${g.CL}'; select coalesce(checklist_line_id::text, 'none') || '/' || firm_id from case_document where id = '${g.CD}'; rollback;`).split("\n").includes(`none/${F1}`));
  const moved = [...CASE_SIDE.map((t) => A.err(`update ${t} set firm_id = '${F2}' where id = '${({ checklist_line: a.CL, document_review: a.DR, read_value: a.RV, answer_check: a.AC } as Record<string, string>)[t]}'`)),
    A.err(`update case_document set firm_id = '${F2}' where id = '${a.CD}'`)];
  ok("CS-W2 DW7.3 fail: a row's firm never changes once written, in each of the five tables",
    moved.every((e) => /case_cases_firm_fixed: a \w+ row keeps its firm|case_evidence_firm_match/.test(e)), moved.map((e) => e.slice(0, 100)));
  // Review r1 N1: with every other trigger set aside (the keys alone would let a row move with its parent), only the
  // fixed-firm guard refuses a row moved to the other firm together with its parents.
  const onlyFixed = (t: string, q: string) => A.err(`begin; alter table ${t} disable trigger user; alter table ${t} enable always trigger case_cases_firm_fixed; ${q}; rollback;`);
  const together = [
    onlyFixed("checklist_line", `update checklist_line set case_id = '${b.K}', stage_id = '${b.ST}', firm_id = '${F2}' where id = '${a.CL}'`),
    onlyFixed("read_value", `update read_value set case_id = '${b.K}', review_id = '${b.DR}', fact = 'f.n1', firm_id = '${F2}' where id = '${a.RV}'`),
    onlyFixed("answer_check", `update answer_check set case_id = '${b.K}', read_value_id = '${b.RV}', firm_id = '${F2}' where id = '${a.AC}'`),
    onlyFixed("case_document", `update case_document set subject_id = '${b.S}', checklist_line_id = null, document_type = 'n1', firm_id = '${F2}' where id = '${D0}'`),
  ];
  ok("CS-W2 DW7.3 fail (review r1 N1): moved to the other firm together with its parents (which the keys alone let through), a line, a value, a check and a document are refused by the fixed-firm guard",
    together.every((e) => /case_cases_firm_fixed: a \w+ row keeps its firm/.test(e)), together.map((e) => e.slice(0, 100)));
  ok("CS-W2 DW7.3 pass: an update that keeps the firm still works (a line's state; a read's Confirm & use)",
    A.err(`begin; update checklist_line set state = 'requested' where id = '${a.CL}'; update document_review set confirmed_by = 'user-O', confirmed_at = now() where id = '${a.DR}'; rollback;`) === "");

  // Break r1 M1: the person on a read, a read value, a check (and a line) has no key to answer_subject (its firm can be
  // empty); case_evidence_subject_match refuses a person of another firm (or one the caller cannot see), as xr_app in firm A.
  const asA = (q: string) => A.err(`begin; select set_config('app.firm_id', '${F1}', true); ${q}; rollback;`, "xr_app");
  // The chain the breaker used: a firm A document, then (triggers set aside, as the owner) a read and a value on firm B's
  // person; then the row under test as xr_app in firm A, with every trigger on.
  const OFF = ["document_review", "read_value"];
  const asAWith = (prereq: string, q: string) => A.err(`begin; ${OFF.map((t) => `alter table ${t} disable trigger user;`).join(" ")} ${prereq};
    ${OFF.map((t) => `alter table ${t} enable always trigger case_evidence_firm_fill; alter table ${t} enable trigger user;`).join(" ")}
    set local role xr_app; select set_config('app.firm_id', '${F1}', true); ${q}; rollback;`);
  const bp = { ...a, S: b.S, CA: b.CA };
  const doc = (n: number) => docRow(u(n), a.S, "", "", `b${n}`);
  const otherPerson = [
    asAWith(doc(720), readRow(u(701), bp, u(720))),
    asAWith(`${doc(721)}; ${readRow(u(722), bp, u(721), F1)}`, valueRow(u(702), bp, u(722), u(721))),
    asAWith(`${doc(723)}; ${readRow(u(724), bp, u(723), F1)}; ${valueRow(u(725), bp, u(724), u(723), F1)}`, checkRow(u(703), bp, u(725), u(723))),
    asA(lineRow(u(704), bp, "", "b4")),
  ];
  ok("CS-W2 DW7.3 fail (break r1 M1): as xr_app in firm A, a read, a read value, a check (naming firm B's answer) and a line naming firm B's person are each refused",
    // CS-W4 part 2 walls client_canonical_answer: firm B's answer reads as none in firm A, so the check's older guard
    // (answer_check_guard, first in name order) refuses it before the person match does.
    otherPerson.every((e, i) => /case_evidence_subject_match: a \w+ row's person must be of its firm/.test(e) || (i === 2 && /answer_check: a check names the person's answer to the same fact/.test(e))), otherPerson.map((e) => e.slice(0, 110)));
  ok("CS-W2 DW7.3 pass (break r1 M1): as xr_app in firm A, the same rows naming firm A's own person go in",
    asA(`${docRow(u(705), a.S, "", "", "b5")}; ${readRow(u(706), a, u(705))}; ${valueRow(u(707), a, u(706), u(705), "", "f.b7")}; ${lineRow(u(708), a, "", "b8")}`) === "");
  // Break r1 M3: a document moved onto another firm's person is refused (the fill also runs on an update of its person).
  const movedDoc = [asA(`update case_document set subject_id = '${b.S}', document_type = 'visa' where id = '${a.CD}'`), A.err(`begin; update case_document set subject_id = '${b.S}', document_type = 'visa' where id = '${a.CD}'; rollback;`)];
  ok("CS-W2 DW7.3 fail (break r1 M3): a firm A document cannot be moved onto firm B's person (as xr_app in firm A, and as the owner)",
    movedDoc.every((e) => /case_evidence_document_firm_fill: a case_document row's (firm must be its answer_subject row's firm|answer_subject row is not found)/.test(e)), movedDoc.map((e) => e.slice(0, 110)));
  ok("CS-W2 DW7.3 pass (break r1 M3): moving a document to another person of its own firm still works",
    A.err(`begin; insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${u(709)}', '${W}', '${a.P}', 'child', 'Child'); update case_document set subject_id = '${u(709)}' where id = '${a.CD}'; rollback;`) === "");
  // Break r1 M2: c65's guards read tables by name; with search_path pinned (pg_temp last), a temporary table of the same
  // name cannot stand in for read_value, document_review or client_canonical_answer.
  const shadow = asA(`create temp table read_value (id uuid, case_id uuid, subject_id uuid, document_id uuid, fact text) on commit drop;
    create temp table client_canonical_answer (id uuid, subject_id uuid, canonical_field_key text) on commit drop;
    insert into pg_temp.read_value values ('${a.RV}', '${a.K}', '${b.S}', '${b.CD}', 'x.fact');
    insert into pg_temp.client_canonical_answer values ('${b.CA}', '${b.S}', 'x.fact');
    insert into public.answer_check (id, workspace_id, case_id, subject_id, fact, read_value_id, document_id, answer_id, typed_value_json, document_value_json, opened_by) values ('${u(710)}', '${W}', '${a.K}', '${b.S}', 'x.fact', '${a.RV}', '${b.CD}', '${b.CA}', '1', '2', 'user-O')`);
  const shadow2 = asA(`create temp table document_review (id uuid, case_id uuid, subject_id uuid, document_id uuid, reader text) on commit drop;
    insert into pg_temp.document_review values ('${a.DR}', '${a.K}', '${a.S}', '${b.CD}', 'mrz');
    insert into public.read_value (id, workspace_id, case_id, review_id, document_id, subject_id, fact, value_json, page, reader, confidence, review, checked) values ('${u(711)}', '${W}', '${a.K}', '${a.DR}', '${b.CD}', '${a.S}', 'f.sh', '"x"', 1, 'mrz', 1, 'collapsed', true)`);
  ok("CS-W2 DW7.3 fail (break r1 M2): a temporary table named like read_value or document_review cannot make c65's guards let in a check or a value naming firm B's document and answer",
    /answer_check: a check matches the read value|case_evidence_subject_match/.test(shadow) && /read_value: a value matches its read/.test(shadow2), [shadow.slice(0, 110), shadow2.slice(0, 110)]);
  const pinned = A.sql(`select string_agg(proname || ':' || coalesce(array_to_string(proconfig, ';'), 'none'), ' | ' order by proname) from pg_proc where proname in ('c65_check_guard', 'c65_read_value_guard', 'c65_review_guard')`);
  ok("CS-W2 DW7.4 pass (break r1 M2): c65's three guards pin their search_path with pg_temp last", pinned.split(" | ").length === 3 && pinned.split(" | ").every((d) => /search_path=pg_catalog, public, pg_temp$/.test(d)), pinned);

  // ---------------------------------------------------------------- DW7.4: names, rights, ALWAYS, c65's check guard
  ok("CS-W2 DW7.4 pass: the migration adds exactly three functions, case_evidence_document_firm_fill, case_evidence_firm_match and case_evidence_subject_match (break r1 M1)",
    added.join(",") === "case_evidence_document_firm_fill,case_evidence_firm_match,case_evidence_subject_match", added);
  const defs = A.sql(`select string_agg(proname || ':' || prosecdef || ':' || coalesce(array_to_string(proconfig, ';'), ''), ' | ' order by proname) from pg_proc where proname like 'case_evidence_%'`);
  ok("CS-W2 DW7.4 fail: none is SECURITY DEFINER, and each pins its search_path with pg_temp last", !defs.includes(":true:") && defs.split(" | ").length === 3 && defs.split(" | ").every((d) => /search_path=pg_catalog, public, pg_temp$/.test(d)), defs);
  const trig = A.sql(`select string_agg(c.relname || ':' || t.tgname || ':' || t.tgenabled::text, ',' order by 1) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname in ('case_evidence_firm_fill', 'case_cases_firm_fixed', 'case_evidence_zfirm_match', 'case_evidence_zsubject_match') and c.relname = any('{${TABLES.join(",")}}')`).split(",");
  ok("CS-W2 DW7.4 pass: the fill and the fixed-firm guard are on each of the five tables, the line match on case_document and the person match on the other four, all firing ALWAYS (A)", trig.length === 15 && trig.every((x) => x.endsWith(":A")), trig);
  const guard = [A.err(`update answer_check set reason = 'Changed (Sample)' where id = '${g.AC}'`), A.err(`update answer_check set fact = 'person.sex' where id = '${a.AC}'`)];
  ok("CS-W2 DW7.4 fail: c65's check guard still refuses every other update (a resolved check rewritten; an open one's fact changed): only the migration's fill from empty got past it",
    /a resolved check is never reopened or rewritten/.test(guard[0]) && /a check keeps what it compared/.test(guard[1]), guard.map((e) => e.slice(0, 90)));
} finally { A.drop(); }

const B = scratch("bad");
try {
  const [a, b] = [ids(1), ids(2)];
  B.sql(seedBase + caseRows(1, "sample-firm", F1) + caseRows(2, "sample-solo", F2) + `
    set session_replication_role = replica; ${docRow(u(450), b.S, F2, "", "visa")}; ${readRow(u(451), a, u(450))};`);
  let stop = "";
  try { B.file(join(MIG, NEW, "migration.sql")); } catch (e) { stop = String((e as { stderr?: string }).stderr ?? e); }
  ok("CS-W2 DW7.1 fail: a sample-firm read of a sample-solo document stops the migration, naming the row and how to migrate again",
    new RegExp(`CS-W2 evidence stopped: .*document_review ${u(451)} \\(document_id names a row of another firm\\).*migrate resolve --rolled-back ${NEW}`).test(stop), stop.slice(0, 300));
  const half = CASE_SIDE.map((t) => B.sql(`select count(*) filter (where firm_id is not null) from ${t}`)).join(",");
  ok("CS-W2 DW7.1 pass: the stop is one transaction with the backfill: no row of the four tables was filled", half === "0,0,0,0", half);
} finally { B.drop(); }

// ------------------------------------------------------------------------------------------ 2. W7 on the copy (API)
if (!copySql(`select 1 from combination c join config_release r on r.combination_id = c.id where c.combination_key = 'vv.single' limit 1`)) {
  const tsx = join(STUDIO, "node_modules", ".bin", "tsx"), ts = ["--tsconfig", join(STUDIO, "api", "tsconfig.json")], args = [process.argv[2] ?? "4440", process.argv[3] ?? "xr_studio_accept"];
  // Their own checks may report a known failure (exit 1); the release they make is what this suite needs, checked below.
  for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"]) spawnSync(tsx, [...ts, join(STUDIO, f), ...args], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 });
}
type Sec = { section: string; subjectId: string; questions: { fact: string }[] };
const c = await openCase(needVisitorVisa(), FAMILY);
const P = c.subjects["Sample Client A"];
const passSec = (((await agent(c.id))?.sections ?? []) as Sec[]).find((s) => s.subjectId === P && s.questions.some((q) => q.fact === "person.passport_number"))?.section ?? "";
const line = (((await call("GET", `/runtime/cases/${c.id}/checklist`, undefined, OFFICER)).body?.people ?? []).find((x: { subject: string }) => x.subject === P)?.lines ?? [])
  .find((x: { label: string }) => /passport/i.test(x.label) && !/absent|parent/i.test(x.label))?.id as string;
const typed = await answer(c.id, P, "person.passport_number", "SAMPLEP99", OFFICER);
const up = await upload(PORT, `/runtime/checklist-lines/${line}/documents`, passportPdf({ surname: "SAMPLED", given: "CLIENT A", number: "SAMPLEP12", nationality: "IND", dob: FAMILY[0].dob!, sex: "X", expiry: FIXED.expiry }), "sample-passport.pdf", OFFICER);
const docId = up.body?.document?.id as string;
const read = await call("POST", `/runtime/cases/${c.id}/sections/${passSec}/fill-from-documents`, { subjectId: P }, OFFICER);
const look = (((await call("GET", `/runtime/cases/${c.id}/proposals?subject=${P}`, undefined, OFFICER)).body?.proposals ?? []) as { id: string; source: { document: string }; needs_look: boolean }[])
  .filter((x) => x.source.document === docId && x.needs_look).map((x) => x.id);
const used = await call("POST", `/runtime/cases/${c.id}/documents/${docId}/confirm-and-use`, { subjectId: P, checked: look }, OFFICER);
const check = ((await call("GET", `/runtime/cases/${c.id}/checks?subject=${P}&state=open`, undefined, OFFICER)).body?.checks ?? []).find((x: { fact: string }) => x.fact === "person.passport_number");
const resolved = await call("POST", `/runtime/checks/${check?.id}/resolve`, { keep: "answer", reason: "Typed from the renewed passport (Sample)" }, OFFICER);
ok("CS-W2 W7 pass: through the API (unchanged), a passport uploaded on its checklist line (201), read (200), Confirm & use (200) opens a check on the typed number, and it resolves with a reason (200)",
  !!line && !!passSec && typed.status === 200 && up.status === 201 && read.status === 200 && used.status === 200 && !!check && resolved.status === 200,
  { line: !!line, passSec, typed: typed.status, up: up.status, read: read.status, used: used.status, check: !!check, resolved: resolved.status });
const firm = copySql(`select firm_id from runtime_case where id = '${c.id}'`);
const of = (t: string, where: string) => `${t}=${copySql(`select count(*) || ':' || count(*) filter (where firm_id is distinct from '${firm}') from ${t} where ${where}`)}`;
const rows = [of("checklist_line", `case_id = '${c.id}'`), of("case_document", `id = '${docId}'`), of("document_review", `case_id = '${c.id}'`), of("read_value", `case_id = '${c.id}'`), of("answer_check", `case_id = '${c.id}'`)];
ok("CS-W2 W7 pass: the case's checklist lines, the document, its read, its read values and the check each carry the case's firm", !!firm && rows.every((r) => /=[1-9]\d*:0$/.test(r)), rows);
const wrongOnCopy = CASE_SIDE.map((t) => `${t}=${copySql(`select count(*) from ${t} x join runtime_case k on k.id = x.case_id where x.firm_id is distinct from k.firm_id`)}`)
  .concat(`case_document=${copySql(`select count(*) from case_document d join answer_subject s on s.id = d.subject_id where s.firm_id is not null and d.firm_id is distinct from s.firm_id`)}`);
ok("CS-W2 W7 fail: no evidence row on the copy is of a firm other than its case's (a document: its person's), or empty", wrongOnCopy.every((x) => x.endsWith("=0")), wrongOnCopy);
process.exit(summary() ? 1 : 0);
