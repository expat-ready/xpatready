// CS-98b part 1 (R1.98): the LMIA file's set-up checks, pure. They read only the rule tables a release carries
// (engine/corporate-rules.ts `corporateRulesOf`, `ruleAt`: the pinned snapshot's copy, never the tables), and hold no
// immigration value of their own (AG-17-6): a row not found or with no value reads "not known".
//   * AG-17-8@dc3f480a: the wage-threshold row of the location's province or territory, current on the day, proposes the
//     stream: at or above it high-wage, below it low-wage (ESDC's words, evidence r198 S1). The proposal names the
//     threshold's value, its source (or "Sample") and its effective date.
//   * AG-17-10@a606b70d: a prevailing-wage row with a value → a wage below it is CRITICAL; no value → the prevailing wage
//     and its source are a required field (400 on the field), never a warning.
//   * AG-17-11@7b6313c8: refusal-to-process and low-wage cap rows apply when their `exemptions.stream` is the wage's band
//     (the data's mark of "streams subject to them"); each breach is CRITICAL. The workforce figures are Sample until the
//     pre-filing questionnaire exists (AG17-D33; Lead 61 on #1882). The cap formula (a firm under the small-employer
//     figure counted at that figure; the low-wage workers plus the positions requested over the workforce) is read from
//     ESDC's page (evidence r198 §5); the exemptions are shown to staff, not decided here. Unconfirmed: no counsel.
//   * BR-6: every warning is passed with a reason (CRITICAL) or acknowledged, never a lock.
import { createHash } from "node:crypto";
import { ruleAt, type SnapRules } from "../../../../engine/corporate-rules.ts";
import type { CorpLevel, CorpSource, CorpStreamProposal } from "../../../../contracts/case-corporate.ts";

export type Band = "high_wage" | "low_wage";
type Threshold = SnapRules["wage_thresholds"][number];
type Restriction = SnapRules["restrictions"][number];

const sourceOf = (r: { source_ref?: unknown }): CorpSource => (r.source_ref ?? null) as CorpSource;
export const ymdToday = (now = new Date()) => now.toISOString().slice(0, 10); // utc-day: the rule tables' dates are calendar days

/** The province's threshold row current on the day, across the released corporate combinations' rule sets: rows equal
 *  but for `applies_to` are one row (their combinations merged). Two different current rows for one province are never
 *  read by picking one (BR-5): `ambiguous`, and the proposal says it cannot propose. */
export function thresholdOf(sets: SnapRules[] | null, province: string, onDate: string): { row: Threshold | null; ambiguous: boolean } {
  const merged = new Map<string, Threshold>();
  for (const r of (sets ?? []).flatMap((s) => s.wage_thresholds)) {
    const { applies_to, ...rest } = r, k = JSON.stringify(rest), had = merged.get(k);
    merged.set(k, had ? { ...had, applies_to: [...new Set([...had.applies_to, ...applies_to])] } : r);
  }
  const base = sets?.[0];
  if (!base) return { row: null, ambiguous: false };
  try { return { row: ruleAt([{ ...base, wage_thresholds: [...merged.values()] }], "wage_thresholds", (r) => r.region === province, onDate), ambiguous: false }; }
  catch { return { row: null, ambiguous: true }; }
}

/** The band a wage falls in against a threshold row (null: not known, or another currency). */
export function bandOf(t: Threshold | null, wageMinor: number, currency: string): Band | null {
  if (!t || t.hourly_cents === null || t.currency !== currency) return null;
  return wageMinor >= t.hourly_cents ? "high_wage" : "low_wage";
}

/** AG-17-8: the proposal, with the threshold read as it stands. `highWage` are the combinations the threshold row serves
 *  (its applies_to), released in this workspace; the data names no low-wage combination, so a low-wage proposal points to none. */
export function proposal(t: Threshold | null, wageMinor: number, currency: string, highWage: { id: string; key: string; label: string }[], ambiguous = false): CorpStreamProposal {
  const stream = bandOf(t, wageMinor, currency);
  const threshold = t ? { region: t.region, hourlyCents: t.hourly_cents, currency: t.currency, effectiveFrom: t.effective_from, source: sourceOf(t), sample: t.source_ref === "Sample" } : null;
  const why = ambiguous ? "The released rules hold two different wage thresholds for this province or territory on this day: choose the stream, and ask an author to correct the rules."
    : !t ? "No wage threshold is known for this province or territory on this day: choose the stream."
    : t.hourly_cents === null ? "The threshold for this province or territory is not known: choose the stream."
    : t.currency !== currency ? `The threshold is in ${t.currency}; the wage is in ${currency}, so they are not compared: choose the stream.`
    : `The wage is ${stream === "high_wage" ? "at or above" : "below"} the threshold for ${t.region} (${t.hourly_cents} cents an hour, ${t.currency}${threshold!.sample ? ", Sample" : ""}).`;
  return { stream, combinations: stream === "high_wage" ? highWage.filter((c) => t!.applies_to.includes(c.key)) : [], threshold, why };
}

/** The row a stored threshold read keeps on the job (AG-17-8: value, source and date as they were read). */
export const thresholdRead = (p: CorpStreamProposal) => (p.threshold ? { ...p.threshold, stream: p.stream } : null);

export type JobFacts = {
  province: string; regionCodes: string[]; occupationRef: string; hourlyWageMinor: number; wageCurrency: string;
  prevailingWageMinor: number | null; positionsRequested: number; workforceTotal: number | null; workforceLowWage: number | null;
};
export type Warning = { code: string; level: CorpLevel; message: string; detail: Record<string, unknown>; fingerprint: string };
const fp = (code: string, detail: Record<string, unknown>) => createHash("sha256").update(`${code}|${JSON.stringify(detail)}`).digest("hex").slice(0, 24);
export const warn = (code: string, level: CorpLevel, message: string, detail: Record<string, unknown>): Warning => ({ code, level, message, detail, fingerprint: fp(code, detail) });

/** AG-17-10: the prevailing-wage row for the occupation in the location's regions (its region codes first, then its
 *  province), current on the day; null when the release holds none or its value is not known. */
export function prevailingOf(sets: SnapRules[] | null, f: Pick<JobFacts, "occupationRef" | "regionCodes" | "province">, onDate: string) {
  for (const region of [...f.regionCodes, f.province]) {
    const r = ruleAt(sets, "prevailing_wages", (x) => x.occupation === f.occupationRef && x.region === region, onDate);
    if (r && r.hourly_cents !== null) return r;
  }
  return null;
}

/** The wage check stored on the job (CS-98a's CorpWageCheck), from the table's value or the one staff recorded. */
export function wageCheckOf(sets: SnapRules[] | null, f: JobFacts, onDate: string): { check: "NOT_CHECKED" | "MEETS" | "BELOW"; prevailing: number | null; from: "table" | "recorded" | null } {
  const row = prevailingOf(sets, f, onDate);
  const prevailing = row?.hourly_cents ?? f.prevailingWageMinor;
  if (prevailing === null || prevailing === undefined) return { check: "NOT_CHECKED", prevailing: null, from: null };
  return { check: f.hourlyWageMinor < prevailing ? "BELOW" : "MEETS", prevailing, from: row ? "table" : "recorded" };
}

const applies = (r: Restriction, band: Band | null) => { const s = (r.exemptions as Record<string, unknown> | null)?.stream; return s === undefined || s === band; };

/** The set-up warnings of a file (AG-17-10, AG-17-11), each with a fingerprint of the facts it was raised on. */
export function warningsOf(sets: SnapRules[] | null, f: JobFacts, onDate: string): Warning[] {
  const out: Warning[] = [];
  const band = bandOf(thresholdOf(sets, f.province, onDate).row, f.hourlyWageMinor, f.wageCurrency);
  const wc = wageCheckOf(sets, f, onDate);
  if (wc.check === "BELOW") out.push(warn("PREVAILING_WAGE_BELOW", "CRITICAL", `The wage is below the prevailing wage for this occupation and region (${wc.prevailing} cents an hour, ${wc.from === "table" ? "from the release's table" : "as recorded"}).`, { wage: f.hourlyWageMinor, prevailing: wc.prevailing, from: wc.from }));
  const rows = (sets ?? []).flatMap((s) => s.restrictions).filter((r) => r.effective_from <= onDate && (r.effective_to === undefined || onDate < r.effective_to) && applies(r, band));
  const regions = new Set([...f.regionCodes, f.province]);
  for (const r of rows.filter((x) => x.kind === "REFUSAL_TO_PROCESS" && x.region !== null && regions.has(x.region) && (x.occupation_or_sector === null || x.occupation_or_sector === f.occupationRef)))
    out.push(warn("REFUSAL_TO_PROCESS", "CRITICAL", `This work location is on the refusal-to-process list for ${band === "low_wage" ? "low-wage positions" : "this stream"}; check the exemptions before you go on.`, { region: r.region, effectiveFrom: r.effective_from, exemptions: r.exemptions ?? null, sample: r.source_ref === "Sample" }));
  const caps = rows.filter((x) => x.kind === "LOW_WAGE_CAP" && x.cap_share_percent !== null);
  const cap = caps.find((x) => x.occupation_or_sector === f.occupationRef) ?? caps.find((x) => x.occupation_or_sector === null || x.occupation_or_sector.endsWith(".any"));
  if (cap) {
    if (f.workforceTotal === null || f.workforceLowWage === null) out.push(warn("WORKFORCE_FIGURES_MISSING", "MAJOR", "Record the workforce at the location (all employees and low-wage temporary foreign workers) so the low-wage cap can be checked. Sample: until the pre-filing questionnaire exists.", { cap: cap.cap_share_percent }));
    else {
      const counted = Math.max(f.workforceTotal, cap.small_employer_threshold ?? 0), share = ((f.workforceLowWage + f.positionsRequested) * 100) / Math.max(counted, 1);
      if (share > cap.cap_share_percent!) out.push(warn("LOW_WAGE_CAP", "CRITICAL", `Low-wage temporary foreign workers would be ${Math.round(share * 10) / 10}% of the workforce at the location, above the ${cap.cap_share_percent}% cap.`, { cap: cap.cap_share_percent, counted, lowWage: f.workforceLowWage, positions: f.positionsRequested, sample: true }));
    }
  }
  return out;
}
