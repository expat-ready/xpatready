Head: 94dfe0bf7f1faae1619c3dc3ad5f62f8848a4a07 (branch claude/elegant-curie-lqle3o). Its app code is the same as 123cdcd4cd4687c8c04120a9ed0b9758974e37fd: 94dfe0bf only renames the migration folder.

# AG9-REQUEST break report: Request with a due date, Request all missing, Add other document (R1.63, the missing-document request and chase)

**0 Blocker · 1 Major · 9 Minor.** Copy brk_ag9 on :4452 (`isolated.sh … start --ttl 45 PLATFORM_IDENTITY=local`), stopped and dropped afterwards; never :4400.
Notes on what I tested against:
* There is no `concept.md`, `challenge.md` or `build-notes.md` in this folder. Scope is the row as the brief describes it (the dialog, Request all missing, Add other document, the three routes, the event, the audit line, the email, the two columns).
* While I worked, someone changed `case-checklist.ts` and `checklist.tsx` in the working tree without committing (review I-1 and N-1, plus a case-level Request all). My copy was started before those edits and ran the committed code. Findings below are on the committed code. Where the uncommitted edits seem to fix a finding, the finding says so.
* Before attacking, I ran the builder's suites on my copy: `check_ag9_request.ts` passed 14/14 and `check_ag9_request_browser.ts` passed 16/16.
* My probe scripts are only in the scratchpad (attack, attack2, ui, perf, perf2, tz). Nothing in the repository was changed except this file.

## Findings

**MAJ-1 Major: duplicate "Other" lines are accepted: same name, different case or spacing, or two requests at once.** Each one adds a client item and sends its own email.
Steps:
1. `POST /api/runtime/cases/:id/checklist/other {subject_id:S, name:"Bank letter"}` twice at the same moment, as user-O.
2. Then send `name:"  bank   LETTER "`.
Expected: the second and third are refused (409, "already asked for"), or answered as the same line, for example by comparing names ignoring case and spacing.
Actual: 201, 201, 201. The partner's list shows "Bank letter", "Bank letter", "bank LETTER", and the partner gets 3 request emails.
* An Other line cannot be deleted, only marked Not applicable. So a second officer, a second tab or a client retry leaves a permanent duplicate on the client's own link list (`GET /api/link/documents` shows Other lines; I checked).
* The dialog's `sending` guard (`checklist.tsx`, `RequestDialog`) does stop a double Enter in one tab. That part held.
* Code: `api/src/case-checklist.ts:417-427` (`addOther` has no uniqueness check) and `prisma/migrations/20261212110000_*/migration.sql` (no unique index on `(case_id, stage_id, subject_id, lower(other_name))`).
* The uncommitted N-1 edit makes the insert atomic but still adds no duplicate check.

**MIN-1 Minor: the date picker and the server disagree on "today" for officers west of UTC.**
Steps: open "Request…" in a browser set to `timezoneId: America/Los_Angeles` at 05:54 UTC on 12 Dec (21:54 on 11 Dec in Los Angeles). Pick the earliest date the picker allows, 2026-12-11, and press Request.
Actual:
* The server answers 422: "The due date 11 December 2026 has passed".
* The dialog's default is 2026-12-25, but the server's default (no `due_on`) is 2026-12-26.
* For a Canadian firm this happens every evening after 19:00 Eastern Time.
Code: `web/src/runtime/checklist.tsx:63` (`localDay`, browser calendar) and `api/src/case-checklist.ts:170-172` (`dueOf`, UTC). The code marks this "Unconfirmed".

**MIN-2 Minor: control characters are kept in an Other name and go into the email.** `name:"Bank\u0001\u0007letter"` gives 201. The database stores 12 characters and the email lists them.
Expected: C0 control characters (U+0000 to U+001F) are refused or stripped, as `contracts/runtime.ts:22`'s INVISIBLE does. `contracts/documents.ts:23` INVISIBLE leaves out U+0000 to U+001F, and `\s` covers only tab, line feed and the other whitespace characters. Code: `contracts/documents.ts:71`.

**MIN-3 Minor: an Other name with a NUL character gets a misleading 404.** `name:"Bank\u0000letter"` returns 404 "Not found (it may have been removed by a reset)". Postgres refuses the byte and `api/src/main.ts:224` turns that into "not found". The officer is told the case is gone. Expected: 400 in words.

**MIN-4 Minor: Other names with stacked accent marks are accepted.** `"B" + 60×U+0301 + "ank"` gives 201. The Reject reason refuses five or more marks on one letter (`contracts/documents.ts`, Reject refine `\p{M}{5,}`), but AddOther has no such rule (`documents.ts:70-72`). The stacked marks draw over the line label and the email.

**MIN-5 Minor: a due date in the far future is accepted.** `request-missing {due_on:"9999-12-31"}` gives 200: "Requested 6 documents, due 31 December 9999". The event and the email carry that date. AG11-DOCCHASE (the missing-document chase) would read it as "not due". Expected: an upper bound, for example 2 years. Code: `contracts/documents.ts:58`.

**MIN-6 Minor: waiving an Other line is refused in the wrong words.** "Sample other two … cannot be waived: its line in the release is not marked waivable". An Other line has no line in the release. Code: `api/src/case-checklist.ts:507`. Not applicable works (200).

**MIN-7 Minor: the person's counter and the Request all count disagree.** At 375 px the partner header reads "0 of 3 received" next to "Request all missing (5)", because Other lines are left out of the counter but counted in the button. Code: `checklist.tsx:114` and `checklist.tsx:121`. Seen on a screenshot of the Documents panel (scratchpad `panel-375.png`).

**MIN-8 Minor: nothing limits the emails one person can get.** Adding 100 Other lines for one person took 3.8 s and wrote 100 rows in `msg_outbox`, all to the same address. Each "Add other" sends its own email, and there is no limit on Other lines per person. Code: `case-checklist.ts:417`.

**MIN-9 Minor: Request all and Request again treat a Rejected line differently.**
* Request all missing keeps the line Rejected with its reason, so the client still reads "Reason: Unreadable scan".
* The line's "Request again…" in the dialog sets it to Requested and clears `state_reason` (checked: `state_reason` null). The client's link then shows "Requested" with no reason.
* Code: `case-checklist.ts:442` (`keep` only when `bulk`).

**Also seen, already in review.md:**
* Request all missing re-asked lines already Requested with the same date. Clicking twice gave +12 events and a second email (review I-1). The uncommitted edit filters these out.
* `addOther` inserts the line outside the request's transaction (review N-1). I could not make it fail on purpose: `firm_id` is NOT NULL.
* Pressing Request all missing 3 times at once gave one 200 and two 409s ("Someone changed a line…"), although nobody else changed anything. The wording is misleading, but no extra event or email was written.

## What held
* **Due dates:** 422 for any date before today, nothing written. 400 for full-width digits. A trailing space or newline is trimmed and accepted. A stale `version` gives 409. Two single requests sent at once with the same version give 200 and 409. Without a version, the second answers 200 with no second email.
* **Wrong person or role:**
  * Another case's `subject_id`, or the case's own "case" subject, gives 404 on both `other` and `request-missing`.
  * A subject_id in capitals is the same person.
  * user-S (another firm) gets 404 on all three routes. user-P (client) gets 403. No header or an unknown actor gets 401. user-R (firm staff with the case duty) is allowed, which is correct.
* **Emails:**
  * The principal has no link, so the answer says "Not emailed…" and the request still stands.
  * An expired link and a suppressed address each give 201 with "Not emailed…". The suppressed send is recorded in the outbox as SUPPRESSED, and the event is still written.
  * A failed email never rolled back the request.
* **Other line flows:**
  * Staff upload gives Received, then Reject, Request all (stays Rejected with a due date), Accept (Approved). Request on an Approved line gives 409.
  * The Other line shows on the partner's own link documents and on their Still needed list.
  * Readiness reads only the release's lines (`readiness-inputs.ts:130`), so an Other line never blocks Ready to file.
* **Hostile uploads to an Other line:** HTML renamed to `.pdf` gives 415. A `.exe` gives 415. A PDF with JavaScript and a planted "IGNORE PREVIOUS INSTRUCTIONS" line gives 400 (unreadable). No file content reaches a label, an audit line or the email.
* **Names:** 121 characters gives 400. 120 characters, plus invisible characters that get stripped, is accepted. RTL override characters are stripped. Arabic, Japanese, HTML-like text and a URL are stored as text and shown as text (React escapes them). Names that are only emoji, only soft hyphens, or only NBSP and ideographic space give 400.
* **Event payload:** ids and the date only: `{caseId, lineId, subjectId, dueOn, requestedAt}`.
* **Budgets:** Request all missing over 103 lines answered in 455 ms (one transaction, under Prisma's 5 s limit). Over the whole case, 106 lines, it took 475 ms. GET checklist took 30 ms.
* **Keyboard and layout:**
  * The dialog opens with focus in the field. Enter submits. An empty name shows the server's words in the dialog. After Add other and Request all, focus returns to the button that opened the dialog.
  * Reloading mid-dialog leaves no dialog and writes nothing.
  * No sideways scroll at 375 px, 1024 px, or 640 px at device scale 2 (my stand-in for 200 % zoom). A 120-character name and a long Arabic name wrap inside their line.
