# Review: PR #4470, R1.75 part 2b (PF-29c: task queues and bulk actions, API only), round 1

Reviewed head: `b333057ee1a6db606a2388677771efa142b12013` (branch `claude/clever-einstein-4h81vu`). Rules used: root `REVIEW.md` (round 1, full review); PF-29c spec (`task-spec.py PF-29c`); the shape's p2 row (`shape-r175.md`); concept BR-1, BR-2, BR-4, BR-8, BR-11, BR-12; P-806. The PR body as written is `pr-4470-body-p2b.md`. **Risky PR (REVIEW §5):** it decides who can see and change tasks, so every Important has to be fixed, or resolved with a one-line reason, before Approve.

**3 Important, 2 Nit, 1 Pre-existing**

## What I ran
* `tsx tests/check_tk3_task_queues.ts`: **24 passed, 0 failed** (exit 0, about 10 s on this container's PostgreSQL 18).
* A throwaway probe that reused TK3's setup and ran against its own scratch database. It is deleted and not committed. Results:
  * A Case Manager with `view.all` removed, so holding `:assign` only, sees an unassigned firm task in `GET …/unassigned`. Then `GET …/:id` gives **404**, bulk `reassign` gives **404** ("1 task could not be found") and `take` gives **404**. (I1, P1)
  * The officer's Restricted case task comes back for `GET …/mine?hostType=case` and for `?hostId=<that case>`, but not for `?hostType=firm`. (I2)
  * A cursor of `{"d":"0000-01-01T00:00:00Z", …}` or `{"d":"-000001-01-01T00:00:00Z", …}` makes **both `mine` and `unassigned` return 500**. (I3)
  * Bulk on 200 real tasks: `complete` 878 ms, `reprioritise` 820 ms, `reschedule` 808 ms, all 200 OK with 200 changed. Bad input gives 400 or 422: a broken cursor, `limit=0`, an unknown status, an empty window, a hostId that is not a uuid, an unknown action, `reassign` with no assignee, 201 ids (duplicates included) gives 400, and assigning to another firm's person gives 422.

## Findings

**I1 (Important): bulk refuses the Unassigned tasks it exists to act on, for an `:assign` holder without `view.all`.** `api/src/platform/tasks/bulk.ts:237`. Bug class: the read rule does not match the list it serves (missing grant path).
`unseen` counts a task as readable only when it is mine, or when its host is visible and I hold `KEY.all`. The new Unassigned gate (`queries.ts:86`) opens on `view.all` **or** `:assign`, and lists the task (AG-13-62: "visible to holders of `agent/task:view.all` and to holders of `agent/task:assign` … with single and bulk assignment"; AG-13-67 (b): "An **unassigned** task is visible to holders of `view.all` and of `:assign`"). Result: such a person sees the row, picks it, and bulk reassign answers "could not be found" (probe above). TK3-3 proves that the 200 status comes back but never acts on what is listed.
Fix: make one predicate for "readable", and use it in bulk's `unseen`. It is `mine(r) || (host && (has(KEY.all) || (r.assigneeStaffId === null && has(KEY.assign))))`. Add a TK3-3 line where the assign-only Case Manager bulk-reassigns a listed task and gets 200, with a fail case: an assigned task of someone else's still gives 404.

**I2 (Important): My Tasks' host filters reveal a Restricted task's host type and confirm its host.** `api/src/platform/tasks/queries.ts:56-57`, used by `mine()` at `:73`. Bug class: a filter leaks a hidden field (AG-13-67 (c)).
`view()` blanks `hostType` and `context` for a Restricted task (`service.ts:133-136`: "no host name, page, type or context"). But `?hostType=case` lists the task and `?hostType=firm` does not. `?hostId=<case id>` lists it, so the filter answers "is my hidden task on case X". AG-13-67 (c) says the parent is shown only as "restricted", with no name, number, status or link, and "Nothing else of the parent is shown through the task".
Fix: when `hostType` or `hostId` is set, keep only rows whose host the reader can see. Read in batches as `unassigned()` does, and count `total` over the same rule. A Restricted task then appears only in unfiltered lists. Add a TK3-4 line where `?hostType=case` and `?hostId=<hidden case>` do not list the Restricted task, with a pass case: the unfiltered list does.

**I3 (Important): a hand-edited cursor gives a 500.** `api/src/platform/tasks/queries.ts:27`. Bug class: input not checked, so the server crashes.
The cursor accepts any string that `Date.parse` reads. Year 0 or a negative year gets through, and PostgreSQL then rejects the query: 500 on `mine` and `unassigned` (probe above). The caller asked for "anything that would 500".
Fix: limit `c.d` to the range `DueDate` already uses (years 2000-2100), or at least years 1-9999, and answer 422 "A page link from this list" otherwise. Add a one-line check in TK3-7.

**N1 (Nit): both zone lookups always run.** `api/src/platform/tasks/service.ts:168`, `readerZone`. The array literal awaits the office lookup and the firm lookup before the loop starts, so every queue read pays for both even when the office zone answers. Use two `if`s in order. Bug class: wasted read.

**N2 (Nit): bulk relies on Prisma's default 5 s transaction limit.** `api/src/platform/tasks/bulk.ts:230`. Up to 200 × (update, re-read, audit) runs one statement after another in a single interactive transaction on the default 5 s timeout. That took about 0.85 s here, but a slow CI runner or a busy firm turns a timeout into a 500. Name a timeout, as `FIRM_TX` (`identity/session/firm-lock.ts:20`) or `submission.ts:196` do. Bug class: unbounded transaction time.

**P1 (Pre-existing): the single-task path has the same gap as I1.** `api/src/platform/tasks/service.ts:147` (`readable`), and the same rule in `views()` at `:128`. These are p1 code. An `:assign` holder without `view.all` gets 404 on `GET :id`, `take` and `assign` for an unassigned task they can see in the Unassigned list. Bug class: missing grant path. Logged here, not for this PR. If I1's shared predicate lands, the Lead can decide whether `readable` adopts it here or in part 2c.

## Done when lines (PF-29c), checked against the tests
| Line | Test | Proved? |
|---|---|---|
| 23:30 is Today at 23:00, Overdue at 00:01 | TK3-1 (and the window filter) | Yes |
| DST order | TK3-2 (fall-back order, and the 25-hour Sunday) | Yes |
| Case Manager without `view.all` → 403 | TK3-3 (without both → 403; `:assign` only → 200) | Yes, for the "or" rule (Question 1) |
| Restricted to the assignee, absent for another person | TK3-4 | Yes (I2 is a gap the test does not cover) |
| one other-firm id → all refused, nothing changed | TK3-5 | Yes |
| 201 ids → 400 | TK3-6 | Yes |
| 10,000 tasks, first page < 300 ms, index in EXPLAIN | TK3-7 (plus every page read once) | Yes |

Looked at and found sound:
* **Keyset paging.** `after()` at `queries.ts:46-50` is correct for `due asc nulls last, id`, and the null-due branch is correct too. `dueAt` is only written through Prisma (millisecond precision), so equality on the cursor holds.
* **The Unassigned batch loop's `next`.** Stopping at the page limit, running out of rows, and hitting the five-round limit all give the right `next`.
* **Window edges.** They come from calendar midnights (`windows.ts:164`), so a 23- or 25-hour day keeps its real end. On a Sunday "This week" is empty, by design.
* **Bulk locking.** `for update`, ordered by id and limited to the firm (`bulk.ts:231`). The checks run in the order 404 → 403 → 409 before any write, there is one audit line per changed task, and the soft archive applies only to a closed task.
* **Each action's own rule (BR-8).** Bulk matches `assign`, `complete`, `edit` and `cancel` in `service.ts`.
* **The badge's case count.** It is limited to `caseScopeWhere` (which carries `firmId`) and gives `null` without the key (P-806 (2), BR-12).
* **Home.** Its tiers, the cap of 20 and the total match BR-11.

## Questions (left-out work and the builder's two questions)
1. **Unassigned's gate: I agree with "or".** AG-13-62, AG-13-67 (b) and concept BR-4 all say `view.all` **or** `:assign`. The row's "a Case Manager without `:view.all` → 403" is shorthand that contradicts the requirement (AGENTS rule 2: requirements first). Recommend the Lead corrects PF-29c's Done when line to "without `view.all` and `:assign` → 403".
2. **The split into part 2c: I agree.** PF-29c stands alone, and the items moved out are separate pieces of the shape's p2 row: `CaseTask` items (P-806 (1)), the notice, `Idempotency-Key` with its migration, N2-N4, and #4421's carried items. One shape line is not covered in this PR and is not listed for 2c: "**a prospect task is** [in Unassigned]". TK3-8 checks a plain firm task instead. Recommend adding it to 2c's list, or to TK3-8 now.
3. **"Assigned by me" means the maker here, not the assigner.** `queries.ts:72` filters on `createdBy`. So a task someone else made, which I later assign or reassign (`assignedBy` = me), never shows under "by me". Concept BR-1's browser test reads "a task I assigned is under 'Assigned by me'". Recommend the Lead says which is meant. Using `assignedBy` would also widen the "mine" visibility rule (AG-13-67 (b) names "assignee or creator"), so if it changes it belongs in a row of its own, not this PR.
4. P1's fix: in this PR alongside I1, or in 2c (the Lead's call).

## Journey test
Not run: this is API only, and there is no screen until p4. No journey score for this check. The queues' path is exercised through the routes in TK3 and in the probe above.

Reviewer: Changes b333057ee1a6db606a2388677771efa142b12013

Verdict: Changes
