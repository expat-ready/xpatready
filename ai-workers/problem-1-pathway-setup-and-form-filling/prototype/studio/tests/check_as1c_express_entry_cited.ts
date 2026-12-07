// AS-1c checks (R1.106; P-577; AGENTS rule 4, P-170). Pure unless a port is given: no model call (US$0).
// Part 1 (Lead 17's ruling on AS-1s's Question 1, 4 Dec: "FSW below the 67-point pass mark is Not eligible, done in
// AS-1c"): the pass-mark rule of engine/eligibility/scores.ts withScores, R1-R7, on Sample fixture grids.
// Parts 2-4 (Lead 32's brief, 6 Dec; Lead 18's AS-1x grid language): Express Entry's FSW gates and the FSW and CRS grids,
// cited from IRCC's pages read on 5 Dec 2026 (product/screens/AS-1c/sources-2026-12-05.md; the 4 Dec short quotes in
// it keep their date; a third read on 6 Dec gave the column headers and maxima), on one combination released as
// assessment only. Each line a pass and a fail:
//   C1 every grid, factor, band, cap group, language row and gate is cited (or labelled Sample), its quote word for word
//      in the sources file under its own page, its date the day of a read; a changed word or another page is caught;
//   C2 every value is in its own quote: a band's points are a cell of the quoted row (or, with no points table on the
//      page, the heading's "(maximum N points)" a yes earns), a cap group's maxima are in its quote, a language
//      row's CLB and lowest score are its row's cells, a gate's number is in its quote, the pass mark in the grid's;
//      every number a band's condition compares is in its quote too (a range's open upper end n as n − 1, "1 or 2
//      years" as lt 3; a number in words: "one or two years"), and a grid's maximum is a number of its quote or the sum
//      of its "Maximum N points" (CRS: 570 + 100 + 600); one point more, a threshold moved or a band on another row is caught;
//   C3 three worked profiles, each computed by hand from the cited tables (the page and row named beside each number),
//      give the expected FSW and CRS totals through the eligibility door; one answer changed changes the total;
//   C4 a profile missing education → Possibly eligible, education named, its lines missing (never an earned 0);
//   C5 the files are what tools/express-entry-grids.py writes, and a grid's hash is the same however its keys are ordered;
//   C6 (with a port: an isolated copy) loaded and released through the routes (tests/runtime/setup_express_entry.ts):
//      listAssessable() returns the combination as assessment only; each stored grid's hash and the release's are the
//      file's (stable across two imports: a second load imports nothing new and releases nothing new).
//      An older stored grid is not skipped: loading the file again stops with the import door's refusal (Copilot, #5296).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_as1c_express_entry_cited.ts
//   zsh studio/tools/isolated.sh runtime_as1c 4437 start && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_as1c_express_entry_cited.ts 4437 xr_studio_runtime_as1c
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assess } from "../engine/eligibility/assess.ts";
import { ConfiguratorEligibility, prismaReleases, type ReleaseRow } from "../api/src/configurator/eligibility.door.ts";
import { GridFile, gridSha } from "../api/src/library-score-grids.ts";
import { client } from "./runtime/api.ts";
import { expressEntryFile, gridFile, importGrids, loadExpressEntry } from "./runtime/setup_express_entry.ts";
import { failsWords } from "../web/src/runtime/eligibility-fails.ts";
import type { SnapGrid } from "../engine/score-grids.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { kkey, type Known } from "../engine/resolver.ts";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  AS-1c: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); };

// ---------------------------------------------------------------- Sample fixtures (test values, not IRCC's)
const P = "P1", COMBO = "as1c.sample_combo";
const A = "person.sample_points_a", B = "person.sample_points_b", FUNDS = "person.sample_funds";
const band = (field: string, value: number, points: number) => ({ when: { op: "eq", field, value }, points, source_ref: "Sample" as const });
/** A pass-mark grid: two factors, each answer n giving n points (0 to 50); pass mark 67 of 100 (a test number). */
const fixed: SnapGrid = {
  key: "as1c.fixed", label: "AS-1c fixed grid (Sample)", selection_model: "FIXED_PASS_MARK", pass_mark: 67, maximum: 100, combinations: [COMBO], source_ref: "Sample", sha256: "as1c-fixed",
  factors: [A, B].map((f, i) => ({ key: `factor_${i}`, role: "PRINCIPAL" as const, facts: [f], maximum: 50, source_ref: "Sample" as const, bands: Array.from({ length: 51 }, (_, n) => band(f, n, n)) })),
  language_conversion: [],
};
const ranking: SnapGrid = { ...fixed, key: "as1c.ranking", label: "AS-1c ranking grid (Sample)", selection_model: "DRAW_RANKING", pass_mark: null, sha256: "as1c-ranking" };
const GATE = { key: "as1c.funds", label: "Has the settlement funds (Sample)", condition: { op: "eq", field: FUNDS, value: true }, source: { sample: true } };
const snap = (grids: SnapGrid[]) => ({
  combination: { key: COMBO, label: "AS-1c sample combination" },
  eligibility: { gates: [GATE], judgement: [], disclaimer: "Indicative only (Sample disclaimer for this check)." },
  ...(grids.length ? { score_grids: grids } : {}),
}) as unknown as Snapshot;
const knownOf = (f: Record<string, unknown>): Known => new Map(Object.entries(f).map(([fact, value]) => [kkey(P, fact), { value, status: "answered" as const, source: "as1c-check" }]));
const run = (f: Record<string, unknown>, grids: SnapGrid[] = [fixed]) => assess(snap(grids), knownOf(f), P)!;

// ---------------------------------------------------------------- R1. read in full, below the pass mark → Not eligible
{
  const r = run({ [A]: 40, [B]: 26, [FUNDS]: true }), g = r.scores![0];
  ok("R1 pass: gates met, every line read, 66 of a 67 pass mark → Not eligible, the grid named in belowPassMark, the gap 1 in its words",
    r.outcome === "NOT_ELIGIBLE" && JSON.stringify(r.belowPassMark) === JSON.stringify(["as1c.fixed"]) && r.failedGates.length === 0 && g.gapToPass === 1 && g.words.includes("1 below the pass mark"), { outcome: r.outcome, below: r.belowPassMark, g });
  const at = run({ [A]: 40, [B]: 27, [FUNDS]: true });
  ok("R1 fail: exactly at the pass mark (67) is Likely eligible, nothing below the pass mark (gap 0, never −0 or a Not)",
    at.outcome === "LIKELY_ELIGIBLE" && at.belowPassMark!.length === 0 && at.scores![0].gapToPass === 0, { outcome: at.outcome, below: at.belowPassMark });
}

// ---------------------------------------------------------------- R2. a grid still waiting for a fact never gives Not eligible (BR-7)
{
  const r = run({ [A]: 10, [FUNDS]: true });
  ok("R2 pass: 10 so far with a line missing → Possibly eligible naming the fact, no gap, nothing below the pass mark",
    r.outcome === "POSSIBLY_ELIGIBLE" && r.missingInputs.includes(B) && r.scores![0].gapToPass === null && r.belowPassMark!.length === 0, { outcome: r.outcome, missing: r.missingInputs, below: r.belowPassMark });
  const full = run({ [A]: 10, [B]: 0, [FUNDS]: true });
  ok("R2 fail: the same profile with the fact answered (10 of 67) is Not eligible: the missing line alone held it back", full.outcome === "NOT_ELIGIBLE" && full.belowPassMark![0] === "as1c.fixed");
}

// ---------------------------------------------------------------- R3. a ranking grid has no pass mark: a low total changes nothing (P-236)
{
  const r = run({ [A]: 1, [B]: 1, [FUNDS]: true }, [ranking]);
  ok("R3 pass: a DRAW_RANKING total of 2 leaves the outcome Likely eligible, nothing below a pass mark", r.outcome === "LIKELY_ELIGIBLE" && r.belowPassMark!.length === 0 && r.scores![0].passMark === null, { outcome: r.outcome });
  const both = run({ [A]: 1, [B]: 1, [FUNDS]: true }, [fixed, ranking]);
  ok("R3 fail: the same answers with the pass-mark grid beside it are Not eligible, and only that grid is named", both.outcome === "NOT_ELIGIBLE" && JSON.stringify(both.belowPassMark) === JSON.stringify(["as1c.fixed"]), both.belowPassMark);
}

// ---------------------------------------------------------------- R4. a failed gate gives Not eligible whatever the score (BR-6)
{
  const r = run({ [A]: 50, [B]: 50, [FUNDS]: false });
  ok("R4 pass: 100 of 100 with a gate not met → Not eligible naming the gate, not the grid", r.outcome === "NOT_ELIGIBLE" && r.failedGates.includes("as1c.funds") && r.belowPassMark!.length === 0, { failed: r.failedGates, below: r.belowPassMark });
  const both = run({ [A]: 0, [B]: 0, [FUNDS]: false });
  ok("R4 fail: a failed gate and a total below the pass mark name both (the gate and the grid)", both.outcome === "NOT_ELIGIBLE" && both.failedGates.includes("as1c.funds") && both.belowPassMark!.includes("as1c.fixed"));
}

// ---------------------------------------------------------------- R5. a gate fact missing does not hide a total below the pass mark
{
  const r = run({ [A]: 5, [B]: 5 });
  ok("R5 pass: the gate's fact unanswered and the grid read in full at 10 of 67 → Not eligible, the gate's fact still named as missing (P-229 (3))",
    r.outcome === "NOT_ELIGIBLE" && r.belowPassMark!.includes("as1c.fixed") && r.missingInputs.includes(FUNDS), { outcome: r.outcome, missing: r.missingInputs });
  const high = run({ [A]: 50, [B]: 50 });
  ok("R5 fail: the gate's fact unanswered with the grid at or above the pass mark stays Possibly eligible", high.outcome === "POSSIBLY_ELIGIBLE" && high.belowPassMark!.length === 0);
}

// ---------------------------------------------------------------- R6. no grid, no change; deterministic
{
  const none = run({ [FUNDS]: true }, []);
  ok("R6 pass: a release with no grid adds neither `scores` nor `belowPassMark` (a result made before AS-1s keeps its bytes)", !("scores" in none) && !("belowPassMark" in none) && none.outcome === "LIKELY_ELIGIBLE");
  const one = JSON.stringify(run({ [A]: 40, [B]: 26, [FUNDS]: true })), two = JSON.stringify(run({ [A]: 40, [B]: 26, [FUNDS]: true }));
  ok("R6 fail: the same inputs twice give byte-equal JSON, and one point more (67) changes the outcome", one === two && JSON.parse(one).outcome !== run({ [A]: 41, [B]: 26, [FUNDS]: true }).outcome);
}

// ---------------------------------------------------------------- R7. the case check says why (BR-8; review round 1, Important 1)
{
  const words = (r: ReturnType<typeof run>) => failsWords(r, (k) => `rule ${k}`, (f) => `fact ${f}`);
  const below = words(run({ [A]: 40, [B]: 26, [FUNDS]: true }));
  ok("R7 pass: a Not eligible below the pass mark names the grid with its total and gap on the case check, never an empty \"Fails: .\"",
    below.startsWith("Fails: AS-1c fixed grid (Sample): 66 of 100; pass mark 67: 1 below the pass mark") && !/Fails: [.;]/.test(below), below);
  const both = words(run({ [A]: 5, [B]: 5, [FUNDS]: false })), gate = words(run({ [A]: 50, [B]: 50, [FUNDS]: false }));
  ok("R7 fail: a failed gate is named first and the grid beside it; a gate alone (score above the mark) names no grid",
    both.startsWith("Fails: rule as1c.funds; AS-1c fixed grid (Sample): 10 of 100") && gate === "Fails: rule as1c.funds. The representative reviews this, and IRCC decides.", { both, gate });
}

// ================================================================ parts 2-4: Express Entry, cited (C1-C6)
const STUDIO = join(import.meta.dirname, "..");
const SOURCES = readFileSync(repoPath("product", "screens", "AS-1c", "sources-2026-12-05.md"), "utf8");
const READS = new Set(["2026-12-04", "2026-12-05", "2026-12-06"]);
/** The sources file's block for one page (from its "## Page" heading to the next). */
const blockOf = (url: string) => SOURCES.split(/\n## /).find((b) => b.startsWith("Page ") && b.split("\n")[0].endsWith(url)) ?? "";
type Ref = "Sample" | { url: string; section: string; quote: string; date: string } | undefined;
/** C1: the reason a source is not cited word for word, or null. Each " / " part of a quote is its own quoted text. */
const quoteProblem = (where: string, r: Ref): string | null => {
  if (r === "Sample") return null;
  if (!r || typeof r !== "object") return `${where}: neither cited nor Sample`;
  if (!READS.has(r.date)) return `${where}: ${r.date} is not a day of a read`;
  const block = blockOf(r.url);
  if (!block) return `${where}: ${r.url} is not a page of the sources file`;
  const miss = r.quote.split(" / ").find((q) => !block.includes(`"${q}"`));
  return miss ? `${where}: "${miss.slice(0, 80)}" is not in the sources file under its page` : null;
};
const cells = (r: Ref) => (r && typeof r === "object" ? r.quote.split(" / ").flatMap((q) => q.split(" | ")) : []);
type GridShape = ReturnType<typeof gridFile>;
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const has = (text: string, n: number) => new RegExp(`(^|[^0-9.])${n}(?![0-9]|\\.[0-9])`).test(text) || (n >= 0 && n <= 10 && new RegExp(`\\b${WORDS[n]}\\b`, "i").test(text));
/** Review round 1, Important 1: each number a condition compares, as its quote states it (an "lt n" range end as n − 1). */
const conditionNumbers = (when: unknown): { n: number; op: string }[] => {
  const o = when as { op?: string; value?: unknown; args?: unknown[] };
  if (o?.op === "and") return (o.args ?? []).flatMap(conditionNumbers);
  return typeof o?.value === "number" ? [{ n: o.value, op: String(o.op) }] : [];
};
/** C1 and C2 for one grid file: every problem, in words. */
function gridCitations(g: GridShape): string[] {
  const out: string[] = [], c = (w: string, r: Ref) => { const p = quoteProblem(w, r); if (p) out.push(p); };
  c(`grid ${g.key}`, g.source_ref);
  if (g.pass_mark !== null && g.source_ref !== "Sample" && !g.source_ref.quote.includes(`${g.pass_mark} points`)) out.push(`grid ${g.key}: the pass mark ${g.pass_mark} is not in its quote`);
  // Review round 1, Important 2: the grid's maximum is stated, or the sum of the maxima its quote states.
  const maxima = g.source_ref === "Sample" ? [] : [...g.source_ref.quote.matchAll(/Maximum (?:of )?(\d+) points/g)].map((m) => Number(m[1]));
  if (g.source_ref !== "Sample" && !has(g.source_ref.quote, g.maximum) && maxima.reduce((a, b) => a + b, 0) !== g.maximum) out.push(`grid ${g.key}: its maximum ${g.maximum} is neither in its quote nor the sum of the maxima it states`);
  for (const cg of g.cap_groups ?? []) {
    c(`cap group ${cg.key}`, cg.source_ref);
    for (const m of [cg.maximum, cg.with_spouse_maximum].filter((x) => x !== undefined)) if (cg.source_ref !== "Sample" && !new RegExp(`\\b${m}\\b`).test(cg.source_ref.quote)) out.push(`cap group ${cg.key}: ${m} is not in its quote`);
  }
  for (const f of g.factors) {
    const name = `${f.key} (${f.role.toLowerCase()})`;
    c(name, f.source_ref);
    const top = f.combine === "SUM" ? f.maximum : Math.max(...f.bands.map((b: { points: number }) => b.points));
    if (f.source_ref !== "Sample" && !cells(f.source_ref).some((x) => new RegExp(`\\b${f.maximum}\\b`).test(x)) && top !== f.maximum) out.push(`${name}: its maximum ${f.maximum} is neither in its quote nor its highest band`);
    f.bands.forEach((b: { points: number; when: unknown; source_ref: Ref }, i: number) => {
      c(`${name} band ${i + 1}`, b.source_ref);
      // A row's cell, or (no points table on the page, a yes earns the factor) the heading's "(maximum N points)".
      if (b.source_ref !== "Sample" && !cells(b.source_ref).includes(String(b.points)) && !cells(b.source_ref).some((x) => x.includes(`(maximum ${b.points} points)`))) out.push(`${name} band ${i + 1}: ${b.points} is not a cell of its quoted row`);
      if (b.source_ref !== "Sample" && b.source_ref) for (const { n, op } of conditionNumbers(b.when)) if (!has(b.source_ref.quote, n) && !(op === "lt" && has(b.source_ref.quote, n - 1))) out.push(`${name} band ${i + 1}: its condition's ${n} is not in its quote`);
    });
  }
  const COL = { SPEAKING: 1, LISTENING: 2, READING: 3, WRITING: 4 } as const;
  for (const r of g.language_conversion) {
    const w = `language row ${r.test} ${r.skill} CLB ${r.clb}`;
    c(w, r.source_ref);
    const x = cells(r.source_ref);
    if (r.source_ref !== "Sample" && (x[0]?.split(" ")[0] !== String(r.clb) || x[COL[r.skill as keyof typeof COL]]?.split("-")[0] !== r.score_min.toFixed(1))) out.push(`${w}: its CLB or lowest score is not its quoted row's`);
  }
  return out;
}
const EE = expressEntryFile(), FSWF = gridFile("express-entry-fsw.json"), CRSF = gridFile("express-entry-crs.json");
/** C1 and C2 for the gates: cited word for word, and every number a gate compares in its quote (or its bound words). */
function gateCitations(gates: typeof EE.gates): string[] {
  const out: string[] = [];
  for (const g of gates) {
    const p = quoteProblem(`gate ${g.key}`, g.source as Ref); if (p) out.push(p);
    const nums = JSON.stringify(g.condition).match(/"value":(\d+(\.\d+)?)/g)?.map((m) => m.split(":")[1]) ?? [];
    const words = [String(g.source.quote), ...EE.bound_words.filter((b) => b.gate === g.key).map((b) => b.quote)].join(" / ");
    for (const n of nums) if (!new RegExp(`\\b${n}\\b`).test(words)) out.push(`gate ${g.key}: ${n} is not in its quote`);
  }
  return out;
}
{
  const all = [...gridCitations(FSWF), ...gridCitations(CRSF), ...gateCitations(EE.gates)];
  const rows = [FSWF, CRSF].reduce((n, g) => n + 1 + g.factors.length + g.factors.reduce((k: number, f: { bands: unknown[] }) => k + f.bands.length, 0) + g.language_conversion.length + (g.cap_groups?.length ?? 0), 0) + EE.gates.length;
  const sample = JSON.stringify([FSWF, CRSF, EE.gates]).split('"Sample"').length - 1;
  ok(`C1+C2 pass: all ${rows} rows of the two grids and the gates are cited word for word under their own page, each value in its own quote (${sample} labelled Sample)`, all.length === 0, all.slice(0, 5));
  const clone = (g: GridShape) => JSON.parse(JSON.stringify(g)) as GridShape;
  const onePoint = clone(CRSF); onePoint.factors[0].bands[3].points += 1;
  const word = clone(FSWF); word.factors[0].bands[0].source_ref.quote = word.factors[0].bands[0].source_ref.quote.replace("higher", "more");
  const page = clone(FSWF); page.factors[4].source_ref.url = CRSF.source_ref.url;
  const bare = clone(CRSF); delete bare.factors[1].bands[0].source_ref;
  const lang = clone(FSWF); lang.language_conversion[0].score_min += 0.5;
  const gate = JSON.parse(JSON.stringify(EE.gates)) as typeof EE.gates; (gate[1].condition as { value: number }).value = 2;
  // Review round 1's two mutations: the certificate's CLB 5 moved to 6; CRS age 37's band moved onto 38; and the maximum.
  const cert = clone(CRSF), cf = cert.factors.find((f: { key: string }) => f.key === "crs.transferability_certificate"); cf.bands[0].when.args[1].value = 6;
  const age = clone(CRSF), a37 = age.factors[0].bands.find((b: { source_ref: { quote: string } }) => b.source_ref.quote.startsWith("37 years")); a37.when.args[0].value = 38;
  const top = clone(CRSF); top.maximum = 1200;
  const caught = [gridCitations(onePoint).some((x) => /is not a cell/.test(x)), gridCitations(word).some((x) => /not in the sources file/.test(x)), gridCitations(page).some((x) => /not in the sources file/.test(x)),
    gridCitations(bare).some((x) => /neither cited nor Sample/.test(x)), gridCitations(lang).some((x) => /lowest score/.test(x)), gateCitations(gate).some((x) => /2 is not in its quote/.test(x)),
    gridCitations(cert).some((x) => /condition's 6 is not in its quote/.test(x)), gridCitations(age).some((x) => /condition's 38 is not in its quote/.test(x)), gridCitations(top).some((x) => /maximum 1200/.test(x))];
  ok("C1+C2 fail: one point more on a band, a changed word, another page, a row with no source, a language row's score, a gate's number, a condition's threshold moved (CLB 5 to 6), a band moved to another row (age 37 to 38) and a maximum not stated are each caught", caught.every(Boolean), caught);
}

// ---------------------------------------------------------------- C3, C4: worked profiles through the eligibility door
// The release as the configurator snapshots it: the combination, its gates as assessment only, the two grids.
const asSnap = (g: GridShape) => ({ ...GridFile.parse(g), sha256: gridSha(GridFile.parse(g)) });
const eeSnap = { combination: { key: EE.combination_key, label: EE.label }, eligibility: { gates: EE.gates, judgement: [], assessment_only: true, disclaimer: "Indicative only (Sample disclaimer for this check)." }, score_grids: [asSnap(CRSF), asSnap(FSWF)] } as unknown as Snapshot;
const EE_ROW: ReleaseRow = { id: "00000000-0000-4000-8000-0000000a51c0", combinationId: "ee", version: 1, status: "RELEASED", sha256: "as1c-release", snapshot: eeSnap };
const door = new ConfiguratorEligibility({ released: async () => [EE_ROW], byId: async (id) => (id === EE_ROW.id ? EE_ROW : null) });
type Facts = Record<string, unknown>;
const four = (prefix: string, clb: number) => Object.fromEntries(["reading", "writing", "listening", "speaking"].map((k) => [`${prefix}.${k}`, clb]));
const GATES_MET = { "person.fsw_minimum_work_met": true, "person.skilled_work_teer_0_to_3": true, "person.education_assessed": true, "person.settlement_funds_met": true, "person.admissible_to_canada": true };
const NONE = { "person.arranged_employment": false, "person.studied_in_canada_2_years": false, "person.worked_in_canada_1_year": false, "person.relative_in_canada": false, "person.high_wage_experience_tier": "none",
  "person.certificate_of_qualification": false, "person.sibling_in_canada": false, "person.french_nclc_7_all_four": false, "person.canadian_study_years": 0, "person.provincial_nomination": false };
const run1 = (p: Facts, sp?: Facts) => door.assess({ release_id: EE_ROW.id, persons: [{ role: "principal", known: p }, ...(sp ? [{ role: "spouse" as const, known: sp }] : [])] });
const total = (r: Awaited<ReturnType<typeof run1>>, grid: string) => r.scores.find((g) => g.grid === grid)?.total;
// Profile PA: single, 29, a master's degree, CLB 9 on all four (first language), CLB 4 (second), 3 years' skilled work abroad.
//  FSW (federal-skilled-workers.html, Selection factors): language "CLB level 9 or higher | 6" ×4 = 24; second "CLB 4 or less
//   in any of the 4 abilities | 0"; education (education-assessed.html) "University degree at the Master's level | 23";
//   experience "2-3 years | 11"; age "18-35 | 12"; arranged employment and adaptability 0 → 24+0+23+11+12 = 70 (≥ 67).
//  CRS (crs-criteria.html, without a spouse): age "20 to 29 years of age | 100 | 110" → 110; education "Master's degree, OR
//   professional degree … | 126 | 135" → 135; first language "CLB 9 | 29 | 31" ×4 = 124; second "CLB 4 or less | 0 | 0";
//   Canadian work "None or less than a year | 0 | 0"; skill transferability: education "A university-level credential at
//   the master's level … | 25 | 50" with CLB 9+ → 50, foreign work "3 years or more of foreign work experience | 25 | 50"
//   with CLB 9+ → 50 (100 of "Maximum of 100 points"); additional 0 → 110+135+124+0+0+100 = 469.
const PA: Facts = { "person.marital_status": "single", "person.age_years": 29, "person.education_level": "masters", ...four("person.first_language", 9), ...four("person.second_language", 4),
  "person.skilled_work_years": 3, "person.canadian_work_years": 0, "person.foreign_work_years": 3, "person.english_lowest_clb": 9, ...NONE, ...GATES_MET };
// Profile PB: married, the spouse accompanying and not a citizen or permanent resident; 33, a bachelor's degree, CLB 8 on all
// four, CLB 5 (second), 2 years' skilled work (1 in Canada, 1 abroad), a year's work in Canada; the spouse: a two-year
// program, CLB 7 on all four, no Canadian work or study.
//  FSW: language "CLB level 8 | 5" ×4 = 20; second "At least CLB 5 in all of the 4 abilities | 4"; education "Bachelor's
//   degree or other programs (three or more years) … | 21"; experience "2-3 years | 11"; age "18-35 | 12"; adaptability:
//   "Your past work in Canada | 10" and the spouse's "Your spouse or partner's language level | 5", together at most 10
//   ("Adaptability | Maximum 10 points") → 10 → 20+4+21+11+12+10 = 78.
//  CRS (with a spouse): age "33 years of age | 80 | 88" → 80; education "Bachelor's degree OR  a three or more year program …
//   | 112 | 120" → 112; first language "CLB 8 | 22 | 23" ×4 = 88; second "CLB 5 or 6 | 1 | 1" ×4 = 4 (of 22); Canadian work
//   "1 year | 35 | 40" → 35; spouse: education "Two-year program at a university, college, trade or technical in school, or
//   other institute | 7", language "CLB 7 or 8 | 3" ×4 = 12, Canadian work 0; skill transferability: education
//   "Post-secondary program credential of one year or longer | 13 | 25" with CLB 7-8 → 13 and with 1 year in Canada → 13
//   (26), foreign work "1 or 2 years of foreign work experience | 13 | 25" twice → 26 → 80+112+88+4+35+7+12+0+26+26 = 390.
const PB: Facts = { ...PA, "person.marital_status": "married", "person.age_years": 33, "person.education_level": "bachelors", ...four("person.first_language", 8), ...four("person.second_language", 5),
  "person.skilled_work_years": 2, "person.canadian_work_years": 1, "person.foreign_work_years": 1, "person.worked_in_canada_1_year": true, "person.english_lowest_clb": 8 };
const PB_SPOUSE: Facts = { "person.accompanying": true, "person.canadian_status": "foreign_national", "person.education_level": "two_year", ...four("person.first_language", 7), "person.canadian_work_years": 0,
  "person.studied_in_canada_2_years": false, "person.worked_in_canada_1_year": false };
// Profile PC: single, 45, secondary school, CLB 7 on all four, CLB 4 (second), a year's skilled work abroad, a sibling in
// Canada and a provincial nomination.
//  FSW: language "CLB level 7 | 4" ×4 = 16; second 0; education "Secondary school (high school diploma) | 5"; experience
//   "1 year | 9"; age "45 | 2" → 16+0+5+9+2 = 32: 35 below the 67 pass mark → Not eligible (Lead 17's rule).
//  CRS (without a spouse): age "45 years of age or more | 0 | 0"; education "Secondary diploma (high school graduation) | 28 |
//   30" → 30; first language "CLB 7 | 16 | 17" ×4 = 68; skill transferability: foreign work "1 or 2 years of foreign work
//   experience | 13 | 25" with CLB 7-8 → 13; additional: "Brother or sister living in Canada who is a citizen or permanent
//   resident of Canada | 15" and "Provincial or territorial nomination | 600", together at most 600 ("Additional points |
//   Maximum 600 points") → 600 → 0+30+68+0+0+13+600 = 711.
const PC: Facts = { ...PA, "person.age_years": 45, "person.education_level": "secondary", ...four("person.first_language", 7), "person.skilled_work_years": 1, "person.foreign_work_years": 1,
  "person.english_lowest_clb": 7, "person.sibling_in_canada": true, "person.provincial_nomination": true };
{
  const [a, b, c] = [await run1(PA), await run1(PB, PB_SPOUSE), await run1(PC)];
  const got = { PA: [total(a, "express_entry.fsw"), total(a, "express_entry.crs"), a.outcome], PB: [total(b, "express_entry.fsw"), total(b, "express_entry.crs"), b.outcome], PC: [total(c, "express_entry.fsw"), total(c, "express_entry.crs"), c.outcome] };
  ok("C3 pass: the three worked profiles give the hand-computed totals (FSW 70, 78, 32; CRS 469, 390, 711), PA and PB Likely eligible, PC Not eligible 35 below the pass mark",
    JSON.stringify(got) === JSON.stringify({ PA: [70, 469, "LIKELY_ELIGIBLE"], PB: [78, 390, "LIKELY_ELIGIBLE"], PC: [32, 711, "NOT_ELIGIBLE"] }) && c.reasons.some((r) => r.kind === "GATE_NOT_MET" && /35 below the pass mark/.test(r.words)), got);
  const lines = b.scores.find((g) => g.grid === "express_entry.fsw")!.lines;
  const older = await run1({ ...PA, "person.age_years": 36 });
  ok("C3 fail: one answer changed changes the totals (PA at 36: \"36 | 11\" gives FSW 69, still at or above 67; \"36 years of age | 65 | 72\" gives CRS 431), and PB's spouse's adaptability line is cut to 0 by the shared 10",
    total(older, "express_entry.fsw") === 69 && older.outcome === "LIKELY_ELIGIBLE" && total(older, "express_entry.crs") === 431 && lines.find((l) => l.factor === "spouse.fsw.adaptability")?.points === 0,
    { fsw: total(older, "express_entry.fsw"), crs: total(older, "express_entry.crs"), lines: lines.filter((l) => /adaptability/.test(l.factor)) });
  const { ["person.education_level"]: _e, ...noEdu } = PA;
  const gap = await run1(noEdu);
  const eduLines = gap.scores.flatMap((g) => g.lines).filter((l) => /education/.test(l.factor));
  ok("C4 pass: education left out → Possibly eligible, education named as missing, its lines missing (points null)",
    gap.outcome === "POSSIBLY_ELIGIBLE" && gap.missing_facts.some((m) => m.key === "person.education_level") && eduLines.length > 0 && eduLines.every((l) => l.points === null), { outcome: gap.outcome, missing: gap.missing_facts, eduLines });
  ok("C4 fail: with education answered the same profile is Likely eligible and nothing is missing", a.outcome === "LIKELY_ELIGIBLE" && a.missing_facts.length === 0, a.missing_facts);
}

// ---------------------------------------------------------------- C5: the files and their hash
{
  const gen = (() => { try { execFileSync("python3", ["-I", join(STUDIO, "tools", "express-entry-grids.py"), "--check"], { stdio: "pipe" }); return "same"; } catch (e) { return String((e as { stdout?: Buffer }).stdout ?? e); } })();
  ok("C5 pass: the three files are what tools/express-entry-grids.py writes from the read rows", gen === "same", gen);
  const reversed = (x: unknown): unknown => (Array.isArray(x) ? x.map(reversed) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, reversed(v)])) : x);
  const one = gridSha(GridFile.parse(CRSF)), two = gridSha(GridFile.parse(reversed(CRSF)));
  ok("C5 fail: the hash does not depend on key order (two imports of one file, written in two orders, give one hash), and one point changes it",
    one === two && gridSha(GridFile.parse({ ...CRSF, maximum: CRSF.maximum + 1 })) !== one && CRSF.maximum === 570 + 100 + 600, { one, two, maximum: CRSF.maximum });
}

// ---------------------------------------------------------------- C6: on an isolated copy, through the routes
const PORT = Number(process.argv[2] ?? 0), DB = process.argv[3] ?? "";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
if (PORT && DB) {
  const { call, sql } = client(PORT, DB);
  await call("POST", "/demo/reset-to-six", { confirm: "RESET" });
  const first = await loadExpressEntry(call, sql), releases = sql(`select count(*) from config_release where status='RELEASED'`);
  const second = await loadExpressEntry(call, sql);
  const { PrismaPg } = await import("@prisma/adapter-pg"), { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
  try {
    const ws = sql(`select workspace_id from combination limit 1`), live = new ConfiguratorEligibility(prismaReleases(db, ws));
    const listed = (await live.listAssessable()).find((r) => r.combination_id === first.combination);
    ok("C6 pass: loaded and released through the routes; listAssessable() returns the Federal Skilled Worker combination, assessment only",
      !first.problems.length && !!listed && listed.assessment_only === true, { problems: first.problems, listed });
    const stored = sql(`select string_agg(key || '=' || import_sha256, ',' order by key) from score_ruleset where key like 'express_entry.%'`);
    const snapped = sql(`select string_agg(g->>'key' || '=' || (g->>'sha256'), ',' order by g->>'key') from config_release r, jsonb_array_elements(r.snapshot->'score_grids') g where r.combination_id='${first.combination}' and r.status='RELEASED'`);
    const want = [CRSF, FSWF].map((g) => `${g.key}=${gridSha(GridFile.parse(g))}`).join(",");
    ok("C6 fail: a second load imports and releases nothing new; the stored grids' and the release's hashes are the files'",
      !second.problems.length && second.combination === first.combination && sql(`select count(*) from config_release where status='RELEASED'`) === releases && stored === want && snapped === want, { stored, snapped, want });
    const r = await live.assess({ release_id: listed!.release_id, persons: [{ role: "principal", known: PA }] });
    ok("C6 pass: the released combination gives profile PA's hand-computed totals (FSW 70, CRS 469) through the database door", total(r, "express_entry.fsw") === 70 && total(r, "express_entry.crs") === 469, r.scores.map((g) => [g.grid, g.total]));
    // Copilot on #5296 (stale grid): a stored grid that is not the file is never skipped. Here an older FSW grid is approved
    // and waits for the next release; loading the file again stops with the door's refusal instead of releasing the old one.
    const stale = { ...FSWF, label: `${FSWF.label} (an older import)` }, staleSha = gridSha(GridFile.parse(stale));
    const put = await importGrids(call, sql, [stale]), storedNow = sql(`select import_sha256 from score_ruleset where key='express_entry.fsw'`);
    const again = await importGrids(call, sql, [FSWF]);
    ok("C6 fail: with an older grid stored, loading the file is refused in words (Waits for a release), never skipped as loaded before",
      put === null && storedNow === staleSha && typeof again === "string" && /importing express_entry\.fsw: 409 .*Release/.test(again), { put, storedNow, staleSha, again });
  } finally { await db.$disconnect(); }
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
