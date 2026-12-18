// BUG-BATCH B (P-1109, P-1102; film path, screens and runtime words): the rules behind the batch's Minor fixes on the
// Content pages and the firm's pages, kept here without React so `tests/check_bug_batch_b.ts` reads each one without a
// server. Each export names its row.
import { TABS } from "../../../contracts/workspace.ts";

// ---- QA-1344
/** QA-1344: a Content page whose own item the server does not find (404) shows the one not-found body (IR-12 BR-6,
 *  components/not-found-page.tsx) with the area's way back, never the API's sentence ("removed by a reset", "the demo may
 *  have been reset") under a title of its own. Any other refusal keeps the page's own error state. */
export const isNotFound = (e: unknown): boolean => !!e && typeof e === "object" && (e as { status?: unknown }).status === 404;

/** QA-1344: a combination's address names a tab the page knows (or none, or one of the two old names it still moves on
 *  from); any other word is Page not found, never a silent move to Overview. */
export const knownTab = (t: string | undefined): boolean => t === undefined || t === "configuration" || t === "sources" || TABS.some((x) => x.key === t);

/** QA-1344: each Content area's one way back from a wrong id. */
export const CONTENT_BACK = {
  content: { to: "/content", label: "Back to Content" },
  review: { to: "/review", label: "Back to To review" },
  ai: { to: "/ai", label: "Back to AI work" },
  fields: { to: "/library/fields", label: "Back to fields" },
} as const;
