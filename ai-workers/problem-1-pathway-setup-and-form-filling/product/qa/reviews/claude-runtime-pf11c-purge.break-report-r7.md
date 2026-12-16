# Break report, round 7: PR #5609 (PF-11c part 2, the firm data purge)

Diff only: 471d985b49 (`plat_writer_xid(cur, x)` rebuilds the writer's full id forward from the caller's own id; the
`invalid_parameter_value` error from `pg_xact_status` is caught and read as "not in progress"). migration.sql:81-84, 100-108.
Two setups, both removed afterwards:
- **Throwaway PG 16.15 cluster** on :55497. It held `platform_firm(id,key,status)`, `plat_data_request`, `burn`,
  `platform_session_firm()`, and both functions copied unchanged from the migration
  (`sed -n '/^CREATE FUNCTION plat_writer_xid/,/^END \$fn\$;/p'`). Xid jumps used `pg_resetwal -f [-e] -x`, a zeroed
  `pg_xact` segment, and `vacuumdb --all --freeze` (template0 made connectable) before and after each jump.
- **Scratch DB `xr_studio_brk7_2885`** on :54329 (PG 18.3), built as xr_studio from every
  `prisma/migrations/<14 digits>_*/migration.sql` in order. Firm A `aaaa…01` was ACTIVE and firm B `bbbb…02` was DELETED
  (committed), with one `plat_data_request` row each. The calls ran as xr_app with `app.firm_id` set.

## Re-runs of round 6
- **M1 (an old writer mapped into the future): fixed.** Firm B was closed at xid 2148532225 (epoch 0) and frozen. Then
  `pg_resetwal -x 3200253952`, then `-e 1 -x 104857600`. Results: with no xid, `{plat_data_request}`. Inside
  `begin; select … for update` (cur 4399824897), `plat_writer_xid` gives 6443499521, which is in the future, and the call
  answers `{plat_data_request}` with no error. In round 6 the same call raised `ERROR: transaction ID … is in the future`.
  Calling `pg_xact_status('6443499521')` directly raises SQLSTATE 22023 (`invalid_parameter_value`,
  `TransactionIdInRecentPast`, xid8funcs.c:124). That is exactly the code the new handler catches. Frozen ids 1 and 2 map
  to the next epoch (8589934593 / 8589934594), so they also count as future, not in progress.
- **m1 (a savepoint across an epoch boundary): fixed.** With `-e 1 -x 4293918720`, the top xid was 8588886017. After
  1,048,600 subtransactions, `savepoint s; update … DELETED` gave row xmin 29. `plat_writer_xid` gives 8589934621 (exact),
  and `pg_xact_status` gives `in progress`. The call is refused: "the firm's closed state is not committed yet". After
  `rollback to s`, a new savepoint, an update and `RELEASE`, the row has xmin 30 and the call is still refused. After the
  rollback the firm is ACTIVE.

## Attempts on the new version
- **Can the caller's own writer map into the future, or into the past? No.** `plat_writer_xid` returns
  `cur + ((x - low32(cur)) mod 2^32)`, which always lies in `[cur, cur + 2^32)`. Every id that a transaction or its
  savepoints can hold lies in `[cur, next)`. A subtransaction's xid is always assigned after its top-level xid (the
  savepoint-first case below shows this). While `cur` is still running, it holds back the oldest xmin, so `next - cur`
  stays below the xid stop limit, which is about 2^31 minus 3,000,000. So a caller's own id is less than 2^31 ahead of
  `cur`, well inside the 2^32 window, and it maps back exactly. No number of subtransactions can wrap the low bits past
  `cur`. Checked with the function: an id 2^31 - 3,000,000 ahead maps exactly (10733369665), and `x = low(cur) - 1` maps
  to `cur + 2^32 - 1`, the far end of the window, never behind `cur`.
- **Savepoint first, with no xid on the top transaction (epoch 2): refused.** In `begin; savepoint s; update …`,
  `pg_current_xact_id_if_assigned()` returns the top xid (8589934634) and the row xmin is 43. The call is refused.
- **Masking the in-progress result.** Only the `pg_xact_status` call sits inside the 22023 handler. Its argument comes
  from `cur` and the row's `xmin`, and the caller controls neither. Callers cannot create objects in `public` or
  `pg_catalog` (`has_schema_privilege('xr_app','public','CREATE')` is false). `pg_temp` is last in the function's
  `search_path`, so a temp object cannot shadow `plat_writer_xid`, `pg_xact_status` or `platform_firm`.
  `plat_writer_xid` is owned by xr_studio, is not SECURITY DEFINER, and is pure arithmetic, so PUBLIC execute does no harm.
- **Turning a row DELETED without writing it** (so `xmin` stays an old committed id): `alter type "PlatformFirmStatus"
  rename value …` as xr_app gives "must be owner of type". No path exists without a write.
- **The fail-closed edge, shown.** It is documented at migration.sql:98-99. Firm B's row is frozen at xmin low
  2148532225. After a jump to `-e 2 -x 2148532200`, the purge-like session held cur 10738466793. A second session took
  and held xid 10738466817, which is B's id rebuilt forward. The purge-like call was then refused with "not committed
  yet". In the app, `leftRows` (purge.ts:182-185) turns that into "(the firm's rows could not be read)", so that firm is
  blocked for one sweep. Reaching it needs `low(cur)` to fall within the short `next - cur` stretch just below the
  frozen xmin's low bits, which happens about once per 2^32 xids. It cannot be repeated day after day, and the outcome is
  to block, never to leak. The same edge can be hit by the caller's own id, which happens when `low(xmin) = low(cur)`;
  the comment names only "another session's id". **Not a finding.**
- **The cases from rounds 5-6 that held still hold** (scratch DB, as xr_app):
  - Refused: a direct update; a savepoint, update, then `RELEASE`; nested savepoints with one released and the call
    from a new savepoint; REPEATABLE READ.
  - Another firm's scope: "only the session's own firm".
  - Committed DELETED firm B with an xid held: answers `{plat_data_request}`.

## Blocker
None.

## Major
None.

## Minor
None in the diff.

## m2, unchanged and out of scope (still the round 6 Question for the Lead)
In the scratch DB, as xr_app in scope A:
`update … status='DELETED'; commit;` then `select plat_firm_rows_left(A,'{}')` gives `{plat_data_request}`, then
`update … status='ACTIVE'; commit;`, after which the firm reads back ACTIVE. This matches round 6. 471d985b49 does not
touch it. It is about who may commit DELETED, not about the rule that the caller's own uncommitted write is refused.

## Observation (not a finding)
The new test line "a caller holding an id gets an answer for a committed DELETED firm"
(tests/check_pf11c_purge.ts:355-358) cannot catch an M1 regression on a fresh cluster, because epoch 0 has no epoch
boundary to cross. The arithmetic line above it (348-353) does cover the mapping, and so do the reproductions here.

## Runs
`npx tsx --tsconfig api/tsconfig.json tests/check_pf11c_purge.ts` (from studio/): `73 passed, 0 failed`. The one
`firm_purge_rows_unread` log line is the expected live-firm case.
Cleanup: `xr_studio_brk7_2885` was dropped, and the :55497 cluster was stopped and deleted. `xr_studio_pf11cp_5675` and
the untracked `review-r7.md` are not mine and were left alone. No tracked file was changed.

Verdict: Approve 471d985b491842e32b2ca455d2ed9492d4eeb412
