// AS-2d2 (R1.107, map row 107; shape product/screens/AS-2/shape.md; P-831, P-650 (2), AGENTS rule 4, P-170): Alberta
// Opportunity Stream and Manitoba Skilled Worker Overseas, cited, as assessment-only releases, following AS-2d1
// (tests/check_as2d1_pnp_cited.ts). Each rule of the part, a pass and a fail:
//   Q  every gate quotes its own row of the sources file (product/screens/AS-2/sources-2026-11-25.md, read at source on
//      25 Nov 2026) word for word: its section and each quoted part on one row, its page that row's province's, the date
//      read; a changed word, another page, another row's section or another date is caught;
//   V  every number a gate compares is stated by its own quoted parts (Manitoba's "six" in words included); 13 months on
//      Alberta's experience, 6 on Manitoba's TEER bound or 67 on its pass mark is caught;
//   S  Manitoba's points total (the consultant's count) is labelled Sample; without the label it is caught;
//   F  every fact a gate reads is listed once and read, the same words as in AS-2d1's files; a gate fact missing is caught;
//   G  each gate, on its own: the eligible profile (or another answer the quote allows) meets it; one answer changed fails
//      that gate alone, Not eligible naming it with its quote;
//   R  Manitoba, connection beats points: no connection with a points total far above 60 → Not eligible on the connection
//      gate, the points met; a connection with 59 points → Not eligible on points;
//   P  two worked profiles per stream: Likely eligible with every rule met and cited; the "not" one Not eligible on its
//      gate alone; one answer left out gives Possibly eligible naming that fact, never Not eligible; the worked lines name
//      every gate's section (eligible) and the failed gate's key and section ("not"); a section removed is caught;
//   A  through the routes, on an isolated copy: both streams loaded (tests/runtime/setup_provincial_streams.ts) and
//      released with every gate's page, section, quote and date; listAssessable() lists both as assessment only; Open a
//      case on one → 409.
// No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_as2d2 4439 start && tsx studio/tests/check_as2d2_pnp_cited.ts 4439 xr_studio_runtime_as2d2
import "reflect-metadata";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { snapshotEligibility } from "../engine/eligibility-gates.ts";
import { ConfiguratorEligibility, prismaReleases, type ReleaseRow } from "../api/src/configurator/eligibility.door.ts";
import { EligibilityResult } from "../ports/eligibility.port.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { client } from "./runtime/api.ts";
import { factsOf, loadStream, streamFiles, wordsFor, type StreamFile, type StreamGate } from "./runtime/setup_provincial_streams.ts";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const PORT = Number(process.argv[2] ?? 4439), DB = process.argv[3] ?? "xr_studio_runtime_as2d2";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  AS-2d2: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); return !!c; };

const SOURCES = readFileSync(repoPath("product", "screens", "AS-2", "sources-2026-11-25.md"), "utf8");
const files = streamFiles(["ab", "mb"]);
ok("setup: the part's two stream files are there (ab, mb)", files.map((f) => f.name).join(",") === "ab,mb", files.map((f) => f.name));
const fileOf = (n: string) => files.find((x) => x.name === n)!.file;
const AB = fileOf("ab"), MB = fileOf("mb");
const gateOf = (f: StreamFile, k: string) => f.gates.find((g) => g.key === k)!;
const parts = (g: StreamGate) => String(g.source.quote).split(" / ");

// ------------------------------------------------------------------ Q: word for word, on the gate's own row of the sources file
const BLOCKS = SOURCES.split("\n## ");
const quoteProblems = (g: StreamGate) => {
  const sec = ` ${String(g.source.section)} |`;
  const block = BLOCKS.find((b) => b.split("\n").some((l) => l.startsWith("|") && l.includes(sec) && parts(g).every((q) => l.includes(q))));
  return [
    ...(block ? [] : [`no row of the sources file holds the section "${g.source.section}" and every quoted part`]),
    ...(block && !block.includes(String(g.source.url)) ? [`page ${g.source.url} is not the page of its row's province`] : []),
    ...(/^https:\/\/(www\.alberta\.ca|immigratemanitoba\.com)\//.test(String(g.source.url)) ? [] : [`page ${g.source.url} is not alberta.ca or immigratemanitoba.com`]),
    ...parts(g).filter((q) => !SOURCES.includes(q)).map((q) => `quote "${q}"`),
    ...(g.source.date === "2026-11-25" ? [] : [`date ${g.source.date}`]),
  ];
};
for (const { name, file } of files) {
  const bad = file.gates.flatMap((g) => quoteProblems(g).map((p) => `${g.key}: ${p}`));
  ok(`Q pass (${name}): all ${file.gates.length} gates quote their own row of the sources file word for word (page, section, each part, read 25 Nov 2026)`, file.gates.length >= 4 && !bad.length && file.gates.every((g) => ["url", "section", "quote", "date"].every((k) => !!g.source[k])), bad);
}
{
  const g = gateOf(AB, "ab.experience"), m = gateOf(MB, "mb.points");
  ok("Q fail: a quote changed by one word is caught", quoteProblems({ ...g, source: { ...g.source, quote: String(g.source.quote).replace("12 months", "6 months") } }).length >= 1);
  ok("Q fail: another province's page on a gate is caught (the row ties the page)", quoteProblems({ ...g, source: { ...g.source, url: String(m.source.url) } }).length === 1);
  ok("Q fail: a page off the provinces' sites is caught", quoteProblems({ ...m, source: { ...m.source, url: "https://www.example.gov/swo" } }).length >= 1);
  ok("Q fail: a section from another row is caught", quoteProblems({ ...m, source: { ...m.source, section: "Manitoba Experience" } }).length >= 1);
  ok("Q fail: a gate with no date read is caught", quoteProblems({ ...m, source: { ...m.source, date: undefined } }).length === 1);
}

// ------------------------------------------------------------------ V: every number stated by its own gate's words
const numbersOfTree = (n: unknown): number[] => { if (!n || typeof n !== "object") return []; const o = n as { value?: unknown; args?: unknown[]; arg?: unknown }; return [...(typeof o.value === "number" ? [o.value] : []), ...(o.args ?? []).flatMap(numbersOfTree), ...numbersOfTree(o.arg)]; };
const unstated = (g: StreamGate, f: StreamFile) => numbersOfTree(g.condition).filter((v) => !wordsFor({ ...f, gates: f.gates.map((x) => (x.key === g.key ? g : x)) }, g.key, v));
for (const { name, file } of files) {
  const bad = file.gates.flatMap((g) => unstated(g, file).map((v) => `${g.key}: ${v}`));
  ok(`V pass (${name}): every number a gate compares is stated by its own quote, no named bound words needed`, !bad.length && !file.bound_words.length && file.gates.some((g) => numbersOfTree(g.condition).length), bad);
}
ok("V pass: Manitoba's six months is stated in words (\"six consecutive months\")", wordsFor(MB, "mb.experience_worker", 6)?.includes("six consecutive months") === true);
{
  const g = gateOf(AB, "ab.experience"), m = gateOf(MB, "mb.language_teer_4_5");
  const at = (x: StreamGate, i: number, v: number) => ({ ...x, condition: { ...x.condition, args: (x.condition.args as Record<string, unknown>[]).map((a, j) => (j === i ? { ...a, value: v } : a)) } });
  ok("V fail: Alberta's experience at 13 months (no words of its quote state 13) is caught", unstated(at(g, 0, 13), AB).includes(13));
  ok("V fail: Manitoba's TEER bound at 6 (\"TEER 4 or 5\" states 4 and 5 only) is caught", unstated(at(m, 0, 6), MB).includes(6));
  ok("V fail: Manitoba's points pass mark at 67 is caught", unstated({ ...gateOf(MB, "mb.points"), condition: { op: "gte", field: "person.mpnp_points_total", value: 67 } }, MB).includes(67));
}

// ------------------------------------------------------------------ S: an answered total the page does not define is Sample
const isTotal = (x: { key: string }) => / points total$/.test(x.key.replace(/_/g, " "));
const sampleProblems = (f: StreamFile) => f.facts.filter((x) => isTotal(x) && !(/\(Sample\)/.test(x.label) && /Sample:/.test(x.meaning))).map((x) => x.key);
ok("S pass: Manitoba's points total is an answered fact labelled Sample (name and meaning), its gate quoting the 60", MB.facts.some((x) => x.key === "person.mpnp_points_total") && !sampleProblems(MB).length && /at least 60 points/.test(String(gateOf(MB, "mb.points").source.quote)), sampleProblems(MB));
ok("S pass: Alberta has no points gate (the page publishes no grid) and no points fact", !AB.facts.some(isTotal) && /no points gate/.test(AB.about));
ok("S fail: the same fact without its Sample label is caught", sampleProblems({ ...MB, facts: MB.facts.map((x) => (x.key === "person.mpnp_points_total" ? { ...x, label: "MPNP points total" } : x)) }).length === 1);

// ------------------------------------------------------------------ F: the facts a gate reads, listed once and alike
const factProblems = (f: StreamFile) => [...new Set(f.gates.flatMap((g) => factsOf(g.condition)))].filter((k) => !f.facts.some((x) => x.key === k)).concat(f.facts.filter((x) => !f.gates.some((g) => factsOf(g.condition).includes(x.key))).map((x) => `unread ${x.key}`));
for (const { name, file } of files) ok(`F pass (${name}): every fact a gate reads is listed, and every listed fact is read`, !factProblems(file).length && new Set(file.facts.map((x) => x.key)).size === file.facts.length, factProblems(file));
{
  const shared = new Map<string, string>(); const differ: string[] = [];
  for (const { file } of streamFiles()) for (const x of file.facts) { const w = JSON.stringify(x); if (shared.has(x.key) && shared.get(x.key) !== w) differ.push(x.key); shared.set(x.key, w); }
  ok("F pass: a fact shared with AS-2d1's streams (TEER category, lowest CLB) has the same words in every file", !differ.length && files.every((f) => f.file.facts.some((x) => x.key === "person.pnp_clb_lowest")), differ);
  ok("F fail: a gate fact left off the list is caught", factProblems({ ...MB, facts: MB.facts.filter((x) => x.key !== "person.mb_invitation") }).includes("person.mb_invitation"));
}

// ------------------------------------------------------------------ the door over in-memory releases (G, R, P)
const releaseOf = (name: string, f: StreamFile, i: number): ReleaseRow => ({
  id: `00000000-0000-4000-8000-00000000002${i}`, combinationId: `c-${name}`, version: 1, status: "RELEASED", sha256: `h-${name}`,
  snapshot: { combination: { key: f.combination_key, label: f.label }, derived_fields: [], forms: [], canonical_fields: f.facts.map((x) => ({ id: x.key, meaning: x.label, value_type: x.valueType })),
    eligibility: snapshotEligibility({ gates: f.gates.map((g) => ({ ...g, condition: { ...g.condition, subjectKind: "PERSON" } })), judgement: [], disclaimer: null, version: 1, by: "x", at: "2026-12-03T00:00:00Z", assessment_only: true }) } as unknown as Snapshot,
});
const rows = files.map(({ name, file }, i) => releaseOf(name, file, i + 1));
const door = new ConfiguratorEligibility({ released: async () => rows, byId: async (id) => rows.find((r) => r.id === id) ?? null });
const assess = (f: StreamFile, change: Record<string, unknown>) => door.assess({ release_id: rows[files.findIndex((x) => x.file === f)].id, persons: [{ role: "principal", known: { ...f.profiles.eligible[0].known, ...change } }] as never });
const stateOf = (r: Awaited<ReturnType<typeof assess>>, k: string) => r.rules.find((x) => x.ref === k)?.state;
const failsAlone = (r: Awaited<ReturnType<typeof assess>>, f: StreamFile, k: string) => { const n = r.rules.filter((x) => x.state === "not_met"); return r.outcome === "NOT_ELIGIBLE" && n.length === 1 && n[0].ref === k && (n[0].source as { quote?: string }).quote === gateOf(f, k).source.quote; };

// ------------------------------------------------------------------ G: each gate, a pass and a fail on its own
// Answers only (never an immigration value): each pass is another answer the gate's quote allows, each fail one answer
// changed so that gate alone is not met.
const GATES: { f: StreamFile; key: string; pass: Record<string, unknown>; fail: Record<string, unknown> }[] = [
  { f: AB, key: "ab.work_permit", pass: {}, fail: { "person.ab_valid_work_permit": false } },
  { f: AB, key: "ab.not_other_province", pass: {}, fail: { "person.ab_living_or_working_other_province": true } },
  { f: AB, key: "ab.language_teer_0_3", pass: { "person.pnp_clb_lowest": 5 }, fail: { "person.pnp_clb_lowest": 4 } },
  { f: AB, key: "ab.language_teer_4_5", pass: { "person.pnp_teer_category": 4, "person.pnp_clb_lowest": 4 }, fail: { "person.pnp_teer_category": 4, "person.pnp_clb_lowest": 3 } },
  { f: AB, key: "ab.education", pass: {}, fail: { "person.high_school_canadian_equivalent": false } },
  { f: AB, key: "ab.experience", pass: { "person.ab_months_current_occupation_alberta_18m": 0, "person.months_current_occupation_canada_abroad_30m": 24 }, fail: { "person.ab_months_current_occupation_alberta_18m": 11, "person.months_current_occupation_canada_abroad_30m": 23 } },
  { f: AB, key: "ab.job_offer", pass: {}, fail: { "person.ab_job_offer_current_occupation": false } },
  { f: MB, key: "mb.connection", pass: { "person.mb_support": false, "person.mb_invitation": true }, fail: { "person.mb_support": false } },
  { f: MB, key: "mb.points", pass: { "person.mpnp_points_total": 60 }, fail: { "person.mpnp_points_total": 59 } },
  { f: MB, key: "mb.language_teer_4_5", pass: { "person.pnp_teer_category": 5, "person.pnp_clb_lowest": 4 }, fail: { "person.pnp_teer_category": 5, "person.pnp_clb_lowest": 3 } },
  { f: MB, key: "mb.experience_worker", pass: { "person.mb_experience": true, "person.mb_experience_as_temporary_foreign_worker": true, "person.mb_months_consecutive_full_time_mb_employer": 6 }, fail: { "person.mb_experience": true, "person.mb_experience_as_temporary_foreign_worker": true, "person.mb_months_consecutive_full_time_mb_employer": 5 } },
];
ok("G: every gate of both streams has its pass and its fail", [...AB.gates, ...MB.gates].every((g) => GATES.some((x) => x.key === g.key)) && GATES.length === AB.gates.length + MB.gates.length, GATES.map((x) => x.key));
for (const { f, key, pass: p, fail: q } of GATES) {
  const yes = await assess(f, p);
  ok(`G pass (${key}): ${JSON.stringify(p) === "{}" ? "the eligible profile" : JSON.stringify(p)} meets it, Likely eligible`, yes.outcome === "LIKELY_ELIGIBLE" && stateOf(yes, key) === "met", { outcome: yes.outcome, rules: yes.rules.filter((r) => r.state !== "met").map((r) => r.ref) });
  const no = await assess(f, q);
  ok(`G fail (${key}): ${JSON.stringify(q)} → Not eligible on ${key} alone, with its quote`, failsAlone(no, f, key), { outcome: no.outcome, failed: no.rules.filter((r) => r.state !== "met").map((r) => [r.ref, r.state]) });
}

// ------------------------------------------------------------------ R: Manitoba, connection beats points
{
  const far = await assess(MB, { "person.mb_support": false, "person.mb_experience": false, "person.mb_invitation": false, "person.mpnp_points_total": 100 });
  ok("R pass: no connection to Manitoba with 100 points → Not eligible on mb.connection, the points gate met (\"regardless of your points total\")", failsAlone(far, MB, "mb.connection") && stateOf(far, "mb.points") === "met" && far.reasons.some((x) => x.kind === "GATE_NOT_MET" && x.ref === "mb.connection"), { outcome: far.outcome, reasons: far.reasons });
  ok("R pass: the gate the person fails quotes the province's own \"regardless of your points total\" words on the points line", /regardless of your points total/.test(String(gateOf(MB, "mb.points").source.quote)) && /regardless of your points total/.test(MB.worked.not));
  const low = await assess(MB, { "person.mpnp_points_total": 59 });
  ok("R fail: a connection with 59 points → Not eligible on mb.points (a connection does not replace the points)", failsAlone(low, MB, "mb.points") && stateOf(low, "mb.connection") === "met", { outcome: low.outcome });
}

// ------------------------------------------------------------------ P: two worked profiles per stream, through the door
/** Copilot on #4746: the worked lines name the page's sections: the eligible line every gate's, the "not" line its failed
 *  gate's key and section. */
const workedProblems = (f: StreamFile) => [
  ...[...new Set(f.gates.map((g) => String(g.source.section)))].filter((x) => !f.worked.eligible.includes(x)).map((x) => `eligible: ${x}`),
  ...(f.worked.not.includes(f.profiles.not_fails) ? [] : [`not: ${f.profiles.not_fails}`]),
  ...(f.worked.not.includes(String(gateOf(f, f.profiles.not_fails).source.section)) ? [] : [`not: ${gateOf(f, f.profiles.not_fails).source.section}`]),
];
for (const [i, { name, file }] of files.entries()) {
  ok(`P (${name}): the eligible worked line names every gate's section; the "not" line names the failed gate and its section`, !workedProblems(file).length, workedProblems(file));
  const sec = String(file.gates[0].source.section);
  ok(`P fail (${name}): the eligible worked line with "${sec}" removed is caught`, workedProblems({ ...file, worked: { ...file.worked, eligible: file.worked.eligible.split(sec).join("") } }).includes(`eligible: ${sec}`));
  ok(`P fail (${name}): the "not" line without its failed gate's section is caught`, workedProblems({ ...file, worked: { ...file.worked, not: file.worked.not.split(String(gateOf(file, file.profiles.not_fails).source.section)).join("") } }).some((x) => x.startsWith("not:")));
  const yes = await door.assess({ release_id: rows[i].id, persons: file.profiles.eligible as never });
  ok(`P pass (${name}): the eligible profile is Likely eligible, every rule met, each with its page and quote`, EligibilityResult.safeParse(yes).success && yes.outcome === "LIKELY_ELIGIBLE" && yes.rules.length === file.gates.length && yes.rules.every((r) => r.state === "met" && !!r.source && "quote" in r.source), { outcome: yes.outcome, rules: yes.rules.filter((r) => r.state !== "met") });
  const no = await door.assess({ release_id: rows[i].id, persons: file.profiles.not as never });
  ok(`P fail (${name}): the "not" profile is Not eligible on ${file.profiles.not_fails} alone, with its quote`, failsAlone(no, file, file.profiles.not_fails), { outcome: no.outcome, failed: no.rules.filter((r) => r.state === "not_met") });
  const gone = gateOf(file, file.profiles.not_fails), leave = factsOf(gone.condition).find((k) => !file.gates.some((g) => g !== gone && factsOf(g.condition).includes(k))) ?? factsOf(gone.condition)[0];
  const half = await door.assess({ release_id: rows[i].id, persons: [{ role: "principal", known: Object.fromEntries(Object.entries(file.profiles.eligible[0].known).filter(([k]) => k !== leave)) }] as never });
  ok(`P fail (${name}): ${leave} left out → Possibly eligible naming it, never Not eligible`, half.outcome === "POSSIBLY_ELIGIBLE" && half.missing_facts.some((m) => m.key === leave), { outcome: half.outcome, missing: half.missing_facts });
}

// ------------------------------------------------------------------ A: through the routes, on an isolated copy
{
  const { call, sql } = client(PORT, DB);
  const served = (await call("GET", "/session").catch(() => ({ status: 0, body: null }))).body?.workspace?.id;
  const ours = (() => { try { return !!served && !!sql(`select id from workspace where id='${served}'`); } catch { return false; } })();
  if (!ours) { console.log(`\nSTOP  the server on port ${PORT} does not use ${DB}: pass the copy's port and database.`); process.exit(2); }
  if (sql("select count(*) from program_def where program_node_key='provincial_nominees'") === "0") {
    const six = await call("POST", "/demo/reset-to-six", { confirm: "RESET" }, "user-A");
    ok("setup: Demo › Reset to the six (the Provincial nominees program)", six.status < 300, six.body?.detail ?? six.status);
  }
  for (const { name, file } of files) { const r = await loadStream(call, sql, file); ok(`A pass (${name}): loaded and released through the routes`, !r.problems.length, r.problems); }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  try {
    const ws = sql(`select workspace_id from combination where combination_key='${AB.combination_key}'`);
    const list = await new ConfiguratorEligibility(prismaReleases(db, ws)).listAssessable();
    ok("A pass: listAssessable() lists both streams, each assessment only", files.every(({ file }) => list.some((r) => r.name === file.label && r.assessment_only)), list.map((r) => `${r.name}${r.assessment_only ? " (assessment only)" : ""}`));
  } finally { await db.$disconnect(); }
  for (const { name, file } of files) {
    const rel = JSON.parse(sql(`select coalesce((select snapshot->'eligibility' from config_release r join combination c on c.id=r.combination_id where c.combination_key='${file.combination_key}' and r.status='RELEASED' order by r.version desc limit 1), 'null')`));
    ok(`A pass (${name}): the release is assessment only and every gate carries its page, section, quote and date`, rel?.assessment_only === true && rel.gates.length === file.gates.length && rel.gates.every((x: { key: string; source?: Record<string, unknown> }) => { const f = gateOf(file, x.key); return (["url", "section", "quote", "date"] as const).every((k) => x.source?.[k] === f.source[k]); }), rel?.gates?.map((x: { key: string }) => x.key));
  }
  const mb = sql(`select id from combination where combination_key='${MB.combination_key}'`);
  const open = await call("POST", "/runtime/cases", { combinationId: mb, clientActor: "user-P", principal: { displayName: "Client A (Sample)" } }, "user-O");
  ok("A fail: Open a case on the Manitoba stream → 409 \"Assessment only: no forms\"", open.status === 409 && String(open.body?.detail ?? "").includes("Assessment only: no forms"), open.body);
}

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
