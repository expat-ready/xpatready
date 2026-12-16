# Break report, round 6: PR #5609 (PF-11c part 2, the firm data purge)

Diff only: 1b9543bf80 (`plat_firm_rows_left` refuses a firm whose DELETED state the caller's own transaction wrote).
Scratch DB `xr_studio_brk6_19627` on :54329 (PG 18.3), built like `tests/check_pf11c_purge.ts` builds one: createdb as xr_studio, then `psql -f` for every `prisma/migrations/<14 digits>_*/migration.sql` in order. Firm A `aaaa…01` ACTIVE and firm B `bbbb…02` DELETED (committed), one `plat_data_request` row each (xr_app has no read on that table). The DB was dropped afterwards.
`A` = `psql postgresql://xr_app@127.0.0.1:54329/xr_studio_brk6_19627`; `scope X` = `select set_config('app.firm_id','X',true)`.
The wraparound cases (M1, m1) need xid jumps, so they could not run on the shared cluster. They ran on a throwaway PG 16 cluster (:55491, `pg_resetwal -x/-e` plus `vacuumdb --all --freeze` after each hop; xid8 and `pg_xact_status` behave the same in 16 and 18). That cluster held `platform_firm(id,key,status)`, `plat_data_request(id,firm_id)`, `platform_session_firm()`, and the function body copied unchanged from the migration (`sed -n '/^CREATE FUNCTION plat_firm_rows_left/,/^END \$fn\$;/p'`). It was stopped and deleted afterwards.

## Blocker
None.

## Major

**M1. Once 2^31 transactions have passed since a closed firm's row was last written, the purge can no longer read that firm. It stays blocked.** migration.sql:92-96. `cand` is built from the current epoch plus the row's raw `xmin`, and it steps back 2^32 only when it lands more than 2^31 ahead. Two facts make this fail. First, a frozen tuple keeps its raw `xmin` (PG ≥ 9.4). On the :54329 scratch DB, `vacuum (freeze) platform_firm` left firm B at `xmin 1211178` with `relfrozenxid 1227340`. Second, every unfrozen tuple is less than about 2^31 old. So when a DELETED firm's row was last written more than 2^31 xids ago and an epoch boundary has passed since then, `cand` lands in the future. `pg_xact_status` then raises an error. This only happens when the caller has an xid assigned. The purge's lock transaction always has one, because `select … for update` runs at purge.ts:120 and `leftRows` runs at purge.ts:137.
```
-- PG16 throwaway: firm row closed at xid 2148532226 (epoch 0), frozen; then pg_resetwal -x 3200253952; -e 1 -x 104857600
xmin 2148532226 | DELETED
select plat_firm_rows_left('bbbb…02','{}')                 -- no xid (the sweep's read)
{plat_data_request}
begin; select id from platform_firm for update; select pg_current_xact_id();   -- 4399824896
select plat_firm_rows_left('bbbb…02','{}')
ERROR:  transaction ID 6443499522 is in the future
CONTEXT:  PL/pgSQL function plat_firm_rows_left(uuid,text[]) line 19 at IF
```
What happens in the app: `leftRows` catches the error and stores "(the firm's rows could not be read)". That raises `RowsRemain`, the transaction rolls back, and the firm is reported `PF-11c.rows_remain` and alerted every day. Nothing in the purge path writes the firm row before that read, so the state does not clear by itself. The block lasts until the epoch arithmetic lines up again, which can take up to about 2^31 more xids. Until then a closed firm's data is not deleted when it is due, and the alert gives the wrong reason. How to reach it: a legal hold (PF-5) delays a firm's purge for longer than 2^31 transactions. At 100 writing transactions per second that is about 250 days. Without any hold, it is reached inside the 35-day wait at about 710 transactions per second. Before 1b9543bf80 this read had no such failure. The same raw-xmin aliasing can also give a rare false refusal: a frozen `xmin` older than 2^32 can map onto someone else's running xid. That direction is safe (the firm stays blocked), but it is wrong.
Fix direction, not a scope request: decide whether the row belongs to the caller from the low 32 bits only, within the caller's own xid range (`low(top) … low(newest assigned)`, read circularly). Never pass a candidate in the future to `pg_xact_status`. Add a test line with a frozen row from the previous epoch.

## Minor

**m1. A savepoint that straddles an epoch boundary gets round the new refusal (round 5 m1 comes back, once per epoch).** Subtransaction ids are higher than the top id. If the top xid is in epoch E and the savepoint that writes DELETED gets its xid in epoch E+1, then `cand` = E:low, an old xid. `pg_xact_status` returns NULL or "committed", and the function answers. An xr_app caller can see `pg_current_xact_id()`, so it can open a transaction just before a boundary and use up the rest of the epoch in subtransactions.
```
-- PG16 throwaway: pg_resetwal -e 1 -x 4293918720 (1,048,576 short of the epoch 1->2 boundary); firm ACTIVE
begin; select pg_current_xact_id() as top;                  -- 8588886018
do $$ begin for i in 1..1048600 loop begin insert into burn values (i); exception when others then null; end; end loop; end $$;
savepoint s; update platform_firm set status='DELETED';
select xmin, status from platform_firm;                     -- 30 | DELETED
select plat_firm_rows_left('bbbb…02','{}');                 -- {plat_data_request}   (answered, not refused)
rollback; select status from platform_firm;                 -- ACTIVE
```
The leak is the same one as round 5 m1: one yes or no per table, with no values. The M1 fix (circular low-32 comparison) closes this as well.

**m2. Commit DELETED, ask, set ACTIVE again: the "committed" rule holds, but a firm with no deletion record can still mark itself DELETED and undo it.** This leaks the same information as round 5 m1, through a short committed write (any other session can see it for a moment) instead of a rollback. `platform_firm_stays_deleted` stops a firm from leaving DELETED only after a deletion record exists. After `SET ROLE xr_staff_bypass` this works for any firm.
```
A: begin; scope A; update platform_firm set status='DELETED' where id='aaaa…01'; commit;
A: begin; scope A; select plat_firm_rows_left('aaaa…01','{}');   -- {plat_data_request}
   update platform_firm set status='ACTIVE' where id='aaaa…01'; commit;     -- UPDATE 1, firm ACTIVE again
```
Reason 4 now says "committed", and that is true. It is not the same as "closed", because the role that asks can write the status. This is a Question for the Lead, not a new fix in this PR.

## What held (all on :54329 as xr_app unless stated)
- **The legitimate path.** `npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts`: `71 passed, 0 failed`. `tests/check_csw4_walls.ts`: `40 passed, 0 failed`. The record's insert trigger writes the firm row (migration.sql:45) only after `leftRows` (purge.ts:137, 140), and `recorded()` reads before any write. So the purge is never refused by its own write.
- **Committed DELETED firm B answers** `{plat_data_request}`: with no xid; with an xid (`select pg_current_xact_id()` first); after `FOR UPDATE` (xmin 1211178 unchanged, xmax 1215004); after `FOR SHARE`; and after a savepoint plus `FOR NO KEY UPDATE`. Locking does not change xmin.
- **Refused with "not committed yet"** ("the firm's closed state is not committed yet"): a direct update in the same transaction (T1); a savepoint, update, then `RELEASE` (T3); an update in the third nested savepoint (T4); nested savepoints released, then a call from a new savepoint (T4b); `ROLLBACK TO`, then update again (T5); DELETED followed by a HOT `updated_at` update in a savepoint, both before and after `ROLLBACK TO` (xmin 1215020 and then 1215019, T6); REPEATABLE READ (T14). After `SET ROLE xr_staff_bypass`: a direct update (T11) and a savepoint with `RELEASE` (T11b).
- **Same statement.** A CTE `with u as (update … returning id) select plat_firm_rows_left(id,…)` and `update … returning plat_firm_rows_left(id,'{}')` both gave "only a closed (DELETED) firm", because the statement snapshot does not see its own update.
- **Two connections.** Connection 1 held DELETED for firm A without committing. Connection 2 (scope A, with an xid) got "only a closed (DELETED) firm". Under `xr_staff_bypass` the result was the same.
- **Prepared transaction:** "prepared transactions are disabled". **dblink / postgres_fdw:** no functions or foreign servers in the DB; `create extension dblink` gave "permission denied to create extension". Another firm's scope still gets "only the session's own firm" (T15).
- Observation, not a finding: when the caller rewrites any column of a firm that is already committed DELETED (`update … set updated_at=updated_at`), the call is refused with "not committed yet". This is conservative, and the purge never does it before reading.

Cleanup: `xr_studio_brk6_19627` was dropped, and the PG16 cluster was stopped and deleted. `xr_studio_pf11cp_5675` on :54329 is not mine (probably a parallel run), so I left it. No tracked file was changed.

Verdict: Block 1b9543bf80fcc4207ebc2e3cad335793979a9f8a
