Title: forms: C7.3, C3.16, C7.2, C4.11, C6.2 — MINOR-BATCH-F3: QA-348, QA-379, QA-350, QA-362, QA-404, QA-516 fixed, QA-442 in part; QA-405, QA-406 left open with reasons

No migration; no shared contract changed (`contracts/` untouched; `api/src/studio.ts` untouched).

## What and why
The tech lead's MINOR-BATCH-F3: the nine forms Minors in `qa/BUGS.md` not held by an open PR. I re-checked each one on main 9f1516ae9 first (code read, and the checks below run against main's code).

| Row | On main 9f1516ae9 | Now |
|---|---|---|
| QA-348 Answer sheet says "Client" for a value kept from the document | Still held. Resolving a check keeping the document's value writes a `document_read` version whose `from` is the client's first answer, so the sheet named the client | **Fixed.** `answer-sheet.ts originOf`: a value whose current version came from a document says Document. Any other answer still names the channel that first gave it. |
| QA-379 Every application-level answer says "Case officer" | Still held. `case-prepare.ts` looked the answer up under the subject id "case", which no answer has | **Fixed.** The same `originOf` reads a box about "case" from the case subject's answer, so the funds read from a document say Document. |
| QA-350 "Repeats: For each person" on a Household / Organisation field | Still held (the option now reads "For each person the forms need") | **Fixed.** For those scopes the per-person choice reads "Once for the household (set by Asked about)", "Once for the employer …", "Once for the application …" (`web/src/pages/scope-words.ts`). |
| QA-362 Phone step says "The number is already written" when it is not | Still held | **Fixed.** In `form-steps.ts` F1, when the switch is ticked but no North American part is written, the step says to tick "Canada/US" and type the number by hand. When no caption names a telephone, the step names its question from the form: "Question 4, the alternate telephone number" (fax, telephone). The three IMM 5257 steps are no longer the same text twice. |
| QA-404 Saved re-proposes conditions already in the library (Accept → 409) | Still held | **Fixed.** `qd-conditions.ts`: a condition the question already has (the lander's own comparison) goes to the step's "left out" list as "in force in the library, so it is not proposed again". |
| QA-442 Choices show stored codes | Still held | **Fixed in part.** In `case.ts optionsOf`, a label that is a stored code (`school_dormitory`, `authorize`) is not used as words. The choice takes the words another form's list gives for the same code ("4=authorize release" → "Authorize release"), or else the code spelled out ("School dormitory"). Stored keys are unchanged. **Left open:** the IRM 0002 list written as one "1 … / 2 …" text. Splitting it changes the stored answer keys and the form's option map, so it needs its own row (question below). |
| QA-516 Read-back refusal only in a toast; barcode count only in a hover | Still held (the count is now in the Evidence fold-out, still not on the line) | **Fixed.** `web/src/runtime/forms.tsx`: the refusal's words, the server's own, stay on the line of the copy they are about until the next upload (one state per copy, keyed by its id: fresh review F1). A counted read-back says "Barcodes 5 of 5 read" on the line. |
| QA-405 Questionnaire part titles are form section names | Still holds (code read, not walked) | **Left open.** Titles are made in `engine/runtime/client-parts.ts`, which open #6758 (QA-439) is changing. It goes in the next forms batch once #6758 merges. |
| QA-406 "Will accompany" asked for people the case lists as travelling; "No" accepted | Still holds (code read, not walked) | **Left open: question below** (a product choice). |

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for the nine QA ids and code names (originOf, sourceOf, perPersonWords, phoneName, inForce, CODE_LIKE), open PRs (#6897 F2, #6882 F1, #6906 R2, #6878 R1, #6921 S3, #6909 S2, #6885 S1, #6898 evidence sweep, #6887 explore, #6758 QA-439), main's code and qa/BUGS.md; none (no open PR names these nine rows).

**Kept clear of files that open PRs change.** No file here is in another open PR except these, each touched in a different place:
* `engine/runtime/case.ts`: #6758 (caseView, inPartOrder, decidersFirst) and #6805 (the email check after `optionsOf`). This PR changes only inside `optionsOf`.
* `api/src/case-prepare.ts`: #6906 (around line 647). This PR changes only `sheetOf`'s `origin` (around line 943).
* `product/qa/BUGS.md`: other rows only.

Not touched because they are held: `engine/runtime/client-parts.ts` (#6758), `web/src/runtime/questionnaire.tsx` (#6758, #6885), `api/src/question-condition.ts` (#6897).

## Plan (done)
1. Re-check each row on main; a fixed one closes with proof, a held one is named.
2. Make each fix small, with a check line that fails on main's code.
3. Update each row's status in `qa/BUGS.md`.

## Done when; stop after 3 tries
* `tests/check_forms_minor_batch_f3.ts` passes (QA-348, 379, 350, 362, 442), and its lines fail on main's code. Proof: with main's `answer-sheet.ts`, `form-steps.ts` and `case.ts`, plus the old Repeats words, there are 12 FAIL lines (exit 1). On this branch it is 17/17 (exit 0).
* `tests/check_forms_minor_batch_f3_browser.ts` passes on an isolated copy (QA-404 on the saved run #531; QA-516 by screens at 1440 px). Its lines fail on main: QA-404 re-proposes, and QA-516 has no `data-validated-refused` / `data-validated-barcodes` on the line.
* `run-suites.sh --changed origin/main..HEAD` exits 0. The reviewer approves.
* Tries used: 1 of 3.

## Review
* Round 1 on 8f184e641b: Changes, with 2 Important. **I1:** `checked_against_document` was named Document. **I2:** one-word labels in code-first lists ("1=appoint") showed as digits, and casing was mixed. 3 Nits. All fixed in c9811ed35d with check lines, except Nit 3, which was answered: "Once per case" and "Once for the household" are two separate stored values.
* Round 2 on c9811ed35d (diff only): Approve, 0 Important.
* The CI fixes after that Approve made a round 3, so REVIEW.md §6 called for a fresh reviewer, who read the whole head f89f623e4e: Changes, Important **F1**. The refusal stayed on the line after "Generate a new copy", because `ValidatedState` had no key. Fixed by `key={latest.id}`, and never on an out-of-date copy, with the browser check line above. Nit: the body's QA-516 words (fixed). The fresh reviewer's question for the tech lead: when "Confirm & use" of a document agrees with a client's unconfirmed answer, the answer sheet now says Document, where main said Client. This follows this PR's rule, so it may be worth a line in C7.3 so qa does not log it as a regression. Journey score 9/10. Files: `screens/MINOR-BATCH-F3/review.md` and `journey-test-reviewer-2026-12-13.md`.

Mutation: the browser check's lines fail on main by construction: on main, QA-404's condition is proposed again, and QA-516's line has no `data-validated-refused` / `data-validated-barcodes`. For the pure check, each fix was reverted to main's file (`engine/runtime/answer-sheet.ts` origin rule, `engine/form-steps.ts`, `engine/runtime/case.ts`, the Repeats words). Its check lines then failed: 12 FAIL, exit 1.

## Checks and results
* `tsx tests/check_forms_minor_batch_f3.ts`: 19/19, exit 0 (two lines added in review round 1: I1, I2).
* `tsx tests/check_forms_minor_batch_f3_browser.ts 4452 xr_studio_forms_f3`: 11/11, exit 0 on the head's code (isolated copy started and stopped in the same command). Fresh review F1 mutation: with `forms.tsx` without its key, the F1 line fails (10/11, exit 1); with it, 11/11. The line holds the page's own Generate call until the copy is generated, so the page swaps one generated copy for the other.
* CI fixes after round 2: `types` (null guards in the browser check; `typecheck.mjs` PASS, no new type errors) and `fast`'s QA-182 sweep ("form fields", not "boxes", in the QA-362 step; `check_qa182_no_box_words.ts` 8/8).
* `run-suites.sh --changed origin/main..HEAD` chose 921 suites (the shared engine files reach every suite). As `/next` §4 says, I stopped it and ran only the suites of the touched files: `run-suites.sh --only` with 25 suites (answer sheet, form steps, draft questions and documents, options, BK-19 read-back, plus this batch's two). All PASS, exit 0. The PR's GitHub check runs the rest.
* `module-cards.py pr <changed files>`: FAIL, but the failure is already on main and has nothing to do with this batch. `api/src/MODULE.cases.md` is 41 lines on main 9f1516ae9 (the limit is 40), so every PR fails it. The same command with only `qa/BUGS.md` fails the same way. This batch touches no module's card paths ("0 module(s) touched"). The cases card belongs to the screens and runtime lanes (#6921 adds its rows), so this PR does not change it. Question for the tech lead: who trims it?
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413. Web typecheck (`tsc -p web`): clean.

## On the demo
* :4400 › a Visitor visa case › IMM 5257 on Paper › "Read back the validated copy" with the copy as made: the refusal stays on the line.
* Library › Fields › a Household field › "Where it is asked": Repeats reads "Once for the household (set by Asked about)".
* The answer sheet of an Online IMM 5257: the funds read from a document say Document.

Cost: US$0 (no model call; the saved run is replayed). Context share: about 30%.

Docs read: none (no new library API)

## Questions
* **Question for the tech lead (QA-406, a product choice for the founder):** is "travelling" on the case the same as "accompanies the subject to Canada" on IMM 5645? IRCC treats a family member who travels separately as not accompanying. My recommendation: keep asking the question, and add a warning check when the answer is No for a person the case lists as travelling (no derived answer).
* **Question for the tech lead (QA-442 rest):** should I shape a forms row to re-key the IRM 0002 "1 … / 2 …" list into its five choices (answer keys, option map, saved answers)? I recommend yes, as its own row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouDpRuNwd3YqGXyM96
