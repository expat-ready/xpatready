migration (case side; the migration folder is not cut yet: it waits for the slot after SA1-COUNTRY, see Questions). Changed shared contract: none (`contracts/` unchanged; `prisma/schema/cases.prisma`, the runtime lane's own file, gains two columns and one table).

## Explainer
What changed: a case can now be opened by an import. `Runtime.createImportedCase` (beside `createCase`, in `api/src/runtime.ts`; helpers in the new `api/src/case-import.ts`) opens the case through the one opening path (plan limit, case number, client, the release pin of today) and marks it imported with its import batch. The values the source holds for the case's people are kept as proposals that fill no form; the case officer sees them on Verify imported values (`GET /api/runtime/cases/:id/imported-values`), each with "Imported from <source>, <date>, by <user>", and confirms one at a time (`POST …/imported-values/:value/confirm`), which writes the person's answer through the normal answer path; only then does it fill a form. An imported case opens at its first stage with nothing marked done, no submission, decision or government step.
Why: AG7-IMPORTCASE (R1.35, import), the case side AG18-CASE's import target calls; fixes part of QA-1069 (GJ3: import open cases). AG18-CASE itself waits on AG18-CLOSEDa (see Questions).
What could break: (1) every case read (`GET /api/runtime/cases/:id`) now carries `origin` (DIRECT for every existing case); (2) `createCase` takes a fifth, optional argument (only `createImportedCase` passes it); (3) the database refuses any change of a case's origin or import batch, and a case naming another firm's batch.

## What and why
Row AG7-IMPORTCASE, word for word: an imported case is `origin = IMPORT` with its batch reference (AG-7-63 rule 1); it binds to the release current at import like any new case (rule 2); every imported value is a proposal "imported from <source>, <date>, by <user>" that fills no form until an officer confirms it on Verify imported values (rule 3; AG-7-117); the import sets no government step, submission, decision or document status the source does not carry (rule 8). Imported documents are AG18-FILES'. Not started, its send check and Start are AG18-QUIET's and AG18-START's; key dates AG18-DATES'; the starting stage a row's dates support is AG18-CASE's.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for "createImportedCase", "importBatch", "origin.*IMPORT", "imported value", "Verify imported values"; open PRs (titles and branches: import, AG7, AG18, case); `main`'s code (`grep -rni "origin.*IMPORT\|importBatch\|createImportedCase" prisma/schema api/src`); `qa/BUGS.md` (QA-1069 is the bug this row fixes); none. PL-12's case target is the same target as AG18-CASE (the brief: built once, by AG18-CASE in PR 2).

Plan: (1) schema + local migration on an isolated copy; (2) `createImportedCase` through `createCase` (one opening path, a new optional `imported` argument writes origin and batch in the same insert, so the never-change trigger holds from the first write); (3) proposals in `case_imported_value`, confirmed through `saveAnswer` (the release's checks and the officer's limits: never a declaration); (4) `tests/check_ag7_importcase.ts`; (5) migration folder cut only when the tech lead gives the slot.

Schema (`prisma/schema/cases.prisma`; draft SQL committed at `product/qa/reviews/claude-youthful-mayer-qxuev2.migration-draft.sql`, to become `prisma/migrations/<stamp>_cases__ag7_importcase/` with its `rollback.sql` once the slot is given):
* `runtime_case.origin` TEXT NOT NULL DEFAULT 'DIRECT' (DIRECT · IMPORT) and `runtime_case.import_batch_id` UUID, set if and only if IMPORT (check); keyed (firm_id, import_batch_id) into `plat_import_batch` (firm_id, id) (SQL only: a Prisma relation needs a back-relation in `platform-import.prisma`, another area's file); never change (trigger `case_origin_fixed`).
* `case_imported_value`: one per case, person and fact; PROPOSED → CONFIRMED once (who, when, the answer), nothing else changes (trigger `case_imported_value_guard`, checks); keyed (case_id, firm_id) into `runtime_case`; PF-12's wall (forced policy, firm-first gate).
* Additive only: existing rows take DIRECT and no batch from the default.

Docs read: none (no new library API).

## Checks and results
Isolated copy `ag7_importcase` on :4731 (branch tree with the local migration folder applied):
* `tsx studio/tests/check_ag7_importcase.ts 4731 xr_studio_ag7_importcase`: 13/13 PASS, exit 0 (DW1–DW5, each a pass and a fail).
* `tsc -p studio/api/tsconfig.check.json`: no error in the changed files (the 39 pre-existing lines in other tests are main's); eslint on the three changed files: clean.
* Still to run before the label: `run-suites.sh --changed`, `check_pf10s_import_browser.ts`, walk j_35, `graph.mjs --check`, `count-any.mjs`; the reviewer and the breaker (schema).

Done when: `tests/check_ag7_importcase.ts` exits 0 with a pass and a fail for each line (an imported case is origin IMPORT with its batch reference and bound to today's release; a release published after the import does not move it; an imported value does not fill a form until confirmed on Verify imported values, and fills it after; a source without a submission date never gets a submitted status; another firm's batch reference is refused), and `check_pf10s_import_browser.ts` and walk j_35 pass unchanged. Stop after 3 tries.

Mutation: each "fail" case was written to fail against a wrong build: writing proposals straight into answers fails DW3's fail case; pinning the newest release at read fails DW2; dropping the batch check fails DW5; accepting `earlier` fails DW4.

Card: `api/src/MODULE.cases.rows/AG7-IMPORTCASE.md` (entry points, tables, test).

On the demo: nothing visible yet (no screen; the import screen gains cases with AG18-CASE). Cost: US$0, live AI off. Context share: about 45%.

## Questions
1. **Question for the tech lead: migration slot.** SA1-COUNTRY (#6422) holds the slot; SA4-TAXNUM (#6423) also waits for it. May I cut `<stamp>_cases__ag7_importcase` after SA1-COUNTRY merges, before or after SA4-TAXNUM? Recommendation: either order works (both only add columns and tables, to different tables: P-228 would allow two in flight); I will not cut the folder until you say.
2. **Question for the tech lead: AG18-CASE (PR 2) is blocked.** It waits on AG18-CLOSEDa (the program mapping), which is not on main and has no open PR. Recommendation: let this lane build AG18-CLOSEDa next (it is runtime + screens: it needs a concept addendum and its own approval, P-223 (4)), or let AG18-CASE build first against a plain program-key column and have AG18-CLOSEDa add the mapping after. I stop at PR 1 until you choose.
3. **Question for the tech lead: the Verify imported values screen part.** The row's touch list names "the Verify imported values list on the case"; this PR builds its API (list, confirm one) and no screen, as a new screen part needs an approved concept. Recommendation: the screens lane adds the list to the case's To review list under its own row; "confirm all values shown" (AG18-D10(e)) comes with it.
4. **Collision:** `runtime.ts` is also the QA-622 lane's (IJ-3); IJ-3 has no open PR yet. This PR adds two methods and two routes in one block beside `createCase` and one argument to it, so a later merge is a small, local one.
