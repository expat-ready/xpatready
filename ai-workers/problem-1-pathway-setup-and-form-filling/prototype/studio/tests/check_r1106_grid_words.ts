// R1.106 screens fix (QA-899, QA-901, QA-902; qa capability R1.106 on #5479, Lead 43's ruling there: Sample wording,
// labelled "(Sample wording)"): a score grid gives its factors and the facts it reads in words, the port carries them,
// and a total over missing points never reads as an earned total. Each rule a pass and a fail, on Sample fixture grids
// (test words, never IRCC's) plus AS-1c's two Express Entry grid files as committed:
//   W1 the import: a factor's label and fact_words are read; fact_words naming a fact no factor reads is refused; a grid
//      without them keeps its hash (the new keys are never written when absent);
//   W2 AS-1c's files: every factor has a label and every fact a grid reads has words, each ending "(Sample wording)";
//   W3 the door: a score line and its grid carry `words`, a line its `source` whole (page, section, quote, date; QA-900); a missing fact the release's library has no meaning for is
//      named by the grid's fact_words (FACT_MISSING and requiredFacts); `complete` false while a line waits;
//   W4 the panel's total: "—" when every line waits, "N so far" when some do, the total once complete (a run stored
//      before `complete` read from its lines).
// Pure: no port, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_r1106_grid_words.ts
import "reflect-metadata";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SnapGrid } from "../engine/score-grids.ts";
import { GridFile, gridProblems, gridSha } from "../api/src/library-score-grids.ts";
import { ConfiguratorEligibility, type ReleaseRow } from "../api/src/configurator/eligibility.door.ts";
import { totalWords } from "../web/src/modules/front-office/assessment/contract.ts";

let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  R1.106 words: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); };

// ---------------------------------------------------------------- Sample fixture (test values, not IRCC's)
const COMBO = "r1106.sample_combo", EDU = "person.sample_education", AGE = "person.sample_age";
const b = (field: string, value: unknown, points: number) => ({ when: { op: "eq", field, value }, points, source_ref: "Sample" as const });
const CITED = { url: "https://example.org/sample-page", section: "Sample section", quote: "Sample quoted words", date: "2026-12-01" };   // test words, not an official page
const file = (over: Record<string, unknown> = {}) => ({
  key: "r1106.grid", label: "R1.106 grid (Sample)", selection_model: "DRAW_RANKING", pass_mark: null, maximum: 100, combinations: [COMBO], source_ref: "Sample",
  factors: [
    { key: "r1106.education", role: "PRINCIPAL", label: "Education (Sample wording)", facts: [EDU], maximum: 50, source_ref: "Sample", bands: [b(EDU, "degree", 50), b(EDU, "none", 0)] },
    { key: "r1106.age", role: "PRINCIPAL", facts: [AGE], maximum: 50, source_ref: CITED, bands: [{ ...b(AGE, "young", 50), source_ref: { ...CITED, quote: "Sample band words" } }, b(AGE, "older", 10)] },
  ],
  language_conversion: [],
  fact_words: { [EDU]: "The person's highest education (Sample wording)" },
  ...over,
});

// ---------------------------------------------------------------- W1. the import
{
  const g = GridFile.parse(file());
  ok("W1 pass: a factor's label and fact_words are read from the file", g.factors[0].label === "Education (Sample wording)" && g.fact_words?.[EDU] === "The person's highest education (Sample wording)", g);
  ok("W1 pass: the fixture has no problem", gridProblems(g).length === 0, gridProblems(g));
  const stray = GridFile.parse(file({ fact_words: { "person.not_read": "Not read (Sample wording)" } }));
  ok("W1 fail: fact_words naming a fact no factor reads is refused", gridProblems(stray).some((x) => /person\.not_read.*no factor of the grid reads/.test(x)), gridProblems(stray));
  ok("W1 fail: an empty label is refused", !GridFile.safeParse(file({ factors: [{ ...file().factors[0], label: "  " }, file().factors[1]] })).success);
  const bare = file(); delete (bare as Record<string, unknown>).fact_words;
  const bareFactors = { ...bare, factors: bare.factors.map((f: Record<string, unknown>) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== "label"))) };
  ok("W1 pass: a grid without labels or fact_words parses without the keys (its hash unchanged by this change)", !("fact_words" in GridFile.parse(bareFactors)) && !("label" in GridFile.parse(bareFactors).factors[0]));
  ok("W1 fail: a label is part of the hash (one word changes the grid)", gridSha(GridFile.parse(file())) !== gridSha(GridFile.parse({ ...file(), factors: [{ ...file().factors[0], label: "Other (Sample wording)" }, file().factors[1]] })));
}

// ---------------------------------------------------------------- W2. AS-1c's two Express Entry files
for (const name of ["express-entry-fsw.json", "express-entry-crs.json"]) {
  const g = GridFile.parse(JSON.parse(readFileSync(join(import.meta.dirname, "..", "samples", "score-grids", name), "utf8")));
  ok(`W2 ${name}: no import problem`, gridProblems(g).length === 0, gridProblems(g));
  const unlabelled = g.factors.filter((f) => !f.label || !/\(Sample wording\)$/.test(f.label)).map((f) => f.key);
  ok(`W2 ${name}: every factor has a label ending "(Sample wording)"`, unlabelled.length === 0, unlabelled);
  const read = new Set(g.factors.flatMap((f) => f.facts.flatMap((x) => x === "grid.with_spouse" ? [] : x.startsWith("grid.lowest_clb.") ? ["reading", "writing", "listening", "speaking"].map((k) => `${x.slice(16)}.${k}`) : [x])));
  const noWords = [...read].filter((k) => !/\(Sample wording\)$/.test(g.fact_words?.[k] ?? ""));
  ok(`W2 ${name}: every fact the grid reads has words ending "(Sample wording)"`, noWords.length === 0, noWords);
}

// ---------------------------------------------------------------- W3. the door
{
  const g = { ...GridFile.parse(file()), sha256: "r1106" } as unknown as SnapGrid;
  const snapshot = { combination: { key: COMBO, label: "R1.106 sample combination" }, eligibility: { gates: [{ key: "r1106.gate", label: "A gate (Sample)", condition: { op: "eq", field: EDU, value: "degree" }, source: { sample: true } }], judgement: [], disclaimer: "Indicative only (Sample disclaimer for this check)." }, score_grids: [g], canonical_fields: [] };
  const row: ReleaseRow = { id: "00000000-0000-4000-8000-000000001106", combinationId: "c1", version: 1, status: "RELEASED", sha256: "r1106-release", snapshot };
  const door = new ConfiguratorEligibility({ released: async () => [row], byId: async (id) => (id === row.id ? row : null) });
  const none = await door.assess({ release_id: row.id, persons: [{ role: "principal", known: {} }] });
  const grid = none.scores[0];
  ok("W3 pass: the grid carries its words (the grid's label)", grid?.words === "R1.106 grid (Sample)", grid);
  ok("W3 pass: a labelled factor's line carries its words", grid?.lines.find((l) => l.factor === "r1106.education")?.words === "Education (Sample wording)", grid?.lines);
  ok("W3 fail: an unlabelled factor's line has no words (the screens show its key)", grid?.lines.find((l) => l.factor === "r1106.age")?.words === undefined, grid?.lines);
  ok("W3 pass: nothing answered, complete is false and the total is points so far (0)", grid?.complete === false && grid.total === 0, grid);
  const miss = (k: string) => none.reasons.find((r) => r.kind === "FACT_MISSING" && r.ref === k)?.words;
  ok("W3 pass: a missing fact with no library meaning is named by the grid's fact_words", miss(EDU) === "The person's highest education (Sample wording)", none.reasons);
  ok("W3 fail: a missing fact with neither is named by its key", miss(AGE) === AGE, none.reasons);
  const req = (await door.requiredFacts(row.id)).facts.find((f) => f.key === EDU);
  ok("W3 pass: requiredFacts words the fact the same way", req?.wording === "The person's highest education (Sample wording)", req);
  const ageLine = grid?.lines.find((l) => l.factor === "r1106.age");
  ok("W3 pass (QA-900): a waiting line carries its factor's source whole: page, section, quote and date", JSON.stringify(ageLine?.source) === JSON.stringify(CITED), ageLine);
  ok("W3 pass (QA-900): a Sample factor's line says Sample", JSON.stringify(grid?.lines.find((l) => l.factor === "r1106.education")?.source) === JSON.stringify({ sample: true }), grid?.lines);
  // Review r2 #6: an address the grid import allows but the port's URL check refuses never stops an assessment.
  const odd = { ...g, factors: g.factors.map((f) => (f.key === "r1106.age" ? { ...f, source_ref: { ...CITED, url: "https://x.y:99999/" }, bands: f.bands.map((x) => ({ ...x, source_ref: "Sample" as const })) } : f)) } as SnapGrid;
  const oddRow = { ...row, snapshot: { ...snapshot, score_grids: [odd] } };
  const oddRun = await new ConfiguratorEligibility({ released: async () => [oddRow], byId: async () => oddRow }).assess({ release_id: row.id, persons: [{ role: "principal", known: {} }] }).catch((e: unknown) => String(e));
  ok("W3 fail (review r2 #6): a citation the port refuses is left off the line, the assessment still runs", typeof oddRun !== "string" && oddRun.scores[0]?.lines.find((l) => l.factor === "r1106.age")?.source === undefined && !!oddRun.scores[0]?.lines.find((l) => l.factor === "r1106.age")?.source_ref, oddRun);
  const all = await door.assess({ release_id: row.id, persons: [{ role: "principal", known: { [EDU]: "degree", [AGE]: "young" } }] });
  ok("W3 pass: every fact answered, complete is true and the total earned", all.scores[0]?.complete === true && all.scores[0].total === 100, all.scores[0]);
  const earned = all.scores[0]?.lines.find((l) => l.factor === "r1106.age")?.source;
  ok("W3 pass (QA-900): an earned line carries the band's own source, its quote included", !!earned && "quote" in earned && earned.quote === "Sample band words", earned);
  ok("W3 fail (QA-900): never the factor's quote in place of the band's", !!earned && "quote" in earned && earned.quote !== CITED.quote, earned);
}

// ---------------------------------------------------------------- W4. the panel's total
{
  const line = (points: number | null) => ({ factor: "f", points, max: 10, source_ref: null });
  ok("W4 pass: every line waiting reads \"—\", never 0", totalWords({ grid: "g", total: 0, complete: false, lines: [line(null), line(null)] }) === "—");
  ok("W4 pass: some lines waiting reads \"N so far\"", totalWords({ grid: "g", total: 5, complete: false, lines: [line(5), line(null)] }) === "5 so far");
  ok("W4 pass: complete reads the total, 0 included", totalWords({ grid: "g", total: 0, complete: true, lines: [line(0), line(0)] }) === "0");
  ok("W4 fail: a run stored before `complete` with every point missing still reads \"—\"", totalWords({ grid: "g", total: 0, lines: [line(null)] }) === "—");
  ok("W4 pass: a run stored before `complete` with every point read reads the total", totalWords({ grid: "g", total: 7, lines: [line(7)] }) === "7");
  ok("W4 pass (breaker minor 3): a run stored before `complete` with a spouse line not counted reads its total, not \"so far\"", totalWords({ grid: "g", total: 7, lines: [line(7), line(null)] }) === "7");
}

console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
