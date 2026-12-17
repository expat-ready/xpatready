// BULK-MINOR-E (bulk Minor lane E, screen wording, 16 Dec): the rules behind the web half of ten Minor fixes, kept here
// without React so `tests/check_bulk_minor_e.ts` reads each one without a server. Each export names its row.
import { LINK_FILE_WORDS } from "../../../contracts/person-link.ts";

// ---- QA-800
/** QA-800: a timeline line whose audit action is a bare verb comes from the API as "<entity>:<action>" ("case:opened",
 *  "case client:added"), so it is worded by what it is about, never "Other change". The ones a case's first lines use
 *  have their own words; any other reads "<Entity>: <action>". A dotted type ("case.closed") is not this rule's. */
const ENTITY_LINES: Record<string, string> = {
  "case:opened": "Case opened", "case:imported": "Case imported", "case:officer_assigned": "Case officer assigned",
  "case client:added": "Client record made", "person:added": "Person added to the case", "person:changed": "Travel plans changed",
  "case fact:answered": "Answer given", "case fact:re-confirmed": "Answer confirmed again", "section:confirmed": "Answers confirmed",
  "imported value:confirmed": "Imported answer confirmed", "row:added": "Entry added", "row:removed": "Entry removed", "group:answered": "List answered",
  "answer check:opened": "Check asked for",
  // Review nit 4: the only two bare-verb "case" lines besides the opening (findings.ts, case-stages.ts).
  "case:added": "Finding added by hand", "case:changed": "Stage key details changed",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The words of a "<entity>:<action>" type, or null for any other type (the caller's own words apply). `own` is the
 *  caller's table by action, checked first, so an action it already words ("uploaded") keeps its words. */
export function entityLineWords(type: string, own: Record<string, string> = {}): string | null {
  const at = type.indexOf(":");
  if (at <= 0) return null;
  const entity = type.slice(0, at), action = type.slice(at + 1);
  return ENTITY_LINES[type] ?? own[action] ?? `${cap(entity)}: ${action.replace(/[_-]+/g, " ")}`;
}

// ---- QA-847
/** QA-847: the upload's status line beside the button says the upload's progress, and is empty once the file's own line
 *  (a polite live region) says what happened, so "Uploaded ✓" is said once. Before the list holds the new file, the
 *  status line says the checking words itself. */
export function uploadStatusWords(up: { phase: string; words: string } | null | undefined, newFile: { removed: boolean } | null | undefined): string {
  if (!up || up.phase === "failed") return "";
  if (up.phase === "done") return newFile ? "" : LINK_FILE_WORDS.checking;
  return up.words;
}

// ---- QA-436
/** QA-436: once every filing in a round is approved, the review page says so and names the next step (Ready to file, where
 *  each submission is recorded); null while any filing is not approved. */
export function roundDoneWords(filings: { status: string; latest?: boolean; withdrawn?: unknown[] }[]): string | null {
  // Done only when each filing's approval is its latest round's and still stands: an older round, or an approval since
  // withdrawn (the row stays "approved" with Re-approve offered), is not done (review I-1).
  if (!filings.length || filings.some((f) => f.status !== "approved" || f.latest === false || (f.withdrawn?.length ?? 0) > 0)) return null;
  const n = filings.length;
  return `${n === 1 ? "The filing is" : n === 2 ? "Both filings are" : `All ${n} filings are`} approved. Next: Ready to file, where the case officer records each submission.`;
}

// ---- QA-378
/** QA-378: the Re-approve button names what changed: a different validated copy read back (not a fact) reads "Re-approve
 *  … to stamp the file that is filed"; any fact change keeps "changed form". `withdrawn_words` are the API's (FILE_WITHDRAWN). */
export const FILE_WITHDRAWN_START = "Approval withdrawn: the validated copy read back since";
export function reapproveWords(forms: { withdrawn_words?: string | null }[]): string {
  const n = forms.length, s = n === 1 ? "" : "s";
  return forms.length && forms.every((f) => (f.withdrawn_words ?? "").startsWith(FILE_WITHDRAWN_START))
    ? `Re-approve ${n} form${s} with the file now filed` : `Re-approve ${n} changed form${s}`;
}

// ---- QA-368
/** QA-368: the principal's Resend once the adult accepted their link (the server's kind "new") sends a new link that ends
 *  the one in use: the words say so before the press, and a confirm asks first. Null when Resend keeps the link working. */
export function resendEndsLinkWords(label: string, link: { state: string } | null | undefined, kind: string | undefined, toMasked: string): string | null {
  if (!link || link.state !== "accepted" || (kind ?? "new") !== "new") return null;
  return `${label} is using their link. Resend sends a new link to ${toMasked}: the one ${label} uses stops working, and they enter a new code.`;
}
