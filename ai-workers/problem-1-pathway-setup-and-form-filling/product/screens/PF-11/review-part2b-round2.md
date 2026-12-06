# PF-11 part 2b (firm's full data download: client money's sections), review round 2

Reviewed: branch `claude/zealous-wright-7hb9do`, diff only, `b53ec6cf9005a90c8ad75dd078824258b10a8b0f..dbe51aa0afdb1e197398043426ea7294a61559ec` (commits 9b45833e, 141f18ff, dbe51aa0). Reviewer: the round 1 reviewer, in a fresh context. I did not build this. This is a risky PR (money, personal data; REVIEW.md §5). Round 2 is diff only (P-277, P-293), so nothing outside this diff is raised.

**0 Important, 3 Nit, 0 Pre-existing**

## Round 1 findings
| Round 1 | Status at dbe51aa0 |
|---|---|
| Important 1: a SCANNING or QUARANTINED evidence file fails the whole download (also the breaker's B1) | **Fixed, root cause.** `api/src/client-money/export/sections.ts:47-56` selects `scanState` and lists only CLEAN files. QUARANTINED, every other non-CLEAN state (SCANNING, SCAN_PENDING) and no-record files are named in the README, so the scan gate's `get` (`platform/files/scan/gate.ts:69-72`) is never called with a file it would refuse. DW10 now builds `mSvc` through `gatedFiles(nestDb(), files)` with a CLEAN, a QUARANTINED and a SCANNING row (`tests/check_pf11_firm_export.ts:99-112`). The new line checks that the export is DOWNLOADED, that neither file is in the zip, and that both are named in the README with their reason (`:124-125`). |
| Nit: mCol's TypeError | **Fixed.** `?.columns` at `tests/check_pf11_firm_export.ts:126`. Its Mutation line is now wrong the other way (Nit 1 below). |
| Pre-existing: `service.ts:138` fails the build on any file refusal | Left for a platform row, as I proposed. It is the PR's question 1. This is resolved for this PR because client money never hands the gate a file that is not CLEAN. |
| Breaker m1 (platform README words) | **Fixed.** The words at `platform-sections.ts:59` now say "Client money … is under client-money/". The header comment is updated too. |
| Breaker m2 (the audit line drops client money past 50 entries) | **Fixed.** `counts()` (`platform/firm-export/service.ts:55-61`) gives `total:`, then `module:<name>:<n>` for each module, then sections while room is left, capped at 50. DW10 registers platform, front office and client money, as in production, and checks all three `module:` entries and `<= 50` (`:108`, `:134`). No other test or code reads `platform.firm_export.ready`'s `rowCounts` (grep), so the format change breaks no reader. |
| Breaker m3 (rows held in memory) | A question for the tech lead (question 3). It is part 1's design and outside this diff. |

## What I ran (127.0.0.1:54329, never :4400; probes restored, `git status` clean)
* `check_pf11_firm_export.ts` at dbe51aa0: **82 passed, 0 failed**, exit 0.
* Mutation "evidence listed whatever its scan answer" (both non-CLEAN branches set to `false`): exit 1. The build logs `firm_export_build_failed FileStillChecking 409`, and 72 pass / 1 fail. The red is "no unexpected error" (a ZodError when the failed export is downloaded). This matches the PR body's "FAILED through the scan gate, no zip" and its "72/73".
* Mutation "trust entries dropped from MONEY_TABLES": exit 1, **3 red** (Nit 1).
* Not re-run: the `counts()` mutation. From the code, it is plausible: without `module:` entries the new regex cannot match.

## PR body answers
* "Review round 1" bullets: true (checked above). Commit 141f18ff exists and carries the fix.
* "Breaker round 1" bullets: true for B1, m1 and m2. m3 is moved to a question, with its reason.
* First line: "One shared line changed: the export's audit line" is true. `counts()` is the only change to shared platform code that changes behaviour. The platform-sections change is README words only.
* Question 4 (no scanner bound on the deployed store, so evidence files are always named, never included) is honest and correct. It follows from the CLEAN-only rule.
* The Mutation 1 line is not true (Nit 1).

## Findings

**1. Nit: Mutation 1's line now names too few reds** (bug class: inaccurate evidence).
PR body, Mutation 1: "DW10 pass 'holds its trust entries' and the schema check red". My re-run at dbe51aa0 has 3 reds. With `mCol` on `?.`, the third is now a real assertion, the minor-column line (`tests/check_pf11_firm_export.ts:128-131`), because `mCol("trust-entries", …)` is undefined. Fix: "3 red: DW10 pass 'holds its trust entries', the schema check, and the minor-column line".

**2. Nit: the module's README words can cut an id in half** (bug class: silent truncation).
`api/src/client-money/export/sections.ts:57-60`: the sentence before the reasons is about 260 characters. Each reason sentence lists up to 15 payment ids (about 38 characters each), so it is about 680 characters. When all three reasons have 15 or more files, the text passes 2,000 characters, and `words.slice(0, 2000)` cuts the last sentence (quarantined) in the middle of its list, possibly in the middle of an id. The count and the reason come first in the sentence and survive the cut. Fix: list 10 ids per reason (3 × about 480 + 260 < 2,000), or build the text sentence by sentence and stop before the limit.

**3. Nit: the questions for the tech lead are numbered 1, 3, 4, 2** (bug class: presentation).
PR body, "Questions for the tech lead". Fix: put them in order 1 to 4, so the lead's answers ("question 3") refer to the right one.

## Journey test (reviewer role)
Not scored out of 10, as in round 1. This PR has no screen (that is PF-11s, a later item), so there is no browser walk-through and no separate journey report. At the data layer, the Owner's journey (ask, wait, download) now holds through the production file gate: with SCANNING and QUARANTINED evidence present, the Owner gets the download, and the README says which files are missing and why.

Reviewer: Approve dbe51aa0afdb1e197398043426ea7294a61559ec

**Verdict: Approve.** No open Important. Round 1's Important 1 is fixed at its root cause, and its Pre-existing is resolved for this PR, with a one-line reason above (LR-133). The three Nits are optional.
