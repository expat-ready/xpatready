// AS-2d1 (R1.107, map row 107; shape product/screens/AS-2/shape.md; P-831, P-650 (2), AGENTS rule 4, P-170): Ontario
// Workforce Priority, BC Skills Immigration Skilled Worker and Saskatchewan Occupation In-Demand, cited, as assessment-only
// releases. Each rule of the part, a pass and a fail:
//   Q  every gate quotes its own row of the sources file (product/screens/AS-2/sources-2026-11-25.md, read at source on
//      25 Nov 2026) word for word: its section and each quoted part on one row, its page that row's province's; a changed
//      word, another page or another row's section is caught;
//   V  every number a gate compares is stated by its own quoted parts, or by words of its page the file names for exactly
//      that gate and number (a TEER bound; the loader registers the same words, wordsFor); every code it lists is a quoted
//      part and exactly the row's codes; 3 years on BC's experience, a dropped code or an added code is caught (#4568 I1, I2);
//   S  a fact the page does not define as answered (Saskatchewan's points total, the consultant's count) is labelled
//      Sample; without the label it is caught (Lead 5's (c) on #3663);
//   F  every fact a gate reads is listed with its words once, the same in every file that shares it; a gate fact missing
//      from the list is caught;
//   K  "Add the fact this rule needs" takes a gate (the `gate` kind, api/src/rule-facts.ts gateRule): a cited or Sample
//      gate is the rule, with its quote; a gate with no source, a bad key or a bad source is refused in words;
//   P  two worked profiles per stream (the file's `worked` lines name the page's sections): the eligible one gives Likely
//      eligible with every rule met and cited; the "not" one gives Not eligible naming the gate and its quote; one
//      answer left out gives Possibly eligible naming that fact, never Not eligible;
//   A  through the routes, on an isolated copy: the gate kind's refusals (400) and a cited add (its proposal carries the
//      page and the quote); the three streams loaded (tests/runtime/setup_provincial_streams.ts) and released with every
//      gate's source; listAssessable() lists the three as assessment only; Open a case on one → 409.
// No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_as2d1 4438 start && tsx studio/tests/check_as2d1_pnp_cited.ts 4438 xr_studio_runtime_as2d1
import "reflect-metadata";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { snapshotEligibility } from "../engine/eligibility-gates.ts";
import { gateRule } from "../api/src/rule-facts.ts";
import { ConfiguratorEligibility, prismaReleases, type ReleaseRow } from "../api/src/configurator/eligibility.door.ts";
import { EligibilityResult } from "../ports/eligibility.port.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { client } from "./runtime/api.ts";
import { factsOf, loadStream, streamFiles, wordsFor, type StreamFile, type StreamGate } from "./runtime/setup_provincial_streams.ts";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const PORT = Number(process.argv[2] ?? 4438), DB = process.argv[3] ?? "xr_studio_runtime_as2d1";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  AS-2d1: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); return !!c; };

const SOURCES = readFileSync(repoPath("product", "screens", "AS-2", "sources-2026-11-25.md"), "utf8");
const PART = ["on", "bc", "sk"];
const files = streamFiles(PART);
ok("setup: the part's three stream files are there (on, bc, sk)", files.map((f) => f.name).join(",") === "bc,on,sk", files.map((f) => f.name));
const parts = (g: StreamGate) => String(g.source.quote).split(" / ");

// ------------------------------------------------------------------ Q: word for word, on the gate's own row of the sources file
const BLOCKS = SOURCES.split("\n## ");
/** Review nit 1 on #4568: the gate's row of the sources file (a table line holding its section and every quoted part),
 *  inside its province's block, which names its page; each problem in words. */
const quoteProblems = (g: StreamGate) => {
  const sec = ` ${String(g.source.section)} |`;
  const block = BLOCKS.find((b) => b.split("\n").some((l) => l.startsWith("|") && l.includes(sec) && parts(g).every((q) => l.includes(q))));
  return [
    ...(block ? [] : [`no row of the sources file holds the section "${g.source.section}" and every quoted part`]),
    ...(block && !block.includes(String(g.source.url)) ? [`page ${g.source.url} is not the page of its row's province`] : []),
    ...parts(g).filter((q) => !SOURCES.includes(q)).map((q) => `quote "${q}"`),
    ...(g.source.date === "2026-11-25" ? [] : [`date ${g.source.date}`]),
  ];
};
for (const { name, file } of files) {
  const bad = file.gates.flatMap((g) => quoteProblems(g).map((p) => `${g.key}: ${p}`));
  const bound = file.bound_words.filter((b) => !SOURCES.includes(b.quote) || !file.gates.some((g) => g.key === b.gate)).map((b) => `${b.gate}: "${b.quote}"`);
  ok(`Q pass (${name}): all ${file.gates.length} gates quote their own row of the sources file word for word (page, section, each part, read 25 Nov 2026); each named bound's words are on it`, file.gates.length >= 7 && !bad.length && !bound.length, { bad, bound });
}
{
  const on = files.find((x) => x.name === "on")!.file, g = on.gates[0], bc = files.find((x) => x.name === "bc")!.file;
  ok("Q fail: a quote changed by one word is caught", quoteProblems({ ...g, source: { ...g.source, quote: String(g.source.quote).replace(/Have/, "Should") } }).length >= 1);
  ok("Q fail: a page not on the sources file is caught", quoteProblems({ ...g, source: { ...g.source, url: "https://www.example.gov/other" } }).length === 1);
  ok("Q fail: another province's page on a gate is caught (the row ties the page)", quoteProblems({ ...g, source: { ...g.source, url: String(bc.gates[0].source.url) } }).length === 1);
  ok("Q fail: a section from another row is caught", quoteProblems({ ...g, source: { ...g.source, section: "4. Language" } }).length >= 1);
}

// ------------------------------------------------------------------ V: every number stated by its own gate's words; the codes quoted, exactly
const numbersOfTree = (n: unknown): number[] => { if (!n || typeof n !== "object") return []; const o = n as { value?: unknown; args?: unknown[]; arg?: unknown }; return [...(typeof o.value === "number" ? [o.value] : []), ...(o.args ?? []).flatMap(numbersOfTree), ...numbersOfTree(o.arg)]; };
const codesOfTree = (n: unknown): string[] => { if (!n || typeof n !== "object") return []; const o = n as { value?: unknown; args?: unknown[]; arg?: unknown }; return [...(Array.isArray(o.value) ? o.value.filter((v): v is string => typeof v === "string") : []), ...(o.args ?? []).flatMap(codesOfTree), ...codesOfTree(o.arg)]; };
/** Review I2 on #4568: the numbers of a gate that neither its own quoted parts nor its named bound words state (the same
 *  choice the loader registers, wordsFor). */
const unstated = (g: StreamGate, f: StreamFile) => numbersOfTree(g.condition).filter((v) => !wordsFor({ ...f, gates: f.gates.map((x) => (x.key === g.key ? g : x)) }, g.key, v));
/** Review I1 on #4568: a gate's codes are each a quoted part, and exactly the codes its sources row lists. */
const codeProblems = (g: StreamGate) => {
  const codes = codesOfTree(g.condition);
  if (!codes.length) return [];
  const row = SOURCES.split("\n").find((l) => l.startsWith("|") && l.includes(parts(g)[0])) ?? "";
  const listed = (/\(([\d, ]+)\)\s*\|\s*$/.exec(row)?.[1] ?? "").split(",").map((c) => c.trim()).filter(Boolean);
  return [...codes.filter((c) => !parts(g).includes(c)).map((c) => `code ${c} is not a quoted part`), ...listed.filter((c) => !codes.includes(c)).map((c) => `code ${c} of the row is missing`), ...codes.filter((c) => !listed.includes(c)).map((c) => `code ${c} is not on the row`)];
};
for (const { name, file } of files) {
  const bad = file.gates.flatMap((g) => [...unstated(g, file).map((v) => `${g.key}: ${v}`), ...codeProblems(g).map((p) => `${g.key}: ${p}`)]);
  ok(`V pass (${name}): every number a gate compares is stated by its own quote or a named bound's words; every listed code is quoted, exactly the row's`, !bad.length && file.gates.some((g) => numbersOfTree(g.condition).length), bad);
}
{
  const f = files.find((x) => x.name === "bc")!.file, g = f.gates.find((x) => x.key === "bc.experience")!;
  ok("V fail (review I2): BC's experience at 3 years is caught, though the page says 3 elsewhere (TEER 0, 1, 2, or 3)", unstated({ ...g, condition: { ...g.condition, value: 3 } }, f).includes(3));
  ok("V fail: 7 years is caught", unstated({ ...g, condition: { ...g.condition, value: 7 } }, f).includes(7));
  const on = files.find((x) => x.name === "on")!.file, lang = on.gates.find((x) => x.key === "on.language_teer_0_3")!;
  ok("V fail: a TEER bound with its named words removed is caught", unstated(lang, { ...on, bound_words: on.bound_words.filter((b) => b.gate !== lang.key) }).includes(3));
  const n = f.gates.find((x) => x.key === "bc.ineligible_occupations")!, codes = codesOfTree(n.condition);
  const withCodes = (list: string[]) => ({ ...n, condition: { op: "not", arg: { op: "in", field: "person.noc_code", value: list } } });
  ok("V fail (review I1): a code dropped from the list is caught", codeProblems(withCodes(codes.slice(1))).some((p) => p.includes("missing")));
  ok("V fail (review I1): a code added to the list is caught", codeProblems(withCodes([...codes, "99999"])).some((p) => p.includes("not a quoted part")));
}

// ------------------------------------------------------------------ S: an answered total the page does not define is Sample
const isTotal = (x: { key: string }) => / points total$/.test(x.key.replace(/_/g, " "));
const sampleProblems = (f: StreamFile) => f.facts.filter((x) => isTotal(x) && !(/\(Sample\)/.test(x.label) && /Sample:/.test(x.meaning))).map((x) => x.key);
{
  const sk = files.find((x) => x.name === "sk")!.file;
  ok("S pass: Saskatchewan's points total is an answered fact labelled Sample (name and meaning), its gate quoting the 60 of 110", sk.facts.some((x) => x.key === "person.sinp_points_total") && !sampleProblems(sk).length && /60 points out of 110/.test(String(sk.gates.find((g) => g.key === "sk.points")?.source.quote)), sampleProblems(sk));
  ok("S fail: the same fact without its Sample label is caught", sampleProblems({ ...sk, facts: sk.facts.map((x) => x.key === "person.sinp_points_total" ? { ...x, label: "SINP points total" } : x) }).length === 1);
}

// ------------------------------------------------------------------ F: the facts a gate reads, listed once and alike
const factProblems = (f: StreamFile) => [...new Set(f.gates.flatMap((g) => factsOf(g.condition)))].filter((k) => !f.facts.some((x) => x.key === k)).concat(f.facts.filter((x) => !f.gates.some((g) => factsOf(g.condition).includes(x.key))).map((x) => `unread ${x.key}`));
for (const { name, file } of files) ok(`F pass (${name}): every fact a gate reads is listed, and every listed fact is read`, !factProblems(file).length && new Set(file.facts.map((x) => x.key)).size === file.facts.length, factProblems(file));
{
  const shared = new Map<string, string>(); const differ: string[] = [];
  for (const { file } of files) for (const x of file.facts) { const w = JSON.stringify(x); if (shared.has(x.key) && shared.get(x.key) !== w) differ.push(x.key); shared.set(x.key, w); }
  ok("F pass: a fact shared by streams (TEER category, lowest CLB) has the same words in every file", !differ.length && files.filter((f) => f.file.facts.some((x) => x.key === "person.pnp_clb_lowest")).length === 3, differ);
  const on = files.find((x) => x.name === "on")!.file;
  ok("F fail: a gate fact left off the list is caught", factProblems({ ...on, facts: on.facts.filter((x) => x.key !== "person.on_invitation_to_apply") }).includes("person.on_invitation_to_apply"));
}

// ------------------------------------------------------------------ K: the gate kind of "Add the fact this rule needs"
{
  const g = files.find((x) => x.name === "sk")!.file.gates.find((x) => x.key === "sk.points")!;
  const r = gateRule(g, "2026-12-01");
  ok("K pass: a cited gate is the rule: kind gate, its key, its tree, a sentence with the page and the quote", r.rule?.kind === "gate" && r.rule.key === "sk.points" && r.rule.sentence.includes(String(g.source.url).slice(0, 40)) && JSON.stringify(r.source) === JSON.stringify(g.source), r);
  ok("K pass: a Sample gate is the rule, said Sample", gateRule({ ...g, source: { sample: true } }, "2026-12-01").rule?.sentence.includes("source: Sample") === true);
  ok("K fail: a gate with no source is refused in words", /official page .* or the Sample label/.test(gateRule({ ...g, source: undefined }, "2026-12-01").problem ?? ""));
  ok("K fail: a gate with an http page is refused", !!gateRule({ ...g, source: { ...g.source, url: "http://www.saskatchewan.ca/x" } }, "2026-12-01").problem);
  ok("K fail: a bad gate key is refused", /not a gate key/.test(gateRule({ ...g, key: "SK Points" }, "2026-12-01").problem ?? ""));
  ok("K fail (review nit 3): a quote longer than the proposal keeps (1000) is refused in words", /at most 1000 characters/.test(gateRule({ ...g, source: { ...g.source, quote: "a ".repeat(600) + "60 points" } }, "2026-12-01").problem ?? ""));
}

// ------------------------------------------------------------------ P: two worked profiles per stream, through the door
const releaseOf = (name: string, f: StreamFile, i: number): ReleaseRow => ({
  id: `00000000-0000-4000-8000-00000000000${i}`, combinationId: `c-${name}`, version: 1, status: "RELEASED", sha256: `h-${name}`,
  snapshot: { combination: { key: f.combination_key, label: f.label }, derived_fields: [], forms: [], canonical_fields: f.facts.map((x) => ({ id: x.key, meaning: x.label, value_type: x.valueType })),
    eligibility: snapshotEligibility({ gates: f.gates.map((g) => ({ ...g, condition: { ...g.condition, subjectKind: "PERSON" } })), judgement: [], disclaimer: null, version: 1, by: "x", at: "2026-12-01T00:00:00Z", assessment_only: true }) } as unknown as Snapshot,
});
{
  const rows = files.map(({ name, file }, i) => releaseOf(name, file, i + 1));
  const door = new ConfiguratorEligibility({ released: async () => rows, byId: async (id) => rows.find((r) => r.id === id) ?? null });
  for (const [i, { name, file }] of files.entries()) {
    ok(`P (${name}): the worked lines name the page's sections for both profiles`, file.worked.eligible.length > 80 && file.worked.not.includes(file.profiles.not_fails));
    const yes = await door.assess({ release_id: rows[i].id, persons: file.profiles.eligible as never });
    ok(`P pass (${name}): the eligible profile is Likely eligible, every rule met, each with its page and quote`, EligibilityResult.safeParse(yes).success && yes.outcome === "LIKELY_ELIGIBLE" && yes.rules.length === file.gates.length && yes.rules.every((r) => r.state === "met" && !!r.source && "quote" in r.source), { outcome: yes.outcome, rules: yes.rules.filter((r) => r.state !== "met") });
    const no = await door.assess({ release_id: rows[i].id, persons: file.profiles.not as never });
    const failed = no.rules.filter((r) => r.state === "not_met");
    ok(`P fail (${name}): the "not" profile is Not eligible on ${file.profiles.not_fails} alone, with its quote`, no.outcome === "NOT_ELIGIBLE" && failed.length === 1 && failed[0].ref === file.profiles.not_fails && (failed[0].source as { quote?: string }).quote === file.gates.find((g) => g.key === file.profiles.not_fails)?.source.quote, { outcome: no.outcome, failed });
    const gone = file.gates.find((g) => g.key === file.profiles.not_fails)!, leave = factsOf(gone.condition).find((k) => !file.gates.some((g) => g !== gone && factsOf(g.condition).includes(k))) ?? factsOf(gone.condition)[0];
    const half = await door.assess({ release_id: rows[i].id, persons: [{ role: "principal", known: Object.fromEntries(Object.entries(file.profiles.eligible[0].known).filter(([k]) => k !== leave)) }] as never });
    ok(`P fail (${name}): ${leave} left out → Possibly eligible naming it, never Not eligible`, half.outcome === "POSSIBLY_ELIGIBLE" && half.missing_facts.some((m) => m.key === leave), { outcome: half.outcome, missing: half.missing_facts });
  }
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
  // K through the route, on a probe category with no gate saved.
  const run = Date.now().toString(36);
  const node = await call("POST", "/program-nodes", { kind: "STREAM", parentKey: "provincial_nominees", label: `Gate kind probe ${run} (Sample)` }, "user-A");
  const combo = String((await call("POST", "/combinations", { nodeKey: node.body?.programNodeKey }, "user-A")).body?.combination?.id ?? "");
  const fact = `person.as2d1_probe_${run}`;
  const g = { key: "probe.points", label: "Probe points (Sample)", condition: { op: "gte", field: fact, value: 60 }, source: files.find((x) => x.name === "sk")!.file.gates.find((x) => x.key === "sk.points")!.source };
  const body = (over: Record<string, unknown> = {}) => ({ fact, rule: g.key, label: `AS-2d1 probe ${run} (Sample)`, meaning: "A probe fact for the gate kind's route check (Sample).", valueType: "number", gate: g, ...over });
  const noSrc = await call("POST", `/combinations/${combo}/rule-facts`, body({ gate: { ...g, source: undefined } }), "user-A");
  ok("A fail: the gate kind with no source → 400 in words, no proposal", noSrc.status === 400 && /Sample label/.test(JSON.stringify(noSrc.body)) && sql(`select count(*) from proposal_item where work->>'ruleFact'='${fact}'`) === "0", noSrc.body);
  const other = await call("POST", `/combinations/${combo}/rule-facts`, body({ fact: `${fact}_other` }), "user-A");
  ok("A fail: a gate that does not read the fact → 400 naming the gate", other.status === 400 && /Eligibility gate probe\.points does not read/.test(JSON.stringify(other.body)), other.body);
  const wrong = await call("POST", `/combinations/${combo}/rule-facts`, body({ rule: "sk.other" }), "user-A");
  ok("A fail: a rule key that is not the gate's → 400", wrong.status === 400, wrong.body);
  const reader = await call("POST", `/combinations/${combo}/rule-facts`, body(), "user-C");
  ok("A fail: a person without the author duty → refused", reader.status === 403, reader.status);
  const add = await call("POST", `/combinations/${combo}/rule-facts`, body(), "user-A");
  const src = JSON.parse(sql(`select coalesce((select source::text from proposal_item where id='${add.body?.proposalId}'), 'null')`));
  ok("A pass: a cited gate's fact → one proposal, its source the gate's page and the words quoted there, its rule the gate", add.status < 300 && src?.file === g.source.url && src?.quote === g.source.quote && src?.rule?.key === "probe.points" && /^Eligibility gate probe\.points/.test(src?.rule?.sentence), { status: add.status, src });
  const again = await call("POST", `/combinations/${combo}/rule-facts`, body(), "user-A");
  ok("A fail: the same add again → 409 (one waiting proposal per fact)", again.status === 409, again.status);
  // The three streams, loaded and released through the routes.
  for (const { name, file } of files) { const r = await loadStream(call, sql, file); ok(`A pass (${name}): loaded and released through the routes`, !r.problems.length, r.problems); }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  try {
    const ws = sql(`select workspace_id from combination where combination_key='${files[0].file.combination_key}'`); // the releases' workspace (as j_107 reads it)
    const list = await new ConfiguratorEligibility(prismaReleases(db, ws)).listAssessable();
    ok("A pass: listAssessable() lists the three streams, each assessment only", files.every(({ file }) => list.some((r) => r.name === file.label && r.assessment_only)), list.map((r) => `${r.name}${r.assessment_only ? " (assessment only)" : ""}`));
  } finally { await db.$disconnect(); }
  for (const { name, file } of files) {
    const rel = JSON.parse(sql(`select coalesce((select snapshot->'eligibility' from config_release r join combination c on c.id=r.combination_id where c.combination_key='${file.combination_key}' and r.status='RELEASED' order by r.version desc limit 1), 'null')`));
    ok(`A pass (${name}): the release is assessment only and every gate carries its page, section, quote and date`, rel?.assessment_only === true && rel.gates.length === file.gates.length && rel.gates.every((x: { key: string; source?: Record<string, unknown> }) => { const f = file.gates.find((y) => y.key === x.key)!; return (["url", "section", "quote", "date"] as const).every((k) => x.source?.[k] === f.source[k]); }), rel?.gates?.map((x: { key: string }) => x.key));
  }
  const on = sql(`select id from combination where combination_key='${files.find((x) => x.name === "on")!.file.combination_key}'`);
  const open = await call("POST", "/runtime/cases", { combinationId: on, clientActor: "user-P", principal: { displayName: "Client A (Sample)" } }, "user-O");
  ok("A fail: Open a case on the Ontario stream → 409 \"Assessment only: no forms\"", open.status === 409 && String(open.body?.detail ?? "").includes("Assessment only: no forms"), open.body);
}

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
