# Break report r2: PF-11c part 2 (closed firm's data purge, back end), 70e0524

Branch `claude/runtime-pf11c-purge`, PR #5609. Round 1: `claude-runtime-pf11c-purge.break-report.md` (Block f8f46e3).
Code tested: an exact `git archive` of 70e0524 extracted to the scratchpad. The shared working tree had uncommitted edits
from another session while I was testing (purge.ts adds "platform.accounts" to the required list), so I did not test it.
Database: my own scratch database `xr_brk_pf11cp` on 127.0.0.1:54329, built from every migration and dropped at the end.
RDS shape: `tools/rds-shape-check.sh 15421` on throwaway clusters, which the script removed itself. Port 4400 was never used.
Scripts: `/tmp/claude-0/s/054472972947/scratchpad/app_purge_r2.mts`, `r2_selfdelete.sql`; logs `rds-r2.log`, `r2-*.log`.

## Round 1 reproductions re-run

| # | Round 1 | Re-run at 70e0524 | Status |
|---|---|---|---|
| B1 | The migration failed on the RDS-shaped cluster | `rds-shape-check.sh`: all 21 lines PASS ("every migration applies from empty as that user"; the reader holds no CREATE on public afterwards) | Fixed |
| M1 | The 35-day check depended on the session time zone | 27 inserts, each 35 x 86 400 000 ms later (the app's `backupExpiresAt`), in 9 zones (UTC, America/Toronto, Europe/London, Australia/Lord_Howe, Pacific/Chatham, Asia/Kathmandu, America/St_Johns, Etc/GMT+12, Pacific/Kiritimati), on dates across the DST changes: all accepted. +1 h in Toronto: refused. Through the app: `2027-03-02 13:00-05` → `2027-04-06 14:00-04` accepted | Fixed |
| M2 | A live firm's own session wrote its deletion record | A direct insert by `xr_app` for a live firm is now refused ("written only for a closed (DELETED) firm"). **The guard can still be bypassed: see M2r below** | Partly fixed |
| m1 | A `changed` run leaves an unnamed copy of the kept rows, with no alert | Answered in the PR body (write-once copy, fresh key each retry). Accepted | Answered |
| m2 | The key check accepted `..` | `firms/<id>/../x` and `firms/<id>/x/..` are now refused. `%2e%2e` and `//` are still accepted, but S3 treats keys as opaque strings, so I do not count this as a finding | Fixed |
| m3 | The step and the contract checked different column names | Both now use `firm_id ?? firmId`, and a row with no firm stops the purge (tests 55/55 at 70e0524) | Fixed |

## New findings

### M2r Major: a firm's own session can still write its own deletion record by setting its firm to DELETED first, even inside one transaction
- What I did (`r2_selfdelete.sql`): `set role xr_app`, set `app.firm_id` to firm A, then:
  `begin; update platform_firm set status='DELETED' where id=A; insert into plat_firm_deletion (... firm A ...); update platform_firm set status='ACTIVE' where id=A; commit;`
- Expected: the firm session cannot change `platform_firm.status`, or at least the insert is refused.
- Actual: `UPDATE 1 / INSERT 0 1 / UPDATE 1 / COMMIT`. Firm A is ACTIVE and has a final deletion record. Through
  `xr_data`, `xr_app` holds UPDATE on `platform_firm`. Row security (`pf12_firm`) allows a firm to change its own row,
  and no trigger guards `status`. `\d platform_firm` shows only `0_pf12_firm_first`, `country_fixed` and `key_fixed`.
  The new trigger reads `status` as the inserting transaction sees it, so the firm's own uncommitted change satisfies it.
- A second way in: after the real close (status DELETED) and before the daily purge, firm A's own session inserts a record
  (`app_purge_r2.mts prewrite`). The purge then returns `{"state":"done"}`: the ledger keeps all 3 rows, nothing goes to
  the archive and no alert is raised. `platform_firm_first` checks only the session's firm, not its status, so a firm
  scope still works on a closed firm at the database level.
- Effect: the same as round 1 M2. When the firm is really closed, `runFirm` finds the record (`purge.ts:72`, `:113`),
  answers `done`, and the firm's live data is never purged. The record cannot be changed or deleted.
- Where: `prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql:38-46`, which checks only the status
  that the same session can write. Neither the platform_firm grants nor the platform_firm triggers protect `status`.

### M3 Major: PURGE_REQUIRED_MODULES does not name every module that holds a firm's live data, so the gate can let a firm be recorded as purged while that data stays
- What I did: `app_purge_r2.mts run default fill` registered purgers named `front-office`, `client-portal` and `case`
  next to `platform`, which is what part 2b plans to add.
- Expected (as stated at `purge.ts:43-46` and `:8-9`): "a firm is purged only once every module that holds a firm's live
  data has its purger registered".
- Actual: `{"state":"purged"}`. The final record is written and nothing is blocked. Two gaps:
  (a) `client-money` (`api/src/client-money/`, 21 `money_*` tables with `firm_id`, its own export module `"client-money"`)
  is not on the list, and neither are the `plat_*` modules that `platform-purger.ts:9-10` names (register, import, custom
  fields, tasks, files).
  (b) The name `platform` is already satisfied by today's partial platform purger, which by its own header
  (`platform-purger.ts:5-9`) leaves staff, offices, client accounts and the guarded tables to part 2b.
- Today the gate does block. Only `platform` registers, so a run gives `PF-11c.modules_missing` and nothing is removed
  (verified). Once part 2b registers the four names, the record (which cannot be undone) would be written while the firm's
  client-money rows and the remaining platform rows are still live. (b) is what the uncommitted edit in the shared tree
  addresses. (a) remains in that edit too.

## Fixes attacked that held
- Cross-firm insert: a firm A session inserting a record for firm B is refused by `0_pf12_firm_first` before the
  `xr_wall_reader` trigger runs (names sort `0_` before `1_`). The firm-B status read across the wall never runs, so the
  insert does not reveal whether firm B is DELETED.
- A direct insert for a live firm: refused (check_violation). UPDATE, DELETE and TRUNCATE: still refused.
- The trigger function is SECURITY DEFINER, owned by `xr_wall_reader`, with search_path pinned and EXECUTE revoked from
  PUBLIC. The CREATE grant on public is given and then revoked (rds-shape: "the reader holds no CREATE on public").
- 840 hours: the same instant in every zone tested, including half-hour, 45-minute and ±12/14 h offsets and DST days.
- PURGE_REQUIRED_MODULES: a missing name blocks with nothing removed and no record (`default`). A case-different name
  (`Case`) also blocks. An empty list purges, which is the old behaviour. The sweep path with the gate satisfied purges and
  writes one bypass line.
- A careless purger with no firm filter: firm B's rows were not touched (row security). Tests `check_pf11c_purge.ts`: 55/55 at 70e0524.

## Notes (not findings)
- The new trigger reads `platform_firm` without `FOR SHARE`. If a status change away from DELETED ever becomes legitimate,
  an insert could race it. No such path exists today.
- I left `xr_studio_pf11cp_5675` on 54329. It is not mine (another session's test database).

Verdict: Changes 70e052478dce15bd6be5099cf22004ce22a1cfbb
