# Break report r4: PF-11c part 2 (closed firm's data purge, back end), 33be7de

Branch `claude/runtime-pf11c-purge`, PR #5609. Earlier rounds: `…break-report.md` (Block), `…-r2.md` (Changes), `…-r3.md` (Changes 3a2cdcf: M1, M2a, M2b, m1-m3).
Code tested: the working tree at 33be7debbd7946187c6f40fd0d64e66bea6ea565. Diff attacked: 3a2cdcf..33be7de (purge.ts, migration.sql, check_pf11c_purge.ts).
Database: my own isolated copy `r4brk_a` on :4497 (`tools/isolated.sh`, database `xr_studio_r4brk_a`), started and stopped in the same command for every run.
Port 4400 never used. No product code changed, nothing committed or pushed, no prisma generate.
Scripts and logs in `/tmp/claude-0/s/054472972947/scratchpad/r4brk/`: `run.sh` (start, run, stop), `app4.mts` + `app.sh` (the r3 harness
with the app's own `Db`, which is `xr_app` behind the walls), `race.sh`, `recon.sql`, `nulls.sql`, `rb.sh`, `suite.log`.

## Round 3 findings re-run
| # | Round 3 | At 33be7de | Status |
|---|---|---|---|
| M1 | Forged record + `firm.purged` line → silent `done` | "done" now also needs no row of the firm left. A forged pair with the rows still there is not `done`. But the same forged pair now stops the whole sweep, see **B1** | Fixed as stated. **New failure, B1** |
| M2a | Race: switch to ACTIVE vs the record | Under READ COMMITTED it holds in both orders (`race.sh … rc-record-first` → `DELETED records=1`, refused). Under REPEATABLE READ it does not, see **M1** | **Not fixed** |
| M2b | Delete the firm row and re-insert it | Refused in one READ COMMITTED transaction, as the suite shows. Under REPEATABLE READ it still works, see **M1** | Partly fixed |
| m1 | Coverage check: other schemas, `firm_key`, `search_path` | Every non-system schema is read, `firm_key` is read, and an empty catalogue blocks. Nullable `firm_id` rows: only `msg_template(_version)` hold NULLs, and those are platform rows (`nulls.sql`) | Fixed |
| m3 | A firm's session locks its own firm in DELETED | Unchanged: `xr_app` still has INSERT on `plat_firm_deletion`, and UPDATE on `platform_firm.status` | Open (not re-reported) |

## New findings

### B1 Blocker: the emptiness check reads two tables the app's roles cannot read, so the purge can never finish and one forged record stops the sweep for every firm
**Cause:** `leftRows` (`purge.ts:174-190`) runs `select … from <table>` on every firm table except the kept ones, as the caller's role.
`recon.sql` lists the firm tables these roles cannot read:
- `xr_app` holds no SELECT on `plat_data_request` or `plat_support_session`.
- Neither does `xr_staff_bypass`, the role the sweep's `asBypass` uses.

**(a) The sweep stops for every firm** (`run.sh 'app.sh prodforge'`, production `PURGE_KEPT_TABLES`):
1. Firm A is closed by part 1's `FirmClosure`.
2. In A's scope as `xr_app`, one transaction writes `plat_firm_deletion` and the app's own `auditEvent.record` `firm.purged` line. This is r3 M1's forge, which still works.
3. A second firm, B, is set to DELETED and waits for its purge.
4. Then `sweep()`, `runFirm(A)` and `runFirm(B)` run.
- Actual:
  - `sweep THREW: Raw query failed. Code: 42501. Message: permission denied for table plat_data_request`.
  - `runFirm(A) THREW` with the same error, not `blocked`, so A raises no alert.
  - B is never reached by the sweep, so B gets no purge and no alert. The only alert came from my direct `runFirm(B)`.
- Effect: any firm's own session can stop the daily purge, and its alerts, for every closed firm, every day.
  The record cannot be changed or deleted by any role, so this cannot be undone without the database owner.

**(b) The purge can never succeed** (`app.sh fillnamed`):
- Set-up: every firm table is covered. The two tables are named by a stand-in purger, as part 2b must do, instead of being kept.
- Result: `runFirm(A)` → `{"state":"blocked","rule":"PF-11c.purge_failed"}` on every run.
- The leftRows query throws inside the purge transaction, which rolls back. Nothing is ever recorded.
- The only way to pass is to put the two tables on the kept list. Their rows then stay for good, which is what rule 7 forbids.

**Why the suite misses it:** `check_pf11c_purge.ts:59` connects as superuser `xr_studio`, not as `Db`. Its `keptTables` (`:112`) holds every firm table except the test table and the platform purger's tables.
- So leftRows reads only those few tables, never as `xr_app`.
- `app.sh fill` (the suite's set-up through the real `Db`) → `purged`. That is the only set-up that passes.

### M1 Major: under REPEATABLE READ, a firm's own session still gets a live firm with a final record (r3 M2a, M2b)
Each case below: `race.sh <uuid> <case>`. The firm starts DELETED. Both sessions run `set role xr_app` with `app.firm_id` set to the firm.
| Case | Session 1 | Session 2 | Result |
|---|---|---|---|
| `rr-switch-late` | Inserts the record, autocommit | `begin isolation level repeatable read; select …; pg_sleep(3); update platform_firm set status='ACTIVE'; commit` | `ACTIVE records=1` |
| `rr-record-first` | `begin; insert record; pg_sleep(3); commit` | 1 s later: `begin isolation level repeatable read; update … 'ACTIVE'; commit`. The update waits on the FOR SHARE lock, then goes through | `ACTIVE records=1` |
| `rr-delete-reinsert` | As `rr-switch-late` | `begin isolation level repeatable read`, then delete the firm row and re-insert it ACTIVE | `ACTIVE records=1` |
| Control: `rc-record-first` | As `rr-record-first` | The same update in READ COMMITTED | Refused, "stays DELETED" |

- Why: `platform_firm_stays_deleted` (`migration.sql:53-66`) checks `EXISTS (… plat_firm_deletion …)` with the transaction's snapshot.
  - Under REPEATABLE READ, that snapshot was taken before the record committed.
  - A row only locked FOR SHARE by a committed transaction does not conflict with a later UPDATE or DELETE.
  - So the FOR SHARE lock in `plat_firm_deletion_final` (`:41-44`) protects one direction only: insert after the switch.
- Any role can choose its isolation level. The root cause is unchanged: `xr_app` may insert the record and change `status`.
- Effect: the same as r2 M2r. A live firm holds a final record. Its later real close goes to `record_without_purge` for good, or, with B1, stops the sweep.
- The suite's race check (`check_pf11c_purge.ts:283-295`) covers only READ COMMITTED, with the switch first.

### m1 minor: a row written for the firm after its purge leaves it blocked for good, and the row is never removed
- What I did (`app.sh fill`):
  1. A real purge → `purged`. The next sweep → `{"purged":0,…,"blocked":0}`, which is correct.
  2. A's session (`xr_app`, A's scope) inserts one row into the covered test table.
  3. `runFirm(A)`, `sweep()`, `runFirm(A)`.
- Actual:
  - Each run gives `blocked PF-11c.record_without_purge`, with an alert each time (3 alerts). The row stays.
  - `runFirm` never runs the purgers again once a record exists (`purge.ts:81-82, 91`).
  - Nothing can clear it: the record is final.
- The same happens to any late writer: a job, a webhook matched to the firm, or a concurrent insert into a table without a foreign key to `platform_firm`, committed after `leftRows` (`:137`) but before the purge commits.
- Suggested, not required: let an "unproven" record with rows left re-run the purgers. Or name this state in the alert.

### m2 minor: the suite's new checks cannot show B1 or M1
- The emptiness check is tested as superuser, with almost every table kept (`:112`), and with one partial purger on the test table (`:235-239`).
- The race check covers one isolation level and one order.
- A check through `Db` (`xr_app`), with the production kept list, would have failed.

## What held
- `check_pf11c_purge.ts` at 33be7de: 63 passed, 0 failed (`suite.log`). Its own database removed itself.
- The forged record + line with the rows still there is not `done`:
  - `runFirm` gives `blocked record_without_purge`.
  - A partial purger is stopped before the record (`rows_remain`), and nothing is recorded.
  - Both shown by the suite. Through `Db`, only when the two unreadable tables are kept.
- Real purge through `Db` (`app.sh fill`): `purged`, 10 rows, client sessions ended, a purge copy in the archive. Then the sweep skips the firm (`done`).
- READ COMMITTED races, both orders, are refused. Delete of a recorded firm's row, the upsert path and `UPDATE OF id` to a recorded id: refused.
- `platform_firm.key` cannot change (`platform_firm_key_fixed`), so the `firm_key` match cannot be dodged by renaming. No materialized views, and no ON DELETE SET NULL from tables without a firm column.
- The SECURITY DEFINER functions:
  - Owned by `xr_wall_reader`, with `search_path = pg_catalog, public, pg_temp` and EXECUTE revoked from PUBLIC. They take no arguments and run no dynamic SQL.
  - `xr_wall_reader` holds UPDATE on `platform_firm`, so FOR SHARE works.
  - Locally the reader inherits `xr_studio`, so it shows CREATE on public. That is the local shape and not this diff; r3 checked the RDS shape.
- rollback.sql (`rb.sh`):
  - Runs cleanly: DROP TRIGGER, DROP FUNCTION, DROP TABLE, DROP FUNCTION x2, and the migration row is deleted. Table, trigger and functions are gone.
  - `prisma migrate deploy` then re-applies, with the trigger back.

Verdict: Block 33be7debbd7946187c6f40fd0d64e66bea6ea565
