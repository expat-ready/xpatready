# Fresh review (round 6): R1.75 part p1 (PF-29a, PF-29b), PR #3635, head 51cdc5ddcddd00b3eef47b7fc3382300b1a94e40

0 Important, 2 Nit, 0 Pre-existing

Reviewer: a fresh context with no earlier round on this PR. Scope: the whole head, `git diff origin/main...51cdc5dd` (16 files, +1138). This part is API and schema only, so the screen-review UI steps are skipped. Journey score: **N/A** (no screen, and the :4400 demo was not used). I read root REVIEW.md, the concept folder's shape-r175.md (p2 carry row), review-p1.md, review-p1-r3.md and break-report-p1.md so I would not raise their findings again. N1-N4, Minor 6, Idempotency-Key, the list-route order and r2 m1-m3 are recorded in the shape's p2 row (`shape-r175.md:21`), and I do not count them here.

## What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_tk1_tasks.ts` at 51cdc5dd: **42 passed, 0 failed** (its own scratch database on 127.0.0.1:54329).
* Stamp order: the newest migration on main is `20261127005100_shared__csw2_review_firm_id`, and this PR's is `20261130045200`, which is later (P-600 (migrations are additive, in their own folder, with a later stamp)). Main is 2 commits ahead of the head. Those commits touch only `product/tools/check-guard-parts.sh`, so there is no prisma or migration conflict.
* Permission keys: `agent/task:view.own|view.all|create|edit|assign|bulk` are PF-3's catalogue keys (`prisma/migrations/20261114015002_pf3_platform_tables/migration.sql`). The PR adds no key.

## Checked and met
* **Additive (P-600).** One new table and one back-relation line in `platform.prisma:131-132`. It changes no existing table, column or row. The rollback is written at `migration.sql:5`. It has its own area folder (`platform-tasks__`) and its own Mergify slot (`.mergify.yml` `mig-platform-tasks`).
* **Checks match the service.** Host and context patterns match `HOST_TYPES` and `CONTEXT_TYPES` (`hosts.ts:8,10`). The title, category and reason limits count code points on both sides (PG `char_length` and `[...s].length`). Due time and zone are null together. A reason goes only with CANCELLED. Who and when go with COMPLETED. Version is at least 1.
* **Triggers.** The assignee must be staff of the row's own firm (23503) and fires on INSERT and on UPDATE OF assignee or firm. `plat_task_write` freezes the firm, host, context, source key and maker, and requires version + 1. Trigger names put `0_pf12_firm_first` first. Both functions are SECURITY DEFINER with `search_path` pinned and are owned by `xr_wall_reader`. The owner change sits between `GRANT CREATE ON SCHEMA public` and `REVOKE CREATE` (`migration.sql:93-97`), the same pattern as `client-money__r196_payment_plans:164-175` and PF-8b F4 (RDS: on RDS, a function can be handed to xr_wall_reader only while it holds CREATE on public). The functions return `trigger`, so they cannot be called directly.
* **PF-12 (the firm wall).** ENABLE and FORCE RLS, the `pf12_firm` policy with USING and WITH CHECK, and the firm-first trigger. DELETE and TRUNCATE are revoked from `xr_data`. Every service read and write goes through `firmScope`. The raw staff read pins the firm.
* **Keys per action (BR-8).** The route's least key is `:create` or `view.own` (`routes.ts`). The service then checks: edit, cancel and reopen need `:edit` and a visible host. Assign needs `:assign` and a visible host. Take it needs `:assign`, or `view.all` with `:edit`. Done needs the assignee, or `:edit` with a visible host. Giving a new task to someone else needs `:assign`. TK2-TK9 test each one with a pass and a fail.
* **404 before 403.** A malformed id gives 404 before the body is read (`idParam`, `service.ts:199,210,243,253,264`). `readable()` returns 404 to anyone who is neither assignee nor maker and lacks `view.all` on a visible host, before any 403 (`:141-147`, run first inside `change()`). Create gives 404 for a host the maker cannot see before the 403 for assigning without `:assign` (`:182-183`). A body that fails to parse gives a 422 that does not depend on the row, so it does not reveal whether a task exists.
* **Version / 409.** The update is `updateMany where {id, version}` plus increment, the trigger enforces +1, and a stale version gives 409 `STALE` with the current version. Take it is an atomic conditional update (unassigned, open, not archived), and the loser's 409 names the winner. A stale Read-only request is 403, not 409 (break m6, by design: `decide` runs before the version check).
* **Audit.** One line per change, written in the change's own transaction. Before and after are flat values, and the description is cut under the port's 4,000 limit (`service.ts:92-94`, `ports/audit.ts:38`). An empty change writes no line.

## Nit (can wait for part 2; neither needs a line here)
1. **Take it's active-staff lock is outside the transaction.** `service.ts:224`, bug class "lock outside transaction". `activeStaff(this.deps.db, …)` runs `… for share` on the root client in autocommit, so the share lock ends with that statement, before the `$transaction` at `:225`. The lock that create and assign hold against a racing deactivation (r1 Minor 2) therefore does not protect Take it. Fix: call `activeStaff(tx, …)` as the first statement inside the transaction. It changes no line count. It matters for p3's deactivation hand-over, so name it there.
2. **The person who already holds a task gets a 409 naming themselves when they take it again.** `service.ts:229-232`, bug class "non-idempotent retry". The winner's own retry, for example a double click or a network retry, finds `assigneeStaffId === s.staffId` and answers "<my own name> already has this task". Fix: when `now.assigneeStaffId === s.staffId`, return the current view with 200. This is for p4's screen, where a double click is likely.

## Questions (left-out work, P-582 (anything a PR leaves out is named for the Lead))
* All left-out items are already named in the shape's p2 row: the hosts `fo_person`, `case` and `case_client`, the queues and bulk, Idempotency-Key, N1-N4, r2 m1-m3. Task events stay out of R1.75 (`shape-r175.md:34`). There is no new left-out item.

## Could not check
The full GitHub CI run on this head, including `check_pf12_walls` and `check_pf8b_f7`/`_f8`. The brief says migration-slots passes on this head, and I did not rerun the other suites.

Fresh reviewer: Approve 51cdc5ddcddd00b3eef47b7fc3382300b1a94e40
