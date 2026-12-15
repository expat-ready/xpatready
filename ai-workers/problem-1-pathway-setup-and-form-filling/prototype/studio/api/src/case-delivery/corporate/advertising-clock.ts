// CS-98c part 1 (R1.80; BACKLOG CS-98c; brief design/briefs/CS-98c.md): the advertising clock and the recruitment
// warnings of an LMIA file, pure. They read only the rule tables the file's pinned release carries (engine/corporate-rules.ts),
// and hold no immigration value of their own (AG-17-6): a minimum or window not known reads "not known".
//   * AG-17-23@616923e8: each required channel runs for at least the stream's minimum number of CONSECUTIVE days inside
//     the window; the file's clock shows "day X of Y" for the least-advanced required channel. A day counts once it has
//     passed: a channel started 10 days ago has run 10 days ("day 10 of 28"); an ended channel ran start..end inclusive.
//     Channels of one kind make one run; a gap of a day restarts it. A run that already met the minimum keeps counting.
//   * Window: the minimum must fall inside the `window_days` before submission. An ended run's latest submission date is
//     end + window - minimum + 1 (the last day it may be submitted on); a run still posted keeps moving with the days and has none (AG-17-24@e402b00f).
//   * AG-17 §6.C's states: not started → running → minimum met → window closing → expired (CRITICAL), or satisfied on
//     submission within the window; an ended run short of the minimum is "too short" (§3.4, CRITICAL).
//   * BR-8: the requirements are the advertising rows whose channel kind belongs to the file's stream (the CHANNEL_KIND
//     list's `flags.stream`), and only channels logged on this file are read, so a new file after Change stream starts at
//     "not started".
//   * AG-17-27@e41b355f, BR-7: candidates whose residence status is flagged `needs_rejection_reason`, with an outcome not
//     flagged `hired` and no reason, raise ONE combined CRITICAL, not one each.
//   * AG-17-32@7c77d1f8, BR-2: an ad's wage, hours or location different from the job's → CRITICAL naming the field and
//     the ad; `dutiesMatch` false → CRITICAL. (The job offer is AG17-OFFER's, which checks it with the same rule.)
//   * AG-17-29@d2cad3df, §3.4: proof missing for one or more channels → one combined MAJOR; a required channel kind with no
//     channel once advertising has started → CRITICAL. The after-submission "no channel active" MAJOR is CS-98d's.
import type { SnapRules } from "../../../../engine/corporate-rules.ts";
import { warn, type Warning } from "./checks.ts";

/** The recruitment warnings' codes (the file summary keeps them out of Set-up, under Advertising & recruitment). */
export const RECRUITMENT_CODES = new Set(["ADVERTISING_EXPIRED", "ADVERTISING_TOO_SHORT", "REQUIRED_CHANNEL_MISSING", "PROOF_MISSING", "REJECTION_REASON_MISSING", "AD_DIFFERS"]);

/** Sample (no official source: a working margin, not a rule): "window closing" shows this many days before the latest
 *  submission date. */
export const CLOSING_DAYS = 7;

type Adv = SnapRules["advertising"][number];
type Ref = SnapRules["reference_lists"][number];
export type ClockState = "NOT_KNOWN" | "NOT_STARTED" | "RUNNING" | "TOO_SHORT" | "MINIMUM_MET" | "WINDOW_CLOSING" | "EXPIRED" | "SATISFIED";
export type Span = { kind: string; startOn: string; endOn: string | null };
export type Requirement = { key: string; kinds: string[]; min: number | null; window: number | null; sample: boolean; activeUntilDecision: boolean };
export type ChannelClock = Requirement & { state: ClockState; day: number; words: string; runStart: string | null; earliestComplete: string | null; latestSubmission: string | null };

const DAY = 86_400_000;
export const addDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);   // utc-day: calendar dates, no zone
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
const current = <T extends { effective_from: string; effective_to?: string }>(rows: T[], on: string) => rows.filter((r) => r.effective_from <= on && (r.effective_to === undefined || on < r.effective_to));

/** A reference list's rows current on the day, by code. */
export function refsOf(rules: SnapRules[] | null, list: Ref["list"], on: string): Map<string, Ref> {
  return new Map(current((rules ?? []).flatMap((s) => s.reference_lists), on).filter((r) => r.list === list).map((r) => [r.code, r]));
}
const flag = (r: Ref | undefined, k: string) => (r?.flags as Record<string, unknown> | null | undefined)?.[k];

/** The stream a channel kind belongs to (null: the list does not say). */
export const streamOfKind = (kinds: Map<string, Ref>, kind: string) => { const s = flag(kinds.get(kind), "stream"); return typeof s === "string" ? s : null; };

/** The file's wage band from its confirmed combination (corp_job.stream holds the combination key): as CS-98b's proposal
 *  reads it (checks.ts `proposal`), the combinations a wage-threshold row serves (its applies_to) are high-wage; any
 *  other is low-wage. */
export const bandOfCombination = (rules: SnapRules[] | null, combinationKey: string) =>
  (rules ?? []).some((s) => s.wage_thresholds.some((r) => r.applies_to.includes(combinationKey))) ? "high_wage" : "low_wage";

/** BR-8: the stream's advertising requirements: each REQUIRED row one, the ONE_OF rows together one (any of their kinds). */
export function requirementsOf(rules: SnapRules[] | null, stream: string, on: string): Requirement[] {
  const kinds = refsOf(rules, "CHANNEL_KIND", on);
  const rows = current((rules ?? []).flatMap((s) => s.advertising), on).filter((r) => { const s = r.channel_kind ? streamOfKind(kinds, r.channel_kind) : null; return s === null || s === stream; });
  const one = (key: string, rs: Adv[]): Requirement => ({ key, kinds: rs.map((r) => r.channel_kind ?? "").filter(Boolean),
    min: rs.some((r) => r.min_consecutive_days === null) ? null : Math.max(...rs.map((r) => r.min_consecutive_days!)),
    window: rs.some((r) => r.window_days === null) ? null : Math.min(...rs.map((r) => r.window_days!)),
    sample: rs.some((r) => r.source_ref === "Sample" || r.source_ref === undefined), activeUntilDecision: rs.some((r) => r.stays_active_until_decision) });
  const req = rows.filter((r) => r.channel_requirement === "REQUIRED").map((r) => one(r.channel_kind ?? "required", [r]));
  const anyOf = rows.filter((r) => r.channel_requirement === "ONE_OF");
  return anyOf.length ? [...req, one("one_of", anyOf)] : req;
}

/** `end`: the latest end date recorded on a run still posted (null when a channel of it has none). */
type Run = { start: string; last: string; days: number; open: boolean; end: string | null };
/** Every run of consecutive days of these channels, oldest first, counted to `upTo` (the day before it is the last that counted). */
export function runsOf(spans: Pick<Span, "startOn" | "endOn">[], upTo: string): Run[] {
  const yesterday = addDays(upTo, -1), runs: Omit<Run, "days">[] = [];
  const ps = spans.filter((s) => s.startOn <= upTo).map((s) => ({ start: s.startOn, last: s.endOn && s.endOn < yesterday ? s.endOn : yesterday, open: !s.endOn || s.endOn >= upTo, end: s.endOn ?? null }))
    .sort((a, b) => a.start.localeCompare(b.start));
  for (const p of ps) {
    const run = runs.at(-1);
    if (run && p.start <= addDays(run.last, 1)) runs[runs.length - 1] = { start: run.start, last: p.last > run.last ? p.last : run.last, open: run.open || p.open, end: run.end === null || p.end === null ? null : p.end > run.end ? p.end : run.end };
    else runs.push({ ...p });
  }
  return runs.map((r) => ({ ...r, days: Math.max(0, daysBetween(r.start, r.last) + 1) }));
}
/** The latest run (a gap restarts the count). */
export const runOf = (spans: Pick<Span, "startOn" | "endOn">[], upTo: string): Run | null => runsOf(spans, upTo).at(-1) ?? null;

/** One requirement's clock on a day, before submission (`submittedOn` null) or at it. Runs are counted per channel kind,
 *  so two kinds of a ONE_OF group never join into one run (review r1 I2). A run that met the minimum still counts after
 *  the channel is reposted (review r1 I1): the requirement is read from its best run, and "day X of Y" from the current
 *  run only while no run still counts. */
export function clockOf(req: Requirement, spans: Span[], today: string, submittedOn: string | null): ChannelClock {
  const base = { ...req, day: 0, runStart: null, earliestComplete: null, latestSubmission: null };
  if (req.min === null || req.window === null) return { ...base, state: "NOT_KNOWN", words: "not known: the release holds no minimum or window" };
  const min = req.min, window = req.window, at = submittedOn ?? today;
  const runs = req.kinds.flatMap((k) => runsOf(spans.filter((s) => s.kind === k), at));
  if (!runs.length) return { ...base, state: "NOT_STARTED", words: "not started" };
  const latest = (r: Run) => (r.open ? null : addDays(r.last, window - min + 1));
  // A run carries dates only if it can reach the minimum: it already has, or it is still posted with no recorded end
  // before the minimum. An ad recorded to end short of it never completes (fresh reviews I1 on 8b5ed3b69e and 2c03d4953a).
  const reaches = (r: Run) => r.days >= min || (r.open && (r.end === null || daysBetween(r.start, r.end) + 1 >= min));
  const view = (r: Run) => ({ ...base, day: r.days, runStart: r.start, earliestComplete: reaches(r) ? addDays(r.start, min) : null, latestSubmission: reaches(r) ? latest(r) : null });
  // A run that ended short of the minimum can never complete: it carries no dates (fresh review I1).
  const undated = { earliestComplete: null, latestSubmission: null };
  const met = runs.filter((r) => r.days >= min);
  const best = (rs: Run[]) => [...rs].sort((a, b) => Number(b.open) - Number(a.open) || (latest(b) ?? "").localeCompare(latest(a) ?? "") || b.days - a.days)[0];
  const current = [...runs].sort((a, b) => Number(b.open) - Number(a.open) || b.last.localeCompare(a.last) || b.days - a.days)[0];
  if (submittedOn) {
    const inWindow = (r: Run) => daysBetween(r.start > addDays(at, -window) ? r.start : addDays(at, -window), r.last) + 1;
    const fits = runs.filter((r) => inWindow(r) >= min);
    if (fits.length) return { ...view(best(fits)), state: "SATISFIED", words: "satisfied" };
    return met.length ? { ...view(best(met)), state: "EXPIRED", words: "expired" } : { ...view(current), ...undated, state: "TOO_SHORT", words: `too short: day ${current.days} of ${min}` };
  }
  const valid = met.filter((r) => r.open || today <= latest(r)!);
  if (valid.length) {
    const r = view(best(valid));
    if (r.latestSubmission && daysBetween(today, r.latestSubmission) <= CLOSING_DAYS) return { ...r, state: "WINDOW_CLOSING", words: `window closing: submit by ${r.latestSubmission}` };
    return { ...r, state: "MINIMUM_MET", words: "minimum met" };
  }
  const of = `day ${current.days} of ${min}`;
  if (current.open) return { ...view(current), state: "RUNNING", words: of };
  return met.length ? { ...view(best(met)), state: "EXPIRED", words: "expired" } : { ...view(current), ...undated, state: "TOO_SHORT", words: `too short: ended at ${of}` };
}

const PROGRESS: Record<ClockState, number> = { NOT_KNOWN: -1, EXPIRED: 0, TOO_SHORT: 0, NOT_STARTED: 1, RUNNING: 2, WINDOW_CLOSING: 3, MINIMUM_MET: 4, SATISFIED: 5 };
/** AG-17-23, -24: the file's clock (its least-advanced requirement) and its two dates. */
export function fileClockOf(reqs: Requirement[], spans: Span[], today: string, submittedOn: string | null) {
  const channels = reqs.map((q) => clockOf(q, spans, today, submittedOn));
  const least = [...channels].sort((a, b) => PROGRESS[a.state] - PROGRESS[b.state] || a.day / (a.min ?? 1) - b.day / (b.min ?? 1))[0] ?? null;
  const known = channels.every((c) => c.state !== "NOT_KNOWN") && channels.length > 0;
  const dates = channels.map((c) => c.earliestComplete), lates = channels.map((c) => c.latestSubmission).filter((d): d is string => !!d);
  return {
    words: !channels.length ? "not known: the release carries no advertising rule for this stream" : least!.words,
    leastAdvanced: least?.key ?? null, channels, sample: channels.some((c) => c.sample),
    earliestRecruitmentComplete: known && dates.every(Boolean) ? (dates as string[]).sort().at(-1)! : null,
    latestSubmission: lates.length ? lates.sort()[0] : null,
  };
}

export type RecruitmentFacts = {
  /** The confirmed combination's key (corp_job.stream). */
  stream: string; today: string; submittedOn: string | null;
  job: { hourlyWageMinor: number; hoursPerWeek: number; locationId: string };
  channels: (Span & { id: string; wherePosted: string; proofDocumentIds: string[]; adWageMinor: number | null; adHoursPerWeek: number | null; adLocationId: string | null; dutiesMatch: boolean | null })[];
  candidates: { id: string; residenceStatusRef: string | null; outcomeRef: string | null; rejectionReasonRef: string | null }[];
};
/** The recruitment warnings of a file (AG-17-29, §3.4), each with its fingerprint (checks.ts's `warn`). */
export function recruitmentWarningsOf(rules: SnapRules[] | null, f: RecruitmentFacts): Warning[] {
  const out: Warning[] = [];
  const clock = fileClockOf(requirementsOf(rules, bandOfCombination(rules, f.stream), f.today), f.channels, f.today, f.submittedOn);
  for (const c of clock.channels) {
    if (c.state === "EXPIRED") out.push(warn("ADVERTISING_EXPIRED", "CRITICAL", `Advertising for ${c.key} is expired: its ${c.min} consecutive days fall outside the ${c.window} days before ${f.submittedOn ? "submission" : "today"}${c.sample ? " (Sample rule)" : ""}.`, { requirement: c.key, runStart: c.runStart, latestSubmission: c.latestSubmission, submittedOn: f.submittedOn }));
    if (c.state === "TOO_SHORT") out.push(warn("ADVERTISING_TOO_SHORT", "CRITICAL", `Advertising for ${c.key} ran ${c.day} consecutive days, fewer than the ${c.min} needed${c.sample ? " (Sample rule)" : ""}.`, { requirement: c.key, runStart: c.runStart, days: c.day }));
    if (c.state === "NOT_STARTED" && f.channels.length) out.push(warn("REQUIRED_CHANNEL_MISSING", "CRITICAL", `No channel is logged for the required ${c.key}.`, { requirement: c.key }));
  }
  const noProof = f.channels.filter((c) => !c.proofDocumentIds.length);
  if (noProof.length) out.push(warn("PROOF_MISSING", "MAJOR", `${noProof.length} channel${noProof.length === 1 ? " has" : "s have"} no proof document: ${noProof.map((c) => c.wherePosted).join(", ")}.`, { channels: noProof.map((c) => c.id).sort() }));
  const statuses = refsOf(rules, "RESIDENCE_STATUS", f.today), outcomes = refsOf(rules, "CANDIDATE_OUTCOME", f.today);
  const missing = f.candidates.filter((c) => c.residenceStatusRef && flag(statuses.get(c.residenceStatusRef), "needs_rejection_reason") === true && !(c.outcomeRef && flag(outcomes.get(c.outcomeRef), "hired") === true) && !c.rejectionReasonRef);
  if (missing.length) out.push(warn("REJECTION_REASON_MISSING", "CRITICAL", `${missing.length} candidate${missing.length === 1 ? " needs" : "s need"} a rejection reason.`, { count: missing.length, candidates: missing.map((c) => c.id).sort() }));   // fresh2 I1: the fingerprint names who, so a waiver never covers another applicant
  for (const c of f.channels) {
    const diffs = [c.adWageMinor !== null && c.adWageMinor !== f.job.hourlyWageMinor ? "wage" : null, c.adHoursPerWeek !== null && c.adHoursPerWeek !== f.job.hoursPerWeek ? "hours" : null, c.adLocationId !== null && c.adLocationId !== f.job.locationId ? "location" : null].filter((x): x is string => !!x);
    for (const field of diffs) out.push(warn("AD_DIFFERS", "CRITICAL", `The ${field} in the ad on ${c.wherePosted} differs from the job details.`, { channel: c.id, field, ad: field === "wage" ? c.adWageMinor : field === "hours" ? c.adHoursPerWeek : c.adLocationId, job: field === "wage" ? f.job.hourlyWageMinor : field === "hours" ? f.job.hoursPerWeek : f.job.locationId }));   // fresh2: a changed job value raises it again
    if (c.dutiesMatch === false) out.push(warn("AD_DIFFERS", "CRITICAL", `The duties in the ad on ${c.wherePosted} do not match the job details.`, { channel: c.id, field: "duties" }));
  }
  return out;
}
