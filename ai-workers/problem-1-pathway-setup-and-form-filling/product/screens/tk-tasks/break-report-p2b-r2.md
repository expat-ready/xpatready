# Break report: PR #4470 part 2b (PF-29c, the task queues and bulk actions), round 2

**Scope.** The diff `b333057ee..08efbe5ec`: `Tasks.canRead`, `visibleIds`, the cursor's year bounds, Unassigned reading up to 2,000 rows, a reschedule that changes nothing, and `FIRM_TX` on bulk.

**Harness.** As in round 1: a scratch copy of TK3's setup, every attack through HTTP, the scratch DB dropped at the end. The script is outside the repo; nothing is committed.

**Roles under test.** "Assign-only" is Case Manager with `agent/task:view.all` removed. For the hidden-record checks I also removed its `agent/case:view.all`.

## Round-1 findings, re-tested
| Round 1 | Now | Evidence |
|---|---|---|
| M1: an assign-only reader sees what it cannot act on | **Fixed.** It can open, take, assign and bulk-reassign a listed task. | GET 200, assign 200, bulk reassign 200 |
| m1: a cursor with a BC or year-0 date gives a 500 | **Fixed** (422), but the new bound refuses some of the server's own links (r2-m2) | year 0 and negative years give 422 |
| m2: host filters reveal what a Restricted task is on | **Fixed** | TK3-4's new line; a random `hostId` gives total 0 |
| m3: empty first page and `total: 0` in Unassigned | **Reduced, still open** (as designed) | Setup: 10,000 hidden rows plus 1 visible firm task with no due date. Officer's first page: 0 items, `total: 0`, `totalCapped`, a next link. Reaching the task now takes 6 pages (5 empty) instead of 11 (10 empty). The first page answers in 174-285 ms. |
| m4: a reschedule that changes nothing bumps the version | **Fixed** | two identical reschedules: `changed` 1, then 0 |

## What the assign-only person can now do (the coordinator's question)
* **Single task (GET), as AG-13-62 (Unassigned access) allows.**
  * Allowed (200): an open unassigned task, and an IN_PROGRESS unassigned task.
  * Refused (404): a COMPLETED or CANCELLED unassigned task, a task assigned to someone else, an unassigned task on a hidden case.
  * Unassigned's list matches this set, except for lead tasks (r2-m1).
* **Bulk.** A hidden-record task and a task assigned to someone else give 404, with nothing changed.
* **After an action, the task is gone from them.** Once they have assigned a task away, reading it again gives 404. A late PATCH (task edit) on a task someone else assigned meanwhile gives 404 "No such task.", not a 409 (stale version): it is no longer theirs.

## Findings

### r2-M1 (Major): a record filter silently drops every task after the first 2,000
* **Setup.** One officer with 2,600 open firm tasks.
* **Actual.**
  * `GET /mine` says `total: 2600`.
  * `GET /mine?hostType=firm` says `total: 2000`, with no `totalCapped`.
  * Reading every page of `hostType=firm` gives exactly 2,000 tasks in 21 pages. The last 600 by due date never appear.
* **Cause.** `visibleIds` (`queries.ts`, added in this diff) reads the first `COUNT_CAP` = 2,000 rows of the filtered set, ignoring the cursor. `mine()` then limits both the list and the count to `id in (those 2,000)`.
* **Why Major.** Tasks are lost without any signal, and this breaks TK3-7's own promise that reading every page gives each task once.
* **Reach.** Only when a record filter is set and one person has more than 2,000 matches. Open tasks rarely get there; a `status=COMPLETED` history with `hostType` does over time.
* **Fix direction (not done).** Check visibility on the page actually read. Or apply the cursor inside `visibleIds` and say `totalCapped`.
* **Time.** 35-45 ms (unfiltered: 17-21 ms), fine.

### r2-m1 (Minor): an assign-only person can read and bulk-reassign a lead's task that Unassigned never lists
* **What I did.** As the assign-only person, I read an unassigned task with context LEAD, then bulk-reassigned another one.
* **Actual.** GET gave 200 and bulk reassign gave 200 (`changed: 1`), although Unassigned leaves lead tasks out (AG-13-62: they belong to Unassigned leads, AG-2-13c).
* **Cause.** `canRead` (`service.ts`) has no lead exclusion, while `unassignedWhere` (`queries.ts`) has one.
* **Why Minor.** It needs the task id, and the host must be visible to the reader.

### r2-m2 (Minor): the server's own next-page link is refused next to the 2000-2100 bound
* **What I did.** Made a task due 2100-12-31 23:59 Toronto (stored as 2101-01-01T04:59Z) and paged with `limit=1`.
* **Actual.** Page 1 answered 200 with a `next` link, and following that link gave 422. The same happens after a task due 2000-01-01 00:00 Tokyo (1999-12-31T15:00Z). The list cannot page past either task.
* **Cause.** The cursor checks the UTC year (`queries.ts`, `Cursor`), but due dates are bounded by their local date (`service.ts`, `Due`).
* **Fix direction (not done).** Allow one day either side, or a 1999-2101 UTC range.

### r2-m3 (Minor): bulk answers `changed: N` with an empty `items` list for an assign-only person
* **What I did.** As the assign-only person, I bulk-reassigned two unassigned tasks to an officer, then bulk-completed one.
* **Actual.** The reassign answered `changed: 2, items: []`, and the complete answered `changed: 1, items: []`.
* **Cause.** `bulk.ts` returns `views(s, out, tx)`, which re-applies `canRead` to the changed rows. Those rows are no longer open and unassigned, so they drop out. The single assign returns the task.
* **Effect.** A screen updating its rows from `items` would show nothing for the tasks just changed.

### r2-m4 (Minor): an assign-only person with `:edit` can cancel an unassigned task and then never see it again
* **What I did.** As the assign-only person (who also has `:edit`), I cancelled an IN_PROGRESS unassigned task, then tried to reopen it.
* **Actual.** Cancel gave 200 and the reopen that followed gave 404. Only a `view.all` holder can bring the task back.
* **Rule.** This follows BR-8 (`:edit` with the record visible) together with the new read rule. Noted as a one-way door, not a rule break.

## What held
* `canRead` refuses closed, assigned-to-others and hidden-record tasks for the assign-only person, in single reads and in bulk.
* Unassigned lists only open, unassigned, non-lead tasks on records the reader can see.
* The cursor still gives 422 for junk, `null`, numbers, arrays, year 0 and negative years.
* A random `hostId` gives `total: 0`.
* Bulk completed 200 case-record tasks in 0.84 s under `FIRM_TX` (12 s limit).
* Owner's Unassigned at limit 100 with 10,000 rows answers in 47-72 ms.
* The reschedule no-op works (`changed: 0`).

Verdict: Changes
