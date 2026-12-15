// CS-98a (BACKLOG row CS-98a, R1.98 LMIA case side, P-916; AG-17-3, -7, -12, -14, -22, -26, -37, -43, -44): the LMIA
// file's own tables, migration <stamp>_shared__cs98a_lmia_file. On a scratch database built with every migration up
// to and including that one (measured right after its own migration, never assuming it is the newest: rows rev 16.7),
// written as the app (SET ROLE xr_app, app.firm_id = the firm), as CS-98b-e will. Each Done-when line a pass and a fail:
// * DW1 one corp_job per case: the first is stored, a second for the same case is refused;
// * DW2 a position on another firm's file, and a worker of another firm, are refused by the composite keys;
// * DW3 positions approved above requested cannot be stored, equal can;
// * DW4 firm_id fills itself from app.firm_id with no code passing it; with no firm set nothing is written;
// * DW5 a corp_case_link (and a position's permit case) to another firm's case is refused, to the firm's own case stored;
//   a permit case is never the file's own; a named permit case cannot be deleted, a link goes with its target (breaker M1,
//   m2); a row's firm never changes, even past the wall (breaker m1);
// * DW6 the migration re-stamps cleanly: applied after every other migration (a later stamp) it gives the same corp_
//   objects as in stamp order (P-600 (d)); its rollback leaves no corp_ object;
// * DW7 PF-12's wall: firm B sees none of firm A's rows and cannot write one naming firm A;
// * DW11 a current_step outside AG-17-14's steps is refused by the database; the (firm_id, current_step) index exists.
// The demo reset and the C10.1 checkpoint load (Done-when line 7) are their own suites, run unchanged (PR body).
// Cases and clients are written as the owner with the database's triggers off (replica role), as only the corp_ tables
// are under test. No server, no browser, no model call (US$0). Every value is Sample.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cs98a_corporate_schema.ts
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = readdirSync(MIG).find((d) => /^\d{14}_shared__cs98a_lmia_file$/.test(d));
if (!NEW) throw new Error("CS-98a: no migration folder <stamp>_shared__cs98a_lmia_file");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cs98a_${process.pid}`, DB2 = `xr_studio_cs98a_late_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const psql = (db: string, q: string) => spawnSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-At", "-c", q], { encoding: "utf8" });
const sql = (q: string, db = DB) => { const r = psql(db, q); if (r.status !== 0) throw new Error(`${q.slice(0, 120)}: ${r.stderr}`); return r.stdout.trim(); };
/** One statement as the app in `firm` (null: no firm set): { ok, err } with the database's message. */
const asApp = (firm: string | null, q: string) => { const r = psql(DB, `set role xr_app; ${firm ? `set app.firm_id = '${firm}';` : ""} ${q}`); return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr.trim() }; };
const migrate = (db: string, dirs: string[]) => { for (const d of dirs) execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] }); };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
const upTo = all.filter((d) => d <= NEW);
for (const d of [DB, DB2]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]); execFileSync(join(BIN, "createdb"), [...PG, d]); }
try {
  migrate(DB, upTo);
  const FIRM_A = crypto.randomUUID(), FIRM_B = crypto.randomUUID(), W = crypto.randomUUID(), COMB = crypto.randomUUID();
  const seed = (q: string) => sql(`set session_replication_role = replica; ${q}`);
  const cases: Record<string, { client: string; case2: string; case1: string; party: string }> = {};
  seed(`insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${COMB}', '${W}', gen_random_uuid(), 'cs98a.sample', 'LMIA (Sample)', '[]', 'seed:cs98a')`);
  let n = 0;
  for (const [firm, key] of [[FIRM_A, "cs98a-a"], [FIRM_B, "cs98a-b"]]) {
    seed(`insert into platform_firm (id, key, legal_name, operating_name, country_code, status, contact_email, updated_at) values ('${firm}', '${key}', 'Sample ${key}', 'Sample ${key}', 'CA', 'ACTIVE', '${key}@example.test', now())`);
    const client = crypto.randomUUID(), c1 = crypto.randomUUID(), c2 = crypto.randomUUID(), party = crypto.randomUUID();
    seed(`insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_link_pending) values ('${client}', '${W}', '${key}', '${firm}', ${++n}, 'Sample employer ${key}', 'COMPANY', 'seed:cs98a', true)`);
    for (const c of [c1, c2]) seed(`insert into runtime_case (id, workspace_id, combination_id, case_number, reference, client_actor_id, created_by, firm_key, firm_id, client_id) values ('${c}', '${W}', '${COMB}', 'C-2026-${String(++n).padStart(5, "0")}', 'ref ${n}', 'user-P', 'seed:cs98a', '${key}', '${firm}', '${client}')`);
    seed(`insert into party (id, workspace_id, firm_id) values ('${party}', '${W}', '${firm}')`);
    cases[firm] = { client, case1: c1, case2: c2, party };
  }
  const A = cases[FIRM_A], B = cases[FIRM_B];
  const location = (firm: string, client: string) => asApp(firm, `insert into corp_employer_location (client_id, label, address, province, created_by) values ('${client}', 'Head office', '1 Sample St', 'XX', 'staff:seed') returning id`);
  const job = (firm: string, caseId: string, loc: string, extra = "", vals = "") => asApp(firm, `insert into corp_job (case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, created_by${extra}) values ('${caseId}', '${loc}', 'occ.sample', 3000, 'CAD', 40, 'Sample rule', 'Sample duties', 3, '2027-03-01', 12, 'stream.sample', 'staff:seed'${vals}) returning id`);

  // DW4: the firm column fills itself from the session's firm.
  const locA = location(FIRM_A, A.client), locB = location(FIRM_B, B.client);
  ok("CS-98a DW4 pass: a location written with no firm_id takes app.firm_id (firm A)", locA.ok && sql(`select firm_id from corp_employer_location where id = '${locA.out}'`) === FIRM_A, locA.err);
  const none = asApp(null, `insert into corp_employer_location (client_id, label, address, province, created_by) values ('${A.client}', 'X', 'X', 'XX', 'staff:seed')`);
  ok("CS-98a DW4 fail: with no firm set, nothing is written (firm_id NOT NULL, the wall)", !none.ok && sql(`select count(*) from corp_employer_location`) === "2", none.err);

  // DW1: one job per case.
  const j1 = job(FIRM_A, A.case1, locA.out);
  ok("CS-98a DW1 pass: the case's first corp_job is stored, at SET_UP", j1.ok && sql(`select current_step from corp_job where id = '${j1.out}'`) === "SET_UP", j1.err);
  const j2 = job(FIRM_A, A.case1, locA.out);
  ok("CS-98a DW1 fail: a second corp_job for the same case is refused", !j2.ok && /unique/i.test(j2.err), j2.err);
  const jB = job(FIRM_B, B.case1, locB.out);
  ok("CS-98a DW1 pass: firm B's own job on its own case is stored", jB.ok, jB.err);

  // DW2: composite keys.
  const posA = asApp(FIRM_A, `insert into corp_position (case_id, sequence, worker_party_id) values ('${A.case1}', 1, '${A.party}') returning id`);
  ok("CS-98a DW2 pass: a position on the firm's own file, with its own worker, is stored", posA.ok, posA.err);
  const posX = asApp(FIRM_A, `insert into corp_position (case_id, sequence) values ('${B.case1}', 1)`);
  ok("CS-98a DW2 fail: a position on another firm's file is refused by the (case_id, firm_id) key", !posX.ok && /foreign key/i.test(posX.err), posX.err);
  const posW = asApp(FIRM_A, `insert into corp_position (case_id, sequence, worker_party_id) values ('${A.case1}', 2, '${B.party}')`);
  ok("CS-98a DW2 fail: a worker of another firm is refused by the (worker_party_id, firm_id) key", !posW.ok && /foreign key/i.test(posW.err), posW.err);
  const locX = location(FIRM_A, B.client), jobX = job(FIRM_A, A.case2, locB.out);
  ok("CS-98a DW2 fail: a location on another firm's client, and a job on another firm's location, are refused", !locX.ok && !jobX.ok && /foreign key/i.test(locX.err + jobX.err), [locX.err, jobX.err]);
  const ch = asApp(FIRM_A, `insert into corp_recruitment_channel (case_id, kind, where_posted, start_on, created_by) values ('${A.case1}', 'kind.sample', 'Sample board', '2027-01-01', 'staff:seed') returning id`);
  const job2 = job(FIRM_A, A.case2, locA.out);
  const candOther = asApp(FIRM_A, `insert into corp_candidate (case_id, name, received_on, channel_id, created_by) values ('${A.case2}', 'Sample applicant', '2027-01-05', '${ch.out}', 'staff:seed')`);
  const candOwn = asApp(FIRM_A, `insert into corp_candidate (case_id, name, received_on, channel_id, created_by) values ('${A.case1}', 'Sample applicant', '2027-01-05', '${ch.out}', 'staff:seed')`);
  ok("CS-98a DW2 pass+fail: a candidate takes a channel of its own file only", ch.ok && job2.ok && candOwn.ok && !candOther.ok && /foreign key/i.test(candOther.err), [ch.err, job2.err, candOwn.err, candOther.err]);

  // DW3: approved never above requested.
  const up = (v: number) => asApp(FIRM_A, `update corp_job set positions_approved = ${v} where id = '${j1.out}'`);
  const eq = up(3), over = up(4);
  ok("CS-98a DW3 pass: approved equal to requested (3 of 3) is stored", eq.ok && sql(`select positions_approved from corp_job where id = '${j1.out}'`) === "3", eq.err);
  ok("CS-98a DW3 fail: approved above requested (4 of 3) is refused by the check", !over.ok && /corp_job_facts/.test(over.err), over.err);

  // DW5: links and permit cases stay in the firm.
  const lnOwn = asApp(FIRM_A, `insert into corp_case_link (from_case_id, to_case_id, kind, created_by) values ('${A.case1}', '${A.case2}', 'WORKER_PERMIT', 'staff:seed')`);
  const lnX = asApp(FIRM_A, `insert into corp_case_link (from_case_id, to_case_id, kind, created_by) values ('${A.case1}', '${B.case2}', 'WORKER_PERMIT', 'staff:seed')`);
  ok("CS-98a DW5 pass: a link to the firm's own case is stored", lnOwn.ok, lnOwn.err);
  ok("CS-98a DW5 fail: a link to another firm's case is refused by the (to_case_id, firm_id) key", !lnX.ok && /corp_case_link_to_case_id_firm_id_fkey/.test(lnX.err), lnX.err);
  const pcX = asApp(FIRM_A, `update corp_position set linked_case_id = '${B.case2}' where id = '${posA.out}'`), pcOwn = asApp(FIRM_A, `update corp_position set linked_case_id = '${A.case2}' where id = '${posA.out}'`);
  ok("CS-98a DW5 pass+fail: a position's permit case must be the firm's own (the (linked_case_id, firm_id) key)", !pcX.ok && /corp_position_linked_case_id_firm_id_fkey/.test(pcX.err) && pcOwn.ok, [pcX.err, pcOwn.err]);
  // Breaker m2: never the file's own case.
  const pcSelf = asApp(FIRM_A, `update corp_position set linked_case_id = case_id where id = '${posA.out}'`);
  ok("CS-98a fail (breaker m2): a position's permit case is never the LMIA file's own case", !pcSelf.ok && /corp_position_permit_case/.test(pcSelf.err), pcSelf.err);
  const fromX = asApp(FIRM_A, `insert into corp_case_link (from_case_id, to_case_id, kind, created_by) values ('${B.case1}', '${A.case2}', 'STREAM_CHANGED', 'staff:seed')`);
  ok("CS-98a DW5 fail: a link from another firm's file is refused by the key", !fromX.ok && /foreign key/i.test(fromX.err), fromX.err);

  // Breaker M1: a named case cannot vanish; a link goes with its target.
  const delNamed = psql(DB, `delete from runtime_case where id = '${A.case2}'`);
  ok("CS-98a fail (breaker M1): a case named as a position's permit case cannot be deleted (no dangling id)", delNamed.status !== 0 && /corp_position_linked_case_id_firm_id_fkey/.test(delNamed.stderr), delNamed.stderr);
  sql(`update corp_position set linked_case_id = null where id = '${posA.out}'`);
  const linksBefore = sql(`select count(*) from corp_case_link where to_case_id = '${A.case2}'`), delFree = psql(DB, `delete from runtime_case where id = '${A.case2}'`);
  ok("CS-98a pass (breaker M1): once no position names it, the case goes and its links go with it", linksBefore === "1" && delFree.status === 0 && sql(`select count(*) from corp_case_link where to_case_id = '${A.case2}'`) === "0", [linksBefore, delFree.stderr]);

  // DW7: the wall.
  const seen = asApp(FIRM_B, `select count(*) from corp_job where case_id = '${A.case1}'`), mine = asApp(FIRM_B, `select count(*) from corp_job`);
  ok("CS-98a DW7 pass+fail: firm B reads its own job only, none of firm A's", seen.ok && seen.out === "0" && mine.out === "1", [seen, mine]);
  const forge = asApp(FIRM_B, `insert into corp_officer_contact (firm_id, case_id, at, by, channel, summary, created_by) values ('${FIRM_A}', '${A.case1}', now(), 'Officer', 'phone', 'Sample', 'staff:seed')`);
  const own = asApp(FIRM_B, `insert into corp_officer_contact (case_id, at, by, channel, summary, created_by) values ('${B.case1}', now(), 'Officer', 'phone', 'Sample', 'staff:seed')`);
  ok("CS-98a DW7 pass+fail: firm B writes a contact on its own file, never one naming firm A", own.ok && !forge.ok, [own.err, forge.err]);
  // Breaker m1: a row's firm never changes, even for a role past the wall (the staff bypass).
  const move = psql(DB, `set role xr_staff_bypass; update corp_officer_contact set firm_id = '${FIRM_A}', case_id = '${A.case1}' where case_id = '${B.case1}'`);
  ok("CS-98a fail (breaker m1): moving a row to another firm's file is refused even past the wall", move.status !== 0 && /a row's firm never changes/.test(move.stderr), move.stderr);
  const walled = sql(`select count(*) from pg_class where relname like 'corp\\_%' and relkind = 'r' and relrowsecurity and relforcerowsecurity`);
  ok("CS-98a DW7 pass: all seven corp_ tables have forced row-level security", walled === "7", walled);

  // DW11: the step.
  const stepOk = asApp(FIRM_A, `update corp_job set current_step = 'ADVERTISING_RECRUITMENT' where id = '${j1.out}'`), stepBad = asApp(FIRM_A, `update corp_job set current_step = 'NOT_A_STEP' where id = '${j1.out}'`);
  ok("CS-98a DW11 pass: a step of AG-17-14 is stored", stepOk.ok, stepOk.err);
  ok("CS-98a DW11 fail: a current_step outside the steps is refused by the database", !stepBad.ok && /invalid input value for enum/.test(stepBad.err), stepBad.err);
  ok("CS-98a DW11 pass: the (firm_id, current_step) index exists", sql(`select count(*) from pg_indexes where tablename = 'corp_job' and indexdef like '%(firm_id, current_step)%'`) === "1");
  ok("CS-98a DW11: the steps are AG-17-14's nine, in order, then CLOSED", sql(`select string_agg(enumlabel, ',' order by enumsortorder) from pg_enum where enumtypid = 'corp_step'::regtype`) === "SET_UP,EMPLOYER_ONBOARDING,EMPLOYER_DOCUMENTS,ADVERTISING_RECRUITMENT,PREPARATION_QUALITY_CHECK,SUBMITTED,DECISION,WORKERS_PERMITS,COMPLIANCE,CLOSED");

  // Breaker round 2, N1: the demo reset's one-statement delete of a firm's cases in a workspace (demo.ts, case.deleteMany
  // { workspaceId, firmId }) passes while a position on one of those files names another of them as its permit case.
  const a3 = crypto.randomUUID();
  seed(`insert into runtime_case (id, workspace_id, combination_id, case_number, reference, client_actor_id, created_by, firm_key, firm_id, client_id) values ('${a3}', '${W}', '${COMB}', 'C-2026-${String(++n).padStart(5, "0")}', 'ref ${n}', 'user-P', 'seed:cs98a', 'cs98a-a', '${FIRM_A}', '${A.client}')`);
  const named = asApp(FIRM_A, `update corp_position set linked_case_id = '${a3}' where id = '${posA.out}'`);
  ok("CS-98a pass (breaker N1): the key is deferred to commit", sql(`select condeferrable and condeferred from pg_constraint where conname = 'corp_position_linked_case_id_firm_id_fkey'`) === "t", named.err);
  const reset = psql(DB, `delete from runtime_case where workspace_id = '${W}' and firm_id = '${FIRM_A}'`);
  ok("CS-98a pass (breaker N1): one statement deletes the firm's cases in the workspace, a permit case named among them, and its LMIA rows go too",
    named.ok && reset.status === 0 && sql(`select (select count(*) from corp_position where firm_id = '${FIRM_A}') + (select count(*) from corp_job where firm_id = '${FIRM_A}')`) === "0", [named.err, reset.stderr]);

  // DW6: re-stamp. Every other migration first, this one last, as a later stamp would place it. A later migration that
  // builds on these tables (AG17-OFFER's corp_job_offer, CS-98b's ALTER TABLE corp_job, CS-98c, d, e) cannot run before
  // them and is not part of CS-98a's shape, so it is left out here (CS-98b review r1 I3).
  const builds = (d: string) => d > NEW && /\bcorp_/.test(readFileSync(join(MIG, d, "migration.sql"), "utf8"));
  migrate(DB2, [...all.filter((d) => d !== NEW && !builds(d)), NEW]);
  const shape = (db: string) => sql(`select string_agg(x, E'\\n' order by x) from (
      select table_name || '.' || column_name || ':' || data_type || ':' || is_nullable || ':' || coalesce(column_default, '') as x from information_schema.columns where table_name like 'corp\\_%'
      union all select conname || ':' || pg_get_constraintdef(oid) from pg_constraint where conrelid::regclass::text like 'corp\\_%'
      union all select indexdef from pg_indexes where tablename like 'corp\\_%'
      union all select tgname || ':' || tgrelid::regclass::text from pg_trigger where tgrelid::regclass::text like 'corp\\_%' and not tgisinternal
      union all select polname || ':' || polrelid::regclass::text from pg_policy where polrelid::regclass::text like 'corp\\_%') s`, db);
  ok("CS-98a DW6 pass: applied after every other migration, it gives the same corp_ tables, keys, indexes, triggers and policies", shape(DB2) === shape(DB) && shape(DB).split("\n").length > 100,
    (() => { const x = new Set(shape(DB).split("\n")), y = new Set(shape(DB2).split("\n")); return { onlyInOrder: [...x].filter((l) => !y.has(l)), onlyRestamped: [...y].filter((l) => !x.has(l)) }; })());
  // The stamp (review nit 2): later than every migration before it and unique, so a stamp-order apply is the same order.
  const stamp = NEW.slice(0, 14), before = all.slice(0, all.indexOf(NEW));
  ok("CS-98a DW6 pass: the stamp is later than every migration before it and unique", before.every((x) => x.slice(0, 14) < stamp) && all.filter((x) => x.slice(0, 14) === stamp).length === 1, { NEW, prev: before.at(-1) });
  const RB = readFileSync(join(MIG, NEW, "rollback.sql"), "utf8");
  ok("CS-98a DW6 pass: the rollback names its own folder as found on disk (a re-stamp that leaves the old name fails here)", RB.includes(`'${NEW}'`));
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${NEW}')`, DB2);
  sql(RB, DB2);
  // CS-98r's rule tables (corp_rule_*, migration 20261208230000) share the corp_ prefix and stay: they are not this file's.
  const OWN = (col: string) => `${col} like 'corp\\_%' and ${col} not like 'corp\\_rule\\_%'`;
  ok("CS-98a DW6 pass: its rollback leaves no corp_ table, type or function of its own (CS-98r's corp_rule_* stay), and clears its own migration row (review nit 3)", sql(`select (select count(*) from pg_class where ${OWN("relname")}) + (select count(*) from pg_type where ${OWN("typname")}) + (select count(*) from pg_proc where ${OWN("proname")}) + (select count(*) from "_prisma_migrations" where migration_name = '${NEW}')`, DB2) === "0"
    && sql(`select count(*) from pg_class where relname = 'corp_rule_advertising'`, DB2) === "1");
} finally {
  for (const d of [DB, DB2]) try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); } catch { /* the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
