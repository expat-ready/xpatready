# Review: R1.75 part 2c (PF-29c "My Tasks, Unassigned and bulk", remaining p2 items), round 3 (diff only), draft PR #4548

Allowed by the Lead's line on #4548: "Lead allows round 3: option 1" (Lead 13).
Diff reviewed: `git diff ccb868726e071e0bed8e0b6b75ddeaf7427ca727..07fa67156aeee0a7bda444bbb635906dcd2e58f1`. Risky under §5 (migration).

**0 Important, 1 Nit, 0 Pre-existing**

## Checks run at 07fa67156
* `tests/check_tk3c_task_part2c.ts` 27/0, `tests/check_tk1_tasks.ts` 42/0, `tests/check_tk3_task_queues.ts` 32/0.
* Searched for every writer of `plat_task` (`platTask.update*`, raw `update plat_task`, and the triggers in every migration). There are only three update paths: `take()` (`service.ts:305`), `change()` (`service.ts:366`; edit, assign, complete, cancel and reopen all go through it) and bulk (`bulk.ts:74`). All three now spread `healed(row)`. No trigger or other module writes the table: `person-export/sales.ts` only reads it, and the earlier triggers (`plat_task_write`, `plat_task_archive_once`, the assignee-in-firm trigger) never set `title` or `category`.

## Round-2 finding
* **I2 (rows saved on main with padding or no word): closed under option 1.**
  * The word check is gone from the table. A part-1 row like "①" can therefore change again, and the service's rule still answers new input with 422.
  * The padding checks stay `NOT VALID`. Every update path writes `tidy(title)` and `tidy(category)` (an emptied category becomes null). `tidy` trims JS `\s` plus U+115F, U+1160, U+3164, U+FFA0 and U+2800, which covers every character in the table's `btrim` set. So a healed row always passes the check.
  * `healed()` writes nothing when the trimmed title would be empty. A part-1 title made only of padding cannot exist, because part 1's `HAS_WORD` needed a letter or digit once the fillers were removed.
  * An edit's own title or category wins over `healed()`, because `data` is spread after it. Archived rows are never updated (`plat_task_archive_once`), so they need no healing.
  * The healed title appears in the audit line's before and after values, so the change is not silent.
  * C6 proves complete, assign, edit and bulk on padded rows (200, trimmed), that a stale write and Take it on a held task heal nothing, and that a new padded row is still 23514.
  * The migration header now says all this, its rollback no longer names the dropped check, and it stays additive.

## Nit
1. `service.ts:300-305`, `take()`. Bug class: lost update. `take()` reads `row` before its transaction (`readable`), and its `updateMany` filters on unassigned and open but not on `version`. With `healed(row)` now in the data, a Take racing an Edit can write the old title, trimmed, over the title the Edit has just committed. This happens only on a part-1 padded row and in that narrow window. Fix: add `version: row.version` to the `where` (a 0 count already reads who has the task), or spread `healed()` from the row re-read inside the transaction.

## Questions (left out, for the Lead)
* The table no longer checks letter-or-digit, and the padding checks are `NOT VALID`. A later row could `VALIDATE CONSTRAINT` the padding checks once no part-1 padded row remains (the query from round 1's I2 counts them).
* Requiring `Idempotency-Key` on task create (STANDARDS §4) is still left to a later row, as round 1 noted.

Journey score: not scored. API only, no screen until p4.

Reviewer: Approve 07fa67156aeee0a7bda444bbb635906dcd2e58f1
Verdict: Approve (no open Important; I2 closed under the Lead's option 1; one Nit, not blocking)
