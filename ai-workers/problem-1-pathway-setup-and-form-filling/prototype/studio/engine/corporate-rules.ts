// CS-98r (AG-17-8, AG-17-10, AG-17-11, AG-17-23, AG-17-40, AG-17 BR-4, BR-5): the corporate rule tables as a release carries
// them, and the one door the case side reads them by. A stored rule set (prisma/schema/library-corporate-rules.prisma) goes
// back to its import file's shape (samples/lmia-rules.json); a snapshot carries, under corporate_rules, only the rows whose
// applies_to names its combination. The case side reads its pinned release's copy through corporateRulesOf(snapshot) and
// ruleAt(), never the tables (contract §1 rule 4). Pure: no value lives here (AG-17-6); a value not known reads null.
import type { CorpRuleAdvertising, CorpRulePrevailingWage, CorpRuleReferenceList, CorpRuleRestriction, CorpRuleSet, CorpRuleValidity, CorpRuleWageThreshold } from "@prisma/client";
import { TABLES, type RuleFile, type SourceRef, type Table } from "../contracts/library-corporate-rules.ts";

export const RULES_INCLUDE = { wageThresholds: { orderBy: { position: "asc" } }, prevailingWages: { orderBy: { position: "asc" } }, advertising: { orderBy: { position: "asc" } }, restrictions: { orderBy: { position: "asc" } }, validity: { orderBy: { position: "asc" } }, referenceLists: { orderBy: { position: "asc" } } } as const;
export type StoredRules = CorpRuleSet & { wageThresholds: CorpRuleWageThreshold[]; prevailingWages: CorpRulePrevailingWage[]; advertising: CorpRuleAdvertising[]; restrictions: CorpRuleRestriction[]; validity: CorpRuleValidity[]; referenceLists: CorpRuleReferenceList[] };
type Cited = { citationUrl: string | null; citationPage: string | null; citationQuote: string | null; citationDate: Date | null; nonePublished: boolean; nonePublishedReason: string | null; sample: boolean };
type Dated = Cited & { appliesTo: string[]; effectiveFrom: Date; effectiveTo: Date | null };

const ymd = (d: Date) => d.toISOString().slice(0, 10); // utc-day: a stored @db.Date column (midnight UTC) read back as the same YYYY-MM-DD, not today
/** A row's citation columns back to the file's source_ref. */
export const sourceRefOf = (r: Cited): NonNullable<SourceRef> =>
  r.sample ? "Sample" : r.nonePublished ? { none_published: r.nonePublishedReason ?? "" } : { url: r.citationUrl ?? "", ...(r.citationPage ? { page: r.citationPage } : {}), quote: r.citationQuote ?? "", date: r.citationDate ? ymd(r.citationDate) : "" };
/** The file's source_ref to the row's seven citation columns (source_entry's names). */
export const citationOf = (s: SourceRef) =>
  s === "Sample" || s === undefined ? { sample: true } : "none_published" in s ? { nonePublished: true, nonePublishedReason: s.none_published } : { citationUrl: s.url, citationPage: s.page ?? null, citationQuote: s.quote, citationDate: new Date(`${s.date}T00:00:00Z`) };
const base = (r: Dated) => ({ applies_to: r.appliesTo, effective_from: ymd(r.effectiveFrom), ...(r.effectiveTo ? { effective_to: ymd(r.effectiveTo) } : {}), source_ref: sourceRefOf(r) });

/** A stored set back in its import file's shape (the list, the snapshot and To review read this). */
export function rulesFileOf(s: StoredRules): RuleFile {
  return {
    key: s.key, label: s.label,
    wage_thresholds: s.wageThresholds.map((r) => ({ ...base(r), region: r.region, hourly_cents: r.hourlyCents, currency: r.currency })),
    prevailing_wages: s.prevailingWages.map((r) => ({ ...base(r), occupation: r.occupation, region: r.region, hourly_cents: r.hourlyCents })),
    advertising: s.advertising.map((r) => ({ ...base(r), channel_requirement: r.channelRequirement, channel_kind: r.channelKind, min_consecutive_days: r.minConsecutiveDays, window_days: r.windowDays, stays_active_until_decision: r.staysActiveUntilDecision })),
    restrictions: s.restrictions.map((r) => ({ ...base(r), kind: r.kind, region: r.region, occupation_or_sector: r.occupationOrSector, exemptions: (r.exemptions ?? null) as Record<string, string | number | boolean> | null, cap_share_percent: r.capSharePercent === null ? null : Number(r.capSharePercent), small_employer_threshold: r.smallEmployerThreshold })),
    validity: s.validity.map((r) => ({ ...base(r), length: r.length, unit: r.unit, reminder_days: r.reminderDays })),
    reference_lists: s.referenceLists.map((r) => ({ ...base(r), list: r.list, code: r.code, label: r.label, flags: (r.flags ?? null) as Record<string, string | number | boolean> | null })),
  };
}

/** What a release carries under corporate_rules: per rule set, its key, label, import hash and the rows for this combination. */
export type SnapRules = Omit<RuleFile, "key" | "label"> & { key: string; label: string; sha256: string };
/** The rows of a set that serve one combination (applies_to names it); null when none does. */
export function rulesFor(s: StoredRules, combinationKey: string): SnapRules | null {
  const f = rulesFileOf(s);
  const mine = Object.fromEntries(TABLES.map((t) => [t, (f[t] as { applies_to: string[] }[]).filter((r) => r.applies_to.includes(combinationKey))])) as Pick<RuleFile, Table>;
  return TABLES.some((t) => mine[t].length) ? { key: s.key, label: s.label, sha256: s.importSha256, ...mine } : null;
}

/** The case side's door (contract §3.6 gap: ReleasePort has no data read yet): the rule tables a pinned release carries, or
 *  null when it carries none. Read from the case's pinned snapshot only. */
export const corporateRulesOf = (snapshot: { corporate_rules?: SnapRules[] } | null | undefined): SnapRules[] | null => (snapshot?.corporate_rules?.length ? snapshot.corporate_rules : null);

/** BR-5: the one row of a table current on a day for an identity (e.g. a region's wage threshold), or null. A row is never
 *  read outside its dates: before effective_from or on and after effective_to it is not current. */
export function ruleAt<T extends Table>(rules: SnapRules[] | null, table: T, match: (row: RuleFile[T][number]) => boolean, onDate: string): RuleFile[T][number] | null {
  const found = (rules ?? []).flatMap((s) => (s[table] as RuleFile[T][number][]).filter((r) => match(r) && r.effective_from <= onDate && (r.effective_to === undefined || onDate < r.effective_to)));
  // Review I-2: the import refuses two current rows for one rule; a snapshot that still holds two is never read by picking one.
  if (found.length > 1) throw new Error(`Two ${table} rows are current on ${onDate} for one rule; the release must carry one (BR-5).`);
  return found[0] ?? null;
}

/** The rows in words for the expert's sign-off on Review: each value (or "not known") with its source or "Sample". */
export function corporateRulesWords(s: SnapRules): string {
  const src = (r: { source_ref?: SourceRef }) => (r.source_ref === "Sample" || r.source_ref === undefined ? "[Sample]" : "none_published" in r.source_ref ? `[none published: ${r.source_ref.none_published}]` : `[${r.source_ref.url}${r.source_ref.page ? ` §${r.source_ref.page}` : ""}, ${r.source_ref.date}]`);
  const v = (x: unknown, unit = "") => (x === null || x === undefined ? "not known" : `${String(x)}${unit}`);
  const from = (r: { effective_from: string; effective_to?: string }) => `from ${r.effective_from}${r.effective_to ? ` to ${r.effective_to}` : ""}`;
  const lines = [
    ...s.wage_thresholds.map((r) => `wage threshold ${r.region} ${from(r)}: ${v(r.hourly_cents, " cents an hour")} ${r.currency} ${src(r)}`),
    ...s.prevailing_wages.map((r) => `prevailing wage ${r.occupation} in ${r.region} ${from(r)}: ${v(r.hourly_cents, " cents an hour")} ${src(r)}`),
    ...s.advertising.map((r) => `advertising ${r.channel_requirement === "REQUIRED" ? "required" : `one of ${r.channel_kind}`}${r.channel_requirement === "REQUIRED" && r.channel_kind ? ` ${r.channel_kind}` : ""} ${from(r)}: ${v(r.min_consecutive_days, " consecutive days")} within ${v(r.window_days, " days")}${r.stays_active_until_decision ? ", active until the decision" : ""} ${src(r)}`),
    ...s.restrictions.map((r) => `${r.kind === "LOW_WAGE_CAP" ? `low-wage cap ${v(r.cap_share_percent, "%")}` : "refusal to process"} ${[r.region, r.occupation_or_sector].filter(Boolean).join(" ")} ${from(r)} ${src(r)}`),
    ...s.validity.map((r) => `validity ${from(r)}: ${v(r.length, ` ${r.unit.toLowerCase()}`)}${r.reminder_days.length ? `, reminders ${r.reminder_days.join(", ")} days before` : ""} ${src(r)}`),
    ...s.reference_lists.map((r) => `${r.list.toLowerCase()} list: ${r.code} "${r.label}" ${src(r)}`),
  ];
  // Copilot on #6003: never cut. Every row the expert signs off is in the words they read, however long the file.
  return [`${s.label}:`, ...lines].join(" · ");
}
