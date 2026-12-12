# Break report: RQ-07 part 1, case links (schema and permissions)

Commit 885d972ecc45ec1e830f949149e1e771a91c89c8, branch claude/runtime-rq07-links. HEAD a5fd1511 adds only the PR body.
This is not a screen. The pass attacked the database and the service. I ran an isolated copy, `isolated.sh rq07bk 4743`, on database
xr_studio_rq07bk, and stopped it at the end. The author's check passed 20/20 on that copy first. Database attacks ran as
`set role xr_app` with `app.firm_id` set, so row-level security was on. Service attacks called the CaseLinks service in this
process under `withFirm`, using staff contexts for view.all, view.own, no view key and the other firm. HTTP was called with no
staff session. Scratch scripts are in /tmp/claude-0/s/499199026858/scratchpad (a1.sql, a2.sql, t/b1.ts).
Rules checked: AG-7-53 rules 1 to 6, the case-links rules. caseScope is the visibility rule in api/src/case-access.ts.

## Findings

**M1 (Major): the app role can delete a link without deleting its case. Rule 4 says a link is never deleted.**
`case_link_kept` (migration.sql:56-61) lets a delete through whenever `pg_trigger_depth() >= 2`. It was meant to let only a
case's own removal (the foreign-key cascade) through. xr_app inherits DELETE on case_link from xr_data. Every role may make
temporary objects. So xr_app can run its DELETE one trigger level deeper:
```
set role xr_app; select set_config('app.firm_id','<firm A>',false);
begin; create temp table t (x int);
create function pg_temp.zap() returns trigger language plpgsql as $$ begin delete from public.case_link where id = '65ad190a-…'; return null; end $$;
create trigger zap after insert on t for each row execute function pg_temp.zap();
insert into t values (1);
select count(*) from case_link where id = '65ad190a-…';   -- 0   (a plain DELETE of the same row: "a link is never deleted")
```
The migration says "a DELETE run by hand or by the app is refused", and that is not true for anyone who has a SQL session as xr_app.
The same depth test is used elsewhere in the repo, in c617_case_stages, so this is a precedent and not new. The rule here,
though, is that a link is never deleted. A possible direction, for the author to decide: revoke DELETE and TRUNCATE on
case_link from xr_data. The cascade still runs, because a foreign-key action uses the privileges of the table owner. Another
option is for the trigger to check that the parent runtime_case row has already gone.

**m1 (Minor): a direct INSERT can write a link that was never ACTIVE, with any timestamps, and ending can backdate.**
There is no insert guard. `case_link_status_ok` accepts `status='ENDED'` on insert, and nothing ties `created_at` or `ended_at`
to the clock or to each other. Results as xr_app, firm A:
`insert … (status, created_at, ended_at, ended_by, created_by) values ('ENDED','2030-01-01','1990-01-01','x','x')` → `INSERT 0 1`.
`update case_link set status='ENDED', ended_at='1900-01-01', ended_by=' y' where id=<active>` → `UPDATE 1`. The guard checks
only the status change.
Rule 4 says a link goes ACTIVE to ENDED once, with when and by whom. The service always writes the row correctly, so only
direct SQL is affected.

**m2 (Minor): `case_link_by_ok` and the ended_by part of `case_link_status_ok` use `btrim`, which trims spaces only.**
A tab as `created_by` was accepted (`E'\t'` → `INSERT 0 1`), and so was a no-break space (`E' '`). Only direct SQL is
affected: the service always writes `staff:<id>`.

## What held
- **Never across firms.** An insert of A1→B1 into firm A is refused by `case_link_to_case_id_firm_id_fkey`. A firm-B session
  that inserts a firm-A row, or moves a link's firm_id to B, is refused by row-level security. With `set local role
  xr_staff_bypass`, so no row-level security, an insert with firm_id=B and A's cases is still refused by
  `case_link_from_case_id_firm_id_fkey`. A firm-B session sees 0 of firm A's links, and its `UPDATE … SET status='ENDED'`
  changes 0 rows. With no firm set: 0 rows seen, and the insert is refused. Moving a case to firm B is refused by row-level security.
- **Updates.** Changing kind, id or firm_id, re-opening a link, re-ending it, and ending it while also changing kind are all
  refused by `case_link_guard`. A plain DELETE, and a DELETE in a writable CTE, are refused by `case_link_kept`. TRUNCATE as
  xr_app gets `permission denied`.
- **Checks.** A lowercase kind or status is refused. A self link is refused by the CHECK and, in the service, with 400
  SELF_LINK, including when the same id is sent in upper case. An ACTIVE duplicate written the other way round is refused by
  `case_link_one_active`.
- **Case delete.** When xr_app deletes a case, its links go with it through the cascade. That matches the migration's design
  (fixtures and restores), and the demo reset (demo.ts:672) relies on it.
- **Concurrency.**
  - 8 links at once on the same pair and kind, alternating direction: one 200 and seven 409 LINK_EXISTS, 1 row and 1 audit line.
  - 6 ends at once from both ends: one 200 and five 409 LINK_ENDED, 1 ended audit line.
  - A link and an end on the same pair and kind at once: the end got 200 and the link got a clean 409.
  - 15 different links at once across 4 cases, both directions: 9 got 200 and 6 got the expected 409. No deadlock and no 500.
  - Overall, audit lines matched rows exactly: 12 links made with 12 audit lines, 3 ended with 3 audit lines. A refused
    request wrote no audit line.
- **Wrong firm in the context.** A firm-A staff member whose context names firm B gets 404 for list and link, under either
  firm's session. A firm-B staff member whose context names firm A gets 404. Context firm A with session firm B gets 404.
  Firm B ending firm A's link through its own case gets 404.
- **Bad input.** A null, array or string body gets 400 INVALID. So do a numeric id, a kind with a space or in lower case, a
  braced uuid, a `__proto__` field and a 100 kB id. The all-zero uuid gets 404. A path id that tries SQL injection gets 404 for
  the case and for the link. Another firm's case id used as the link id gets 404.
- **view.own staff.** They can end a link from a case they can open to a case they cannot. The answer and the list show
  `other.id: null` and the number only, and no hidden id appears anywhere in the list body. The timeline shows the audit
  summary only (case-notes/timeline.ts:100), which holds the number. The detail's `otherCaseId` is never shown. Staff with
  edit but no view key get 404 for list and link.
- **Routes.** Over HTTP with no staff session, GET, POST and the end route all return 401 "Sign in first", including with
  `x-actor`. The keys each route declares are the ones the author's check DW6 confirms.
- **Rollback.** rollback.sql removed the table, its 4 functions and the migration's row. A second run was harmless.
  `prisma migrate deploy` then applied the migration again: row-level security on and forced, the two functions owned by
  xr_wall_reader as SECURITY DEFINER, and grants as before.
  Two notes, not findings. With `psql -1`, the file's own COMMIT gives "WARNING: there is no transaction in progress", and
  the rollback silently drops every link row; there were 15 on this copy.

## Round 2: 885d972..711847f (diff only)

Fresh isolated copy `rq07bk2` on :4745, stopped afterwards. The author's check passed 23/23 first. Attacks ran as
`set role xr_app` with `app.firm_id` set to firm A (script /tmp/claude-0/s/499199026858/scratchpad/r2.sql). The round 1
service attacks were run again in this process (t/b2.ts).

**M1 is fixed.** `has_table_privilege('xr_app','case_link','DELETE'|'TRUNCATE')` returns `f|f`, and the same holds for
xr_staff_bypass. Each of these attempts as xr_app now fails with `ERROR: permission denied for table case_link`:
- the round 1 pg_temp trigger delete;
- a `SECURITY DEFINER` function in pg_temp (it runs as xr_app anyway);
- a plain DELETE, a DELETE inside a CTE, and TRUNCATE;
- the same after `set local role xr_staff_bypass`;
- a DELETE through a temp view.

`create rule … on case_link` and `alter table case_link disable trigger` fail with `must be owner of table case_link`.
Prisma `caseLink.deleteMany` as xr_app fails (500). None of the SECURITY DEFINER functions xr_app may run contains a
`DELETE FROM` (catalogue query on pg_proc). plat_firm_rows_left only reads (dynamic `SELECT EXISTS`).

**A case's removal still cascades.**
- As xr_app, `delete from runtime_case where id=A3` takes A3's 3 links (`3` → `0`), and A1 stays.
- The demo reset's form (demo.ts:672, `tx.case.deleteMany({ where: { workspaceId, firmId, … } })` inside
  `withFirm(FA, $transaction)`, through the real Db pool as xr_app) answers `{count:1}`. The links went from 12 to 7, and
  the removed case has 0 links left.

**m1 is fixed.**
- Inserting `status='ENDED'` fails with `a link is made ACTIVE; it ends later`.
- A NULL status fails NOT NULL, and an ACTIVE row with `ended_by` fails `case_link_status_ok`.
- `created_at '1990-01-01'` is stamped `now()`, and ending with `ended_at '1900-01-01'` is stamped `now()`, so
  `ended_at >= created_at` holds.
- Changing `ended_by` alone, or `ended_at` on an ENDED row, is still refused by the guard.
- `insert … on conflict do nothing` into an active pair inserts 0 rows.

**m2 is fixed.** These are refused by `case_link_by_ok`, both as created_by and as ended_by where tried:
- `E'sql\n'` (so `$` does not match before a trailing newline);
- a tab, `'é'`, `''`, 201 characters, and `'a b'`.

200 characters and `staff:abc` pass.

**The other changes held.**
- The lock is now `FOR NO KEY UPDATE`. Run again: 8 links at once gave one 200 and seven 409 LINK_EXISTS. 6 ends at once
  gave one 200 and five 409 LINK_ENDED. A link and an end at once gave a clean 409 and a 200. 15 mixed links gave
  9 × 200 and 6 × 409, with no deadlock and no 500. Audit lines still match rows: 12/12 made and 3/3 ended.
- The end audit's detail now carries `otherCaseNumber`, not `otherCaseId`. A view.own end showed the number only, both in
  the answer and in the detail.
- The wrong firm in the context, a session firm that does not match, no view key, and firm B ending A's link all still
  answer 404.
- rollback.sql followed by `prisma migrate deploy` restores the revoke (`f|f`) and all four triggers.
- The `CASE_AREA_FILES` entry "case-links" is a one-line list change; nothing to attack.

**Observation, not a finding:** the fix depends on the grant staying revoked. pf12_firm_walls set
`ALTER DEFAULT PRIVILEGES … GRANT … DELETE ON TABLES TO xr_data`, so a later blanket
`GRANT … ON ALL TABLES … TO xr_data` would bring DELETE back. The trigger's depth test alone would then let the round 1
bypass through again. The same is true for the kept tables of PF-15b, PF-21b and PF-10a.

No new findings in round 2.
