# Review: PR #4470, R1.75 part 2b (PF-29c), round 2 (diff only)

This round reads only `git diff b333057ee1a6db606a2388677771efa142b12013..08efbe5ec4213a0bc052f4eb2a4e8acb2320665a` (REVIEW §6.2). Head: `08efbe5ec4213a0bc052f4eb2a4e8acb2320665a`. Round 1: `review-p2b-r1.md`. The PR is risky under REVIEW §5 (it decides who can see and change tasks), and all three round-1 Important findings are fixed.

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
* `tests/check_tk3_task_queues.ts`: **30 passed, 0 failed**.
* `tests/check_tk1_tasks.ts`: **42 passed, 0 failed**. I ran this one because the new read rule now also covers reading a single task.

## Round-1 findings
| # | Status | How it is fixed |
|---|---|---|
| I1 | **Fixed (root cause)** | One read rule, `Tasks.canRead` (`service.ts:107-111`), now serves one task's read, `views()` and bulk's not-found check (`bulk.ts:53`). The rule: the assignee or the maker can always read a task. Anyone else needs the record visible, plus either `view.all`, or `:assign` for an open task with no assignee (AG-13-62, AG-13-67 (b)). The new TK3-3 lines check both sides: someone with `:assign` only opens, takes and bulk-assigns a task Unassigned lists (all 200), and a task assigned to someone else stays 404 for them. |
| I2 | **Fixed** | `queries.ts:78`: when `hostType` or `hostId` is set, the list keeps only tasks whose record the reader can see (`visibleIds`), and `total` counts the same set. A new TK3-4 line: none of `hostType=case`, `hostType=firm` or `hostId=<hidden case>` lists the Restricted task, and the `hostId` filter gives `total` 0. |
| I3 | **Fixed** | `queries.ts:27-29`: a page link's date must be in the years 2000-2100, otherwise the answer is 422. A new TK3-4 line: year 0, a negative year and junk all give 422. Due dates written by the service stay inside that range, because the due date's own rule already limits it to 2000-2100. |
| N1 | Fixed | `service.ts:177`: the firm's zone is read only when the office's zone is not usable. |
| N2 | Fixed | `bulk.ts:73`: the bulk transaction now runs under `FIRM_TX`, which allows up to 12 s. |
| P1 | Fixed | Fixed by the same `canRead` change as I1, now that `readable` uses it. |

The other changes in the diff look right:
* **Bulk reschedule to the same time:** it changes nothing, so no version bump and no audit line (`bulk.ts:91-93`). TK3-10 checks it.
* **Unassigned reads in larger batches:** batches of at least 200 rows, up to 2,000 rows read before it gives a short page. The `next` logic is unchanged, and the loop's bound is now the number of rows read.
* **Prospect task in Unassigned:** TK3-8 now checks that it is listed (round-1 Question 2).

## New finding (in this diff)
**N1 (Nit): `visibleIds` stops silently at 2,000 rows.** `queries.ts:98-101`. With a record filter set, My Tasks only looks at the first 2,000 matching rows. Anything past that is left out of the pages and out of `total`, and there is no `totalCapped` flag, unlike Unassigned's count. A person with more than 2,000 tasks of one record type is unlikely, but the list would then be short with no sign of it. Fix: read 2,001 rows and return `totalCapped: true` past 2,000, as `countUnassigned` does. Bug class: silent truncation.

## Questions still open (for the Lead, not blocking)
* **Round-1 Question 1:** correct the wording of PF-29c's Done when line on Unassigned's access ("without `view.all` and `:assign` → 403").
* **Round-1 Question 3:** "Assigned by me" is still built as "made by me". It is raised in the PR body for the Lead to decide.

## Journey test
Not run: the PR is API only, with no screen until p4.

Reviewer: Approve 08efbe5ec4213a0bc052f4eb2a4e8acb2320665a

Verdict: Approve
