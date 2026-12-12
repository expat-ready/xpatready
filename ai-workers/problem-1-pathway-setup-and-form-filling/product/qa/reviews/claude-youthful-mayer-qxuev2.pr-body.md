migration (case side: `prisma/migrations/20261212030000_cases__ag7_importcase/`, after SA4-TAXNUM's 20261211120000, see Questions). Changed shared contract: none (`contracts/` unchanged; `prisma/schema/cases.prisma`, the runtime lane's own file, gains two columns and one table).

## Explainer
What changed: a case can now be opened by an import. `Runtime.createImportedCase` (beside `createCase`, in `api/src/runtime.ts`; helpers in the new `api/src/case-import.ts`) opens the case through the one opening path (plan limit, case number, client, the release pin of today) and marks it imported with its import batch. The values the source holds for the case's people are kept as proposals that fill no form; the case officer sees them on Verify imported values (`GET /api/runtime/cases/:id/imported-values`), each with "Imported from <source>, <date>, by <user>", and confirms one at a time (`POST …/imported-values/:value/confirm` with `{ expectedId }`, the id of the person's current answer the list shows beside the proposal, or null), which writes the person's answer through the normal answer path; only then does it fill a form. An imported case opens at its first stage with nothing marked done, no submission, decision or government step.
Why: AG7-IMPORTCASE (R1.35, import), the case side AG18-CASE's import target calls; fixes part of QA-1069 (GJ3: import open cases). AG18-CASE itself waits on AG18-CLOSEDa (see Questions).
What could break: (1) every case read (`GET /api/runtime/cases/:id`) now carries `origin` (DIRECT for every existing case); (2) `createCase` takes a fifth, optional argument (only `createImportedCase` passes it); (3) a confirm that did not see an answer given since the import is refused (409), as any stale save; (4) the database refuses any change of a case's origin or import batch, and a case naming another firm's batch.

## What and why
Row AG7-IMPORTCASE, word for word: an imported case is `origin = IMPORT` with its batch reference (AG-7-63 rule 1); it binds to the release current at import like any new case (rule 2); every imported value is a proposal "imported from <source>, <date>, by <user>" that fills no form until an officer confirms it on Verify imported values (rule 3; AG-7-117); the import sets no government step, submission, decision or document status the source does not carry (rule 8). Imported documents are AG18-FILES'. Not started, its send check and Start are AG18-QUIET's and AG18-START's; key dates AG18-DATES'; the starting stage a row's dates support is AG18-CASE's.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for "createImportedCase", "importBatch", "origin.*IMPORT", "imported value", "Verify imported values"; open PRs (titles and branches: import, AG7, AG18, case); `main`'s code (`grep -rni "origin.*IMPORT\|importBatch\|createImportedCase" prisma/schema api/src`); `qa/BUGS.md` (QA-1069 is the bug this row fixes); none. PL-12's case target is the same target as AG18-CASE (the brief: built once, by AG18-CASE in PR 2).

Plan: (1) schema + local migration on an isolated copy; (2) `createImportedCase` through `createCase` (one opening path, a new optional `imported` argument writes origin and batch in the same insert, so the never-change trigger holds from the first write); (3) proposals in `case_imported_value`, confirmed through `saveAnswer` (the release's checks and the officer's limits: never a declaration); (4) `tests/check_ag7_importcase.ts`; (5) migration folder cut when #6423 merged (done 12 Dec).

Schema (`prisma/schema/cases.prisma`; migration `prisma/migrations/20261212030000_cases__ag7_importcase/migration.sql` with its `rollback.sql`, cut 12 Dec after SA4-TAXNUM (#6423) merged; the SQL is the draft the earlier rounds ran, unchanged):
* `runtime_case.origin` TEXT NOT NULL DEFAULT 'DIRECT' (DIRECT · IMPORT) and `runtime_case.import_batch_id` UUID, set if and only if IMPORT (check); checked at insert by trigger `case_import_batch_of_firm` to name a batch of the case's own firm (no foreign key: a Prisma relation needs a back-relation in `platform-import.prisma`, another area's file, and an SQL-only key is schema drift; break r1 F7); never change (trigger `case_origin_fixed`).
* `case_imported_value`: one per case, person and fact; PROPOSED → CONFIRMED once (who, when, the answer), nothing else changes (trigger `case_imported_value_guard`, checks); keyed (case_id, firm_id) into `runtime_case`; PF-12's wall (forced policy, firm-first gate).
* Additive only: existing rows take DIRECT and no batch from the default.

Docs read: none (no new library API).

## Checks and results
Isolated copy `ag7_importcase` on :4731 (branch tree with the local migration folder applied):
* `tsx studio/tests/check_ag7_importcase.ts 4731 xr_studio_ag7_importcase`: 13/13 PASS, exit 0 (DW1–DW5, each a pass and a fail).
* `tsc -p studio/api/tsconfig.check.json`: no error in the changed files (the 39 pre-existing lines in other tests are main's); eslint on the three changed files: clean.
* Re-run on head b269398f, a fresh isolated copy `ag7r` on :4735: `check_ag7_importcase.ts` 13/13, exit 0; `check_pf12_walls.ts` 111 passed, exit 0; `check_as1g_score_grids.ts` 67 passed, exit 0 (no schema drift). Two fixes since the first run. (1) as1g's drift check: no SQL-only foreign key, id default or partial index (e3c136cb). (2) PF-12's guard: the three trigger functions now run as xr_wall_reader (b269398f).
* On head ed6b0131 (the migration folder cut, SQL unchanged), fresh isolated copies, 12 Dec: `check_ag7_importcase.ts` 13/13, exit 0; `check_pf12_walls.ts` 111 passed, exit 0; `check_pf10s_import_browser.ts` (PLATFORM_IDENTITY=local) 21/21, exit 0; walk j_35 (`tests/journeys/walk.mjs`) 21 PASS, 0 FAIL, exit 0; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = base, exit 0.
* After round 1's fixes, a fresh isolated copy: `check_ag7_importcase.ts` 19/19, exit 0 (DW6-DW8, the idempotency and the rollback lines added).
* After round 2's fixes, fresh isolated copies: `check_ag7_importcase.ts` 22/22, exit 0 (DW9 and DW8's failure case added); `check_c617_stages.ts` 32/32, exit 0 and `check_bk17_recorded_filing_api.ts` 26/26, exit 0 (`case-stages.ts` changed).
* `run-suites.sh --changed` chose 128 suites, because `cases.prisma` is shared, and did not finish in 58 minutes; the PR's GitHub check runs them. Still before the label: the reviewer and the breaker (schema), and the tech lead's read of the migration diff.

Done when: `tests/check_ag7_importcase.ts` exits 0 with a pass and a fail for each line (an imported case is origin IMPORT with its batch reference and bound to today's release; a release published after the import does not move it; an imported value does not fill a form until confirmed on Verify imported values, and fills it after; a source without a submission date never gets a submitted status; another firm's batch reference is refused), and `check_pf10s_import_browser.ts` and walk j_35 pass unchanged. Stop after 3 tries.

Mutation: each "fail" case was written to fail against a wrong build: dropping `proposalProblem`'s rules fails DW6; dropping the stage start's wait fails DW9; moving the proposal's move out of the answer's transaction fails DW8's failure case; taking `expectedId` from the current answer (the round-0 build) fails DW7; moving the proposal outside the answer's transaction lets DW8's loser write a second answer; writing proposals straight into answers fails DW3's fail case; pinning the newest release at read fails DW2; dropping the batch check fails DW5; accepting `earlier` fails DW4.

Card: `api/src/MODULE.cases.rows/AG7-IMPORTCASE.md` (entry points, tables, test).

On the demo: nothing visible yet (no screen; the import screen gains cases with AG18-CASE). Cost: US$0, live AI off. Context share: about 45%.

## Review round 1 (reviewer and breaker on ed6b01318d; both Changes), answered in 0fdbca9b26 and the commit after
* Reviewer I1 = breaker F1 (a proposal no confirm can save waits for good): fixed. `proposalProblem` (case-import.ts) applies saveAnswer's rules at the import: a fact asked in rows, a fact on the wrong level, a declaration, "Uses a representative", a value saveAnswer refuses → 422, nothing written. Test DW6.
* Reviewer I2 = breaker F5 (a confirm silently replaced an answer given since the import): fixed. The list shows `current` beside each proposal; the confirm takes `expectedId` from the body; a stale one is 409 and changes nothing. Test DW7 (fail and pass).
* Reviewer I3 = breaker F6 (the confirm was not atomic): fixed. saveAnswer takes an optional `inTx` step; the proposal is locked `FOR UPDATE` and moved to CONFIRMED with the new answer's id inside the answer's transaction. Test DW8 (two at once: one 200, one 409, one answer, the proposal names it).
* Reviewer I4 (rollback): fixed. BEGIN/COMMIT, deletes its `_prisma_migrations` row, a `psql -1 -f` usage line, as cs98a's. Test: the rollback line in the check; the breaker applied rollback, rollback again and the migration again cleanly.
* Reviewer Nit = breaker F2 (a reused key ignored the import): fixed. The import's batch, source and values are part of the fingerprint (a direct request's fingerprint is unchanged). Test: the idempotency line (409 both ways).
* Breaker F4 (blank values `"   "`, `{}`, `[]`): fixed, refused at the import (400). Test DW6.
* Breaker F7: `importedBy` must be a user id (no markup, 400; test DW6); the body's "keyed into plat_import_batch" wording corrected (an insert-time trigger).
* Breaker F3 (as xr_app in SQL: a forged confirm with any answer_id, a delete, an insert into a direct case or for a non-participant): not changed here, reason: xr_app is the app itself, which writes these rows only through `writeProposals` and the confirm, as on every other firm table under PF-12 (firm walls hold, the breaker confirmed); an `answer_id` key needs a back-relation in another area's schema file (the reason the batch has none). Proposed as follow-up AG7-IMPORTCASE-HARDEN (below), with the reviewer's per-value Dismiss question.

## Review round 2 (fb33869fcb: reviewer Approve, 2 Nits; breaker Changes, 1 Major, 2 Minor), answered in the next commit
* Breaker N1, Major (a proposal about the application can never be confirmed once "Start next stage" ends it): fixed. `case-stages.ts` start reads, under the case lock, the application's waiting proposals and refuses 409 `imported_values_wait` in words, nothing started; confirmed first, the stage starts. Test DW9 (fail and pass, on the Study-then-work route). This also answers the reviewer's r2 question for this row; a per-value Dismiss stays with AG7-IMPORTCASE-HARDEN.
* Breaker N2, Minor (`importedBy` was caller text): fixed. It left the body; who imports is the opening's own actor (`by`), the same as the audit line. A body naming one is refused (400). Test DW6.
* Breaker N3, Minor ("Uses a representative" refused at the import where saveAnswer may accept it): not changed, reason: C6.11 makes it the case team's, and every opening has a representative of record in the Sample firms, so saveAnswer refuses it too; an import never carries it.
* Reviewer r2 Nit 1 (DW8 also passed on the round-1 code): fixed, a new DW8 fail case makes the proposal's move fail (a temporary trigger) and checks no answer is saved and the proposal stays PROPOSED, then a retry confirms.
* Reviewer r2 Nit 2 (the rules are duplicated): saveAnswer's comment now points to `proposalProblem`, so a new refusal is added in both.

## Review round 3 (allowed by the tech lead, Lead 4, diff fb33869fcb..bf854630d9): reviewer Approve, breaker Approve, on bf854630d9
* Reviewer: 0 Important, 1 Nit. Breaker: 0 Blocker, 0 Major, 1 Minor (M1). Both name the same gap: the "Start next stage" preview (GET) does not say an imported value waits, so the officer learns it at the POST's 409. Not changed here, so the approved head stays; proposed in follow-up AG7-IMPORTCASE-HARDEN (the preview's `refused` names the waiting values, the check under the lock stays the final word).
* Reviewer's question, for the tech lead's register: a per-value Dismiss (AG7-IMPORTCASE-HARDEN) should be a row before AG18-START puts imported cases through stages, since a proposal no confirm can save would now hold a stage start.
* Breaker's wording note: the 409 points to "Verify imported values", which AG7-IMPORTCASE-UI builds.

## After the label (Lead 6, 12 Dec): `fast` failed on 97ff79502b, check_case_feed.ts
* The confirm's audit line uses a new entity, "imported value", which was on neither audit list, and its words name a case. Fixed: "imported value" joins `CASE_ENTITIES` in `api/src/case-feed.ts` (one line), so only the case's firm reads it. `check_case_feed.ts` 42/42, exit 0 (without the line: its sweep FAIL, as on CI); `check_ag7_importcase.ts` 22/22, exit 0 on a fresh isolated copy. A diff-only re-review follows; claude[bot]'s approval on the new head passes the gate (#6533), so no staged Approve.

## Questions (answered by the tech lead, Lead 98, 11 Dec 10:2x IST, comment 7610185644)
1. **Migration slot:** after SA4-TAXNUM. Order: SA1-COUNTRY (#6422), SA4-TAXNUM (#6423), this PR, then AG18-CASE. I cut `<stamp>_cases__ag7_importcase` only when #6423 has merged; the tech lead reads the migration diff.
2. **AG18-CASE (PR 2):** AG18-CLOSEDa goes first, in this lane, as its own PR between this one and AG18-CASE: concept addendum first, a fresh reviewer challenges it, the tech lead approves (P-223 (4)); its migration takes the slot after this one.
3. **Verify imported values screen:** API only here.
4. **Collision:** `runtime.ts` is also the QA-622 lane's (IJ-3); IJ-3 has no open PR yet. This PR adds two methods and two routes in one block beside `createCase` and one argument to it, so a later merge is a small, local one.

## Follow-ups
* **AG7-IMPORTCASE-HARDEN** (runtime): the Start next stage preview names waiting imported values (round 3 Nit, M1); database checks that a value's subject is one of its case's people and its case is IMPORT; `answer_id` keyed to the answer when the answers' schema owner adds the back-relation; DELETE revoked from the app role if PF-12's grants allow a per-table revoke (breaker r1 F3). Also a per-value Dismiss: AG-7-117 §6 has a Dismissed state, which this row's guard does not allow (reviewer r1 question); the tech lead decides if it is a row.
* **AG7-IMPORTCASE-UI** (screens): Verify imported values on the case's To review list, with "confirm all values shown" (AG18-D10(e)); the tech lead adds the row in the next records batch.
