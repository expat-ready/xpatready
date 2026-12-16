Title: screens: MINOR-BATCH-B — ten Minor rows on the case workspace and Studio review (QA-523, QA-433, QA-313, QA-413, QA-412, QA-288, QA-357, QA-1320, QA-422, QA-386)

No migration, no schema, no shared contract, no money or permission change. Bulk Minor lane B (web runtime and pages), asked by the tech lead on 16 Dec so the open-bug count moves (the founder's ask of 16 Dec: bulk PRs). Item: none (lead).

Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/case-decision.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/filing-changes.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/submission.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/forms.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/privacy.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/questionnaire.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/sign-steps.tsx web/src/runtime/MODULE.rows/MINOR-BATCH-B.md ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/pages/review.tsx ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/minor-batch-b.ts ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_minor_batch_b.ts ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-happy-knuth-5hsgyx.pr-body.md

`python3 -I tools/touch-overlap.py` on that list: exit 0 (open PRs read over REST into TOUCH_PRS, 49 open PRs, 561 files: GraphQL is refused in cloud sessions). Kept clear of `runtime/cases.tsx` and `runtime/hand-off.tsx` (#7383, #7410, the film rows) and of every file an open PR changes (`pages/programs.tsx` #7355, so QA-874 is left).

## Explainer
What changed: ten small things on the case workspace and one Studio page now say the true thing, each from a rule in one small file (`web/src/runtime/minor-batch-b.ts`) tested without a server.

Why: ten open Minor rows of `qa/BUGS.md` on `web/src/runtime/` and `web/src/pages/` that no lane held.

What could break: a browser suite that reads the old words (listed per row under Checks).

## What and why
Duplicate check: searched open PRs (49, records PRs included) for these rows' IDs and files; BACKLOG*.md and history/BACKLOG-done-*.md for the IDs; `qa/BUGS.md` (the rows themselves). None: no open PR is a bulk Minor lane for this area (the brief's check on origin/main 4cb1d34531, 17:09 IST, and mine).

Plan (step 1, map, done before any edit): each candidate re-checked on origin/main 4cb1d34531 by reading the code its row cites; the rows kept still happen there. One commit per row, each with lines in `tests/check_minor_batch_b.ts` that fail on main's rule and pass on the branch.

Candidates left out, for qa and the tech lead:
* QA-516, QA-350: their fixes are in MINOR-BATCH-F3 (merged); qa retests.
* QA-874 (`pages/programs.tsx`): open #7355 changes the file.
* QA-434 (`runtime/employer.tsx`): hiding the line conflicts with C11.5's board frame 1, which `tests/runtime/check_c115_employer_browser.cjs` asserts ("Not offered: the Visitor visa has no employer facts." on the line). Question for the tech lead below.
* QA-847 (`runtime/link-page.tsx`): CP1-UPLOAD-STATE chose "Upload complete" on the status line on purpose; a design question, not a Minor fix.
* QA-800 (`runtime/case-notes.tsx`): the case-open lines' type is the bare audit action ("opened", "added"); the timeline line carries no entity, so the web cannot word them without the API (lane A).
* QA-387 (`runtime/questionnaire.tsx`): clearing an answer needs an API route for the client (lane A).
* QA-190 (`pages/job.tsx`): the words are built in `engine/normalize.ts` (forms lane).
* QA-436 (`runtime/representative-review.tsx`): its second half (the principal's filing first) needs the round's order from the API (`api/src/review-rounds.ts`); a web-only fix would close half of it.
* QA-220 (`pages/library-item-actions.tsx`): the Withdraw offer comes from the API's `row_action`; a web-only fix would close half of it.
* QA-407: open #7005 (ONE-FORMATTER) is the formatter row for times.
* QA-319, QA-320, QA-346, QA-1141, QA-1351: need API data, a new flow, or a browser-only check; next batch.

Docs read: none (no new library API).

## Done when
`studio/tests/check_minor_batch_b.ts` exits 0 (one FIX line and one fail-side line per row; each FIX line fails on main 4cb1d34531's rule). Stop after 3 tries on any one bug, then drop it and say why here.
US$0, live AI off.

Mutation: to fill in once the fixes are built.

## Checks and results
To fill in.

On the demo: to fill in.

## Questions
* QA-434: hide "Relies on an employer case" where it can never apply (the row's ask), or keep C11.5's board frame 1 (the line with its reason)? Recommendation: hide it on the case page only, keep it in Open a case; the tech lead rules, then a row.
