runtime: IR-2d — the finished story receives most of the family's documents and uploads a Sample fee receipt page on each recorded filing

**IR-2d (Lead 44 on #5580; investor-ready audit #5503 screens 8 and 10, split from IR-2), runtime lane, second track.** No schema, no migration, no shared contract changed, no new route. Live AI off, US$0. The PR stays unlabelled; the Lead labels it (second track).

## Explainer
What changed: after Demo › Reset and Demo › Load the finished story, the Sample family case reads as a finished journey. Its Documents section shows 12 of 13 lines Received (each person's passport page, proof of financial support and fee payment receipt, and the partner's marriage certificate requested but still awaited), instead of 4 received and 9 "Not requested". Each of the three recorded filings' submission card shows "Transaction Approved page: transaction-approved-sample.pdf" instead of "No Transaction Approved page uploaded".
Why: the investor-ready audit (#5503 screen 8 point 5, screen 10 point 3) found "Not requested" on most document lines and no fee receipt page on the submission card in the demo.
What could break: (1) the story's load does about 20 more route calls (13 requests, 8 more uploads, 3 receipt uploads; a few seconds). (2) A check that expected the documents stage's old words ("passports received", "the rest stay Not requested") or 4 received lines would now see the new ones; the reviewer and I searched tests/, acceptance/, tools/ and web/ (results below). (3) With most documents received, fewer "documents not collected" warnings are passed at Ready to file; the story's other stages read the same (run below).

## What and why
* `api/src/finished-story.ts`, stage "documents": as before, each passport page is requested and received; now every other line still open (Not requested, Requested or Rejected) is requested and then received as a synthetic one-page PDF that says what it stands for, through the same product doors (`POST /runtime/checklist-lines/:id/request`, then `…/documents`). Lines of a type named in `documents.leave_requested` are requested only. A line a person marked not applicable or waived is left as it is.
* `api/src/finished-story.ts`, stage "record": after "Record the submission", the case officer uploads IRCC's Transaction Approved page (a synthetic PDF, Sample) on each recorded filing through the product's own door (B149, `POST /runtime/filings/:id/record/fee-receipt`), in the new exported `feeReceiptPages`. A refused page is named, never thrown (the record is already saved): the stage is partial and says which page was not stored. The stage's words say how many were uploaded.
* The fee payment receipt line of each checklist carries the same Sample Transaction Approved page (`documents.fee_receipt_type`); each line's state is read again before its upload, so a line another upload already met is skipped (review N3, N4).
* `web/src/components/demo-finished-story.tsx`: the Demo dialog's list now says "most documents received" and names the Transaction Approved page (review N2; words only).
* `samples/finished-story.json`: `documents` (specimen words, `leave_requested: ["marriage_certificate_copy"]`) and `fee_receipt_page` (words, file name), each with its basis; all Sample.
* Why not `api/src/demo.ts`: the brief said "Sample files and api/src/demo.ts only", but the story's documents and record stages are in `finished-story.ts` (the work `demo.ts finishedStory` runs). `demo.ts` is untouched, so no line of #5608 (IR-2c) is touched.
* Module card: `api/src/MODULE.demo.rows/IR-2d.md` (test, tables); frozen lines untouched.

## Plan
1. Read the row, the IR-2 challenge (#5580) and the finished story (done). 2. Change the two stages, data in the sample file (done). 3. Check after a reset, mutation (done). 4. Nearest suites on isolated copies. 5. Opus reviewer on the exact head.

## Done when; stop after 3 tries on any step
* **IR-2d pass:** after a reset (`POST /demo/reset`), Demo › Load the finished story; then, read as the case officer: the family case's checklist has most lines Received (at least three quarters; 12 of 13), none Not requested, and every line still open is Requested and of a type the sample file leaves out; every recorded filing's record (`GET /runtime/cases/:id/prepare`, `record.fee_receipt_files`, what the submission card shows) carries the Sample Transaction Approved page as a PDF. Test: `tests/check_ir2d_finished_documents.ts`, checks IR-2d-1 to IR-2d-10.
* **IR-2d fail:** the same test fails when the fee receipt upload is removed (below) or when fewer than three quarters of the lines are received (IR-2d-5).
* **IR-2d fail (review I1):** a fee receipt page refused after the record is saved never stops the story: the others are stored and the refused one is named with its filing and the route's words, so the record stage reads partial, "Recorded, but a fee receipt page was not stored: …". Test: `tests/check_ir2d_receipt_refusal.ts` (a fake upload route, no server).
* **IR-2d browser pass (Founder desk 3 brief, 7 Dec):** in a real browser at 1440 px, as the case officer on the family case's page: the Documents section shows 12 of 13 lines with state Received and "Received" on the line, each person's heading "n of m received", no line "Not requested", the one open line "Marriage certificate copy" Requested; the Submission to IRCC section shows on each of the 3 recorded filings "Transaction Approved page: transaction-approved-sample.pdf"; no script error. Test: `tests/check_ir2d_finished_story_browser.ts`, checks IR-2d-B0 to IR-2d-B10.
* **IR-2d browser fail:** with the fee receipt upload removed, the same screen reads "No Transaction Approved page uploaded" on the recorded filings and the check fails (IR-2d-B8, IR-2d-B9).

Mutation: finished-story.ts the fee receipt upload loop removed (`for (const id of [] as string[])`) -> check_ir2d_finished_documents.ts "IR-2d-9 pass: every recorded filing shows its fee receipt page" fails (9 passed, 1 failed, exit 1); restored, `git diff` empty.
* Second mutation (I1): `feeReceiptPages` throws a refusal (`must`) -> check_ir2d_receipt_refusal.ts "IR-2d fail (I1): a refused page never throws" fails (1 passed, 2 failed, exit 1); restored.
* Third mutation (browser): finished-story.ts:334 the recorded filings passed to `feeReceiptPages` replaced by `[] as string[]` -> check_ir2d_finished_story_browser.ts fails "IR-2d-B8 pass: every recorded filing shows …" ([]) and "IR-2d-B9 fail: no recorded filing reads No Transaction Approved page uploaded" (3) (9 passed, 2 failed, exit 1); restored, `git diff` empty.

## Checks and results
* `tests/check_ir2d_finished_documents.ts` on an isolated copy (ir2d, :4471): 10 passed, 0 failed, exit 0 (12 of 13 received; 3 recorded filings, each `transaction-approved-sample.pdf`).
* Nearest suites by their usage lines (`run-suites.sh --only`, isolated copies, live AI off), started on 3d60e033f: check_c102_copy_values 19/19, check_c102_finished_story_refusals 20/20, check_c102_story_validated_match 15/15, check_csw3_firm_scope 160/160, check_ir2d_finished_documents 10/10, check_m4_demo_smoke 13/13; exit 0.
* After the round-1 fixes (7d87a96c1): `tests/check_ir2d_finished_documents.ts` on a fresh copy (ir2d2, :4476) 10 passed, 0 failed, exit 0; `tests/check_ir2d_receipt_refusal.ts` (no server) 3 passed, 0 failed, exit 0.
* Pick-up by Founder desk 3's lane L-IR2d (7 Dec) after `git merge origin/main` (clean): `check_ir2d_finished_documents.ts` 10 passed, 0 failed, exit 0, then `check_ir2d_finished_story_browser.ts` on the same copy (rt_ir2db, :4474) 11 passed, 0 failed, exit 0; the browser check alone on a fresh copy (loads the story itself) 11 passed, 0 failed, exit 0. A first run counted 4 other `li[data-line]` elements without a state and read the Submission section while it loaded; the check now reads `li[data-line][data-state]` and waits for the submission groups.
* `run-suites.sh --changed origin/main..HEAD --list` selects in effect ALL (`finished-story.ts` is read widely); per `/next` §4 only the nearest suites ran here; the PR's check runs the rest.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise). eslint clean on the changed code files; `tsc -p api/tsconfig.check.json`: no error in them.
* `module-cards.py pr`: FAIL only on `MODULE.cases.md: 41 lines, over 40`, the same on origin/main; this PR does not touch that card. Pre-existing.
* Walk: no screen's code changed (only the Demo dialog's list words). The browser check walks the case officer's family case page at 1440 px (Documents, then Submission to IRCC); screenshots `product/screens/IR-2d/screenshots/ir2d-documents-1440.png`, `ir2d-submission-1440.png` (git-ignored, on the lane's copy).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("IR-2d", "fee receipt", "Transaction Approved", "finished story"), open PRs (#5608 IR-2c front office and #5613 IR-2a ribbon are sibling rows; neither touches `finished-story.ts`), main's code (the story received only passport pages and uploaded no receipt page) and qa/BUGS.md; none. Row IR-2d is now in main's BACKLOG.md (line ~1325); built from Lead 44's answer on #5580.
Docs read: none (no new library API)
Card unchanged: no; `MODULE.demo.rows/IR-2d.md` adds the test and tables (frozen lines untouched).
Reviewer: round 1 (Opus, screen-reviewer) on 3d60e033f: **Changes**, 1 Important, 3 Nits, 0 Pre-existing (review file `qa/reviews/claude-runtime-ir2d-finished-documents.review.md`; its own run 10/10).
* I1 (a refused receipt page after the record made the stage read "Stopped here"): fixed in 7d87a96c1 (`feeReceiptPages`); fail test `tests/check_ir2d_receipt_refusal.ts`.
* N2 (Demo dialog words), N3 (stale line read), N4 (two stand-ins for one payment): fixed in 7d87a96c1.
* Round 2 (Opus, diff only, 3d60e033f..7d87a96c1): **Approve**, 0 Important, 0 Nits, 0 Pre-existing; its own runs: check_ir2d_receipt_refusal 3/3, check_ir2d_finished_documents 10/10 on a fresh copy. No journey score (no screen changed beyond two lines of dialog words).

* Round 3 (fresh reviewer, Opus, whole head 8a342315d5, after the pick-up: merge of main, browser check): **Approve**, 0 Important, 2 Nits, 0 Pre-existing; its own runs: check_ir2d_finished_story_browser 11/11 (fresh copy, 3 min 59 s), check_ir2d_receipt_refusal 3/3; journey score 8/10 (Documents and Submission at 1440 px).
  * Nit 1 (B4 checks the open line's state, not its type): left; the API suite's IR-2d-7 checks the type (`marriage_certificate_copy:requested`), and the browser run shows the line "Marriage certificate copy".
  * Nit 2 (a story already loaded on the copy is reused without saying so): left; the check is documented to run after check_ir2d_finished_documents.ts on the same copy, and run alone it resets and loads (B0).

Reviewer: Approve 8a342315d517084bc93aaa18ee3b0c7ab2d75d0e

Every commit after 8a342315d5 is records only (this body, the review file and the staged comment line).

On the demo: on :4400, Demo › Load the finished story (type RESET), then Cases › the Visitor visa family case: Documents shows 12 of 13 received (the partner's marriage certificate Requested); Submission shows each recorded filing's "Transaction Approved page: transaction-approved-sample.pdf".
Cost: US$0.

## Questions
* Pre-existing, not this row: the submission card's upload time reads "Dec 7, 2026, 10:34 a.m." (`web/src/runtime/submission.tsx` `when`), where the web-runtime card's invariant says dates read "9 May 2029" (P-407). Recommendation: a small screens row; this PR leaves it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowFwV6ptvw2QRE2wwe
