# Review: claude/runtime-scan-multipart (SCAN-MULTIPART, R1.66 virus scan), round 1

Head reviewed: `b37342c66825f86af5d46a24384dd23d6dbd284f` (commits a766d3ad63, b37342c668), diff `git diff origin/main...HEAD`
(5 files, +131 / -10). PR body read from `product/qa/reviews/claude-runtime-scan-multipart.pr-body.md` (draft).
A runtime PR, not a screen: the screen-review and journey-test skills do not apply, so there is no journey score.
Not a risky PR in REVIEW.md §5's sense (no migration, schema, permissions, money or CI), but it is a security fix.

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran (isolated copies, never :4400; live AI off; US$0)
* `isolated.sh rev 4481 start PLATFORM_IDENTITY=local` + `tests/check_scan_multipart.ts 4481 xr_studio_rev`: **14/14 passed**
  (SM1 `STAFF|CLEAN`, bytes 200, link 200; SM2 `STAFF|CLEAN`; SM3 409 `file-still-checking` on bytes and link;
  SM4 `STAFF|QUARANTINED`, 1 `file.quarantined` event, 410 `file-removed-unsafe` on bytes and link).
* `isolated.sh csd1 4482 start` + `tests/check_csd1_files_port.ts 4482 xr_studio_csd1` (an existing suite that uses the
  case multipart route): **23/24, 1 FAIL**. See Important 1.

## What holds (checked, no finding)
* **Transaction boundaries.** `documents/store.ts:72-79`: the bytes are put first, outside any transaction (CS-D1 rule 3,
  unchanged). Then `withFirm(firm, () => db.$transaction(...))` writes the `plat_file` row and then the document row
  (`storeVersion` / `storeOnLine`, both on `tx` only) in one transaction, as the case's firm. So the RLS policy `pf12_firm`
  and `platform_firm_first` see the right firm. The rail's `onComplete` already runs these two writers under its firm's
  transaction, so the RLS context is the same one they already use. A throw in `write` rolls back both rows, and
  `withStoredCaseFile` deletes the key. The scan is reached only after the commit (`store.ts:79`).
* **Constraints and trigger** (`prisma/migrations/20261125120000_platform-files__pff2_plat_file/migration.sql`). The
  insert sets no `scan_state` (it defaults to SCANNING, which `plat_file_write` requires), and no `scanned_at` or
  `signature_name`. `door` 'STAFF' is in the CHECK. `caseFileKey` is lower case and matches the key CHECK. `sha256Hex` is
  lower-case hex. The multipart limit (`MAX_DOCUMENT_BYTES`, 20 MB) is inside 1..26214400. Unique `(firm_id, key)` holds
  because the document id in the key is new each time.
* **A scan that throws.** `ScanJob.scanOne` already catches a scanner throw and turns it into ERROR → SCAN_PENDING with
  its retry (`scan-job.ts:236`). Anything else it throws (the job store, the DB) is caught at `store.ts:79` and logged.
  The row stays SCANNING or SCAN_PENDING, so the file is never served and the sweep or the queued retry finishes it. The
  route still answers 201 with the stored document. A scan running at the same time as a sweep is safe: the state change
  is the job's own conditional update (`scan-job.ts:244-246`), and the key `pff3-scan:<id>:1p1` is never queued twice.
* **DI.** `features.ts:17-27` adds every feature's providers to one module (the app module). So `ScanJob`
  (`features/platform-files.ts:52-73`) is visible to `CaseDocuments` and `CaseChecklists`. It does not depend on either
  of them (Db, LocalFiles, UploadDoors, PlatformClock, PlatformJobs, NOTIFICATION_PORT), so there is no cycle. On S3
  without GuardDuty the factory returns null. `@Optional()` then gives null and no inline scan runs, but the row exists,
  so the file stays 409 (fail closed, as on the rail). My run shows the job is bound: SM1 is CLEAN when the route
  answers.
* **The door's onQuarantined.** `documents/reupload-ask.ts:36` finds the document by `(firmId, storageKey = e.key)`. `e.key`
  is the `plat_file.key`, which is exactly `stored.key`, written to `case_document.storage_key` in the same transaction.
  `e.firmId` is the lower-case firm id, and `case_document.firm_id` is `@db.Uuid`, so it matches. The case-route EICAR in
  SM4 answers "no-line" (rule 2b), as it should. `caseStaffDoor` has no `onClean`, so CLEAN needs no document lookup.
* **Nothing served before the scan.** The gate (`platform/files/scan/gate.ts:62-71`) judges every `get` by the row. The row
  is visible exactly when the document row is (same commit), so no reader can reach the document while its file has no
  record. The local scan reads through `getForScan` (`features/platform-files.ts:64`), never through the gate.
* **Fix PR, root cause or symptom:** root cause for new uploads. Every write by the two multipart routes now creates a
  scan record. It does not cover files written before this PR (Pre-existing 1).

## Findings

**1. Important. Existing suite broken: `tests/check_csd1_files_port.ts:94-99` (QA-819) now fails.** Bug class: stale test
fixture / unrun regression suite.
QA-819 uploads through the case multipart route (`up`, line 41-43) and then inserts its own `plat_file` row for that key
to simulate SCANNING. That route now writes the row itself, so the insert hits `plat_file_firm_id_key_key`:
```
FAIL  QA-819 pass: a case document whose file is SCANNING answers 409 "Still being checked" (the gate inside FilesPort) —
{"reg":"ERROR:  duplicate key value violates unique constraint \"plat_file_firm_id_key_key\" ...","status":200}
23/24 passed
```
The run answered 200, not 409, because the file is CLEAN (the PR's scan), not because the gate is broken. The QUARANTINED
step after it only passes by accident: it updates the PR's row.
The PR body's "Suites that use the multipart routes" line is still `RESULTS_PENDING`, so this was not seen.
Fix: in QA-819, set the existing row back to SCANNING (`update plat_file set scan_state='SCANNING', scanned_at=null where
firm_id=… and key=…`, as SM3 does) instead of inserting one, and assert the row exists. Then run every suite that uploads
through either multipart route (at least `check_csd1_files_port`, `check_csd5_preview`, `check_c64_storage_api`, and the
CS-D1 part 2 checklist-line suites), and replace `RESULTS_PENDING` with the results before asking for round 2.

**2. Nit. The infected file on a checklist line is not exercised.** `tests/check_scan_multipart.ts:76-84` (SM4) quarantines
only a case-route file with no line. That path is "no-line" in `reupload-ask.ts:38`. The PR body says a quarantine brings
"the STAFF door's re-upload ask", but no check stores an EICAR file through `POST /runtime/checklist-lines/:id/documents`
and sees the line's 410 plus the ask (or its named "no-address"). The code path is sound (see above), so this is only a
test gap. Bug class: test gap. Fix: add one SM4 line on the checklist route, or reword the body to "the door's
onQuarantined runs".

**3. Nit. Stale comments.** `api/src/documents/store.ts:8-12` (rule 2) still says the multipart writes "have no row until
part 2 registers every write for the scan". `case-documents.ts:313` and `case-checklist.ts:431` still name
`withStoredCaseFile` as the multipart path. Bug class: stale comment. Fix: say the multipart writes now carry their
`plat_file` row (SCAN-MULTIPART), so the gate judges them.

**4. Nit. The "same transaction" claim has no test that would fail without it.** The PR's mutation removes only the
`scanOne` call. If the `platFile.create` moved after the commit (a window where the document reads with no record and is
served), SM1 to SM4 would all still pass. Bug class: test proves less than the claim. Fix: optional. Add a store.ts unit
check with a `write` that throws after the insert and asserts no `plat_file` row and no key remain, or state the
guarantee as code-only in the body.

**P1. Pre-existing. Files stored before this PR are still served without a scan.** On main, every file written by the two
multipart routes, and by `tools/csd1-move-documents.ts:41` (the move tool), has a `case-files/…` key with no `plat_file`
row. The gate serves a key with no row (`gate.ts:62-71`; only `case-documents/` with no row is held). This PR does not
touch those files: the demo and any copy keep serving them unscanned, including an EICAR file uploaded before the merge.
Bug class: missing backfill. Not caused by this diff. For a later row (see Questions).

## Questions (left-out work, P-582: for the tech lead to add rows)
* **Backfill (P1):** a tool (no migration) that writes a SCANNING `plat_file` row for each `case_document` with a
  `case-files/` key and no row, then lets the sweep scan it. Also: should the move tool register its writes the same way?
  R1.66's re-walk should cover both before it is re-marked done.
* **"Not scanned yet" is still on screen.** `api/src/case-documents-preview.ts:20` (`SCAN_STATE = "NOT_SCANNED"`) and
  `web/src/runtime/document-preview.tsx:149` still show "Not scanned yet" for these files until FILE-PROBLEMS (#5577)
  merges. My SM1 run shows `scan: "NOT_SCANNED"` on a CLEAN file. The row's "never left Not scanned yet" is true of the
  data now, but on screen only after #5577. The body says so. The tech lead should order or tie the two.
* **Other multipart routes:** `submission.ts:294` (fee receipt), `sign-steps.ts:262` (signed scan) and
  `fill-case.ts:628` (validated copy) also take uploaded files. I did not check whether they store bytes a person can
  later download. If they do, they need the same row.

## Verdict
Changes: fix Important 1 (the QA-819 fixture and the pending suite results). The approach and the code path are right.
Round 2 will read only `git diff b37342c66825f86af5d46a24384dd23d6dbd284f..HEAD`.

Reviewer: Changes b37342c66825f86af5d46a24384dd23d6dbd284f

# Round 2 (diff only, REVIEW.md §6)

Head reviewed: `44bef5cf16fd39095fd154f2f03777962d4e71af`. I read only `git diff b37342c668..44bef5cf16` (commits 78669317e3,
6adf12fe75, cbd5782d08 and 44bef5cf16): the app code part is 6adf12f (3 comments, 2 tests). The rest is the PR body, plus
this file as written in round 1, committed unchanged.

**0 Important, 0 Nit, 0 Pre-existing (new in this round)**

## What I ran (isolated copies, never :4400; both stopped)
* `isolated.sh rev2 4483 start PLATFORM_IDENTITY=local` + `check_scan_multipart.ts`: **17/17** (SM5: checklist-line EICAR
  `STAFF|QUARANTINED`, status 201, bytes 410).
* `isolated.sh csd1b 4484 start` + `check_csd1_files_port.ts`: **24/24** (QA-819: 409 while SCANNING, 410 once QUARANTINED).

## The round-1 findings
* **Important 1: fixed** (`tests/check_csd1_files_port.ts:95-98`). QA-819 now sets the route's own `plat_file` row back to
  SCANNING with an update, changing only the scan columns `plat_file_write` allows. The 409 assertion depends on that
  update hitting the row: without it the file stays CLEAN and the read is 200. So a missed update still fails the check.
  The suite results are now filled in: 14 of 15 suites pass, and the 15th is check_csd1_files_port, which ran before the
  fix (23/24) and passes 24/24 on its own after it. My run agrees.
* **Nit 2: answered.** SM5 (`tests/check_scan_multipart.ts:89-97`) covers the checklist-line route. The PR body now says
  plainly that the re-upload ask is not checked here.
* **Nit 3: fixed** (`store.ts:11-12`, `case-documents.ts:313`, `case-checklist.ts:431`). The comments now say correctly that
  the move tool's files still have no row.
* **Nit 4: kept as a known gap,** stated in the PR body. Acceptable for a Nit.
* **Pre-existing P1 and the Questions:** the tech lead turned them into follow-up rows SCAN-BACKFILL and SCAN-ROUTES and an
  R1.66 re-walk (Lead 47), and set the merge order: #5577 first, not tied. Nothing is left open for this PR.

I found nothing new in the diff. The body's "Fails on main" run (5/17, the EICAR file served 200) shows the check fails
without the change, as REVIEW.md §1 asks.

## Verdict
Approve: no Important finding is open.

Reviewer: Approve 44bef5cf16fd39095fd154f2f03777962d4e71af

## Round 3 (fresh reviewer, merged head 3aaf28375f)

0 Important, 2 Nit, 0 Pre-existing

A fresh context (REVIEW.md §6), with no earlier round on this PR. I read the PR's whole diff on the current head
(`git diff origin/main...HEAD`; code: `documents/store.ts`, `case-documents.ts`, `case-checklist.ts`,
`tests/check_scan_multipart.ts`, `tests/check_csd1_files_port.ts`), the merge's combined diff for `case-checklist.ts`
(`git show 7d3b35868b`), and the parts of main the PR depends on. I did not raise again any finding from rounds 1 and 2.

### What I checked
* **The conflict resolution** (`case-checklist.ts:189-192`, `:638-642`). The constructor keeps main's
  `@Optional() @Inject(MESSAGE_PORT) msg?` and adds the PR's `@Optional() @Inject(ScanJob) scan = null` after it. Both
  are explicit tokens, so the order of Nest's parameter metadata is right. `storeOnLine` keeps main's signature (the
  `duties?` that main added to `by`), and only its comment is the PR's. Main's `clock` and `dueFor` sit after the
  constructor, unchanged. The upload body (`:608-613`) is the PR's `withScannedCaseFile` call with no trace of main's old
  `withStoredCaseFile` call. Nothing was lost on either side.
* **No caller bypasses the scan.** On the head, `withStoredCaseFile` has one caller, `withScannedCaseFile`
  (`store.ts:75`). The only callers of `storeOnLine`/`storeVersion` outside the two multipart routes are the rail's doors
  (`documents/staff-door.ts:133-134`, `documents/client-link-door.ts:59`). They keep the rail's own key and its
  `plat_file` row (`{ key: file.key }`, no `docId`). Main adds no new route that calls `CaseDocuments.upload` or
  `CaseChecklists.upload`, and no web page posts to the two multipart routes: the link page uses the CLIENT_LINK rail
  (`web/src/runtime/link-page.tsx:194`), and staff use the platform rail.
* **DI.** `features.ts` still adds every feature to the one app module. `ScanJob` is still provided in
  `features/platform-files.ts:49-65`. No code builds `new CaseChecklists(...)` or `new CaseDocuments(...)` by hand. A
  null `@Optional()` (S3 without GuardDuty, or a lost provider) would be caught on the local copy: SM1, SM2, SM4 and SM5
  need CLEAN or QUARANTINED *when the route answers*, and without the inline scan the state stays SCANNING. Fail-closed
  holds even then, because the row exists and the gate answers 409.
* **`scanOne` on main** (`scan-job.ts:226-262`) has the same signature. It still runs under `withFirm` itself and still
  catches a scanner throw, so the `.catch` at `store.ts:79` covers only the job store or the database.
* **The preview's scan label.** FILE-PROBLEMS (#5577, `3eef1b93a5`) is now on main. `case-documents-preview.ts:37-38`
  reads `files.scanState(firm, key)`, which is this record. A multipart file is therefore "CLEAN" once scanned and is no
  longer "NOT_SCANNED". The case export (`case-export/exporter.ts:98`) reads the same record, so a clean multipart file is
  now attached there too. That is right.
* **Run:** `bash product/tools/run-suites.sh --only "check_scan_multipart.ts"` passes, `17/17 passed`, at commit
  3aaf28375f (isolated copy, its own port, never :4400).

### Findings
**1. Nit. Wrong comment or label: a client's upload is recorded as door STAFF** (`api/src/documents/store.ts:64`,
`:76`). `CaseActorGuard` (`case-checklist.ts:715`) also lets the "answer" duty (the simulated client) through both
routes. Main's CP1-ACTIVITY now counts such an upload on `checklist-lines/:id/documents` as the client's "family-link"
act (`case-checklist.ts:724-729`, `client-acts.ts:101-110`). The row still says `STAFF` and the comment says "a staff
member's upload". The behaviour is the same, because both case doors run the same `askAgain` (`reupload-ask.ts`), so
this is not Important. Fix: reword the comment ("door STAFF: the case side's own write, whoever sends it"), or pick
`CLIENT_LINK` when the actor has no "case" duty.

**2. Nit. Claim proved only indirectly: "never left at Not scanned yet"** (`tests/check_scan_multipart.ts:53-54`). The
comment says the label belongs to FILE-PROBLEMS (#5577), which is now on main. SM1 logs `a2.body?.scan` but does not
assert it. SM3's "has a record" line proves the label only through the preview's code. Fix: add `&& a2.body?.scan ===
"CLEAN"` to the SM1 link line, and update the comment.

### Questions (not findings)
* The head's check runs (REST `commits/3aaf283…/check-runs`) show `ci`, `pr-suites`, `types` and `gates` **skipped**,
  not green (the PR is a draft), and `reviewer-gate` failed. The row's Done-when needs `ci` and `pr-suites` green on the
  head SHA once the PR is marked ready. A local `tsc` on the whole API ran out of memory here, so CI's `types` is the type
  check for the merged constructor.
* Left-out work is already named as rows: SCAN-BACKFILL (files written before this PR) and SCAN-ROUTES (Lead 47).

## Verdict
Approve: no Important finding is open. The merge kept the PR's claims, and the check passes on the merged head.

Reviewer: Approve 3aaf28375f1cb38f0215fdb91e6624d47cb91ecd

## Round 4 (diff-only, 3aaf283..3f77b36)
Fresh reviewer, its round 2 (root `REVIEW.md` §6). Read only `git diff 3aaf28375f..HEAD`: the records under
`product/qa/reviews/` and three test files. No app code changed.

**1 Important, 0 Nit, 0 Pre-existing.**

### Checked
* **Round 3's Nit 2 is fixed.** `tests/check_scan_multipart.ts:53-54`: SM1 now asserts `a2.body?.scan === "CLEAN"`, and
  the comment is updated.
* **`check_csd5_preview.ts` DW1 (header :6-7, assertion :63).** The test now expects `"CLEAN"`. The PDF goes up
  `/runtime/cases/:id/documents`, the multipart route this row now scans at once. NOT_SCANNED is still proved, now in
  FP4. This is the new behaviour stated as it is, not a weakened check: the old `"NOT_SCANNED"` would now be a false
  expectation.
* **`check_file_problems.ts` FP4 (:83-88) is honest.**
  * The delete uses columns that exist (`plat_file.firm_id`, `case_document.firm_id`, `storage_key`) and is scoped to
    the one document and its own firm.
  * `sql()` (`acceptance/lib/m3.ts:22`) swallows errors and returns null, so a failed delete would make no noise
    itself. That cannot pass for the wrong reason:
    * The setup line re-reads the row with the same join that FP3 (:74) uses and needs to read `CLEAN`.
    * If the delete had failed, the row would still be there and would read `CLEAN`, because the route scans before it
    answers (SM1). The setup line would then go red.
    * FP4 would also get `"CLEAN"` from the preview and go red.
    * The read itself could fail only if FP3's identical read also failed.
  * FP4 still proves "a file with no scan record says NOT_SCANNED, never a false CLEAN". Removing the row is exactly
    the state of a file stored before this change, which is SCAN-BACKFILL's population.
* **Runs** (isolated copies, ports +14000, never :4400), at 3f77b365b2:
  * `check_file_problems.ts` PASS, 18/18
  * `check_csd5_preview.ts` PASS, 23/23
  * `check_scan_multipart.ts` PASS, 17/17
* **Stale-assertion sweep of `tests/` and `acceptance/`** (searched for NOT_SCANNED, "Not scanned yet", "no plat_file"
  and "no scan record"):
  * `check_csd5_preview_browser.ts:140` already expects "Checked: clean".
  * The "no plat_file row" lines in `check_csd1_doors`, `check_csd1u_staff_door`, `check_pff2_uploads` and `j_64` are
    about refused uploads, not stored ones.
  * `check_pf11x_case_firm_export` seeds its own rows.
  * One leftover is still stale: finding 1.

### Findings
**1. Important. A stale assertion that will go red: J-68 still expects a multipart-stored file to read "Not scanned yet"**
(`tests/journeys/j_68.ts:9` and `:126`).
* J-68's setup (:91) uploads the three-page PDF through `POST /api/runtime/checklist-lines/:id/documents`. That is SM2's
  multipart route, which this PR now scans before it answers.
* So the preview link answers `scan: "CLEAN"`, and `web/src/runtime/document-preview.tsx:148` shows "Checked: clean".
* W1's fail line needs `/Not scanned yet/` and `!/Checked: clean/`, so it fails once this merges. That will be on the
  next nightly or item-proof walk of J-68, not on this PR's `pr-suites`, which is why CI did not catch it.
* Fix (symptom of the same change as DW1):
  * Rewrite W1's fail line as "a file the scan passed reads Checked: clean, never Not scanned yet", as in
    `check_csd5_preview_browser.ts:140`.
  * Update the header at :9 and the stale note at :25 ("case files have no scan state until PF-F3").
  * NOT_SCANNED stays proved at the API by FP4.

### Verdict
Block. This is the fresh reviewer's second round, so §6.3 allows only Approve or Block. One Important is open, and its
fix is one assertion and two comment lines in `j_68.ts`. The tech lead decides. The three changed tests are honest, and
they pass.

Fresh reviewer: Block 3f77b365b2591421579d5a4c95cc3d4b9b9aa4eb

## Fresh reviewer (whole head 976e7ffb6c)

0 Important, 1 Nit, 0 Pre-existing

A new reviewer with no earlier round on this PR (root `REVIEW.md` §6.3). I read the whole diff on the head
(`git diff origin/main...HEAD`). The app code is `documents/store.ts`, `case-documents.ts` and `case-checklist.ts`. The
tests are `check_scan_multipart`, `check_csd1_files_port`, `check_csd5_preview`, `check_file_problems` and `j_68`. I
also read the main-branch code the change depends on: `platform/files/scan/gate.ts`, `scan-job.ts` `scanOne`,
`features/platform-files.ts`, `documents/reupload-ask.ts`, `documents/staff-door.ts` and the export readers of
`plat_file`. I formed my own verdict and did not raise any earlier finding again.

### What I ran (isolated copies, never :4400; all stopped; live AI off; US$0)
* `run-suites.sh --only` at 976e7ffb6c, one suite at a time:
  * `check_scan_multipart.ts` PASS, 17/17
  * `check_file_problems.ts` PASS, 18/18
  * `check_csd1_files_port.ts` PASS, 24/24
  * `check_csd5_preview.ts` PASS, 23/23
* `tests/journeys/j_68.ts` (R1.68, staff preview a document without downloading it) on its own copy on the runtime
  port 4436: **15/15**. W1 now reads "Checked: clean" for the PDF stored through
  `POST /runtime/checklist-lines/:id/documents`. axe is clean at 400, 1024 and 1440 px, the keyboard path works and the
  browser shows no page error.

### What holds (checked, no finding)
* **Failure paths in `withScannedCaseFile` (`store.ts:71-81`):**
  * The `plat_file` row (`:76`) and the document row are written in one interactive transaction. If the write is
    refused (validation, version conflict, commit failure), Postgres rolls back both rows, and `withStoredCaseFile`'s
    catch (`:60`) deletes the bytes. No stray row, no stray bytes.
  * `scanOne` runs only after the commit (`:79`). Because the error propagates, it never runs for a rolled-back row.
  * If the scanner throws, `scanOne` turns it into ERROR → SCAN_PENDING with a retry (`scan-job.ts:233`).
  * Any other throw (job store, database) is caught at `:79`. The row stays SCANNING and the minute's sweep picks it up.
    The gate answers 409 (`gate.ts` `refusalFor`) in every case, so the file is never served.
  * If no ScanJob is bound (`@Optional`, or S3 with no GuardDuty, where `platform-files.ts:58` returns null), the file
    still has its row and stays held. That fails closed.
* **No side effect from the STAFF door on clean.** The STAFF door has no `onClean`, so marking a multipart file CLEAN
  does not create a second document. On quarantine, `askAgain` finds the document by `storageKey`, and that also works
  for `case-files/` keys.
* **No caller bypasses the scan.** `withStoredCaseFile`'s only caller is `withScannedCaseFile`. The rail's doors keep
  their own key and their own row.
* **Every test change is honest.**
  * DW1 in `check_csd5_preview` and W1 in `j_68` now expect the new, correct state ("CLEAN" / "Checked: clean"). Both
    still assert the negative: never "NOT_SCANNED" / "Not scanned yet".
  * FP4 in `check_file_problems` deletes the row so that it stands for a file stored before this change. It still
    proves NOT_SCANNED for that file, and it would go red if the delete failed (the setup line re-reads the row).
  * QA-819 in `check_csd1_files_port` now sets the route's own row back to SCANNING instead of inserting a duplicate.
    Its 409 and 410 lines are unchanged.
  * None of these is weaker than before.
* **No old-behaviour assertion is left anywhere on the branch.** I searched every `*.ts/tsx/mjs/py/json/yaml` file under
  problem 1 for `NOT_SCANNED` and "Not scanned yet":
  * The only hits outside the four tests above are the label's own source (`web/src/runtime/document-preview.tsx:149`,
    `case-documents-preview.ts`, `case-export/exporter.ts`), which is correct for a file with no record (SCAN-BACKFILL's
    files).
  * `check_csd5_preview_browser.ts:140` already expects "Checked: clean".
  * The tests that count every `plat_file` row (`check_csd1_doors`, `check_csd1u_staff_door`, `j_64`) upload only through
    the rail. The tests that insert `plat_file` themselves (`check_pf11x_case_firm_export`, `check_csx1_export`,
    `check_pf11_firm_export`, the `check_pff3_*` suites) seed their own keys, not files stored through the multipart
    routes.
  * `acceptance/` holds no such assertion.
* **The Done-when lines match the PR body.** Served after clean is SM1/SM2. Refused and quarantined when infected is
  SM4/SM5, with one `file.quarantined` event. Never served before the scan is SM3. The mutation line is in the body,
  which reports 10 of 17 FAIL with `scanOne` removed. I did not re-run the mutation (no source edits allowed). The
  reasoning holds: without the inline scan, SM1, SM2, SM4 and SM5 stay SCANNING.

### Findings
**1. Nit. Ambiguous log event** (`api/src/documents/store.ts:79`). The catch logs `scan_failed`, which is the same event
name `scanOne` already uses for a scanner throw (`platform/files/scan/scan-job.ts:233`). Here the event means something
else: `scanOne` itself failed (the job store or the database), and the file was left for the sweep. Anyone reading the
logs cannot tell the two apart. Fix: use its own name, for example `case_file_scan_deferred`.

Already raised, not repeated:
* The door STAFF recorded on a client's upload (round 3, Nit 1; the question is with the tech lead).
* No test fails if the record moves out of the document row's transaction (round 1, Nit 4; a known gap stated in the
  PR body). I read the code and the record is inside the transaction (`store.ts:75-78`).

### Journey score (reviewer role, `.claude/skills/journey-test`): 8.5/10, pass
This is an API and safety row with no new screen. The one walk a person makes over it is J-68: staff open a file stored
through the multipart route. Its API side is SM1–SM5.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Upload → scanned → preview opens (J-68 W1–W4); SM1/SM2 |
| Next step obvious | 1 | J-68 W8 hands over to "File details…" → "Read by" |
| Plain words | 1 | "Checked: clean"; the gate's "Still being checked" and "Removed: unsafe file" |
| Feedback and state | 1 | The state is known before the route answers (local scanner); 409 and 410 carry typed problems (SM3, SM4) |
| Correct data | 1 | One record per file, door STAFF, CLEAN or QUARANTINED; one `file.quarantined` event (SM4) |
| Error recovery | ½ | The re-upload ask after a quarantine is not checked on these routes (PR body); a client's upload is recorded as STAFF (round 3, Nit 1) |
| Accessibility and screen sizes | 1 | J-68 W6 keyboard; W7 axe clean at 400, 1024 and 1440 px, no sideways scroll |
| Speed | ½ | The scan now runs inside the request. Instant with the local scanner; not measured on S3/GuardDuty |
| Visual quality | 1 | No visual change; the J-68 panel is unchanged apart from the label |
| Trust and sources | ½ | The local scanner is the EICAR-only stand-in, which says so; a real scanner is not shown on this copy |

Not tested: a real screen reader; S3/GuardDuty; files stored before this change (SCAN-BACKFILL); the other three
multipart routes (SCAN-ROUTES). These are the named follow-up rows, not findings.

### Verdict
Approve. No Important finding is open. All four touched suites and J-68 pass on this head. The failure paths fail
closed, and no test on the branch still asserts the old behaviour.

Fresh reviewer: Approve 976e7ffb6c7495ffdb4cd96f659797949c40a65c
