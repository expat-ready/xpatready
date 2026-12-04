# FO-15a review, round 1: the lead's assessment record (schema only)

0 Important, 2 Nit, 0 Pre-existing

* **Row:** FO-15a (the lead's facts and frozen assessments; part of R1.106, pathway assessment AS-1, and R1.107, AS-2 client copy). Branch `claude/focused-gauss-ob7lkd`, head `271a4756ea741537468749a120fc3f514a28efb6`, diff `origin/main...271a4756`.
* **Risky PR** (schema and migration, REVIEW.md §5). The tech lead reads the migration before the label (P-600, P-601).
* **Reviewer:** a fresh context that did not build it. Ports used: scratch databases on 127.0.0.1:54329 only. Nothing ran on :4400. Live AI was off; cost US$0.

## What I ran (on the head commit)
| Check | Result |
|---|---|
| `tests/check_fo15a_assessment_schema.ts` | 34 passed, 0 failed |
| `check_pf12_walls.ts` / `check_pf21d_fo_eraser.ts` / `check_fo9b_merge.ts` / `check_fo1a_sales_schema.ts` | 110/0, 57/0, 88/0, 124/0 |
| Drift check: every migration applied to a new database, then `prisma migrate diff --from-config-datasource --to-schema prisma/schema` | "This is an empty migration": no drift anywhere, so the Prisma part of `migration.sql` matches the schema exactly |
| `migration-slots.py check origin/main..271a4756` | PASS: 1 new migration, later than main's newest (20261203115100) |
| Break-it as the app's data role `xr_data` (and `xr_app`, `xr_staff_bypass`) | See the next table |

| Attempt as `xr_data` in firm A's session | Outcome |
|---|---|
| Insert an assessment with `created_at` = 2000-01-01 | Stored. The time is the database's (`fo_assessment_stamp`). |
| Insert firm B's assessment | Refused by the row-level policy |
| `UPDATE fo_assessment` | Permission denied (grant revoked). The trigger is a second barrier. |
| `SET session_replication_role = replica` (the trigger bypass) | Permission denied |
| `ALTER TABLE … DISABLE TRIGGER` | Refused: "must be owner". The owner is `xr_studio`. `xr_data` has no TRIGGER privilege. |
| Move its own fact to firm B and firm B's person | Refused by the row-level policy (WITH CHECK) |
| Call `fo_assessment_kept()` directly | Permission denied (EXECUTE revoked from PUBLIC) |
| `has_table_privilege` UPDATE, DELETE or TRUNCATE on the three insert-only tables, for `xr_app`, `xr_staff_bypass` and `xr_case_lookup` | All false |

## The Done-when lines: a pass and a fail each
| Line | Fail test | Pass test | Held? |
|---|---|---|---|
| DW1: updating `result` is refused by the trigger | Refused, matching the trigger's own message (run as the cluster owner, so the trigger itself is what refuses) | The result is unchanged | Yes |
| DW2: delete refused | Delete refused; truncate cascade refused | Both rows are still there | Yes |
| DW3: an empty override reason is refused by the check | Empty and blank reasons are refused, naming `fo_assessment_override_reason` | An override with a reason is stored | Yes |
| DW4: an override of another firm's assessment is refused by the composite key | Refused, naming the composite foreign key. So are another firm's person or prospect on an assessment, another firm's person on a fact, and a review of another firm's assessment. | Firm B overrides its own | Yes |
| DW5: a second fact for the same person, role and key is refused | Refused, naming the unique index | The spouse's fact with the same key, and another key, are accepted | Yes |
| DW6: the migration re-stamps cleanly (P-600 (d)) plus rev 16.7 | A second apply is refused | Found by pattern, not hard-coded. Its stamp is later than all earlier ones and unique. The rollback names its own folder, runs in one transaction, leaves 0 objects and clears its `_prisma_migrations` row. The migration applies again, then the later ones apply on top. | Yes |

Rev 16.7 holds: the test applies migrations only up to its own, checks there (`check_fo15a_assessment_schema.ts:36`), and applies the later ones last (`:126-129`). It never assumes it is the newest. On this head there are 0 later migrations.

## Specific checks the tech lead asked for
* **Additive migration:**
  * It creates 3 enums, 4 tables, indexes, foreign keys, checks, 2 functions, their triggers and the wall.
  * It changes no existing object. The only grant changes are a REVOKE on its own new tables and the usual CREATE grant and revoke pair for `xr_wall_reader`, the same as FO-14.
* **PF-12's wall (firm separation):**
  * All four tables have row-level security enabled and forced, with the `pf12_firm` policy (USING and WITH CHECK).
  * Each has the `0_pf12_firm_first` trigger, which sorts before `fo_assessment_*`, so it fires first.
  * Both functions are SECURITY DEFINER, owned by `xr_wall_reader`, with `search_path = pg_catalog, public, pg_temp` and no EXECUTE for PUBLIC. This matches FO-14 line for line.
* **Rollback (`rollback.sql`):**
  * It drops the tables first, which removes their policies and triggers, then the functions, then the enums, then its own `_prisma_migrations` row. The order is correct.
  * The suite runs it with `-1`, so it runs in one transaction.
* **Nullable composite key `(firm_id, prospect_id)`:**
  * The default MATCH SIMPLE skips the check only when `prospect_id` is NULL, which is the intended "no prospect".
  * `firm_id` is NOT NULL and also carries the person key, so a NULL cannot open a way to another firm's rows.
  * Pointing at another firm's prospect is refused, and the test proves it.
* **Knock-on inventories:**
  * Merge STAYS, for both columns. It is honest: assessments are insert-only, and moving facts would collide with the unique key.
  * Erasure KEEP, under the new class `assessment_not_yet_erasable` (`eraser.ts:103-104`, words at `:135`). These rows are counted, and any count above 0 gives the outcome KEPT (`eraser.ts:177,191`), never a false COMPLETED.
  * PF-21d's generic guard ("every table classified KEEP is counted", `check_pf21d_fo_eraser.ts:247-250`) and FO-9b's "every person column is classified" guard both cover the new columns.
  * Overrides and reviews have no person column. They exist only under a counted assessment.
* **Files outside the row's Touch list:** the merge and erasure inventories, the eraser and FO-1a's list of function prefixes. Each is named in the PR, with the suite that was red without it (judgement rule 12).

## Findings
1. **Nit: test proves nothing, for one protection.**
   * The test's header says DW1 also covers "the app's own update in its firm too" (`tests/check_fo15a_assessment_schema.ts:3`). No line runs that update as `xr_data`.
   * The `REVOKE UPDATE, DELETE, TRUNCATE … FROM xr_data` (`migration.sql:159`) can be removed and the suite still passes 34/34.
   * By hand, I confirmed the revoke holds today: "permission denied".
   * Fix: add one line to the test, an update as `xr_data` in firm A's session that is refused with "permission denied for table fo_assessment", plus `has_table_privilege('xr_data', …, 'UPDATE')` = false. Or drop the claim from the header.
2. **Nit: missing foreign-key index.**
   * `fo_assessment_firm_id_prospect_id_fkey` (`migration.sql:108`) has no index on `(firm_id, prospect_id)`. Only `(firm_id, person_id, created_at)` is indexed (`front-office-assessment.prisma:78`).
   * As a result, a check when a prospect row is deleted, and any "assessments of this prospect" read, scan the whole table.
   * Fix: add `@@index([firmId, prospectId])` and its CREATE INDEX line. FO-15b can carry this if it is the first reader by prospect.

## Questions (left-out work to name, REVIEW.md §1)
1. **Merge, for assessments.** The merge inventory's reason (`duplicates/merge/columns.ts:37`) says "FO-15b's reads take every record merged into the asked one, down the chain". FO-15b's row (`BACKLOG.md:904`) does not say this. The PR's Question 2 covers only facts. The tech lead should add the line, for both assessments and facts, to FO-15b's row.
2. **Erasure.** The assessment records are kept and named "not yet erasable". No row carries their clearing yet (the PR's Question 1). AG-3-1's "immutable" sits against the person's right to erasure; that is Unconfirmed: no counsel. The clearing needs an X-row or an FO-15b line, like FO-14's narrow exception.

## Journey test (reviewer role), score: N/A of 10
This row has no screen and no route, so no surface exists that a person can walk. Each of the ten criteria is N/A. The data-level journeys and break-it pass (8 attempts, all held) are in `journey-test-reviewer-2026-12-04.md` in this folder. The builder's j_106 and j_107 results are partial by design: they wait on FO-15b, AS-1c and AS-2c.

## What I could not check
* The real demo database's migrate: :4400 is off limits.
* CI's full run of every suite: the PR's own check runs it.

**Verdict: Approve** (no open Important finding; the 2 Nits are optional).

Reviewer: Approve 271a4756ea741537468749a120fc3f514a28efb6
