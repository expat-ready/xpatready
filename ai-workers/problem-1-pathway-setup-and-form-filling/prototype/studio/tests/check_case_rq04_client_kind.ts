// RQ-04 (BACKLOG RQ-04; design/rq-rows-shape-2026-11-24.md §3 "RQ-04"; AG-7-5 r1 and §7, P-493 (3), P-952 (7); Lead 62's
// answer on #5895): a case's client kind matches its pathway, migration <stamp>_cases__rq04_client_kind_match. Lines:
//   B  the case rule's data resolves the sample tree's `programs` keys to their basket, one pass per basket (Temporary
//      residence, Permanent residence, Citizenship) and the fail between two baskets; a basket node and a programs key of
//      the same basket JOIN (either may be passed). Pure, no database.
//   M  a scratch database built with every migration before RQ-04's, holding a person client's case on a Corporate
//      combination: the migration stops in words and changes nothing. With matching cases it applies.
//   A  the isolated copy's API (x-actor, as today; the configured checkpoint): a person client on a Corporate combination
//      → 409 CLIENT_KIND_MISMATCH and no case row; a matching opening passes (201) for a person and for a company.
//   D  the same, straight into the copy's table: a person client's case on a Corporate combination is refused by the
//      trigger case_client_kind_match, on insert and on an update of combination_id or client_id; a matching insert passes.
// The Corporate combination is the Visitor visa's chain hung for a moment under a Sample CORPORATE Pathway, then put back
// (as check_csk1_client.ts DW4 and check_csc1_count.ts do), so it is startable on the checkpoint. A company client on an
// Individual combination is not refused (FO-98c's door; the tech lead's ruling on #6563, 12 Dec). Every value is Sample.
// Mutation: `--mutate` drops the trigger on the copy first; the D refusal lines then fail. US$0, no model call.
//   zsh studio/tools/isolated.sh rq04 4741 start && tsx studio/tests/check_case_rq04_client_kind.ts 4741 xr_studio_rq04 [--mutate]
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { caseRule, type Application } from "../engine/runtime/case-rule.ts";
import { client, recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const PORT = Number(process.argv[2] ?? 4741), COPY = process.argv[3] ?? "xr_studio_rq04", MUTATE = process.argv.includes("--mutate");
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = readdirSync(MIG).find((d) => /^\d{14}_cases__rq04_client_kind_match$/.test(d));
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
/** One statement block on `db`: { ok, out, err } with the database's own message. */
const run = (db: string, q: string) => { const r = spawnSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-At", "-c", q], { encoding: "utf8" }); return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr.trim() }; };
const { call, sql } = client(PORT, COPY);
const REFUSED = /case_client_kind_match: this client is a person; this application is for an employer/;

// ------------------------------------------------------------------------------------------------ B. the basket keys
const at = (combinationKey: string, pathway: string, program: string): Application => ({ combinationKey, path: { pathway, program }, principalPartyId: "party-1" });
const both = (kind: "PERSON" | "COMPANY", a: Application, b: Application) => caseRule({ clientKind: kind, existing: [a], adding: b });
let r = both("PERSON", at("wp.lmia_inside", "INDIVIDUAL", "work_permits"), at("vv.single", "INDIVIDUAL", "visitors"));
const r2 = both("PERSON", at("sp.outside", "INDIVIDUAL", "study_permits"), at("vv.single", "INDIVIDUAL", "retail.temporary_residence"));
ok("RQ-04 B Temporary residence: the programs keys work_permits, visitors and study_permits resolve to one basket → JOIN (a basket node and a programs key alike)",
  r.verdict === "JOIN" && r2.verdict === "JOIN", [r, r2]);
r = both("COMPANY", at("lm.high_wage", "CORPORATE", "lmia"), at("lm.low_wage", "CORPORATE", "corporate.temporary_residence"));
ok("RQ-04 B Temporary residence (Corporate): the programs key lmia and the basket node corporate.temporary_residence → JOIN", r.verdict === "JOIN", r);
r = both("PERSON", at("fs.spouse", "INDIVIDUAL", "family_sponsorship"), at("pnp.express_entry", "INDIVIDUAL", "provincial_nominees"));
const r3 = both("PERSON", at("fs.spouse", "INDIVIDUAL", "family_sponsorship"), at("pnp.express_entry", "INDIVIDUAL", "retail.permanent_residence"));
ok("RQ-04 B Permanent residence: the programs keys family_sponsorship and provincial_nominees resolve to one basket → JOIN (same principal)", r.verdict === "JOIN" && r3.verdict === "JOIN", [r, r3]);
r = both("PERSON", at("ct.grant", "INDIVIDUAL", "individual.citizenship"), at("ct.other", "INDIVIDUAL", "retail.citizenship"));
ok("RQ-04 B Citizenship: the programs key individual.citizenship and the basket node retail.citizenship → JOIN", r.verdict === "JOIN", r);
r = both("PERSON", at("wp.lmia_inside", "INDIVIDUAL", "work_permits"), at("fs.spouse", "INDIVIDUAL", "family_sponsorship"));
ok("RQ-04 B fail: work_permits beside family_sponsorship (two baskets) → NEW_CASE OTHER_PROGRAM, advisory, never PROGRAM_NOT_KNOWN",
  r.verdict === "NEW_CASE" && r.reason === "OTHER_PROGRAM" && r.advisory, r);
r = both("PERSON", at("wp.lmia_inside", "INDIVIDUAL", "work_permits"), at("x.unknown", "INDIVIDUAL", "not_a_program"));
ok("RQ-04 B fail: a key the tree does not have is still PROGRAM_NOT_KNOWN (nothing guessed)", r.reason === "PROGRAM_NOT_KNOWN", r);

// ------------------------------------------------------------------------------------------------ M. the migration
// Later migrations (RQ-07 20261212160000 onward) may follow it: check it sorts after the newest migration that existed when RQ-04 merged.
ok("RQ-04 M: the migration folder <stamp>_cases__rq04_client_kind_match exists, later than every migration before it", !!NEW && NEW.slice(0, 14) > "20261212150000" && readdirSync(MIG).filter((d) => /^\d{14}_/.test(d) && d.slice(0, 14) <= "20261212150000").every((d) => d.slice(0, 14) < NEW!.slice(0, 14)), NEW);
if (NEW) {
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort(), before = all.filter((d) => d < NEW);
  const seedAndMigrate = (db: string, personOnCorporate: boolean) => {
    execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", db]); execFileSync(join(BIN, "createdb"), [...PG, db]);
    for (const d of before) execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
    const W = randomUUID(), F = randomUUID(), [PI, PC, KI, KC] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()], [CP, CC] = [randomUUID(), randomUUID()];
    const seed = run(db, `set session_replication_role = replica;
      insert into platform_firm (id, key, legal_name, operating_name, country_code, status, contact_email, updated_at) values ('${F}', 'rq04-firm', 'Sample', 'Sample', 'CA', 'ACTIVE', 'a@example.test', now());
      insert into workspace (id, key, label) values ('${W}', 'rq04-${process.pid}', 'RQ-04 check');
      insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values
        ('${PI}', '${W}', 'ind-pw', 'PATHWAY', 'Sample individual', 'INDIVIDUAL', 'seed'), ('${KI}', '${W}', 'ind-pr', 'PROGRAM', 'Sample', null, 'seed'),
        ('${PC}', '${W}', 'corp-pw', 'PATHWAY', 'Sample corporate', 'CORPORATE', 'seed'), ('${KC}', '${W}', 'corp-pr', 'PROGRAM', 'Sample', null, 'seed');
      update program_def set parent_node_key = 'ind-pw' where id = '${KI}'; update program_def set parent_node_key = 'corp-pw' where id = '${KC}';
      insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CP}', '${W}', '${KI}', 'rq04.ind', 'Sample', '[]', 'seed'), ('${CC}', '${W}', '${KC}', 'rq04.corp', 'Sample', '[]', 'seed');
      insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_link_pending) values
        ('${u(1)}', '${W}', 'rq04-firm', '${F}', 1, 'Sample person', 'PERSON', 'seed', true), ('${u(2)}', '${W}', 'rq04-firm', '${F}', 2, 'Sample employer', 'COMPANY', 'seed', true);
      insert into runtime_case (id, workspace_id, combination_id, case_number, client_actor_id, created_by, firm_key, firm_id, client_id) values
        (gen_random_uuid(), '${W}', '${CP}', 'C-2026-00001', 'user-P', 'seed', 'rq04-firm', '${F}', '${u(1)}'),
        (gen_random_uuid(), '${W}', '${CC}', 'C-2026-00002', 'user-P', 'seed', 'rq04-firm', '${F}', '${u(2)}'),
        (gen_random_uuid(), '${W}', '${CP}', 'C-2026-00003', 'user-P', 'seed', 'rq04-firm', '${F}', '${u(2)}')
        ${personOnCorporate ? `, (gen_random_uuid(), '${W}', '${CC}', 'C-2026-00004', 'user-P', 'seed', 'rq04-firm', '${F}', '${u(1)}')` : ""};`);
    if (!seed.ok) return { seed: seed.err, mig: { ok: false, out: "", err: "" } };
    const m = spawnSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", join(MIG, NEW, "migration.sql")], { encoding: "utf8" });
    return { seed: "", mig: { ok: m.status === 0, out: m.stdout, err: m.stderr } };
  };
  const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const BAD = `xr_studio_rq04_bad_${process.pid}`, GOOD = `xr_studio_rq04_good_${process.pid}`;
  try {
    const bad = seedAndMigrate(BAD, true);
    ok("RQ-04 M fail: with a person client's case on a Corporate combination the migration stops in words, naming the count and the case, and nothing is created",
      !bad.seed && !bad.mig.ok && /rq04_client_kind_match: 1 case\(s\) have a person as client on a Corporate combination \(first: C-2026-00004\)/.test(bad.mig.err)
      && run(BAD, `select count(*) from pg_trigger where tgname = 'case_client_kind_match'`).out === "0", [bad.seed, bad.mig.err.split("\n")[0]]);
    const good = seedAndMigrate(GOOD, false);
    ok("RQ-04 M pass: with matching cases (and a company client on an Individual combination, FO-98c's) the migration applies and the trigger is on runtime_case",
      !good.seed && good.mig.ok && run(GOOD, `select count(*) from pg_trigger where tgname = 'case_client_kind_match' and tgrelid = 'runtime_case'::regclass`).out === "1", [good.seed, good.mig.err]);
  } finally { for (const d of [BAD, GOOD]) execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); }
}

// ------------------------------------------------------------------------------------------------ A and D. the copy
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key = '${key}' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const VV = comboId("vv.single");
if (MUTATE) { sql(`drop trigger if exists case_client_kind_match on runtime_case`); console.log("MUTATION  the trigger case_client_kind_match is dropped on the copy"); }
const firm = await call("GET", "/runtime/firm", undefined, "user-O");
const rep = (firm.body?.users ?? []).find((x: { duties: string[] }) => x.duties.includes("representative"))?.id;
const open = (extra: Record<string, unknown> = {}, name = "Sample Client RQ") =>
  call("POST", "/runtime/cases", { combinationId: VV, clientActor: "user-P", principal: { displayName: name }, ...(rep ? { representative: rep, caseOfficers: ["user-O"] } : {}), ...extra }, "user-O");
const counts = () => sql(`select (select count(*) from runtime_case) || ':' || (select count(*) from case_client)`);
const tag = `rq04-${process.pid}-${Date.now().toString(36)}`;
// The Visitor visa's chain, hung under a Sample CORPORATE Pathway while `fn` runs, then put back.
const chain = sql(`with recursive up as (select p.*, 0 d from program_def p join combination x on x.program_def_id = p.id where x.id = '${VV}' union all select p.*, up.d + 1 from program_def p join up on p.workspace_id = up.workspace_id and p.program_node_key = up.parent_node_key) select string_agg(id || '|' || coalesce(parent_node_key, '') || '|' || node_kind || '|' || workspace_id, ',' order by d) from up`).split(",").map((x) => x.split("|"));
const under = chain[chain.findIndex((x) => x[2] === "PATHWAY") - 1], corpKey = `${tag}-corp-pw`;
const corporate = async <T,>(fn: () => Promise<T>) => {
  sql(`set session_replication_role = replica; insert into program_def (id, workspace_id, program_node_key, node_kind, label, client_type, created_by) values ('${randomUUID()}', '${under[3]}', '${corpKey}', 'PATHWAY', 'Sample corporate', 'CORPORATE', 'seed'); update program_def set parent_node_key = '${corpKey}' where id = '${under[0]}'`);
  try { return await fn(); } finally { sql(`set session_replication_role = replica; update program_def set parent_node_key = '${under[1]}' where id = '${under[0]}'; delete from program_def where program_node_key = '${corpKey}'`); }
};

const person = await open();
const P = person.body?.client_record?.id as string;
ok("setup: a case on the Visitor visa (Individual) opens with a new PERSON client", person.status === 201 && person.body?.client_record?.display_kind === "PERSON", [person.status, person.body?.detail]);
const c0 = counts();
const refused = await corporate(() => open({ clientId: P }));
ok("RQ-04 A fail: a person client on a Corporate combination → 409 CLIENT_KIND_MISMATCH in plain words, no case row and no client written",
  refused.status === 409 && refused.body?.code === "CLIENT_KIND_MISMATCH" && /This client is a person; this application is for an employer\. Open it for the employer's client\./.test(refused.body?.detail ?? "") && counts() === c0,
  [refused.status, refused.body?.code, refused.body?.detail, c0, counts()]);
const again = await open({ clientId: P }, "Sample Client RQ Two");
ok("RQ-04 A pass: the same person client on an Individual combination opens (201), its client reused", again.status === 201 && again.body?.client_record?.id === P, [again.status, again.body?.detail]);
const company = await corporate(() => open({}, "Sample Employer RQ"));
const C = company.body?.client_record?.id as string;
const company2 = await corporate(() => open({ clientId: C }, "Sample Employer RQ"));
ok("RQ-04 A pass: on a Corporate combination a new client is a COMPANY, and the same company client opens a second Corporate case (201)",
  company.status === 201 && company.body?.client_record?.display_kind === "COMPANY" && company2.status === 201 && company2.body?.client_record?.id === C, [company.status, company.body?.detail, company2.status, company2.body?.detail]);

// D: straight into the table (as the owner, the triggers on), each in a transaction rolled back.
const row = sql(`select workspace_id || '|' || firm_key || '|' || firm_id from runtime_case where id = '${person.body?.id}'`).split("|");
const insertCase = (clientId: string) => `insert into runtime_case (id, workspace_id, combination_id, case_number, client_actor_id, created_by, firm_key, firm_id, client_id) values (gen_random_uuid(), '${row[0]}', '${VV}', 'C-2099-${String(process.pid % 99999).padStart(5, "0")}', 'user-P', 'seed:rq04', '${row[1]}', '${row[2]}', '${clientId}')`;
const corpSql = (q: string) => corporate(async () => run(COPY, `begin; ${q}; rollback;`));
const dIns = await corpSql(insertCase(P));
ok("RQ-04 D fail: a person client's case inserted straight into runtime_case on a Corporate combination is refused by the trigger case_client_kind_match", !dIns.ok && REFUSED.test(dIns.err), dIns.err || "inserted");
const dUpd = await corpSql(`update runtime_case set combination_id = combination_id where id = '${person.body?.id}'`);
ok("RQ-04 D fail: an update of combination_id that leaves a person client on a Corporate combination is refused", !dUpd.ok && REFUSED.test(dUpd.err), dUpd.err || "updated");
const dCli = await corpSql(`update runtime_case set client_id = '${P}' where id = '${company.body?.id}'`);
ok("RQ-04 D fail: an update of client_id that gives a Corporate case a person client is refused", !dCli.ok && REFUSED.test(dCli.err), dCli.err || "updated");
const dOk = await corpSql(insertCase(C)), dOk2 = run(COPY, `begin; ${insertCase(P)}; rollback;`), dAuto = await corpSql(insertCase("x").replace(", client_id) values", ") values").replace(", 'x')", ")"));
ok("RQ-04 D pass: matching inserts pass (a company client on a Corporate combination, a person on an Individual one, and a case with no client, which gets its own of the right kind)",
  dOk.ok && dOk2.ok && dAuto.ok, [dOk.err, dOk2.err, dAuto.err]);

process.exit(summary() ? 1 : 0);
