// QA115-LMIA-SAMPLE (P-1025, QA-115; C4.5): the "With an LMIA" sample shows one LMIA-required case. Both loads that put
// the reviewed work-permit release's document lines on a With an LMIA combination are checked on the loaded sample:
// the suites' fixture (POST /demo/load, With an LMIA, wp.family) and Demo › Start With an LMIA from its reviewed release
// (after Reset to the six, With an LMIA – inside Canada, wp.lmia_inside). On each: the LMIA lines (Copy of LMIA, Job
// offer letter) are there, the LMIA-exempt lines ("Employment contract (LMIA-exempt job)", the R204(c) nomination, the
// IMM 5802 offer) and the post-graduation line are not, and the combination's words carry no "not configured yet"
// header. Mutations: the filter in demo.ts releaseWithSources removed -> 13 PASS, 2 FAIL; samples/programs.json
// wp.family's drop_documents emptied -> 10 PASS, 5 FAIL (both loads and the audit count). Sample data; no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_qa115 4436 start && tsx studio/tests/check_qa115_lmia_sample.ts 4436 xr_studio_runtime_qa115
import { execFileSync } from "node:child_process";

const PORT = Number(process.argv[2] ?? 4436), DB = process.argv[3] ?? "xr_studio_runtime_qa115";
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const sql = (q: string) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const words = (r: { body: unknown }) => JSON.stringify(r.body ?? "").slice(0, 200);

/** Every document line on the combination (draft or released), by its document type's name, with its condition. */
const linesOf = (key: string) => sql(`select coalesce(t.name, d.document_type_key) || '§' || coalesce(d.condition_plain, '') from document_requirement d join combination c on c.id=d.combination_id left join document_type t on t.document_type_key=d.document_type_key and t.workspace_id=d.workspace_id where c.combination_key='${key}' and c.retired_at is null`).split("\n").filter(Boolean).map((x) => { const [name, cond] = x.split("§"); return { name, cond }; });
const EXEMPT = /LMIA-exempt|exempt from an LMIA|IMM 5802|R204\(c\)|post-graduation|program of study/i;
const wordsOf = (key: string) => sql(`select coalesce(label,'') || ' ' || coalesce(description,'') || ' ' || coalesce(basis_note,'') from combination where combination_key='${key}' and retired_at is null`);

/** The row's checks on one loaded With an LMIA combination. */
const checkSample = (where: string, key: string) => {
  const rows = linesOf(key);
  ok(`QA-115 pass (${where}): the LMIA lines are present (Copy of LMIA, Job offer letter)`, rows.some((r) => /Copy of LMIA/.test(r.name)) && rows.some((r) => /Job offer letter/.test(r.name)), rows.map((r) => r.name));
  const exempt = rows.filter((r) => EXEMPT.test(`${r.name} ${r.cond}`));
  ok(`QA-115 fail-case (${where}): no LMIA-exempt line ("Employment contract (LMIA-exempt job)", the R204(c) nomination, IMM 5802) and no post-graduation line`, rows.length > 0 && exempt.length === 0, exempt.map((r) => r.name));
  ok(`QA-115 fail-case (${where}): "Employment contract (LMIA-exempt job)" and the R204(c) nomination by name are absent`, !rows.some((r) => r.name === "Employment contract (LMIA-exempt job)") && !rows.some((r) => /R204\(c\)/.test(r.name)), rows.length);
  const w = wordsOf(key);
  ok(`QA-115 fail-case (${where}): no "Documents specific to an LMIA are not configured yet" header`, w.length > 0 && !/not configured yet|specific to an LMIA are not configured/i.test(w), w.slice(0, 200));
  ok(`QA-115 (${where}): the sample stays labelled Sample`, /\bSample\b/.test(w), w.slice(0, 200));
};

(async () => {
  const served = (await call("GET", "/session").catch(() => ({ status: 0, body: null }))).body?.workspace?.id;
  if (!served) { console.error(`STOP  no studio answers on port ${PORT}`); process.exit(2); }

  // 1. The suites' fixture: With an LMIA (wp.family) from the reviewed release, released.
  let r = await call("POST", "/demo/reset", { confirm: "RESET" });
  ok("setup: Demo › Reset", r.status < 300, words(r));
  r = await call("POST", "/demo/load");
  ok("setup: the suites' fixture loads (With an LMIA from the reviewed work-permit release)", r.status < 300, words(r));
  checkSample("the suites' fixture, With an LMIA", "wp.family");

  // 2. Demo › Reset to the six, then Demo › Start With an LMIA from its reviewed release (With an LMIA – inside Canada).
  r = await call("POST", "/demo/reset-to-six", { confirm: "RESET" });
  ok("setup: Demo › Reset to the six", r.status < 300, words(r));
  r = await call("POST", "/demo/release-with-sources", {});
  ok("setup: Demo › Start With an LMIA from its reviewed release loads its draft", r.status < 300 && r.body?.release === null, words(r));
  checkSample("Start With an LMIA, With an LMIA – inside Canada", "wp.lmia_inside");
  const line = sql(`select summary from audit_event where action='loaded' and entity='reviewed release' order by at desc limit 1`);
  ok("QA-115: the load's audit line says the 4 lines an LMIA job cannot have were left out", /\b4 document lines an LMIA job cannot have left out/.test(line), line.slice(0, 300));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
