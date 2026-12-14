// FO-15s (concept product/screens/FO-15s/concept.md; R1.106, R1.107): the answers of FO-15b's routes under
// /api/front-office/people/:personId/assessment, read by the Assessment panel and the badge. Shapes only; the server holds
// every rule (who may run, override or review; the roll-up; "out of date"). Immigration values are never written here:
// every word, point and source comes from the release the server ran (AGENTS rule 4, P-170).
import { z } from "zod";
import { OUTCOME_WORDS as CASE_WORDS } from "../../../../../contracts/case-check-words.ts";

export const ASSESS_KEY = { view: "agent/assessment:view", run: "agent/assessment:run", override: "agent/assessment:override", review: "agent/assessment:review" } as const;
export const base = (personId: string) => `/front-office/people/${encodeURIComponent(personId)}/assessment`;

export const Outcome = z.enum(["LIKELY_ELIGIBLE", "POSSIBLY_ELIGIBLE", "NOT_ELIGIBLE"]);
export type Outcome = z.infer<typeof Outcome>;
/** An outcome in plain words (EXPERIENCE §5), the same on the card, the history and the badge: the case check's own
 *  words (P-236, contracts/case-check-words.ts), plus the badge's "Not assessed". */
export const OUTCOME_WORDS: Record<Outcome | "NOT_ASSESSED", string> = { LIKELY_ELIGIBLE: CASE_WORDS.LIKELY_ELIGIBLE, POSSIBLY_ELIGIBLE: CASE_WORDS.POSSIBLY_ELIGIBLE, NOT_ELIGIBLE: CASE_WORDS.NOT_ELIGIBLE, NOT_ASSESSED: "Not assessed" };
export const OUTCOME_TONE: Record<Outcome | "NOT_ASSESSED", "ok" | "warn" | "danger" | "neutral"> = { LIKELY_ELIGIBLE: "ok", POSSIBLY_ELIGIBLE: "warn", NOT_ELIGIBLE: "danger", NOT_ASSESSED: "neutral" };
export const Role = z.enum(["principal", "spouse"]);
export type Role = z.infer<typeof Role>;
export const ROLE_WORDS: Record<Role, string> = { principal: "Principal applicant", spouse: "Spouse or partner" };

export const Releases = z.object({ releases: z.array(z.object({ combination_id: z.string(), name: z.string(), release_id: z.string(), version: z.number(), assessment_only: z.boolean() })) });
export type Release = z.infer<typeof Releases>["releases"][number];

export const Fact = z.object({ role: Role, key: z.string(), wording: z.string(), value_type: z.string().nullable(), allowed_values: z.array(z.string()).nullable(), checked: z.boolean().optional(), whole: z.boolean().optional(), min: z.number().optional(), max: z.number().optional(), value: z.unknown(), answered: z.boolean(), from_merged_record: z.boolean() });
export type Fact = z.infer<typeof Fact>;
export const Facts = z.object({ release_id: z.string(), facts: z.array(Fact) });

const Source = z.union([z.object({ sample: z.literal(true) }), z.object({ url: z.string(), quote: z.string().optional(), date: z.string(), page: z.string().optional(), section: z.string().optional() }).passthrough()]).nullable();
const RuleLine = z.object({ role: Role, ref: z.string(), words: z.string(), state: z.enum(["met", "not_met", "not_answered"]), source: Source });
export type RuleLine = z.infer<typeof RuleLine>;
/** R1.106: `source` is where a line's points come from, whole (QA-900); `words` names a line's factor and the grid in words (QA-899); `complete` false: the total is points so far
 *  (QA-902). Both absent on a run stored before them. */
const Grid = z.object({ grid: z.string(), total: z.number(), words: z.string().optional(), complete: z.boolean().optional(), lines: z.array(z.object({ factor: z.string(), points: z.number().nullable(), max: z.number().nullable(), source_ref: z.string().nullable(), words: z.string().optional(), source: Source.optional() })) });
export type Grid = z.infer<typeof Grid>;

export const Run = z.object({
  id: z.string(), erased: z.boolean(),
  program: z.object({ combination_id: z.string(), name: z.string(), version: z.number() }).nullable(), rules_version: z.object({ release_id: z.string(), content_hash: z.string() }),
  outcome: Outcome.nullable(), outcome_shown: Outcome.nullable(),
  reasons: z.array(z.object({ kind: z.string(), role: Role, ref: z.string(), words: z.string() })),
  missing_facts: z.array(z.object({ role: Role, key: z.string() })), rules: z.array(RuleLine), scores: z.array(Grid),
  disclaimer: z.object({ text: z.string(), locale: z.string() }), run_type: z.string(), reason: z.string().nullable(), created_by: z.string(), created_at: z.string(),
  overrides: z.array(z.object({ id: z.string(), from_outcome: z.string(), label: z.string(), reason: z.string(), note: z.string().nullable(), by: z.string(), at: z.string() })),
  reviews: z.array(z.object({ id: z.string(), reviewer: z.string(), note: z.string().nullable(), at: z.string() })),
  out_of_date: z.boolean().nullable(), current: z.boolean().optional(),
});
export type Run = z.infer<typeof Run>;
export const Badge = z.object({ badge: z.enum(["LIKELY_ELIGIBLE", "POSSIBLY_ELIGIBLE", "NOT_ELIGIBLE", "NOT_ASSESSED"]), missing: z.array(z.object({ role: z.string(), key: z.string() })), programs: z.number() });
export type Badge = z.infer<typeof Badge>;
export const History = z.object({ badge: Badge, current_id: z.string().nullable(), /** The current run of each program, whole (challenge M1). */ current: z.array(Run), items: z.array(Run), next_before: z.string().nullable() });
export type History = z.infer<typeof History>;

/** A stored actor (`staff:<id>`) as the staff id the owners list names. */
export const staffIdOf = (actor: string) => (actor.startsWith("staff:") ? actor.slice(6) : null);
/** The id of a fact's field in the Assess panel, so a "missing" link can focus it. */
export const factFieldId = (role: string, key: string) => `fo15s-fact-${role}-${key.replace(/[^a-z0-9_]/gi, "-")}`;
/** A Sample disclaimer or value says so (AGENTS rule 4). */
export const isSample = (text: string) => /^\s*sample\b/i.test(text);
/** A point in a grid: a missing one is "—", never 0 (BR-4, AG-3-20). */
export const points = (n: number | null) => (n === null ? "—" : n.toLocaleString("en-CA"));
/** A grid's total (QA-902, BR-4): "—" while every line waits for a fact (never an earned 0); "N so far" while some do;
 *  the total once complete. A run stored before `complete` cannot tell a waiting line from a spouse's line not counted
 *  (both have no points; breaker minor 3, review nit 3): "—" when no line has points, else its total as stored. */
export const totalWords = (g: Grid) => {
  if (g.lines.every((l) => l.points === null)) return "—";
  return g.complete === false ? `${points(g.total)} so far` : points(g.total);
};
/** A day in words (the run's time, in the browser's zone). */
export const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" }).format(new Date(iso));

export const NOT_A_NUMBER = "Enter a number, for example 3, or leave it empty.";
/** QA-906: what a number field takes, in words (a whole number, in its range), when its fact says. */
export function numberWords(f: { whole?: boolean; min?: number; max?: number }): string {
  if (!f.whole && f.min === undefined && f.max === undefined) return NOT_A_NUMBER;
  const range = f.min !== undefined && f.max !== undefined ? ` from ${f.min} to ${f.max}` : f.min !== undefined ? ` of ${f.min} or more` : f.max !== undefined ? ` of ${f.max} or less` : "";
  return `Enter ${f.whole ? "a whole number" : "a number"}${range}, or leave it empty.`;
}
/** QA-906: a list's code in words ("never_married" → "Never married"); the code stays the value kept. */
export const choiceWords = (code: string) => code.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
/** QA-906 review round 1 (Important 1): whether a stored answer is of the kind its grid-typed fact takes (as the server's
 *  check at input and the scoring read it). An answer stored before the check ("abc" as age) is not: the scoring reads it
 *  as missing, so the sheet says so at the field instead of "Answered.". */
export function storedReadable(f: { checked?: boolean; value_type: string | null; allowed_values: string[] | null; whole?: boolean; min?: number; max?: number; value: unknown }): boolean {
  const v = f.value;
  if (!f.checked || v === null || v === undefined || v === "") return true;
  if (f.value_type === "yes_no") return typeof v === "boolean";
  if (f.value_type === "single_choice" && f.allowed_values?.length) return typeof v === "string" && f.allowed_values.includes(v);
  if (f.value_type !== "number") return true;
  return typeof v === "number" && Number.isFinite(v) && (!f.whole || Number.isInteger(v)) && (f.min === undefined || v >= f.min) && (f.max === undefined || v <= f.max);
}
/** The note under a field whose stored answer cannot be read. */
export const unreadableWords = (v: unknown) => `The stored answer “${String(typeof v === "string" ? v : JSON.stringify(v)).slice(0, 60)}” cannot be read: answer again. Until then it is shown as missing.`;
/** QA-889: the History fold-out's title counts its runs in words: "History (1 run)", "History (3 runs)", "History (20+ runs)". */
export const historyWords = (n: number, more: boolean) => `History (${n}${more ? "+" : ""} ${n === 1 && !more ? "run" : "runs"})`;
