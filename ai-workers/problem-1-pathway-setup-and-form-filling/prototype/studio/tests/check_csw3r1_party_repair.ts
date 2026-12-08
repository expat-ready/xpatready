// CS-W3-r1 (R1.3 Walls between firms; BACKLOG CS-W3-r1, Lead 35 on #5286; bug QA-925 via qa R1.3 #6042): the census and
// the repair of people with no firm that a case links to (migration 20261208210000_shared__csw3r1_party_firm_repair).
// On the isolated copy this suite runs on: three cases opened through the API (a family at the Sample firm, a principal
// alone at the Sample firm, a principal alone at the solo practice). As the owner, guards set aside by name (as
// check_csw2_cases_3b's W3), the first case's principal is emptied of its firm (party, profile, people, client answers,
// relationships), and the second's too, which is then also linked to the solo practice's case (a person on two firms'
// cases, as CS-W2 cases 3b left them). Each named test has a pass and a fail.
//   R1 census: lists both seeded principals, the first "one firm", the second "cases of 2 firms: left" (the fail: a census
//      that misses a seeded no-firm principal); changes nothing.
//   R2 repair: the first case answers 409 before and 200 after; its principal's party, profile, people, client answers
//      and relationships carry the case's firm; the census then lists only the two-firm person (never guessed).
//   R3 the guards: case_cases_firm_fixed is back ENABLE ALWAYS on the seven tables, FORCE is still on, and an empty-to-firm
//      update outside the repair is still refused.
//   R5 a party of firm B with a person record of no firm on a firm A case: two firms, left, and the repair still runs
//      (review round 1 Important 1).
//   R4 a role that is not superuser and has no BYPASSRLS (owner by membership, as an RDS owner): the census still sees the
//      rows the walls hide, the repair works for it on a person with a name answer (breaker r1 M1: the case party index's
//      triggers are set aside and put back as they were), and FORCE is back afterwards; the app role cannot call either.
// Releases Visitor visa on the copy when missing (as check_csw2_cases_3b.ts). No model call (US$0). Every value is Sample.
//   zsh studio/tools/isolated.sh rt_csw3r1 4434 start && tsx studio/tests/check_csw3r1_party_repair.ts 4434 xr_studio_rt_csw3r1
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { call, needVisitorVisa, openCase, sql as copySql } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), BIN = "/opt/homebrew/opt/postgresql@18/bin", HOST = "127.0.0.1:54329";
const DB = process.argv[3] ?? "xr_studio_accept";
const psql = (q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [`postgresql://${user}@${HOST}/${DB}`, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const err = (q: string, user?: string) => { try { psql(q, user); return ""; } catch (e) { return String((e as { stderr?: string }).stderr ?? e); } };
const of = (q: string) => copySql(q) ?? "?";

if (!copySql(`select 1 from combination c join config_release r on r.combination_id = c.id where c.combination_key = 'vv.single' limit 1`)) {
  const tsx = join(STUDIO, "node_modules", ".bin", "tsx"), ts = ["--tsconfig", join(STUDIO, "api", "tsconfig.json")], args = [process.argv[2] ?? "4440", DB];
  for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"]) spawnSync(tsx, [...ts, join(STUDIO, f), ...args], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 });
}
const vv = needVisitorVisa();
const SOLO = { representative: "user-S", caseOfficers: ["user-S"] };
const one = await openCase(vv, [{ role: "principal", name: "Sample Principal R1", dob: "1986-04-13" }, { role: "spouse_or_partner", name: "Sample Spouse R1", dob: "1987-05-14" }]);
const two = await openCase(vv, [{ role: "principal", name: "Sample Principal R1 Two", dob: "1980-01-02" }]);
const solo = await openCase(vv, [{ role: "principal", name: "Sample Principal R1 Solo", dob: "1981-02-03" }], SOLO);
const firmOf = (k: string) => of(`select firm_id from runtime_case where id = '${k}'`);
const [FA, FB] = [firmOf(one.id), firmOf(solo.id)];
ok("CS-W3-r1 (setup): three cases open through the API, two at the Sample firm and one at the solo practice",
  !!one.id && !!two.id && !!solo.id && FA === firmOf(two.id) && /^[0-9a-f-]{36}$/.test(FB) && FA !== FB, { one: one.id, two: two.id, solo: solo.id, FA, FB });
const principalOf = (k: string) => of(`select s.party_id from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${k}' and p.role = 'principal'`);
const [P1, P2] = [principalOf(one.id), principalOf(two.id)];

// As check_csw2_cases_3b's W3: empty a party of its firm as the owner, the fixed-firm and append-only guards set aside by name.
const FILLS = ["party", "party_profile", "party_relationship", "answer_subject", "client_canonical_answer", "client_fact_record", "client_group_answer"];
const appendOnly = (v: string) => [["client_canonical_answer", "trg_answer_append_only"], ["client_fact_record", "trg_fact_record_append_only"], ["client_group_answer", "trg_group_answer_append_only"]].map(([t, g]) => `alter table ${t} ${v} trigger ${g};`).join(" ");
const guards = (on: boolean) => FILLS.map((t) => `alter table ${t} ${on ? "enable always" : "disable"} trigger case_cases_firm_fixed;`).join(" ");
/** Empties these parties (and, with `family`, the parties the first one is related to) of their firm, children first. */
const empty = (p: string, family = false) => {
  const ps = `select '${p}'::uuid${family ? ` union select to_party_id from party_relationship where from_party_id = '${p}'` : ""}`;
  const subjects = `select id from answer_subject where party_id in (${ps})`;
  return err(`begin; ${guards(false)} ${appendOnly("disable")}
  ${["client_canonical_answer", "client_fact_record", "client_group_answer"].map((t) => `update ${t} set firm_id = null where subject_id in (${subjects});`).join(" ")}
  update answer_subject set firm_id = null where party_id in (${ps}); update party_profile set firm_id = null where party_id in (${ps});
  update party_relationship set firm_id = null where from_party_id in (${ps}) or to_party_id in (${ps}); update party set firm_id = null where id in (${ps});
  set constraints all immediate; ${guards(true)} ${appendOnly("enable")} commit;`);
};
const seeded = [empty(P1, true), empty(P2),
  // The second principal's party is also on the solo practice's case (a second person record of it, a child there), as CS-W2
  // cases 3b left a person on two firms' cases (a participant row holds one person record, so a second one is made).
  err(`begin; set local session_replication_role = replica;
    insert into answer_subject (id, workspace_id, party_id, subject_kind, label) select gen_random_uuid(), workspace_id, '${P2}', 'child', 'Sample Shared R1' from runtime_case where id = '${solo.id}';
    insert into case_participant (id, workspace_id, case_id, subject_id, role, "order", firm_id) select gen_random_uuid(), k.workspace_id, k.id, s.id, 'child', 9, k.firm_id
      from runtime_case k, answer_subject s where k.id = '${solo.id}' and s.party_id = '${P2}' and s.label = 'Sample Shared R1'; commit;`)];
const emptied = of(`select string_agg(coalesce(firm_id::text, '-'), ',' order by id = '${P1}' desc) from party where id in ('${P1}', '${P2}')`);
ok("CS-W3-r1 (setup): both principals are emptied of their firm as the owner (and the first one's spouse), the second also linked to the solo practice's case",
  seeded.every((e) => e === "") && emptied === "-,-", { seeded: seeded.map((e) => e.slice(0, 200)), emptied });

// ---------------------------------------------------------------------------------------------- R1: the census
const census = () => psql(`select party_id || '|' || via || '|' || outcome from case_party_firm_census()`).split("\n").filter(Boolean);
const before = census();
const lines = (p: string, c: string[]) => c.filter((l) => l.startsWith(`${p}|`));
ok("CS-W3-r1 R1 pass: the census lists the first principal, linked to one firm (its participant row among them), and the second, on cases of two firms",
  lines(P1, before).length > 0 && lines(P1, before).every((l) => l.endsWith("|one firm")) && lines(P1, before).some((l) => l.includes("|case_participant|"))
  && lines(P2, before).some((l) => l.includes("|case_participant|")) && lines(P2, before).every((l) => l.endsWith("|cases of 2 firms: left")), before);
ok("CS-W3-r1 R1 fail: the census misses no seeded no-firm principal, and lists nobody who has a firm (the solo principal, the case people)",
  new Set(before.map((l) => l.split("|")[0])).size >= 2 && !before.some((l) => l.startsWith(`${principalOf(solo.id)}|`)) && emptied === "-,-", before);
ok("CS-W3-r1 R1 pass: the census changes nothing (both principals still have no firm)", of(`select count(*) from party where id in ('${P1}', '${P2}') and firm_id is null`) === "2");

// ---------------------------------------------------------------------------------------------- R2: the repair
const read409 = await call("GET", `/runtime/cases/${one.id}`, undefined, one.officer);
ok("CS-W3-r1 R2 fail: before the repair, the first case is refused in words (409) on its own firm's read", read409.status === 409, { status: read409.status, body: read409.body });
const left = psql(`select party_id || '|' || outcome from case_party_firm_census(true)`).split("\n").filter(Boolean);
const spouse = of(`select to_party_id from party_relationship where from_party_id = '${P1}' limit 1`);
const firms = (q: string) => of(`select coalesce(string_agg(distinct coalesce(firm_id::text, '-'), ','), 'none') from (${q}) x`);
const after = {
  party: firms(`select firm_id from party where id in ('${P1}', '${spouse}')`),
  profile: firms(`select firm_id from party_profile where party_id in ('${P1}', '${spouse}')`),
  people: firms(`select firm_id from answer_subject where party_id in ('${P1}', '${spouse}')`),
  answers: firms(`select firm_id from client_canonical_answer where subject_id in (select id from answer_subject where party_id = '${P1}') union all select firm_id from client_fact_record where subject_id in (select id from answer_subject where party_id = '${P1}') union all select firm_id from client_group_answer where subject_id in (select id from answer_subject where party_id = '${P1}')`),
  answerRows: of(`select count(*) from client_canonical_answer where subject_id in (select id from answer_subject where party_id = '${P1}')`),
  relationship: firms(`select firm_id from party_relationship where from_party_id = '${P1}'`),
};
ok("CS-W3-r1 R2 pass: the repair gives the first principal and its spouse the case's firm: party, profile, people, client answers and the relationship between them",
  Object.entries(after).every(([k, v]) => k === "answerRows" ? Number(v) > 0 : v === FA), { after, FA });
ok("CS-W3-r1 R2 fail: the person on two firms' cases is left with no firm and is all that remains on the census (no firm guessed)",
  left.length > 0 && left.every((l) => l === `${P2}|cases of 2 firms: left`) && of(`select coalesce(firm_id::text, '-') from party where id = '${P2}'`) === "-", left);
const read200 = await call("GET", `/runtime/cases/${one.id}`, undefined, one.officer);
const added = await call("POST", `/runtime/cases/${one.id}/people`, { role: "child", displayName: "Sample Child R1" }, one.officer);
ok("CS-W3-r1 R2 pass: after the repair the first case reads (200) and takes a new person (201), no longer refused",
  read200.status === 200 && added.status === 201, { read: read200.status, added: added.status, body: added.body });

// ---------------------------------------------------------------------------------------------- R3: the guards are back
const trig = of(`select string_agg(c.relname || '=' || t.tgenabled::text, ',' order by c.relname) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname = 'case_cases_firm_fixed' and c.relname in (${FILLS.map((t) => `'${t}'`).join(", ")})`);
ok("CS-W3-r1 R3 pass: case_cases_firm_fixed is back ENABLE ALWAYS on the seven tables after the repair", trig.split(",").length === 7 && trig.split(",").every((x) => x.endsWith("=A")), trig);
const stillRefused = err(`update party set firm_id = '${FA}' where id = '${P2}'`);
ok("CS-W3-r1 R3 fail: outside the repair, giving the two-firm person a firm by hand is still refused (case_cases_firm_fixed)", /case_cases_firm_fixed: a party row keeps its firm/.test(stillRefused), stillRefused.slice(0, 200));

// ---------------------------------------------------------------------------------------------- R4: an owner that is not superuser
const ROLE = `csw3r1_owner_${process.pid}`;
err(`create role ${ROLE} login nosuperuser nobypassrls inherit; grant xr_studio to ${ROLE};`);
try {
  const forced = () => of(`select string_agg(relname, ',' order by relname) from pg_class where relname in ('answer_subject', 'case_participant', 'party_profile') and relforcerowsecurity`);
  const asOwner = psql(`select party_id || '|' || outcome from case_party_firm_census()`, ROLE).split("\n").filter(Boolean);
  ok("CS-W3-r1 R4 pass: as an owner that is not superuser (no BYPASSRLS), the census still sees the two-firm person behind the walls, and FORCE is back after it",
    asOwner.length > 0 && asOwner.every((l) => l === `${P2}|cases of 2 firms: left`) && forced() === "answer_subject,case_participant,party_profile", { asOwner, forced: forced() });
  const blind = psql(`select count(*) from answer_subject where party_id = '${P2}'`, ROLE);
  ok("CS-W3-r1 R4 fail: the same role reading answer_subject itself (no census) sees no row of the no-firm person: the walls hide it", blind === "0", blind);
  // Breaker r1 M1: the solo principal carries a current name answer (person.given_names) before it is emptied, so the
  // repair's firm fill on it would fire the case party index's deferred trigger (case_party_index_firm_of, not xr_studio's).
  const soloSubject = of(`select p.subject_id from case_participant p where p.case_id = '${solo.id}' and p.role = 'principal'`);
  const named = err(`begin; set local session_replication_role = replica;
    insert into client_canonical_answer (id, workspace_id, party_id, subject_id, firm_id, canonical_field_id, canonical_field_key, value_json, status, source_json)
    select gen_random_uuid(), s.workspace_id, s.party_id, s.id, s.firm_id, f.id, 'person.given_names', '"Sample Given R4"', 'DECLARED', '{"channel":"agent_view","actor":"csw3r1"}'
      from answer_subject s, (select id from canonical_field where canonical_field_key = 'person.given_names' order by version desc limit 1) f where s.id = '${soloSubject}'
      and not exists (select 1 from client_canonical_answer a where a.subject_id = s.id and a.canonical_field_key = 'person.given_names' and a.superseded_by_id is null); commit;`);
  const hasName = of(`select count(*) from client_canonical_answer where subject_id = '${soloSubject}' and canonical_field_key = 'person.given_names' and superseded_by_id is null`);
  const idxBefore = of(`select string_agg(c.relname || '.' || t.tgname || '=' || t.tgenabled::text, ',' order by t.tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname like 'case_party_index_%' and c.relname in ('client_canonical_answer', 'party_profile')`);
  const again = empty(of(`select s.party_id from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${solo.id}' and p.role = 'principal'`));
  const fixed = psql(`select count(*) from case_party_firm_census(true) where outcome = 'one firm'`, ROLE);
  const soloFirm = of(`select firm_id from party where id = '${principalOf(solo.id)}'`);
  ok("CS-W3-r1 R4 pass: as that role the repair gives an emptied solo principal (with a name answer, breaker r1 M1) its firm, under platform_firm_first's rule, and FORCE is back",
    named === "" && hasName === "1" && again === "" && fixed === "0" && soloFirm === FB && forced() === "answer_subject,case_participant,party_profile", { named: named.slice(0, 200), hasName, again: again.slice(0, 200), fixed, soloFirm, FB });
  const idxAfter = of(`select string_agg(c.relname || '.' || t.tgname || '=' || t.tgenabled::text, ',' order by t.tgname) from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname like 'case_party_index_%' and c.relname in ('client_canonical_answer', 'party_profile')`);
  const nameFirm = of(`select coalesce(string_agg(distinct coalesce(firm_id::text, '-'), ','), 'none') from client_canonical_answer where subject_id = '${soloSubject}'`);
  ok("CS-W3-r1 R4 fail (breaker r1 M1): the case party index's three triggers are back as they were (enabled), and the name answer took the firm too",
    idxBefore.split(",").length === 3 && idxAfter === idxBefore && !idxAfter.includes("=D") && nameFirm === FB, { idxBefore, idxAfter, nameFirm });
  const app = [err(`select * from case_party_firm_census()`, "xr_app"), err(`select * from case_party_firm_census(true)`, "xr_app"), err(`select * from case_party_firm_links()`, "xr_app")];
  ok("CS-W3-r1 R4 fail: the app role (xr_app) can call neither the census, the repair nor the links (EXECUTE revoked from PUBLIC)",
    app.every((e) => /permission denied for function case_party_firm_(census|links)/.test(e)), app.map((e) => e.slice(0, 120)));
} finally { err(`drop owned by ${ROLE}; drop role ${ROLE};`); }

// ---------------------------------------------------------------------------------------------- R5: a party that already has a firm
// Review round 1 Important 1: the party is the solo practice's (firm B), but a person record of it with no firm sits on
// the Sample firm's case (firm A). Its firms are B (its own) and A (the case): never "one firm", never given A (the
// composite key answer_subject -> party would refuse it and stop the whole repair, so the migration too).
const soloParty = principalOf(solo.id);
const cross = err(`begin; alter table answer_subject disable trigger user; alter table case_participant disable trigger user; set local session_replication_role = replica;
  insert into answer_subject (id, workspace_id, party_id, subject_kind, label, firm_id) select gen_random_uuid(), workspace_id, '${soloParty}', 'child', 'Sample Cross R1', null from runtime_case where id = '${one.id}';
  insert into case_participant (id, workspace_id, case_id, subject_id, role, "order", firm_id) select gen_random_uuid(), k.workspace_id, k.id, s.id, 'child', 19, k.firm_id
    from runtime_case k, answer_subject s where k.id = '${one.id}' and s.party_id = '${soloParty}' and s.label = 'Sample Cross R1';
  alter table answer_subject enable trigger user; alter table case_participant enable trigger user; commit;`);
const crossCensus = lines(soloParty, census());
const crossRepair = err(`select count(*) from case_party_firm_census(true)`);
const crossLeft = lines(soloParty, census());
ok("CS-W3-r1 R5 pass (review r1 Important 1): a person record with no firm, of a party of firm B, on a firm A case is listed as on cases of 2 firms, and the repair runs without error",
  cross === "" && crossCensus.length > 0 && crossCensus.every((l) => l.endsWith("|cases of 2 firms: left")) && crossRepair === "", { cross: cross.slice(0, 200), crossCensus, crossRepair: crossRepair.slice(0, 300) });
ok("CS-W3-r1 R5 fail (review r1 Important 1): that person record is left with no firm (never given firm A) and stays on the census",
  of(`select count(*) from answer_subject where party_id = '${soloParty}' and label = 'Sample Cross R1' and firm_id is null`) === "1" && crossLeft.length > 0, crossLeft);

process.exit(summary() ? 1 : 0);
