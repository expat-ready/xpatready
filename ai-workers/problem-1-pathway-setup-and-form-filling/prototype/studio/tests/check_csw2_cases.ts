// CS-W2 part cases, first half 3a (Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 3; contract v0.1 §8
// steps 2, 2a, conditions 1 and 3; P-575, P-588 (4)): the platform firm on case_team_member, pack_work_pin, case_participant
// and case_task. Each named case has a pass and a fail.
//   1. a scratch database: every migration before 20261202030000_cases__csw2_cases_firm_id, two Sample firms, a case of each
//      and a second case of sample-firm, each with a stage, a filing, an item and one row in each of the four tables; then the
//      migration and every later one. DW3.1 (backfill, required), DW3.2 (fill), DW3.3 (each composite key, the fixed firm),
//      DW3.4 (names, INVOKER, the pin guard). A second scratch database: a firm A task under firm B's stage stops the
//      migration with words (DW3.1 fail).
//   2. the isolated copy this suite runs on: W3, a case opened through the API (unchanged); its team, pin and participants
//      carry the case's firm.
// Releases Visitor visa on the copy when missing (tests/runtime/setup_visitor_visa.ts, then acceptance/lib/setup_vv_m3.ts).
// `migrate diff` empty is check_prisma_schema.ts's (M). No model call (US$0).
//   zsh studio/tools/isolated.sh rt_csw2c 4493 start && tsx studio/tests/check_csw2_cases.ts 4493 xr_studio_rt_csw2c
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { needVisitorVisa, openCase, sql as copySql } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), NEW = "20261202030000_cases__csw2_cases_firm_id";
const BIN = "/opt/homebrew/opt/postgresql@18/bin", HOST = "127.0.0.1:54329", pg = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SHA = "0".repeat(64);
const TABLES = ["case_team_member", "pack_work_pin", "case_participant", "case_task"];
const [W, CMB, F1, F2, PARTY, REL] = [u(1), u(2), u(3), u(4), u(6), u(7)];

function scratch(name: string) {
  const DB = `xr_studio_csw2c_${name}_${process.pid}`, url = (user = "xr_studio") => `postgresql://${user}@${HOST}/${DB}`;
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

const ids = (n: number) => ({ K: u(10 + n), ST: u(20 + n), G: u(30 + n), FL: u(40 + n), IT: u(50 + n), APP: u(500 + n * 10), PRI: u(501 + n * 10),
  TM: u(60 + n), PIN: u(70 + n), PA: u(80 + n), TK: u(90 + n) });
const caseRows = (n: number, key: string, firm: string) => {
  const i = ids(n), f = `'${firm}'`;
  return `
    insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id) values ('${i.K}', '${W}', '${CMB}', 'W2C-${n}', 'user-P', 'user-O', '${key}', 'C-2026-0000${n}', ${f});
    insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${i.APP}', '${W}', '${PARTY}', 'case', 'The application'), ('${i.PRI}', '${W}', '${PARTY}', 'principal', 'Client ${n}');
    insert into case_stage (id, workspace_id, case_id, firm_key, ord, stage_key, staff_name, client_name, combination_id, state, application_subject_id, started_from, firm_id) values ('${i.ST}', '${W}', '${i.K}', '${key}', 1, 'vv', 'V', 'V', '${CMB}', 'CURRENT', '${i.APP}', 'BEGIN', ${f});
    insert into submission_group (id, workspace_id, case_id, kind, stage_id, firm_id) values ('${i.G}', '${W}', '${i.K}', 'FAMILY', '${i.ST}', ${f});
    insert into filing (id, workspace_id, case_id, submission_group_id, subject_id, combination_key, mode, stage_id, firm_id) values ('${i.FL}', '${W}', '${i.K}', '${i.G}', '${i.PRI}', 'vv.single', 'files_own', '${i.ST}', ${f});
    insert into filing_item (id, workspace_id, case_id, filing_id, kind, item_key, subject_id, firm_id) values ('${i.IT}', '${W}', '${i.K}', '${i.FL}', 'form', 'IMM 5257', '${i.PRI}', ${f});
    insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values ('${i.TM}', '${W}', '${i.K}', 'user-O', 'OFFICER', 'user-O');
    insert into pack_work_pin (id, workspace_id, case_id, combination_id, party_id, config_release_id, content_hash, actor_id) values ('${i.PIN}', '${W}', '${i.K}', '${CMB}', '${PARTY}', '${REL}', '${SHA}', 'user-O');
    insert into case_participant (id, workspace_id, case_id, subject_id, role, "order") values ('${i.PA}', '${W}', '${i.K}', '${i.PRI}', 'principal', 1);
    insert into case_task (id, workspace_id, case_id, filing_id, item_id, kind, words, created_by, stage_id) values ('${i.TK}', '${W}', '${i.K}', '${i.FL}', '${i.IT}', 'after_filing_change', 'Sign the form', 'user-O', '${i.ST}');`;
};
const seedBase = `set session_replication_role = replica;
  insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('${F1}', 'sample-firm', 'Sample Firm', 'CA', 'a@sample-firm.example.com', now()), ('${F2}', 'sample-solo', 'Sample Solo', 'CA', 'a@sample-solo.example.com', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${W}', 'vv.single', 'Visitor visa', '[]', 't');
  insert into party (id, workspace_id) values ('${PARTY}', '${W}');
  insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis) values ('${REL}', '${W}', '${CMB}', 1, 'RELEASED', '{}', '${SHA}', '{}', 'a', 'b', 'c', 'SAMPLE');`;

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

  // ---------------------------------------------------------------- DW3.1: the backfill, and the firm required
  const firmsOf = (t: string) => A.sql(`select count(*) filter (where firm_id = '${F1}') || '/' || count(*) filter (where firm_id = '${F2}') || '/' || count(*) filter (where firm_id is null) from ${t}`);
  const all = TABLES.map((t) => `${t}=${firmsOf(t)}`);
  ok("CS-W2 DW3.1 pass: after the migration every row of the four tables carries its case's firm (two of sample-firm, one of sample-solo, none empty)", all.every((x) => x.endsWith("=2/1/0")), all);
  const empty = TABLES.map((t) => A.err(`begin; alter table ${t} disable trigger user; update ${t} set firm_id = null where firm_id = '${F1}'; rollback;`));
  ok("CS-W2 DW3.1 fail: the firm is required at the database: emptying it is refused by each table's check (fill and guards set aside)",
    empty.every((e, k) => new RegExp(`violates check constraint "${TABLES[k]}_firm_id_present"`).test(e)), empty.map((e) => e.slice(0, 110)));
  const replica = A.sql(`set session_replication_role = replica; insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values ('${u(200)}', '${W}', '${b.K}', 'user-X', 'OFFICER', 'user-O') returning firm_id`);
  ok("CS-W2 DW3.1 pass: a replica-mode insert (the suites' restore-style seeds) is still filled with its case's firm (the fill fires ALWAYS)", replica === F2, replica);

  // ---------------------------------------------------------------- DW3.2: the fill on insert
  const ins = {
    case_team_member: (id: string, firm = "") => `insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', 'user-Y', 'OFFICER', 'user-O'${firm ? `, '${firm}'` : ""})`,
    pack_work_pin: (id: string, firm = "") => `alter table pack_work_pin disable trigger trg_pack_work_pin_chain; insert into pack_work_pin (id, workspace_id, case_id, combination_id, party_id, config_release_id, content_hash, actor_id, revision${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', '${CMB}', '${PARTY}', '${REL}', '${SHA}', 'user-O', 2${firm ? `, '${firm}'` : ""})`,
    case_participant: (id: string, firm = "") => `insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${u(Number(id.slice(-3)) + 400)}', '${W}', '${PARTY}', 'principal', 'X'); insert into case_participant (id, workspace_id, case_id, subject_id, role, "order"${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', '${u(Number(id.slice(-3)) + 400)}', 'case', 9${firm ? `, '${firm}'` : ""})`,
    case_task: (id: string, firm = "") => `insert into case_task (id, workspace_id, case_id, kind, words, created_by, stage_id${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${a.K}', 'after_filing_change', 'A task', 'user-O', '${a.ST}'${firm ? `, '${firm}'` : ""})`,
  };
  const got = Object.entries(ins).map(([t, q], k) => `${t}=${A.sql(`begin; ${q(u(300 + k))} returning firm_id; rollback;`)}`);
  ok("CS-W2 DW3.2 pass: an insert with no firm gets its case's firm, in each of the four tables", got.every((x) => x.endsWith(`=${F1}`)), got);
  const named = Object.entries(ins).map(([, q], k) => A.err(`begin; ${q(u(310 + k), F2)}; rollback;`));
  ok("CS-W2 DW3.2 fail: an insert naming the other Sample firm is refused, in each of the four tables", named.every((e) => /case_firm_fill: a \w+ row's firm must be its runtime_case row's firm/.test(e)), named.map((e) => e.slice(0, 100)));
  const asB = A.err(`begin; set local app.firm_id = '${F2}'; ${ins.case_task(u(320))}; rollback;`);
  ok("CS-W2 DW3.2 fail: with app.firm_id set to firm B, a task on a firm A case is refused", /case_firm_fill/.test(asB), asB.slice(0, 120));
  ok("CS-W2 DW3.2 pass: with app.firm_id set to firm A, the same task goes in", A.err(`begin; set local app.firm_id = '${F1}'; ${ins.case_task(u(321))}; rollback;`) === "");

  // ---------------------------------------------------------------- DW3.3: each composite key (fill and guards set aside), the fixed firm
  const keyCase = (t: string, fk: string, q: string) => {
    const e = A.err(`begin; alter table ${t} disable trigger user; ${q}; rollback;`);
    return [fk, new RegExp(`violates foreign key constraint "${fk}"`).test(e) ? "refused" : e.slice(0, 160)] as const;
  };
  const task = (over: Record<string, string>) => { const v = { case_id: a.K, filing_id: a.FL, item_id: a.IT, stage_id: a.ST, ...over };
    return `insert into case_task (id, workspace_id, case_id, filing_id, item_id, kind, state, done_by, done_at, words, created_by, stage_id, firm_id) values ('${u(330)}', '${W}', '${v.case_id}', '${v.filing_id}', '${v.item_id}', 'after_filing_change', 'done', 'x', now(), 'X', 'x', '${v.stage_id}', '${F1}')`; };
  const keys = [
    keyCase("case_team_member", "case_team_member_case_id_firm_id_fkey", ins.case_team_member(u(331), F1).replace(`'${a.K}'`, `'${b.K}'`)),
    keyCase("pack_work_pin", "pack_work_pin_case_id_firm_id_fkey", ins.pack_work_pin(u(332), F1).replace(`'${a.K}'`, `'${b.K}'`)),
    keyCase("case_participant", "case_participant_case_id_firm_id_fkey", ins.case_participant(u(333), F1).replace(`'${a.K}'`, `'${b.K}'`)),
    keyCase("case_task", "case_task_case_id_firm_id_fkey", task({ case_id: b.K })),
    keyCase("case_task", "case_task_filing_id_firm_id_fkey", task({ filing_id: b.FL })),
    keyCase("case_task", "case_task_item_id_firm_id_fkey", task({ item_id: b.IT })),
    keyCase("case_task", "case_task_stage_id_firm_id_fkey", task({ stage_id: b.ST })),
  ];
  ok("CS-W2 DW3.3 fail: through each of the seven composite keys, a firm A row cannot name a firm B parent (fill and guards set aside)", keys.length === 7 && keys.every(([, r]) => r === "refused"), keys.filter(([, r]) => r !== "refused"));
  ok("CS-W2 DW3.3 pass: the same task with all its parents of its own firm goes in", A.err(`begin; alter table case_task disable trigger user; ${task({})}; rollback;`) === "");
  // CS-W4 part 2 walls case_team_member, case_participant and case_task: xr_app writes in its firm (F1, as the API does), so
  // the row is seen; the wall's first gate refuses a row moved to F2 before the firm guard runs. Either keeps the firm.
  const inF1 = (q: string) => A.err(`begin; select set_config('app.firm_id', '${F1}', true); ${q}; commit;`, "xr_app");
  const keepsFirm = (e: string) => /case_cases_firm_fixed: a \w+ row keeps its firm|new row violates row-level security policy for table "\w+"[\s\S]*platform_firm_first/.test(e);
  const moved = [
    inF1(`update case_team_member set case_id = '${b.K}', firm_id = '${F2}' where id = '${a.TM}'`),
    inF1(`update case_participant set case_id = '${b.K}', firm_id = '${F2}' where id = '${a.PA}'`),
    inF1(`update case_task set firm_id = '${F2}' where id = '${a.TK}'`),
    A.err(`update pack_work_pin set firm_id = '${F2}' where id = '${a.PIN}'`),
  ];
  ok("CS-W2 DW3.3 fail: a row's firm never changes, not even with its case moved to the other firm's case together (which the keys alone would let through), as xr_app and as owner (for the pin, the firm guard answers before the pin guard: review r1 n3)",
    moved.every(keepsFirm) && /case_cases_firm_fixed/.test(moved[3]), moved.map((e) => e.slice(0, 100)));
  ok("CS-W2 DW3.3 pass: an update that keeps the firm still works (a team member ended, as team.ts does, in its firm)",
    A.sql(`begin; select set_config('app.firm_id', '${A.sql(`select firm_id from case_team_member where id = '${g.TM}'`)}', true); with x as (update case_team_member set ended_at = now(), ended_by = 'user-O', end_reason = 'Sample' where id = '${g.TM}' returning 1) select count(*) from x; rollback;`, "xr_app").split("\n").pop() === "1");
  A.sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id) values ('${u(14)}', '${W}', '${CMB}', 'W2C-4', 'user-P', 'user-O', 'sample-firm', 'C-2026-00004', '${F1}');
    insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by, firm_id) values ('${u(24)}', '${W}', '${u(14)}', 'user-O', 'OFFICER', 'user-O', '${F1}')`);
  const moveCase = A.err(`begin; alter table runtime_case disable trigger case_firm_fixed; update runtime_case set firm_id = '${F2}' where id = '${u(14)}'; rollback;`);   // CS-W1 part 2's guard set aside, so the key answers
  ok("CS-W2 DW3.3 fail: a case's firm cannot move while its team member names it (ON UPDATE RESTRICT on case_team_member's key)", /violates RESTRICT setting of foreign key constraint "case_team_member_case_id_firm_id_fkey"/.test(moveCase), moveCase.slice(0, 160));

  // ---------------------------------------------------------------- DW3.4: names, rights, the pin guard
  ok("CS-W2 DW3.4 pass: the migration adds exactly one function, case_cases_firm_fixed", added.join(",") === "case_cases_firm_fixed", added);
  const defs = A.sql(`select string_agg(proname || ':' || prosecdef || ':' || coalesce(array_to_string(proconfig, ';'), ''), ' | ' order by proname) from pg_proc where proname like 'case_cases_%'`);
  ok("CS-W2 DW3.4 fail: it is not SECURITY DEFINER and pins its search_path with pg_temp last", !defs.includes(":true:") && defs.split(" | ").every((d) => /search_path=pg_catalog, public, pg_temp$/.test(d)), defs);
  const trig = A.sql(`select string_agg(c.relname || ':' || t.tgname || ':' || t.tgenabled::text, ',' order by 1) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname like 'case_cases_%' and c.relname = any('{${TABLES.join(",")}}')`).split(",");   // 3b's tables have their own (check_csw2_cases_3b.ts)
  ok("CS-W2 DW3.4 pass: the fill and the guard are on each of the four tables and fire ALWAYS (A)", trig.length === 8 && trig.every((x) => x.endsWith(":A")), trig);
  const pin = A.err(`update pack_work_pin set reason = 'Other' where id = '${a.PIN}'`);
  ok("CS-W2 DW3.4 fail: the pin guard still refuses every other update of a pin (only the migration's fill from empty got past it)", /runtime_pin_frozen: a case's pin to its release never changes/.test(pin), pin.slice(0, 100));
} finally { A.drop(); }

const B = scratch("bad");
try {
  const [a, b] = [ids(1), ids(2)];
  B.sql(seedBase + caseRows(1, "sample-firm", F1) + caseRows(2, "sample-solo", F2) + `
    update case_task set stage_id = '${b.ST}' where id = '${a.TK}';`);
  let stop = "";
  try { B.file(join(MIG, NEW, "migration.sql")); } catch (e) { stop = String((e as { stderr?: string }).stderr ?? e); }
  ok("CS-W2 DW3.1 fail: a sample-firm task under sample-solo's stage stops the migration, naming the row and how to migrate again",
    new RegExp(`CS-W2 cases stopped: .*case_task ${a.TK} \\(stage_id names a row of another firm\\).*migrate resolve --rolled-back ${NEW}`).test(stop), stop.slice(0, 300));
  const half = TABLES.map((t) => B.sql(`select count(*) filter (where firm_id is not null) from ${t}`)).join(",");
  ok("CS-W2 DW3.1 pass: the stop is one transaction with the backfill: no row of the four tables was filled", half === "0,0,0,0", half);
} finally { B.drop(); }

// Break m1: a task naming a filing that is gone (a forced restore) stops the migration in its own words, before any key.
const D = scratch("gone");
try {
  const a = ids(1);
  D.sql(seedBase + caseRows(1, "sample-firm", F1) + `
    set session_replication_role = replica; delete from filing_item where filing_id = '${a.FL}'; delete from filing where id = '${a.FL}';`);
  let stop = "";
  try { D.file(join(MIG, NEW, "migration.sql")); } catch (e) { stop = String((e as { stderr?: string }).stderr ?? e); }
  ok("CS-W2 DW3.1 fail (break m1): a task whose filing and item are gone stops the migration, naming the row, not with a key's words",
    new RegExp(`CS-W2 cases stopped: .*case_task ${a.TK} \\(no such (filing|item)\\)`).test(stop) && !/violates foreign key/.test(stop), stop.slice(0, 300));
} finally { D.drop(); }

// ------------------------------------------------------------------------------------------ 2. W3 on the copy (API)
if (!copySql(`select 1 from combination c join config_release r on r.combination_id = c.id where c.combination_key = 'vv.single' limit 1`)) {
  const tsx = join(STUDIO, "node_modules", ".bin", "tsx"), ts = ["--tsconfig", join(STUDIO, "api", "tsconfig.json")], args = [process.argv[2] ?? "4440", process.argv[3] ?? "xr_studio_accept"];
  // Their own checks may report a known failure (exit 1); the release they make is what this suite needs, checked below.
  for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"]) spawnSync(tsx, [...ts, join(STUDIO, f), ...args], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 });
}
const vv = needVisitorVisa();
const c = await openCase(vv);
const firm = copySql(`select firm_id from runtime_case where id = '${c.id}'`);
const rows = ["case_team_member", "pack_work_pin", "case_participant"].map((t) => `${t}=${copySql(`select count(*) || ':' || count(*) filter (where firm_id is distinct from '${firm}') from ${t} where case_id = '${c.id}'`)}`);
ok("CS-W2 W3 pass: a case opened through the API (unchanged): its team, its pin and its participants each carry the case's firm",
  !!firm && rows.every((r) => /=[1-9]\d*:0$/.test(r)), rows);
const off = TABLES.map((t) => `${t}=${copySql(`select count(*) from ${t} x join runtime_case k on k.id = x.case_id where x.firm_id is distinct from k.firm_id`)}`);
ok("CS-W2 W3 fail: no row of the four tables on the copy is of a firm other than its case's, or empty", off.every((x) => x.endsWith("=0")), off);
process.exit(summary() ? 1 : 0);
