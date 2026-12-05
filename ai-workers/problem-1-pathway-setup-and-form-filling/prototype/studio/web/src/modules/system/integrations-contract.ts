// PF-119 part 2 (R1.119; SA-8-26, SA8-D15): the Integrations status page's shapes and words, with no React, so the browser
// check reads the same words in Node. The answer is part 1's `GET /api/system/integrations` (api/src/platform/integrations/
// checks.ts `list()`): one item per service, its state in words, key facts, the last error (time and redacted words) and,
// when it is not Working, what to do. The page only reads it: Refresh asks for the list again and never runs a check.
import { z } from "zod";

/** SA-07 v2.17 Appendix A, Platform row "Integrations status page — view, read-only (SA8-D15)": Owner, Admin, Support. */
export const INTEGRATIONS_KEY = "system/integration:view";

export const IntegrationState = z.enum(["WORKING", "NOT_WORKING", "STAND_IN", "NOT_SET_UP"]);
export type IntegrationState = z.infer<typeof IntegrationState>;
export const IntegrationItem = z.object({
  service: z.string(), label: z.string(),
  /** null: not checked yet (the first check runs within 5 minutes of the server starting). */
  state: IntegrationState.nullable(), stateWords: z.string(), stale: z.boolean(),
  facts: z.record(z.string(), z.string()), checkedAt: z.string().nullable(), lastSuccessAt: z.string().nullable(),
  lastError: z.object({ at: z.string(), words: z.string() }).nullable(), whatToDo: z.string().nullable(),
});
export type IntegrationItem = z.infer<typeof IntegrationItem>;
export const IntegrationsList = z.object({ items: z.array(IntegrationItem), readOnly: z.literal(true) });
export type IntegrationsList = z.infer<typeof IntegrationsList>;

/** Each state's icon (lucide-react's name) and tone; the words always come from the answer's `stateWords` (never colour
 *  alone: UXL-14, the console's health marks). `CHECKING` is the no-answer-yet state. */
export type StateLook = { icon: "check" | "x" | "flask" | "minus" | "clock"; tone: "ok" | "danger" | "info" | "neutral" | "warn" };
export const STATE_LOOK: Record<IntegrationState | "CHECKING", StateLook> = {
  WORKING: { icon: "check", tone: "ok" }, NOT_WORKING: { icon: "x", tone: "danger" }, STAND_IN: { icon: "flask", tone: "info" },
  NOT_SET_UP: { icon: "minus", tone: "neutral" }, CHECKING: { icon: "clock", tone: "neutral" },
};
export const lookOf = (i: IntegrationItem): StateLook => STATE_LOOK[i.state ?? "CHECKING"];

/** A fact's name in words; a name the page does not know is shown as the answer sends it. */
const FACT_NAMES: Record<string, string> = { adapter: "Adapter", region: "Region", productionAccess: "Production access", lastRun: "Last AI run", waiting: "Jobs waiting", failed: "Jobs failed", mode: "Mode" };
export const factName = (k: string) => FACT_NAMES[k] ?? k;
/** The facts in the page's own order (the names above first, then any other as sent): the store's JSON keeps no order
 *  (review r1 Nit 1). */
export const orderedFacts = (facts: Record<string, string>): [string, string][] => {
  const rank = (k: string) => { const i = Object.keys(FACT_NAMES).indexOf(k); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  return Object.entries(facts).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
};

export const INTEGRATIONS_COPY = {
  title: "Integrations",
  lead: "The state of each outside service ExpatReady uses, checked every 5 minutes. Read-only: nothing here changes a setting or runs a check.",
  refresh: "Refresh",
  refreshed: (at: string) => `List read again at ${at}.`,
  readAt: (at: string) => `Read at ${at}.`,
  loading: "Loading the integrations…",
  loadFailed: "Could not load the integrations. Please try again.",
  refreshFailed: "Could not read the list again; the lines below are from the last read.",
  empty: "No outside services are listed on this server.",
  facts: "Facts",
  lastChecked: "Last checked",
  lastSuccess: "Last success",
  lastError: "Last error",
  whatToDo: "What to do",
  never: "Never",
  noError: "None",
  summary: (n: Record<string, number>) => Object.entries(n).filter(([, c]) => c > 0).map(([w, c]) => `${c} ${w}`).join(" · "),
} as const;
