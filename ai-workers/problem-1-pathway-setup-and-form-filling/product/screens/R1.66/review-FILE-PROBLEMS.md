# Review: FILE-PROBLEMS (R1.66 virus scan, QA-893 follow-up), round 1

0 Important, 2 Nit, 0 Pre-existing

Branch `claude/runtime-file-problems`. Reviewed head `8416227631c4cffe104657865ceb5576d5854adf`, diffed against origin/main
(`git diff origin/main...8416227631`: 9 files, +131/−18). The checkout's tip `b68fe6b17a` adds only the PR-body file on top,
so the code is the same. Not risky under REVIEW.md §5: no money, permissions, schema, migration or CI. This is a fix PR
for QA-893 review Pre-existing 3 and 4 (`screens/R1.66/review-QA-893.md:54-62`). **Fix type: root cause.** The words
now carry the type in one place (`scan/words.ts`), and the preview link reads the gate's own state instead of a
constant.

## What I checked (evidence)
* **Re-run on my own isolated copies (live AI off, US$0, ports 4481 and 4482):**
  * `check_file_problems.ts` 18/18, rc 0. FP3 caught the file mid-scan: `state1: "SCANNING"`, then 409 with
    `…/file-still-checking`, then `scan: "CLEAN"`.
  * `check_csd5_preview.ts` 23/23.
  * `check_csd5_preview_browser.ts` 54/54. BR-1 reads "Checked: clean" on the rail-uploaded, scanned file.
  * I did not re-run the fail proof (12/18 with main's API files). FP1 and FP2 compare against `type`, which is absent
    from main's `words.ts`, and FP3's last step needs `scan: "CLEAN"`, which main's constant never gives. Both would
    fail on main.
* **Other consumers of the extra `type` key:** none break.
  * `STILL_CHECKING` and `REMOVED_UNSAFE` are read only by `gate.ts:33-42` and `s3-files.ts:263-264` (git grep at the
    head).
  * `check_pff3_gate.ts:83,95,134` compares `title` and `detail` only.
  * `S3FileLinks.open` has no route caller: `choose.ts:93-107` only builds it.
  * The gate's HttpException body keeps the same type values. Only the key order changed
    (`{status, ...STILL_CHECKING}`), and `ProblemErrors` (`main.ts:185,206`, per review-QA-893) still passes `extra.type`.
  * The web matches the 409 only by type (`document-preview.tsx:31-32`), and the value is unchanged.
  * Nothing else imported the `SCAN_STATE` constant that was removed.
* **Duck-typing on CaseFiles is sound.** `caseFilesProvider` always returns `gatedFiles(db, EntitledFiles(…))`
  (`documents/store.ts:37-39`), which is a `ScanGatedFiles` with `scanState`. EntitledFiles sits inside the gate, not
  outside it, so the cast finds the method. No test or source builds `DocumentPreviews` by hand (git grep
  `new DocumentPreviews`: none). It gets the provider through the feature (`features/case-documents-preview.ts:6`), the
  same frozen object that `case-documents.ts`, `case-document-reads.ts` and `visitor-visa-filings.ts` list. If wiring
  ever changed, the fallback gives NOT_SCANNED, which is the safe direction (see Nit 1).
* **No cross-firm leak.** `scanOf(x.document)` uses the document's own `firmId` and `storageKey`, after `reachDocument`
  has authorised the actor (`case-documents.ts:424`). These are the firm and key that `readCaseFile` read
  (`store.ts:69-71`). `scanState` reads inside `withFirm(firm, …)` by `firmId_key` (`gate.ts:66-71`).
* **"CLEAN" never claims a scan that did not happen.**
  * The answer is CLEAN only when the `plat_file` row says CLEAN.
  * The only writer of CLEAN is the scan job (`scan-job.ts:244`, from a GuardDuty or stand-in verdict; git grep for
    `"CLEAN"` writes).
  * A key with no row (multipart route, legacy `path` with a null `storageKey`) answers NOT_SCANNED. FP4 proves this on
    a live copy.
  * The state is read after the gated read (a race window), but that can only drift away from CLEAN (a later
    QUARANTINED gives NOT_SCANNED). It never moves toward CLEAN, and the bytes route reads through the gate again.
* **Type name: `file-removed-unsafe` rather than the brief's `file-removed-infected`. Agreed.**
  * The type has been on main since PF-F3 part 2a (the gate's virus-scan refusals).
  * The test fixtures and suites already read it (`check_csd5_preview_browser.ts:176`).
  * It matches the words' own title "Removed: unsafe file".
  * A second type for the same refusal would split the one-type contract this row exists to create.
  * The type URI is not shown to people. The panel's AG-9-55 words are unchanged.
  * The deviation is stated in the PR body ("Deviation (said, not silent)"), as CLAUDE.md requires.
* **House rules:** every file in the diff belongs to the row (rule 12). Synthetic Sample data only, no paid call,
  no names.

## Findings
1. **Nit — `api/src/case-documents-preview.ts:33,37`** (bug class: silent type escape).
   * Problem: `CaseFiles` is injected as `FilesPort` and then cast to `Partial<ScanGate>` with a runtime
     `typeof scanState` check. If the provider ever stops being gated, the badge quietly turns to "Not scanned yet" for
     every file, and the compiler cannot catch it. That is safe (never a false CLEAN), but silent.
   * Fix: type the injected field as `FilesPort & ScanGate` (the factory returns `ScanGatedFiles`) and drop the cast and
     the `typeof` branch. Keep the `!d.storageKey` guard.
2. **Nit — `tests/check_csd5_preview_browser.ts:8`** (bug class: test claim wider than its proof).
   * Problem: the header says the panel's "Not scanned yet" for NOT_SCANNED "is check_file_problems.ts FP4". FP4 proves
     only the API value (`scan: "NOT_SCANNED"`), not the panel's words. After this change, no browser check draws the
     "Not scanned yet" pill (`document-preview.tsx:149`); BR-1 used to.
   * Fix: either reword the comment to "the API's NOT_SCANNED: FP4; the pill's words are not walked", or add a BR-1 step
     that opens a multipart-stored file and reads "Not scanned yet".

## Journey test
Not scored as a person-walked journey. This is a runtime row with no new screen, and the brief limits my output to this
file. The one visible change ("Checked: clean" on a scanned file in the preview header) was walked by the scripted BR-1
at 1440 px on my own copy (54/54 above). No journey score is claimed for this check; the founder keeps an intended
user's unaided walk (D17/D20).

## Questions (left-out work, P-582)
* Files stored by the multipart route (and legacy `path` rows) are never scanned and are served through the gate as
  "no row" (`gate.ts` rule 2). The panel calls them "Not scanned yet", but "yet" promises a scan that never comes. Until
  CS-D1 part 3 moves them onto the rail, is there a row tracking that move and the wording? If not, the Lead adds an
  X-row.

Verdict: Approve 8416227631c4cffe104657865ceb5576d5854adf

## Round 2 (diff only, P-277: `8416227631..8a867797b7`, prototype path)
0 Important, 0 Nit, 0 Pre-existing.

* **Nit 1 (silent type escape): fixed.** `api/src/case-documents-preview.ts:33` now injects `FilesPort & ScanGate`.
  The `Partial<ScanGate>` cast and the `typeof scanState` branch are gone (`:37-38`), and the `!d.storageKey` guard is
  kept. The type is true to the wiring: `caseFilesProvider` (`documents/store.ts:37-39`) always returns
  `gatedFiles(...)`, which is typed `ScanGatedFiles` (`platform/files/scan/gate.ts:98`) and has `scanState`
  (`gate.ts:52-53`). `git grep "new DocumentPreviews"` still finds no hand-built instance. A key with no row gives
  `null`, which is not `"CLEAN"`, so it still answers NOT_SCANNED. The safe direction is unchanged.
* **Nit 2 (test claim wider than its proof): fixed.** `tests/check_csd5_preview_browser.ts:8-9` now says FP4 proves the
  API's NOT_SCANNED only ("API only"). This matches what FP4 asserts. The pill's words are still not walked in a
  browser, but the header no longer claims they are. The open Question above (wording and a rail for multipart files)
  stands for the Lead.
* Nothing else in the prototype diff. The other commit since round 1 holds records only (the PR body), and those are
  outside this diff.
* I did not re-run any journeys, as the brief said. The builder runs the checks on this head on ports 4471 and 4493.
  No journey score is claimed (same as round 1).

Verdict: Approve 8a867797b721d741f9a33df20455a4afd0886146
