# Review: claude/runtime-pf11c-purge (PF-11c part 2, firm purge after closure + QA-801), round 1

Reviewer: independent reviewer, round 1, on head `f8f46e37c55c332822e3634cb3ff129485cae392` (`git diff origin/main...f8f46e3`, 16 files).
Since then the branch has one more commit, `5ed84357cb`. It changes only the PR body (`qa/reviews/claude-runtime-pf11c-purge.pr-body.md`), so the code reviewed here is the same at both commits.
Risky PR (REVIEW.md §5): it adds a database migration and a new shared contract (port).

**Summary: 3 Important, 3 Nit, 0 Pre-existing.**

The purge step is careful and mostly right:
- It checks for a legal hold before anything else.
- It copies the floored rows (rows a minimum keep period must keep) to the write-once archive and reads them back byte for byte before anything is deleted.
- Inside the transaction it locks the firm row and re-checks the status, the deletion record, the hold and the floored rows.
- Any purger failure rolls the whole purge back.
- The deletion record is unique per firm, and a database trigger stops it from being changed, deleted or truncated.

Three things block Approve:
1. The deletion record is written once and is final, so a firm purged before the other modules have purgers keeps their data for good.
2. The database check on the 35-day backup date gives a different answer depending on the session's time zone.
3. The contract case that should prove "kept rows are this firm's only" can never fail.

## What I ran
- `run-suites.sh --only "check_pf11c_purge.ts check_pf11c_close.ts"` at f8f46e3: **46/46 and 48/48, both PASS**.
- Journey j_105 on an isolated copy, runtime port 4436 (never :4400): **23/24**.
  - All four W2 lines PASS. They now drive PF-21d's real erasure path: the Platform Owner approves (200), the daily erasure job runs, the request ends HELD with "front-office: KEPT — money records (7 years) 1, activity log lines (7 years) 1", and both rows stay.
  - The one FAIL is W5's "missing" line: no write-once archive on a copy (CLOSURE_ARCHIVE is unset), the same reason as on main.
  - **Journey score: 8/10.** W2 is now real and passes. W5 still cannot close or purge a firm end to end on a copy, so the user-visible journey for this row stays untested. That is not this PR's fault.
- On a scratch database (migrated, then dropped), as the app's real database role `xr_app` with row-level security on (RLS, PF-12's firm wall):
  - A firm session can delete every table on `PLATFORM_PURGE_TABLES`, `select … for update` the firm row, update `platform_client_account.sessions_ended_at` and insert `plat_firm_deletion`.
  - A `delete` aimed at firm B's row deleted nothing.
  - No foreign key points into any of the nine tables, and none of them has a trigger that runs on delete.
  - So the narrowed table list is safe.

## Findings

### 1. Important: the deletion record is final, so modules that register later never purge an already-recorded firm
- **Where:** `api/src/platform/firm-closure/purge.ts:64`, `:104`, `:166-167`, `:117`, `:119`; `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:18`, `:35-43`.
- **Bug class:** premature completion record.
- **What happens:**
  - The sweep skips any firm that has a `plat_firm_deletion` row.
  - That row is unique per firm and can never be changed or deleted.
  - This PR registers only `platformPurger`. Part 2b (front office, client portal, case side, platform_staff, platform_office, platform_client_account, the tables with guard triggers) is still to come.
  - So a firm purged before part 2b lands keeps all those rows for good. No later run reaches them, and the record cannot be corrected.
  - Meanwhile the `firm.purged` line says "The closed firm's live data was deleted, module by module" (`purge.ts:119`), and the record claims the deletion happened. Both are false for most of the firm's data (people, cases, client accounts). This misstates an SA-2-21 deletion to the firm.
- **Reachability:** none in production today. `fullExport: null` and CLOSURE_ARCHIVE is unset, so part 1 closes no firm. But the first environment that wires an archive and a full export before part 2b closes and purges firms with this gap.
- **Fix (one of):**
  - (a) A fixed list of the modules a purge needs. The purge returns blocked `PF-11c.modules_missing` until every one has registered. The suite passes its own list, and a pass/fail line covers it.
  - (b) Make the record follow the modules: re-run a recorded firm for any registered module not in `modules_purged`. This needs an "added modules" row, not an update of the final record.

  Or resolve it with a one-line reason that the tech lead accepts, plus a register row: "no archive or full export is wired before part 2b merges".

### 2. Important: the 35-day backup check depends on the session's time zone
- **Where:** `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:28` (`"backup_expires_at" = "deleted_at" + interval '35 days'`).
- **Bug class:** time-zone-dependent constraint.
- **What happens:**
  - For `timestamptz`, `+ interval '35 days'` counts calendar days in the session's TimeZone.
  - The code writes exactly 35 × 86,400,000 ms (`purge.ts:41`).
  - The app's pool forces UTC, so the app's own inserts pass.
  - The cluster's default here is America/Toronto, so any other session (psql, a backfill, a dump restored into this cluster) rejects a record whose 35 days cross a daylight-saving change.
- **Reproduced:** with `set timezone='America/Toronto'`, inserting `deleted_at = 2026-10-15T12:00Z`, `backup_expires_at = deleted_at + 840 hours` gives `violates check constraint "plat_firm_deletion_facts"`.
- **Why it matters:** this table is a legal record that must survive backup and restore.
- **Fix:** use `interval '840 hours'` in the check, which means the same in every zone. Add a fail line that inserts across a daylight-saving change in a Toronto session.

### 3. Important: the contract case "kept answers only rows of that firm" can never fail
- **Where:** `ports/contracts/firm-purge-port.contract.ts:75`. The same guard in `purge.ts:135-136` has no test either.
- **Bug class:** test proves nothing.
- **What happens:**
  - The case filters on `r.firmId`.
  - Every real `kept()` returns rows as `to_jsonb(x)`, whose key is `firm_id` (both `platformPurger` and the suite's test module do).
  - So a purger whose `kept()` returned firm B's rows still passes `purgerCases`.
- **Why it matters:** `purgerCases` is the shared contract that part 2b's module purgers will be proved by. Rule 3 (`ports/firm-purge.ts:9-11`) is what keeps another firm's rows out of this firm's 7-year write-once copy.
- **Fix:**
  - Check `firm_id ?? firmId` in the case.
  - Add a fail line: a purger whose `kept()` returns the other firm's row must fail the case.
  - Add a purge-step line: such a purger leaves the purge blocked `PF-11c.kept_failed`, with nothing written to the archive and nothing deleted.

### 4. Nit: the suite never runs under the firm wall
- **Where:** `tests/check_pf11c_purge.ts:57`.
- **Bug class:** test runs as superuser.
- **What happens:** the suite's client connects as `xr_studio`, which is a superuser with BYPASSRLS. So "the purgers run under PF-12's firm wall" in the PR body is never exercised; "firm B untouched" is proven only by the WHERE clauses. I checked the wall by hand as `xr_app` (above) and it holds.
- **Fix:** run the purge once through `walledPool` (or `set local role xr_app` in its transaction) so that a missing grant or wall is caught.

### 5. Nit: a stale or failed purge goes unreported and leaves an extra locked copy each day
- **Where:** `purge.ts:103`, `:107`, `:124-126`, `:175`.
- **Bug class:** silent retry loop.
- **What happens:**
  - A `changed` result is neither counted in the sweep's result nor alerted.
  - A purge that fails after the floored copy is written leaves a new 7-year write-once copy every day it retries.
- **Fix:** count `changed` in the sweep's result (and alert on it after N days), and note the extra-copies behaviour in the module card.

### 6. Nit: the client portal sessions end at the purge, while the plan said with the staff ones
- **Where:** `purge.ts:108`.
- **Bug class:** plan and code disagree.
- **What happens:** plan step 3 said the client portal's sessions end "with the staff ones" (at the close). The code ends them at the purge, so under a long legal hold they stay open until the hold is released. Client sign-in already refuses a DELETED firm, so the risk is small.
- **Fix:** state this in the module card, or move the update into part 1's close transaction.

## Done-when lines against the tests
| Done-when line | Proved by | Pass and fail? |
|---|---|---|
| A legal hold stops the purge: nothing removed, the clock paused, the purge resumes when released | `check_pf11c_purge.ts:180-185`, `:206` | Yes |
| Every registered module's rows gone; the deletion record written with the backup-expiry date | `:207`, `:212-214` | Yes; the record check `:236-240` |
| A floored class's rows are in the archive and not in the live database | `:217-219`; archive-first fails `:187-196` | Yes (the cross-firm guard is untested, finding 3) |
| The firm's audit lines all remain and its chain still verifies | `:228-231` | Yes |
| A test module registers and is purged | `:74-86`, `:118-122`, `:207` | Yes |
| Firm B is untouched | `:219`, `:235`; `purgerCases` | Yes, by WHERE only (finding 4) |
| A second run the same day does nothing | `:244-251` | Yes (the sweep is only shown finding nothing; its positive path is not exercised) |
| j_105 W2 drives the real erasure path (QA-801) | j_105 W2, 4/4 PASS on :4436 | Yes |
| `check_pf11c_close.ts` stays green | 48/48 | Yes |

Rollback (`rollback.sql`) is in the right order and drops the helper function. The firm-first trigger, the forced wall and the write-once trigger (owned by `xr_wall_reader`, search_path pinned) follow PF-12's pattern.

## Questions (work this PR leaves out, P-582)
- **Part 2b, stated honestly** in `platform-purger.ts:187-197` and in the PR's question to the tech lead. It still needs a backlog row, and that row should carry finding 1's condition. Part 2b covers:
  - every other module's purger: front office, client portal, case side;
  - `platform_staff`, `platform_office`, `platform_client_account` (restricted foreign keys);
  - the tables whose own triggers refuse a delete: web address, terms, support, storage mark, limit and subscription changes, person exports;
  - the staff-only tables;
  - the platform's floored `our_billing` class.
- PF-27's closed-lock clock, which part 1 named as coming with part 2, is not here.
- The sweep's own purge path (bypass listing, then `withFirm`, then purged) has no test of its own. Only its "nothing to do" path is tested.

Verdict: Changes f8f46e37c55c332822e3634cb3ff129485cae392
