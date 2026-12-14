# CS-98b part 1: review of the CI fix (diff only, P-277)

PR #6749, branch `claude/runtime-cs98b`. Diff reviewed: `8de020db0e..276eb0abaa` (three files). Earlier approved head: 8de020db0e.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## What I checked
- **CS-W3 (firm-scope walls) PROVEN entries** for `case-delivery/corporate/setup`, `summary` and `step`, checked against the code:
  - None of the three files matches NO_ENTRY (`tests/check_csw3_firm_scope.ts:1281`). They have no start-up hook, timer, job or `void this.x(` entry. `step.ts` is imported only by `setup.ts`. `setup.ts` is imported only by `features/case-corporate.ts` (the routes).
  - `setup.ts`: client reads name `firmId: ctx.firmId` (`:80`, `:105`, `:125`, `:157`, `:179`, `:195`, `:199`, `:259`). Case reads use `caseScopeWhere(scope)` plus `firmId: ctx.firmId` (`:90`, `:231`, `:246`). The gate calls `clearanceOfParty(q, ctx.firmId, …)` (`:170`). The opening runs inside `runtime.createCase(…, \`staff:${ctx.staffId}\`)` (`:202-223`).
  - `summary.ts` `factsOf` and `step.ts` `recomputeStep` key by `caseId` only. They are called only after `locked()` or the `file()`/`summary()` firm check. The corp_* tables carry `firm_id` (default `app.firm_id`), composite `(caseId, firmId)` keys to the case, and FORCE row-level security (`migration.sql:46-48` for corp_warning_pass). Both reasons are true.
- **Census counts:** the check requires `extra = []`, `stale = []`, 74 files listed, and `ALLOW + PROVEN + SETS_FIRM` with no duplicates (0 + 62 + 12 = 74). The listed set therefore equals the known set, which grew only by these three files. No check was weakened.
- **Export:** `firm-sections.ts:49-50` adds `["lmia-warning-passes", …, "CorpWarningPass"]` to the `cases` group. `CorpWarningPass` has its own `firm_id` (`case-corporate.prisma`), so it is correctly read by `tableSection`'s `where: { firmId }` and correctly left off VIA_CASE.
- **QA-621 (persona door) sweep:** the expected createCase callers add `api/src/case-delivery/corporate/setup.ts` (sorted list, still an exact match). The new line asserts the staff actor word, exactly two `await this.gate(` calls (`setup.ts:200`, `:204`) and `clearanceOfParty`. This is a stricter check, not a looser one.

## Re-run (fresh copies, ports +14000, not :4400)
check_csw3_firm_scope 165/165 · check_pf11x_case_firm_export 18/0 · check_pf11x_p2_export_schema 16/0 · check_qa621_persona_door_production 21/0. These match the builder's results. I did not re-run check_csw4_walls.

## Findings
1. **Nit** (documentation accuracy, symptom), `tests/check_csw3_firm_scope.ts:1270`. The setup reason says "every query names ctx.firmId or caseScopeWhere's firm". The case-keyed writes do not: `corpJob.update({ where: { caseId } })` at `setup.ts:270,285,299,333,346`, `corpPosition.create/delete` at `:284,298`, `corpWarningPass.create` at `:318`, and the `for update` at `:92`. They are safe because they run after `locked()`'s firm check, under FORCE row-level security and the composite firm keys. Fix: reword to "every client and case lookup names ctx.firmId (cases also caseScopeWhere); rows keyed by caseId are read and written only after that check, under the corp_* tables' row-level security". This can go in a later PR and does not block.

## Journey test
Not run. This diff changes test lists and one export row only, with no screen or route behaviour. The journey score for CS-98b stands from the earlier round.

**Verdict: Approve** 276eb0abaa92e15b11f2e7e4b554313415ac83f8

## Confirm-only (scope line)
Diff `113169b298db968f58400dd8024887d53e6e0437..9fcf989ec577681cbd27ad280fc470af0ee994c5`, asked for by the tech lead.

0 Important, 0 Nit, 0 Pre-existing.

- The diff is one line in `.mergify.yml` (1 file, 1 insertion, 0 deletions): `.mergify.yml:88` adds `api/src/case-delivery/corporate/*.ts` under the `case-side` scope (line 77), next to the other api-cases card folders.
- The glob matches the card: `api/src/MODULE.cases.md:4` `paths:` names `{…,case-delivery/corporate}/*.ts`. The folder holds exactly `checks.ts`, `routes.ts`, `setup.ts`, `step.ts` and `summary.ts`, with no subfolders, so `*.ts` covers all five.
- Nothing else in the scope or the file changed.
- `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-mergify-scopes.sh` passes, exit 0 (`PASS mergify scopes: 348 checks`; `PASS queue rules: 149 passed, 0 failed`).
- Journey test not run: a merge-scope config line only, no screen or route behaviour.

**Verdict: Approve** 9fcf989ec577681cbd27ad280fc470af0ee994c5

## Round: utc-day fix
Diff `039654fdf14714b16f7f72a19d11a7175129e312..b5950cb37fe00ac74efc942eca3826706aa8e9f3` (diff only), after CI's `fast` job failed the LR-138 utc-day check (`product/tools/utc-day-check.py`).

0 Important, 0 Nit, 0 Pre-existing.

- The diff is 3 files, 3 insertions, 3 deletions. Each line is unchanged code plus a trailing `// utc-day: <reason>` comment. With the comments stripped, the old and new lines are byte-identical, so behaviour is unchanged.
- `contracts/case-corporate.ts:13` is true. The refine round-trips the typed `YYYY-MM-DD` through `T00:00:00Z` to reject dates like 2027-02-30. It reads no clock.
- `api/src/case-delivery/corporate/setup.ts:237` is true. `expectedStart` is `@db.Date` (`prisma/schema/case-corporate.prisma:100`, `CorpJob`).
- `api/src/case-delivery/corporate/summary.ts:67` is true. `day()` has two callers: `:81` `day(x.respondBy)` (`CorpOfficerContact.respondBy`, schema `:229`, `@db.Date`) and `:87` `day(p.renewalDueOn)` (`CorpPosition.renewalDueOn`, schema `:157`, `@db.Date`). Both are date-only columns.
- None of the three lines reads today's date from the clock. The only clock read in these files is `placedAt: new Date()` at `setup.ts:333`, a full timestamp that is outside this diff and is not cut to a day.
- `python3 -I ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/utc-day-check.py origin/main` exits 0 (`ok    utc-day: no added app-code line cuts a timestamp to a day (origin/main..HEAD)`).
- Journey test not run: comment-only change, no screen or route behaviour.

**Verdict: Approve** b5950cb37fe00ac74efc942eca3826706aa8e9f3

## Round: migration re-stamp
Diff `7d74007e2e8bc4a805c90d6ae946a57345df7375..18273bb1679f9f28f9e94ff765c5b6c7b3baeb7e` (diff only, P-277). This push renames the migration folder `20261213120000_shared__cs98b_lmia_setup` to `20261213140100_shared__cs98b_lmia_setup` because main gained `20261213140000_platform-register__human_review`.

1 Important, 0 Nit, 0 Pre-existing.

- `migration.sql` is a pure rename (`R100`, 0 insertions, 0 deletions), so the file is byte-identical.
- Main's `20261213140000_platform-register__human_review/migration.sql` touches only `plat_data_request`, its enums and triggers, three `plat_data_request_*` definers, and a temporary `CREATE ON SCHEMA public` grant to `xr_wall_reader`. It has no `corp_` reference (grep exit 1). This migration depends only on `corp_job` (`REFERENCES "corp_job"`, `migration.sql:32`). So the order is safe.
- `python3 -I …/product/tools/migration-slots.py check origin/main..HEAD` passes: `PASS  migration slots: 1 new migration(s) against main's newest 20261213140000 (20261213140100_shared__cs98b_lmia_setup)`.
- **I1 (Important, migration correctness, root cause): the re-stamp is incomplete at the reviewed SHA.**
  - The rename commit is `R100` for `rollback.sql` too. At `18273bb167`, `prisma/migrations/20261213140100_shared__cs98b_lmia_setup/rollback.sql:8` still reads `DELETE FROM "_prisma_migrations" WHERE migration_name = '20261213120000_shared__cs98b_lmia_setup';`.
  - Run against the renamed migration, the rollback drops the columns and the table but leaves the migration's `_prisma_migrations` row in place. The next `migrate deploy` then treats the migration as already applied and skips it, so the schema stays missing its columns and the table.
  - `product/qa/reviews/claude-runtime-cs98b.pr-body.md:1` (the PR body file) also still names `20261213120000_…`.
  - Both corrections exist only as uncommitted edits in the builder's working tree (`git status`: ` M` on both files). They are not in the PR head: the remote `claude/runtime-cs98b` is `18273bb167`.
  - Fix: commit and push those two one-line edits, then sync the PR description from the body file.
- Remaining old-name references once that is done: only `product/qa/reviews/cs98b-review-r1.md:15`, a historical review record, which is correct to keep.
- Journey test not run: rename only, no screen or route behaviour.

**Verdict: Block**. Fix: I1.

Verdict: Changes 18273bb1679f9f28f9e94ff765c5b6c7b3baeb7e

## Round: re-stamp fix
Diff `18273bb1679f9f28f9e94ff765c5b6c7b3baeb7e..8f2f0b44205781b251668b451d5124bec5fedf81` (diff only, P-277). This push answers I1 of the migration re-stamp round.

0 Important, 0 Nit, 0 Pre-existing.

- I1 is fixed.
  - `prisma/migrations/20261213140100_shared__cs98b_lmia_setup/rollback.sql:8` now deletes `migration_name = '20261213140100_shared__cs98b_lmia_setup'`.
  - `product/qa/reviews/claude-runtime-cs98b.pr-body.md:1` now names `20261213140100_shared__cs98b_lmia_setup`.
  - Each change is one line, and nothing else changed in app code.
- The third file in the diff is this review record. It gains the migration re-stamp round as written, with no other edits.
- `git grep 20261213120000 8f2f0b4420` finds the old name only in historical review records: `cs98b-review-r1.md:15` and `cs98b-review-ci.md:56,64,66`, the round that raised I1.
- `migration-slots.py check origin/main..HEAD` still passes, exit 0.
- Journey test not run: no screen or route behaviour changed.

**Verdict: Approve** 8f2f0b44205781b251668b451d5124bec5fedf81

Verdict: Approve 8f2f0b44205781b251668b451d5124bec5fedf81

## Round: main merge (6c0d6b2c5a, merge of origin/main 2ab258d30e into daee270f76)

0 Important, 0 Nit, 0 Pre-existing. Diff only: the conflict resolution in `prototype/studio/tests/check_csw3_firm_scope.ts`.

1. **Both sides kept.** `git diff origin/main 6c0d6b2c5a -- check_csw3_firm_scope.ts` holds only this PR's work. It adds the three CS-98b PROVEN entries (`case-delivery/corporate/setup`, `summary` and `step`, at lines 1275 to 1278) and updates the two census `ok()` lines. Main's `"documents/chase"` SETS_FIRM entry (AG11-DOCCHASE, the document chase) and its "72 with AG11-DOCCHASE's document chase" and "13 SETS_FIRM" history text are unchanged. Main's QA1076-DOOR DW8 changes (nine lookups) come in unchanged.
2. **Counts are right.** The file count is 72 on main plus 3 from this PR, so 75. PROVEN is 59 plus 3, so 62. SETS_FIRM stays at 13 and ALLOW at 0. The history text adds "75 with CS-98b's LMIA set-up" and "62 PROVEN with CS-98b's three LMIA set-up files" after main's AG11 entries. Re-run at 6c0d6b2c5a with `run-suites.sh --only check_csw3_firm_scope.ts`: 166/166, and all six census checks PASS.
3. **No other PR file changed.** The set of files changed from main to the merge is the same 26 files as the PR's own diff from the merge base. Main had also touched three of them since the base: `MODULE.cases.md`, `check_qa621_persona_door_production.ts` and this file. For the first two, the +/- lines from main to the merge are exactly the PR's own +/- lines (auto-merged cleanly). For the conflicted file, the only difference is the census lines above.

Verdict: Approve 6c0d6b2c5ad9d953f4e968c220fe1cdc4f9a08d1

## Round: pf21b newest assertion (0e7517d7bc..31041e2684)

0 Important, 0 Nit, 0 Pre-existing. Diff only: `git diff 0e7517d7bc HEAD`, which is one file, `prototype/studio/tests/check_pf21b_human_review.ts` (+2/-1). It is a fix for the root cause of CI `parts (22)`. The assertion `all.at(-1) === NEW` assumed PF-21b's migration would stay the newest folder for good, and this PR's later `20261213140100_shared__cs98b_lmia_setup` broke that.

1. **The guard still bites.** `check_pf21b_human_review.ts:201` now requires three things: `all.includes(NEW)`, `prior.includes("20261213010100_shared__qa1076_door_children")`, and exactly one folder with NEW's 14-digit stamp. I checked the predicate in isolation over the real folder names.
   - The current tree gives true.
   - Adding a second `20261213140000_*` folder gives false (duplicate stamp caught).
   - Re-stamping NEW to `20261213010050` gives false, because qa1076 drops out of `prior` (placed before main's newest at landing, caught).
   - Re-stamping NEW to the same stamp as qa1076 also gives false.

   This follows check_cs98a's "never assuming it is the newest" pattern.
2. **The rest of the test is unaffected.** `prior = all.filter(d => d < NEW)` (line 199) leaves out the later cs98b folder. EMPTY and DEMO get only `prior` and then NEW (lines 202 and 207), so the apply and rollback checks test PF-21b's migration alone. The other users of the full set still work with the later folder present:
   - the full DB (line 49, every folder);
   - the rollback-stops check on DB (line 220);
   - the `prisma migrate diff` check.
3. **Nothing else changed.** The diff has one file and one assertion. The new comment line explains why.

Re-run at 31041e2684 with `run-suites.sh --only check_pf21b_human_review.ts`: PASS, 22 passed, 0 failed. Journey test not run: no screen or route behaviour changed.

Verdict: Approve 31041e2684c7b392133eea4d5cac442e0cd76920

## Round: re-stamp 2 and main merge 2 (8c2b2e3969..a7b7ad16f9)

0 Important, 0 Nit, 0 Pre-existing. Diff only (P-277, P-293): `git diff 8c2b2e3969 a7b7ad16f9`. That range has two commits: `48e95caf78`, the re-stamp, and `a7b7ad16f9`, a merge of origin/main `feaadc42aa`. The re-stamp fixes the root cause of the pr-rules failure: main's CS-98r-2 had taken the stamp `20261213140100`.

1. **The migration SQL is byte-identical.** `git show 48e95caf78 -M` shows `migration.sql` as R100. The blob is `08f3037fcb` at both the old and the new path. The only edits are these two lines:
   - `rollback.sql:8`: the `migration_name` is now `20261214000800_shared__cs98b_lmia_setup`.
   - `claude-runtime-cs98b.pr-body.md:1`: the Migration line now names the new folder.
2. **The order is safe.** `20261213140100_forms__cs98r2_online_account/migration.sql` only adds the column `gov_form_def.online_account` and its check. This PR's migration only touches `corp_job` and the new `corp_warning_pass`, so the two migrations share no table. At HEAD, the newest folders are `…140000_platform-register__human_review`, then `…140100_forms__cs98r2_online_account`, then `20261214000800_shared__cs98b_lmia_setup`.
3. **No live reference to the old name remains.** `git grep 20261213140100_shared HEAD` matches only the historical rounds earlier in this file. The new name appears only in `rollback.sql` and the pr-body. No test names the folder.
4. **pf21b equals main.** `git diff origin/main HEAD -- '*check_pf21b_human_review.ts'` is empty, and so is the same diff against `feaadc42aa`. The PR therefore no longer changes this file, so the earlier round's pf21b fix (31041e2684) is replaced by main's own fix for the same assertion from CS-98r-2 #6665. Main's assertion is "own stamp, present". It passes with this PR's later, unique stamp.
5. **The csw3 resolution keeps both sides.**
   - Main's `team-handover` (AG1-LEAVER) entry stays at `check_csw3_firm_scope.ts:1282`. The three CS-98b PROVEN entries (`case-delivery/corporate/setup|summary|step`) are identical to their text at 8c2b2e3969.
   - Counts: evaluating the literals gives PROVEN 63 (main 60 + 3), SETS_FIRM 13 and ALLOW 0. The asserts read `now.length === 76` and `proven.length === 63`. The history text adds "76 with CS-98b's LMIA set-up" and "63 with CS-98b's three LMIA set-up files" after main's AG1-LEAVER entries.
   - `csw3-spike.sh census` run at HEAD lists 76 files, including the three corporate files and `team-handover.ts`.
6. **Nothing else of this PR's own work changed.** I compared, per file, the +/- lines from the old merge base `2ab258d30e` to `8c2b2e3969` against those from `feaadc42aa` to HEAD (the migration path renamed).
   - All 25 remaining files match, except the three expected ones: the pr-body and `rollback.sql` (the stamp line) and csw3 (the census lines above).
   - `check_pf21b_human_review.ts` has left the PR's file set, as in point 4.
7. **Main moved again since the merge.** It is now `e7b97788c5`: #6889, ALL-SCREENS-SWEEP evidence files only, with no migration. `git merge-tree HEAD origin/main` is clean, so no new merge is needed.

Checks run at a7b7ad16f9:
- `migration-slots.py check origin/main..HEAD`: PASS. There is 1 new migration, after main's newest `20261213140100`.
- `pr-migration-stamp.sh a7b7ad16f9…`: PASS against today's main `e7b97788c522`.
- `utc-day-check.py origin/main..HEAD`: ok.

The suite numbers are the builder's (csw3 166/166, cs98b 47/47, cs98a 33/0, pf21b 22/0, qa621 21/0, pf11x export 18/0, plus mergify scopes). I did not reproduce them because no database was available to this review; the census count above was the only part I re-ran. Journey test not run: no screen or route behaviour changed.

Verdict: Approve a7b7ad16f95f1bc61c69c4f261588988ae423d47
