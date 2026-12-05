# Break report: CS-W3 parts 2 + 3 (R1.3, the walls between firms), round 1

**Breaker: Changes.** One Important finding (the demo reset is no longer all-or-nothing, and DW7's "another firm's rows survive" holds only because the test turns foreign keys off). One Nit. Everything else held.

* **Build under test:** `claude/kind-albattani-xyp993` at bed053bdc (base origin/main 8bfbfcf94). Code: `api/src/fill-case.ts`, `api/src/sample-case.ts`, `api/src/demo.ts`.
* **Copies used:** isolated copy `brk_csw3` on :4497 (`PLATFORM_IDENTITY=local`), walls from `tests/fixtures/csw3/csw3-spike-walls.sql`, then a restart. A second copy, `brk_csw3b` on :4498 with `PLATFORM_SAMPLE_SEED=off`, ran for one check. Both are stopped, and their databases dropped.
* **Cost:** live AI off, US$0.
* **Scope (P-26):** only what the PR builds. It adds no screen, so the screen attacks (keyboard, 1024 px, zoom, uploads, long text) do not apply.

## Findings

### F1 (Important): the reset deletes the Sample case side before its transaction, so a failed reset leaves half a demo. DW7 proves "survives" only with foreign keys off.
* **Where:** `api/src/demo.ts:564` (`await this.wipeCaseSide(workspaceId)` runs before `this.db.$transaction`) and `:615-626`. The test is `tests/check_csw3_firm_scope.ts:381-382`.
* **What I did, walls on:**
  1. Opened 2 sample-firm cases and 1 sample-solo case, and generated 9 copies.
  2. Added a case of a third firm (`brk-fixture`) in the same demo workspace, inserted as a restore would. Unlike DW7, it uses the real Visitor visa combination id, so the foreign keys are real when the reset deletes.
  3. Ran `POST /api/demo/reset` as user-A.
* **Expected:** the reset either succeeds or changes nothing. The "one transaction" promise is in the doc comment at `demo.ts:189`: "A failure in the reset part changes nothing (one transaction)". The other firm's case is untouched.
* **Actual:**
  * The reset answers **500**. The log shows `P2003`: `combination.deleteMany` (`demo.ts:577`) is blocked by the other firm's case (`runtime_case.combination_id` is `onDelete: Restrict`).
  * By then `wipeCaseSide` had already committed: **all Sample cases, their people, copies and clients were gone** (runtime_case had only BRK-other-firm left; party had 0 rows). The workspace, combinations and releases remained.
  * Every later reset fails the same way, until someone deletes the other firm's case by hand.
* **Walls off** (RLS disabled on the 7 case-side tables), same setup: **the same 500**, again with the Sample cases already deleted. On main, with the walls off, this reset succeeded, because it deleted every case in the workspace inside one transaction. This is a regression for the walls-off demo in this scenario.
* **DW7's own fixture,** walls off: I inserted the other firm's case with a combination id that does not exist, which is what DW7 does under `session_replication_role = replica`. The reset answers 201, and **the other firm's case and person are deleted** (the workspace delete, then `sweepOrphans`, `demo.ts:594`). So "must survive" does not hold with the walls off.
* **DW7 with the walls on:** the rows survive only as orphans of a deleted workspace (sweepOrphans runs with no firm and cannot see them).
* **In short:** DW7 passes because its fixture skips the foreign keys. A real other-firm case in the demo workspace either blocks the reset after the Sample side is gone, or is deleted.
* **Severity:** Important. Today only a restore or a fixture puts another firm's case in the demo workspace. But the lost atomicity applies to any failure of the main transaction, which used to leave nothing changed.

### F2 (Nit): the firm-less people line deletes nothing with the walls on
* **Where:** `api/src/demo.ts:570`, `tx.party.deleteMany({ where: { workspaceId, firmId: null } })`.
* **What I did, walls on:** inserted a party with `firm_id` null in each workspace, then reset.
* **Expected:** the comment says people with no firm "go here".
* **Actual:** reset answers 201, but the party is still there with its `workspace_id` pointing at the deleted workspace. The walls' policy (`firm_id = session firm`) never shows a null-firm row to a session without a firm, and sweepOrphans runs with no firm, so it cannot see the row either.
* **Severity:** Nit. Only rows from before CS-W2 are affected, and CS-W4's NOT NULL sweep closes it. The comment overstates what the line does.

## What held

**Two firms' copies queued at once (walls on).**
* I fired 9 generate requests in parallel: 3 each on two sample-firm cases (user-O) and one sample-solo case (user-S).
* All 9 were GENERATED.
* Each file is under `cases/<its own case id>` (9/9 paths match `case_id`), and there are 9 audit lines.
* No job ran in the other firm or read the other firm's case.

**Copies queued, then the case deleted (reset during jobs, walls on).**
* I queued 10 copies across both firms (1 RUNNING, 9 QUEUED) and reset at once.
* The reset answered 201.
* The 9 queued jobs each logged `form_copy_no_firm` and never started.
* The running one ended quietly. There was no `form_copy_failed` error, no server error, and no copy file left under the new workspace.

**Start-up recovery (walls on).**
* I queued 10 copies across both firms, then restarted the copy.
* The one that was RUNNING became FAILED ("Interrupted by a restart").
* The other 9 were GENERATED after the restart: 4 sample-firm and 5 sample-solo. Each ran in its own firm, with no request scope.

**Sample case under the walls.**
* `POST /api/demo/sample-case` as user-A answered 201 on the sample-firm firm: 4 people and 8 copies, all GENERATED.
* The same call as user-O or user-S answered 403.

**Reset racing a sample load.** I started a Sample case open and reset after 0.3, 1, 2.5, 5, 9, 14 and 20 s. Every time:
* the reset answered 201;
* the open then answered 404 "No such case.";
* 0 cases, people, clients and copies were left.

The race window between `wipeCaseSide` and the transaction never left a case behind in these runs.

**Reset to six and reset under the walls.**
* `POST /api/demo/reset-to-six` answered 201 in 21.7 s.
* The plain reset, with only Sample firms' rows present, emptied all cases with the walls on. That was spike cause 2, and it is fixed.

**Forged identity and firm (walls on).**
* user-O generating on the solo case, with a `firmId` in the body: 404.
* user-O with an `x-firm-id` header naming the solo firm: 404.
* user-O on their own case with the solo person's subject id: 404.
* Client user-P and author user-A generating: 403.
* Actor `nobody` and actor `USER-S` (wrong case): 401.
* Reset or reset-to-six as user-O, user-S or user-P: 403.
* Reading the solo firm's copy as user-O (`/runtime/form-copies/:id` and `/file`): 404, while user-S gets 200.

**No firm in the platform.** I checked whether the new `NO_CASE_FIRM` refusal could fail copies that used to work. With `PLATFORM_SAMPLE_SEED=off`, a case cannot even open (409 "...has no account on the platform yet..."), so it cannot.

# Round 2 (head 6b3d533b7, diff `1faf7e989e..6b3d533b7f` only): **Breaker: Approve.** F1 is fixed; three Nits, none blocks.
* **Copy:** `brk_csw3` on :4498 (`PLATFORM_IDENTITY=local`), walls from `csw3-spike-walls.sql`, configured checkpoint, one sample-firm and one sample-solo case. Stopped afterwards, and its database dropped. US$0.

## Findings
* **R2-N1 (Nit): a NULL inside the firms array makes the count 0.** `migration.sql:23`: `firm_id <> ALL(array[null, …])` is NULL for every row. As xr_app, with 1 other-firm case: `array[null,SF,SS]` gives 0 and `array[null]` gives 0 (null or `{}` give 3). `demo.ts:562` filters out falsy ids, so the reset cannot hit this today; `array_remove($2, null)` would close it.
* **R2-N2 (Nit): the count works for any workspace and any firm, for every xr_data member** (xr_app, xr_staff_bypass, xr_wall_reader). `fn(ws, null)` gives any workspace's total cases. `fn(ws, null) - fn(ws, [X])` gives firm X's cases, with X's id from `case_firm_id_of_key`. No row or id leaks, and only the demo-only 409 shows the count, to the author.
* **R2-N3 (Nit): race between the count (`demo.ts:563`, no lock or transaction) and the deletes.** I inserted another firm's case 20, 50, 100, 200 and 400 ms into a reset: 409, then 500, 500, 500 (the F1 state), then 201. The window is about 0.05–0.3 s. It is very unlikely: the app cannot create a non-Sample firm's case (a case's firm comes from `samples/firms.json`), so only an out-of-app write (restore or psql) in that window triggers it.

## What held (round 2)
* **F1 re-run, walls on** (another firm's case on the real Visitor visa combination): reset answered **409** in plain words. Before and after are identical (cases 3, people 5, clients 2, combinations 6, releases 7). With that case removed, the reset answered **201** and every Sample case, person and client was gone.
* **Reset to the six:** 409, nothing deleted. **Finished story:** 202, then status `failed` with the same words, nothing deleted. The claim is released afterwards (the next load got the normal "Structure already has names").
* **Function as xr_app:** an unknown or other workspace gives 0, a null workspace gives 0, and only an integer comes back. Refused: `SET ROLE xr_case_lookup` or `xr_data`, `CREATE SCHEMA`, `public.coalesce`, and `CREATE OR REPLACE` or `ALTER … SECURITY INVOKER` on the function. A temp `runtime_case` plus `pg_temp.count()` under `search_path = pg_temp, public` did not change the result, because the path is pinned and the table schema-qualified. PUBLIC has no EXECUTE.
* **`rollback.sql -1`** applied cleanly: function dropped, grant revoked, row deleted. With the code still deployed the reset then answers 500, the order the file states. Re-applying `migration.sql` twice is idempotent.
* **Wrong role:** user-O, user-S, user-P get 403; `nobody` gets 401, before the count. Reset, reset-to-six and finished-story each check `isDemoWorkspace()` before `wipe()`, so no non-demo path reaches the function.
