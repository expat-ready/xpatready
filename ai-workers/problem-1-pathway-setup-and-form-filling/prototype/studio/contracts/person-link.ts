// C6.16 Adult privacy and "Send to …" (screens lane, B138; concept BR-1..BR-10, P-412): the request shapes and the
// answers of the runtime routes that send, resend and take back an adult's own link and tick "Keep private from the
// principal", and of the separate /api/link/* routes the adult uses on that link. Shared by the API and the web
// (STANDARDS §6: contract first, zod). The words a person reads live here once, so the API and the screens agree.
// Consent wording: Unconfirmed: no counsel (SA-1B-269 rule 10: counsel confirms it).
import { z } from "zod";
import { INVISIBLE, LONE } from "./runtime.ts";

const clean = (x: string) => !INVISIBLE.test(x) && !/[\t\n\r]/.test(x) && !LONE.test(x);
const idemKey = z.string().trim().min(8, "An idempotency key has at least 8 characters.").max(128, "An idempotency key has at most 128 characters.").regex(/^[\x21-\x7e]+$/, "An idempotency key is letters, digits and punctuation, without spaces.");
/** A reason a person reads in the history: some letters or digits (as the case team's reasons). */
const reason = (missing: string) => z.string({ message: missing }).trim().min(5, missing).max(300, "Keep it to 300 characters.").refine(clean, "Remove the control or invisible characters from this text.").refine((x) => /[\p{L}\p{N}]/u.test(x), missing);

/** Send or resend to an adult on the case (the principal or case staff). Without an address: Resend, to the address of
 *  the person's newest link (for the principal after acceptance, the kept address or the one staff set after it). */
export const SendLink = z.object({
  address: z.string({ message: "Enter their email address." }).trim().min(1, "Enter their email address.").max(254, "An email address has at most 254 characters.").refine(clean, "Remove the control or invisible characters from the address.").optional(),
  idempotencyKey: idemKey.optional(),
});
/** Take back: case staff say why (kept in the history); the principal may leave it out. */
export const TakeBack = z.object({ reason: reason("Say why the link is taken back (at least 5 characters).").optional() });
/** The team's tick "Keep private from the principal", by case staff, with a reason (AG-7-107, Q71). */
export const KeepPrivate = z.object({ reason: reason("Say why this person's answers are kept private (at least 5 characters).") });

/** The token travels in the link's fragment and is sent in a POST body, never in a URL (BR-4, challenge m1). */
const token = z.string({ message: "This link does not work. Ask whoever sent it for a new one." }).trim().regex(/^[A-Za-z0-9_-]{43}$/, "This link does not work. Ask whoever sent it for a new one.");
export const LinkToken = z.object({ token });
/** The 6-digit code as the person typed it: spaces, hyphens and dashes are allowed (GOV.UK "Confirm a phone number"). */
export const LinkCode = z.object({ token, code: z.string({ message: "Enter the 6-digit code from the email." }).max(40, "Enter the 6-digit code from the email.") });

/** The limits (product choices, not immigration values): OWASP and GOV.UK patterns, as the removed pairing. */
export const LINK_RULES = { codeMinutes: 15, wrongTries: 5, linkDays: 14, sessionHours: 8, codesPerAddress: 6, codesWindowMinutes: 15, triesPerNetwork: 30, triesPerServer: 120 } as const;

/** Words (one place for the API and the screens). Dead-link words never name a person (challenge m2). */
export const LINK_WORDS = {
  unknown: "This link does not work. Ask whoever sent it for a new one.",
  locked: "Too many wrong codes. This link no longer works. Ask whoever sent it for a new one.",
  /** Break M2: the person is no longer an adult on the case (or has no date of birth); names no one and no age. */
  notAdult: "This link no longer works: it was sent to someone who cannot have their own link. Ask whoever sent it for a new one.",
  /** Break M4: the demo inbox is never opened from a client's own pages (stand-in SI-20). */
  inboxClient: "A client's own pages cannot open a demo mailbox: open the inbox without acting as a client (it stands in for the person's own email).",
  sessionEnded: "Your session on this link has ended. Open the link from your email again and ask for a new code.",
  /** BR-6 (Unconfirmed: no counsel). */
  consent: "Your answers go to the firm handling this application. The person who started it will see how far you have got, not your answers. The firm can change this.",
  /** F-10 (QA-1306): the same words naming the firm (BR-6; Unconfirmed: no counsel). */
  consentFor: (firm: string | null): string => firm ? `Your answers go to ${firm}, the firm handling this application. The person who started it will see how far you have got, not your answers. The firm can change this.` : LINK_WORDS.consent,
  consentNote: "Unconfirmed: no counsel",
  /** The principal's dialog (layout §4). */
  dialog: (who: string) => `${who} gets a link and a code by email. Once they open it, you will see how far they have got, not their answers.`,
  dialogTip: "Your partner answers their own questions. You keep seeing how far they have got.",
  takeBack: (who: string) => `${who}'s link stops working now. Their answers stay private.`,
  xActor: "This page works only from the link in your email: it does not use the Studio's simulated people.",
  linkOnly: "A person's own link reaches only their own questions, never the firm's or the client's pages.",
} as const;
/** QA-359 (P-441): what a one-press Resend does, in words, from the server's `resend` (where it goes and its kind). */
export const resendWords = (label: string, r: { to_masked: string; kind: "new" | "same" | "firm" }) => r.kind === "same"
  ? { tip: `Sends the firm's link to ${r.to_masked} again; it keeps working.`, done: `The firm's link was sent to ${label} at ${r.to_masked} again. It still works.`, where: `The firm sent ${label}'s link to ${r.to_masked}. Resend sends it there again; only the firm can change the address.` }
  : r.kind === "firm"
    ? { tip: null, done: null, where: `The firm's link to ${r.to_masked} no longer works. Only the firm can send ${label} a new one.` }
    : { tip: `A new link to ${r.to_masked}; the earlier one stops working.`, done: `A new link was sent to ${label} at ${r.to_masked}. The earlier one no longer works.`, where: null };

/** One person's link as a screen shows it. state: none (never sent) · sent · accepted · expired · taken_back ·
 *  superseded · locked. The token and the code are never in it. */
export type PersonLinkState = {
  state: "sent" | "accepted" | "expired" | "taken_back" | "superseded" | "locked" | "not_adult";
  email_masked: string; given_by: string; sent_at: string; accepted_at: string | null; expires_at: string;
  /** Why it no longer works, naming no person; null while it works. */
  why: string | null;
  /** When it stopped working (taken back, replaced, locked, ended); null while it works or when it expired. */
  ended_at: string | null;
  /** Review m2: the same in the principal's words (they sent it); null while it works. */
  principal_words: string | null;
};
/** Break M1: `by` and `why` are staff's (the case history); the client reads only that it is on, and since when. */
export type PrivacySetting = { on: boolean; at: string | null; by: string | null; why: string | null };
/** Progress only, counted on the server (challenge m3): a part is done when nothing required is missing or invalid. */
export type ProgressOnly = { done: number; asked: number; optional: number; saved_at: string | null };
/** GET /runtime/cases/:id/people/privacy: one line per person on the case (not the application itself). */
export type PersonPrivacy = {
  subject_id: string; label: string; role: string;
  /** Review M1 (C6.13): the case's client, who answers for the family and is never sent a link or made private. */
  is_client: boolean;
  /** BR-1: an adult may get their own link; otherwise why not (no date of birth, under 18, the principal). */
  adult: boolean; why_not: string | null;
  private: PrivacySetting; link: PersonLinkState | null;
  /** The address the person accepted on, masked (BR-3). */
  kept_masked: string | null;
  /** Where this viewer's one-press Resend goes (the newest link's address, masked) and what it does (QA-359, P-441):
   *  "new" a new link that ends the earlier one; "same" the firm's link sent again, which keeps working (the principal
   *  after staff sent an accepted adult's link to a new address); "firm" none: that link no longer works and only the
   *  firm sends a new one. Null while no link was ever sent. */
  resend: { to_masked: string; kind: "new" | "same" | "firm" } | null;
  progress: ProgressOnly | null;
  /** The officer's line in words ("With Partner since 9 Nov · private from Client A"). */
  words: string;
  /** What this viewer may do now (the server checks again on every request). */
  can: { send: boolean; resend_kept: boolean; send_new: boolean; take_back: boolean; tick: boolean };
};
export type PeoplePrivacy = { case_id: string; principal: string; people: PersonPrivacy[] };

/** POST /api/link/open: what a link shows before its code (nothing is sent by opening it). */
export type LinkOpened = { state: "live"; email_masked: string; accepted: boolean; /** F-10 (QA-1306): the firm's name, before the code */ firm?: string | null } | { state: "dead"; why: string };
/** POST /api/link/code: the session (Bearer token for sessionStorage) and where it reaches. */
export type LinkSession = { session: string; expires_at: string; case_id: string; subject_id: string; consent_needed: boolean };

/** CS-D1 part 3 (R1.64): GET /api/link/documents, the person's own checklist lines through their own link (case-checklist.ts
 *  forLink; link-page.tsx). `takes_file`: the line offers an upload now; a file's `words` are the client's scan words. AG9-REJECT (R1.63): `ask`, on
 *  a line staff rejected, says it is still needed and why (the staff member's reason), else null. */
export type LinkDocumentLine = { id: string; label: string; state_words: string; ask: string | null; version: number; takes_file: boolean; members: { key: string; name: string }[]; files: { id: string; file_name: string; words: string; removed: boolean; checking: boolean }[] };
/** CP1-UPLOAD-STATE (R1.66, CR-654): the client's words for a file on their link, by its scan (Sample wording). Checking
 *  from the upload until the scan answers (a scanner that could not check keeps it here, never reopens the line); a clean
 *  file is sent; an infected one is removed and its line asks for a new upload. */
export const LINK_FILE_WORDS = {
  checking: "Uploaded ✓ — we're checking it",
  sent: "Sent ✓",
  removed: "Removed: this file could not be kept. Please upload it again.",
  /** The status line once the list holds the new file (the upload's own outcome; the file's line says its scan). */
  uploaded: "Upload complete",
  /** The status line once the new file was removed (never "Upload complete" beside the removal words). */
  notKept: "Not kept",
  /** The line's own word once every file on it was removed. */
  again: "Needed again",
} as const;
export type LinkDocuments = { lines: LinkDocumentLine[] };
