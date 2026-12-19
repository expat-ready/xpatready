// CL-A (bug cluster A, R1.80; QA-1345): the Content shell's route guard, in one place. App.tsx's Shell draws Content's
// pages for the configuration people; a case person (a case officer, a representative, a client) at a Content address
// is told the page is not theirs, with the way to their cases (QA-54). That notice is only for a Content page that
// exists: an address no Content page answers is Page not found with "Go to your home" for them too, as it is signed out
// and for the Configuration author (IR-12 BR-6), so a mistyped address never reads as a real page they are refused.
// STUDIO_PAGES is the Shell's route table's paths, in its order; tests/check_cluster_a_shell_route_guard.ts holds the two
// lists equal, so a new Content page added to one and not the other fails there.
import { matchPath } from "react-router-dom";

export const STUDIO_PAGES = [
  "/content", "/start", "/review", "/structure", "/review/change/:id", "/review/proposals", "/review/batch/:id", "/review/merge/:id",
  "/review/held/:id", "/review/edition/:id", "/review/form-fields/:id", "/c/:id", "/c/:id/:tab", "/c/:id/jobs/:jobId",
  "/library/fields", "/library/fields/:key", "/library/sections", "/library/documents", "/library/forms", "/library/checks",
  "/library/rules", "/release", "/ai", "/ai/:batchId", "/releases", "/activity",
] as const;

/** Is this address one of Content's own pages (the router's own matching: a trailing slash and letter case as it reads them)? */
export const isStudioPage = (pathname: string) => STUDIO_PAGES.some((path) => matchPath({ path, end: true, caseSensitive: false }, pathname) !== null);

/** What the Shell shows a person at this address: Content's page, the case person's "not for you" notice, or Page not found. */
export function shellView(pathname: string, casePerson: boolean): "page" | "not-for-case-person" | "not-found" {
  if (!casePerson) return "page";   // the Shell's own routes decide, its last one Page not found with "Back to Content"
  return isStudioPage(pathname) ? "not-for-case-person" : "not-found";
}
