// CS-98s1a: the LMIA screens' shared words (concept screens/CS-98-lmia/concept.md r2 §5) and the file page's address.
/** The file page (concept §4 Routes): the Recruitment step is this slice's only step. */
export const filePath = (caseId: string) => `/clients/lmia-files/${encodeURIComponent(caseId)}#recruitment`;
/** Concept §5: the Sample tooltip. */
export const SAMPLE_TIP = "Not read from ESDC yet. Shown so the flow can be tried; the real figure comes from ESDC's page with its date.";
/** BR-11's channel states, in the concept's words. */
export const CLOCK_STATE: Record<string, { word: string; tone: "neutral" | "info" | "ok" | "warn" | "danger" }> = {
  NOT_KNOWN: { word: "Not known", tone: "neutral" }, NOT_STARTED: { word: "Not started", tone: "neutral" }, RUNNING: { word: "Running", tone: "info" },
  MINIMUM_MET: { word: "Minimum met", tone: "ok" }, WINDOW_CLOSING: { word: "Window closing", tone: "warn" }, EXPIRED: { word: "Expired", tone: "danger" },
  TOO_SHORT: { word: "Too short", tone: "danger" }, SATISFIED: { word: "Satisfied", tone: "ok" },
};
/** An option's words with " (Sample)" after a Sample value, except in recording mode (copy lint: a film can hide it). */
export const withSample = (label: string, sample: boolean | undefined, recording: boolean) => (sample && !recording ? `${label} (Sample)` : label);
/** Used only when the release holds no list of its own (the candidate lists are not in the release yet): Sample words. */
/** `rejected` asks for a reason on screen; `hired` takes none (break report #1, #4). */
export const SAMPLE_OUTCOMES = [{ code: "sample.rejected", label: "Rejected", sample: true, rejected: true }, { code: "sample.withdrew", label: "Withdrew", sample: true }, { code: "sample.hired", label: "Hired", sample: true, hired: true }];
export const SAMPLE_REASONS = [{ code: "sample.experience", label: "Does not have the experience the job needs", sample: true }, { code: "sample.qualification", label: "Does not hold the qualification the job needs", sample: true },
  { code: "sample.no_interview", label: "Did not come to the interview", sample: true }, { code: "sample.declined_offer", label: "Declined the offer", sample: true }];
/** Days from `from` to `to`, both yyyy-mm-dd (the server's day, never the browser's clock). */
const ymd = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
/** Break report #2: one channel's own run on the file's day: not started, "day X of N" while it runs, "ran X days" once it ended. */
export function channelRun(c: { startOn: string; endOn: string | null }, today: string, min: number | null): string {
  if (c.startOn > today) return `starts ${c.startOn}`;
  const ended = c.endOn !== null && c.endOn < today;
  const days = Math.round(((ended ? ymd(c.endOn!) : ymd(today)) - ymd(c.startOn)) / 86_400_000) + 1;
  return ended ? `ran ${days} day${days === 1 ? "" : "s"}${min !== null ? ` of ${min}` : ""}` : `day ${days}${min !== null ? ` of ${min}` : ""}`;
}
