Title: runtime: SCAN-MULTIPART — files stored by the multipart upload routes are scanned like every upload, never served before their scan (R1.66)

**Found on main (R1.66 needs a re-walk).** On main, a file stored by the multipart routes (`POST /runtime/cases/:id/documents`, `POST /runtime/checklist-lines/:id/documents`) gets **no `plat_file` record**. The PF-F3 scan gate (`platform/files/scan/gate.ts`) serves a file with no record, so these files were **served without any virus scan**. On main's app code, `check_scan_multipart` sees an EICAR test file uploaded this way served with 200, on both the bytes and the preview link (5/17, below). `check_csd5_preview` DW1 shows such a file as `NOT_SCANNED` and served. R1.66's earlier walk took the tus upload rail, which is scanned, so it never saw this route. The tech lead asked to be told at once (Lead 45).

**What and why.** Lead 45's row SCAN-MULTIPART, built as option 1, the one I recommended and Lead 46 approved (7 Dec): files from these routes go through the same scan as every other upload. They are queued for scanning, never served until clean, quarantined if infected, and never left at "Not scanned yet". No migration, live AI off.

**What it does.**
* `api/src/documents/store.ts` `withScannedCaseFile`: stores the bytes, as `withStoredCaseFile` does. In the same transaction as the document row it writes the file's `plat_file` record (door STAFF, SCANNING, its sha256, size and media type). After the commit it runs `ScanJob.scanOne`.
  * With the local stand-in scanner the file is CLEAN, or QUARANTINED with the `file.quarantined` event, the STAFF door's re-upload ask and the Owners' notice, before the route answers.
  * On S3 (GuardDuty) it stays SCAN_PENDING/SCANNING until the sweep finishes it. The gate answers 409 meanwhile.
  * If the scan call itself throws, it is logged (`scan_failed`). The record stays SCANNING, so the file is still never served, and the sweep picks it up.
* `api/src/case-documents.ts` and `api/src/case-checklist.ts`: the two multipart upload routes call `withScannedCaseFile`. They take `ScanJob` as optional (`@Optional()`), as other readers of the platform providers do.
* `api/src/MODULE.cases.rows/SCAN-MULTIPART.md`: the cases card's row (tests, tables).
* Not changed: the preview link's `scan` label. Today it says `NOT_SCANNED` for every case file. FILE-PROBLEMS (#5577) makes it read this record, so after both merge, these files read "Checked: clean".

**Merge order (Lead 47):** #5577 (FILE-PROBLEMS) merges first; it is queued. This PR merges after it. The two are not tied together.

**Done when** (Lead 45): a check uploads through the multipart route, on a copy with the stand-in scanner, and sees:
* the file served after it is clean;
* the file refused and quarantined when it is infected;
* nothing ever served before the scan.

That check is `tests/check_scan_multipart.ts` (copy started with `PLATFORM_IDENTITY=local`), 17 lines:
* SM1, case route: a clean PDF has its STAFF record, CLEAN when the route answers. Bytes 200, preview link 200.
* SM2, checklist-line route: the same.
* SM3: with the record set back to SCANNING, the bytes answer 409 and so does the preview link, both with `file-still-checking`. No stored document lacks a record.
* SM4: an EICAR PDF is stored (201) and QUARANTINED, with exactly one `file.quarantined` event. Bytes and preview link answer 410 with `file-removed-unsafe`.
* SM5: the same EICAR file on a checklist line is QUARANTINED and its bytes answer 410.

Not checked here: the STAFF door's re-upload ask (it rides on the `file.quarantined` event; its own checks are PF-F3's), and that the record is written inside the document row's transaction rather than just after it (read in the code, `store.ts`; no test fails if it moved).

Mutation: withScannedCaseFile's `scan.scanOne` call removed -> check_scan_multipart fails 8 of 14 (run before SM5 was added) (SM1/SM2 stay SCANNING and answer 409, SM4 is not quarantined and has 0 events); the file is still never served, because its record holds it at 409

**Checks and results** (isolated copies, never :4400; live AI off; US$0):
* `check_scan_multipart` on a fresh copy: **17/17** (`scanmp2 4475`, with SM5; 14/14 before it on `scanmp 4473`).
* `check_csd1_files_port` after the QA-819 fix (`csd1x 4476`): **24/24**.
* The same with the scan call removed (copy `scanmpm 4474`): **6/14**, the 8 FAILs listed above.
* `typecheck.mjs`: PASS (15 known, 0 new). eslint on the new check: clean.
* **Fails on main:** the same check with main's three app files (`git checkout origin/main --` store.ts, case-documents.ts, case-checklist.ts; copy `scanmain 4477`): **5/17**. No scan record on any file; the clean file and the EICAR file are served (200) on the bytes and the preview link.
* The 15 suites that upload through the multipart routes, `run-suites.sh --only` at cbd5782 (one copy each): **14 PASS, 1 FAIL**. check_c64_storage_api 48/48, check_c65_documents_api 74/74, check_csd1_part3 22/22, check_csd1t_file_type 59/59, check_csd1u_staff_door 30/30, check_csd5_flags 41/41, check_csd5_flags_browser 40/40, check_csd5_preview 23/23, check_csd5_preview_browser 54/54, check_csd6_reads_keep 51/51, check_csw2_evidence 32/32, check_fo6d_any_document 42/42, check_m3s4_blocking_api 20/20, check_scan_multipart 17/17. The FAIL is check_csd1_files_port 23/24, QA-819's duplicate insert: that suite started before the 6adf12f fix reached the tree. Re-run alone on the fix: 24/24 (above).

**Review round 1 (b37342c):** fresh Opus reviewer **Changes**, `qa/reviews/claude-runtime-scan-multipart.review.md`. Answers, all in 6adf12f:
* I1 (QA-819 in `check_csd1_files_port` inserted its own `plat_file` row for a multipart file; the route now writes it, so the insert hit the unique key and the read answered 200): fixed. QA-819 sets the route's own record back to SCANNING (only the scan columns, as plat_file_write allows). 24/24.
* Nit 2 (no infected file on a checklist line): SM5 added. The re-upload ask is not checked here (above).
* Nit 3 (stale comments in `store.ts`, `case-documents.ts`, `case-checklist.ts`): fixed.
* Nit 4 (no test fails if the record moved out of the transaction): kept as a known gap, said above.
* Pre-existing P1 and the questions: answered by Lead 47, below.

**Follow-ups (Lead 47, 7 Dec; not in this PR):**
* **SCAN-BACKFILL (runtime):** every file stored by the multipart routes before SCAN-MULTIPART, and every file moved by `tools/csd1-move-documents.ts`, has no `plat_file` record, so the gate still serves it unscanned. Give each one a scan record: scan it, or block serving until it is scanned. Done when a check on a copy with such files sees none served before its scan (clean served, infected 410), so the R1.66 re-walk covers them.
* **SCAN-ROUTES (runtime):** check the three other multipart routes (the fee receipt, `submission.ts:294`; the signed scan, `sign-steps.ts:262`; the validated copy, `fill-case.ts:628`) for any download path that serves a file without a scan. Done when each route has a pass and a fail test (served only after clean; refused when infected or not yet scanned), fixed where one is found.
* **R1.66 re-walk** after this PR and SCAN-BACKFILL merge.

**Review round 2 (44bef5c):** same reviewer **Approve**, 0 new findings (`qa/reviews/claude-runtime-scan-multipart.review.md`, Round 2). It re-ran check_scan_multipart (17/17) and check_csd1_files_port (24/24) on its own copies. The commit after 44bef5c adds only the review, this body and the staged line (no code or test).

**Continued 16 Dec (runtime lane, on the tech lead's brief; stop after 3 tries at any refused or red step).**
* Duplicate check: read origin/main 5dfa48771b at 12:20 IST 16 Dec (the brief) and again in this lane: no other open PR or lane takes SCAN-MULTIPART; no other caller of `withStoredCaseFile` on main outside `documents/store.ts`; this PR is the row's own and is continued, not duplicated.
* Docs read: none (no new library API)
* **Merge of main (7d3b358), only to clear the conflict (P-270).** One file conflicted, `api/src/case-checklist.ts`, in two places:
  * the `CaseChecklists` constructor: main added the optional message port (`msg`); this PR's optional `ScanJob` now comes after it. Nothing constructs the class by hand (`grep "new CaseChecklists("`: none).
  * `storeOnLine`'s comment and signature: main's signature (`duties`) with this PR's comment words.
  Nothing else changed in this PR's files by the merge.
* **Results on the merged head 7d3b358** (isolated copies, live AI off, US$0):
  * `run-suites.sh --only "check_scan_multipart.ts check_csd1_files_port.ts"`: exit 0. check_scan_multipart **17/17**, check_csd1_files_port **24/24**.
  * Mutation, again on this head: `scan.scanOne` call in `withScannedCaseFile` commented out (copy `scanmpm 4474`): check_scan_multipart **exit 1, 10 of 17 FAIL**; the file is still never served (its record holds it at 409).
  * `typecheck.mjs`: PASS (15 known, 0 new). `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0. `count-any.mjs --against origin/main`: 413, as at the base.
  * `run-suites.sh --changed origin/main..HEAD` selects every suite (shared files), so by `/next` step 4 only the touched files' suites ran here; the PR's GitHub check runs the rest.

**Review round 3 (3aaf283, the merged head): fresh Opus reviewer Approve; breaker Approve.** `qa/reviews/claude-runtime-scan-multipart.review.md` (Round 3) and `qa/reviews/claude-runtime-scan-multipart.break-report.md`. 0 Important, 2 Nit, 0 Pre-existing. The reviewer re-ran check_scan_multipart on 3aaf283 (17/17); the breaker tried EICAR at five places in PDF and PNG files, a 19.8 MB file, parallel uploads, refused writes, links made before a record was set back, extraction and readiness on a quarantined file: nothing unscanned or infected was served, and no document was left without a scan record. The commits after 3aaf283 add only the two reports and this body (no code or test).
* Nit 1 (reviewer and breaker; `documents/store.ts:64`, `:76`): a client's upload through these two routes (the "answer" duty passes `CaseActorGuard`) is recorded with door STAFF. Kept: both case doors run the same re-upload ask, so what is served and what is asked is the same; changing the door is a behaviour change that would need its own test and review.
* Nit 2 (reviewer; `tests/check_scan_multipart.ts:53`): SM1 does not assert the preview link's `scan` label is "CLEAN" now that FILE-PROBLEMS (#5577) is on main. Kept: SM3 asserts no stored document is without a scan record, and the label is #5577's own check.

**Questions**
* Question for the tech lead: should a client's upload through the multipart routes carry door CLIENT_LINK instead of STAFF (Nit 1)? My recommendation: yes, as a small follow-up row with a pass and a fail test, not in this PR (a code push here costs a new review round).

**CI red on 6be703a, fixed (16 Dec).** `parts (5)` failed on `check_csd5_preview.ts` DW1 (22/23, twice): it expected the preview link of a file stored by the multipart route to say `NOT_SCANNED`. That was the fault this row removes; with FILE-PROBLEMS (#5577) on main the link reads the scan record, so it now says `CLEAN`. A code cause, not a random failure. Tests only, no app code:
* `tests/check_csd5_preview.ts` DW1: expects `CLEAN`.
* `tests/check_file_problems.ts` FP4 (same cause; its setup asserted that a multipart file has no scan record): the record is taken away by SQL, to stand for a file stored before this change (SCAN-BACKFILL's case), and FP4 still proves such a file says `NOT_SCANNED`, never a false `CLEAN`.
* `tests/check_scan_multipart.ts` SM1 (the reviewer's Nit 2, taken with this push): asserts the preview link says `CLEAN`.
* These two older suites are outside the brief's "Touches" list: they asserted the old behaviour, so the row cannot go green without them. Said here rather than done silently.
* `run-suites.sh --only "check_scan_multipart.ts check_csd5_preview.ts check_file_problems.ts check_csd5_preview_browser.ts"`: 17/17, 23/23, 18/18, 54/54.

**Review round 4, diff-only (3f77b36): the same reviewer Block, 1 Important** (`qa/reviews/claude-runtime-scan-multipart.review.md`, Round 4). The three changed tests are honest and pass. Finding 1: `tests/journeys/j_68.ts` W1 (the qa lane's walk for R1.68, not run by this PR's suites) still required "Not scanned yet" for a file stored on a checklist line by the multipart route. Fixed in the next commit, same cause as DW1: W1 expects "Checked: clean", never "Not scanned yet"; the header lines say so. `j_68.ts` on a fresh copy (`j68 4476`): **15/15**. This file too is outside the brief's "Touches" list and is the qa lane's; changed because it would go red at this PR's merge.

**Fresh reviewer, whole head (976e7ff): Approve.** 0 Important, 1 Nit, 0 Pre-existing; journey score 8.5/10 (`qa/reviews/claude-runtime-scan-multipart.review.md`, last section). It re-ran check_scan_multipart 17/17, check_file_problems 18/18, check_csd1_files_port 24/24, check_csd5_preview 23/23 and `j_68.ts` 15/15, and searched all of problem 1 for a leftover `NOT_SCANNED` / "Not scanned yet" assertion: none. The commit after 976e7ff adds only that review section and this body (no code or test).
* Nit (`documents/store.ts:79`): the catch logs `scan_failed`, the name `scanOne` already uses for a scanner that throws. Kept: a log name only; a code push costs another review round. For the tech lead's list with the door STAFF question.
* The tech lead (PR comment, 16 Dec): no label is needed; Mergify queues green, non-draft PRs without one, and the Lead syncs the PR body from this file.
