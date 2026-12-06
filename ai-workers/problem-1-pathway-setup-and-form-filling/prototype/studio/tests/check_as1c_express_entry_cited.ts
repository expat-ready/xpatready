// AS-1c checks (R1.106; P-577; Lead 17's ruling on AS-1s's Question 1, 4 Dec: "FSW below the 67-point pass mark is Not
// eligible, done in AS-1c"; IRCC's FSW page, read 4 Dec 2026 through the fetch tool, its wording not yet checked in a
// browser: product/screens/AS-1c/sources-2026-12-04.md). Part 1, the pass-mark rule of engine/eligibility/scores.ts withScores, each line a pass and a fail, on
// Sample fixture grids (test values, never IRCC's: the cited Express Entry grids wait on the grid-language question,
// product/screens/AS-1c/questions.md). Pure: no server, no database, no model call (US$0).
//   tsx studio/tests/check_as1c_express_entry_cited.ts
import { assess } from "../engine/eligibility/assess.ts";
import { failsWords } from "../web/src/runtime/eligibility-fails.ts";
import type { SnapGrid } from "../engine/score-grids.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { kkey, type Known } from "../engine/resolver.ts";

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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
