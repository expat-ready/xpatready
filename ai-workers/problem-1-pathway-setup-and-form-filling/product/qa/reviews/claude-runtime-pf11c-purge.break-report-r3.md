# Break report r3: PF-11c part 2 (closed firm's data purge, back end), 3a2cdcf

Branch `claude/runtime-pf11c-purge`, PR #5609. Earlier rounds: `…break-report.md` (Block f8f46e3), `…break-report-r2.md` (Changes 70e0524: M2r, M3).
Code tested: an exact `git archive` of 3a2cdcf in the scratchpad (`wt3a/`). Diff attacked: 70e0524..3a2cdcf.
Databases: my own `xr_brk_pf11cp3` and `xr_brk_pf11cp3b` on 127.0.0.1:54329, built from every migration and dropped at the end.
RDS shape and rollback: throwaway clusters on 15431-15435 and 15441, removed. Port 4400 never used. No branch code changed, nothing committed.
Scripts and logs in `/tmp/claude-0/s/054472972947/scratchpad/`: `r3_setup.sql`, `r3_attacks.sql`, `r3/app.mts` (the r2 harness
moved to `keptTables`), `r3/app.log`, `r3/rb.sh`, `r3/rb.log`, `r3/rds.log`, `r3/suite.log`.

## Round 2 findings re-run

| # | Round 2 | At 3a2cdcf | Status |
|---|---|---|---|
| M2r | A firm's session: DELETED, then record, then ACTIVE in one transaction | Refused: "a firm with a deletion record stays DELETED". An upsert (`ON CONFLICT DO UPDATE SET status`) is refused too | Fixed for that path. **Re-created by 3 other paths, see M1 and M2** |
| M2r (b) | A record written before the purge gave a silent `done` | A bare record now gives `blocked PF-11c.record_without_purge` with an alert, on its own run and in the sweep (`blocked: 1`) | Fixed. **Bypassed by forging the line, see M1** |
| M3 | The required-modules list missed client money and the plat_* modules | Read from the catalogue. With production's `PURGE_KEPT_TABLES`, 180 tables are uncovered → `blocked PF-11c.tables_uncovered`, nothing removed. When every table is named → `purged` | Fixed (limits in m1, m2) |

## New findings

### M1 Major: the firm's own session forges the `firm.purged` line, so the purge answers `done`, silently, and the firm's data is never removed
- What I did (`app.mts forge fill`): firm A was closed by part 1's `FirmClosure`. Then, in firm A's scope as `xr_app` (the app's `Db`, `withFirm`), one
  transaction wrote `plat_firm_deletion` (allowed: A is DELETED) and the app's own `auditEvent.record` line
  `{ actor: "system:platform.firm.purge", action: "firm.purged", entity: "plat_firm_deletion", entityKey: <record id> }`. Then I ran `runFirm(A)` and `sweep()`.
- Expected: only the purge step can make a record "done". At least, a record the purge did not write is blocked and an alert is raised.
- Actual: `runFirm` gives `{"state":"done"}`. `sweep` gives `{"purged":0,"held":0,"blocked":0,"failed":0}`. No alert, no archive copy. The ledger keeps all 3 rows.
  The test passes every table as covered (`uncovered: 0`) so that only this check is tested. This is r2 M2r's second path, back with the same effect.
- Why: `audit_event` has no row security, and `xr_app` holds INSERT on it through `xr_data`. `aud_event_fill` checks only that the actor word is well formed,
  so any session can write a `system:platform.firm.purge` line for any firm (r3_attacks.sql T3b: firm F's scope wrote a line for firm C).
  `recorded()` (`purge.ts:155-160`) and the sweep (`purge.ts:199`) trust action + entity + entity key. A line forged the same way also satisfies
  part 1's `firm.closed` check, which was already in the code.
- Without the forged line (`app.mts prewrite fill`): the purge is `blocked PF-11c.record_without_purge` and alerted every day. It can never be
  cleared, because the record cannot be changed or deleted by any role. The firm's data stays until someone with owner rights steps in.
  The root cause is the same as round 1 M2: `xr_app` can still insert into `plat_firm_deletion` (`migration.sql:41`).

### M2 Major: a live firm with a final record, by two more paths around the new trigger
- (a) Two sessions (`r3_attacks` setup firm F, run with two `psql` sessions as `xr_app` in F's scope):
  1. Session 1 sets F to DELETED and commits.
  2. Session 2 runs `begin; update platform_firm set status='ACTIVE'` (no record exists yet, so the trigger passes), then `pg_sleep(3)` and `commit`.
  3. During that sleep, session 1 inserts the record and commits. The insert trigger reads the committed status, DELETED, without a lock.
  - Result: `F | ACTIVE | 1 record`.
  - Why: `plat_firm_deletion_final` (`migration.sql:41`) reads `platform_firm` without `FOR SHARE`. `platform_firm_stays_deleted` (`:50-56`) cannot see the other session's uncommitted record.
- (b) Delete and re-insert, one transaction, in firm A's scope:
  `update … DELETED; insert record; delete from platform_firm where id=A; insert into platform_firm (… 'ACTIVE')`.
  - Result: `COMMIT`, and A is ACTIVE with 1 record.
  - Why: the trigger is `BEFORE UPDATE OF status` only (`:68`). `xr_app` holds DELETE and INSERT on `platform_firm`, and `plat_firm_deletion.firm_id` has no foreign key.
  - Limit: this works for a firm with no rows that point at it (the RESTRICT foreign keys stop a firm that has staff). A fully purged firm also qualifies, so it can come back ACTIVE.
- Effect: the same as M2r. Combined with M1, the firm's later real close gives a silent `done`.

### m1 minor: the coverage check can pass while a firm's rows remain
- It is per table, and it only sees a column named exactly `firm_id` in `current_schema()` (`purge.ts:146-151`). Nothing checks after the purge that a named table holds no rows of the firm. Probes with the exact query:
  - A table whose firm column is `"firmId"` is not seen. Neither is one in another schema (`r3_other.ledger`), nor a materialized view (`r3_mv`).
  - In the schema today, `case_client_counter` holds a firm's rows by `firm_key` and has no `firm_id`.
  - 50 tables (the case side, `case_client` among them) have a nullable `firm_id`, and `demo.ts:629` deletes `case_client` rows with `firmId: null, firmKey`.
    A purger that names the table and deletes `where firm_id = X` passes the check and leaves those rows.
  - A purger that names a table but does not delete from it also passes. Rule 7 is a declaration only.
- It also fails open. With `search_path = ''` (or a `"$user"`-only path), `current_schema()` is NULL, the query returns 0 tables, and every firm counts as covered.
  - Through the app this is masked today: with `search_path = "$user"` set for `xr_app`, the legal-hold call fails first (`plat_legal_hold_active(uuid) does not exist`).
  - Suggested: name `'public'` in the query, and block when it finds no table.
- Held: a column that was dropped and re-added is counted once. Partitions are skipped and their parent is counted. The `case_lookup` and `extensions` schemas hold no table today.

### m2 minor: the coverage check can block for good, or block wrongly
- A table whose name has a capital letter (`"R3_Upper"`) is listed as uncovered. `TableName` (`ports/firm-purge.ts:47`, `^[a-z]…`) refuses it, so no purger can ever name it. Only a code change to `PURGE_KEPT_TABLES` unblocks it.
- An inheritance child (`create table r3_child () inherits (plat_task)`) is listed separately, although a `DELETE` on its parent already removes its rows.

### m3 minor: the new trigger lets a firm's own session lock its firm in DELETED for good (r3_attacks T4)
- What I did: in firm E's scope as `xr_app`: `update … set status='DELETED'; insert record; commit`.
- Then `xr_staff_bypass` ran `update … set status='ACTIVE'`.
- Result: refused, "stays DELETED". Before this commit, staff could undo a mistaken DELETED. Now only a database owner can.
- The cause is the same as M1 and M2: the firm's session can change its own `status` and can write its record.

## What held
- `check_pf11c_purge.ts` at 3a2cdcf: 58 passed, 0 failed (its database, pid 25450, removed itself).
- RDS shape: `prototype/` → `bash studio/tools/rds-shape-check.sh 15431`, 21 of 21 PASS, "all passed" (`r3/rds.log`). The new function is owned by `xr_wall_reader` and the reader holds no CREATE on public afterwards.
- rollback.sql on an RDS-shaped cluster, as the non-superuser `xr_admin`, with one firm recorded (`r3/rb.log`):
  - It runs: DROP TRIGGER, DROP FUNCTION x3, DROP TABLE, and the `_prisma_migrations` row is deleted. The trigger, the table and the three functions are gone.
  - `prisma migrate deploy` then re-applies cleanly, with the trigger back and the reader holding no CREATE.
- Updating other columns (`operating_name`) of a recorded firm is not affected. The upsert path is refused. `0_pf12_firm_first` still stops a cross-firm record insert.
- `localDate(PURGE_ZONE, …)` is used for the summary's expiry date and the held line's key. The suite's held-day lines pass.
- A record with its own real line → `done`, and the sweep skips it. A record without its line → blocked and alerted, on the run and in the sweep.

## Notes (not findings)
- `xr_studio_pf11cp_5675` and `xr_studio_pf11cp_31350` on 54329 are not mine. 31350 was created after my suite ended and has a live connection. I left both alone.
- In today's production every firm is blocked at `tables_uncovered` anyway, so M1 and M2 change the outcome from "blocked" to "done" or "unpurgeable".
  The record cannot be undone, which is why they are Major.

Verdict: Changes 3a2cdcf771ce3a93296c8212064d73fc1d76646a
