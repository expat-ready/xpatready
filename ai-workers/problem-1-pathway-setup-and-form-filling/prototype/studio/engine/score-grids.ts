// AS-1g (R1.106; P-577): a stored score grid (prisma/schema/library-score-grids.prisma) back in its import file's shape
// (samples/score-grids/README.md), for the snapshot (score_grids) and the library's list. Sample rows read "Sample".
import type { Prisma } from "@prisma/client";

export type SourceRef = "Sample" | { url: string; section: string; quote: string; date: string };
/** AS-1x (R1.106; Lead 18's answer Q1 on #4946): a factor combines its bands one way. ONE_OF (the default, left out of the
 *  file): the one band the facts match. SUM: every matching band (an item) adds its points, capped at the factor's
 *  maximum. A factor may share a cap group: the group's lines together give at most the group's maximum (its
 *  with_spouse_maximum when "with spouse" is true), across roles (FSW adaptability: the principal's and the spouse's). */
export type Combine = "ONE_OF" | "SUM";
export type CapGroup = { key: string; maximum: number; with_spouse_maximum?: number; source_ref?: SourceRef };
export type GridFileShape = {
  key: string; label: string; selection_model: "FIXED_PASS_MARK" | "DRAW_RANKING"; pass_mark: number | null; maximum: number; combinations: string[]; source_ref?: SourceRef;
  factors: { key: string; role: "PRINCIPAL" | "SPOUSE"; facts: string[]; maximum: number; source_ref?: SourceRef; combine?: Combine; cap_group?: string; label?: string; bands: { when: Record<string, unknown>; points: number; source_ref?: SourceRef }[] }[];
  language_conversion: { test: string; skill: "READING" | "WRITING" | "LISTENING" | "SPEAKING"; score_min: number; score_max: number; clb: number; source_ref?: SourceRef }[];
  cap_groups?: CapGroup[];
  /** R1.106 QA-901: what each fact the grid reads asks for, in words (Sample wording, labelled so). */
  fact_words?: Record<string, string>;
  /** QA-906: each fact's kind of answer (a whole number in a range, yes or no, one of the grid's list); checked at input. */
  fact_types?: Record<string, FactTypeShape>;
};
export type FactTypeShape = { value_type: "number" | "yes_no" | "single_choice"; whole?: true; min?: number; max?: number; allowed_values?: string[]; source_ref?: SourceRef };
/** A grid as a release carries it: the file's content and its import hash. */
export type SnapGrid = GridFileShape & { sha256: string };

export const GRID_INCLUDE = { factors: { orderBy: { position: "asc" }, include: { bands: { orderBy: { position: "asc" } } } }, conversions: { orderBy: [{ test: "asc" }, { skill: "asc" }, { scoreMin: "asc" }] } } as const satisfies Prisma.ScoreRulesetInclude;
export type StoredGrid = Prisma.ScoreRulesetGetPayload<{ include: typeof GRID_INCLUDE }>;
const refOut = (r: { sourceRef: unknown; sample: boolean }) => (r.sample ? "Sample" : r.sourceRef) as SourceRef;

export function gridOf(r: StoredGrid): GridFileShape {
  // AS-1x, R1.106 QA-899/901 (label, fact_words), QA-906 (fact_types): the new keys only when set, so a grid made before AS-1x reads back byte for byte (its hash and releases unchanged).
  const caps = (r.capGroups ?? null) as CapGroup[] | null;
  return { key: r.key, label: r.label, selection_model: r.selectionModel, pass_mark: r.passMark, maximum: r.maximum, combinations: r.combinationKeys, source_ref: refOut(r),
    factors: r.factors.map((f) => ({ key: f.factorKey, role: f.role, facts: f.factKeys, maximum: f.maximum, source_ref: refOut(f), ...(f.combine === "SUM" ? { combine: "SUM" as const } : {}), ...(f.capGroup ? { cap_group: f.capGroup } : {}), ...(f.label ? { label: f.label } : {}),
      bands: f.bands.map((b) => ({ when: b.condition as Record<string, unknown>, points: b.points, source_ref: refOut(b) })) })),
    language_conversion: r.conversions.map((c) => ({ test: c.test, skill: c.skill as GridFileShape["language_conversion"][number]["skill"], score_min: c.scoreMin, score_max: c.scoreMax, clb: c.clb, source_ref: refOut(c) })),
    ...(caps?.length ? { cap_groups: caps } : {}), ...(r.factWords ? { fact_words: r.factWords as Record<string, string> } : {}),
    ...(r.factTypes ? { fact_types: r.factTypes as Record<string, FactTypeShape> } : {}) };
}
export const snapGrid = (r: StoredGrid): SnapGrid => ({ ...gridOf(r), sha256: r.importSha256 });

const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
const OPS: Record<string, string> = { gt: ">", gte: "≥", lt: "<", lte: "≤" };
/** A band's condition in words ("18 ≤ person.age < 36", "person.clb is 7 or 8"). */
export function conditionWords(w: Record<string, unknown>): string {
  const leaves = (w.op === "and" ? (w.args as Record<string, unknown>[]) : [w]) ?? [];
  return leaves.map((x) => x.op === "eq" ? `${x.field} is ${JSON.stringify(x.value)}` : x.op === "in" ? `${x.field} is ${(x.value as unknown[]).map((v) => JSON.stringify(v)).join(" or ")}` : `${x.field} ${OPS[String(x.op)] ?? x.op} ${x.value}`).join(" and ");
}
const src = (r?: SourceRef) => (r === "Sample" || !r ? "Sample" : `${r.url} §${r.section}, ${r.date}: "${r.quote.slice(0, 160)}"`);
/** What the second person and the immigration expert read: every factor, band and point value with its source. */
export function gridWords(g: GridFileShape): string {
  const rows = [g, ...g.factors, ...g.factors.flatMap((f) => f.bands), ...g.language_conversion, ...(g.cap_groups ?? [])];   // AS-1x review nit 1: cap groups counted, as the audit line counts them
  const sample = rows.filter((r) => r.source_ref === "Sample").length;
  const head = `${g.label} (${g.selection_model === "FIXED_PASS_MARK" ? `pass mark ${g.pass_mark}` : "ranking total, no pass mark"}, maximum ${g.maximum}; for ${g.combinations.join(", ")}; ${n(rows.length - sample, "row")} cited, ${sample} Sample; the grid's source: ${src(g.source_ref)}).`; // fresh breaker M1
  const factors = g.factors.map((f) => `${f.key} (${f.role.toLowerCase()}, maximum ${f.maximum}${f.combine === "SUM" ? ", the sum of the items met" : ""}${f.cap_group ? `, cap group ${f.cap_group}` : ""}; ${src(f.source_ref)}): ${f.bands.map((b) => `${conditionWords(b.when)} → ${n(b.points, "point")} [${src(b.source_ref)}]`).join("; ")}`);
  const lang = g.language_conversion.length ? [`Language: ${g.language_conversion.map((c) => `${c.test} ${c.skill.toLowerCase()} ${c.score_min}-${c.score_max} → CLB ${c.clb} [${src(c.source_ref)}]`).join("; ")}`] : [];
  const caps = (g.cap_groups ?? []).map((c) => `Cap group ${c.key}: at most ${c.maximum}${c.with_spouse_maximum !== undefined ? ` (${c.with_spouse_maximum} with spouse)` : ""} [${src(c.source_ref)}]`);
  return [head, ...factors, ...lang, ...caps].join(" · ");
}

/** AS-1g (round 4 review I-1): the grid versions a release's snapshots carry, by key, and whether a key's versions are
 *  exactly the stored one. Two snapshots built seconds apart (a shared-draft release) that saw two versions of one grid
 *  are stale even when the later one is stored. Pure: api/src/library-score-grids.ts gridsUnchanged reads the store. */
export function gridVersions(snapshots: { score_grids?: { key: string; sha256: string }[] }[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const s of snapshots) for (const g of s.score_grids ?? []) out.set(g.key, (out.get(g.key) ?? new Set()).add(g.sha256));
  return out;
}
export const gridIsStale = (seen: Set<string>, stored: string | null | undefined) => seen.size !== 1 || !stored || !seen.has(stored);
