// PF-26s (R1.34; concept-addendum.md §3, §4, §8): the screen's rules for one person's data export, as pure functions so
// the browser check reads them in Node (no "@/" import here). The server decides who is offered the action
// (GET …/people/:personId/exports/allowed); these rules only read its answers.
import { z } from "zod";

/** The API's `STALE_MS` (platform/person-export/service.ts): a request QUEUED longer than this lost its build (§8.9). */
export const STALE_MS = 30 * 60_000;
/** How often the line asks again while an export is being prepared (§4, §8.9). */
export const POLL_MS = 5_000;
/** The API's `REASON_MAX` (service.ts RequestBody): the Why field's longest text, in characters. */
export const REASON_MAX = 300;

export const ExportView = z.object({ id: z.string(), personId: z.string(), state: z.string(), createdAt: z.string(), expiresAt: z.string().nullable() });
export type ExportView = z.infer<typeof ExportView>;
export const ExportList = z.object({ items: z.array(ExportView) });

/** §3: what the "More" button shows for the server's answer to `exports/allowed`. Loading, 403, 404, any other answer
 *  and a network error hide it (no flash of a button that then goes; the page itself works). */
export type Offer = "offered" | "unavailable" | "hidden";
export function offerOf(answer: { status: number; code?: string | null } | null): Offer {
  if (!answer) return "hidden";
  if (answer.status === 200) return "offered";
  if (answer.status === 503 && answer.code === "NOT_AVAILABLE_YET") return "unavailable";
  return "hidden";
}

/** §4 and §8.9: the line under the header, from this user's latest export of this person (the API lists the requester's
 *  own, newest first). A QUEUED export past STALE_MS has lost its build: it reads "Export failed" and polling stops.
 *  `expired` holds the ids whose download answered 410 (a legal hold keeps such a row READY in the list). */
export type Line = { kind: "preparing" } | { kind: "ready"; id: string; expiresAt: string | null } | { kind: "failed" } | { kind: "expired" } | null;
export function lineOf(latest: ExportView | undefined, now: number, expired: ReadonlySet<string> = new Set()): Line {
  if (!latest) return null;
  if (latest.state === "QUEUED") return now - Date.parse(latest.createdAt) < STALE_MS ? { kind: "preparing" } : { kind: "failed" };
  if (latest.state === "READY") return expired.has(latest.id) ? { kind: "expired" } : { kind: "ready", id: latest.id, expiresAt: latest.expiresAt };
  if (latest.state === "FAILED") return { kind: "failed" };
  if (latest.state === "EXPIRED") return { kind: "expired" };
  return null;
}
/** Polling runs only while the latest export is still being prepared and the workspace tab shows (§8.9). */
export const polls = (line: Line, shown: boolean) => shown && line?.kind === "preparing";

/** §8.10: the Why is trimmed before the required check; the platform's words. */
export const reasonProblem = (text: string): string | null => (text.trim() ? null : "This is required.");

/** §8.3 and §8.10: where a refused Send lands. 503 by code: NOT_AVAILABLE_YET → "Not available yet"; NOT_STARTED →
 *  "Export failed" + "Try again"; any other 503 → the API's title. A field message (fields.reason) shows on the field. */
export type Refusal = { to: "unavailable" } | { to: "failed" } | { to: "field"; text: string } | { to: "notice"; text: string };
export function refusalOf(status: number, problem: { title?: string; detail?: string; code?: string; fields?: Record<string, string> }): Refusal {
  if (status === 503 && problem.code === "NOT_AVAILABLE_YET") return { to: "unavailable" };
  if (status === 503 && problem.code === "NOT_STARTED") return { to: "failed" };
  if (status === 503) return { to: "notice", text: problem.title ?? "Not available" };
  const field = problem.fields?.reason;
  if (field) return { to: "field", text: field };
  return { to: "notice", text: problem.detail ?? problem.title ?? "Could not send. Please try again." };
}

/** §8.1: what a Download answer means. 200 → save the file; 410 → the expired state; 409 → the API's title; anything
 *  else (FILE_MISMATCH 500 included, or no answer) → one plain sentence. */
export const DOWNLOAD_FAILED = "Could not download the export. Please try again.";
export type DownloadOutcome = { to: "save" } | { to: "expired" } | { to: "error"; text: string };
export function downloadOutcomeOf(status: number | null, problem: { title?: string } = {}): DownloadOutcome {
  if (status === 200) return { to: "save" };
  if (status === 410) return { to: "expired" };
  if (status === 409) return { to: "error", text: problem.title ?? DOWNLOAD_FAILED };
  return { to: "error", text: DOWNLOAD_FAILED };
}
/** The file's name from Content-Disposition, else a plain one. */
export const fileNameOf = (disposition: string | null) => /filename="([^"]+)"/.exec(disposition ?? "")?.[1] ?? "person-export.json";

/** §8.11: the lead's possible-match line, then where that record is exported from. */
export const possibleMatchWords = (line: string) => `${line.replace(/\.$/, "")}. That record is exported from its own lead.`;
