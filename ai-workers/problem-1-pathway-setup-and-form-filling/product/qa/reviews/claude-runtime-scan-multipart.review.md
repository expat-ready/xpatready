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
