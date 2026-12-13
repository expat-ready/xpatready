# Review: PR #6424, AG7-IMPORTCASE (R1.35, import), round 1

Reviewed commit: `ed6b01318d60399ee5e113d98475b4981e8a1f6d` (branch `claude/youthful-mayer-qxuev2`), diff `origin/main...ed6b01318d`, 8 files.
Risky PR (schema and migration, REVIEW.md §5): every Important must be fixed, or resolved with a one-line reason, before Approve.

**4 Important, 1 Nit, 0 Pre-existing**

## What I ran (isolated copy `rev_ag7` on :4751, started and stopped in the same command; never :4400)
* `tests/check_ag7_importcase.ts 4751 xr_studio_rev_ag7`: 13/13 PASS.
* `tests/check_pf12_walls.ts`: 111 passed, 0 failed (the new table's forced policy, firm-first gate and the three trigger functions owned by xr_wall_reader all pass).
* `graph.mjs --check`: exit 0.
* A probe of my own (scratchpad, not committed), with the builder's setup on the same copy. Results are quoted under findings 1 and 2.
* Migration order: `20261212030000` sorts after main's newest `20261211120000_shared__sa4_taxnum`. `git merge-tree origin/main ed6b01318d` merges cleanly. Main's SA1 and SA4 migrations do not touch `runtime_case` or `plat_import_batch`.

## What holds
* The migration only adds. `origin` is NOT NULL with a constant default and `import_batch_id` is nullable, so no existing row changes. The check `runtime_case_origin_ok` ties IMPORT to a batch being present.
* Trigger order is correct. Same-event BEFORE INSERT triggers fire in name order: `case_client_for_case` < `case_firm_from_key` < `case_import_batch_of_firm`, so `firm_id` is filled before the firm check reads it.
* The three trigger functions are SECURITY DEFINER with search_path pinned, owned by xr_wall_reader. CREATE on public is granted only while the ownership moves. This is the same pattern as cp91_seats.
* The firm check for `import_batch_id` holds at both levels. The app returns 404 (DW5). The database refuses with a raw insert: I saw "an imported case names an import batch of its own firm". `case_origin_fixed` refuses changes in both directions (DW1 fail).
* A proposal fills no form until it is confirmed. DW3 is a real fail case: the question had no answer before the confirm and had one after. The client is refused with 403 and a second confirm with 409. The case firm boundary goes through `reach` (firm and staff scope), as `confirmSection` does.
* Nothing is built beyond the row: one method, two routes, `origin` on the case read, and no screen.
* The test cases do fail on a wrong build. Each mutation in the PR body would flip its case, and dropping the app's batch check gives a 500 instead of 404.

## Findings

1. **Important: an import accepts proposals that can never be confirmed (missing input validation).** `api/src/case-import.ts:48` checks only that the release asks for the fact. It does not check what `saveAnswer` will later refuse: a per-row fact (no row is passed), a person fact imported on "case" (or a filing fact on "principal"), or a declaration. Probe: `person.education_city` on principal imported with 200, then confirm returned 422 "Name the row this answer belongs to". `person.family_name` on "case" imported with 200, then confirm returned 422 "This is asked for a person, not for the application". The guard trigger allows only PROPOSED → CONFIRMED, so these rows stay on Verify imported values forever and nothing can clear them. *Fix:* in `writeProposals`, refuse in words (422, nothing written) any value whose placement level does not match its subject (`isFilingFact`), any per-row fact, and any declaration, exactly as `saveAnswer` would. Add a fail case for each to DW3.

2. **Important: confirming silently overwrites a newer answer (lost update, the stale-write check is bypassed).** `api/src/runtime.ts:482-483` reads the current answer id immediately before `saveAnswer` and passes it as `expectedId`, so the stale-write check can never fire. The list at `runtime.ts:470` does not show the person's current answer, so the officer cannot see that one exists. Probe: after the import the client typed "ClientTyped" (200, which fills 4 forms). The officer's confirm then returned 200 and the current answer became "Importedsurname", with no warning. AG-7-117 rule 6 says "A pick is never automatic", and rule 10 says "Nothing is confirmed without a person's click" on what they saw. *Fix:* put the person's current answer (id and value) on each list item. Have the confirm take `expectedId` in its body and pass it through, so an answer that changed since the list was read is refused with 409 showing the current answer. Add a fail case: a client answer after the import, then confirm without that id, must give 409 and leave the answer unchanged.

3. **Important: the confirm is not atomic (a race between two writes).** `runtime.ts:483-486` commits the answer in `saveAnswer`'s own transaction, then reads the answer id again (`currentOf`) and moves the proposal in a separate statement. Two officers who confirm at the same moment can both write an answer (two history rows) while one gets 409. A failure between the two steps leaves the form filled with the proposal still PROPOSED. Reading the answer id again can also pick up another writer's answer as `answer_id`. *Fix:* move the proposal from PROPOSED to CONFIRMED inside the answer's transaction, using `saveAnswer`'s `newId`. One way is an optional `inTx` step on `saveAnswer`, as `createCase` has, with the proposal row locked (`FOR UPDATE`) first. Then 0 rows updated rolls the answer back.

4. **Important: the rollback leaves the migration recorded as applied (incomplete rollback).** `prisma/migrations/20261212030000_cases__ag7_importcase/rollback.sql:1-11` drops the objects but does not `DELETE FROM "_prisma_migrations" WHERE migration_name = '20261212030000_cases__ag7_importcase'`. It also does not run in one transaction. The last 13 rollbacks before it all clear their row, and cs98a also wraps itself in `BEGIN; … COMMIT;`. Without the delete, a later `prisma migrate deploy` skips this migration while the columns are gone. That breaks STANDARDS.md §1 [M] "recorded rollback". *Fix:* add the `_prisma_migrations` delete and the BEGIN/COMMIT, plus the usage line (`psql -1 -f …`) as cs98a has.

5. **Nit: an idempotency replay ignores the batch (a key used twice).** `runtime.ts:483` (`createImportedCase` calls `createCase`). The fingerprint covers only the body, so a key first used by a direct opening, or with another batch, returns that earlier case as `created: false`, possibly DIRECT. *Fix:* include `imported.batchId` in the fingerprint, or refuse a replay whose case origin or batch differs.

## Journey test (reviewer role)
The journey test does not apply: this PR builds no screen. Verify imported values is the follow-up AG7-IMPORTCASE-UI, and the skill scores a screen walked in a browser. I give no score out of 10, and none is owed for this check. The builder's j_35 walk (import screen, 21 PASS) covers the screen this PR leaves unchanged. Findings 1 to 3 are the data-underneath and break-it checks (skill §4 and §5) done through the API.

## Questions (left-out work, P-582)
* The row's Done when names no test for findings 1 to 3. The PR leaves out an attestation text and "confirm all values shown" (AG-7-117 rule 2(i), AG18-D10(e)), which go to AG7-IMPORTCASE-UI as already named. A per-value dismiss also needs a row, because AG-7-117 §6 has "Dismissed" for proposals and the guard trigger now forbids any state but CONFIRMED.
* `answer_id` has no foreign key (SQL-only keys count as schema drift here). That is acceptable, but the card should say so.
* The untracked file `tests/zz_brk_probe.ts` in this checkout is not part of the PR, and I did not touch it.

Reviewer: Changes ed6b01318d60399ee5e113d98475b4981e8a1f6d
