# Review: R1.75 part 2c (PF-29c "My Tasks, Unassigned and bulk", remaining p2 items), round 2 (diff only)

Diff reviewed: `git diff 4c7b9b29e06f7d3203e6f65b25f556260907eff8..ccb868726e071e0bed8e0b6b75ddeaf7427ca727` (REVIEW.md §6.2: only this diff).
Risky under §5 (schema and migration). Round 1 report: `review-p2c-r1.md`.

**1 Important (carried: I2, still open), 0 Nit, 0 Pre-existing**

## Checks run at ccb868726
* `tests/check_tk3c_task_part2c.ts` 24/0, `tests/check_tk1_tasks.ts` 42/0, `tests/check_tk3_task_queues.ts` 32/0.
* A psql probe of how a `NOT VALID` check behaves on PostgreSQL 18 (see I2 below).

## Round-1 findings
* **I1 (the table's word check refused titles the service accepted, a 500): fixed at the root.** `TABLE_STRIP` (`service.ts:36`) uses the migration's ranges. Characters it leaves out are already handled before it runs: controls by `HIDDEN` (`\p{Cc}`), Hangul fillers in `HAS_WORD`, and `︀-️` by `\p{Variation_Selector}`, which covers more than the table does. `HAS_WORD` still needs `\p{L}\p{N}` as well, so the service is now at least as strict as the table, and the table's check can no longer give a 500 on a new or changed row. C2 proves it: `①` and `々` get 422 from the service, and `①` gets 23514 from the table.
* **I2 (existing padded or wordless rows): not fixed. Only the symptom moved.** Bug class: unsafe migration, existing data. `migration.sql:26-30` now adds the padding and word checks `NOT VALID`. That keeps the migration from failing. But PostgreSQL checks a `NOT VALID` constraint on every row an UPDATE writes, whichever column the UPDATE changes. Probe:
  ```
  create temp table t(id int, title text, status text);
  insert into t values (1, U&'Call\3164', 'OPEN');
  alter table t add constraint c check (title = btrim(title, U&' \3164')) not valid;
  update t set status = 'COMPLETED' where id = 1;
  ERROR:  new row for relation "t" violates check constraint "c"
  ```
  So a task saved on main with a trailing Hangul filler or blank braille, or with a title like `①`, could not be completed, assigned, rescheduled, archived (single or bulk) or cancelled. Each try is a 23514, and `ProblemErrors` (`main.ts:228-232`) answers that with a **500**. The task is stuck until someone edits its title. The migration header's "every new or changed row is checked" is accurate, but it does not name this result.
  Fix (either):
  * (a) Before the `ADD CONSTRAINT` lines, one `UPDATE plat_task SET title = btrim(title, U&'…'), category = …` limited to rows that break the padding rule. That is what a save through the new `tidy` would store. Name it in the header as the one data change. Rows that break the word check can only be titles made solely of the characters I1 listed. Count them in the header, or leave the word check `NOT VALID` with that count stated.
  * (b) Resolve it with a one-line reason the Lead accepts (§5). For example: the Mac's demo database has 0 `plat_task` rows that break either check (the query is in round 1's I2). This container's `xr_studio_demo` has 0 `plat_task` rows.

## The rest of the diff (breaker items, nits)
* A repeat with the same key is now answered before the record checks (`service.ts:220-228`). The lookup outside the lock is safe: a request that finds nothing falls through to the locked check. A different person or body still gets 422. Taking the maker check together with the route's `:create` key, a repeat shows only the maker's own task, and only as Restricted when its record is hidden. C3 covers this.
* After-filing items: only open cases are listed (C4). At most 200 are shown, the query reads 201 to detect the cap, and `totalCapped` is set past it. Both are right.
* Round 1's nits: the notice label is now cut at 100 characters (fits the 200 UTF-16 limit), the empty header now gets a sentence, and the `hosts.ts` comment is rewritten. All three are fixed.
* Nothing new outside I2.

Journey score: not scored. API only, no screen until p4.

Reviewer: Changes ccb868726e071e0bed8e0b6b75ddeaf7427ca727
Verdict: Block (round 2 with I2 still open; the tech lead decides). To clear it: trim existing padded rows in the migration before the checks, or the Lead accepts a one-line reason with a count of 0 such rows on the Mac's demo.
