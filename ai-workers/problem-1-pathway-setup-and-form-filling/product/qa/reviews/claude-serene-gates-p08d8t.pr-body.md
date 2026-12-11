Title: runtime: R1.66 — CP1-UPLOAD-STATE: the client's link says a file is being checked, then sent or removed

Changed shared contract: `contracts/person-link.ts` (runtime's own): each file in `LinkDocumentLine.files` gains `checking: boolean`, and the client's file words move here as `LINK_FILE_WORDS` (one place for the API and the link page). The new field is additive. No migration.

**CP1-UPLOAD-STATE (wave 1, the first portal row; R1.66 and R1.101; CR-654), runtime lane, size S.** On their own link, a person who uploads a file sees "Uploaded ✓ — we're checking it" (Sample wording) at once. The line stays until the virus check answers. A clean file then reads "Sent ✓". An infected file is removed: its line reopens ("Needed again") with plain words asking for a new upload. A file the scanner could not check stays on the checking line and never reopens the line. Live AI off, US$0.

## Explainer
What changed: before, the link page said "Uploaded ✓" for every file, whether it was still being checked or not. It changed only when the file was removed, and even then only after a reload. Now the page says the file is being checked. While any file is being checked, the page asks the server again every 4 seconds, slowing to every 30 seconds once a file has been checked for 2 minutes. So "Sent ✓" or the removal words appear without a reload. The status line under the upload button says the checking words at once. Once the list holds the file, the status line says "Upload complete", and the file's own line (a polite live region) says, and announces, its scan words. Each sentence is said once. If one of those repeat asks fails, the list stays on screen, so an upload running on another line carries on.
Why: row CP1-UPLOAD-STATE (CR-654). Until now only staff saw that a file was being checked (`web/src/runtime/document-preview.tsx:31`). The client was not told.
What could break: (1) Any reader of the link's file words. Searched: only `link-page.tsx` and the API, and no test asserted the old clean words on the link. (2) The platform's own client words in `api/src/platform/files/scan/words.ts` (`STATE_WORDS.client`, "the client is never told a file is being checked") are **not** changed. That module is PF-F3 part 6's and `check_pff3_state.ts` asserts it. The link reads `case-checklist.ts`'s `CLIENT_SCAN_WORDS`, which now uses the new words. Question 1 asks whether the platform words should follow. (3) The staff side is unchanged (SCAN_WORDS, the preview, j_66).

## What and why
* `contracts/person-link.ts`: `checking` on each link file; `LINK_FILE_WORDS` { checking, sent, removed, uploaded, notKept, again } (Sample).
* `api/src/case-checklist.ts` `forLink`: the file's words are now SCANNING/SCAN_PENDING → checking, CLEAN → sent, QUARANTINED → removed (the same words as before). A file with no scan row → sent. The new field is `checking` = SCANNING or SCAN_PENDING. A scanner ERROR leaves the file SCAN_PENDING (PF-F3 rule 3), so it stays checking, and `removed` stays false.
* `web/src/runtime/link-page.tsx`, documents section only: the documents query refetches every 4 s while a file is checking, every 30 s after the first 2 minutes. A failed refetch keeps the lines mounted (`q.isError && !q.data`); only a failed first load shows "Your documents could not be loaded". The line's pill reads "Needed again" (danger tone) when every current file on a line that takes a file was removed. The line's staff state is kept (AG-9-21); only the client's word changes. Once stored, the status line reads the checking words until the list holds the file, then "Upload complete" (Sample); the file lines sit in an `aria-live="polite"` wrapper (`data-link-files`). `data-upload-words="done"` stays stable, so j_64 and j_66 wait on it unchanged. `data-link-file` is now `sent | checking | removed`.
* `tests/check_cp1_upload_state_browser.ts` (new) and the module card row `web/src/runtime/MODULE.rows/CP1-UPLOAD-STATE.md`.

## Plan
1. Duplicate check (below). 2. Contract + API words (done). 3. Link page (done). 4. Browser check with the scan stand-in, mutation (done). 5. Neighbouring suites unchanged (done). 6. A fresh reviewer on the exact head.

## Done when; stop after 3 tries on any step
* `tests/check_cp1_upload_state_browser.ts` exits 0. It uses the reference app's stand-in scanner (`EicarOnlyScan`, the fake's own rule `eicarVerdict`). U1: the checking line appears at once, reached by keyboard at 375 px. U2: clean → "Sent ✓" without a reload. U3: the EICAR test string reopens the line with the plain words; underneath the file answers 409 while checked and 410 once removed, so it is never served. U4: scan ERROR (the stored bytes removed before the scan reads them → `not_found` → SCAN_PENDING) keeps the checking line and does not reopen. U5: 1024 and 1440 px, axe, no sideways scroll, no page error. U6 (break M1): while a slow upload runs on another line, two repeat asks of the list answer 503; the list stays on screen and the upload finishes and is stored.
* Mutation: drop the checking line, i.e. the status line and the API's SCANNING/SCAN_PENDING words back to "Uploaded ✓" → it fails (exit 1).
* `check_pff3_scan.ts` and walk j_66 pass unchanged.

Mutation (M1 guard): link-page.tsx `if (q.isError)` instead of `if (q.isError && !q.data)` -> "CP1 U6 (break M1): …" fails (15/16, exit 1)
Mutation: link-page.tsx status line `"Uploaded ✓"` instead of the file's words, and case-checklist.ts SCANNING/SCAN_PENDING back to "Uploaded ✓" -> "CP1 U1: … the status line reads the checking words at once" and "CP1 U1: the file's own line reads the checking words too" fail (exit 1)

## Fresh reviewer (whole head 2aa82778e6): Approve, 0 Important, 2 Nits
Fresh reviewer: Approve 2aa82778e6db6841696ccd8523b4f355037d2892. Its own runs: the check 16/16, `check_pff3_scan.ts` 51/51, `j_66` 16/16, each exit 0. Its own mutation (CLIENT_SCAN_WORDS SCANNING/SCAN_PENDING → "Sent ✓") fails 12/16, exit 1. Every commit after 2aa82778e6 is records only.
* Nit 1 (if the one list ask an upload's end makes fails, polling stops until focus or a reload): no code change in this PR, to keep the approved head. Recommendation: a follow-up that keeps asking at 4 s while an upload is done and its file is not yet listed (Question 5).
* Nit 2 (U1's "at once" counts the checking words anywhere in the line; the status-line branch before the list holds the file is not held open by the test): no code change. The check's name says "in the line" in effect, and the mutation still fails it. Recommendation: in the same follow-up, hold the documents request in a route and assert the status span's own text.

## Round 3 (on a364a9377b): answers to round 2 (Block 5c92b8030e, 1 Important, 2 Nits)
* Review r2 I-1 (Important: the status line said "Upload complete" beside the removal words): fixed in a364a9377b. Once the new file is removed, the status line says "Not kept" (Sample, `LINK_FILE_WORDS.notKept`). It is never empty, so the waits on `[data-upload-words='done']` hold. U3 checks it.
  Mutation (r2 I-1): link-page.tsx `LINK_FILE_WORDS.uploaded` for a removed file -> "CP1 U3: …" fails (15/16, exit 1)
* Review r2 nit 2 (one held file slowed every later upload's ask to every 30 s): fixed in a364a9377b. A file newly being checked restarts the 4 s asks.
* Review r2 nit 3 (U6 also counted the ask the upload's own end makes): fixed in a364a9377b. U6 counts only refusals while the upload is not done.
* Runs on a copy built from a364a9377b: `check_cp1_upload_state_browser.ts` 16/16, exit 0, twice; `j_64` 27/27, exit 0. The round 2 runs of `j_66`, `check_csd1_part3` and `check_pff3_scan` stand: round 3 changes only the link page's documents section and the test.
* Round 3 follows REVIEW.md §6: no Lead was reachable from this cloud lane, so a fresh reviewer reviews the whole head (`Fresh reviewer:` line).

## Round 2 (on 0492928679): answers to round 1
* Breaker M1 (Major: a failed repeat ask unmounted every line and aborted an upload running on another line): fixed in 0492928679; fail test U6; mutation above.
* Breaker m1 / reviewer nit 2 (the repeat asks never end for a file the scanner never answers): fixed in 0492928679. The page asks every 30 s after 2 minutes; a hidden tab already stops asking.
* Breaker m3 / reviewer nit 1 (the removal sentence said twice; nothing announced after a reload): fixed in 0492928679. The file lines are a polite live region, and the status line says "Upload complete" once the list holds the file. U1 and U3 now check that each sentence is said once.
* Reviewer nit 3 (`mine` shadowed the module's `mine()`): renamed `newFile` in 0492928679.
* Breaker m2 ("Received" beside "we're checking it") and the set lines with several files: questions 3 and 4, no code change.
* Round 2 runs on a copy built from 0492928679: `check_cp1_upload_state_browser.ts` 16/16, exit 0, three times; `j_64` 27/27, `j_66` 16/16, `check_csd1_part3` 22/22, `check_pff3_scan` 51/51, each exit 0. Both mutations ran on their own rebuilt copies: exit 1 each (M1 guard: U6 FAIL; no checking line: 6 FAILs).

## Checks and results, round 1 (on 19377e92ef, isolated copy cp1up :4447, PLATFORM_IDENTITY=local; never :4400)
* `check_cp1_upload_state_browser.ts`: 14/14, exit 0, five times on the final test (three runs in a row on a freshly started copy). Each run takes about 1 min (one scan sweep answers all three files).
* Mutant (its own fresh copy, built from the mutated tree): exit 1, the two U1 checks FAIL with `"atOnce":"Uploaded ✓"`. The tree was restored after the run.
* Unchanged suites on the same copy: `tests/journeys/j_66.ts` 16/16, exit 0. `check_pff3_scan.ts` 51 passed, 0 failed, exit 0. The other readers of the link page and its words: `tests/journeys/j_64.ts` 27/27, exit 0 (W8 is the link upload on a Pixel 7), and `check_csd1_part3.ts` 22/22, exit 0. Its `case_reupload_ask_failed` log lines are its own fail cases.
* `run-suites.sh --changed origin/main..HEAD` selects 561 suites, because `contracts/person-link.ts` is read by every `/runtime/cases` caller: in effect ALL. Per `/next` §4 only the touched and nearest suites were run here (above); pr-suites runs the rest on GitHub.
* `node product/tools/graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise). `tsc --noEmit` (web) clean.
* Walk at 1440 px: the browser check walks the person's own steps by screens: open the link, upload, see it checking, then sent / removed. It ends at the next capability's first step (R1.64, the upload button offered again on the reopened line), at 375, 1024 and 1440 px. Screenshots (git-ignored, on the lane's copy): `product/screens/CP1-UPLOAD-STATE/u1-375-checking.png`, `u3-375-removed.png`, `u5-1024.png`, `u5-1440.png`.
* One test detail: Enter on the upload button is pressed a second time (after re-focusing the same button) if the first press opened no file chooser. On a freshly started copy the first press sometimes landed while the list was re-rendering. The check stays keyboard only.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (CP1-UPLOAD-STATE, "we're checking it", CLIENT_SCAN_WORDS), the open PRs and branches (cp1, upload-state), main's code (`forLink`, `CLIENT_SCAN_WORDS`, `link-page.tsx` LinkDocuments, `document-preview.tsx`) and qa/BUGS.md; none. PF-F3 (the scan) is reused. ADOPT-10 (document meter) counts a checking file as sent: consistent.
Docs read: none (no new library API: @tanstack/react-query@5.101.1 `refetchInterval` as a function of the query is already used in `web/src/modules/platform/saas/export/export-page.tsx:46`)
Card unchanged: no; `web/src/runtime/MODULE.rows/CP1-UPLOAD-STATE.md` adds the test.
No `Completes:` line: R1.66 is already scored Works, and R1.101's other rows (CP1-SUBMIT, CP1-LINK-SAFE) are still open. No `qa/built/` file for the same reason.

On the demo: open a person's own link (Demo inbox › a partner's link, enter the code), upload a PDF on a line. It reads "Uploaded ✓ — we're checking it", then "Sent ✓" within about a minute. A PDF holding the EICAR test string reads "Removed: this file could not be kept. Please upload it again.", and the line reads "Needed again".
Cost: US$0. Model: Opus 5.5, effort medium (P-788).

## Questions (also as 'Question for the tech lead' PR comments)
1. **Platform client words:** `api/src/platform/files/scan/words.ts` still says "the client is never told a file is being checked" (`STATE_WORDS.client`, PF-F3 part 6, asserted by `check_pff3_state.ts`). The link no longer follows that. Recommendation: a small follow-up row that aligns `STATE_WORDS.client` with `LINK_FILE_WORDS` (CR-654) and updates ST2, kept out of this PR so `check_pff3_*` stays unchanged as the row asks.
2. **Wording is Sample:** "Uploaded ✓ — we're checking it", "Sent ✓", "Upload complete", "Not kept", "Needed again". Recommendation: keep them until the founder's copy pass.
3. **Line word while checking (breaker m2):** the line's pill reads "Received" (the staff state's words) while its only file reads "we're checking it". Recommendation: part of the same copy pass; no code now.
4. **Lines with several named files (sets, C6.15; reviewer and breaker):** the line reads "Needed again" only when every current file on it was removed. One infected file among clean ones keeps the line's own word, while that file shows the removal words and the upload button stays. The row does not mention sets, and the Sample release has no set line to walk. Recommendation: a row decision; until then, keep it as built.
5. **Follow-up (fresh reviewer's two Nits):** keep asking while a finished upload's file is not yet listed, and hold the list request in U1 to assert the status span itself. Recommendation: one small runtime row after CP1-STILLNEEDED, which edits the same file and goes first.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJr2biZbnUri4umHyTz
