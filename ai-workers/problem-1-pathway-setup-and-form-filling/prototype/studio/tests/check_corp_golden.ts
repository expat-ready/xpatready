// CORP-GOLDEN (R1.80; P-1040, P-1019; Film 2, P-1108): after Demo › Load the finished story, the demo firm has one Sample
// employer whose LMIA file has two positions, each CASE_LINKED to a worker's own permit case with a WORKER_PERMIT link.
// Read the product's way, as the firm's Owner (PF-4's local sign-in), with the rows underneath:
//   pass  the Employers list names the employer with 1 filing and 2 workers' cases; its page lists exactly the two worker
//         cases (SAMPLE-WP-1, SAMPLE-WP-2) under the LMIA file; each worker case names the employer; both positions are
//         CASE_LINKED to those cases with the worker's person, and each has a WORKER_PERMIT link; the golden check's
//         employer line reads "2 of 2" and PASS.
//   pass  Film 1's cases are untouched: the family case and SE-3's three Visitor visa cases keep their references and no
//         corporate row names them.
//   pass  Sample and fictional (P-1019): the company's name has no "Sample" word and matches no residue pattern; the
//         cases' references start SAMPLE-; every link is the loader's own ("demo:corp-golden").
//   fail  (mutation) one worker's link taken away (its WORKER_PERMIT row deleted and its position back to APPROVED):
//         the employer reads 1 worker case and the golden check FAILS on its employer line; put back, it passes again.
// Loads the finished story itself (tools/demo-golden.sh, a few minutes) when the employer is not there yet. No browser,
// no model call (US$0). Run from prototype/:
//   zsh studio/tools/isolated.sh corpg 4433 start --ttl 30 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh corpg 4433 stop' EXIT && npx tsx studio/tests/check_corp_golden.ts 4433 xr_studio_corpg
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4433), process.argv[3] ?? "xr_studio_corpg"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const { call, sql } = client(PORT, DBNAME);
const { ok, summary } = recorder();
// The data as the loader reads it (api/src/demo-employer-story.ts readEmployerStory; read here as a file, no Nest module).
type Story = { firmKey: string; ownerActorId: string; company: string; lmiaFile: { combinationKey: string }; workers: { reference: string; principal: string }[]; workerCombinationKey: string };
const g = (JSON.parse(readFileSync(join(STUDIO, "samples", "employer-cases.json"), "utf8")) as { golden: Story }).golden;
const pats = (JSON.parse(readFileSync(join(STUDIO, "samples", "demo-residue-names.json"), "utf8")) as { patterns: string[] }).patterns.map((x) => new RegExp(x, "i"));
const residueHit = (name: string) => pats.some((p) => p.test(name));
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const golden = () => spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 1_200_000 });
const employerClient = () => sql(`select coalesce((select id::text from case_client where display_kind = 'COMPANY' and display_name = '${g.company.replace(/'/g, "''")}' limit 1), '')`);

// ------------------------------------------------------------------------------------------------ the story, loaded
if (!employerClient()) {
  const r = golden();
  if (r.status !== 0) { console.error(`STOP  demo-golden.sh did not pass (exit ${r.status}): ${`${r.stdout}${r.stderr}`.slice(-800)}`); process.exit(2); }
}
const CO = employerClient();
const FILE = sql(`select coalesce((select j.case_id::text from corp_job j join runtime_case c on c.id = j.case_id where c.client_id = '${CO}' limit 1), '')`);
const ref = (r: string) => sql(`select coalesce((select id::text from runtime_case where reference = '${r}' limit 1), '')`);
const W = g.workers.map((w) => ({ ...w, id: ref(w.reference) }));
ok("CORP-GOLDEN setup: the finished story holds the employer's client, its LMIA file and both worker cases", !!CO && !!FILE && W.every((w) => !!w.id), { CO, FILE, W: W.map((w) => w.id) });

const si = await api(null, "POST", "/platform/session/local", { firmKey: g.firmKey, actorId: g.ownerActorId, secondStep: true });
const T = String(si.body?.token ?? "");
if (!T) { console.error(`STOP  local sign-in refused for ${g.ownerActorId} (start the copy with PLATFORM_IDENTITY=local): ${si.text.slice(0, 300)}`); process.exit(2); }

// ------------------------------------------------------------------------------------------------ the product's reads
const list = await api(T, "GET", "/runtime/corporate/employers");
const row = (list.body?.employers ?? []).find((e: { name: string }) => e.name === g.company);
ok(`CORP-GOLDEN pass (Employers list): ${g.company} with 1 filing and 2 workers' cases`, list.status === 200 && row?.id === CO && row?.filings === 1 && row?.worker_cases === 2, [list.status, row]);
const page = await api(T, "GET", `/runtime/corporate/employers/${CO}`);
const shown = (page.body?.workers ?? []) as { case_number: string; worker: string | null; filing: { id: string | null } }[];
const numbers = W.map((w) => sql(`select case_number from runtime_case where id = '${w.id}'`)).sort();
ok("CORP-GOLDEN pass (employer page): exactly the two worker cases, each under the LMIA file, each with its worker's name",
  page.status === 200 && shown.length === 2 && JSON.stringify(shown.map((x) => x.case_number).sort()) === JSON.stringify(numbers)
  && shown.every((x) => x.filing?.id === FILE) && JSON.stringify(shown.map((x) => x.worker).sort()) === JSON.stringify(g.workers.map((w) => w.principal).sort())
  && (page.body?.filings ?? []).length === 1 && page.body.filings[0].id === FILE, [page.status, shown, page.body?.filings]);
for (const w of W) {
  const of = await api(T, "GET", `/runtime/cases/${w.id}/corporate-employer`);
  ok(`CORP-GOLDEN pass (worker case ${w.reference}): it names ${g.company} as its employer`, of.status === 200 && of.body?.employer?.id === CO && of.body.employers.length === 1, [of.status, of.body]);
}

// ------------------------------------------------------------------------------------------------ underneath
const positions = sql(`select string_agg(p.sequence || ':' || p.status || ':' || w.reference || ':' || (p.worker_party_id is not null)::text, ',' order by p.sequence)
  from corp_position p join runtime_case w on w.id = p.linked_case_id where p.case_id = '${FILE}'`);
ok("CORP-GOLDEN pass (rows): both positions CASE_LINKED, position 1 to SAMPLE-WP-1 and 2 to SAMPLE-WP-2, each with the worker's person",
  positions === "1:CASE_LINKED:SAMPLE-WP-1:true,2:CASE_LINKED:SAMPLE-WP-2:true" && sql(`select count(*) from corp_position where case_id = '${FILE}'`) === "2", positions);
const links = sql(`select string_agg(w.reference || ':' || l.created_by, ',' order by w.reference) from corp_case_link l join runtime_case w on w.id = l.to_case_id where l.from_case_id = '${FILE}' and l.kind = 'WORKER_PERMIT'`);
ok("CORP-GOLDEN pass (rows): one WORKER_PERMIT link per worker case, the loader's own", links === "SAMPLE-WP-1:demo:corp-golden,SAMPLE-WP-2:demo:corp-golden", links);
ok("CORP-GOLDEN pass (rows): one audit line per link, on the LMIA file", Number(sql(`select count(*) from audit_event where action = 'lmia_file.position.linked' and entity_key = '${FILE}'`)) >= 2);
ok("CORP-GOLDEN pass (release): the LMIA file runs on lm.high_wage's release, the workers' cases on wp.lmia_inside's",
  sql(`select c.combination_key from runtime_case r join combination c on c.id = r.combination_id where r.id = '${FILE}'`) === g.lmiaFile.combinationKey
  && W.every((w) => sql(`select c.combination_key from runtime_case r join combination c on c.id = r.combination_id where r.id = '${w.id}'`) === g.workerCombinationKey));

// ------------------------------------------------------------------------------------------------ Film 1 unchanged, Sample
const film1 = sql(`select string_agg(reference, ',' order by reference) from runtime_case where reference in ('SAMPLE-VV-THIN-1', 'SAMPLE-VV-DOCS-1', 'SAMPLE-VV-READY-1')`);
const touched = sql(`select count(*) from runtime_case r where r.reference like 'SAMPLE-VV-%' and (exists (select 1 from corp_position p where p.linked_case_id = r.id) or exists (select 1 from corp_case_link l where l.to_case_id = r.id or l.from_case_id = r.id))`);
ok("CORP-GOLDEN pass (Film 1 cases): the thin, docs and ready Visitor visa cases are still there, and no corporate row names a Visitor visa case (only this: Film 1's client codes are not checked here, see the PR body)", film1 === "SAMPLE-VV-DOCS-1,SAMPLE-VV-READY-1,SAMPLE-VV-THIN-1" && touched === "0", { film1, touched });
ok("CORP-GOLDEN pass (P-1019): the employer's and workers' names are fictional words, no \"Sample\" word, no residue pattern; references start SAMPLE-",
  ![g.company, ...g.workers.map((w) => w.principal)].some((n) => residueHit(n)) && g.workers.every((w) => w.reference.startsWith("SAMPLE-")), [g.company, g.workers.map((w) => w.principal)]);

// ------------------------------------------------------------------------------------------------ the golden check, and the mutation
const fam = String((await call("GET", "/demo/status", undefined, "user-A")).body?.story?.cases?.family ?? "");   // the family case, as demo-golden.sh reads it
const finish = () => call("POST", "/demo/golden/finish", { confirm: "RESET", ...(fam ? { familyCaseId: fam } : {}) }, "user-A");
let f = await finish();
ok("CORP-GOLDEN pass (golden check): employer 2 of 2 linked worker cases, and the check passes", f.status < 300 && f.body?.check?.employer?.ok === true && f.body.check.employer.workerCases.length === 2 && f.body.ok === true, [f.status, f.body?.check?.employer, f.body?.ok]);

const W2 = W[1]!, POS2 = sql(`select id from corp_position where case_id = '${FILE}' and sequence = 2`), FIRM = sql(`select firm_id from corp_job where case_id = '${FILE}'`);
// Review nit 3: the link is put back even if a step in between throws.
try {
  sql(`delete from corp_case_link where from_case_id = '${FILE}' and to_case_id = '${W2.id}'; update corp_position set status = 'APPROVED', linked_case_id = null where id = '${POS2}'`);
  const cut = (await api(T, "GET", "/runtime/corporate/employers")).body?.employers?.find((e: { id: string }) => e.id === CO);
  f = await finish();
  ok("CORP-GOLDEN fail (mutation: one worker's link taken away): the employer reads 1 worker case and the golden check FAILS on its employer line",
    cut?.worker_cases === 1 && f.body?.check?.employer?.ok === false && f.body.check.employer.workerCases.length === 1 && f.body.ok === false, [cut, f.body?.check?.employer, f.body?.ok]);
} finally {
  sql(`update corp_position set status = 'CASE_LINKED', linked_case_id = '${W2.id}' where id = '${POS2}'; insert into corp_case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FIRM}', '${FILE}', '${W2.id}', 'WORKER_PERMIT', 'demo:corp-golden')`);
}
f = await finish();
ok("CORP-GOLDEN pass (put back): 2 of 2 again and the golden check passes", f.body?.check?.employer?.ok === true && f.body.ok === true, [f.body?.check?.employer, f.body?.ok]);

// Review Q2: two linked cases that are not the story's own workers do not pass (the link to WP-2 is pointed at another case).
const OTHER = sql(`select id from runtime_case where id not in ('${FILE}', ${W.map((w) => `'${w.id}'`).join(", ")}) order by reference limit 1`);   // a Film 1 case for a moment, put back in finally
if (!OTHER) throw new Error("CORP-GOLDEN: no other case to point the link at");
try {
  sql(`update corp_case_link set to_case_id = '${OTHER}' where from_case_id = '${FILE}' and to_case_id = '${W2.id}'; update corp_position set linked_case_id = '${OTHER}' where id = '${POS2}'`);
  f = await finish();
  ok("CORP-GOLDEN fail (mutation: one link points at a case that is not the story's worker): the golden check FAILS on its employer line",
    !!OTHER && f.body?.check?.employer?.ok === false && f.body.check.employer.workerCases.length === 2 && f.body.ok === false, [OTHER, f.body?.check?.employer, f.body?.ok]);
} finally {
  sql(`update corp_case_link set to_case_id = '${W2.id}' where from_case_id = '${FILE}' and to_case_id = '${OTHER}'; update corp_position set linked_case_id = '${W2.id}' where id = '${POS2}'`);
}
f = await finish();
ok("CORP-GOLDEN pass (put back again): the story's own two workers, and the golden check passes", f.body?.check?.employer?.ok === true && f.body.ok === true, [f.body?.check?.employer, f.body?.ok]);

summary();
