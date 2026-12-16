// CS-98r (AG-17-6, AG-17-8, AG-17-10, AG-17-11, AG-17-23, AG-17-40, AG-17 BR-4, BR-5; AGENTS rule 4, P-170, P-541): the
// shape of a corporate rule file (samples/lmia-rules.json) and every reason one cannot be imported. Pure: no database.
// Each row names the combinations it serves (applies_to), its dates (effective_from, effective_to: BR-5) and its
// source_ref: {url, page?, quote, date} (cited), {none_published: reason}, or "Sample". A value is null only where it is
// not known (a Sample or none-published row). No value lives here: values are the file's (AG-17-6).
import { z } from "zod";
import { INVISIBLE, UNSTORABLE } from "./documents.ts";

/** Invisible, filler, blank and combining characters never count as words (as library-score-grids.ts HIDDEN). */
const HIDDEN = /[\p{C}\p{Mn}\p{Me}\p{Z}\s￼͏ᅟᅠ឴឵᠋-᠏⠀ㅤ︀-️ﾠ]/gu;
export const said = (what: string, max: number) => z.string().refine((x) => !UNSTORABLE.test(x), `${what} has a character that cannot be stored`).transform((x) => x.replace(INVISIBLE, "").trim()).pipe(z.string().min(1, `${what} is empty`).max(max)).refine((x) => x.replace(HIDDEN, "").length > 0, `${what} has no visible words`);
const day = (what: string) => z.string().refine((d) => { const t = Date.parse(`${d}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d && d >= "2000-01-01"; }, `${what} is a real day, YYYY-MM-DD`); // utc-day: a YYYY-MM-DD checked as a real calendar day by a UTC round trip
/** The day it was read is never after today (one day's grace for time zones east of UTC). */
const readOn = day("date").refine((d) => Date.parse(`${d}T00:00:00Z`) <= Date.now() + 86_400_000, "date is the day it was read, not after today");
export const SourceRef = z.union([
  z.literal("Sample"),
  z.strictObject({ url: z.string().max(500).regex(/^https:\/\/([A-Za-z0-9-]+\.)+[A-Za-z]{2,}(\/[^\s]*)?$/, "url is the official page's https address (a host name, no user name or port)"), page: said("page", 300).optional(), quote: said("quote", 2000), date: readOn }),
  z.strictObject({ none_published: said("the reason none is published", 300) }),
]).optional();
export type SourceRef = z.infer<typeof SourceRef>;

const CODE = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/, "a code (letters, digits, _ . : -)");
const COMBO = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/, "a combination key");
const CENTS = z.number().int().min(0).max(100_000_000).nullable();
const COUNT = z.number().int().min(0).max(100_000).nullable();
const FLAGS = z.record(z.string().regex(/^[a-z][a-z0-9_]{0,59}$/), z.union([z.boolean(), z.string().max(200), z.number()])).refine((x) => Object.keys(x).length <= 30, "at most 30 flags");
const base = { applies_to: z.array(COMBO).min(1).max(50).refine((x) => new Set(x).size === x.length, "a combination is named twice"), effective_from: day("effective_from"), effective_to: day("effective_to").optional(), source_ref: SourceRef };

export const RuleFile = z.strictObject({
  key: z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$/).max(120), label: said("label", 200),
  /** What the file is and where its values come from, in words (shown to the second person). */
  note: said("note", 2000).optional(),
  wage_thresholds: z.array(z.strictObject({ ...base, region: CODE, hourly_cents: CENTS, currency: z.string().regex(/^[A-Z]{3}$/, "a currency code") })).max(200).default([]),
  prevailing_wages: z.array(z.strictObject({ ...base, occupation: CODE, region: CODE, hourly_cents: CENTS })).max(5000).default([]),
  advertising: z.array(z.strictObject({ ...base, channel_requirement: z.enum(["REQUIRED", "ONE_OF"]), channel_kind: CODE.nullable(), min_consecutive_days: COUNT, window_days: COUNT, stays_active_until_decision: z.boolean() })).max(200).default([]),
  restrictions: z.array(z.strictObject({ ...base, kind: z.enum(["REFUSAL_TO_PROCESS", "LOW_WAGE_CAP"]), region: CODE.nullable(), occupation_or_sector: CODE.nullable(), exemptions: FLAGS.nullable(), cap_share_percent: z.number().min(0).max(100).multipleOf(0.01).nullable(), small_employer_threshold: COUNT })).max(5000).default([]),
  validity: z.array(z.strictObject({ ...base, length: z.number().int().min(1).max(100_000).nullable(), unit: z.enum(["DAYS", "MONTHS"]), reminder_days: z.array(z.number().int().min(0).max(100_000)).max(20) })).max(200).default([]),
  reference_lists: z.array(z.strictObject({ ...base, list: z.enum(["OCCUPATION", "REGION", "CHANNEL_KIND", "RESIDENCE_STATUS", "CANDIDATE_OUTCOME", "REJECTION_REASON", "REFUSAL_ROOT_CAUSE", "SHAREABLE_DOCUMENT_TYPE"]), code: CODE, label: said("label", 300), flags: FLAGS.nullable() })).max(10_000).default([]),
});
export type RuleFile = z.infer<typeof RuleFile>;
export const TABLES = ["wage_thresholds", "prevailing_wages", "advertising", "restrictions", "validity", "reference_lists"] as const;
export type Table = (typeof TABLES)[number];
/** One row of any table, read by name (each table's own fields are optional here). */
type Row = RuleFile[Table][number] & Partial<Record<string, unknown>>;
type R = Record<string, unknown>;

/** What makes two rows of one table the same rule: two of them current on one day for one combination are refused. */
const lc = (x: unknown) => String(x ?? "").toLowerCase();   // breaker m1: ON, on and On are one code
export const IDENTITY: Record<Table, (r: R) => string> = {
  wage_thresholds: (r) => lc(r.region), prevailing_wages: (r) => `${lc(r.occupation)}|${lc(r.region)}`, advertising: (r) => `${r.channel_requirement}|${lc(r.channel_kind)}`,
  restrictions: (r) => `${r.kind}|${lc(r.region)}|${lc(r.occupation_or_sector)}`, validity: () => "", reference_lists: (r) => `${r.list}|${lc(r.code)}`,
};
/** The value columns that are empty only when not known (Sample or none published). */
const VALUES: Record<Table, (r: R) => unknown[]> = {
  wage_thresholds: (r) => [r.hourly_cents], prevailing_wages: (r) => [r.hourly_cents], advertising: (r) => [r.min_consecutive_days, r.window_days],
  restrictions: (r) => (r.kind === "LOW_WAGE_CAP" ? [r.cap_share_percent] : []), validity: (r) => [r.length], reference_lists: () => [],
};
const known = (r: Row) => r.source_ref !== undefined && r.source_ref !== "Sample" && !("none_published" in r.source_ref);
const overlaps = (a: Row, b: Row) => a.effective_from < (b.effective_to ?? "9999-12-31") && b.effective_from < (a.effective_to ?? "9999-12-31");

/** Every reason the file cannot be imported, in plain words, naming the table and the row (empty: it can be). */
export function ruleProblems(f: RuleFile): string[] {
  const out: string[] = [];
  for (const t of TABLES) {
    const rows = f[t] as Row[], seen = new Map<string, number[]>();
    rows.forEach((r, i) => {
      const name = `${t} row ${i + 1}`;
      if (r.source_ref === undefined) out.push(`${name} has neither a source_ref (url, quote, date) nor the label Sample`);
      if (r.effective_to !== undefined && r.effective_to <= r.effective_from) out.push(`${name}: effective_to is not after effective_from`);
      if (known(r) && VALUES[t](r).some((v) => v === null)) out.push(`${name} is cited but a value is empty (only a Sample or none-published row leaves a value not known)`);
      const id = IDENTITY[t](r), same = seen.get(id) ?? [];   // breaker m6: only rows of one rule are compared
      const j = same.find((k) => rows[k].applies_to.some((c) => r.applies_to.includes(c)) && overlaps(rows[k], r)) ?? -1;
      seen.set(id, [...same, i]);
      if (j >= 0) out.push(`${name} and row ${j + 1} are the same rule for one combination on one day (BR-5: one row is current for a day)`);
    });
  }
  f.advertising.forEach((r, i) => { if (r.channel_requirement === "ONE_OF" && !r.channel_kind) out.push(`advertising row ${i + 1}: a ONE_OF channel names its channel kind`); });
  f.advertising.forEach((r, i) => { if (r.min_consecutive_days !== null && r.window_days !== null && r.min_consecutive_days > r.window_days) out.push(`advertising row ${i + 1}: its minimum consecutive days do not fit inside its window`); });
  f.validity.forEach((r, i) => { if (new Set(r.reminder_days).size !== r.reminder_days.length) out.push(`validity row ${i + 1} names a reminder day twice`); });
  f.restrictions.forEach((r, i) => {
    if (r.kind === "REFUSAL_TO_PROCESS" && (r.cap_share_percent !== null || r.small_employer_threshold !== null)) out.push(`restrictions row ${i + 1}: a refusal-to-process entry has no cap`);
    if (!r.region && !r.occupation_or_sector) out.push(`restrictions row ${i + 1} names neither a region nor an occupation or sector`);
  });
  if (!TABLES.some((t) => f[t].length)) out.push("The file has no rows");
  return out;
}

/** BR-5 across files (review I-2): a row of this file current on a day for one combination where a row of another stored
 *  set is current for the same rule (same table and identity) is refused, so ruleAt never has two rows to choose from. */
export function crossSetProblems(f: RuleFile, others: RuleFile[]): string[] {
  const out: string[] = [];
  for (const t of TABLES) {
    const index = new Map<string, { key: string; row: Row; n: number }[]>();   // breaker m6: rows of one rule only
    for (const o of others) (o[t] as Row[]).forEach((row, n) => { const id = IDENTITY[t](row); index.set(id, [...(index.get(id) ?? []), { key: o.key, row, n }]); });
    (f[t] as Row[]).forEach((r, i) => {
      const hit = (index.get(IDENTITY[t](r)) ?? []).find((x) => x.row.applies_to.some((c) => r.applies_to.includes(c)) && overlaps(x.row, r));
      if (hit) out.push(`${t} row ${i + 1} and "${hit.key}"'s ${t} row ${hit.n + 1} are the same rule for one combination on one day (BR-5: one row is current for a day)`);
    });
  }
  return out;
}

/** Every combination key the file names. */
export const combinationsOf = (f: RuleFile) => [...new Set(TABLES.flatMap((t) => (f[t] as Row[]).flatMap((r) => r.applies_to)))].sort();
/** How many rows, and how many are Sample (the audit line and To review say both). */
export function rowCounts(f: RuleFile) {
  const rows = TABLES.flatMap((t) => f[t] as Row[]);
  return { rows: rows.length, sample: rows.filter((r) => r.source_ref === "Sample").length, none: rows.filter((r) => typeof r.source_ref === "object" && "none_published" in r.source_ref).length };
}
