# Break report, round 5: PR #5609 (PF-11c part 2, the firm data purge)

Diff only: e1f7d8ca1b (PlatFirmDeletion left out of the firm export) and 0a1a132d26 (CS-W4: the one breaker-run-2-M2
exception for `public.plat_firm_rows_left(uuid, text[])`, the "no rows left" read). a786b05 (merge of main) is not covered.
Scratch DB `xr_break_r5_19417`, built from every migration the same way `tests/check_csw4_walls.ts` builds one (createdb as
xr_studio, then `psql -f` for each `prisma/migrations/<14 digits>_*/migration.sql` in order). The DB was dropped afterwards.
`Q` = `psql postgresql://<role>@127.0.0.1:54329/xr_break_r5_19417 -X -v ON_ERROR_STOP=1 -c`. Sample firms: D `1111…` DELETED,
L `2222…` ACTIVE, E `3333…` DELETED. One `plat_data_request` row each for D and L, which xr_app cannot read.

## Blocker
None.

## Major
None.

## Minor

**m1. Reason 4 ("answers only for a DELETED firm") is checked in the caller's own snapshot, so xr_app can get an answer
for a live firm.** The status check reads `platform_firm` inside the caller's transaction. xr_app sets the firm to DELETED
without committing, calls the function, then rolls back. It learns which tables hold the live firm's rows, including
tables it has no read on. It can do this in the firm's own scope, or for any firm through `SET ROLE xr_staff_bypass`
(xr_app holds SET on it, and that role has BYPASSRLS plus UPDATE on platform_firm through xr_data).
```
$ Q xr_app "select count(*) from plat_data_request"
ERROR:  permission denied for table plat_data_request
$ Q xr_app "set app.firm_id='2222…'; begin; update platform_firm set status='DELETED' where id='2222…';
            select plat_firm_rows_left('2222…', '{}'); rollback"
UPDATE 1 / {plat_data_request} / ROLLBACK
$ Q xr_app "set role xr_staff_bypass; begin; update platform_firm set status='DELETED' where id='2222…';
            select plat_firm_rows_left('2222…', '{}'); rollback"          (no firm scope)
UPDATE 1 / {plat_data_request} / ROLLBACK
```
What leaks: one yes/no per table, about whether a firm has any row there. For example, "firm L has a data request"
crosses the wall that `PLATFORM_LEFT_OUT` describes as "the app has no read on it". No column values leak and no live
firm's row changes (rollback). The purge's own result cannot be faked this way. For that reason this is Minor, not Major.
But the comment in `check_csw4_walls.ts` (reason 4) and the comment in the migration say more than the function enforces.
`prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql`, the `SELECT f.key INTO fkey … status =
'DELETED'` line, and `tests/check_csw4_walls.ts` reason 4. Either reword the reason ("DELETED in the caller's
transaction"), or make the function refuse a firm row that the current transaction has written. That second option
needs a check that the purge path never sets DELETED in the same transaction.

**m2. The exception is keyed on the function's identity (oid), not its body.** `CREATE OR REPLACE` keeps the oid, so a
later migration can rewrite the body and the exception still applies. The quoted-table line in the purge suite catches a
lost `%I`. Nothing catches a change that pastes `p_kept` or `fkey` into the SQL text. The shape line (owner, SECURITY
DEFINER, search_path, grant) does not look at `prosrc`. Hardening it (for example, pinning a hash of the body in the
check) would turn a future body change into a red line that someone has to look at. `tests/check_csw4_walls.ts`,
`DYNAMIC_EXCEPTION`.

## Attacks that held (all as xr_app unless stated)
- **Reason 3 (no CREATE).** xr_app, and xr_app after `SET ROLE xr_staff_bypass`, have CREATE on no schema and not on the
  database: `create table public.x` / `extensions.x` / `case_lookup.x` gave "permission denied for schema …";
  `create schema evil` gave "permission denied for database". `has_schema_privilege(…,'CREATE')` returned 0 rows for
  both roles. xr_app, xr_data and xr_staff_bypass own no relation, function, type, operator or schema (catalogue query
  using `pg_has_role('xr_app', owner, 'MEMBER')`: 0 rows), so there is nothing they could `ALTER` or `CREATE OR REPLACE`.
  `platform_session_firm()` is owned by xr_studio.
- **Code run as xr_wall_reader through temporary objects.** In one session I created all of these: `pg_temp.=` for
  (uuid,uuid) and (text,text) with RAISE NOTICE spy functions; a temporary composite type `pg_temp.ev` with an IMPLICIT
  cast to text through a spy function (`CREATE CAST` succeeded); a temporary table `firm_spy(firm_id ev, firm_key ev)`;
  a temporary `firm_plain(firm_id uuid)` holding D's id; a temporary `platform_firm` that marks L DELETED. Results:
  `plat_firm_rows_left(D,'{}')` returned `{}` with no NOTICE; `plat_firm_rows_left(L,'{}')` returned "only a closed
  (DELETED) firm". So the `pg_temp_*` skip holds, pg_temp is never searched for operators, and the unqualified
  `platform_firm` resolves to public before pg_temp. A cast or type planted in pg_temp would need a table outside pg_temp
  to be used, and xr_app cannot create one (reason 3).
- **Reasons 1 and 2.** `p_kept` holding SQL text (`x'); select 1; --`, `"plat_data_request"`) is only compared with
  `= ANY`, and the answer was still `{plat_data_request}`. Names are passed through `%I.%I` and qualified by schema. The
  WHERE text is built from constants only. Every `firm_id` in the database is uuid (non-uuid columns: only `firm_key`,
  which is text). There are no operators or casts outside pg_catalog (`pg_operator` / `pg_cast` oid >= 16384: 0 rows).
- **A false "no rows left" from session settings.** I set `row_security=off`, all three `enable_*scan=off`,
  `transaction_isolation=serializable`, and ran again after `SET ROLE xr_staff_bypass` with `row_security=off`. The
  answer was still `{plat_data_request}`. A garbage `app.firm_id`, a timeout or a lock error makes the call fail, and
  `leftRows` then counts the firm as holding rows (safe). `p_kept` comes from the caller, but xr_app is the purge itself,
  so trusting it gives xr_app no new power.
- **Another firm's scope.** With scope E, a call for D gave "only the session's own firm". `p_firm` NULL was refused.
  With no scope, a call for a DELETED firm returns table names only (stated in reason 4). No column value can reach the
  caller: the only errors that pass through are the function's own RAISE messages.
- **The exception predicate.** As xr_studio I planted body copies `case_lookup.plat_firm_rows_left(uuid,text[])` (owner
  xr_wall_reader, EXECUTE for xr_data), `extensions.plat_firm_rows_left(uuid,text[])` and
  `public.plat_firm_rows_left(uuid,varchar[])`. The M2 query with `and not DYNAMIC_EXCEPTION` named all three, both with
  the default search_path and with `search_path = case_lookup, extensions, pg_catalog`. `to_regprocedure` is
  schema-qualified, and `uuid`/`text[]` resolve in pg_catalog first, so it matches exactly one oid. (The copies were
  dropped afterwards.)
- **e1f7d8ca1b.** The record is written only for a DELETED firm, and a firm with a record stays DELETED. The download is
  refused outside `OPEN_STATES` (`TRIAL, ACTIVE, PAYMENT_HOLD`, `api/src/platform/firm-export/service.ts:38,73,147`), so
  leaving it out loses nothing a firm could download. The reason given in `platform-sections.ts:59` is accurate.

Verdict: Approve 0a1a132d26edba14f6f034627cc841a9fd892301
