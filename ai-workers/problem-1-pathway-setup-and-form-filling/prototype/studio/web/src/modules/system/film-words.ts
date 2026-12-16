// QA-1309 (FILM-CONSOLE, Lead 3, 15 Dec): our console's internal words, as the film reads them. With recording mode on
// (IR-1, lib/demo-chrome.ts) the Integrations and Security settings pages show no "Stand-in", no requirement id after
// "Go-live value" and no "Sample:" aside; with it off every word stays as the API sends it, for us. Display only: the
// answer, the store and the version history are unchanged. No React, so the checks read the same words in Node.
import type { IntegrationItem } from "./integrations-contract.ts";   // with .ts: the api type check reaches this file through tests/check_qa1309_film_words.ts

/** The words a stand-in row reads in the film: it is still said plainly that nothing reaches the real service. */
export const FILM_STAND_IN = {
  state: "Demo service on this copy",
  whatToDo: "This copy uses a demo service, so nothing reaches the real service.",
} as const;

/** An adapter's name without "stand-in": the two the API names that way, and any other said plainly ("… (demo)"). */
const ADAPTERS: Record<string, string> = {
  "Local sign-in stand-in": "Local demo sign-in",
  "Billing stand-in (no card is charged)": "Demo billing (no card is charged)",
};
const unStandIn = (w: string) => ADAPTERS[w] ?? (/\bstand-in\b/i.test(w) ? `${w.replace(/\s*\bstand-in\b/gi, "").trim()} (demo)` : w);

/** One Integrations row as the film reads it (recording on); off, the row as it came. */
export function filmIntegration(i: IntegrationItem, recording: boolean): IntegrationItem {
  if (!recording) return i;
  const facts = Object.fromEntries(Object.entries(i.facts).map(([k, v]) => [k, unStandIn(v)]));
  if (i.state !== "STAND_IN") return { ...i, facts };
  return { ...i, facts, stateWords: FILM_STAND_IN.state, whatToDo: FILM_STAND_IN.whatToDo };   // a stale row is never STAND_IN (checks.ts)
}

/** A setting version's reason as the film reads it. Only the go-live versions we seeded (`changedBy` "seed:…", the test
 *  `whoWords` uses) lose their "(SA-…)" requirement id and their "Sample: …" sentence; a reason a staff member typed is
 *  never changed (fresh review, Important 1). Recording off: every reason as stored.
 *  "Go-live value (SA-12-28). Sample: the company's own domains are not named yet." → "Go-live value."
 *  "Go-live value (SA-12-28): 60 minutes idle, 12 hours absolute, enforced." → "Go-live value: 60 minutes idle, …" */
export function filmReason(v: { reason: string; changedBy: string }, recording: boolean): string {
  if (!recording || !v.changedBy.startsWith("seed:")) return v.reason;
  const out = v.reason
    .replace(/\s*\((?:SA|SR|PF)\d*-[\w.-]+\)/g, "")              // requirement ids in brackets
    .replace(/(^|[.:]\s+)Sample:[^.]*(?:\.|$)/g, "$1")             // a sentence that starts "Sample:"
    .replace(/\s+([.:,])/g, "$1").trim();
  return out || "Go-live value.";
}
