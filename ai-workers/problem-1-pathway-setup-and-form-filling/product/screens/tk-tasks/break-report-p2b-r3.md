# Break report: PR #4470 part 2b (PF-29c, the task queues and bulk actions), round 3 (last)

**Scope.** The diff `08efbe5ec..a49040a72`:
* My Tasks with a record filter (`hostType` or `hostId`) now reads page by page through a shared `scan`, and counts through `countVisible`.
* The read rule (`canRead`) no longer opens a lead's task on `:assign` alone.
* Page links (cursors) accept UTC years 1999-2101.
* Bulk returns `changedIds`.

**Harness.** As before: round 2's script plus two new attacks (below), all through HTTP on a scratch database, dropped at the end. Nothing is committed.

## Round-2 findings, re-tested
| Round 2 | Now | Evidence |
|---|---|---|
| r2-M1: a record filter silently drops every task after the first 2,000 | **Fixed** | One officer, 2,600 firm tasks. `?hostType=firm` gives `total: 2000` with `totalCapped: true`, and reading every page gives all 2,600 (27 pages of 100). It answers in 29-30 ms; unfiltered is 18-31 ms. |
| r2-m1: assign-only can read a lead's task | **Fixed** | As the assign-only Case Manager, an unassigned lead task gives 404 on GET and 404 on bulk reassign. |
| r2-m2: the server's own next link refused near 2000 and 2100 | **Fixed** | Paging past a task due 2100-12-31 23:59 Toronto works (200), and so does paging past one due 2000-01-01 00:00 Tokyo. Cursors dated 1998-12-31 and 2102-01-01 give 422; 1999-01-01 and 2101-12-31 give 200. The same holds on the filtered path. |
| r2-m3: bulk answers `changed: N` with an empty `items` list | **Fixed** | Bulk reassign by the assign-only person: `changed: 2`, `changedIds` lists 2, `items` 0 (they can no longer read those tasks, as documented). |
| r2-m4: cancel, then reopen gives 404 | **Kept with a reason** (AG-13-62 lists open tasks only) | Accepted: it is a rule choice, not a defect. |
| r1-m3 remainder: an empty page with a next link | **Kept with a reason** | Still: 10,000 hidden unassigned rows plus one visible task give an empty first page, `total: 0`, `totalCapped`, and a next link. Reaching the task takes 6 pages (5 empty), at 167-189 ms. Accepted as documented; the p4 screen must say "keep looking". |

## New attacks this round
* **The filtered My Tasks list over hidden records.** One officer with 2,600 of their own tasks on cases they cannot see (Restricted).
  * `?hostType=case` gives 0 items, `total: 0`, `totalCapped`, and a next link, in 102-112 ms.
  * It never confirms the record type, and it stays inside the budget.
  * The unfiltered list still shows all 2,601 tasks as Restricted. This is correct under AG-13-67 (Restricted rows show no host name, type or link).
* **Cursor edges on both paths** (filtered and unfiltered): as in the table above.

## Findings
None at Blocker, Major or Minor.

One harmless nit (not a finding): when the last page holds exactly the page size, the filtered list can end with one empty page. `scan` is only sure the list has ended after a short batch.

## What held (re-run of round 2)
* **The assign-only person.**
  * Allowed (200): open and IN_PROGRESS unassigned tasks.
  * Refused (404): closed, cancelled, assigned-to-others, hidden-record and lead tasks, in single reads and in bulk.
  * Unassigned lists exactly the readable set.
  * A late edit after someone else assigned the task gives 404.
* **Reschedule.** A reschedule that changes nothing gives `changed: 0`.
* **Bulk timing.** Bulk completed 200 case-record tasks in 0.75 s under the 12 s `FIRM_TX` transaction limit.
* **Scale.** Owner's Unassigned at limit 100 with 10,000 rows answers in 51-68 ms. A random `hostId` gives `total: 0`.

Verdict: Approve
