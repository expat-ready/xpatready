// C6.4 storage slice (M3-C; M3-CONTRACT C6.4; SI-14): the states of a checklist line and the requests that move them.
// Owned by the runtime lane. Uploads are multipart (one file, field "file"); the rest are JSON.
import { z } from "zod";

export const LINE_STATES = ["not_requested", "requested", "received", "being_checked", "approved", "rejected", "not_applicable", "waived"] as const;
export type LineState = (typeof LINE_STATES)[number];
/** The team's words for each state (M3-CONTRACT C6.4). */
export const STATE_WORDS: Record<LineState, string> = {
  not_requested: "Not requested", requested: "Requested", received: "Received", being_checked: "Being checked",
  approved: "Approved", rejected: "Rejected", not_applicable: "Not applicable", waived: "Waived",
};
/** From which states each action may move a line. Uploading on a Not applicable line is refused: request it first. */
export const REQUEST_FROM: readonly LineState[] = ["not_requested", "rejected", "not_applicable", "waived"];
export const UPLOAD_FROM: readonly LineState[] = ["not_requested", "requested", "received", "being_checked", "approved", "rejected"];
export const NOT_APPLICABLE_FROM: readonly LineState[] = ["not_requested", "requested", "received", "being_checked", "approved", "rejected"];
/** M3-S3 (P-171 (6)): a line its release marks waivable may be waived, with a reason, from the same states; requesting it
 *  again takes the waiver back (REQUEST_FROM). */
export const WAIVE_FROM: readonly LineState[] = NOT_APPLICABLE_FROM;

export const MAX_REASON = 500;
/** Characters a person cannot see: zero-width spaces and joiners, the byte-order mark and bidirectional controls (a
 *  right-to-left override can make "gpj.exe" read as "exe.jpg"). Removed from reasons and file names (break m7, m8). */
export const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
/** The line's version the person saw (optional): sent, a line changed since is refused, not overwritten (break M3). */
// Empty or null is "not sent" (review m-R2-1: it was read as 0, a false conflict); anything else is a whole number from 0
// in plain words (m-R2-2).
const VERSION_WORDS = "Send the version of the line you saw, a whole number from 0, or leave it out.";
export const SeenVersion = z.object({ version: z.preprocess((v) => (v === "" || v === null ? undefined : typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v) : v),
  z.number({ message: VERSION_WORDS }).int(VERSION_WORDS).min(0, VERSION_WORDS).optional()) });
export const NotApplicable = SeenVersion.extend({
  reason: z.string({ message: "Give a reason why this document is not applicable." }).transform((x) => x.replace(INVISIBLE, "").trim())
    .pipe(z.string().min(1, "Give a reason why this document is not applicable.").max(MAX_REASON, `A reason is at most ${MAX_REASON} characters.`)),
});
/** M3-S3 (P-171 (6)): waiving a waivable line, always with a reason. */
export const Waive = SeenVersion.extend({
  reason: z.string({ message: "Give a reason for waiving this document." }).transform((x) => x.replace(INVISIBLE, "").trim())
    .pipe(z.string().min(1, "Give a reason for waiving this document.").max(MAX_REASON, `A reason is at most ${MAX_REASON} characters.`)),
});
/** AG9-REJECT (R1.63; AG-9-7, AG-9-10): staff accept a file on a line in review, or reject it with a reason in words that
 *  the client reads on their link page; a rejected line takes a new file (UPLOAD_FROM), which brings it back to Received. */
export const ACCEPT_FROM: readonly LineState[] = ["received", "being_checked"];
export const REJECT_FROM: readonly LineState[] = ["received", "being_checked", "approved"];
const REJECT_WORDS = "Give the reason in words: the client reads it with the request to upload again.";
export const Reject = SeenVersion.extend({
  reason: z.string({ message: REJECT_WORDS }).transform((x) => x.replace(INVISIBLE, "").trim())
    // Break F3: a reason the client could not read (only blank-looking characters such as U+3164 or U+2800) is no reason: it needs a letter or a digit, and the Hangul
    // fillers, which Unicode counts as letters, do not count.
    .pipe(z.string().min(1, REJECT_WORDS).max(MAX_REASON, `A reason is at most ${MAX_REASON} characters.`).refine((x) => /[\p{L}\p{N}]/u.test(x.replace(/[\u115F\u1160\u3164\uFFA0]/g, "")), REJECT_WORDS)
      // Copilot on #6420 (breaker R2-3): marks stacked on one letter draw over the page; written words carry at most 4.
      .refine((x) => !/\p{M}{5,}/u.test(x), "Write the reason in plain words: some letters carry too many accent marks to be read.")),
});
/** AG9-REQUEST (R1.63; AG-9-6, AG-9-8, AG-9-9, AG-9-63): a request carries a due date, a calendar date (YYYY-MM-DD),
 *  today or later; left out, the firm's default applies: REQUEST_DUE_DAYS after today (Sample 14 days; the firm-level
 *  setting is not built yet, so every firm reads this default). The fixed missing-document chase (AG11-DOCCHASE) reads it
 *  from the `document.requested` event. */
export const REQUEST_DUE_DAYS = 14;
const DUE_WORDS = "Give the due date as a calendar date, like 2027-01-31, or leave it out for the firm's default.";
export const DueOn = z.string({ message: DUE_WORDS }).trim().regex(/^\d{4}-\d{2}-\d{2}$/, DUE_WORDS)
  .refine((x) => { const d = new Date(`${x}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x; }, DUE_WORDS)   // utc-day: a round trip of a calendar date (no instant) to prove it is a real day
  // Break minor: a date years away is a typing slip, not a request (Sample bound: within two years).
  .refine((x) => { const far = new Date(); far.setUTCFullYear(far.getUTCFullYear() + 2); return x <= far.toISOString().slice(0, 10); }, "Choose a due date within two years from today.");   // utc-day: a far bound only, where a day either way does not matter; the firm's today is checked on the server (dueOf)
export const RequestLine = SeenVersion.extend({ due_on: z.preprocess((v) => (v === "" || v === null ? undefined : v), DueOn.optional()) });
/** The lines "Request all missing" asks for: nothing received for them yet (Received, Being checked and Approved have a
 *  file; Not applicable and Waived are not needed). A line already Requested is asked again with the new due date. */
export const MISSING_STATES: readonly LineState[] = ["not_requested", "requested", "rejected"];
/** Request all missing: for one person (subject_id) or, left out, everyone on the case. */
export const RequestAll = z.object({ subject_id: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().uuid("Choose a person on this case.").optional()),
  due_on: z.preprocess((v) => (v === "" || v === null ? undefined : v), DueOn.optional()) });
/** AG-9-63: an "Other" document the case officer names for one person; it is requested at once. */
export const MAX_OTHER_NAME = 120;
const OTHER_WORDS = "Name the document the person should send, in words.";
export const AddOther = z.object({ subject_id: z.string({ message: "Choose a person on this case." }).uuid("Choose a person on this case."),
  // Break minors: control characters (NUL included) are removed; marks stacked on one letter are refused, as in a reason.
  name: z.string({ message: OTHER_WORDS }).transform((x) => x.replace(INVISIBLE, "").replace(/\p{Cc}/gu, " ").replace(/\s+/g, " ").trim())
    .pipe(z.string().max(MAX_OTHER_NAME, `A document name is at most ${MAX_OTHER_NAME} characters.`).refine((x) => /[\p{L}\p{N}]/u.test(x), OTHER_WORDS)
      .refine((x) => !/\p{M}{5,}/u.test(x), "Write the document name in plain words: some letters carry too many accent marks to be read.")),
  due_on: z.preprocess((v) => (v === "" || v === null ? undefined : v), DueOn.optional()) });
/** M3-S3, M3-S4 (P-171 (6), P-172): a document line's waiver setting in the release: "waivable" (the case officer may
 *  waive it on a case, with a reason), "never" (never waived nor marked not applicable: it blocks Ready to file until
 *  it is received), or null (neither: a missing one is a warning, passed with a reason). */
export const WAIVERS = ["waivable", "never"] as const;
export const Waiver = z.enum(WAIVERS, { message: 'Waiver: choose "waivable", "never", or none.' }).nullable();
/** C6.14 (SA-1B-214 rule 2; concept product/screens/B136/concept.md BR-6): the case officer's choice of providers for a
 *  shared line (people on the case, by their subject id), or null to use the document type's defaults again; always with
 *  a reason (3 characters or more) and, when sent, the line's version as seen. */
const PROVIDERS_REASON = "Give a reason for changing who provides this document (3 characters or more).";
/** Break M1 (C6.14): characters PostgreSQL cannot store in text or jsonb (NUL and other controls, half a surrogate pair):
 *  refused in words (400) before anything is written, so a change is never saved without its audit line. */
export const UNSTORABLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const STORABLE = "The reason has a character that cannot be stored (a control character or half of an emoji). Retype it.";
export const ChangeProviders = SeenVersion.extend({
  providers: z.array(z.string({ message: "Name each provider by the person's id." }).uuid("Name each provider by the person's id."), { message: "Choose who provides it, or send null to use the defaults." })
    .min(1, "Choose at least one person, or use the defaults.").max(12, "At most 12 providers.").nullable(),
  reason: z.string({ message: PROVIDERS_REASON }).refine((x) => !UNSTORABLE.test(x), STORABLE).transform((x) => x.replace(INVISIBLE, "").trim())
    .pipe(z.string().min(3, PROVIDERS_REASON).max(MAX_REASON, `A reason is at most ${MAX_REASON} characters.`)),
}).strict();

/** Uploads: one file up to 20 MB, a PDF, JPEG or PNG judged by its own bytes (never by its name or the browser's type). */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024, MAX_DOCUMENT_MB = MAX_DOCUMENT_BYTES / 1024 / 1024;
export const MEDIA = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" } as const;
export type Media = keyof typeof MEDIA;
export function mediaOf(b: Uint8Array): Media | null {
  if (b.length >= 5 && String.fromCharCode(...b.subarray(0, 5)) === "%PDF-") return "application/pdf";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return "image/png";
  return null;
}
/** A file name as shown back: its last path part, control and markup characters removed, at most 200 characters. */
export function cleanName(name: string | undefined): string {
  const n = String(name ?? "").split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f<>"]/g, "").replace(INVISIBLE, "").trim().slice(0, 200);
  return n && !/^\.+$/.test(n) ? n : "document";
}
export type StoredDocument = { id: string; current: boolean; file_name: string; media_type: string; size_bytes: number; sha256: string; uploaded_by: string; uploaded_at: string; superseded_at: string | null;
  /** C6.15: on a line with a substitute set, the member of the set this file is. */
  member?: { key: string; name: string } };
