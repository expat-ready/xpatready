Title: runtime: C9.5 — adopting a new release moves only the filings not yet submitted (QA-1241)

**Row QA-1241-FIX. Item: R1.72** (also R1.82, C7.6). No migration. Shared contract changed: `contracts/runtime.ts` (`ReleaseUpdate` gains `moves` and `stays`, `ReleaseMoved` gains `moved` and `stayed`; nothing removed). Live AI off, US$0.

## What and why
qa found (QA-1241, Major) that a case with some filings recorded as submitted could never adopt a new release: "What changes for this case" refused the whole case ("Can't move: <name>'s filing is recorded as submitted"), so the open filing stayed on a form edition IRCC no longer accepts, and Ready to file asked it to "Adopt update", which the case could not do.

The founder decided (P-1021, 16 Dec): only filings not yet submitted move to the new release; a submitted filing keeps the release and form editions it was filed on.

Now:
* Move is allowed while at least one filing is open. The case gets its new pin as before.
* A submitted filing is never written to (the move also leaves its added forms alone). It reads the release that was in force when it was recorded (the newest pin made at or before the record's time). Read on that release: the facts its forms read, their edition, copies, by-hand boxes, Online answer sheet, out-of-date marks and review. Still read from the case's release: which form lines apply, their channel and signing, and "not needed" (see Questions). On the golden case, where Release 8 changes only IMM 5476's edition, everything Prepare shows of a submitted filing is byte-equal before and after.
* The panel says which filings move and which stay ("Stays on Release 7, filed 16 Dec"). What changes and the work groups are about the open filings only (this also fixes QA-1242 for the move).
* With every filing submitted the answer is 409 `nothing_open`: "Every filing of this case is recorded as submitted, so there is nothing to move. Nothing was changed."
* The other refusals (`fill_running`, `type_mismatch`, `assessment_only`) are unchanged.

## Plan (as built)
1. `engine/runtime/release-update.ts`: `moveRefusal` takes the number of open filings; `recorded` is gone, `nothing_open` added. New pure rules `pinAt` (the pin in force at a moment) and `withoutPeople` (the case read without the people of submitted filings).
2. `api/src/release-update.ts`: the list and the move split the filings into open and submitted; lines, work groups, touched filings and counts are for the open ones; `moves` and `stays` are returned; the audit line names both groups; the toast counts moved and stayed filings when a submitted one stayed. Under the case's row lock the open filings are read again: if they differ from the open filings read at the start of the move, the answer is "read the list again" (Record submission takes the same lock, so a filing is never recorded on one release while the case moves to another).
3. `api/src/case-prepare.ts`: for the people of a submitted filing that stays on an earlier pin, the form facts, edition (`editionOf` per filing), copies, by-hand boxes, out-of-date marks and review-after-move are read on that pin. `api/src/readiness-inputs.ts` passes the filing to `editionOf` (3 lines).
4. `web/src/runtime/release-update.tsx`: a "Which filings move" section in the panel, shown only when a filing is submitted.
5. Tests: the two c95 checks extended; `acceptance/C9.5.test.ts` C9.5-10 now expects `nothing_open` (it asserted the old refusal).
6. Row page `api/src/MODULE.cases.rows/QA-1241-FIX.md` (P-712).

Files beyond the row's list, each needed by the row: `api/src/readiness-inputs.ts` (the `editionOf` call passes the filing) and `acceptance/C9.5.test.ts` (one check asserted the removed refusal). `engine/runtime/readiness.ts` is not changed.

## Done when; stop after 3 tries
* `tests/check_c95_release_update.ts` exits 0 (rules: pass and fail for `nothing_open`, `pinAt`, the open-only lines; an assessment-only release still refuses with `assessment_only`, named first; an added form is taken over only on a filing that moves).
* `tests/check_c95_release_update_browser.ts` exits 0: the golden family case after `tools/demo-golden.sh` with Release 8 approved (qa report steps 1-9): Move is on; Kiran's open filing moves to Release 8 and reads IMM 5476 (11-2025); Priya's, Arjun's and Meera's submitted filings, records and filed facts are byte-equal before and after and read Release 7 and IMM 5476 (11-2021); Ready to file stops asking Kiran to adopt; a request crafted to name a submitted filing changes nothing of it; a case with every filing submitted gets `nothing_open`, no pin, no audit line; a copy being filled still gets `fill_running`.
* `acceptance/C7.6.test.ts`, `tests/check_c76_readiness.ts`, `tests/check_pl2_golden.ts`, `acceptance/C9.5.test.ts` pass.
* Stop after 3 tries on the same failure, then "Question for the tech lead".

Mutation: put back the `recorded` refusal → the family-case pass fails (result below when run).

## Explainer
What changed: adopting a new release on a case now moves only the filings not yet submitted; submitted filings stay on the release they were filed on.
Why: a case with one submitted filing could never adopt a new form edition for its open filings (QA-1241; founder decision P-1021).
What could break: the move of a case to a new release, and what Prepare and Ready to file show for a submitted filing after a move. A case with no submitted filing moves as before.

## Checks and results
All on isolated copies in the cloud lane (never :4400), live AI off, 16 Dec:
* `tests/check_c95_release_update.ts`: 46/46, exit 0.
* `tests/check_c95_release_update_browser.ts`: 65/65, exit 0 (axe and 1440 / 1024 px on the new panel states; the golden family case, 30 checks).
* `acceptance/C9.5.test.ts`: 49/49, exit 0. `acceptance/C7.6.test.ts`: 26/26, exit 0.
* `tests/check_c76_readiness.ts`: 91/91. `tests/check_c76_readiness_api.ts`: 34/34. `tests/check_pl2_golden.ts`: 41 passed, 0 failed.
* `npm run typecheck`: no new type errors. eslint on the changed files: clean. `graph.mjs --check`: passes. `count-any.mjs --against origin/main`: 413, the same as the base.
* Mutation, run: with the `recorded` refusal put back in `moveRefusal`, the golden family-case section fails 13 of 30 (Move stays refused, Kiran keeps "Adopt update", no pin) and `check_c95_release_update.ts` failed 3 of its then 42. Put back as built: green.
* `run-suites.sh --changed` picks every suite for a shared contract, so the suites of the touched files were run by their usage lines (above); the PR's GitHub check runs the rest.

Walk (the case officer, 1440 px, by the browser check's steps): Cases › SAMPLE-VV-FAMILY-1 › Ready to file shows Kiran's "Adopt update to the current edition" › "What changes for this case" › "Which filings move" lists Kiran's filing "Moves to Release 8" and the three submitted filings "Stays on Release 7, filed 16 Dec"; no refusal; Move is on › Move › toast "Moved to Release 8. 1 filing moved; 3 submitted filings stay on the release they were filed on. …" › Prepare application shows what the move did, for Kiran only › Ready to file no longer says "Adopt update". Screenshots stay on the lane's copy (`product/screens/B145/screenshots/C95-*-family-partial-move-*.png`, `…family-after-move…`, `…nothing-open…`; git-ignored).

## Notes for the tech lead
* The brief says the QA-1240 fix merged in #7359. #7359 merged only its PR-body file; the code is in open PR #7363. This row does not need it: the check records the accepted-until date through the existing `PATCH /editions/:id/accepted-until` route (the qa report's step 13). No impact review file is touched.
* The one field of a submitted filing's readiness that follows the case is `pin_revision`: it is the case's read token (a review POST echoes it), not a fact of the filing. The byte-equal check leaves it out and says so.
* Known limit, not built here: the answers' type check (`type_mismatch`) still reads every person's answers, because the case keeps one set of answers and one questionnaire on the release it is on. A submitted filing's form lines, their channel and signing also come from the case's release; its item list is already frozen at record (BK-17). On the golden case Release 8 changes only IMM 5476's edition.
* The check makes two stand-ins with SQL, each said in the check: one copy read as "being filled" (for `fill_running`), and a record of submission on the golden copy's one-filing case (for `nothing_open`, as `tests/check_csc1_close.ts` makes it).
* Timing rule the derivation rests on: a pin's time and a record's time are their transactions' start times. Record submission and the move take the same case row lock, Record refuses a view read before a move (its version holds the pin revision), and the move refuses when the open filings changed since its list was read. So a filing recorded before a move never reads the new pin.
* Seen, not changed: a submitted filing still shows the line "edition … was accepted by IRCC until … Adopt update" when its edition's date has passed (it showed it before this row too). Whether a submitted filing should carry readiness lines at all is a separate question.

Duplicate check: read origin/main 5dfa48771b45c54a1d98d87963a53a8953c93a9b at 12:20 IST 16 Dec (the brief): the shaped row QA-1241-FIX is the only row on it; no open PR names QA-1241; no branch `claude/*1241*`. Searched again here on origin/main beb6ba6537: `BACKLOG.md` (rows QA-1240-FIX and QA-1241-FIX only), `qa/BUGS.md` (QA-1241 this, QA-1242 overlap), open PRs (none names 1241; #7363 is QA-1240-FIX), `git ls-remote` (no `*1241*` branch); none.
Docs read: none (no new library API)

On the demo: reset to the golden copy, release IMM 5476 (11-2025) on Visitor visa (To review › New edition › Review impact › Accept, decide the form fields, Review and release). Then Cases › SAMPLE-VV-FAMILY-1 › "What changes for this case": Kiran's filing moves, the three submitted filings stay on Release 7; press Move; Ready to file for Kiran no longer says "Adopt update".
Cost: US$0.

## Review
Round 1 on 395241faa7 (`qa/reviews/runtime-qa1241-fix-review-r1.md`): Changes, 4 Important, 1 Nit. Each answered once:
1. The move wrote to a submitted filing's added forms: fixed. The takeover is scoped to the open filings read under the lock (engine `additionsTakenOver`, pass and fail in `check_c95_release_update.ts`). A database-level check (a form added while the filing is open, then the submission recorded, then a release that holds that form) is left out for its cost, not because the state cannot be reached; the rule is proved pure and the `updateMany` carries the same filing filter.
2. Prepare read the case's release for the Online answer sheet, the added-form mark and the signed-copy words of a submitted filing: fixed (three lines); the claim above is narrowed, and the rest is under Questions.
3. Stray screenshot `prototype/studio/fam.png`: removed (my debugging capture, committed by mistake).
4. No test for `assessment_only`: the check moved into `moveRefusal` (first in order) with a pass and a fail in `check_c95_release_update.ts`. An API-level check needs an assessment-only release of the case's own combination, which the packs do not build.
5. Nit, race wording: corrected in the plan.

Round 2 on f8811c52c0, diff only (`qa/reviews/runtime-qa1241-fix-review-r2.md`): Approve, 0 Important, 2 Nit. Nit 6 (the "Added by the case officer" tag of a submitted filing's added form is still read on the case's release, `case-prepare.ts` `addedOn(s, i.form, …)`): not changed, so the approved code stands; the claim is corrected above and it is the first question below. Nit 7 (my reason for no database-level check was wrong): the words in item 1 are corrected. The commits after f8811c52c0 change only this file, the review files and the comments file.

## Questions
For the tech lead (left-out work, each needs a row or a "no"):
* A submitted filing's form lines, their channel and signing, its "not needed" list and the "Added by the case officer" tag of an added form (review r2 Nit 6, one line) are still read from the case's release after a move (`case-prepare.ts` `lines`, `notNeededForms`). Its item list is frozen at record (BK-17). Recommendation: a follow-up row that reads them on the filing's own pin; not needed for the film (Release 8 changes only an edition).
* The answers' type check (`type_mismatch`) reads every person's answers, submitted or not. Recommendation: keep, since the case has one questionnaire.
* A submitted filing whose edition's date has passed still shows "accepted until … Adopt update" (it did before this row). Recommendation: a founder question whether a submitted filing carries readiness lines at all.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoL1dpmbWGrs9rkCQc
