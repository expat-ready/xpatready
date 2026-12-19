// CS-98d part 2 (R1.98; brief night/briefs/2026-12-19-2.md): the LMIA file's after-submission checks and its validity
// clock, pure. They read only the rule tables the file's pinned release carries and hold no immigration value of their
// own (AG-17-6): a length not known reads "not known", a Sample row arms no reminder (P-412 F13 (b)).
//   * AG-17-38: where the stream's advertising rules require a channel to stay active until the decision (an advertising
//     row with `stays_active_until_decision`), a submitted, undecided, open file with no channel of that requirement's
//     kinds posted today → ONE MAJOR naming the requirements. A channel is posted today when it started on or before
//     today and has no end date or ends today or later.
//   * AG-17-40 (SA1B-D132): on approval the validity clock starts on the decision date staff entered from ESDC's letter;
//     its length is the validity row of the file's combination current on that date (DAYS or MONTHS, a month added as
//     calendar months, the day clamped to the month's last); the reminders are that row's `reminder_days` before the end.
import type { SnapRules } from "../../../../engine/corporate-rules.ts";
import { addDays, type Requirement } from "./advertising-clock.ts";
import { warn, type Warning } from "./checks.ts";

/** The after-submission warnings' codes (the summary lists them under Submitted, not Set-up). */
export const AFTER_CODES = new Set(["NO_CHANNEL_ACTIVE"]);

type Span = { kind: string; startOn: string; endOn: string | null };
const posted = (c: Span, today: string) => c.startOn <= today && (c.endOn === null || c.endOn >= today);

/** AG-17-38: the MAJOR, or none. `requirements` are the stream's (advertising-clock.ts `requirementsOf`). */
export function afterSubmissionWarningsOf(f: { open: boolean; submittedOn: string | null; decided: boolean; today: string; requirements: Requirement[]; channels: Span[] }): Warning[] {
  if (!f.open || !f.submittedOn || f.decided) return [];
  const missing = f.requirements.filter((r) => r.activeUntilDecision && !f.channels.some((c) => r.kinds.includes(c.kind) && posted(c, f.today)));
  if (!missing.length) return [];
  const kinds = [...new Set(missing.flatMap((r) => r.kinds))].sort();
  // Review p2 I1 (I2): each requirement's latest end date is in the fingerprint, so an acknowledgement holds while this
  // lapse lasts and a later lapse (posted again, then ended again) is a new warning, never one already passed.
  const lapses = missing.map((r) => ({ requirement: r.key, lastEnd: f.channels.filter((c) => r.kinds.includes(c.kind)).map((c) => c.endOn ?? "").sort().at(-1) || null })).sort((a, b) => a.requirement.localeCompare(b.requirement));
  return [warn("NO_CHANNEL_ACTIVE", "MAJOR", `The advertising rules for this stream require a channel to stay posted until the decision, and none is posted now (${kinds.join(", ")}${missing.some((r) => r.sample) ? "; Sample rule" : ""}). Post it again, or record why.`,
    { requirements: lapses, sample: missing.some((r) => r.sample) })];
}

type Validity = SnapRules["validity"][number];
const current = (r: { effective_from: string; effective_to?: string }, on: string) => r.effective_from <= on && (r.effective_to === undefined || on < r.effective_to);

/** Calendar months added to a day; the day of month clamped to the target month's last (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);   // utc-day: calendar dates, no zone
}

export type ValidityClock = {
  state: "NOT_STARTED" | "NOT_KNOWN" | "RUNNING" | "ENDED";
  startsOn: string | null; endsOn: string | null; length: number | null; unit: "DAYS" | "MONTHS" | null;
  sample: boolean; source: unknown; reminders: { daysBefore: number; on: string }[]; words: string;
};

/** AG-17-40: the clock of an approved file (decidedOn: the letter's date), read on `today`. Two different current rows
 *  for the combination are never settled by picking one (BR-5): "not known", with the reason. */
export function validityOf(rules: SnapRules[] | null, combinationKey: string, decidedOn: string | null, today: string): ValidityClock {
  const none = (state: ValidityClock["state"], words: string, extra: Partial<ValidityClock> = {}): ValidityClock => ({ state, startsOn: decidedOn, endsOn: null, length: null, unit: null, sample: false, source: null, reminders: [], words, ...extra });
  if (!decidedOn) return none("NOT_STARTED", "Starts on the approval's decision date.");
  const rows = [...new Map((rules ?? []).flatMap((s) => s.validity).filter((r) => r.applies_to.includes(combinationKey) && current(r, decidedOn))
    .map((r): [string, Validity] => { const { applies_to, ...rest } = r; void applies_to; return [JSON.stringify(rest), r]; })).values()];
  if (rows.length > 1) return none("NOT_KNOWN", "Not known: the released rules hold two different validity rows for this stream on the decision date. Ask an author to correct the rules.");
  const r = rows[0];
  if (!r) return none("NOT_KNOWN", "Not known: the release carries no validity rule for this stream.");
  const sample = r.source_ref === "Sample" || r.source_ref === undefined;
  if (r.length === null) return none("NOT_KNOWN", "Not known: the validity length in the released rules is not known.", { unit: r.unit, sample, source: r.source_ref ?? null });
  const endsOn = r.unit === "MONTHS" ? addMonths(decidedOn, r.length) : addDays(decidedOn, r.length);
  const reminders = sample ? [] : [...new Set(r.reminder_days)].sort((a, b) => b - a).map((n) => ({ daysBefore: n, on: addDays(endsOn, -n) }));
  const ended = today > endsOn;   // valid on its last day
  return { state: ended ? "ENDED" : "RUNNING", startsOn: decidedOn, endsOn, length: r.length, unit: r.unit, sample, source: r.source_ref ?? null, reminders,
    words: `${ended ? "Ended" : "Valid until"} ${endsOn} (${r.length} ${r.unit === "MONTHS" ? "month" : "day"}${r.length === 1 ? "" : "s"} from ${decidedOn}${sample ? ", Sample rule: no reminder" : ""}).` };
}
