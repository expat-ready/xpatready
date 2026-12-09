// CS-W2 part cases, second half 3b (Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 3; contract v0.1
// §8 steps 2, 2a and 3, conditions 1 and 3; P-575, P-588 (4)): the platform firm on party, party_profile and
// party_relationship (the party's set in code, runtime.ts), and the default, fill and case key on case_decision and
// case_milestone. Each named case has a pass and a fail.
//   1. a scratch database: every migration before 20261203063000_cases__csw2_cases_party_firm_id, two Sample firms, a case
//      of each with its own principal (and, on sample-firm, a spouse related to the principal), a party on both firms'
//      cases, a party on no case, a decision and a milestone on each case; then the migration and every later one.
//      DW3.1 (backfill), DW3.2 (fill), DW3.3 (each composite key, the fixed firm), DW3.4 (names, INVOKER, ALWAYS). A second
//      scratch database: a relationship between parties of two firms stops the migration with words (DW3.1 fail).
//   2. the isolated copy this suite runs on: W3, a case opened through the API with a family (unchanged): its parties,
//      their profiles and relationships carry the case's firm.
// Releases Visitor visa on the copy when missing (as check_csw2_cases.ts). `migrate diff` empty is check_prisma_schema.ts's
// (M). No model call (US$0).
//   zsh studio/tools/isolated.sh rt_csw2c 4493 start && tsx studio/tests/check_csw2_cases_3b.ts 4493 xr_studio_rt_csw2c
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { FAMILY, call, needVisitorVisa, openCase, sql as copySql } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), NEW = "20261203063000_cases__csw2_cases_party_firm_id";
const BIN = "/opt/homebrew/opt/postgresql@18/bin", HOST = "127.0.0.1:54329", pg = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SHA = "0".repeat(64);
const TABLES = ["party", "party_profile", "party_relationship", "case_decision", "case_milestone"];
const [W, CMB, F1, F2, REL] = [u(1), u(2), u(3), u(4), u(7)];
// Parties: P1 (sample-firm's principal), P1S (its spouse), P2 (sample-solo's principal), PS (on both firms' cases), PO (on none).
const [P1, P1S, P2, PS, PO] = [u(601), u(602), u(603), u(604), u(605)];

function scratch(name: string) {
  const DB = `xr_studio_csw2c3b_${name}_${process.pid}`, url = (user = "xr_studio") => `postgresql://${user}@${HOST}/${DB}`;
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

const ids = (n: number) => ({ K: u(10 + n), ST: u(20 + n), APP: u(500 + n * 10), PRI: u(501 + n * 10), SH: u(502 + n * 10), SP: u(503 + n * 10), PA: u(80 + n), PB: u(85 + n), PC: u(88 + n), DEC: u(700 + n), MS: u(710 + n) });
const party = (id: string) => `insert into party (id, workspace_id) values ('${id}', '${W}'); insert into party_profile (id, workspace_id, party_id, display_name) values (gen_random_uuid(), '${W}', '${id}', 'Sample ${id.slice(-3)}');`;
const caseRows = (n: number, key: string, firm: string, principal: string, spouse?: string) => {
  const i = ids(n), f = `'${firm}'`;
  return `
    insert into runtime_case (id, workspace_id, combination_id, reference, client_actor_id, created_by, firm_key, case_number, firm_id) values ('${i.K}', '${W}', '${CMB}', 'W2C3B-${n}', 'user-P', 'user-O', '${key}', 'C-2026-0000${n}', ${f});
    insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${i.APP}', '${W}', '${principal}', 'case', 'The application'), ('${i.PRI}', '${W}', '${principal}', 'principal', 'Client ${n}'), ('${i.SH}', '${W}', '${PS}', 'child', 'Shared ${n}');
    insert into case_stage (id, workspace_id, case_id, firm_key, ord, stage_key, staff_name, client_name, combination_id, state, application_subject_id, started_from, firm_id) values ('${i.ST}', '${W}', '${i.K}', '${key}', 1, 'vv', 'V', 'V', '${CMB}', 'CURRENT', '${i.APP}', 'BEGIN', ${f});
    insert into case_participant (id, workspace_id, case_id, subject_id, role, "order") values ('${i.PA}', '${W}', '${i.K}', '${i.PRI}', 'principal', 1), ('${i.PB}', '${W}', '${i.K}', '${i.SH}', 'child', 3);
    ${spouse ? `insert into answer_subject (id, workspace_id, party_id, subject_kind, label) values ('${i.SP}', '${W}', '${spouse}', 'spouse_or_partner', 'Spouse ${n}');
    insert into case_participant (id, workspace_id, case_id, subject_id, role, "order") values ('${i.PC}', '${W}', '${i.K}', '${i.SP}', 'spouse_or_partner', 2);
    insert into party_relationship (id, workspace_id, from_party_id, to_party_id, relationship_type) values ('${u(720 + n)}', '${W}', '${principal}', '${spouse}', 'SPOUSE');` : ""}
    insert into case_decision (id, firm_id, case_id, kind, outcome, decided_on, recorded_by) values ('${i.DEC}', ${f}, '${i.K}', 'WITHDRAWAL', 'WITHDRAWN', current_date, 'staff:x');
    insert into case_milestone (id, firm_id, case_id, milestone_key, occurred_on, recorded_by) values ('${i.MS}', ${f}, '${i.K}', 'biometrics', current_date, 'staff:x');`;
};
const seedBase = `set session_replication_role = replica;
  insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('${F1}', 'sample-firm', 'Sample Firm', 'CA', 'a@sample-firm.example.com', now()), ('${F2}', 'sample-solo', 'Sample Solo', 'CA', 'a@sample-solo.example.com', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${W}', 'vv.single', 'Visitor visa', '[]', 't');
  ${[P1, P1S, P2, PS, PO].map(party).join("\n  ")}
  insert into config_release (id, workspace_id, combination_id, version, status, snapshot, sha256, summary, author_id, submitter_id, approver_id, basis) values ('${REL}', '${W}', '${CMB}', 1, 'RELEASED', '{}', '${SHA}', '{}', 'a', 'b', 'c', 'SAMPLE');`;
const seed = seedBase + caseRows(1, "sample-firm", F1, P1, P1S) + caseRows(2, "sample-solo", F2, P2);

// ------------------------------------------------------------------------------------------ 1. the scratch database
const A = scratch("mig");
try {
  A.sql(seed);
  const procs = () => A.sql(`select string_agg(p.proname, ',' order by 1) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`).split(",");
  const before = new Set(procs());
  A.file(join(MIG, NEW, "migration.sql"));
  const added = procs().filter((p) => !before.has(p));
  A.rest();
  const [a, b] = [ids(1), ids(2)];
  const firmOf = (t: string, where: string) => A.sql(`select coalesce(string_agg(coalesce(firm_id::text, '-'), ',' order by 1), 'none') from ${t} where ${where}`);
  const nm = (f: string) => f === F1 ? "A" : f === F2 ? "B" : f;

  // ---------------------------------------------------------------- DW3.1: the backfill
  const got = { P1: firmOf("party", `id = '${P1}'`), P1S: firmOf("party", `id = '${P1S}'`), P2: firmOf("party", `id = '${P2}'`),
    profiles: [P1, P1S, P2].map((p) => nm(firmOf("party_profile", `party_id = '${p}'`))).join(""), rel: firmOf("party_relationship", `from_party_id = '${P1}'`) };
  ok("CS-W2 DW3.1 pass: after the migration each party on one firm's cases carries that firm, and so do its profile and its relationship (A, A, B)",
    got.P1 === F1 && got.P1S === F1 && got.P2 === F2 && got.profiles === "AAB" && got.rel === F1, got);
  const amb = { PS: firmOf("party", `id = '${PS}'`), PO: firmOf("party", `id = '${PO}'`), profiles: firmOf("party_profile", `party_id in ('${PS}', '${PO}')`) };
  ok("CS-W2 DW3.1 fail: a party on cases of two firms, or on no case, is given no firm (nor its profile): no firm is guessed",
    amb.PS === "-" && amb.PO === "-" && amb.profiles === "-,-", amb);
  const dm = ["case_decision", "case_milestone"].map((t) => `${t}=${A.sql(`select count(*) filter (where x.firm_id = k.firm_id) || '/' || count(*) from ${t} x join runtime_case k on k.id = x.case_id`)}`);
  ok("CS-W2 DW3.1 pass: the born-after decisions and milestones keep their case's firm (2 of 2 each)", dm.every((x) => x.endsWith("=2/2")), dm);

  // ---------------------------------------------------------------- DW3.2: the fill on insert
  const prof = (party: string, firm = "", id = u(800)) => `insert into party_profile (id, workspace_id, party_id, display_name${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${party}', 'X'${firm ? `, '${firm}'` : ""})`;
  const rel = (from: string, to: string, firm = "", id = u(810)) => `insert into party_relationship (id, workspace_id, from_party_id, to_party_id, relationship_type${firm ? ", firm_id" : ""}) values ('${id}', '${W}', '${from}', '${to}', 'CHILD'${firm ? `, '${firm}'` : ""})`;
  const dec = (c: string, firm = "", id = u(820)) => `insert into case_decision (id, case_id, kind, outcome, decided_on, recorded_by${firm ? ", firm_id" : ""}) values ('${id}', '${c}', 'WITHDRAWAL', 'WITHDRAWN', current_date, 'staff:y'${firm ? `, '${firm}'` : ""})`;
  const mil = (c: string, firm = "", id = u(830)) => `insert into case_milestone (id, case_id, milestone_key, occurred_on, recorded_by${firm ? ", firm_id" : ""}) values ('${id}', '${c}', 'interview', current_date, 'staff:y'${firm ? `, '${firm}'` : ""})`;
  const newParty = (firm = "") => `insert into party (id, workspace_id${firm ? ", firm_id" : ""}) values ('${u(840)}', '${W}'${firm ? `, '${firm}'` : ""})`;
  const fill = [
    `profile=${nm(A.sql(`begin; delete from party_profile where party_id = '${P2}'; ${prof(P2)} returning firm_id; rollback;`).split("\n").pop()!)}`,
    `relationship=${nm(A.sql(`begin; ${rel(P1, P1S)} returning firm_id; rollback;`))}`,
    `decision=${nm(A.sql(`begin; ${dec(b.K)} returning firm_id; rollback;`))}`,
    `milestone=${nm(A.sql(`begin; ${mil(a.K)} returning firm_id; rollback;`))}`,
  ];
  ok("CS-W2 DW3.2 pass: an insert with no firm gets its parent's firm: a profile its party's, a relationship its from-party's, a decision and a milestone their case's",
    fill.join(",") === "profile=B,relationship=A,decision=B,milestone=A", fill);
  const named = [
    A.err(`begin; delete from party_profile where party_id = '${P1}'; ${prof(P1, F2)}; rollback;`),
    A.err(`begin; ${rel(P1, P1S, F2)}; rollback;`),
    A.err(`begin; ${dec(a.K, F2)}; rollback;`),
    A.err(`begin; ${mil(b.K, F1)}; rollback;`),
  ];
  ok("CS-W2 DW3.2 fail: an insert naming the other Sample firm is refused, in each of the four children",
    /case_cases_party_firm_fill: a party_profile row's firm must be its party's firm/.test(named[0]) && /case_cases_party_firm_fill: a party_relationship row's firm/.test(named[1])
    && named.slice(2).every((e) => /case_firm_fill: a case_(decision|milestone) row's firm must be its runtime_case row's firm/.test(e)), named.map((e) => e.slice(0, 110)));
  const asB = [A.err(`begin; set local app.firm_id = '${F2}'; ${mil(a.K)}; rollback;`), A.err(`begin; set local app.firm_id = '${F2}'; ${rel(P1, P1S)}; rollback;`)];
  ok("CS-W2 DW3.2 fail: with app.firm_id set to firm B, a milestone on a firm A case and a relationship from a firm A party are refused", asB.every((e) => /firm_fill/.test(e)), asB.map((e) => e.slice(0, 110)));
  ok("CS-W2 DW3.2 pass: with app.firm_id set to firm A, the same milestone and relationship go in",
    A.err(`begin; set local app.firm_id = '${F1}'; ${mil(a.K)}; ${rel(P1, P1S)}; rollback;`) === "");
  const parties = [A.sql(`begin; set local app.firm_id = '${F1}'; ${newParty()} returning coalesce(firm_id::text, '-'); rollback;`), A.sql(`begin; ${newParty()} returning coalesce(firm_id::text, '-'); rollback;`)].map((x) => nm(x.split("\n").pop()!));
  ok("CS-W2 DW3.2 pass: a party made with no firm in the call takes the session's firm (A); with no session firm it stays empty (-), as a restore-style seed",
    parties.join(",") === "A,-", parties);
  const under = A.sql(`begin; set local app.firm_id = '${F1}'; delete from party_profile where party_id = '${PO}'; ${prof(PO)} returning coalesce(firm_id::text, '-'); rollback;`).split("\n").pop();
  ok("CS-W2 DW3.2 pass: a profile under a party with no firm stays empty even with a session firm (no key could hold it)", under === "-", under);
  const empty = [A.err(`begin; set local app.firm_id = '${F2}'; ${rel(PO, P1, F2)}; rollback;`), A.err(`begin; ${rel(PO, P1)}; rollback;`), A.err(`begin; ${rel(P1, PO)}; rollback;`)];
  ok("CS-W2 DW3.2 fail (review I1): a relationship between a party with no firm and a party of a firm is refused, from either end, named firm or not",
    empty.every((e) => /case_cases_party_firm_fill: a party_relationship joins two parties of one firm only/.test(e)), empty.map((e) => e.slice(0, 110)));
  const both = A.sql(`begin; set local app.firm_id = '${F1}'; ${rel(PS, PO)} returning coalesce(firm_id::text, '-'); rollback;`).split("\n").pop();
  ok("CS-W2 DW3.2 pass: a relationship between two parties with no firm goes in, with no firm (nothing crosses firms)", both === "-", both);

  // ---------------------------------------------------------------- DW3.3: each composite key (fill and guards set aside), the fixed firm
  const keyCase = (t: string, fk: string, q: string) => {
    const e = A.err(`begin; alter table ${t} disable trigger user; ${q}; rollback;`);
    return [fk, new RegExp(`violates foreign key constraint "${fk}"`).test(e) ? "refused" : e.slice(0, 160)] as const;
  };
  const keys = [
    keyCase("party_profile", "party_profile_party_id_firm_id_fkey", `delete from party_profile where party_id = '${P1}'; ${prof(P1, F2)}`),
    keyCase("party_relationship", "party_relationship_from_party_id_firm_id_fkey", rel(P2, P1S, F1)),
    keyCase("party_relationship", "party_relationship_to_party_id_firm_id_fkey", rel(P1, P2, F1)),
    keyCase("case_decision", "case_decision_case_id_firm_id_fkey", dec(b.K, F1)),
    keyCase("case_milestone", "case_milestone_case_id_firm_id_fkey", mil(a.K, F2)),
  ];
  ok("CS-W2 DW3.3 fail: through each of the five composite keys, a firm A row cannot name a firm B parent (fill and guards set aside); a relationship's two ends are of one firm",
    keys.length === 5 && keys.every(([, r]) => r === "refused"), keys.filter(([, r]) => r !== "refused"));
  ok("CS-W2 DW3.3 pass: the same rows with their parents of their own firm go in", A.err(`begin; alter table party_relationship disable trigger user; alter table case_decision disable trigger user; alter table case_milestone disable trigger user;
    ${rel(P1, P1S, F1)}; ${dec(a.K, F1)}; ${mil(b.K, F2)}; rollback;`) === "");
  const moved = [
    A.err(`begin; select set_config('app.firm_id', '${F1}', true); update party set firm_id = '${F2}' where id = '${P1}'; commit;`, "xr_app"),   // CS-W4 part party: walled, so in its firm, as party_profile below
    A.err(`update party set firm_id = '${F1}' where id = '${PO}'`, "xr_app"),   // CS-W4 part party: a party with no firm reads as none behind the wall: nothing changes (checked below)
    A.err(`begin; select set_config('app.firm_id', '${F1}', true); update party_profile set firm_id = '${F2}' where party_id = '${P1}'; commit;`, "xr_app"),   // CS-W4: walled, so in its firm, as the API writes; the first gate refuses (42501)
    A.err(`update party_relationship set firm_id = null where from_party_id = '${P1}'`),
  ];
  ok("CS-W2 DW3.3 fail: a party's, profile's or relationship's firm never changes once written, not even from empty, as xr_app and as owner",
    moved.every((e, i) => (i === 1 && e === "" && A.sql(`select coalesce(firm_id::text, '-') from party where id = '${PO}'`) === "-")
      || /case_cases_firm_fixed: a \w+ row keeps its firm|new row violates row-level security policy for table "party(_profile)?"|platform_firm_first/.test(e)), moved.map((e) => e.slice(0, 100)));
  A.sql(`set session_replication_role = origin; ${rel(PS, PO, "", u(850))}`);
  // CS-W4 part 2 walls party_relationship: xr_app writes in a firm (F1, as the API does). The empty-firm relationship u(850)
  // is behind the wall in every firm, so re-pointing it changes nothing (0 rows, checked as the owner); F1's own one is
  // refused by the firm-fill check.
  const inF1 = (q: string) => A.err(`begin; select set_config('app.firm_id', '${F1}', true); ${q}; commit;`, "xr_app");
  const r850 = () => A.sql(`select from_party_id || '>' || to_party_id from party_relationship where id = '${u(850)}'`);
  const r850Before = r850();
  const repoint = [
    inF1(`update party_relationship set from_party_id = '${P1}', to_party_id = '${P2}' where id = '${u(850)}'`),
    inF1(`update party_relationship set from_party_id = '${P1}', to_party_id = '${P1S}' where id = '${u(850)}'`),
    inF1(`update party_relationship set to_party_id = '${P2}' where from_party_id = '${P1}' and firm_id = '${F1}'`),
  ];
  const fillRefused = (e: string) => /case_cases_party_firm_fill: a party_relationship (joins two parties of one firm only|row's firm must be its party's firm)/.test(e);
  ok("CS-W2 DW3.3 fail (break M2): a relationship cannot be re-pointed across firms, nor an empty one onto parties of a firm (the keys skip an empty firm), as xr_app",
    repoint.slice(0, 2).every((e) => e === "" || fillRefused(e)) && r850() === r850Before && fillRefused(repoint[2]), { repoint: repoint.map((e) => e.slice(0, 110)), before: r850Before, after: r850() });
  ok("CS-W2 DW3.3 pass: an update that keeps the firm still works (a profile's name changed)", A.err(`begin; update party_profile set display_name = 'Renamed (Sample)' where party_id = '${P1}'; rollback;`, "xr_app") === "");

  // ---------------------------------------------------------------- DW3.4: names, rights, ALWAYS
  ok("CS-W2 DW3.4 pass: the migration adds exactly one function, case_cases_party_firm_fill", added.join(",") === "case_cases_party_firm_fill", added);
  const defs = A.sql(`select string_agg(proname || ':' || prosecdef || ':' || coalesce(array_to_string(proconfig, ';'), ''), ' | ' order by proname) from pg_proc where proname like 'case_cases_%'`);
  ok("CS-W2 DW3.4 fail: no case_cases_ function is SECURITY DEFINER, and each pins its search_path with pg_temp last", !defs.includes(":true:") && defs.split(" | ").every((d) => /search_path=pg_catalog, public, pg_temp$/.test(d)), defs);
  const trig = A.sql(`select string_agg(c.relname || ':' || t.tgname || ':' || t.tgenabled::text, ',' order by 1) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname like 'case_cases_%' and c.relname = any('{${TABLES.join(",")}}')`).split(",");
  ok("CS-W2 DW3.4 pass: the guard on the party trio, the fill on its two children and on decision and milestone, seven triggers, each ALWAYS (A)",
    trig.length === 7 && trig.every((x) => x.endsWith(":A")), trig);
  const still = A.err(`update case_decision set note = 'x' where id = '${a.DEC}'`);
  ok("CS-W2 DW3.4 fail: a decision still refuses every change (its own insert-only guard is untouched)", /case_decision/.test(still) && still !== "", still.slice(0, 100));
} finally { A.drop(); }

const B = scratch("bad");
try {
  B.sql(seed + `
    insert into party_relationship (id, workspace_id, from_party_id, to_party_id, relationship_type) values ('${u(730)}', '${W}', '${P1}', '${P2}', 'SPOUSE');`);
  let stop = "";
  try { B.file(join(MIG, NEW, "migration.sql")); } catch (e) { stop = String((e as { stderr?: string }).stderr ?? e); }
  ok("CS-W2 DW3.1 fail: a relationship between a sample-firm party and a sample-solo party stops the migration, naming the row and how to migrate again",
    new RegExp(`CS-W2 cases 3b stopped: .*party_relationship ${u(730)} \\(its two parties are of two firms\\).*migrate resolve --rolled-back ${NEW}`).test(stop) && !/violates foreign key/.test(stop), stop.slice(0, 300));
  const half = B.sql(`select count(*) filter (where firm_id is not null) from party`);
  ok("CS-W2 DW3.1 pass: the stop is one transaction with the backfill: no party was filled", half === "0", half);
} finally { B.drop(); }

// Break M1: a firm set on the migrating session (here on the database, so every psql session has it) is not written on the
// rows that were there: the columns are added with no default, and the default is set after the backfill.
const S = scratch("sess");
try {
  S.sql(seed);
  S.sql(`alter database current_database_placeholder set app.firm_id = '${F2}'`.replace("current_database_placeholder", S.sql("select current_database()")));
  S.file(join(MIG, NEW, "migration.sql"));
  const got = S.sql(`select string_agg(coalesce(firm_id::text, '-'), ',' order by id) from party`).split(",").map((f) => f === F1 ? "A" : f === F2 ? "B" : f).join("");
  ok("CS-W2 DW3.1 fail (break M1): with a firm set on the migrating session, each party still gets its own cases' firm, and the two with none stay empty (A A B - -)", got === "AAB--", got);
  const after = S.sql(`insert into party (id, workspace_id) values ('${u(860)}', '${W}') returning firm_id`);
  ok("CS-W2 DW3.1 pass: after the migration the session's firm is the default for a new party", after === F2, after);
} finally { S.drop(); }

// ------------------------------------------------------------------------------------------ 2. W3 on the copy (API)
if (!copySql(`select 1 from combination c join config_release r on r.combination_id = c.id where c.combination_key = 'vv.single' limit 1`)) {
  const tsx = join(STUDIO, "node_modules", ".bin", "tsx"), ts = ["--tsconfig", join(STUDIO, "api", "tsconfig.json")], args = [process.argv[2] ?? "4440", process.argv[3] ?? "xr_studio_accept"];
  // Their own checks may report a known failure (exit 1); the release they make is what this suite needs, checked below.
  for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"]) spawnSync(tsx, [...ts, join(STUDIO, f), ...args], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 });
}
const vv = needVisitorVisa();
const c = await openCase(vv, FAMILY);
const firm = copySql(`select firm_id from runtime_case where id = '${c.id}'`);
const of = (q: string) => copySql(q) ?? "?";
const people = `select distinct s.party_id from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${c.id}'`;
const rows = [
  `party=${of(`select count(*) || ':' || count(*) filter (where firm_id is distinct from '${firm}') from party where id in (${people})`)}`,
  `party_profile=${of(`select count(*) || ':' || count(*) filter (where firm_id is distinct from '${firm}') from party_profile where party_id in (${people})`)}`,
  `party_relationship=${of(`select count(*) || ':' || count(*) filter (where firm_id is distinct from '${firm}') from party_relationship where from_party_id in (${people})`)}`,
];
ok("CS-W2 W3 pass: a case opened through the API with a family (unchanged): every party on it (the principal at opening, the others added), its profile and the relationships carry the case's firm",
  !!firm && rows.every((r) => /=[1-9]\d*:0$/.test(r)) && Number(rows[0].split("=")[1].split(":")[0]) === FAMILY.length, rows);
const off = [
  `party_profile=${of(`select count(*) from party_profile x join party p on p.id = x.party_id where x.firm_id is distinct from p.firm_id`)}`,
  `party_relationship=${of(`select count(*) from party_relationship x join party p on p.id = x.from_party_id join party q on q.id = x.to_party_id where x.firm_id is distinct from p.firm_id or (x.firm_id is not null and q.firm_id is distinct from x.firm_id)`)}`,
  `case_decision=${of(`select count(*) from case_decision x join runtime_case k on k.id = x.case_id where x.firm_id is distinct from k.firm_id`)}`,
  `case_milestone=${of(`select count(*) from case_milestone x join runtime_case k on k.id = x.case_id where x.firm_id is distinct from k.firm_id`)}`,
];
ok("CS-W2 W3 fail: no profile, relationship, decision or milestone on the copy is of a firm other than its parent's", off.every((x) => x.endsWith("=0")), off);

// Code Review f-77b72dcf: a case whose principal the backfill left with no firm (one found on two firms' cases; made here by
// emptying it as the owner, guards set aside) still takes a new person, and the relationship's two ends stay of one firm.
const legacy = await openCase(vv, FAMILY.filter((p) => p.role === "principal"));
const pp = copySql(`select s.party_id from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${legacy.id}' and p.role = 'principal'`);
// CS-W2 part answers: the principal's subjects and their answers carry the party's firm under a composite key, so they are
// emptied with it (the append-only guards and the fixed-firm guards set aside by name; the keys still checked).
const appendOnly = (v: string) => [["client_canonical_answer", "trg_answer_append_only"], ["client_fact_record", "trg_fact_record_append_only"], ["client_group_answer", "trg_group_answer_append_only"]].map(([t, g]) => `alter table ${t} ${v} trigger ${g};`).join(" ");
const guards = (on: boolean) => ["party", "party_profile", "party_relationship", "answer_subject", "client_canonical_answer", "client_fact_record", "client_group_answer"].map((t) => `alter table ${t} ${on ? "enable always" : "disable"} trigger case_cases_firm_fixed;`).join(" ");
const emptyErr = ((q: string) => { try { execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@${HOST}/${process.argv[3] ?? "xr_studio_accept"}`, "-X", "-v", "ON_ERROR_STOP=1", "-Atc", q], { stdio: ["ignore", "pipe", "pipe"] }); return ""; } catch (e) { return String((e as { stderr?: Buffer }).stderr ?? e); } })(`begin; ${guards(false)} ${appendOnly("disable")} update party_profile set firm_id = null where party_id = '${pp}';
  ${["client_canonical_answer", "client_fact_record", "client_group_answer"].map((t) => `update ${t} set firm_id = null where subject_id in (select id from answer_subject where party_id = '${pp}');`).join(" ")}
  update answer_subject set firm_id = null where party_id = '${pp}';
  update party_relationship set firm_id = null where '${pp}' in (from_party_id, to_party_id); update party set firm_id = null where id = '${pp}'; set constraints all immediate; ${guards(true)} ${appendOnly("enable")} commit;`);
const emptied = emptyErr || copySql(`select coalesce(firm_id::text, '-') from party where id = '${pp}'`);
const peopleBefore = of(`select count(*) from case_participant where case_id = '${legacy.id}'`);
const added = await call("POST", `/runtime/cases/${legacy.id}/people`, { role: "spouse_or_partner", displayName: "Sample Spouse Legacy" }, legacy.officer);
const legacyRel = of(`select count(*) || ':' || count(*) filter (where x.firm_id is null and q.firm_id is null) from party_relationship x join party q on q.id = x.to_party_id where x.from_party_id = '${pp}'`);
// CS-W4 part 1 (Lead 34): answer_subject is walled, so a principal whose records have no firm is read by no firm: the case
// is refused in words (409, Runtime.whole), never a bare 500, and nothing is written, so never two firms.
ok("CS-W2 W3 fail (review f-77b72dcf, CS-W4): adding a person to a case whose principal has no firm is refused in words (409), and nothing is written: no new person, no relationship, never two firms",
  emptied === "-" && added.status === 409 && /not all recorded under the case's firm/.test(added.body?.detail ?? "") && legacyRel === "0:0" && of(`select count(*) from case_participant where case_id = '${legacy.id}'`) === peopleBefore, { emptied, status: added.status, legacyRel, peopleBefore, body: added.body });
process.exit(summary() ? 1 : 0);
