# AS-1c part 1: review round 1 (diff `264e2cac95..82e9e27d12`)

1 Important, 2 Nit, 2 Pre-existing

Reviewer: a fresh reviewer context (did not build this). Scope: only `git diff 264e2cac95..82e9e27d12` (stacked on PR #4747,
AS-1s, the scoring rules), per root `REVIEW.md`. Not a risky PR (no money, permissions, schema, migration or CI).

## What was run (cloud copy, 4 Dec 2026, head 82e9e27d127d848d43901112a75d8512385e8fc9)
* `npx tsx tests/check_as1c_express_entry_cited.ts`: 12 passed, 0 failed.
* `npx tsx tests/check_as1s_scores.ts`: 34 passed, 0 failed.
* `npx tsx tests/check_as1m_eligibility_move.ts` (the eligibility move): 52/52 passed.
* `npx tsx tests/check_c69_runs.ts` (the case check's runs): not run here, it needs the Mac's database (psql at
  `/opt/homebrew/...` refused). It is pure for the outcome lines it holds and none of its snapshots carry a grid, so
  `withScores` returns early for them (`scores.ts:154`); the builder should still run it on the Mac.
* Journey test (`.claude/skills/journey-test`): **not scored.** The diff changes no screen and no route, and this copy
  has no database to start the app; the only user-facing effect is Important 1 below, found by reading the screen
  file. A journey score belongs to the screen work that shows scores (CS-106c, scores on the case).

## Correctness of the outcome rule (`engine/eligibility/scores.ts:153-160`)
Checked and holds:
* Only a grid with `gapToPass > 0` is named; `gapToPass` is non-null only for a FIXED_PASS_MARK grid with a numeric pass
  mark and no missing line (`scores.ts:131-132`), so an incomplete grid never gives Not eligible (BR-7, missing facts
  give Possibly eligible) and a DRAW_RANKING grid never does (P-236, no cut-off predicted). "with spouse" cannot tell
  makes the spouse line missing, so the grid is incomplete: no Not eligible from it either.
* At exactly the pass mark: `max(0, 67 − 67) = 0`, not below (R1 fail line).
* A failed gate keeps Not eligible and `failedGates`; the grid is named beside it (R4). Missing gate facts stay in
  `missingInputs` next to a below-pass-mark verdict, matching P-229 (3) (the founder's "one failed rule gives Not
  eligible even while facts are missing, and they are listed too") and `FAIL_BEATS_MISSING` (R5).
* A not-met review gate (P-230 (1), "for the representative's review") plus a total below the pass mark gives Not
  eligible with the gate still in `reviewGates`: consistent with "a review rule never gives Not eligible *on its own*".
* Grids for another combination are filtered out (`scores.ts:141`); no grid → no new key (R6), so results made before
  AS-1s keep their bytes.

## Callers of `assess()`
* `api/src/assessments.ts:69` stores `results: [result]` in the frozen envelope: the new key is stored as is; old rows
  are never rewritten. Only releases carrying a pass-mark grid change outcome; none is released in `samples/` today, but
  `api/src/library-score-grids.ts` can import and release one.
* `engine/answer-keys.ts:361` (rule-set runs) compares `r.outcome` with a key's expected outcome: a key written before
  AS-1c on a release with a pass-mark grid would now fail, which is the intended change.
* `api/src/configurator/eligibility.door.ts:83,93` does not call `withScores` (Pre-existing 1).
* `web/src/runtime/eligibility.tsx` (the case check screen): Important 1.

## Findings

### Important 1. The case check screen shows "Not eligible" with no reason when the pass mark is the cause
`web/src/runtime/eligibility.tsx:244` (the screen's `Result` type at `:24` has no `belowPassMark` or `scores`).
**Bug class:** verdict without its reason (BR-8, "the result in words": reasons name failed gates, the gap to pass or
the missing facts). This diff adds a way to reach `NOT_ELIGIBLE` with `failedGates` empty. The screen then renders
"Fails: . The representative reviews this, and IRCC decides." (or "Fails: ; also needs: …"), and the fold-out "How this
result is worked out" (`:230-234`) still says only a disqualifying rule gives that result and "No points score on this
application". The audit line (`assessments.ts:85`) is fine (outcome word only). Reachable on any release that carries
an imported FIXED_PASS_MARK grid.
**Fix:** in `eligibility.tsx`, when `belowPassMark` is non-empty, name each grid in the Not eligible line with its
`scores[].words` (e.g. "Below the pass mark: FSW selection factors: 57 of 100; pass mark 67: 10 below the pass
mark"), and add one bullet to "How this result is worked out" ("A points total below a grid's pass mark gives Does not
qualify"). Prove it with a line in an existing pure or acceptance check (a release with a pass-mark grid below the mark
shows the grid's words, never an empty "Fails:"). The full score table stays CS-106c's; this is only the reason line the
outcome change needs. (Alternative if the Lead prefers: hold the outcome change until CS-106c ships the line, and say so
in the PR; then this is resolved with that one-line reason.)

### Nit 1. The pass-mark rule ignores `failBeatsMissing`
`engine/eligibility/scores.ts:158`, `assess.ts:96`. **Bug class:** switch partly honoured. `assess(..., failBeatsMissing
= false)` (the team's AG-3-13 reading: Not eligible only when every gate input is present) still gives Not eligible from
a pass mark while gate facts are missing. No production caller passes `false` (only `tests/check_c69_runs.ts`), so it
does not block. **Fix:** pass the flag to `withScores` and apply it the way `outcomeOf` does (`assess.ts:85`), or say in
the doc comment that the pass mark always beats missing gate facts.

### Nit 2. The IRCC sentence is shown as a word-for-word quote in code while the sources file says the tool condenses
`engine/eligibility/scores.ts:148-149`, `tests/check_as1c_express_entry_cited.ts:2-3`. **Bug class:** quote not
verified (AGENTS rule 4, P-170: values cited with page, quote and date). The sources file is honest that row labels are
condensed; these short sentences are probably verbatim, but they are not yet browser-checked. Nothing numeric rests on
them (the fixtures' 67 is labelled a test number), so it does not block. **Fix:** add "(read through the fetch tool, 4
Dec; browser check pending, questions.md Q2)" after the quote, or drop the quote and cite Lead 17's ruling plus the
sources file section.

### Pre-existing 1. The port adapter and `assess()` disagree on the outcome for a release with grids
`api/src/configurator/eligibility.door.ts:83,93` takes the outcome from the gates alone and answers `scores: []`. Since
AS-1s, a missing grid line already differed (Possibly vs Likely); after this diff the gap widens (Likely through the
door, Not eligible on the case). Already named in `questions.md` Question 4; it needs its row (AS-1x or a one-file part).

### Pre-existing 2. A run is never marked out of date when a grid fact changes
`engine/eligibility/assess.ts:103-107` (`inputsOf` reads `gateFacts` only), used by `api/src/assessments.ts:83`. **Bug
class:** stale verdict not flagged (BR-13, "out of date when a fact it read changes"). A stored run's outcome now rests
on grid facts (since AS-1s for Possibly, since this diff for Not eligible), but changing a language score or the age
does not flag the run. Not caused by this diff; log for CS-106c (it stores and returns `scores[]` on the case).

## Sources and questions (`screens/AS-1c/sources-2026-12-04.md`, `questions.md`)
* Honest: the file says every value stays Sample until a browser read, no grid or value is committed, and the fixtures
  in the test are labelled Sample. No value is presented as cited.
* Spot-checked against my own knowledge of the IRCC tables (not a citation): FSW age, experience, language and
  adaptability points; CRS age, education, first and second language, spouse factors, skill transferability and
  additional points; the IELTS to CLB rows: all match. The 3 Nov 2026 "Labour Market Integration factor" and the
  high-wage tables are after what I know and could not be checked; their arithmetic is consistent (100+140+150+140 = 530;
  110+150+160+150 = 570).
* The questions are well founded: the shared caps, the "with spouse" input and the 5-fact skill-transferability bands
  cannot be written in the grid language as `library-score-grids.ts` validates it today.

## Questions (left-out work, REVIEW.md §1, P-582)
1. AS-1c's "Done when" lines are not met by this part (cited grids and gates, three hand-computed profiles, a profile
   missing education → Possibly, `listAssessable()`, stable content hash). The PR should say it is part 1 and the row
   stays open; the Lead decides on AS-1x (questions.md Q1) before part 2.
2. The browser read of the three IRCC pages (questions.md Q2, Q3) needs an owner and a row.
3. The test file is named `..._cited.ts` but holds no cited value yet; fine as part 1 if part 2 adds the citation
   checks to the same file, as the row says.

## Test quality
Each rule has a pass and a fail line; R1, R2 fail, R3 fail, R4 fail and R6 fail would fail without the change (old
code gave Likely or Possibly). R5 shows P-229 (3) with the default flag. Missing: the review-gate case (P-230 (1)) and
the flag-off case (Nit 1); neither blocks.

## Verdict
Fix Important 1 (or resolve it with the Lead's one-line reason to hold the outcome change until CS-106c); the Nits are
optional.

Verdict: Changes 82e9e27d127d848d43901112a75d8512385e8fc9

## Builder's answers (round 1 → round 2)
* Important 1: fixed. The "Fails" line moved to a pure helper, `web/src/runtime/eligibility-fails.ts` `failsWords`. It names each grid in `belowPassMark` with its own words (total, pass mark, gap), after any failed gate. "How this result is worked out" gains one line when the release has a pass-mark grid (`PASS_MARK_HOW`). Fail test: check_as1c R7 (pass and fail).
* Nit 1 (`failBeatsMissing=false` ignored by the pass-mark rule): kept. A grid gives Not eligible only when every one of its lines is read, so its own facts are never missing. The founder's P-229 (3) holds for gates, and the only caller passing false is none in production. Noted for AS-1x.
* Nit 2 (the IRCC sentence shown as word for word): fixed. `scores.ts` and the check's header now say it was read through the fetch tool, wording not yet checked in a browser.
* Pre-existing 1 and 2: questions.md Q4 (the door) and the AS-1x follow-up (`inputsOf` reading score facts).
* Questions 1-3: the PR body says "part 1" and lists the row's Done-when lines still owed. The browser read is questions.md Q2, for the Lead to assign. The `_cited.ts` file is the row's named test file; its cited sections come with the grids.

## Round 2 (diff `82e9e27d12..6c05393123` only, P-277)

0 Important, 1 Nit, 0 Pre-existing

### What was run (cloud copy, 4 Dec 2026, head 6c0539312390b6623ec37023a7b67b6baa9339ba)
* `npx tsx tests/check_as1c_express_entry_cited.ts`: 14 passed, 0 failed (R7 new: pass and fail).
* `npx tsx tests/check_as1s_scores.ts`: 34 passed, 0 failed.
* `npx tsc --noEmit -p web`: exit 0 (the screen's widened `Result` type and the new import compile).
* Journey test: still not scored, same reason as round 1 (no database here to start the app; the change is one line
  of words, proven by the pure helper).

### Important 1 (round 1): fixed
* `web/src/runtime/eligibility-fails.ts:7-11` `failsWords` names every failed gate, then every grid in `belowPassMark`
  with its own `scores[].words` (total, pass mark, gap; trailing full stop dropped so the sentence reads once), and
  falls back to "`<grid>`: below the pass mark" if a grid's words were ever absent. An empty "Fails: ." can no longer
  happen for a pass-mark Not eligible. Used at `web/src/runtime/eligibility.tsx:246`; the screen's `Result` type
  (`:25`) now carries `belowPassMark` and `scores`, which `assess()` already stores as is (`assessments.ts:69`).
* `eligibility.tsx:234` adds `PASS_MARK_HOW` only when the release has a grid with a pass mark, so releases without one
  keep their fold-out unchanged.
* R7 would fail on the old line (the old JSX gave "Fails: ." with no grid) and also proves a gate alone names no grid.

### Answers to the round 1 Nits
* Nit 1 (`failBeatsMissing=false`): kept, with a reason that holds for the grid's own facts; the remaining case
  (gate facts missing while the grid is below the mark, flag off) has no production caller and is noted for AS-1x.
  Accepted.
* Nit 2 (quote not browser-checked): fixed at `engine/eligibility/scores.ts:148-149` and the check's header lines 2-3,
  both pointing to `sources-2026-12-04.md`.
* Pre-existing 1, 2 and Questions 1-3: answered as logged (questions.md Q4, AS-1x, the PR body says part 1).

### Nit 3. The new fold-out line uses a word the screen does not show
`web/src/runtime/eligibility-fails.ts:13` (`PASS_MARK_HOW`). **Bug class:** product word drift (PRODUCT.md words). The
screen shows the outcome as `OUTCOME_WORDS.NOT_ELIGIBLE` ("Does not qualify", `contracts/case-check-words.ts:16`) and the
bullets beside it use that constant (`eligibility.tsx:231-232`), but `PASS_MARK_HOW` hard-codes “Not eligible”. In the
same fold-out, the unchanged `data-score` bullet (`eligibility.tsx:236`) still says "No points score on this
application." directly under the new points-grid bullet (the round 1 symptom, refer to Important 1). **Fix:** build the
line from `OUTCOME_WORDS.NOT_ELIGIBLE` (a function or template in the helper), and show "No points score" only when
`r.scores` is absent. Does not block.

### Verdict
Important 1 is fixed and proven; no open Important. Nit 3 is optional.

Verdict: Approve 6c0539312390b6623ec37023a7b67b6baa9339ba

Builder on Nit 3: kept for the follow-up (AS-1x or CS-106c, whichever first shows scores on the case check). There, build PASS_MARK_HOW from OUTCOME_WORDS.NOT_ELIGIBLE and show "No points score" only when `scores` is absent. A code push now would owe a third review round for a wording nit.

## Round 3 (diff-only, 101e243cfb..10e77c0352)

Reviewed: `git diff 101e243cfb284fe846ba4faf846d81a8d61de4de..10e77c0352beeb5845096e411288a3b3143c70c7` only (two
commits, a0d8828589 and 10e77c0352), a push after the round 2 Approve (REVIEW.md §6). Reason for the push: CI job `fast`
failed on 101e243cfb because `tests/check_b148_words.ts` (C6.9, case-check words; P-236, three outcomes only) found
"not eligible" at `web/src/runtime/eligibility-fails.ts:1` and `:13`.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

What was checked:
* **Import path.** `web/src/runtime/eligibility-fails.ts:5` imports `OUTCOME_WORDS` from
  `"../../../contracts/case-check-words"`, the same relative path `web/src/runtime/eligibility.tsx:20` already uses;
  the file exists and exports `OUTCOME_WORDS.NOT_ELIGIBLE = "Does not qualify"` (`contracts/case-check-words.ts:16`).
  `tests/check_as1c_express_entry_cited.ts:8` imports this module under tsx and passes, so the path resolves outside Vite too.
* **Shown sentence.** `PASS_MARK_HOW` (`eligibility-fails.ts:15`) now renders "...a total below the pass mark gives
  “Does not qualify”; while a fact is missing its total is “so far” and never gives it." It is shown at
  `eligibility.tsx:234` (`data-pass-mark`). This is a root-cause fix: the word now comes from the one source, not a
  second hand-written copy. It also closes the first half of round 2 Nit 3; the "No points score" half sits outside
  this diff and stays with the follow-up the builder named.
* **No other pre-P-236 words.** The diff adds only "Does not qualify" and the interpolation; the header comment now
  says the outcome's name comes from the contracts file. `scores.ts` still says "Not eligible" in its doc comment, but
  only the new lines are in scope and they add no outcome name.
* **Tests reading PASS_MARK_HOW.** `grep tests/` finds no test reading `PASS_MARK_HOW`; its only reader is
  `eligibility.tsx:22/234`. `failsWords` is unchanged.
* **Comment accuracy (`engine/eligibility/scores.ts:152-153`).** Correct against the code: `gapToPass` is null unless
  the grid is FIXED_PASS_MARK and complete (`scores.ts:132`), so a DRAW_RANKING grid never enters `belowPassMark`
  (`:158`) and its total never sets the outcome; `waits` takes `missing` from every grid (`:157`), so a DRAW_RANKING
  fact still missing turns LIKELY_ELIGIBLE into POSSIBLY_ELIGIBLE (`:159`, BR-7). Comment-only; no behaviour change.

Checks run at 10e77c0352 (from `prototype/studio`):
* `npx tsx tests/check_b148_words.ts`: exit 0 (13/13 passed)
* `npx tsx tests/check_as1c_express_entry_cited.ts`: exit 0 (14 passed, 0 failed)
* `npx tsx tests/check_as1s_scores.ts`: exit 0 (34 passed, 0 failed)

Journey score: not rerun for this round; the diff changes one fold-out sentence's word and a code comment, and the
round 1/2 journey score stands.

**Process note (REVIEW.md §6, not a code finding).** Two rounds were already used, so this push-after-Approve review is
round 3: it counts only with the tech lead's written `Lead allows round 3:` line on the PR, or else a fresh reviewer's
`Fresh reviewer: <verdict> <full head SHA>` line. The builder should not label `review: approved` for 10e77c0352 on this
section alone without one of those.

Verdict: Approve 10e77c0352beeb5845096e411288a3b3143c70c7

## Round 4 (diff-only, 445c4c9d39..0af0af7e06)

0 Important, 0 Nit, 1 Pre-existing

This is a push after Approve, so it is reviewed on its diff only (P-277, P-293). The diff is one line,
`web/src/runtime/eligibility-fails.ts:5`: the import of `contracts/case-check-words` now ends in `.ts`. It is a
root-cause fix for CI `types` on 445c4c9d (`TS2835 ... nodenext`). The api project (`api/tsconfig.json`: `module`/`moduleResolution`
`nodenext`) type-checks this web file through its imports, and nodenext needs an explicit extension on relative imports.
* Both `api/tsconfig.json:8` and `web/tsconfig.json:11` set `allowImportingTsExtensions: true` with `noEmit`, so the
  `.ts` extension is legal in both projects. Web uses `moduleResolution: bundler`, and Vite resolves `.ts` imports as-is.
* Precedent: `api/src/assessments.ts:12` already imports the same contracts file as `case-check-words.ts`.
* **Pre-existing 1 (consistency, outside this diff):** `web/src/components/eligibility-gates-editor.tsx:11`,
  `web/src/components/answer-key-editors.tsx:11` and `web/src/runtime/eligibility.tsx:20` still import
  `contracts/case-check-words` with no extension. They pass today because the api project does not reach them. If an api
  file ever imports one of them, the same TS2835 error comes back. Fix: add `.ts` to those three imports in a later item.
  This does not block the PR.

Checks run at 0af0af7e0697481926c7714cc2ce241123684fe3:
* `typecheck.mjs` from the repository root: exit 0, `PASS no new type errors (15 known, 0 fixed)`; api 15 known errors,
  none in `eligibility-fails.ts`; web 0 errors.
* From `prototype/studio`: `npx tsx tests/check_b148_words.ts` exit 0 (13/13 passed).
* `npx tsx tests/check_as1c_express_entry_cited.ts` exit 0 (14 passed, 0 failed). This check imports
  `eligibility-fails.ts` under tsx, so the `.ts` path resolves at runtime.
* `(cd web && npx tsc --noEmit -p .)` exit 0.

Journey score: not rerun. An import-path change does not change behaviour, so the earlier journey score stands.

Process note (REVIEW.md §6): this is the round after round 3. It counts only with the tech lead's `Lead allows round 3:`
line (or a later lead line) on the PR, or else a `Fresh reviewer: <verdict> <sha>` line.

Verdict: Approve 0af0af7e0697481926c7714cc2ce241123684fe3
