Title: forms: MINOR-BATCH-C1 — bulk Minor lane C (forms and packs): 10 Minor rows of qa/BUGS.md fixed, each with its own check

Touches: prototype/studio/web/src/pages/job.tsx prototype/studio/web/src/pages/preview.tsx prototype/studio/web/src/runtime/checklist.tsx prototype/studio/engine/runtime/case.ts prototype/studio/engine/pqr-picks.ts prototype/studio/api/src/review-proposals.ts prototype/studio/web/src/pages/library-item-actions.tsx prototype/studio/api/src/library-items.ts prototype/studio/api/src/who-fills.ts prototype/studio/api/src/document-supplies.ts prototype/studio/engine/normalize.ts prototype/studio/engine/runtime/cross-checks.ts prototype/studio/engine/options.ts, and new check files under prototype/studio/tests/ and data under prototype/studio/samples/

Bulk Minor lane C (the founder's ask of 16 Dec: bulk PRs so the open-bug count moves; the Lead's brief, item none). No migration, no schema, no money or permission change. Builders never edit `qa/BUGS.md` (P-314): qa closes the rows on its retest.

Branch note: this lane's first push (the PR body alone, on `claude/festive-tesla-ax2eko`) was opened and merged as a records-only PR, [#7416](https://github.com/expat-ready/xpatready/pull/7416), so the push guard (P-611) refuses that branch; the code moved to this new branch from main cd6477f66c, same commits cherry-picked, nothing else lost.

## Explainer
What changed: (filled in as each fix lands; one commit per bug, each with a check that fails on main and passes here.)

Why: 228 Minor rows had no lane; this lane takes the forms ones that still happen on main and that no open PR's files touch.

What could break: (filled in with the fixes.)

## What and why
Duplicate check: no open PR is a bulk Minor lane for this area (the Lead's brief, origin/main 4cb1d34531 read at 17:09 IST); open PRs' files read by REST (566 files of the open PRs), `touch-overlap.py` with that list: exit 0 on the Touches line above.

Step 1, the map (origin/main 4cb1d34531, by reading the code; each kept row also by its failing check):
* Kept (still happens): QA-190, QA-281, QA-254 (its History-dialog half; the line-reason half is already fixed by `inReason`), QA-1143, QA-238, QA-217, QA-1142, QA-220, QA-264, QA-259.
* Skipped, for qa:
  * QA-224: no longer happens in the code: the channel save's `refresh` invalidates `["combination", id]`, which holds the Forms tab's workspace query (its Filing line) and `["combination-summary", id]` (its count). Not walked here: qa's retest closes or re-opens it.
  * QA-272: its `01..09` part is fixed on main (`engine/options.ts` QA-272 ranges); the rest are other words not mapped here.
  * QA-287: the wrong caption is in IRCC's own form reading (the inventory's caption of TaiwanPIN and IsraelPassportIndicator); the right words need the form's printed page cited (P-170): not guessed.
  * QA-253, QA-82, QA-405, QA-425: content (question words, the near-twin document types), not code (P-225).
  * QA-130: the guided path's step has no address of the Draft dialog on the Forms tab yet; a design question, not a Minor fix.
  * QA-516, QA-442, QA-404, QA-350, QA-348, QA-379, QA-267, QA-268, QA-269, QA-203, QA-202, QA-138, QA-335: their fixes (MINOR-BATCH-F2, F3) are on main; qa's retest closes them.
  * QA-258, QA-260: builder's reports from B83, not re-run by qa; not reproduced cheaply here.
  * QA-1313, QA-447, QA-432, QA-443, QA-444, QA-419, QA-406, QA-382, QA-266, QA-321, QA-187, QA-230, QA-175, QA-257: several screens or lanes each, or larger than a Minor batch item.

Plan: one commit per row, each with its check (below), then the reviewer agent's round.

Docs read: none (no new library API).

## Done when
Each row's check (named per row below) exits 0 on the branch and fails on main's code; `run-suites.sh --only` for the touched areas exit 0; the reviewer agent's round says Approve on the head. US$0, live AI off. Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: each fix's own source file reverted to main (git stash of that file, copy restarted) makes its check's lines fail: QA-1143 (labels AB, BC …), QA-238 (confidence ready), QA-1142 (no note on the end); the rest named as they land.

## Checks and results
(filled in.)
