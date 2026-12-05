# PR #4470 (PF-29c, R1.75 part 2b): fresh reviewer, whole head

Head reviewed: `a49040a72222c5f04220bef42ee1a7059cdf6665` (branch `claude/clever-einstein-4h81vu`). This is the fresh reviewer under REVIEW.md §6: two rounds have already run, and I did not build or review this PR before. I read the whole code diff `origin/main...a49040a72 -- prototype/studio` and formed my view before I opened the earlier rounds' reports. The PR is risky under §5 because it changes who can read and change tasks (permissions).

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `tests/check_tk3_task_queues.ts`: 32 passed, 0 failed, on PostgreSQL 18 at 127.0.0.1:54329. This includes TK3-7's 10,000-task first page in under 300 ms, with the assignee index.
* `tests/check_tk1_tasks.ts`: 42 passed, 0 failed. This suite covers `service.ts`, whose read rule changed.
* I started no app. The PR is API only, and the tests drive every route through HTTP.

## What I checked, and what held
* **The one read rule, `Tasks.canRead`** (`service.ts:107-113`). The assignee or the maker can always read a task. Anyone else needs the task's record to be visible to them, plus one of two things:
  * `view.all`, or
  * `:assign`, but only for an open, unassigned task that is not a lead's.

  This matches AG-13-62 (the Unassigned task list) and AG-13-67 (b) and (c) (who sees tasks; "Restricted"). The rule is used by:
  * the read of one task (`readable`);
  * the list builder `views()`;
  * bulk's `unseen` check.

  Every single-task change still checks its own key after the read (`edit`/`reopen`/`cancel` need `:edit` and a visible record; `assign` needs `:assign`; `take` needs `:assign`, or `view.all` with `:edit`). So the wider read gives an `:assign`-only holder nothing beyond read, take and assign. The front-office host returns nothing for a person task with no context (`front-office/tasks-host.ts:54-66`), so leaving out `contextType = LEAD` covers every lead task.
* **Visibility in every list, total and badge.**
  * Mine, unfiltered: the where clause (assignee = me, or maker = me) is exactly the set `canRead` passes. The list and `count` therefore agree, and Restricted rows show without the record's name.
  * Mine with a record filter: `scan` and `countVisible` keep only tasks whose record is visible, the same rule for the page and the total (AG-13-67 (c)).
  * Unassigned and the badge use the same `unassignedWhere` and keep only visible records.
  * Home's rows are all mine, and its two tiers do not overlap (urgent or overdue; then not urgent and due from now). Their union is exactly Home's `total` (`base`).
  * The case badge uses `caseScopeWhere`.
* **Bulk.**
  * Up to 200 ids are checked before parsing.
  * Rows are locked `FOR UPDATE ... ORDER BY id` inside one `FIRM_TX` transaction, and the locked rows are read again after the lock. The fixed order prevents deadlocks, and a task archived meanwhile becomes a 404.
  * Every task is then checked as its single action would check it: 404 if unreadable, 403 if refused, 409 if in the wrong state, and in each case nothing changes.
  * The new assignee is checked as active staff with task keys. There is one audit line per changed task, and `changedIds` and `items` match break r2 m3.
  * The firm wall holds on the lock, the read, the update and `activeStaff`.
* **Keyset paging.**
  * `after()` is correct for "due ascending, no date last, then id": past the last due time, the same due time with a larger id, or no due date. Once on the no-date rows it moves by id only.
  * Due times are written at whole minutes (`dueInstant`), so the ISO cursor survives the round trip exactly.
  * `scan` always ends: at most 2,000 rows read, in batches of at least 200.
  * `next` is null only when the last batch came back short and the page was not cut part way through it. Otherwise `next` resumes after the last row given, or the last row read.
  * Forged cursors (bad JSON, `null`, a number, years outside 1999-2101, a bad id) give 422, never a 500.
* **Window edges and DST** (`windows.ts`). The day ends are built from the calendar date in the zone (TZDate), never as now + 24 h. The week ends at the Monday 00:00 after today (on a Sunday, `endOfWeek` equals `endOfToday`). `rangeOf` uses the same edges as `windowOf`, so the filter and the label agree. TK3-1 and TK3-2 prove 23:00 against 00:01 and the 25-hour Sunday. The reader's zone falls back from their office, to the firm, to UTC, and only to zones PostgreSQL knows (`readerZone`).
* **Inputs that could cause a 500.** All query fields are strict zod schemas: an array or object query value gives 422. Ids and record ids are checked against the UUID pattern before any `::uuid` cast. `limit` is a whole number from 1 to 100. A failing case-count host is logged and gives `null`.
* **"Done when" claims.** Each of the spec's seven Done-when lines has a passing and a failing check in TK3 (the gate is built as `view.all` OR `:assign`, per AG-13-62; this is the PR's Question 1). The PR reports 14 mutations, all killed. I re-checked the permission mutations by reading the code: removing `canRead`'s `:assign` branch or its lead exclusion would change TK3-3's 200 and 404 checks.
* **§9 rule 12:** every file in the diff belongs to the row (code, test, MODULE cards, records).

## Findings
**N1 (Nit): bulk reschedule skips the "does PostgreSQL know this zone" check for the record's zone.**
* Where: `api/src/platform/tasks/bulk.ts:93` uses `canonicalZone(host?.zone)` without `dbKnows`. The single-task path (`service.ts:220` → `zoneOf`) asks PostgreSQL first, which was the fix for break m1 on p1.
* Why it is only a Nit: today every host returns `zone: null` (`case-tasks-host.ts:50,71`; `front-office/tasks-host.ts:60,64`), so nothing can fail now. Once a host returns an office zone that the runtime knows but PostgreSQL does not, the row's `plat_task_due_check` would fail with 22023, and the whole bulk would answer 500.
* Fix: pass the record's zone through the same `dbKnows` check, for example `zoneOf`-style resolution before the transaction, or skip to `myZone` when PostgreSQL does not know the zone.
* Bug class: inconsistent validation.

## Earlier rounds (read after forming my view)
* Round 1's I1, I2 and I3, and round 2's break r2 M1 and m1 to m3, are fixed at this head. TK3-3, TK3-4 and TK3-7 cover them, and they pass.
* Kept with a reason, and I accept the reason: break r2 m4. The `:assign` branch covers open tasks only, which is narrower than AG-13-67 (b)'s "an unassigned task", and so safer; AG-13-62 lists open tasks. Also kept with a reason: r1 m3's remainder (an empty page that still has a `next` link). The screen part (p4) follows `next`.
* I raise nothing that repeats an earlier round's finding.

## Questions (left-out work, for the Lead)
* These are the PR's own three questions: the Unassigned gate's Done-when wording, "assigned by me" meaning "made by me", and the part 2c split. Each has a recommendation, and none blocks this review.
* The part 2c list names the rest of the shape's p2 row (CaseTask after-filing items, the "task assigned" notice, Idempotency-Key on task create, and the carried items). I found no other left-out work.

## Journey test
Not scored. PF-29c is API only and has no screen until part p4. The journey-test skill walks a visible screen like a person would, so there is nothing to walk. TK3 walks the queue journeys through the routes over HTTP, roles included. The journey score belongs to the p4 screen review.

Fresh reviewer: Approve a49040a72222c5f04220bef42ee1a7059cdf6665

Verdict: Approve
