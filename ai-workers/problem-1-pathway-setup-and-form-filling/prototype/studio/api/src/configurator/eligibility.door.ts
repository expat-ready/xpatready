// AS-1m (R1.106; P-588; case-side contract v0.1 §2.6, §3.2): the configurator's adapter for EligibilityPort. It loads a
// release snapshot of the caller's workspace and runs the pure rules of engine/eligibility/ on it; nothing else. Rules only:
// no model call, no spend (US$0), no write. Imports its module, engine/eligibility/ and ports/ only (§2.6).
// Roles: a gate is about the principal unless its rule's root is about the spouse (subjectKind SPOUSE); a spouse's gate
// with no spouse on the application does not apply. Gates saved today are all per person (checkGates), so the spouse's
// list stays empty until a release carries a spouse's rule (AS-1g, AS-1s).
// AS-1x (Lead 18's answer Q4 on #4946): a release's score grids are read here too, through withScores, as assess() reads
// them: `scores` per grid, the scores' facts in requiredFacts (a spouse's factor's as the spouse's, "with spouse"'s own
// inputs, the four abilities behind a lowest CLB, a derived age's date of birth), a missing score fact as a missing fact
// ({role: "spouse", key} for the spouse's), and a pass-mark grid below its pass mark as a rule not met (Lead 17, 4 Dec).
import type { Snapshot } from "../../../engine/snapshot.ts";
import { assessmentOnlyRelease, gateFacts, type Gate, type SnapshotEligibility } from "../../../engine/eligibility/gates.ts";
import { gateResult, outcomeOf, type GateResult } from "../../../engine/eligibility/assess.ts";
import { SKILLS, withScores, WITH_SPOUSE, type GridScore as EngineGrid } from "../../../engine/eligibility/scores.ts";
import { kkey, type Known } from "../../../engine/resolver.ts";
import {
  AssessInput, EligibilityRefused, EligibilityResult, type AssessableRelease, type EligibilityPort, type EligibilityReason,
  type EligibilityRole, type GridScore, type MissingFact, type RequiredFact, type RequiredFacts, type RuleLine, RuleSource,
} from "../../../ports/eligibility.port.ts";

/** One release row as the adapter reads it (config_release). */
export type ReleaseRow = { id: string; combinationId: string; version: number; status: string; sha256: string; snapshot: unknown };
/** Where the releases come from, already bound to one workspace (the demo boundary, never a firm id: contract v0.1 §0). */
export type ReleaseReader = { released(): Promise<ReleaseRow[]>; byId(id: string): Promise<ReleaseRow | null> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SELECT = { id: true, combinationId: true, version: true, status: true, sha256: true, snapshot: true } as const;
type ReleaseTable = { findMany(a: unknown): Promise<ReleaseRow[]>; findFirst(a: unknown): Promise<ReleaseRow | null> };

/** The workspace's releases from the database. A malformed id is no release (never a database error). */
export function prismaReleases(db: { configRelease: unknown }, workspaceId: string): ReleaseReader {
  const t = db.configRelease as ReleaseTable;
  return {
    released: () => t.findMany({ where: { workspaceId, status: "RELEASED" }, select: SELECT, orderBy: [{ combinationId: "asc" }, { version: "desc" }] }),
    byId: async (id) => (UUID.test(id) ? t.findFirst({ where: { id, workspaceId }, select: SELECT }) : null),
  };
}

const PERSON: Record<EligibilityRole, string> = { principal: "principal", spouse: "spouse" };
const roleOf = (g: Gate): EligibilityRole => ((g.condition as { subjectKind?: unknown })?.subjectKind === "SPOUSE" ? "spouse" : "principal");
const rulesOf = (s: Snapshot) => s.eligibility as SnapshotEligibility | undefined;
const fieldOf = (s: Snapshot, key: string) => (s.canonical_fields ?? []).find((f: { id?: string }) => f.id === key) as { meaning?: string; value_type?: string; answer_list?: { values?: { key: string }[] } } | undefined;
/** R1.106 QA-901: what a fact asks for, in words: the release's library field first, then the words a grid of the
 *  release gives it (fact_words), then the key. */
const factWords = (s: Snapshot, key: string) => fieldOf(s, key)?.meaning || (s.score_grids ?? []).map((g) => g.fact_words?.[key]).find((w): w is string => !!w) || key;

/** AS-1x: the facts a release's grids read, per role, as a person answers them: a grid input becomes the facts it is
 *  worked out from, a derived fact (age) its inputs. "With spouse" reads the principal's marital status and the spouse's
 *  accompanying and status. */
/** The grids a release scores with (those naming its combination, or none). */
const gridsOf = (s: Snapshot) => (s.score_grids ?? []).filter((g) => !g.combinations?.length || g.combinations.includes(s.combination.key));
/** QA-906 (Lead 43's ruling on #5556): the kind of answer a fact takes: the score grid's own fact type where a grid gives
 *  one (the grid scores it, with its own codes), else the library field's type and answer list. */
function answerKind(s: Snapshot, key: string): Pick<RequiredFact, "value_type" | "allowed_values" | "checked" | "whole" | "min" | "max"> {
  const t = gridsOf(s).map((g) => g.fact_types?.[key]).find((x) => !!x);
  if (t) return { value_type: t.value_type, checked: true, allowed_values: t.allowed_values?.length ? [...t.allowed_values] : null, ...(t.whole ? { whole: true as const } : {}), ...(t.min !== undefined ? { min: t.min } : {}), ...(t.max !== undefined ? { max: t.max } : {}) };
  const f = fieldOf(s, key), list = f?.answer_list?.values?.map((v) => v.key);
  return { value_type: f?.value_type ?? null, allowed_values: list?.length ? list : null };
}
export function gridFacts(s: Snapshot): { role: EligibilityRole; key: string }[] {
  const grids = gridsOf(s);
  const derived = new Map<string, { inputs: string[]; reference: string }>((s.derived_fields ?? []).map((d: { id: string; inputs: string[]; reference: string }) => [d.id, d]));
  const out: { role: EligibilityRole; key: string }[] = [];
  const add = (role: EligibilityRole, key: string) => { if (!out.some((x) => x.role === role && x.key === key)) out.push({ role, key }); };
  const spouseInputs = () => { add("principal", WITH_SPOUSE.maritalStatus); add("spouse", WITH_SPOUSE.accompanying); add("spouse", WITH_SPOUSE.spouseStatus); };
  for (const g of grids) {
    if (g.factors.some((f) => f.role === "SPOUSE") || (g.cap_groups ?? []).some((c) => c.with_spouse_maximum !== undefined)) spouseInputs();
    for (const f of g.factors) {
      const role: EligibilityRole = f.role === "SPOUSE" ? "spouse" : "principal";
      for (const x of f.facts) {
        if (x === "grid.with_spouse") spouseInputs();
        else if (x.startsWith("grid.lowest_clb.")) for (const k of SKILLS) add(role, `${x.slice("grid.lowest_clb.".length)}.${k}`);
        else if (derived.has(x)) for (const i of [...derived.get(x)!.inputs, derived.get(x)!.reference]) add(role, i);
        else add(role, x);
      }
    }
  }
  return out;
}
/** AS-1x: an engine missing-fact name as the port's ({role: "spouse", key} for "spouse:<key>"; "spouse" alone: the
 *  principal is partnered and no spouse was given, named by the spouse's first "with spouse" fact). */
const missingOf = (m: string): MissingFact => (m === "spouse" ? { role: "spouse", key: WITH_SPOUSE.accompanying } : m.startsWith("spouse:") ? { role: "spouse", key: m.slice(7) } : { role: "principal", key: m });
/** AS-1x: the engine's grid as the port's (a spouse's line keyed "spouse.<factor>", so it never reads as the principal's). */
/** R1.106 QA-899, QA-902: each line and the grid in words (the grid's own labels), and whether the total is complete. */
const portGrid = (g: EngineGrid): GridScore => ({ grid: g.grid, total: g.total, complete: g.complete, words: g.label.slice(0, 500), lines: g.lines.map((l) => ({ factor: l.role === "SPOUSE" ? `spouse.${l.factor}` : l.factor, points: l.points, max: l.max, source_ref: l.source_ref.slice(0, 2000), ...(l.label ? { words: l.label.slice(0, 500) } : {}), ...((s) => (s ? { source: s } : {}))(l.source ? portSource(l.source) : null) })) });
/** R1.106 QA-900: a grid row's source as the port's RuleSource, or null when the port's stricter rule refuses it (an
 *  address the grid import allows but the port's URL check does not, a section over 200 characters: review r2 #6), so
 *  a citation never stops an assessment; the line keeps its short source words (`source_ref`). */
const portSource = (r: NonNullable<EngineGrid["lines"][number]["source"]>): RuleSource | null => {
  const x = RuleSource.safeParse(r === "Sample" ? { sample: true } : { url: r.url, section: r.section, quote: r.quote, date: r.date });
  return x.success ? x.data : null;
};

export class ConfiguratorEligibility implements EligibilityPort {
  constructor(private readonly releases: ReleaseReader) {}

  private async load(id: string) {
    const row = await this.releases.byId(id);
    if (!row) throw new EligibilityRefused("RELEASE_NOT_FOUND", id);
    const s = row.snapshot as Snapshot;
    if (!rulesOf(s)?.gates?.length) throw new EligibilityRefused("NO_RULES", id);
    return { row, s, gates: rulesOf(s)!.gates };
  }

  async listAssessable(): Promise<AssessableRelease[]> {
    const newest = new Map<string, ReleaseRow>();
    for (const r of await this.releases.released()) {
      if (!rulesOf(r.snapshot as Snapshot)?.gates?.length) continue;
      const was = newest.get(r.combinationId);
      if (!was || r.version > was.version) newest.set(r.combinationId, r);
    }
    return [...newest.values()].map((r) => ({ combination_id: r.combinationId, name: (r.snapshot as Snapshot).combination.label, release_id: r.id, version: r.version, content_hash: r.sha256, assessment_only: assessmentOnlyRelease(r.snapshot as Snapshot) }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.release_id.localeCompare(b.release_id));
  }

  async requiredFacts(id: string): Promise<RequiredFacts> {
    const { row, s, gates } = await this.load(id);
    const seen = new Set<string>(), facts: RequiredFact[] = [];
    for (const g of gates) for (const key of gateFacts({ gates: [g] })) {
      const role = roleOf(g);
      if (seen.has(`${role}|${key}`)) continue;
      seen.add(`${role}|${key}`);
      facts.push({ role, key, wording: factWords(s, key), ...answerKind(s, key) });
    }
    for (const { role, key } of gridFacts(s)) {
      if (seen.has(`${role}|${key}`)) continue;
      seen.add(`${role}|${key}`);
      facts.push({ role, key, wording: factWords(s, key), ...answerKind(s, key) });
    }
    return { release_id: row.id, facts };
  }

  async assess(input: AssessInput): Promise<EligibilityResult> {
    const q = AssessInput.parse(input);
    const { row, s, gates } = await this.load(q.release_id);
    const known: Known = new Map();
    for (const p of q.persons) for (const [fact, value] of Object.entries(p.known)) known.set(kkey(PERSON[p.role], fact), { value, status: "answered", source: "eligibility-port" });
    const has = (role: EligibilityRole) => q.persons.some((p) => p.role === role);
    const read: { role: EligibilityRole; r: GateResult }[] = gates.filter((g) => has(roleOf(g))).map((g) => ({ role: roleOf(g), r: gateResult(s, known, g, PERSON[roleOf(g)]) }));
    // Review m2: a release whose every gate is the spouse's, with no spouse given, reads no gate: no result (BR-10).
    if (!read.length) throw new EligibilityRefused("NO_RULES", row.id);
    const gated = outcomeOf(read.map((x) => x.r));
    // AS-1x: the grids, read as assess() reads them (the below-pass-mark rule, missing score facts, the scores).
    const scored = withScores({ ...gated, missingInputs: [] }, s, known, PERSON.principal, has("spouse") ? PERSON.spouse : null) as typeof gated & { scores?: EngineGrid[]; belowPassMark?: string[] };
    const outcome = scored.outcome;   // withScores keeps Not eligible, adds below the pass mark, turns Likely into Possibly on a missing line
    const reasons: EligibilityReason[] = [], missing: MissingFact[] = [], seen = new Set<string>();
    const miss = (m: MissingFact) => { if (!seen.has(`${m.role}|${m.key}`)) { seen.add(`${m.role}|${m.key}`); missing.push(m); } };
    for (const { role, r } of read) {
      if (r.state === "not_met") reasons.push({ kind: r.whenNotMet === "needs_review" ? "GATE_NEEDS_REVIEW" : "GATE_NOT_MET", role, ref: r.key, words: r.label });
      for (const key of r.missing) miss({ role, key });
    }
    for (const k of scored.belowPassMark ?? []) reasons.push({ kind: "GATE_NOT_MET", role: "principal", ref: k, words: scored.scores!.find((g) => g.grid === k)!.words });
    for (const m of scored.missingInputs) miss(missingOf(m));
    for (const m of missing) reasons.push({ kind: "FACT_MISSING", role: m.role, ref: m.key, words: factWords(s, m.key) });
    // AS-2a: every rule read, with its state and its source (null for a rule saved without one).
    const source = new Map(gates.map((g) => [g.key, g.source ?? null]));
    const rules: RuleLine[] = read.map(({ role, r }) => ({ role, ref: r.key, words: r.label, state: r.state, source: source.get(r.key) ?? null }));
    return EligibilityResult.parse({ outcome, reasons, missing_facts: missing, rules, scores: (scored.scores ?? []).map(portGrid), rules_version: { release_id: row.id, content_hash: row.sha256 }, disclaimer: rulesOf(s)!.disclaimer });
  }
}
