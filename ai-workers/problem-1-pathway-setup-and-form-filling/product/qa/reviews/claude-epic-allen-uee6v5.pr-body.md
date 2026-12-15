Title: forms: C11.8, C11.14, C9.1, C4.11, C4.3, C7.7 — MINOR-BATCH-F2: QA-138, QA-202, QA-203, QA-267, QA-268, QA-269 fixed, QA-335 in part; QA-150, QA-173 closed as fixed on main

No migration. One shared contract gains an optional field: `contracts/screen02.ts` `ImpactRow.name?` (QA-203's display name; nothing else reads it). `api/src/rounds.ts` (the one AI step runner) gains an extra folder it reads first on an isolated copy only (QA-202).

## What and why
The tech lead's MINOR-BATCH-F2: the twelve forms Minors in `qa/BUGS.md`. Each was re-checked on main e57e8e959a first.

| Row | On main e57e8e959a | Now |
|---|---|---|
| QA-138 Draft with AI offers Live while AI is off | Still held: Live could be chosen; only after choosing it did Start grey out | **Fixed.** The dialog makes the Live plan when it opens (no model call, US$0). With AI off, Live is greyed and says "AI is switched off on this copy", and the dialog starts on Saved. The server still refuses a live draft. |
| QA-150 full trail on every list | Already fixed (`check_c113_full_trail.ts` 12/0) | **Closed, no code change** (provisional until qa confirms) |
| QA-173 C3.4 check picks the wrong marital list | Already fixed: the check names the list by its exact title (`check_forms_c34_masters.ts` 29/29) | **Closed, no code change** (provisional until qa confirms) |
| QA-190 raw key in the field-map buttons, 400 px overflow | Still holds | **Left open.** The buttons are in `web/src/pages/job.tsx`, which open #6883 is changing. Next forms batch, after #6883 merges. |
| QA-202 planted runs leak into the shared `p2/runs` | Still held, and worse: b4 also moved the committed real runs *out* of `p2/runs` while it ran | **Fixed.** On an isolated copy (`STUDIO_VAR` set by `tools/isolated.sh`), the step runner reads that copy's own `STUDIO_VAR/runs` first. b4, b5 and qa193 plant their runs there. b4 no longer moves anything out of `p2/runs`. The demo and the Mac's main copy set no `STUDIO_VAR`, so they never read a planted run. |
| QA-203 raw form-field path as a row's name on New edition review | Still held | **Fixed.** Each comparison row gains a display-only `name` (`impact-ai.ts boxName`): the old caption, marked "no printed name in this edition", otherwise "Unnamed choice on page 1" (or tick field, date, signature field, form field, read from the start of the field's own name; P-63: never "box"). The comparison table shows `name`. The stored `caption` stays the printed words or the path, so QA-231's "with no caption of its own" still works. |
| QA-267 approving a condition vs a release in between | Still held: `releaseCondition` released any approved change that had no draft | **Fixed.** While the approval's own draft is not yet written, a release holds the change APPROVED. The draft counts as unwritten while the question is still placed, no version of it changed since the decision, and the published version does not carry the condition. Then the next release that publishes the draft releases it. In every other case it is released as before (a hand edit after the approval, an unplaced question), so it can never stay open for good. |
| QA-268 "Hiding a value a condition reads" was a text match | Still held | **Fixed.** `requiresOwn`: a reader counts as guarded only when it is the question's own condition, or an "all of" that holds it. "any of", "not all of" and the like are errors again. |
| QA-269 Preview ignores REQUIRE | Still held | **Fixed.** `render.ts`: REQUIRE makes a question required only when its condition holds, as `engine/runtime/case.ts` does. |
| QA-291 `Pill` drops `data-*` | Still holds in general: person-panel's `data-person-status` never reaches the page; forms.tsx no longer sets `data-validated-elsewhere` | **Left open.** `Pill`'s line is changed by open #6883, and `controls.tsx` by #6885. Next forms batch, after they merge. |
| QA-321 signing method unset on release 1's IMM 5257 and IMM 5409 lines | Still holds (Sample data) | **Left open: question below** (founder question FQ-2) |
| QA-335 "To write by hand" repeats a check-box group's question | Still holds | **Fixed for the copy's list.** One line per question that names its form fields ("…: its form fields Visitor, Student, …"; `api/src/form-by-hand-lines.ts`). **Ready to file stays one line per box** (the tech lead's ruling on #1317): question below. |

## Plan (done)
1. Re-check each row on main; close the fixed ones with proof.
2. Make each fix small, with a check line that fails on main.
3. Update each row's status in `qa/BUGS.md`.

## Done when; stop after 3 tries
* `tests/check_forms_minor_batch_f2.ts` passes (QA-202, 203, 267, 268, 269, 335) and its lines fail on main's code. Proof: run with main's six source files, 16 FAIL lines (exit 1); with this branch, 26/0 (exit 0).
* `tests/check_forms_qa138_live_off_browser.cjs` passes, and fails on main's `sources.tsx`. Proof: main's dialog stops at the loud wait "Timeout 20000ms" (exit 1); this branch passes 7/0.
* `check_gcore_b4_field_map_check.ts`, `check_gcore_b5_field_map_bulk.ts` and `check_forms_qa193_batch_mark.ts` still pass with their runs planted in the copy's folder. b4 has a new line: the shared `p2/runs` is untouched.
* `run-suites.sh --changed origin/main..HEAD` exits 0. The reviewer approves.
* Tries used: 2 of 3 (round 1 found two Importants, both fixed).

Mutation: each fix was reverted on its own file set (main's `impact-ai.ts`, `question-condition.ts`, `held-conditions.ts`, `render.ts`, `rounds.ts`, `fill-case.ts`; main's `sources.tsx`), and its check lines failed (16 FAIL; the QA-138 browser check exit 1).

## Checks and results
* `bash product/tools/run-suites.sh --only "check_forms_qa138_live_off_browser.cjs check_forms_minor_batch_f2.ts check_gcore_b4_field_map_check.ts check_gcore_b5_field_map_bulk.ts check_forms_qa193_batch_mark.ts check_c91_impact_ai.ts"`: all PASS (7/0, 26/0, b4 33 PASS, b5 PASS, qa193 18/18, c91 29/29).
* Closures: `check_c113_full_trail.ts` 12/0 and `check_forms_c34_masters.ts` 29/29 on e57e8e959a.
* `run-suites.sh --changed origin/main..HEAD` selects every suite (`api/src/fill-case.ts` is a shared file reached from `main.ts`). So, per `/next` §4, I ran the suites of the files I touched: the 68 suites that read `held-conditions`, `question-condition`, `impact-ai`, `engine/render`, the by-hand list or the Draft with AI dialog (`check_studio_browser.cjs` left out: it resets the demo). Result on 795f28b79e: 66 PASS, 2 FAIL. Both failures came from QA-138's intended change:
  * `check_cost_warning_browser.cjs` still chose Live while AI is off. Its step now checks the new behaviour: Live greyed with the reason, Start never Live.
  * `check_uxa4_details_browser.cjs` expects the budget line in the dialog. The greyed Live line now keeps it.
  * After the fix, both pass with the six closest suites: cost warning 33/0, UX-A4 47/0, QA-138 7/0, minor batch F2 30/0, c91 impact ai 29/29, c91 impact api 34/34, c91 impact browser all passed, QA-237/239 24/24. GitHub's check runs the rest.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 = 413.

## Review rounds
Round 1 (`Reviewer: Changes 37528f1ddd6487a886b8385dc18b5518a2eb5eb9`; record in `qa/reviews/claude-epic-allen-uee6v5.review.md`):
* **I-1 (QA-267): an approved change could stay APPROVED for good.** Fixed in ce6ebd3f6b: it waits only for its own draft (see the table). New check lines: "approve, then edit by hand, then release" is released; "approve, then unplace" is released. Both fail on round 1's code.
* **I-2 (QA-203): the made-up name was stored as the caption and broke QA-231's words.** Fixed in ce6ebd3f6b: `caption` is unchanged from main, and a display-only `name` holds the words. New check lines run `compareBoxes` → `componentsView` and still read "with no caption of its own". Both fail on round 1's code.
* **n3: `/sign/` matched Assignment and Designation.** Fixed in ce6ebd3f6b: the pattern is now `^sign|signature`, with a check line.
* **n4: `form-masters.ts:236` still reads only the shared `RUNS` for its replay window.** Left as is. On an isolated copy only that window's lookup misses a planted run, and no check plants runs for it; it goes with Pre-existing 2 below.
* **CI `fast` on 045db8fc75 (after Approve):** the sweep `check_qa182_no_box_words.ts` (P-63, never "box") failed on "its boxes" in the copy's by-hand line. Fixed: the by-hand line says "its form fields", and `boxName` says "Unnamed form field" and "signature field". The sweep now passes 8/8 (it failed 7/8 on 045db8fc75); `check_forms_minor_batch_f2.ts` 30/0, `check_c91_impact_ai.ts` 29/29. Needs a new Approve on the new head.
* **CI `types` and `gates` on 045db8fc75:** 4 new type errors and 2 eslint findings beyond the baseline. Fixed: `ImpactRow` in `contracts/screen02.ts` gets the optional `name`. `byHandLines` keeps its input's `why` type, so `fill-case.ts` still returns `why: string`. The step runner types its runs with their folder. QA-138's Live-off mode is now worked out from the state, not set in an effect (`react-hooks/set-state-in-effect`). After the fix, `typecheck.mjs` gives "PASS no new type errors (15 known, 0 fixed)" and eslint on the changed files is clean. The suites still pass: `check_forms_qa138_live_off_browser.cjs` 7/0, `check_cost_warning_browser.cjs` 33/0, `check_c91_impact_browser.cjs` all, `check_gcore_b4_field_map_check.ts` PASS, `check_forms_minor_batch_f2.ts` 30/0.
* **Fresh reviewer on 0792f11b83 (past the round limit, REVIEW.md: a new count): `Fresh reviewer: Changes 0792f11b83…`.** Fixed in the next commit:
  * **I-1:** Draft with AI greyed Live whenever AI was off, so a Live draft whose every field is reused from the library (no model call, US$0, which the server runs with AI off) could no longer start. The dialog now reads the server's own rule, `live.blocked` (`ai.ts` callsModel). New line in `check_forms_qa138_live_off_browser.cjs`: the plan's answer is set to blocked false in the browser, and Live is then offered and can be chosen. It fails on 0792f11b83 and the check now passes 9/0.
  * **N1:** the unreachable "Live AI is off" notice was removed, and its next step ("It waits until live AI is on, or a person maps it.") moved into the "Nothing can start" line.
  * **N2:** `boxName` reads the kind from the start of the field's own name only (UpdateReason is not a date, Adoption is not a choice) and says "tick field", never "check box". New check line; it fails on 0792f11b83, and `check_forms_minor_batch_f2.ts` now passes 31/0.
  * Still green after the fix: `check_cost_warning_browser.cjs` 33/0, `check_uxa4_details_browser.cjs` 47/0, `check_qa182_no_box_words.ts` 8/8, and `typecheck.mjs` with no new errors.
* **Merge of main (cda0fb8461) and a new fresh reviewer: `Fresh reviewer: Changes cda0fb8461…`.** Main's red suite parts 20 and 22 were fixed on main (#6945, #6918). The merge's BUGS.md was changed on both sides, so the approval did not carry. The reviewer found the merge clean: 125 of 126 files are byte-for-byte main's change, and BUGS.md is a clean three-way merge. Fixed in the next commit:
  * **I-1, the call sites were not covered:** the copy view now builds its list with `copyByHand` (`form-by-hand-lines.ts`, called by `fill-case.ts`). New lines test it with a check-box group and a caption-only field, assert that `fill-case.ts` calls it, and assert that the New edition review table shows `row.name ?? row.caption`. Each line fails with its call site reverted (fill-case.ts at cda0fb8461; review-items.tsx showing `row.caption`).
  * **N-1:** a signature field is `^sign(ature)?` followed by a digit, `[`, `_` or the end, so SignificantDate and SignedPlace stay plain form fields. The new line fails on cda0fb8461's `impact-ai.ts`.
  * Results: `check_forms_minor_batch_f2.ts` 35/0; `typecheck.mjs` no new errors; `check_bk13_zero_code_run.ts` 45/45, `check_b107_representative_copies.ts` 28/28, `check_bk25_own_statement.ts` 28/28, `check_c91_impact_api.ts` 34/34, `check_screen02_slice2.ts` 56/0.
* **Merge of main 4090e84ca4 (PIPE-247c; Mergify dequeued the PR at 03:29 UTC with a `qa/BUGS.md` conflict).** Rows were resolved one by one against the merge base. No row needed both sides: each conflicting row was changed on one side only.
  * This PR's status is kept for QA-190, QA-202, QA-203 and QA-321 (main left them unchanged).
  * Main's MINOR-BATCH-S2 status is kept for QA-177, QA-178, QA-179, QA-204, QA-319 and QA-320 (this PR left them unchanged).
  * No row this PR closed was edited on main.
  * `git show --remerge-diff --format= --stat 4090e84ca4` gives `qa/BUGS.md | 23 ++---` and 1 file changed: the resolution touches only that records file, so the Approve on b0cbd90922 carries.
* **Second merge of main, c2bea7e595 (the tech lead, 14 Dec: 613cc04994 conflicted with main again).** The rows were resolved one by one against the merge base. No row needed both sides:
  * QA-321 keeps this PR's status (main left it unchanged);
  * QA-326 keeps main's edit (this PR left it unchanged);
  * QA-325 and QA-327 stay closed as main closed them (they are in `BUGS-CLOSED.md`; this PR never touched them).
  * `git show --remerge-diff --format= --stat c2bea7e595` gives `qa/BUGS.md | 7 -------` and 1 file changed: the resolution touches only that records file.
* **Third merge of main, c8d6fa6eca (the tech lead, Lead 3, 15 Dec: 5f7868f0dc was dirty against main).** Two files conflicted:
  * `qa/BUGS.md`: main's file is kept, and only this PR's 12 rows are added back (QA-138, 150, 173, 190, 202, 203, 267, 268, 269, 291, 321, 335). Main had changed none of them since the merge base, and main closed none of them. Every other row and line is main's: QA-286, QA-314 and QA-328 are gone as main has them. `BUGS-CLOSED.md` is main's, because this PR never changed it.
  * `api/src/fill-case.ts`: main's MINOR-BATCH-R2 added a name lookup to `plainWhy` (the question's label, else the form's caption via `captionOfFact`), and this PR moved the by-hand list into `copyByHand`. Both are kept: `copyByHand(…, (w) => plainWhy(w, (f) => labels.get(f) ?? captionOfFact.get(f)))`.
  * Checks on the merged head: `typecheck.mjs` shows no new type errors (15 known). `run-suites.sh --only` passed all 11 suites: `check_forms_minor_batch_f2.ts` 35/0, `check_forms_qa138_live_off_browser.cjs` 9/0, `check_minor_batch_r2_browser.ts` 25/25, `check_screen02_slice2.ts` 56/0, `check_b107_representative_copies.ts` 28/28, `check_bk13_zero_code_run.ts` 45/45, `check_c91_impact_ai.ts` 29/29, `check_qa182_no_box_words.ts` 8/8, `check_forms_qa193_batch_mark.ts` 18/18, gcore b4 and b5 PASS (exit 0).
* **Fourth merge of main, 9a29aafa1f (15 Dec: main moved 47 commits during the checks of c8d6fa6eca, and `qa/BUGS.md` conflicted again).** Only that file conflicted. Main had since closed QA-150, QA-173 and QA-291, so they are dropped from BUGS.md and stay in main's `BUGS-CLOSED.md`. This PR's 9 other rows are added back on main's file (QA-138, 190, 202, 203, 267, 268, 269, 321, 335); main had changed none of them. `git show --remerge-diff --format= --stat 9a29aafa1f` gives `qa/BUGS.md` only. Main's 47 commits touch no other file of this PR. Re-run on this head: `typecheck.mjs` shows no new type errors, and `run-suites.sh --only` passed 6 suites with exit 0 (f2 35/0, qa138 browser 9/0, minor_batch_r2 browser 25/25, screen02_slice2 56/0, c91 29/29, qa182 8/8).
* **Fifth merge of main, ebd4bfbdc4 (15 Dec, try 3 of 3: 1b18311838 was dirty again, with no gate lines in between).** Only `qa/BUGS.md` conflicted. Main's file is kept with this PR's 9 rows added back (QA-138, 190, 202, 203, 267, 268, 269, 321, 335). Main had neither changed nor closed any of them. `git diff origin/main -- qa/BUGS.md` shows only those 9 rows. Main's commits since 714c202efd touch no other file of this PR. Re-run on this head: `typecheck.mjs` shows no new type errors, and `run-suites.sh --only` passed 6 suites with exit 0 (f2 35/0, qa138 browser 9/0, minor_batch_r2 browser 25/25, screen02_slice2 56/0, c91 29/29, qa182 8/8).
* **Pre-existing 1** (the same approve-then-write race in `releaseFills`, `releaseFormFieldCondition`, `releaseSupplies` and the other releasers, rooted in `screen02.ts:135-137`) and **Pre-existing 2** (ten other checks still write into or move files out of the shared `p2/runs`, for example `check_forms_c34_ai.ts`): not in this batch's rows. Questions 4 and 5 below.

## Explainer
What changed: seven small fixes, two new checks, and three checks moved to plant their runs in their own copy. Twelve status cells in `qa/BUGS.md`.
Why: these are qa's forms Minors (MINOR-BATCH-F2).
What could break: (1) a release now keeps a condition change "approved" until the question that carries it is published. A change whose question was changed again by someone else before its draft was written stays approved, instead of being released without its condition. (2) A release check now reports some conditions that it used to pass by mistake (`or`/`not` around the question's own condition). None of these are in the six's data (QA-268's row). (3) Preview can now show a REQUIRE question as not required. (4) The step runner reads `STUDIO_VAR/runs` first, but only on an isolated copy.

Files other open PRs change, kept clear: `web/src/components/ui/controls.tsx` (#6883, #6885), `web/src/pages/job.tsx` and `web/src/runtime/forms.tsx` (#6883). Nothing of #6758 (QA-439) or lane F3 (QA-1127) is touched.

Card unchanged: no entry point, invariant or table changes; the new checks are listed in `api/src/MODULE.forms.rows/MINOR-BATCH-F2.md`.
Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (#6882 MINOR-BATCH-F1, #6885, #6883, #6758) and main's code for each QA id; QA-150 and QA-173 were found already fixed on main (closed with proof); none else.
Docs read: none (no new library API)

On the demo: :4400 › Immigration programs › Visitor visa › Forms › Draft with AI on IMM 5257. Live is greyed and says AI is switched off on this copy; the dialog starts on Saved (US$0).
Cost: US$0 (no model call; live AI off).
Context share: about 45%.

## Questions
1. **Question for the tech lead (QA-321): how IMM 5257 and IMM 5409 are signed on release 1's lines.** This waits on founder question FQ-2 (typed name or by hand), as `samples/checkpoint-stage-one.json` already says for release 2. **My recommendation:** set IMM 5409 to signed by hand now, citing its canada.ca page (modified 2024-08-23: "This form must be completed and signed with handwritten signatures."). IMM 5257 waits for FQ-2.
2. **Question for the tech lead (QA-335): Ready to file's "To write by hand" lines.** They stay one line per box, by your ruling on #1317 (a pass for one box never covers another). qa expects one line per question. **My recommendation:** keep one per box there; its words already name each box's printed caption. Close QA-335 once qa confirms the copy's list.
3. QA-190 and QA-291 wait for #6883 (and #6885) to merge. I recommend they go in the next forms minor batch.
4. **Reviewer's Pre-existing 1:** the approve-then-write race is in every sibling releaser. **My recommendation:** one forms row that writes each approval's draft in the approval's own transaction, under the field lock (`screen02.ts decideLibraryChange`). That fixes the root cause for all kinds at once.
5. **Reviewer's Pre-existing 2:** ten more checks plant runs in, or move runs out of, the shared `p2/runs`. **My recommendation:** a follow-up row that moves them to `STUDIO_VAR/runs`, and makes the other replay readers (`form-masters.ts`, `impact.ts`, `finder.ts`, `people-ai.ts`) read the copy's folder first, as `StepRunner` now does.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotT5cwy3ri6uZL3T2h
