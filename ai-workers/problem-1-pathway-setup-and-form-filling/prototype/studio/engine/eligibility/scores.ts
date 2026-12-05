// AS-1s (R1.106; AG-3-4, AG-3-11, AG-3-12, AG-3-14, AG-3-15, AG-3-17, AG-3-20, AG-3-21, AG-3-39; BR-6, BR-7, BR-8;
// P-236, P-577): the scoring rules. For each grid a release carries (snapshot.score_grids, AS-1g), one line per factor
// ({factor, points, max, source_ref}) and a total, read from the grid's bands: no point value lives here (AG-3-17).
//   • FIXED_PASS_MARK (FSW) adds the gap to the pass mark: pass mark minus total, never negative (AG-3-14).
//   • DRAW_RANKING (CRS) gives the total only: no band, no cut-off, no gap (P-236; a draw's cut-off is never predicted).
//   • Inputs are derived from facts, never asked twice (AG-3-4): age through the release's derived fields (the condition
//     reader computes age_in_years from a date of birth); CLB from a raw test result through the grid's
//     language_conversion; "with spouse" from the principal's marital status and the spouse's accompanying and status.
//   • A fact the factor needs and has not got makes its line "missing" (points null, shown as "—", never an earned 0):
//     the outcome is then Possibly eligible with the facts named, never Not eligible (BR-7, AG-3-12).
//   • A failed gate gives Not eligible whatever the score (BR-6, AG-3-11): a score never changes a gate's verdict.
// Pure and deterministic (AG-3-39): no clock, no database, no model call (US$0); the same snapshot and facts give
// byte-equal JSON. It never reaches engine/runtime/ (AS-1m's walk, tests/check_as1m_eligibility_move.ts).
import type { SnapGrid, SourceRef } from "../score-grids.ts";
import type { Snapshot } from "../snapshot.ts";
import { evalCondition } from "./condition.ts";
import { FILING } from "../../contracts/resolver.ts";
import { kkey, present, valueHolder, type Known } from "../resolver.ts";

export type FactorRole = "PRINCIPAL" | "SPOUSE";
/** earned: every fact read and a band matched (or none did: 0 earned); missing: a fact it needs is not answered (or a
 *  raw language score has no conversion row); not_counted: a spouse's factor while "with spouse" is false. */
export type LineState = "earned" | "missing" | "not_counted";
export type ScoreLine = { factor: string; role: FactorRole; points: number | null; max: number; source_ref: string; state: LineState; missing: string[] };
export type GridScore = {
  grid: string; label: string; selectionModel: SnapGrid["selection_model"];
  /** The points earned so far (missing lines add nothing), capped at the grid's maximum. */
  total: number; maximum: number; passMark: number | null;
  /** FIXED_PASS_MARK with every line read: pass mark minus total, never negative. Null otherwise (a draw, or a line missing). */
  gapToPass: number | null;
  /** True when no line is missing. */
  complete: boolean;
  /** "with spouse" as derived (AG-3-4): true, false, or cannot_tell (its facts are in `missing`). */
  withSpouse: boolean | "cannot_tell";
  lines: ScoreLine[];
  /** Every fact the grid waits for, in line order, once each (spouse facts prefixed "spouse:"). */
  missing: string[];
  /** BR-8: the result in words: total, the gap to pass, or the missing facts. */
  words: string;
};

/** AG-3-4's "with spouse" inputs. The fact keys are the library's (person.marital_status) where it has one; the codes
 *  and the two spouse keys are Sample (not known: the team's keys and code lists; asked of the tech lead on the PR). */
export const WITH_SPOUSE = {
  maritalStatus: "person.marital_status", partnered: ["married", "common_law"],
  accompanying: "person.accompanying",
  spouseStatus: "person.canadian_status", notCounted: ["citizen", "permanent_resident"],
  source_ref: "Sample",
} as const;

/** A raw language result, as a fact's answer: converted to its CLB through the grid's own rows before the bands read it. */
export type RawLanguage = { test: string; skill: string; score: number };
const isRaw = (v: unknown): v is RawLanguage => !!v && typeof v === "object" && typeof (v as RawLanguage).test === "string" && typeof (v as RawLanguage).skill === "string" && typeof (v as RawLanguage).score === "number";

/** AG-3-18: a raw score's CLB from the grid's conversion rows (score_min ≤ score ≤ score_max). Undefined: no row. */
export function clbOf(grid: Pick<SnapGrid, "language_conversion">, raw: RawLanguage): number | undefined {
  return grid.language_conversion.find((c) => c.test === raw.test && c.skill === raw.skill && raw.score >= c.score_min && raw.score <= c.score_max)?.clb;
}

/** Where a value comes from, in one line: "Sample", or the page, section and day read. */
export const sourceWords = (r?: SourceRef): string => (!r || r === "Sample" ? "Sample" : `${r.url} §${r.section}, ${r.date}`);

const valueOf = (known: Known, fact: string, person: string) => known.get(kkey(valueHolder(known, fact, person), fact))?.value;

/** AG-3-4: "with spouse" for the principal: false when the principal is not partnered, the spouse is not accompanying,
 *  or the spouse is already a citizen or permanent resident; cannot_tell when an input is missing and none of the
 *  answered ones says false; true otherwise. Review round 1 (Important 1): a partnered principal, or one whose marital
 *  status is unanswered, with no spouse given is cannot_tell (the spouse named "spouse"), never a silent "no spouse". */
export function withSpouse(known: Known, principal: string, spouse?: string | null): { value: boolean | "cannot_tell"; missing: string[] } {
  const W = WITH_SPOUSE, missing: string[] = [];
  if (!spouse) {
    const m = valueOf(known, W.maritalStatus, principal);
    if (!present(m)) return { value: "cannot_tell", missing: [W.maritalStatus] };
    return (W.partnered as readonly unknown[]).includes(m) ? { value: "cannot_tell", missing: ["spouse"] } : { value: false, missing: [] };
  }
  const read = (fact: string, who: string, label: string) => { const v = valueOf(known, fact, who); if (!present(v)) missing.push(label); return v; };
  const marital = read(W.maritalStatus, principal, W.maritalStatus);
  const accompanying = read(W.accompanying, spouse, `spouse:${W.accompanying}`);
  const status = read(W.spouseStatus, spouse, `spouse:${W.spouseStatus}`);
  const no = (present(marital) && !(W.partnered as readonly unknown[]).includes(marital)) || accompanying === false || (present(status) && (W.notCounted as readonly unknown[]).includes(status));
  if (no) return { value: false, missing: [] };
  return missing.length ? { value: "cannot_tell", missing } : { value: true, missing: [] };
}

/** One factor for one person: the band its facts match. Raw language results are converted first (AG-3-18). */
function factorLine(s: Snapshot, known: Known, grid: SnapGrid, f: SnapGrid["factors"][number], person: string, label: (fact: string) => string): ScoreLine {
  const base = { factor: f.key, role: f.role, max: f.maximum, source_ref: sourceWords(f.source_ref) };
  const k: Known = new Map(known), unconverted: string[] = [];
  // Copilot review (comment 4793562607): the condition reader merges the case's and the person's facts in map order, so
  // a fact both hold is read as the resolver reads it (the person's own answer first, R6b): the case's copy is set aside.
  const derived = new Map<string, { inputs: string[]; reference: string }>((s.derived_fields ?? []).map((d: { id: string; inputs: string[]; reference: string }) => [d.id, d]));
  const read = new Set([...f.facts, ...f.bands.flatMap((b) => [...JSON.stringify(b.when).matchAll(/"field":"([^"]+)"/g)].map((m) => m[1]))]);
  for (const x of [...read]) for (const i of derived.has(x) ? [...derived.get(x)!.inputs, derived.get(x)!.reference] : []) read.add(i);
  for (const x of read) if (person !== FILING && present(known.get(kkey(person, x))?.value)) k.delete(kkey(FILING, x));
  for (const fact of f.facts) {
    const v = valueOf(k, fact, person);
    if (!isRaw(v)) continue;
    const clb = clbOf(grid, v), at = kkey(valueHolder(k, fact, person), fact);
    if (clb === undefined) { k.delete(at); unconverted.push(fact); } else k.set(at, { ...k.get(at)!, value: clb });
  }
  // Copilot review (comment 4793562637): every fact the factor declares is read before a line is earned; a derived one
  // (age) counts as answered when its inputs are. An unanswered one makes the line missing, never earned.
  const has = (x: string) => present(valueOf(k, x, person));
  const unanswered = f.facts.flatMap((x) => (has(x) ? [] : derived.has(x) ? [...derived.get(x)!.inputs, derived.get(x)!.reference].filter((i) => !has(i)) : [x]));
  let cannot = false; const waits = new Set<string>([...unconverted, ...unanswered]);
  for (const b of f.bands) {
    const e = evalCondition(s, k, b.when, person);
    if (e.applies === true && !unconverted.length && !unanswered.length) return { ...base, points: Math.min(b.points, f.maximum), source_ref: sourceWords(b.source_ref ?? f.source_ref), state: "earned", missing: [] };
    if (e.applies === "cannot_tell") { cannot = true; for (const m of e.missing) waits.add(m); }
  }
  if (cannot || waits.size) {
    const named = waits.size ? [...waits] : f.facts.filter((x) => !has(x));
    return { ...base, points: null, state: "missing", missing: named.map(label) };
  }
  return { ...base, points: 0, state: "earned", missing: [] };   // every fact answered, no band matches: 0 earned
}

/** AS-1s: one grid's lines and total for the principal (and the spouse, when "with spouse" is true). */
export function gridScore(s: Snapshot, known: Known, grid: SnapGrid, principal: string, spouse?: string | null): GridScore {
  const ws = grid.factors.some((f) => f.role === "SPOUSE") ? withSpouse(known, principal, spouse) : { value: false as const, missing: [] };
  const lines = grid.factors.map((f): ScoreLine => {
    if (f.role === "PRINCIPAL") return factorLine(s, known, grid, f, principal, (x) => x);
    const base = { factor: f.key, role: f.role, max: f.maximum, source_ref: sourceWords(f.source_ref) };
    if (ws.value === false) return { ...base, points: null, state: "not_counted", missing: [] };
    if (ws.value === "cannot_tell") return { ...base, points: null, state: "missing", missing: ws.missing };
    return factorLine(s, known, grid, f, spouse!, (x) => `spouse:${x}`);
  });
  const total = Math.min(grid.maximum, lines.reduce((n, l) => n + (l.state === "earned" ? l.points! : 0), 0));
  const missing = [...new Set(lines.flatMap((l) => l.missing))];
  const complete = !missing.length;
  const fixed = grid.selection_model === "FIXED_PASS_MARK" && typeof grid.pass_mark === "number";
  const gapToPass = fixed && complete ? Math.max(0, grid.pass_mark! - total) : null;
  const words = !complete ? `${grid.label}: ${total} of ${grid.maximum} so far; waiting for ${missing.join(", ")}.`
    : fixed ? `${grid.label}: ${total} of ${grid.maximum}; pass mark ${grid.pass_mark}: ${gapToPass ? `${gapToPass} below the pass mark` : "at or above the pass mark"}.`
    : `${grid.label}: ranking total ${total} of ${grid.maximum} (no pass mark; a draw's cut-off is not predicted).`;
  return { grid: grid.key, label: grid.label, selectionModel: grid.selection_model, total, maximum: grid.maximum, passMark: fixed ? grid.pass_mark : null, gapToPass, complete, withSpouse: ws.value, lines, missing, words };
}

/** Every grid the release carries for its own combination, in the release's order (sorted by key when built). */
export function scoresOf(s: Snapshot, known: Known, principal: string, spouse?: string | null): GridScore[] {
  return (s.score_grids ?? []).filter((g) => !g.combinations?.length || g.combinations.includes(s.combination.key)).map((g) => gridScore(s, known, g, principal, spouse));
}

type GateOutcome = { outcome: "LIKELY_ELIGIBLE" | "ELIGIBLE_BELOW_CUTOFF" | "POSSIBLY_ELIGIBLE" | "NOT_ELIGIBLE"; missingInputs: string[] };
/** The one call assess() makes. A release with no grid adds nothing (a result made before AS-1s keeps its bytes). With
 *  grids: Not eligible stays Not eligible (BR-6); a missing line turns Likely eligible into Possibly eligible and its
 *  facts join the missing inputs (BR-7); a score never makes a failed gate pass (AG-3-11).
 *  AS-1c (Lead 17's ruling on AS-1s's Question 1, 4 Dec; IRCC's FSW page, read 4 Dec through the fetch tool, wording
 *  not yet checked in a browser: screens/AS-1c/sources-2026-12-04.md): a FIXED_PASS_MARK grid read in full whose total is below its pass mark gives Not eligible,
 *  the grid named in `belowPassMark` and its gap in the grid's words. The pass mark is a requirement, like a gate; the
 *  fourth outcome stays out while P-236 holds. A grid still waiting for a fact never gives Not eligible (BR-7): its
 *  total is "so far". A DRAW_RANKING grid has no pass mark: its total never changes the outcome, but a fact it still
 *  waits for turns Likely into Possibly like any grid's (BR-7, Copilot review comment 4808184768). */
export function withScores<T extends GateOutcome>(r: T, s: Snapshot, known: Known, principal: string, spouse?: string | null): T | (T & { scores: GridScore[]; belowPassMark: string[] }) {
  if (!s.score_grids?.length) return r;
  const scores = scoresOf(s, known, principal, spouse);
  const waits = scores.flatMap((g) => g.missing);
  const belowPassMark = scores.filter((g) => g.gapToPass !== null && g.gapToPass > 0).map((g) => g.grid);
  const outcome = belowPassMark.length ? "NOT_ELIGIBLE" : r.outcome === "LIKELY_ELIGIBLE" && waits.length ? "POSSIBLY_ELIGIBLE" : r.outcome;
  return { ...r, outcome, missingInputs: [...new Set([...r.missingInputs, ...waits])], scores, belowPassMark };
}
