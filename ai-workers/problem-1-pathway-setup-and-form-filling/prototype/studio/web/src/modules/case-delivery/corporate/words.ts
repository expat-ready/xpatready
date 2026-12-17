// CS-98s1a: the LMIA screens' shared words (concept screens/CS-98-lmia/concept.md r2 §5) and the file page's address.
/** The file page (concept §4 Routes): the Recruitment step is this slice's only step. */
export const filePath = (caseId: string) => `/case-delivery/corporate/files/${encodeURIComponent(caseId)}#recruitment`;
/** Concept §5: the Sample tooltip. */
export const SAMPLE_TIP = "Not read from ESDC yet. Shown so the flow can be tried; the real figure comes from ESDC's page with its date.";
/** BR-11's channel states, in the concept's words. */
export const CLOCK_STATE: Record<string, { word: string; tone: "neutral" | "info" | "ok" | "warn" | "danger" }> = {
  NOT_KNOWN: { word: "Not known", tone: "neutral" }, NOT_STARTED: { word: "Not started", tone: "neutral" }, RUNNING: { word: "Running", tone: "info" },
  MINIMUM_MET: { word: "Minimum met", tone: "ok" }, WINDOW_CLOSING: { word: "Window closing", tone: "warn" }, EXPIRED: { word: "Expired", tone: "danger" },
  TOO_SHORT: { word: "Too short", tone: "danger" }, SATISFIED: { word: "Satisfied", tone: "ok" },
};
/** Used only when the release holds no list of its own (the candidate lists are not in the release yet): Sample words. */
export const SAMPLE_OUTCOMES = [{ code: "sample.rejected", label: "Rejected (Sample)" }, { code: "sample.withdrew", label: "Withdrew (Sample)" }, { code: "sample.hired", label: "Hired (Sample)" }];
export const SAMPLE_REASONS = [{ code: "sample.experience", label: "Does not have the experience the job needs (Sample)" }, { code: "sample.qualification", label: "Does not hold the qualification the job needs (Sample)" },
  { code: "sample.no_interview", label: "Did not come to the interview (Sample)" }, { code: "sample.declined_offer", label: "Declined the offer (Sample)" }];
