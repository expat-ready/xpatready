# Fresh review, round 2 (diff only, P-277): PR #4421, R1.75 part 2a

Diff reviewed: `git diff 66caad832d0ee6581aded136f33dcffa37fc04bf bdd82c1760b890811d43ce827bdcc434c8faad5e` (2104884 and bdd82c1). Nothing outside this diff is raised. Risky PR (permissions plus a migration): round 1 had one Important, and it is now fixed.

**0 Important, 1 Nit, 0 Pre-existing**

## Round-1 findings
| Finding | State at bdd82c1 |
|---|---|
| **I1** (the task hosts read the root pool inside the transaction) | **Fixed, root cause.** `TaskHost` now takes `db` (`platform/tasks/hosts.ts:22`), and `see` passes it on (`:51`). `hostsOf` (`service.ts:114-115`), `views` (`:123`) and `readable` (`:145`) pass their caller's `tx`. Both hosts, `visibilityOf(db, …)` and `caseScope(db, …)` read only on `db`; neither host injects `Db` any more. The one other `hosts.see` call is in `create` (`:180`), and it uses `this.deps.db` **before** the transaction, which is correct. No caller is left without its `db`. **Measured again with my round-1 probe** (N concurrent title edits on different tasks): firm 40 x 200 in 454 ms, fo_person 40 x 200 in 547 ms, case 40 x 200 in 453 ms. At 66caad8 the same runs gave 40 x 500 and 31 x 500. The new TK8 check (20 lead tasks plus 20 case tasks at once) would have failed at 66caad8. |
| Nit 1 (`agent/prospect:show`) | Fixed. `front-office/tasks-host.ts:15,32` now requires the read key as well as a view key. |
| Nit 2 (TK8 name, TK7 m1) | Fixed. TK8's check name no longer claims the order. TK7 m1 now also asserts that `xr_app` cannot call `plat_task_archive_once()`. |
| Nit 3 (deactivated owner) | Fixed. A new TK4 pair: a deactivated owner's lead gives 201 for the Owner (Unassigned); an active colleague's lead gives 404. |

## The breaker's fixes (bdd82c1)
* **M2 (merge chain).**
  * **Bounded:** the fetch loop stops after 5 steps and never asks again for an id it already holds. `chain()` stops at 6 entries. A cycle A→B→A therefore ends: `ids = {A, B}`, and the label takes the last element.
  * **Same rule:** visibility is still the lead or prospect rule. Only the person match widens, to any id on the chain, and the chain stays inside the firm (`firmScope`). The survivor's name is what the lead page itself shows, so nothing leaks.
  * **Test:** TK4 has the pass (the owner reads "Evelyn Sample · Lead …") and the fail (another view.own person gets 404).
* **m1 (a context must be the record's own case).**
  * `case-tasks-host.ts:42`: a case task needs either no context or CASE = that case.
  * `:61`: a client task's CASE context must be one of that client's cases that is in scope. A file-owner reader still passes, because `caseScopeWhere` includes the file owner.
  * **Test:** TK6 covers both pass and fail for the case and the client.
* **m2 (labels counted in characters).**
  * Prospect stage label: cut by code points.
  * Registry: `[...v.label].length <= 200`. Every host's label stays within 200 code points (name at most 150, " · ", stage at most 30, number; `cut(…, 200)`; client name at most 180 plus the code).
  * **Test:** TK4's astral-character name.
* **m3 (category needs a letter or digit).**
  * **Rule:** `Category` now uses the same `HAS_WORD` as `Title` (`service.ts:38`). It refuses only categories with no letter or digit in any script: punctuation only, emoji only, fillers.
  * **What still passes:** "Client request", "#1", and Chinese or Arabic words all keep passing. I see nothing it should keep that it now refuses.
  * **Migration agreement:** the wider `btrim` set (`\115F\1160\3164\FFA0\2800`) cannot refuse anything the service accepts. A value with a letter or digit always keeps at least one character after the trim, and JS `trim` already removed the ASCII and Unicode spaces at both ends.
  * **Editing the migration is safe:** it has not merged, so no shared database holds the earlier checksum.

## New finding in the diff
**Nit 1. A host query that throws now poisons the caller's transaction.** `platform/tasks/hosts.ts:51-60`. Bug class: swallowed error inside a transaction.
* `see` catches a host's error and treats the task as Restricted. On `tx`, though, PostgreSQL has already aborted the transaction, so the next statement fails and the change is a 500, not "Restricted".
* Round 3 named this trade-off (review-p1-r3.md N1: "a failing query on `tx` would abort the transaction").
* Today's host queries take only uuid ids from stored rows or validated input, so I found no way to trigger it.
* Fix, when convenient: fix the comment on `see` to match (a host error inside a change fails the change), or run each host in a savepoint.

## Checks run on bdd82c1
* `tests/check_tk4_task_hosts.ts`: 24 passed, 0 failed.
* Round-1 concurrency probe (scratchpad, not in the repo): all 200 at N=40 for firm, fo_person and case.

Fresh reviewer: Approve bdd82c1760b890811d43ce827bdcc434c8faad5e
