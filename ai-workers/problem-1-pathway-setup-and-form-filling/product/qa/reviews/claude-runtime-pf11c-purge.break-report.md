# Break report: claude/runtime-pf11c-purge (PF-11c part 2, firm purge; R1.105)

Head f8f46e37c55c332822e3634cb3ff129485cae392. Back-end only. Scratch database `xr_brk_pf11cp` on 127.0.0.1:54329, built from every migration with psql, now dropped. Scripts are in /tmp/claude-0/s/054472972947/scratchpad (`app_purge.mts`, `roles.sql`, `rds.sh`). The purge was run through the real `Db` (xr_app, `WalledPool`, `wallUnscopedQueries()`), not through the superuser client the branch's own check uses. The branch's own `tests/check_pf11c_purge.ts` passes: 46 passed, 0 failed.

## Findings

### B1 Blocker: the migration fails on the RDS-shaped cluster (production shape), so the deploy stops
- Steps: `PGBIN=/usr/lib/postgresql/18/bin bash prototype/studio/tools/rds-shape-check.sh 15461`. The migrating user is a non-superuser with CREATEROLE and BYPASSRLS.
- Expected: `PASS every migration applies from empty as that user`.
- Actual: `FAIL ... got [0], want [1]`. With the full output: `Applying migration 20261207060000_shared__pf11c_firm_deletion`, `Error: P3018`, `Database error code: 42501`, `ERROR: permission denied for schema public`.
- Cause: `migration.sql:40` runs `ALTER FUNCTION plat_firm_deletion_final() OWNER TO xr_wall_reader` but does not wrap it in the PF-8b F4 pair `GRANT CREATE ON SCHEMA public TO xr_wall_reader; … REVOKE CREATE …`. Each of the 16 other December migrations that hand a function to the reader has that pair (for example `20261205223000_shared__pf117_account_manager`); this one has 0.
- Effect: `prisma migrate deploy` stops at P3018 on staging and production. No later migration can apply until someone recovers it by hand.

### M1 Major: the 35-day check depends on the session time zone, so a correct record fails its own check outside UTC (a restore loses records)
- Steps:
  1. Run the purge through the app (UTC session) at a fake 2027-03-02T18:00Z.
  2. The record holds `deleted_at 2027-03-02 13:00-05` and `backup_expires_at 2027-04-06 14:00-04`. That is exactly 35×24 h, and it crosses the start of daylight saving time on 14 March.
  3. `COPY` the row (UTC text) into `create table restore_probe (like plat_firm_deletion including constraints)`, first in the cluster's default session zone, `America/Toronto` (`show timezone` on the 54329 cluster), then again with `SET timezone='UTC'`.
- Expected: the record loads in any session.
- Actual: under Toronto, `ERROR: new row … violates check constraint "plat_firm_deletion_facts"`. Under UTC, `COPY 1`.
- Cause: `migration.sql:27`, `"backup_expires_at" = "deleted_at" + interval '35 days'`. Adding timestamptz and interval is calendar arithmetic in the session zone, while the code adds 35×86 400 000 ms (`purge.ts:186`).
- Effect: `pg_dump` sets no time zone, so a restore or a `\copy` in a non-UTC session refuses the whole table's data. That loses every deletion record SA-2-21 says must be kept, and the sweep would then purge those firms again. About 1 record in 5, those whose 35 days span a clock change, also fails any later re-check, such as a migration that rewrites the table. A fixed span such as `interval '840 hours'` does not depend on the zone.

### M2 Major: a firm's own session (xr_app) can write its firm's deletion record while the firm is live, which silently stops that firm's purge for good
- Steps:
  1. As xr_app, `set_config('app.firm_id', <firm B, ACTIVE>)`.
  2. `insert into plat_firm_deletion values (gen_random_uuid(), <B>, now(), '{firms/<B>/closure-fake}', '{}', '{}', now()+interval '35 days')`.
- Expected: refused. Only the purge step, for a DELETED firm, should write this record.
- Actual: `INSERT 0 1`. End to end (`app_purge.mts prewrite`): firm A is closed by part 1, then a record is pre-written in A's own scope through the app's `Db`. `runFirm(A)` returns `{"state":"done"}`, A's ledger keeps all 3 rows, and no alert is raised. The sweep's done-set (`purge.ts:311`) also skips A from then on.
- The record cannot be removed afterwards (the write-once trigger refuses UPDATE and DELETE, and TRUNCATE has no grant), so the firm's live data is never deleted. Nothing in the record is checked against reality: the firm's status (it may be ACTIVE), the actor, or whether the archive keys exist.
- Cause: `migration.sql:31-33`. The only insert guards are the wall, `platform_firm_first` and the facts CHECK, and default privileges give xr_data INSERT. Suggested guard: an insert trigger, owned by the reader, that requires `platform_firm.status = 'DELETED'`.

### m1 Minor: a "changed" run leaves an orphan copy of the floored rows in the archive, with no alert
- Steps: `app_purge.mts stale` uses an archive whose `put` adds a money row after writing. The run gives `{"state":"changed"}` and 0 alerts. The next run purges.
- Actual: two `firms/<A>/purge-*.jsonl` copies, each kept 7 years. Only one is named in `archive_keys`. A crash between the archive write and the transaction gives the same result.
- `purge.ts:248,252` return "changed" without `blocked()`, and `sweep()` counts it nowhere (`purge.ts:320`). A firm whose floored rows keep changing stalls every day, silently.

### m2 Minor: the DB key check accepts path traversal
- Steps: `insert … archive_keys '{firms/<C>/../<D>/closure-x}'` for firm C.
- Actual: `INSERT 0 1`. `plat_firm_deletion_keys_ok` (`migration.sql:19-20`) uses `LIKE 'firms/<id>/%'`, so another firm's key passes it. Today the code builds keys only through `purgeKeyOf` and the closure key.

### m3 Minor: the step and the contract check different column names for another firm's kept rows
- `purge.ts:280` checks `r.firm_id`, but `firm-purge-port.contract.ts:412` checks `r.firmId`.
- So the contract case is vacuous for the platform purger's `to_jsonb` rows, and the step's check is vacuous for camelCase Prisma rows. The firm wall still stops the actual leak (see H1).

## What held
- H1 Firm isolation as xr_app. A "careless" purger, `delete from <ledger> where kind='note'` with no firm filter, run through the real `Db` in firm A's scope, removed none of firm B's rows (B notes 1 → 1). Running `platformPurger` the same way left B's settings untouched.
- H2 The record's wall. xr_app as firm B sees 0 of A's records and cannot insert one for A (`platform_firm_first`). UPDATE and DELETE are refused ("written once") as the firm itself and as `xr_staff_bypass`. TRUNCATE gives `permission denied`. `ALTER … DISABLE TRIGGER` gives `must be owner`. With no firm set, 0 rows are visible.
- H3 One record per firm (`plat_firm_deletion_firm_id_key`). A record whose expiry is not 35 days later, or that names another firm's key, is refused (with the M1 caveat).
- H4 Legal hold. It is checked again under the `platform_firm … for update` lock, and `PgLegalHolds.isHeld` takes the shared hold lock that placing a hold takes exclusively (`holds/adapter.ts:7`, `service.ts:121`). So a hold placed between the checks waits for the purge's commit, or it stops the purge.
- H5 Archive first. The copy is written, then read back and compared by bytes, sha and keep-until, then read again under the lock (branch check plus the `stale` run). Any purger failure rolls back everything (branch check, FK case).
- H6 Status changed. It is checked again under the row lock, and a firm that is not DELETED is never purged.
- H7 The bypass. The sweep's `asBypass` only lists DELETED firms and deletion-record firm ids, then writes one `platform.bypass` line per due firm (1 seen). Each purge runs under `withFirm`, which drops the bypass. A real `sweep()` through `Db`: `{"purged":1,"held":0,"blocked":0,"failed":0}`, with firm B untouched.
- H8 `rollback.sql`. It runs cleanly with a record present (DROP TABLE, both functions, the `_prisma_migrations` row), and the migration then re-applies with its 3 triggers.

Verdict: Block f8f46e37c55c332822e3634cb3ff129485cae392
