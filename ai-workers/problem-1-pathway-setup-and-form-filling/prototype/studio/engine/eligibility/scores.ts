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
export type ScoreLine = { factor: string; role: FactorRole; points: number | null; max: number; source_ref: string; state: LineState; missing: string[];
  /** AS-1x: the cap group the line shares (its points are after the group's cap), when the factor names one. */
  capGroup?: string;
  /** R1.106 QA-899: the factor's name in words, when the grid gives one. */
  label?: string;
  /** R1.106 QA-900: where the line's points come from, whole (page, section, quote, date, or Sample): the band met, else
   *  the factor's. `source_ref` stays the short words stored before. */
  source?: SourceRef };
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

/** AS-1x (Lead 18, Q1 on #4946): the grid inputs a band may read as facts (api/src/library-score-grids.ts GRID_INPUT).
 *  `grid.with_spouse`: "with spouse" as derived (AG-3-4). `grid.lowest_clb.<prefix>`: the lowest CLB of the four
 *  abilities `<prefix>.reading`, `.writing`, `.listening`, `.speaking` of the person read, each a raw result converted
 *  through the grid's rows or a CLB number ("CLB 9 or more on all four abilities"). Each comes with the facts it waits for. */
export const SKILLS = ["reading", "writing", "listening", "speaking"] as const;
type Input = { value?: boolean | number; missing: string[] };
function gridInput(grid: SnapGrid, known: Known, fact: string, person: string, ws: WithSpouse): Input {
  if (fact === "grid.with_spouse") return ws.value === "cannot_tell" ? { missing: ws.missing } : { value: ws.value, missing: [] };
  const prefix = fact.slice("grid.lowest_clb.".length), clbs: number[] = [], missing: string[] = [];
  for (const skill of SKILLS) {
    const key = `${prefix}.${skill}`, v = valueOf(known, key, person);
    // Breaker minor 1: a number answered is a CLB level only when it is a whole level from 1 to 12; anything else waits.
    const clb = typeof v === "number" ? (Number.isInteger(v) && v >= 1 && v <= 12 ? v : undefined) : isRaw(v) ? clbOf(grid, v) : undefined;
    if (clb === undefined) missing.push(key); else clbs.push(clb);
  }
  return missing.length ? { missing } : { value: Math.min(...clbs), missing: [] };
}
const isInput = (fact: string) => fact.startsWith("grid.");
type WithSpouse = { value: boolean | "cannot_tell"; missing: string[] };

/** One factor for one person: the band its facts match (ONE_OF), or the sum of the bands they match (SUM, AS-1x), capped
 *  at the factor's maximum. Raw language results are converted first (AG-3-18); grid inputs are worked out (AS-1x). */
function factorLine(s: Snapshot, known: Known, grid: SnapGrid, f: SnapGrid["factors"][number], person: string, label: (fact: string) => string, ws: WithSpouse): ScoreLine {
  const base = { factor: f.key, role: f.role, max: f.maximum, source_ref: sourceWords(f.source_ref), ...(f.source_ref ? { source: f.source_ref } : {}), ...(f.cap_group ? { capGroup: f.cap_group } : {}), ...(f.label ? { label: f.label } : {}) };
  const k: Known = new Map(known), unconverted: string[] = [];
  // Copilot review (comment 4793562607): the condition reader merges the case's and the person's facts in map order, so
  // a fact both hold is read as the resolver reads it (the person's own answer first, R6b): the case's copy is set aside.
  const derived = new Map<string, { inputs: string[]; reference: string }>((s.derived_fields ?? []).map((d: { id: string; inputs: string[]; reference: string }) => [d.id, d]));
  const read = new Set([...f.facts, ...f.bands.flatMap((b) => [...JSON.stringify(b.when).matchAll(/"field":"([^"]+)"/g)].map((m) => m[1]))]);
  for (const x of [...read]) for (const i of derived.has(x) ? [...derived.get(x)!.inputs, derived.get(x)!.reference] : []) read.add(i);
  for (const x of read) if (person !== FILING && present(known.get(kkey(person, x))?.value)) k.delete(kkey(FILING, x));
  // AS-1x: each grid input set on the person read, or named by the facts it waits for.
  const inputWaits = new Map<string, string[]>();
  for (const x of f.facts.filter(isInput)) {
    const v = gridInput(grid, known, x, person, ws);
    k.delete(kkey(FILING, x));
    if (v.value === undefined) { k.delete(kkey(person, x)); inputWaits.set(x, v.missing); } else k.set(kkey(person, x), { value: v.value, status: "answered", source: "grid-input" });
  }
  for (const fact of f.facts) {
    if (isInput(fact)) continue;
    const v = valueOf(k, fact, person);
    if (!isRaw(v)) continue;
    const clb = clbOf(grid, v), at = kkey(valueHolder(k, fact, person), fact);
    if (clb === undefined) { k.delete(at); unconverted.push(fact); } else k.set(at, { ...k.get(at)!, value: clb });
  }
  // Copilot review (comment 4793562637): every fact the factor declares is read before a line is earned; a derived one
  // (age) counts as answered when its inputs are. An unanswered one makes the line missing, never earned.
  const has = (x: string) => present(valueOf(k, x, person));
  const unanswered = f.facts.flatMap((x) => (has(x) ? [] : inputWaits.has(x) ? inputWaits.get(x)! : derived.has(x) ? [...derived.get(x)!.inputs, derived.get(x)!.reference].filter((i) => !has(i)) : [x]));
  let cannot = false; const waits = new Set<string>([...unconverted, ...unanswered]);
  const sum = f.combine === "SUM";
  let points = 0;
  for (const b of f.bands) {
    const e = evalCondition(s, k, b.when, person);
    if (e.applies === true && !waits.size) {
      if (!sum) return { ...base, points: Math.min(b.points, f.maximum), source_ref: sourceWords(b.source_ref ?? f.source_ref), ...((b.source_ref ?? f.source_ref) ? { source: b.source_ref ?? f.source_ref } : {}), state: "earned", missing: [] };
      points += b.points;
    }
    if (e.applies === "cannot_tell") { cannot = true; for (const m of e.missing) for (const x of inputWaits.get(m) ?? [m]) waits.add(x); }
  }
  if (cannot || waits.size) {
    const named = waits.size ? [...waits] : f.facts.filter((x) => !has(x));
    return { ...base, points: null, state: "missing", missing: named.map(label) };
  }
  // ONE_OF with no band matched: 0 earned. SUM: the items met, capped at the factor's maximum; several items, so the
  // line carries the factor's source (each item's source is in the release's grid).
  return { ...base, points: Math.min(points, f.maximum), state: "earned", missing: [] };
}

/** AS-1x: a cap group's lines give at most its maximum (with_spouse_maximum when "with spouse" is true). The excess is
 *  taken from the group's last lines first, so each line still shows the points it gives (the lines add up to the
 *  total, unless they pass the grid's own maximum: the total is then capped there, as before AS-1x). A group that caps on "with spouse" while it cannot be told waits for its facts (its lines are missing). */
function capGroups(grid: SnapGrid, lines: ScoreLine[], ws: WithSpouse): ScoreLine[] {
  let out = lines;
  for (const c of grid.cap_groups ?? []) {
    const mine = out.map((l, i) => [l, i] as const).filter(([l]) => l.capGroup === c.key);
    if (c.with_spouse_maximum !== undefined && ws.value === "cannot_tell") {
      out = out.map((l) => (l.capGroup === c.key && l.state === "earned" ? { ...l, points: null, state: "missing" as const, missing: ws.missing } : l));
      continue;
    }
    const cap = ws.value === true && c.with_spouse_maximum !== undefined ? c.with_spouse_maximum : c.maximum;
    let excess = mine.reduce((n, [l]) => n + (l.state === "earned" ? l.points! : 0), 0) - cap;
    if (excess <= 0) continue;
    out = [...out];
    for (const [l, i] of [...mine].reverse()) {
      if (excess <= 0 || l.state !== "earned" || !l.points) continue;
      const cut = Math.min(excess, l.points); excess -= cut;
      out[i] = { ...l, points: l.points - cut, source_ref: `${l.source_ref}; capped by ${c.key} (${sourceWords(c.source_ref)})` };
    }
  }
  return out;
}

/** QA-906 (Lead 43's ruling on #5556): whether the grid can read an answer. A fact with a type in the grid's fact_types
 *  takes that kind of answer only (a finite number, whole and in range when it says so; yes or no; one of its list). A
 *  fact without one is read as its bands read it: a number when a band compares it as one, yes or no when a band reads
 *  true or false. A raw language result is read by the grid's conversion rows (unconverted: missing, AG-3-18). */
export function readableBy(grid: Pick<SnapGrid, "factors" | "fact_types">, fact: string, v: unknown): boolean {
  if (!present(v) || isRaw(v)) return true;
  const t = grid.fact_types?.[fact];
  if (t) {
    if (t.value_type === "yes_no") return typeof v === "boolean";
    if (t.value_type === "single_choice") return typeof v === "string" && (t.allowed_values ?? []).includes(v);
    return typeof v === "number" && Number.isFinite(v) && (!t.whole || Number.isInteger(v)) && (t.min === undefined || v >= t.min) && (t.max === undefined || v <= t.max);
  }
  const kinds = new Set<string>();
  const walk = (n: unknown): void => {
    if (!n || typeof n !== "object") return;
    const x = n as Record<string, unknown>;
    if (Array.isArray(x.args)) x.args.forEach(walk);
    if (x.field !== fact) return;
    if (["gt", "gte", "lt", "lte"].includes(String(x.op))) kinds.add("number");
    for (const y of Array.isArray(x.value) ? x.value : [x.value]) kinds.add(typeof y);
  };
  for (const f of grid.factors) for (const b of f.bands) walk(b.when);
  if (kinds.has("number")) return typeof v === "number" && Number.isFinite(v);
  if (kinds.has("boolean")) return typeof v === "boolean";
  return true;
}
/** QA-906: the answers with every one the grid cannot read set aside, so its line is missing (named), never an earned 0. */
function readableKnown(grid: SnapGrid, known: Known): Known {
  let out: Known | null = null;
  for (const [key, e] of known) if (!readableBy(grid, key.split("|")[1], e?.value)) { out ??= new Map(known); out.delete(key); }
  return out ?? known;
}

/** AS-1s: one grid's lines and total for the principal (and the spouse, when "with spouse" is true). */
export function gridScore(s: Snapshot, answers: Known, grid: SnapGrid, principal: string, spouse?: string | null): GridScore {
  const known = readableKnown(grid, answers);
  const needsSpouse = grid.factors.some((f) => f.role === "SPOUSE" || f.facts.includes("grid.with_spouse")) || (grid.cap_groups ?? []).some((c) => c.with_spouse_maximum !== undefined);
  const ws: WithSpouse = needsSpouse ? withSpouse(known, principal, spouse) : { value: false, missing: [] };
  const lines = capGroups(grid, grid.factors.map((f): ScoreLine => {
    if (f.role === "PRINCIPAL") return factorLine(s, known, grid, f, principal, (x) => x, ws);
    const base = { factor: f.key, role: f.role, max: f.maximum, source_ref: sourceWords(f.source_ref), ...(f.source_ref ? { source: f.source_ref } : {}), ...(f.cap_group ? { capGroup: f.cap_group } : {}), ...(f.label ? { label: f.label } : {}) };
    if (ws.value === false) return { ...base, points: null, state: "not_counted", missing: [] };
    if (ws.value === "cannot_tell") return { ...base, points: null, state: "missing", missing: ws.missing };
    return factorLine(s, known, grid, f, spouse!, (x) => `spouse:${x}`, ws);
  }), ws);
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
