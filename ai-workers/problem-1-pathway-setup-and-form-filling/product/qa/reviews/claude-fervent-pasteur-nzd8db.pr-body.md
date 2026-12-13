Title: screens: MINOR-BATCH-S3 — QA-347, QA-354, QA-356, QA-370, QA-372, QA-410 fixed, QA-371 in part; QA-346, QA-358, QA-409, QA-413 left open with reasons

No migration, no schema, no money or permission change, no shared contract file changed. `GET /runtime/cases/:id/stages/next` gains two optional fields (`may_apply`, `deadline_from`), typed beside the contract in `api/src/case-stages.ts` (`StartNextMore`). Screens minor batch, asked by the tech lead as MINOR-BATCH-S3.

## Explainer
What changed, in plain words:
1. Review a filing, the representative's checklist (C8.3, QA-347). A ticked item whose own live state says otherwise now says so under the tick: "Ticked, but 0 of 3 required documents were verified when the filing was sent." or "Ticked, but 6 critical warnings are open now." The tick is still the representative's word, and Ready to file still guards the filing. The round history reads "Rounds of this filing: Round 1, approved · Round 2, sent back" instead of "1 approved · 2 approved".
2. Add a form (C7.8, QA-354). The panel's "N of M form fields fill" is now the number a copy of that form writes. It is worked out by the copy's own value step. IMM 0008 on a Visitor visa case now reads "22 of 249" (it said 46), and its copy writes 22.
3. How each form is filed (C11.6, QA-356). A form the case officer added reads "Added by the case officer on 13 Dec 2026, as PDF upload (chosen when it was added). Not part of the combination." instead of "The combination's default."
4. Start next stage (C6.17, QA-370). A "Study permit valid until" date typed in the dialog sets its Deadline line: "Apply for the work permit by 31 May 2027, from the date typed below · Sample". Before, it said the date was missing. The server works the date out again from what is saved at the start.
5. The current stage's panel (C6.17, QA-371). A key detail that the route marks the same at every stage (the UCI) shows the client's answer now: "12345678 · the client's answer now". Before, it said "Not recorded".
6. Start next stage's forms (C6.17, QA-372). The dialog and the toast count only the forms that apply now, and name the others apart: "1 form: IMM 5710; 4 more if the answers call for them: IMM 5409, IMM 5475, IMM 5476, IMM 5707". Before, it said "5 forms" while the new stage listed 2.
7. Review and release's change list (C5.1, QA-410). A question placement change is named by its question, or else by its field's meaning ("The other purpose of the visit"). This applies in the list and in its tick's label ("Select …"). It is never named by its key, `case.visit_purpose_other`.

Why: eleven Minor rows in `qa/BUGS.md` assigned to screens (QA-373 is closed by the close-by-evidence sweep A lane's #6898, so it was skipped).

What could break: (a) the C6.17 pack's preview line wants `counts.forms > 0`; it now counts only forms that apply now (see Checks). (b) The add-a-form panel's "fills" number drops for forms with by-hand boxes; C7.8's pack needs only `> 0`. (c) `form-additions.ts` now imports `inventoryOf` from `fill-case.ts`, which already imports `personName` from it: a function-only import cycle, used at call time only.

## What and why
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md for the eleven IDs and their words ("combination's default", "may apply", "Can't set", "Not recorded", "Rounds of this filing", "visit_purpose_other"); open PRs (#6898 closes QA-373 only and names QA-354, QA-358, QA-370 to QA-372 as still failing; no other open PR names these IDs); main's code at 9675287ce; qa/BUGS.md. None.

Re-check on main 9675287ce first (isolated copy, configured checkpoint):
* QA-354, QA-358, QA-370, QA-371, QA-372 still happen (qa's own checks fail: 0/1, 0/3, 1/2, crash, 1/2).
* QA-413: the page **no longer scrolls sideways** at 400 px (qa's `check_qa412_cofiled_sponsor_name.cjs` line QA-413 passes). The 14 Nov part (People and filings breaks names mid-word, Status cut) lives in `filing-changes.tsx`, which #6833 changes, so the row stays open, in part.
* QA-346, QA-347, QA-356, QA-409, QA-410 have no qa check; read in the code on main: each still happens.

Left open, with the reason in the row:
* QA-346: needs a product reading (Question below), and `readiness.tsx` lines 174–185 are in #6883's hunks.
* QA-358: every file it needs is in an open PR: `engine/runtime/case.ts` (#6805, #6758), `contracts/runtime.ts` and `api/src/runtime.ts` (#6885), `api/src/person-link.ts` (#6891), `web/src/runtime/questionnaire.tsx` (#6885, #6883, #6805, #6758).
* QA-409: `web/src/runtime/questionnaire.tsx` (same PRs).
* QA-413: the rest of the row is in `filing-changes.tsx` (#6833).

Files kept clear of, and why: the ones above. Font sizes are untouched (#6883). Two files this PR edits are also in open PRs, on far-apart lines, so they merge without a conflict:
* `web/src/runtime/item-channels.tsx`: my lines 22–25 and 84–88; #6883 changes 57–58, 72 and 149, font classes only.
* `engine/validate.ts`: my lines 336–367; #6665 changes 18 and 476.
`qa/BUGS.md` is edited by #6898 too. It deletes QA-373's row, next to QA-372's, so whichever merges second may need main merged in.

Plan, as built:
* `engine/validate.ts`: `placed()` names a placement change.
* `api/src/form-additions.ts`: the coverage runs `markNothingRecorded` and `formValues` on the edition in use; new state `by_hand`.
* `web/src/runtime/item-channels.tsx`: the added form's words.
* `api/src/case-stages.ts`: the current stage's same-every-stage details read the principal's answer now; the preview has `forms` (applies now), `may_apply`, `deadline_from` and the toast words.
* `web/src/runtime/stages.tsx`: the dialog's forms line and the typed deadline.
* `web/src/runtime/review-check-words.ts` (new, pure) and `representative-review.tsx`.

Card rows: `web/src/runtime/MODULE.rows/MINOR-BATCH-S3.md`, `api/src/MODULE.cases.rows/MINOR-BATCH-S3.md` (the new check).

Docs read: none (no new library API).

## Done when
`studio/tests/check_minor_batch_s3.ts` exits 0 on an isolated copy (14 lines, 10 finding lines). On main's code (stash, rebuild, same copy) 5/12 pass, and those 5 are setup lines. Every finding line fails there with main's words: "case.visit_purpose_other", "46 of 249", "The combination’s default.", "Can't set: Study permit valid until is missing", "5 forms …" against 2 listed, UCI "Not recorded". The QA-347 lines import a new file, so on main they cannot run. US$0, live AI off. Stop after 3 tries on the same failing test, then "Question for the tech lead" here.

Mutation: the five code files were stashed and the copy rebuilt on main's code. `check_minor_batch_s3.ts`: 5/12, exit 1 (QA-410, QA-354, QA-356, QA-370, QA-372, QA-371 ×2 FAIL).

## Checks and results
* `tests/check_minor_batch_s3.ts` on the branch (copy rebuilt): 14/14 exit 0.
* qa's own checks on the branch: `check_qa354_coverage_words.ts` 1/1, `check_qa370_start_dialog_deadline.ts` 2/2, `check_qa372_start_forms_count.ts` 2/2. `check_qa371_current_stage_uci_words.ts` still crashes on its own locator (`getByRole("dialog")` times out on the case page); the product is right, as `check_minor_batch_s3.ts`'s QA-371 lines show, and qa may want to fix its check.
* `npm run typecheck`: PASS, no new type errors (15 known). `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 413 = base.
* `run-suites.sh --changed origin/main..HEAD`: running (result in the next push).
* Acceptance packs C6.17 and C7.8 on the copy: running (result in the next push).

On the demo: after merge, at :4400, open a study permit case on the route, press "Start next stage", type a "valid until" date: the Deadline follows it. On a Visitor visa case, Prepare application › Add a form › IMM 0008 reads "22 of 249". Cost: US$0, live AI off. Context share: about 55%.

## Questions
Question for the tech lead (QA-346): BR-5 says "the officer sees the reasons on the filing". Today, Ready to file's filing line says "Sent back · Open the review", and the reasons are one click away. My recommendation: show the first reason on the filing line, with "and N more" and the link. This is a reading of BR-5, so the founder's yes is needed first. The line is also in #6883's hunks of `readiness.tsx`, so it should wait for #6883 to merge.

Question for the tech lead (QA-371, the reader's second point): the last stage's own key details (the work stage's "Work permit valid until") can never be recorded. Key details are refused on a CURRENT stage ("recorded when the next stage starts"), and the last stage has no next stage. My recommendation: let the CURRENT last stage record its own key details through the panel's Edit. This is a rule change to C6.17 BR-6, so it needs a founder decision. QA-371 stays open for that part only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKov3Z5bHuxjGD1jEjea
