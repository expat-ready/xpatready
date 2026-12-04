# CS-D1 part 3: fresh review of PR #4841 (REVIEW.md §6)

1 Important, 2 Nit, 1 Pre-existing

* Reviewed: the whole `git diff origin/main...HEAD` at head `8930b76e361903cd22dff2161c3991cc151ac168`. The code is as of
  `0d62d52e0`; the only later commit adds a record file, `pr4841-comment-reviewer-round2.md`. The earlier reviews were
  not read before this view was formed.
* Row: CS-D1 part 3, R1.64 ("Upload that resumes after a dropped connection", last part), plus DW9 (the re-upload ask).
  Scope comes from the tech lead's brief: checklist and link-page uploads on `resumable-upload.ts`, and DW9. Removing the
  two multipart routes is left out on purpose and listed under Questions.
* Risky PR (§5): yes, partly. It adds a public read (`GET /api/link/documents`) behind the link sign-in (LinkOnlyGuard).
* Verdict: **Ship after fixes** (Changes). One Important is open.

## Runs (isolated copy `fr4841` on :4436, PLATFORM_IDENTITY=local, live AI off, US$0; stopped after)
* `tests/check_csd1_part3.ts`: **19/19**. `tests/journeys/j_64.ts` with `JOURNEY_STRICT=1`: **26/26**, no page error.
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. G3 and G6 counts are repo-wide and include no item from this row.
* Own walk (a throwaway script, deleted): the link page on a Pixel 7, keyboard only, from consent to Tab to "Upload a
  file…" to Enter. The EICAR PDF uploads; focus returns to the button; the page says "Uploaded ✓", then after the scan
  "my-scan.pdf · Removed: this file could not be kept. Please upload it again." with "Upload a new file…".
  axe found nothing in the idle state or the removed state. No sideways scroll.
* The checklist line at 1024 px and at 200 % zoom (512 CSS px): Enter on ⋯ › Upload opens the sign-in on the line,
  focus lands in it (j_64 W7 confirms), axe found nothing, no sideways scroll.

## Findings
**I-1 Important: an unfollowable re-upload email for staff uploads with no checklist line.**
Bug class: wrong instruction to the client (unanswerable ask).
* Where: `api/src/documents/reupload-ask.ts:31` and `:24-25`, with `api/src/features/case-document-door.ts:34-35`.
* What happens: `askAgain` runs on the STAFF door too. It matches any case document by storage key, including the
  "Other documents" kinds that have no checklist line (`CASE_KINDS`: the letter of invitation, CS-D1u).
* The email then tells the person to upload again "with the upload button next to Letter of invitation (Sample)". No
  such button exists: the link page lists only checklist lines (`CaseChecklists.forLink`, `case-checklist.ts:172`), and
  the person cannot upload a no-line kind at all.
* Shown on the copy: the officer uploaded an EICAR PDF as `letter_of_invitation` for the partner, with no line, through
  `/api/platform/files/uploads`. The file was QUARANTINED, and `msg_outbox` holds
  `partner.csd1p3…@example.com|QUEUED` under key `case.document.reupload:<file id>`.
* No test covers this: DW9 and AA1-AA6 use line documents only.
* Fix (root cause): in `askAgain`, select `checklistLineId` as well, and return a new `"no-line"` answer when it is
  null, so staff read the removal on their own panel and no email is sent.
  * Alternative: ask only when the person's link would offer that line (`takes_file`).
  * Add a failing-first case: a STAFF no-line EICAR upload queues no `case.document.reupload:` row.

**N-1 Nit: React keys can repeat.** Bug class: duplicate React key.
* Where: `web/src/runtime/link-page.tsx:215`, which keys each file row by `f.file_name`.
* Two current files with the same name on one set line (for example two `scan.pdf`) repeat the key. React logs a
  console error, which fails `JOURNEY_STRICT`.
* Fix: add the document id to `forLink`'s `files` and use it as the key.

**N-2 Nit: the PR body and brief do not match the tests.** Bug class: claim drift.
* The PR body's "Done when" names `check_csd1_part3.ts` L1-L3, but the file has only L1-L2.
* The brief's W1 says "keyboard only". The keyboard path is scripted for the sign-in focus only; uploads in W7 and W8
  use mouse clicks. My own keyboard walk passed.
* Fix: change the body to L1-L2, or add L3. Note the keyboard walk, or script it in j_64 W8.

**P-1 Pre-existing: j_64 dirties tracked files.** Bug class: a test writes tracked files.
* Where: `tests/journeys/j_64.ts:38`, which writes its screenshots into the tracked `product/screens/CS-D1u/`.
* Every run changes six committed PNG files. That happened in this review too; see the note at the end.
* Fix, in a later row: write to a git-ignored folder.

## Concept and brief fit (Part 3)
* Met:
  * Both screens upload through `resumable-upload.ts` and show per-file progress, "Upload paused: reconnecting" and
    "Resumed, N%" (j_64 W7 and W8).
  * The document row is kept; it answers 410.
  * The line keeps its state (AG-9-21).
  * Staff see "Removed — infected file".
  * One email goes through MessagePort, keyed by the file id: a repeated event sends nothing. The email names the type
    only (AG-9-55).
  * The savepoint keeps the quarantine safe when the email fails (DW9 real-transaction case).
* Deferred, named in the PR: the multipart routes' 410 and their removal.
* The named test files differ from the brief (`check_csd1_part3.ts` and `j_64.ts`, not `check_csd1_files_port.ts` and
  `check_csd1_upload_browser.ts`). Their coverage is equivalent apart from N-2.

## D1–D20 (one line each)
D1 ½ (DW9 ask wrong for no-line kinds, I-1) · D2 1 (stored once; a repeated finish gives the same id) · D3 1 (one rail,
one ask function) · D4 1 · D5 1 (offline and resume, savepoint) · D6 n/a · D7 n/a (no AI) · D8 1 · D9 1 · D10 1 ·
D11 1 · D12 1 · D13 1 (axe clean; 1024 px, 200 %, Pixel 7) · D14 1 · D15 1 (strict run clean) · D16 ½ (I-1 has no
test) · D17 and D20: simulated only · D18 1 · D19 1 (R1.64 closes, all doors).

## BIC scorecard (case-side; this row touches upload only)
* Met:
  * BIC-04: a refusal shows the server's words.
  * BIC-11: one action per line.
  * BIC-13: errors show on the line, in words.
  * BIC-18: skeleton, then the list.
  * BIC-19: one heading per section.
  * BIC-20: keyboard walk, axe, 1024 px and 200 %.
* Partly: BIC-14. The status chip "Received" sits beside "Removed" on the client page, which AG-9-21 requires, but no
  words explain it.
* N/A (not touched by this row): BIC-01 to 03, 05 to 10, 12, 15 to 17.

## Journey score (the one score for this check): 9/10, pass
Report: `journey-test-fresh-reviewer-2026-12-03.md`. ½ off for correct data (I-1) and ½ off for feedback and state (the
"Received" chip beside a removed file).

## Questions (left-out work, P-582)
* The multipart routes' removal (the brief's Part 3, first line): needs its own row (the builder suggests CS-D1 part 4).
* A principal with no link gets no re-upload email (the builder's question). Needs a register row if accepted.
* Could not check: actual delivery of the queued email. On the copy it stayed QUEUED and did not reach the demo inbox.
  Also not checked: a real screen reader, and an intended user's own walk (D17 and D20 stay with the founder).

Note: my j_64 run overwrote six tracked PNG files in `product/screens/CS-D1u/` (P-1). Restoring them with
`git checkout` was refused by the permission system, so the caller should restore them: they are not part of this review.

Fresh reviewer: Changes 8930b76e361903cd22dff2161c3991cc151ac168

## Round 2 (diff only: `git diff 8930b76e3..96ba31fab`, P-277)
0 Important, 0 Nit, 0 Pre-existing (new findings in this diff)

* **I-1 fixed (root cause).** `api/src/documents/reupload-ask.ts:34` now reads `checklistLineId`, and `:36` returns
  `"no-line"` before any address read or send. The unit test AA7 (`tests/check_csd1_part3.ts`) covers it.
* **End to end, on a fresh copy `fr4841b` on :4436:**
  * The officer uploaded an EICAR PDF as `letter_of_invitation` for the partner, with no line, through the STAFF door.
  * Result: QUARANTINED, one `file.quarantined` event, **0** `case.document.reupload:` outbox rows. In round 1 the
    same probe gave 1.
  * The line-document ask still sends exactly one email (DW9).
  * `check_csd1_part3.ts`: **20/20**.
* **N-1 fixed.** `forLink` returns each document's `id` (`case-checklist.ts:174`); `link-page.tsx:215` keys file rows
  by it.
* **N-2 part fixed.** The PR body says L1-L2. The unscripted keyboard-only upload stays a Nit for the tech lead; my
  round 1 keyboard walk passed.
* **P-1** stays pre-existing. I did not run j_64 this round (the diff does not touch its paths); the builder reports
  26/26. No tracked file was changed this round.
* The journey score is now 9½/10: correct data back to 1. The "Received" chip beside a removed file stays ½.

Verdict round 2: **Approve**. No Important is open.

Fresh reviewer: Approve 96ba31fab10c5268bfe6c15ceddd05c5d0ba7622
