// UI-9 (UI-SHELL-POLISH concept §11.3, P-1060; §13 G5, G12, G16): the case page's tabs, each its own address, and the
// sections inside each tab. Pure, no React: tests/check_ui9_case_tabs.ts runs it on plain data.
//
// * One row of real tabs: Overview · People · Documents · Forms · Review · Submission and fees · Notes (Steps joins
//   Overview: the case's story; G16). Overview is the case's own address (/cases/:id), every other tab /cases/:id/<slug>;
//   /cases/:id/overview is the same page as /cases/:id.
// * The Review tab's address is /cases/:id/findings: /cases/:id/review is the review-run page (runtime/review.tsx), which
//   other pages and tests already link to (question for the tech lead on the PR).
// * IR-6's in-page addresses (#documents, #forms-h, #agent-view …) land on the tab that holds them, keeping the hash so the
//   page still goes to the place inside the tab (tabForAnchor, oldAddress).
// * Sections inside a tab are listed in a vertical "On this tab" list with a scroll-spy (currentSection): never tabs.

export type CaseTabKey = "overview" | "people" | "documents" | "forms" | "review" | "submission" | "notes";
export type CaseTab = { key: CaseTabKey; label: string; slug: string };

export const CASE_TABS: readonly CaseTab[] = [
  { key: "overview", label: "Overview", slug: "" },
  { key: "people", label: "People", slug: "people" },
  { key: "documents", label: "Documents", slug: "documents" },
  { key: "forms", label: "Forms", slug: "forms" },
  { key: "review", label: "Review", slug: "findings" },
  { key: "submission", label: "Submission and fees", slug: "submission" },
  { key: "notes", label: "Notes", slug: "notes" },
] as const;

/** The route segments the case page answers besides its own address (App.tsx's case routes and cases.tsx read these). */
export const CASE_TAB_SLUGS = ["overview", ...CASE_TABS.map((t) => t.slug).filter(Boolean)] as const;

export const tabOf = (key: CaseTabKey): CaseTab => CASE_TABS.find((t) => t.key === key)!;

/** The tab's address. A hash (with or without "#") is kept after it. */
export function caseTabPath(caseId: string, key: CaseTabKey, hash = ""): string {
  const slug = tabOf(key).slug, h = hash && !hash.startsWith("#") ? `#${hash}` : hash;
  return `/cases/${encodeURIComponent(caseId)}${slug ? `/${slug}` : ""}${h}`;
}

/** The tab a route segment names, in any letter case (breaker m4): none (the case's own address) or "overview" → Overview;
 *  an unknown segment → null. */
export function tabFromSegment(segment: string | undefined | null): CaseTabKey | null {
  const s = segment?.toLowerCase();
  if (!s || s === "overview") return "overview";
  return CASE_TABS.find((t) => t.slug && t.slug === s)?.key ?? null;
}

/** Where order matters the tab ends with "Next: <tab>" (one secondary button; the header keeps the only filled one, G12).
 *  Overview has none (the header's primary is the case's next step); Notes ends the row. */
const NEXT: Partial<Record<CaseTabKey, CaseTabKey>> = { people: "documents", documents: "forms", forms: "review", review: "submission" };
export const nextTabOf = (key: CaseTabKey): CaseTab | null => (NEXT[key] ? tabOf(NEXT[key]!) : null);

/** Each tab's sections, by the id of the heading (or block) the section components already draw. Only those on the page
 *  are listed; a tab with fewer than two shows no list. The section files are not edited (they belong to bug batches). */
export const TAB_SECTIONS: Record<CaseTabKey, readonly { id: string; label: string }[]> = {
  overview: [{ id: "overview", label: "Summary" }, { id: "stages-h", label: "Stages" }, { id: "gov-steps-h", label: "Government steps" }],
  people: [{ id: "people", label: "People and filings" }, { id: "earlier-facts-h", label: "Earlier facts" }, { id: "own-links", label: "Own links and privacy" }, { id: "agent-view-h", label: "Agent view" }],
  documents: [{ id: "documents-h", label: "Documents" }, { id: "channels-h", label: "How each form is filed" }, { id: "eligibility", label: "Eligibility" }],
  forms: [{ id: "forms-h", label: "Prepare application" }, { id: "readiness-h", label: "Ready to file" }],
  review: [{ id: "review-h", label: "Review" }],
  submission: [{ id: "submission-h", label: "Submission to IRCC" }, { id: "record-tasks-h", label: "Tasks" }, { id: "case-decision-h", label: "Decision and closing" }],
  notes: [{ id: "case-notes-h", label: "Notes and timeline" }],
};

/** IR-6's section addresses and the places inside them, by the tab that now holds them. */
const ANCHORS: Record<string, CaseTabKey> = {
  overview: "overview", steps: "overview", "stages-h": "overview", "gov-steps-h": "overview",
  people: "people", "earlier-facts-h": "people", "own-links": "people", "agent-view": "people", "agent-view-h": "people",
  documents: "documents", "documents-h": "documents", "channels-h": "documents", eligibility: "documents",
  forms: "forms", "forms-h": "forms", "readiness-h": "forms",
  review: "review", findings: "review", "review-h": "review",
  submission: "submission", "submission-h": "submission", "record-tasks-h": "submission", "case-decision-h": "submission",
  notes: "notes", "case-notes-h": "notes",
};
/** The Agent view's own places (questionnaire.tsx: a person's tab, a part, a "none apply" group, an answer line, which
 *  eligibility links to as #a-<subject>-<fact>, breaker M1): on People. */
const ANCHOR_PREFIXES: readonly [string, CaseTabKey][] = [["tab-", "people"], ["s-", "people"], ["none-apply-", "people"], ["a-", "people"]];

/** The tab an in-page address belongs to; null when it is not one of the case page's places. */
export function tabForAnchor(id: string): CaseTabKey | null {
  if (!id) return null;
  if (Object.hasOwn(ANCHORS, id)) return ANCHORS[id];
  return ANCHOR_PREFIXES.find(([p]) => id.startsWith(p))?.[1] ?? null;
}

/** The hash's id, decoded; "" for none or a malformed one (#%E0%A4%A: IR-6 break I1, never thrown). */
export function anchorOf(hash: string): string {
  try { return decodeURIComponent(hash.replace(/^#/, "")); } catch { return ""; }
}

/** An old in-page address on the case's page (/cases/:id#documents): where it now lives. A bare section address (#documents)
 *  becomes the tab itself (no hash: the tab opens at its top); a place inside a section keeps its hash. null: stay. */
export function oldAddress(caseId: string, current: CaseTabKey, hash: string): string | null {
  const id = anchorOf(hash), tab = tabForAnchor(id);
  if (!tab || tab === current) return null;
  const sectionOnly = Object.hasOwn(ANCHORS, id) && (CASE_TABS.some((t) => t.key === id) || id === "findings");
  return caseTabPath(caseId, tab, sectionOnly ? "" : `#${encodeURIComponent(id)}`);
}

/** Scroll-spy: the current section is the last whose top has passed the line; at the page's end the last one. Each top is
 *  measured from the viewport's top (getBoundingClientRect().top). Never reads the page itself. */
export function currentSection(tops: readonly { id: string; top: number }[], line: number, atEnd: boolean): string | null {
  if (!tops.length) return null;
  if (atEnd) return tops[tops.length - 1].id;
  let now = tops[0].id;
  for (const t of tops) if (t.top <= line) now = t.id;
  return now;
}

/** Each tab's scroll position, per case, kept for this browser tab's life: going back to a tab puts it where it was. */
export function scrollMemory() {
  const at = new Map<string, number>();
  const key = (caseId: string, tab: CaseTabKey) => `${caseId}|${tab}`;
  return {
    save: (caseId: string, tab: CaseTabKey, y: number) => { at.set(key(caseId, tab), Math.max(0, Math.round(y))); },
    read: (caseId: string, tab: CaseTabKey): number | null => at.get(key(caseId, tab)) ?? null,
  };
}

/** The count badge: what needs you on the tab (Documents: the documents still missing). 0 or unknown: no badge. */
export function badgeWords(n: number | null | undefined, label: string): string | null {
  return n && n > 0 ? `${n} ${label}` : null;
}
