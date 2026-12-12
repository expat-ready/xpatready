Title: runtime: C6.4 R1.63 AG9-REQUEST — staff ask for one or all missing documents with a due date; document.requested for the chase

**Migration** (`20261212150100_evidence__ag9_request` (renamed from 20261212110000 when main gained 20261212150000), the case-side baton, area file evidence): two nullable columns on `checklist_line` (`due_on` DATE, `other_name` TEXT) and one check; rollback.sql beside it. **Shared contracts changed (additive only):** `contracts/documents.ts` gains `RequestLine`, `RequestAll`, `AddOther`, `DueOn`, `MISSING_STATES`, `REQUEST_DUE_DAYS`, `MAX_OTHER_NAME`; `ports/events/cases.ts` gains `document.requested` and its payload. Permissions path: two new staff routes behind the existing case reach (the tech lead reads the diff).

Capabilities: C6.4

## Explainer
What changed: on a case's Documents panel, a line's ⋯ menu item **Request…** (and **Request again…**, or **Change due date…** on a Requested line) now opens a small dialog with a **Due date** (it starts at the firm's default, 14 days on, Sample). Each person gets two buttons: **Request all missing (n)** asks for every line with nothing received yet, by one date, in one action; **Add other document…** names a document the release does not list, for that person only, and requests it at once. A requested line shows "Due 26 Dec 2026". Every line asked writes one `document.requested` event (case, line, person, due date) in the same transaction, which AG11-DOCCHASE's fixed missing-document chase will read (P-960 (2)), and one audit line. Each request sends **one email per person**, listing what is asked and the date, to their own link's address (wording **Sample**); a person with no link (the principal) is not emailed, and the panel says so in words.
Why: BACKLOG row AG9-REQUEST (AG-9-6, AG-9-8, AG-9-9, AG-9-63), a missing step of GJ12 "Document rejected and asked again". Before this, requesting a line (`POST checklist-lines/:id/request`) carried no date, sent nothing and wrote no event.
What could break: anything reading a line, or calling the request route. The route's body stays `{version?}` with an optional `due_on`; left out, the default date applies and the person is emailed. Request all missing keeps a **Rejected** line Rejected (the client keeps reading the reason) and only sets its due date. An "Other" line never blocks Ready to file (`required: false`; the release does not ask for it).

API: `POST /api/runtime/checklist-lines/:id/request` `{version?, due_on?}`; `POST /api/runtime/cases/:id/checklist/request-missing` `{subject_id?, due_on?}` (one person, or the whole case); `POST /api/runtime/cases/:id/checklist/other` `{subject_id, name, due_on?}` (201). A due date before today is 422 in words; another firm's line or case is 404; a client 403. Lines change on the version read; a line changed since rolls the whole request back (409). The email goes through MessagePort (consent gate, outbox), in a savepoint so a refused send never undoes the request, and leaves after the commit.

## Plan
1. Contract, event, migration, service and routes (done, c0544a7673). 2. The Request dialog, Request all missing and Add other document on the panel (done). 3. `tests/check_ag9_request.ts` and `tests/check_ag9_request_browser.ts` (done). 4. Module card rows, the touched suites, the walk, the reviewer.

## Done when; stop after 3 tries, then "Question for the tech lead"
* `tests/check_ag9_request.ts` exits 0 with a pass and a fail each: "AG9-REQUEST RQ1 pass: requesting one line with a due date stores it (Requested, due date) and writes exactly one document.requested with that date and one audit line"; "AG9-REQUEST RQ2 pass: Request all missing on the partner: three lines Requested with the due date, three events with it, one email listing the three" and "the line already received is not listed and not changed"; "AG9-REQUEST RQ1 fail: a due date in the past → 422 in words"; "AG9-REQUEST RQ3 pass: an Other line the officer names appears on the partner's list" and "the principal's list does not have it"; "AG9-REQUEST RQ4 fail: another firm's staff member → 404 (one line, request all, Other); a client → 403"; plus RQU (pass, fail), RQ2 fail, RQ3 fail.
* `tests/check_ag9_request_browser.ts` exits 0 with a pass and a fail each: the Request button walked by keyboard (B1 fail: a past date shows the server's words; B1 pass: Requested with "Due <date>", one event; B2 pass/fail: Request all missing), and "AG9-REQUEST B3: axe finds no WCAG A/AA violation" on the panel and in the dialog at 375, 1024 and 1440 px.

Mutation: the event write made a no-op (`await tx.moduleEvent.create(…DOCUMENT_REQUESTED…)` guarded by an env flag never set) → `check_ag9_request.ts` 10/14, exit 1 ("AG9-REQUEST RQ1 pass: … writes exactly one document.requested …" FAIL, and RQ2, RQ3 with it), on its own isolated copy (4437). Reverted.

Flaky-reason: check_ag9_request.ts reads the demo inbox until the request email arrives (10 s deadline): MessagePort dispatches it after the request's transaction commits, so it lands a moment after the API's answer.

## Checks and results, round 1 (head 6b6aebd46e, isolated copies, never :4400)
* Fresh copy `runtime_ag9f` 4439, started and stopped in the same command: `check_ag9_request.ts` exit 0, 14/14; `check_ag9_request_browser.ts` exit 0, 16/16; `check_ag9_reject.ts` exit 0, 17/17.
* Touched files' suites (copy 4436): `check_c64_storage_api.ts` 48/48, `check_csd1_doors.ts` 36/36, `check_csd1t_file_type.ts` 59/59, `check_m3s4_blocking_api.ts` 20/20, `check_ports_events.ts` 31/31; all exit 0.
* CI `fast` on 567177df failed on the email-sender sweep: `check_pf19r_every_sender.ts` S1 said the new send in `case-checklist.ts` was not in its table. The table now classifies it (MessagePort, under a savepoint, dispatched after commit); the run `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf19r_every_sender.ts` gives 23 passed, 0 failed, exit 0.
* CI `fast` on daa51e7f failed on the UTC-day check (`utc-day-check.py`, LR-138), which says a firm's "today" is its own day, not the UTC date. The server now reads today from the clock port in the case's firm's time zone (`dueFor` → `deadlineDay`, as the stage views do). The lines that truly mean a calendar date (a `@db.Date` read, adding days to a date, the contract's real-day and two-year checks, the picker's first day) say why with `// utc-day:`. New unit check RQZ: in Vancouver at 19:00 on 12 Dec, 12 Dec is today and the default is 26 Dec. Mutation (dueFor on the UTC date) fails 2 RQZ checks. Fresh copy `runtime_ag9m`: `check_ag9_request.ts` 22/22, browser 21/21, exit 0; `check_ag9_reject.ts` 17/17 (copy `runtime_ag9l`); typecheck: no new errors.
* `pr-suites` part 13 on 9a614f30 failed `check_c617_stages_browser.ts` (axe target-size: the new "Request all missing" button was half under the sticky case index). Cause: the suite scrolls a fixed 200 px past the passport line, which now leaves the button under the index (12 px visible). The suite now scrolls the person's section to its top, where the page's `scroll-padding-top` keeps it below the index, with the passport line still in view (screenshot checked at 1024 px). Fresh copy `runtime_c617e`: 42/42, exit 0. Deviation: this edits another row's suite (C6.17) to fix how it scrolls, not what it checks.
* Merge queue batch #6599 (run 48957190781) took #6571 out on two failures of its own; the tech lead's answer: option 1, both fixes in one push (try 3 of 3):
  * `fast`, flaky guard (LR-151): `check_ag9_request.ts` no longer waits a fixed 1.5 s. The "nothing new" check reads `msg_outbox`, written in the request's own transaction. The inbox read polls to a 10 s deadline with a `Flaky-reason` comment: email is dispatched after commit.
  * `regression` C6.4 (gate B): `acceptance/C6.4-screen.test.ts` confirms the due-date dialog with the firm's default date: one click, or Tab to its Request button and Enter on the keyboard path. Its assertions are unchanged. To keep them unchanged, the app now (a) closes the dialog on a 409 and shows the API's words on the line, as the menu's other actions do (C6.4-36), and (b) names the Requested line's "Change due date…" item `change-due`, so plain "Request" is no longer offered once a line is Requested (C6.4-33).
  * Fresh copies: `C6.4-screen.test.ts` 17/17, `C6.4.test.ts` 30/30, `check_ag9_request_browser.ts` 21/21 (`runtime_ag9p`); `check_ag9_request.ts` 22/22 (`runtime_ag9o`, before the visitor-visa setups, which change that copy's sample release).
* `run-suites.sh --changed origin/main..HEAD` chose 1,038 suites (shared contracts), so per `/next` §4 only the touched files' suites ran here; the PR's own check runs the rest.
* `typecheck.mjs` (api and web): no new type errors (15 known, 0 fixed), exit 0. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413. eslint on the changed files: clean.
* Walk like a person: the browser test is the walk, at 1440 (Request by keyboard, Request all missing), then 375, 1024 and 1440 (axe on the panel and the dialog; the dialog fits; no sideways scroll at 375).

Duplicate check: searched BACKLOG.md (the row itself; its dup line: the per-line request on main), open PRs and `git log origin/main` for "AG9-REQUEST" (only #6557, the records PR adding briefs), `grep -rn "document.requested\|due_on\|requestAll" api/src prisma/schema/evidence.prisma` on origin/main c1c5d42b06: none; none.
Docs read: none (no new library API: zod `preprocess`, `transform().pipe()`, `refine` as already used in `contracts/documents.ts`; Prisma `@db.Date` as on other tables).
Cards: `api/src/MODULE.cases.rows/AG9-REQUEST.md`, `web/src/runtime/MODULE.rows/AG9-REQUEST.md`.
No `qa/built/` file and no `Completes:` line: R1.63 is not finished by this row (AG11-DOCCHASE is still open).

On the demo: :4400 › a case › Documents: ⋯ › Request… (try a past date, then a date ahead), see "Due …" on the line; "Request all missing" for a person; "Add other document…"; then the person's address in the Demo inbox (platform inbox) shows one email listing what was asked.
Cost: US$0 (live AI off, no model call). Context share: about 60%.

## Review round 1 (reviewer: Changes 123cdcd4cd; breaker: 1 Major, 9 Minor) and the answers
* I-1 (Request all missing asked again lines already asked by the same date) — fixed: such a line is skipped (no event, no email; "nothing new was requested"); the buttons count only lines not yet asked with a date. Test: "AG9-REQUEST RQ2 fail (review I-1): Request all missing pressed again with the same date asks for nothing new".
* I-2 (the whole case had no control and no test) — fixed: **Request all missing for everyone (n)** at the top of the panel when the case has more than one person. Test: "AG9-REQUEST RQ5 pass (review I-2): Request all missing for the whole case asks every person's missing lines".
* N-1 (the Other line made outside the request's transaction) — fixed: made inside it. N-2 ("next to each" for one document) — fixed. N-3 (RQ3 header named the link page) — header corrected (the reviewer's probe saw the line there).
* Breaker MAJ-1 (duplicate Other lines) — fixed: the same name for the same person (letter case and spaces aside), while the earlier one is not Not applicable, is 409 in words, checked with the person's row held. Test: "AG9-REQUEST RQ3 fail (break MAJ-1)".
* Breaker minors fixed: control characters (NUL included) are removed from an Other name, and stacked accent marks are refused as in a reason; a due date more than two years ahead is refused (Sample bound); the dialog's today and default are the server's (UTC) date.
* Breaker minors left, each a reason: the "0 of 3 received" header counts release lines only (Other lines never block, by design); no per-person cap on Other lines (staff-only action, each one audited; a cap is a product call, Question 3); waiving an Other line says "not marked waivable" (Not applicable is the way off; a words fix row); "Request again…" on a Rejected line clears the reason (as on main since AG9-REJECT; Request all keeps it); an Other line's name in the virus-check re-upload email reads "a document" (reviewer question; a small row).
* Round 1 checks (fresh copy `runtime_ag9h` 4442, started and stopped in one command): `check_ag9_request.ts` exit 0, 17/17; `check_ag9_request_browser.ts` exit 0, 16/16; `check_ag9_reject.ts` exit 0, 17/17. `typecheck.mjs`: no new type errors, exit 0. eslint clean.

## Review round 2 (reviewer: Block 769ce845fd, two new Importants in the round-1 screen fix) and the answers
* I-3 (the buttons counted only lines with no due date, unlike the server; a Rejected line with an old date could not be re-asked in bulk) — fixed: both buttons count every line with nothing received yet and stay enabled while any is missing; the dialog says how many the chosen date will ask, by the server's own rule ("Everything missing is already asked by this date: nothing new will be asked."). Tests: "AG9-REQUEST B2 (review I-3)", "AG9-REQUEST B4 fail (review I-1, I-3)".
* I-4 (focus fell to the page body when the button was disabled after the request) — fixed: focus goes back to the button, or, if it cannot take focus, to the status line beside it. Tests: "AG9-REQUEST B2 (review I-4)", and B4 on a two-person case (the whole-case control by keyboard, focus back on it, axe clean).
* Round 2 checks (fresh copy `runtime_ag9i` 4443): `check_ag9_request_browser.ts` exit 0, 21/21; `check_ag9_request.ts` exit 0, 17/17.
* Two rounds are used: per REVIEW.md §6 a fresh reviewer reviews the whole head next.

## After the fresh reviewer's Approve (74d4d1a4e5): Copilot on #6571
* High: Request all missing chose lines from the list read but took their versions from a second read, so a line Received in between could be set back to Requested — fixed: the second read's state decides (only MISSING_STATES), and each update holds the state it read as well as the version (a change since is a 409). Test: "AG9-REQUEST RQS pass/fail (Copilot on #6571)" (unit, the two reads disagree).
* Low: the out-of-date line about the dialog's date — fixed (the dialog uses the UTC date, as the server).

## Deviations, said
* **Firm default:** the row says "firm default from a setting". There is no firm-level setting store on the case side, so the default is one constant, `REQUEST_DUE_DAYS = 14` (Sample), read by every firm. A firm-level setting is its own row.
* **"Today"** for a past due date is the UTC date (Unconfirmed: the firm's own time zone is not read here yet). The dialog's minimum and default use the same UTC date (since review round 1; Copilot on #6571).
* **"Their own link":** link tokens are kept only as hashes, so the email cannot carry the link itself; it says to upload "through your own link" and to ask the firm for it again if lost, as the virus-check re-upload email does (`documents/reupload-ask.ts`).
* **Touch list:** the row names one column (`due_on`); the Other line needs its name too, so `other_name` is a second nullable column in the same migration.

## Questions for the tech lead
1. **Wording (Sample):** the email ("The firm handling your application asks you for these 3 documents by 1 January 2027: …") and the dialog words are ours. Recommended: keep until the team's copy for AG-9-6 is read.
3. **Other lines per person:** no cap today. Recommended: none for Release 1 (staff only, audited); say if a cap is wanted.
2. **Single request emails too:** a one-line Request now emails the person (one email listing one). Recommended: keep (the row asks for one email per person per request); say if one-line requests should stay silent.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQF4bvmTyGNN1LpSGt
