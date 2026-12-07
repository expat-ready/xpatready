# Review: IR-2d, finished story's documents and fee receipt (runtime, round 1)

Reviewed head: `3d60e033f86042360aba39ebc44a6cba29155f35` on `claude/runtime-ir2d-finished-documents`; diff `git diff origin/main...3d60e033f8` (4 files). Not a risky PR (REVIEW.md §5): no schema, migration, permission, money logic or CI file.

**1 Important, 3 Nit, 0 Pre-existing**

## Evidence I ran
* `zsh tools/isolated.sh rv_ir2d 4475 start --ttl 60 && npx tsx tests/check_ir2d_finished_documents.ts 4475`: **10 passed, 0 failed, exit 0**. Documents stage: "13 lines; 12 received (4 passport pages and 8 other documents uploaded now, 13 lines requested first …); 1 still requested". The open line is `marriage_certificate_copy:requested`. There are 3 recorded filings, and each one has `transaction-approved-sample.pdf`. The builder's result reproduces.
* Old wording search (tests/, acceptance/, tools/, web/, product/tools): no suite checks "passports received" or "the rest stay Not requested". `acceptance/C10.2.test.ts:85` checks only "some received", so it still holds. Only web text matches (Nit 2).
* `fee_receipt_files` is the field the submission card reads: it is built at `api/src/submission-record.ts:63` and rendered at `web/src/runtime/submission.tsx:163`. So IR-2d-9 proves "the submission card shows the fee receipt" at the data level.

## Judgements asked for
* **finished-story.ts, not demo.ts: right.** `demo.ts` only starts the story. The documents and record stages live in `finished-story.ts`, so the brief's file list was wrong. The PR body states the departure openly, and it touches no line of #5608.
* **Line filter (finished-story.ts:270): correct.** The states it acts on (`not_requested`, `requested`, `rejected`) match the product's own `UPLOAD_FROM` (case-checklist.ts:418-419 and 459). `not_applicable` and `waived` are skipped. `request` is sent only from `not_requested`, and a `rejected` line goes straight to upload, which the door allows. Lines with an "all of" set: one upload leaves the line Requested (case-checklist.ts:437-438). The stage then counts that line under "uploaded", but the "N still requested" figure is read back afterwards, so the result stays truthful. IR-2d-7 would fail on such a line, so it cannot slip through unseen. No such set exists in today's family case.
* **Fee payment receipt line received before the record: not misleading.** At IRCC the fees are paid, and the proof is attached, before the application is submitted. So Received ahead of "Record the submission" is the real order. One remaining point about which stand-in file is used is Nit 3.
* **Test robustness: adequate.** The three-quarters threshold, the `leave.size === 0 || open.length > 0` guard and `recorded >= 3` all fit this one fixed Sample family. The fail path is shown by the receipt-loop mutation (IR-2d-9). Without the documents change, IR-2d-5 and IR-2d-6 fail (4 of 13 received). The usage line matches the regex `run-suites.sh` uses to pick up suites (product/tools/run-suites.sh:407).

## Findings
1. **Important. A refused receipt page after the record makes a recorded submission read "Stopped here".** `api/src/finished-story.ts:330-333`. Bug class: partial failure reported as a full stop.
   * What happens: the receipt upload runs after `PATCH …/record` has already recorded the filings, and it is wrapped in `must`. A refusal (for example 503 "The service is busy", the case `check_c82_record_browser.ts:129` covers) throws `Stop`. The `stage` wrapper (finished-story.ts:118-120) then marks the record stage `waiting`, shows "Stopped here", and gives a `why` that names no filing. That drops the "N filings recorded" words, and the load's audit line (demo.ts:132) counts the stage as waiting.
   * Why it is a bug this PR adds: before this PR the stage reported Done or Partial. The product's own screen treats exactly this case as "Recorded, but a fee receipt page was not stored" (`web/src/runtime/submission.tsx:93`, B149).
   * Fix: for each filing, check the upload's status instead of using `must`. Collect any refusal as `<filing label>: <words>`, keep the stage's normal result with the count of pages stored, and set `status: "partial"` with `why` naming the missed pages and where to upload them again. Add a fail check that wraps `routesAt` with a `Routes` whose `upload` refuses `/record/fee-receipt`: the stage must say the filings are recorded and name the missed page.
2. **Nit. The Demo dialog's intro now understates what the load brings.** `web/src/components/demo-finished-story.tsx:51` still says "…its scan uploaded; passports received" and does not mention the Transaction Approved page. The PR body says web/ was searched, but this line is still there. Bug class: stale user-facing text. Fix: "…most documents received (one left requested); a Sample Transaction Approved page on each recorded filing".
3. **Nit. The documents loop reads the checklist once, so one refusal could stop the whole story.** `api/src/finished-story.ts:268-276`. One upload can also mark another line of the same person Received (case-checklist.ts:451-465). The loop would then upload to that already-received line, which answers 409 (case-checklist.ts:419), and `must` stops this stage and every stage after it. The same happens on a set line whose own type is not a member (`memberOf`, case-checklist.ts:138-141). Today's 13 lines do not reach this, as the test run shows. Bug class: stale read in a loop. Fix: skip a line whose refusal is that it is already Received, or read the line's state again before uploading.
4. **Nit. The fee payment receipt line and the filing's receipt use two different stand-ins.** The `fee_payment_receipt` checklist line gets the generic specimen (finished-story.ts:274-275, "SYNTHETIC SPECIMEN (Sample, not a real document): …"). The same payment's receipt on the filing is the Transaction Approved specimen. Bug class: inconsistent sample data. Fix: use `s.fee_receipt_page.words` and `file_name` for the line whose type is `fee_payment_receipt`.

## Questions (left-out work, REVIEW.md §1)
* Row IR-2d is not yet in main's BACKLOG.md (the PR body says so); the Lead adds it.

## Journey test (reviewer role)
I did not score a browser walk, because this PR changes no screen and the journey-test skill scores screens. I checked its §4 ("data underneath") by my own run above. Not checked: the case page's Documents and Submission sections walked in a browser.

Reviewer: Changes 3d60e033f86042360aba39ebc44a6cba29155f35

## Round 2 (diff only, P-277)

Reviewed head: `7d87a96c16c6af2e36936633cbc8393da2013c37`. I read only `git diff 3d60e033f..7d87a96c1 -- …/prototype/studio` (5 files, +64 −17). Still not a risky PR (REVIEW.md §5).

**0 Important, 0 Nit, 0 Pre-existing**

### Evidence I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_ir2d_receipt_refusal.ts`: **3 passed, 0 failed, exit 0**. A refused page (503) does not throw: 2 pages are stored and the refused one is named as "Visitor visa: Partner: The server is busy: try again in a minute."
* `zsh tools/isolated.sh rv2_ir2d 4476 start --ttl 60 && npx tsx tests/check_ir2d_finished_documents.ts 4476`: **10 passed, 0 failed, exit 0**. Documents: 12 of 13 received, and only `marriage_certificate_copy` is still requested. All 3 recorded filings have `transaction-approved-sample.pdf`. The record stage is partial only because of the Paper IMM 5257 that was split out, which is the earlier behaviour.

### Round 1 findings
1. **I1: fixed, and the fix reaches the root cause.** The receipt upload now runs through `feeReceiptPages` (`api/src/finished-story.ts:346-353`), which checks each reply's status instead of calling `must`. A refusal is collected as `<filing label>: <words>` (the same `words` helper, line 75). The stage stays partial, and its `why` says "Recorded, but a fee receipt page was not stored: …" (lines 336-338), matching the product screen's own words (`web/src/runtime/submission.tsx:93`). When nothing is missed, `why` is null. The new test proves it: the builder's mutation that throws via `must` makes it fail (1 passed, 2 failed), and the test file is listed in `MODULE.demo.rows/IR-2d.md`. This is a function-level test with a fake route rather than a test of the whole stage. The stage's own wiring is two lines (339-340), and the server suite covers it on the pass path.
2. **N2: fixed** (`web/src/components/demo-finished-story.tsx:51-52`).
3. **N3: fixed.** Each non-passport line's state is read again before its upload, and a line already Received is skipped (`finished-story.ts:270, 276`). This adds one checklist GET per line, about 13 on this family, which is acceptable for the demo loader.
4. **N4: fixed.** The `fee_payment_receipt` line (`samples/finished-story.json` `documents.fee_receipt_type`) gets the Transaction Approved words and file name (`finished-story.ts:278-280`). The type exists on case checklists (`tests/runtime/check_m3s3_waive_api.ts:57`).

### New in this diff
Nothing found.

### Journey test (reviewer role)
Not scored, as in round 1: the diff changes no screen beyond two lines of dialog text.

Reviewer: Approve 7d87a96c16c6af2e36936633cbc8393da2013c37

## Round 3 (fresh reviewer, whole head)

Reviewed head: `8a342315d517084bc93aaa18ee3b0c7ab2d75d0e`. This is a fresh reviewer context (REVIEW.md §6): I read the whole PR diff `git diff origin/main...8a342315d5`, not only the commits after 7d87a96c1. Apart from the merge of main, the PR's own files are `api/src/finished-story.ts`, `samples/finished-story.json`, `web/src/components/demo-finished-story.tsx`, `api/src/MODULE.demo.rows/IR-2d.md` and three tests. Not a risky PR (REVIEW.md §5): no schema, migration, permission, money logic or CI file.

**0 Important, 2 Nit, 0 Pre-existing**

### Evidence I ran
* `zsh tools/isolated.sh rv3_ir2d 4477 start --ttl 60`, then `npx tsx tests/check_ir2d_finished_story_browser.ts 4477`: **11 passed, 0 failed, exit 0, 3 min 59 s** (the check reset the copy and loaded the story itself, B0 `[201,202]`). The Documents section has 12 of 13 lines Received. The one open line is "Marriage certificate copy: requested". The person headings read "3 of 3 / 3 of 4 / 3 of 3 / 3 of 3 received". The Submission section has 1 recorded group with 3 recorded filings (API), and the page shows 3 times "Transaction Approved page: transaction-approved-sample.pdf (PDF, 1 KB; uploaded by Case officer …)". There is no "No Transaction Approved page uploaded" and no script error. I stopped the copy afterwards.
* `npx tsx --tsconfig api/tsconfig.json tests/check_ir2d_receipt_refusal.ts`: **3 passed, 0 failed, exit 0**.
* I looked at the screenshot `product/screens/IR-2d/screenshots/ir2d-submission-1440.png`. Each Submitted filing shows its Fee receipt row with the Transaction Approved page, the Sample receipt number and "Upload a new page…".

### The browser check (emphasis asked for)
* **It proves the Done when.** "Documents received" is covered by B2, B3, B5 and B6, which read the rendered `li[data-line][data-state]`, its visible words and the `[data-received]` headings. "The fee receipt on each recorded filing" is covered by B8 and B9, which read `[data-receipt-file]` / `[data-receipt-none]` (`web/src/runtime/submission.tsx:181-182`) inside groups that carry the "Recorded · read-only" pill (submission.tsx:108). Both are checked after a reset and a load (lines 27-35).
* **It cannot pass vacuously.** Every count has a floor: `lines.length > 0` (l.55), `counts.length > 0` (l.61), `nRecorded > 0 && recordedApi >= 3` (l.74), and `files.length === recordedApi` (l.75). So an empty or skeleton page fails. If `caseId` is missing, the check exits 1 (l.39). On main's loader, B3 fails (the other lines stay Not requested) and B8/B9 fail (no receipt upload). I reasoned this from the diff; I did not run a mutation, because each run costs about 4 minutes and the API suite's mutations were already shown in rounds 1 and 2.
* **Flake risk: low.** The story is polled for up to 15 minutes, with a clear B1 failure if it is not done. The checklist comes from one query, so all its lines render together. The check waits for the submission groups, not the skeleton (l.49). The `waitForTimeout(500)` (l.50) is a settle pause, not something the result depends on.

### Findings
1. **Nit. B4 claims more than it checks.** `tests/check_ir2d_finished_story_browser.ts:57-58`. The header (l.3-4) and the name say each open line is "of a type samples/finished-story.json leaves requested". The code only checks that each open line is Requested and that there are at most `leave_requested.length * 4` of them. A wrong line left Requested would pass. The API suite `check_ir2d_finished_documents.ts` does check the type, so nothing goes unproved overall. Bug class: test weaker than its name. Fix: read the case checklist from the API (it already calls `/prepare`) and check that each open line id's `document_type` is in `leave_requested`, or reword B4.
2. **Nit. A reused story is not reported as reused.** `tests/check_ir2d_finished_story_browser.ts:26-27`. If the copy already holds a done story, the check uses it and skips B0 silently. That story may have been loaded by older loader code on a long-lived copy, so a pass would not prove this head's loader. Bug class: stale fixture reuse. Fix: print "reused the copy's finished story" when B0 is skipped, or reset unless the caller passes a `--reuse` flag.

Round 1 and 2 findings (I1, N2-N4) stay fixed at this head: `finished-story.ts:332-353` (feeReceiptPages, which reports partial and never throws), `:270-280` (re-read before upload, Transaction Approved page on the fee line), and `demo-finished-story.tsx:51-52`.

### Questions (left-out work, REVIEW.md §1)
* None new. Row IR-2d's BACKLOG entry is the Lead's (round 1).

### Journey test (reviewer role)
**8/10** for the part this PR changes: the case page's Documents and Submission to IRCC sections, as the case officer at 1440 px, after Demo › Load the finished story. The data underneath (journey-test §4) matches the screen. The Sample marks are visible, and each receipt shows who uploaded it and when. Points off: one line stays Requested with nothing on the screen saying it is left on purpose for the story (the dialog says "most documents received"), and I judged from the check's run and its two screenshots rather than a full hand walk of the whole case page.

Fresh reviewer: Approve 8a342315d517084bc93aaa18ee3b0c7ab2d75d0e
