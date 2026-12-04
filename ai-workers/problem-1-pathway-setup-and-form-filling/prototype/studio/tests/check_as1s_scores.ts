// AS-1s checks (R1.106; AG-3-4, AG-3-11, AG-3-12, AG-3-14, AG-3-15, AG-3-17, AG-3-20, AG-3-21, AG-3-39; BR-6 to BR-8;
// P-236, P-577): the scoring rules of engine/eligibility/scores.ts and their one call in assess(), each line of the row's
// test list with a pass and a fail, on Sample fixture grids with hand-computed totals (test words, never IRCC values: the
// cited Express Entry grids are AS-1c's). Pure: no server, no database, no model call (US$0).
//   tsx studio/tests/check_as1s_scores.ts
import { assess } from "../engine/eligibility/assess.ts";
import { clbOf, gridScore, scoresOf, withSpouse, WITH_SPOUSE } from "../engine/eligibility/scores.ts";
import type { SnapGrid } from "../engine/score-grids.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { kkey, type Known } from "../engine/resolver.ts";

let pass = 0, fail = 0;
const ok = (n: string, c: unknown, d?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  AS-1s: ${n}${!c && d !== undefined ? ` — ${JSON.stringify(d).slice(0, 500)}` : ""}`); };

// ---------------------------------------------------------------- Sample fixtures (test values, not IRCC's)
const P = "P1", S = "S1", CASE = "case";
const COMBO = "as1s.sample_combo";
const band = (field: string, when: Record<string, unknown>, points: number) => ({ when: { field, ...when }, points, source_ref: "Sample" as const });
const range = (field: string, lo: number, hi: number, points: number) => ({ when: { op: "and", args: [{ op: "gte", field, value: lo }, { op: "lt", field, value: hi }] }, points, source_ref: "Sample" as const });
const AGE = "person.sample_age_years", DOB = "person.date_of_birth", ON = "case.sample_assessment_date";
const READ = "person.sample_reading", EDU = "person.sample_education", FUNDS = "person.sample_funds";
const conversion: SnapGrid["language_conversion"] = [
  { test: "SAMPLE_TEST", skill: "READING", score_min: 0, score_max: 4.5, clb: 4, source_ref: "Sample" },
  { test: "SAMPLE_TEST", skill: "READING", score_min: 5, score_max: 7, clb: 7, source_ref: "Sample" },
  { test: "SAMPLE_TEST", skill: "READING", score_min: 7.5, score_max: 9, clb: 9, source_ref: "Sample" },
];
const CITED = { url: "https://example.org/test-page", section: "Test section 1", quote: "Test words (fixture).", date: "2026-11-24" };
const fixed = (eduBachelor = 21): SnapGrid => ({
  key: "as1s.fixed", label: "AS-1s fixed grid (Sample)", selection_model: "FIXED_PASS_MARK", pass_mark: 60, maximum: 100, combinations: [COMBO], source_ref: "Sample", sha256: `fixed-${eduBachelor}`,
  factors: [
    { key: "age", role: "PRINCIPAL", facts: [AGE], maximum: 12, source_ref: "Sample", bands: [range(AGE, 18, 36, 12), range(AGE, 36, 47, 6)] },
    { key: "language", role: "PRINCIPAL", facts: [READ], maximum: 24, source_ref: CITED, bands: [band(READ, { op: "in", value: [7, 8] }, 16), band(READ, { op: "gte", value: 9 }, 24)] },
    { key: "education", role: "PRINCIPAL", facts: [EDU], maximum: 25, source_ref: "Sample", bands: [band(EDU, { op: "eq", value: "phd" }, 25), band(EDU, { op: "eq", value: "bachelor" }, eduBachelor)] },
    { key: "spouse_language", role: "SPOUSE", facts: [READ], maximum: 5, source_ref: "Sample", bands: [band(READ, { op: "gte", value: 4 }, 5)] },
  ],
  language_conversion: conversion,
});
const ranking: SnapGrid = {
  key: "as1s.ranking", label: "AS-1s ranking grid (Sample)", selection_model: "DRAW_RANKING", pass_mark: null, maximum: 600, combinations: [COMBO], source_ref: "Sample", sha256: "ranking",
  factors: [{ key: "age", role: "PRINCIPAL", facts: [AGE], maximum: 110, source_ref: "Sample", bands: [range(AGE, 18, 36, 110), range(AGE, 36, 47, 50)] }],
  language_conversion: [],
};
const GATE = { key: "as1s.funds", label: "Has the settlement funds (Sample)", condition: { op: "eq", field: FUNDS, value: true }, source: { sample: true } };
const snap = (grids: SnapGrid[] = [fixed(), ranking]) => ({
  combination: { key: COMBO, label: "AS-1s sample combination" },
  derived_fields: [{ id: AGE, calculation: "age_in_years", inputs: [DOB], reference: ON, plain: "Age (Sample)", executable: true }],
  eligibility: { gates: [GATE], judgement: [], disclaimer: "Indicative only (Sample disclaimer for this check)." },
  ...(grids.length ? { score_grids: grids } : {}),
}) as unknown as Snapshot;
type Facts = Record<string, unknown>;
const FULL_P: Facts = { [DOB]: "1995-06-01", [READ]: { test: "SAMPLE_TEST", skill: "READING", score: 8 }, [EDU]: "bachelor", [FUNDS]: true, [WITH_SPOUSE.maritalStatus]: "married" };
const FULL_S: Facts = { [READ]: { test: "SAMPLE_TEST", skill: "READING", score: 6 }, [WITH_SPOUSE.accompanying]: true, [WITH_SPOUSE.spouseStatus]: "foreign_national" };
const knownOf = (p: Facts, s: Facts | null = FULL_S, c: Facts = { [ON]: "2026-12-01" }): Known => {
  const k: Known = new Map();
  for (const [about, f] of [[CASE, c], [P, p], ...(s ? [[S, s]] : [])] as [string, Facts][]) for (const [fact, value] of Object.entries(f)) k.set(kkey(about, fact), { value, status: "answered", source: "as1s-check" });
  return k;
};
const run = (p: Facts = FULL_P, s: Facts | null = FULL_S, sn = snap()) => assess(sn, knownOf(p, s), P, undefined, s ? S : null)!;
const without = (f: Facts, key: string) => Object.fromEntries(Object.entries(f).filter(([k]) => k !== key));
const lineOf = (r: ReturnType<typeof run>, grid: string, factor: string) => r.scores!.find((g) => g.grid === grid)!.lines.find((l) => l.factor === factor)!;

// ---------------------------------------------------------------- 1. a full profile: the exact total and lines
// Hand count: age 31 on 2026-12-01 (born 1995-06-01) → 12; reading 8 → CLB 9 → 24; bachelor → 21; with spouse (married,
// accompanying, not a citizen or PR), spouse reading 6 → CLB 7 ≥ 4 → 5. Total 62; pass mark 60 → gap 0. Ranking: 110.
{
  const r = run(), g = r.scores!.find((x) => x.grid === "as1s.fixed")!;
  const lines = g.lines.map((l) => [l.factor, l.points, l.max, l.state, l.source_ref]);
  ok("full profile pass: the fixed grid's total is 62 of 100, its lines 12 + 24 + 21 + 5, the outcome Likely eligible",
    g.total === 62 && g.complete && r.outcome === "LIKELY_ELIGIBLE" && JSON.stringify(lines) === JSON.stringify([
      ["age", 12, 12, "earned", "Sample"], ["language", 24, 24, "earned", "Sample"], ["education", 21, 25, "earned", "Sample"], ["spouse_language", 5, 5, "earned", "Sample"]]), { lines, total: g.total, outcome: r.outcome });
  ok("full profile pass: a line takes its band's source (Sample here); the factor's citation shows where the band gives none",
    gridScore(snap(), knownOf(FULL_P), { ...fixed(), factors: [{ ...fixed().factors[1], bands: fixed().factors[1].bands.map((b) => ({ when: b.when, points: b.points })) }] }, P, S).lines[0].source_ref === `${CITED.url} §${CITED.section}, ${CITED.date}`);
  const lower = run({ ...FULL_P, [EDU]: "none" });
  const lg = lower.scores!.find((x) => x.grid === "as1s.fixed")!;
  ok("full profile fail: an answered education no band matches earns 0 (state earned, not missing): total 41, gap 19, words name it",
    lg.total === 41 && lineOf(lower, "as1s.fixed", "education").points === 0 && lineOf(lower, "as1s.fixed", "education").state === "earned" && lg.gapToPass === 19 && lg.words.includes("19 below the pass mark"), lg);
  ok("age derived pass (AG-3-4): age comes from the date of birth and the assessment date (31 → 12; born 1985-01-01 → 41 → 6)",
    lineOf(run({ ...FULL_P, [DOB]: "1985-01-01" }), "as1s.fixed", "age").points === 6 && lineOf(r, "as1s.fixed", "age").points === 12);
  const noDob = run(without(FULL_P, DOB));
  ok("age derived fail: no date of birth → the age line is missing (points null) and names person.date_of_birth, never the derived key alone",
    lineOf(noDob, "as1s.fixed", "age").points === null && lineOf(noDob, "as1s.fixed", "age").missing.includes(DOB), lineOf(noDob, "as1s.fixed", "age"));
  ok("CLB pass (AG-3-18): raw scores convert through the grid's rows (8 → 9, 6 → 7, 4.5 → 4); a CLB answered directly is read as it is",
    clbOf(fixed(), { test: "SAMPLE_TEST", skill: "READING", score: 8 }) === 9 && clbOf(fixed(), { test: "SAMPLE_TEST", skill: "READING", score: 4.5 }) === 4 && lineOf(run({ ...FULL_P, [READ]: 7 }), "as1s.fixed", "language").points === 16);
  const gapScore = run({ ...FULL_P, [READ]: { test: "SAMPLE_TEST", skill: "READING", score: 4.7 } });
  ok("CLB fail: a raw score with no conversion row (4.7, between rows) or another test is missing, named, never 0 earned",
    lineOf(gapScore, "as1s.fixed", "language").state === "missing" && lineOf(gapScore, "as1s.fixed", "language").missing.includes(READ) && clbOf(fixed(), { test: "OTHER", skill: "READING", score: 8 }) === undefined, lineOf(gapScore, "as1s.fixed", "language"));
}

// ---------------------------------------------------------------- 2. one missing language score → missing, POSSIBLY, named
{
  const r = run(without(FULL_P, READ)), l = lineOf(r, "as1s.fixed", "language"), g = r.scores!.find((x) => x.grid === "as1s.fixed")!;
  ok("missing language pass: the line is missing (points null, shown as —), the outcome Possibly eligible, the fact named in missingInputs and in words",
    l.state === "missing" && l.points === null && r.outcome === "POSSIBLY_ELIGIBLE" && r.missingInputs.includes(READ) && g.words.includes(READ) && !g.complete && g.gapToPass === null, { l, outcome: r.outcome, missing: r.missingInputs });
  ok("missing language fail: never Not eligible and never an earned 0 (the total 38 is 'so far', with no gap)",
    r.outcome !== "NOT_ELIGIBLE" && l.points !== 0 && g.total === 38 && g.words.includes("so far"), g);
  ok("missing language fail: with the score given the same profile is Likely eligible and names nothing", run().outcome === "LIKELY_ELIGIBLE" && run().missingInputs.length === 0);
}

// ---------------------------------------------------------------- 3. a failed gate with a high score → NOT
{
  const top = { ...FULL_P, [EDU]: "phd" }, r = run({ ...top, [FUNDS]: false });
  ok("failed gate pass: the gate not met gives Not eligible with the gate named, though the score (66) is above the pass mark (BR-6, AG-3-11)",
    r.outcome === "NOT_ELIGIBLE" && r.failedGates.includes("as1s.funds") && r.scores![0].total === 66 && r.scores![0].gapToPass === 0, { outcome: r.outcome, failed: r.failedGates, total: r.scores![0].total });
  ok("failed gate fail: a failed gate with a missing score line still gives Not eligible (missing never undoes a failed gate)",
    run({ ...without(top, READ), [FUNDS]: false }).outcome === "NOT_ELIGIBLE");
  ok("failed gate fail: the same high score with the gate met is Likely eligible (the score never blocks a pass)", run(top).outcome === "LIKELY_ELIGIBLE" && run(top).failedGates.length === 0);
}

// ---------------------------------------------------------------- 4. the spouse's language counts only with spouse
{
  const single = run({ ...FULL_P, [WITH_SPOUSE.maritalStatus]: "single" });
  ok("with spouse pass: married, accompanying, not a citizen or PR → derived true, the spouse's 5 points count (total 62)",
    run().scores![0].withSpouse === true && lineOf(run(), "as1s.fixed", "spouse_language").points === 5);
  // AS-1c (Lead 17, 4 Dec): below the pass mark is Not eligible, so 57 of a 60 pass mark is Not eligible (was Likely).
  ok("with spouse fail: not partnered → false, the spouse's line is not counted (points null) and the total is 57, gap 3 (Not eligible, AS-1c)",
    single.scores![0].withSpouse === false && lineOf(single, "as1s.fixed", "spouse_language").state === "not_counted" && single.scores![0].total === 57 && single.scores![0].gapToPass === 3 && single.outcome === "NOT_ELIGIBLE", single.scores![0]);
  ok("with spouse fail: a spouse already a citizen, a spouse not accompanying, or no spouse given → not counted",
    [run(FULL_P, { ...FULL_S, [WITH_SPOUSE.spouseStatus]: "citizen" }), run(FULL_P, { ...FULL_S, [WITH_SPOUSE.accompanying]: false }), run({ ...FULL_P, [WITH_SPOUSE.maritalStatus]: "single" }, null)].every((x) => lineOf(x, "as1s.fixed", "spouse_language").state === "not_counted" && x.scores![0].total === 57));
  // Review round 1, Important 1 on 4a341e457: a partnered principal with no spouse given is "cannot tell", never "no spouse".
  const noSpouse = run(FULL_P, null), noMarital = run(without(FULL_P, WITH_SPOUSE.maritalStatus), null);
  ok("with spouse fail: married with no spouse given → cannot tell, the spouse's line missing and the spouse named, Possibly eligible (never a silent 57)",
    noSpouse.scores![0].withSpouse === "cannot_tell" && lineOf(noSpouse, "as1s.fixed", "spouse_language").state === "missing" && noSpouse.missingInputs.includes("spouse") && noSpouse.outcome === "POSSIBLY_ELIGIBLE" && noSpouse.scores![0].gapToPass === null, noSpouse.scores![0]);
  ok("with spouse fail: marital status unanswered and no spouse given → cannot tell, the marital status named",
    noMarital.scores![0].withSpouse === "cannot_tell" && noMarital.missingInputs.includes(WITH_SPOUSE.maritalStatus), noMarital.scores![0]);
  const unsure = run(FULL_P, without(FULL_S, WITH_SPOUSE.accompanying));
  ok("with spouse cannot tell: the spouse's accompanying not answered → the line is missing, the fact named as the spouse's, Possibly eligible",
    unsure.scores![0].withSpouse === "cannot_tell" && lineOf(unsure, "as1s.fixed", "spouse_language").state === "missing" && unsure.missingInputs.includes(`spouse:${WITH_SPOUSE.accompanying}`) && unsure.outcome === "POSSIBLY_ELIGIBLE", unsure.scores![0]);
  ok("with spouse: an answered false beats a missing input (single, spouse's status unanswered → false, nothing named)",
    JSON.stringify(withSpouse(knownOf({ [WITH_SPOUSE.maritalStatus]: "single" }, {}), P, S)) === JSON.stringify({ value: false, missing: [] }));
  ok("with spouse fail: the spouse's language is read from the spouse, never from the principal (spouse CLB 4 from score 3 still ≥ 4 → 5; spouse without a score → missing)",
    lineOf(run(FULL_P, { ...FULL_S, [READ]: { test: "SAMPLE_TEST", skill: "READING", score: 3 } }), "as1s.fixed", "spouse_language").points === 5 && lineOf(run(FULL_P, without(FULL_S, READ)), "as1s.fixed", "spouse_language").missing.includes(`spouse:${READ}`));
}

// ---------------------------------------------------------------- 5. deterministic: byte-equal JSON
{
  const a = JSON.stringify(run()), b = JSON.stringify(run());
  const reversed = (() => { const k = knownOf(FULL_P); return JSON.stringify(assess(snap(), new Map([...k].reverse()), P, undefined, S)); })();
  ok("same inputs pass: the same snapshot and facts twice give byte-equal JSON (also with the facts read in another order)", a === b && a === reversed, { a: a.slice(0, 200), reversed: reversed.slice(0, 200) });
  ok("same inputs fail: one fact changed gives different JSON (the comparison can fail)", JSON.stringify(run({ ...FULL_P, [EDU]: "phd" })) !== a);
}

// ---------------------------------------------------------------- 6. the gap to pass: pass mark minus total, never negative
{
  const above = run({ ...FULL_P, [EDU]: "phd" }).scores![0], below = run({ ...FULL_P, [EDU]: "none", [WITH_SPOUSE.maritalStatus]: "single" }).scores![0];
  ok("gap pass: below the pass mark the gap is 60 − 36 = 24, in the words", below.total === 36 && below.gapToPass === 24 && below.words.includes("24 below the pass mark"), below);
  ok("gap fail: above the pass mark (66) the gap is 0, never −6", above.total === 66 && above.gapToPass === 0 && above.words.includes("at or above the pass mark"), above);
  const rk = run().scores!.find((x) => x.grid === "as1s.ranking")!;
  ok("draw ranking (P-236, AG-3-15): the ranking grid gives the total only (110 of 600), no pass mark, no gap, no band",
    rk.total === 110 && rk.passMark === null && rk.gapToPass === null && rk.selectionModel === "DRAW_RANKING" && !/below|pass mark \d/.test(rk.words), rk);
  ok("total cap (AG-3-21): a total is never above the grid's maximum", gridScore(snap(), knownOf({ ...FULL_P, [EDU]: "phd" }), { ...fixed(), maximum: 50 }, P, S).total === 50);
}

// ---------------------------------------------------------------- 7. release 2's grid change leaves release 1 unchanged
{
  const r1 = snap([fixed(21), ranking]), before = JSON.stringify(assess(r1, knownOf(FULL_P), P, undefined, S));
  const r2 = snap([fixed(15), ranking]), two = assess(r2, knownOf(FULL_P), P, undefined, S)!;
  const after = JSON.stringify(assess(r1, knownOf(FULL_P), P, undefined, S));
  ok("release pass: release 1's result is byte-equal before and after release 2 is assessed", before === after);
  ok("release fail: release 2's changed band (bachelor 21 → 15) gives its own total, 56", two.scores![0].total === 56 && JSON.parse(before).scores[0].total === 62);
}

// ---------------------------------------------------------------- 7b. Copilot review on 2910806b3 (comments 4793562607, 4793562637)
{
  // The person's own answer wins over the case's copy of the same fact, whatever order the answers were stored in.
  const both = (caseFirst: boolean) => {
    const k: Known = new Map(), put = (a: string, f: string, v: unknown) => k.set(kkey(a, f), { value: v, status: "answered", source: "as1s-check" });
    const order: [string, unknown][] = caseFirst ? [[CASE, "none"], [P, "phd"]] : [[P, "phd"], [CASE, "none"]];
    put(CASE, ON, "2026-12-01");
    for (const [about, v] of order) put(about, EDU, v);
    for (const [f, v] of Object.entries(without(FULL_P, EDU))) put(P, f, v);
    return lineOf(assess(snap(), k, P)!, "as1s.fixed", "education").points;
  };
  ok("holder order pass: the person's own education (phd → 25) is read whether the case's copy was stored before or after it", both(true) === 25 && both(false) === 25, [both(true), both(false)]);
  // A factor that declares two facts is not earned while one of them is unanswered (a band reading only the other).
  const two = (): SnapGrid => ({ ...fixed(), factors: [{ ...fixed().factors[2], facts: [EDU, "person.sample_field_of_study"] }] });
  const half = gridScore(snap(), knownOf(FULL_P), two(), P, S), whole = gridScore(snap(), knownOf({ ...FULL_P, "person.sample_field_of_study": "any" }), two(), P, S);
  ok("declared facts fail: a factor declaring two facts with one unanswered is missing (never earned 21) and names the unanswered one",
    half.lines[0].state === "missing" && half.lines[0].points === null && half.lines[0].missing.includes("person.sample_field_of_study"), half.lines[0]);
  ok("declared facts pass: with both answered the band's 21 is earned; a derived declared fact (age) counts as answered when its inputs are",
    whole.lines[0].state === "earned" && whole.lines[0].points === 21 && lineOf(run(), "as1s.fixed", "age").state === "earned", whole.lines[0]);
}

// ---------------------------------------------------------------- 8. no grid: assess() as before AS-1s
{
  const none = assess(snap([]), knownOf(FULL_P), P, undefined, S)!;
  ok("no grid pass: a release with no grid adds no `scores` key (a result made before AS-1s keeps its bytes)", !("scores" in none) && none.outcome === "LIKELY_ELIGIBLE" && none.score === null);
  ok("no grid fail: a grid for another combination is not scored", scoresOf({ ...snap(), score_grids: [{ ...fixed(), combinations: ["as1s.other"] }] } as Snapshot, knownOf(FULL_P), P, S).length === 0);
}

console.log(`\nAS-1s: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
