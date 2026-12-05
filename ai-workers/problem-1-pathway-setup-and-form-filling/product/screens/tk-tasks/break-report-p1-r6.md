# Break report r6: R1.75 part p1 (PF-29a task table, PF-29b task service and routes), schema and permissions

PR #3635 at 51cdc5ddcddd00b3eef47b7fc3382300b1a94e40. API and database only (there is no screen). Harness: the head of `tests/check_tk1_tasks.ts` copied to the scratchpad (`brk/run1.mts`, `brk/run2.mts`), with absolute imports into the studio. It builds its own scratch DB on 127.0.0.1:54329 from every migration, uses the real guard and walls, and drops the DB at the end. SQL probes ran as `SET LOCAL ROLE xr_data` / `xr_app` / `xr_staff_bypass`, with and without `app.firm_id`. The shipped check gives **42/42**. No repository file was changed. Neither :4400 nor :4472 was used. Not re-reported: break r1, reviews r1-r3, and the items carried to p2 (N1-N4, Idempotency-Key, list routes, insert-side m9 in general).

Verdict: Approve (no Blocker, no Major; three new Minors)

## Minor

**m1. The SECURITY DEFINER assignee trigger can still be run by PUBLIC, so `xr_app` can use it to tell which firm a staff member belongs to, past RLS and the firm-first gate.** `migration.sql:65-72, 94`.
Steps, as `xr_app` with no firm session (the database gives TEMP to PUBLIC):
```sql
create temp table t_o(id uuid, firm_id uuid, assignee_staff_id uuid) on commit drop;
create trigger t_o_x before insert on t_o for each row execute function public.plat_task_assignee_in_firm();
insert into t_o values (gen_random_uuid(), '<firm B id>', '<firm B staff id>');   -- ok
insert into t_o values (gen_random_uuid(), '<firm B id>', '<firm A staff id>');   -- 23503
```
Expected: `xr_app` learns nothing about firm B. (`select count(*) from platform_staff` without a firm gives 0.)
Actual: the trigger function runs as `xr_wall_reader` (BYPASSRLS), with `proacl` null, which means EXECUTE for PUBLIC. On a temp table no `0_pf12_firm_first` gate fires first, so the function answers yes/no on whether a staff uuid belongs to a firm uuid, for any firm.
Impact is low. The caller needs SQL execution as `xr_app` and uuids it already knows, and only a yes/no comes back. The same gap exists in 126 of the 135 wall-reader trigger functions on main. But 9 of them already close it with `REVOKE ALL … FROM PUBLIC` (for example `money_invoice_bill_to_frozen`, `20261123020000_fo7g3_bill_to_province/migration.sql:37`), so this new table can follow that pattern.
Fix: `REVOKE ALL ON FUNCTION plat_task_assignee_in_firm(), plat_task_write() FROM PUBLIC;` (triggers keep firing: EXECUTE is checked only at CREATE TRIGGER).

**m2. `archived_at` is a delete that no rule guards.** `migration.sql:26, 87`.
As `xr_data` or `xr_app` in firm A: `update plat_task set archived_at = now(), version = version + 1 where id = <task>` → **ok**. After that, every route answers 404 for the task (`service.ts:143`, `:226`). Setting it back to null brings the task back.
DELETE and TRUNCATE are revoked (verified: 42501 for xr_data, xr_app and xr_staff_bypass). The header says "never deleted by the app". Yet this column hides a task completely, with no actor, reason or time-order check, and nothing in p1 writes it.
Fix: either drop it until its writer comes (p2+), or add a CHECK and trigger rule: set once, never cleared, and only on a closed task. If it is meant for later, state that in the migration comment.

**m3. The database checks are looser than the service's rules (specific forms not in r1's m9).** `migration.sql:51, 53, 55, 60, 61`. Owner insert below the walls; each one is accepted:
* **Title padding:** `"  " + "x"×200 + "  "` is stored at 204 characters, because the check measures `btrim` but stores the untrimmed value. The same happens with a category of 44 characters.
* **Blank-looking titles:** a title of only NBSP (`"  "`) and one of only ZWSP (`"​"`). Both have `btrim` length ≥ 1 and contain no C0 character.
* **Zone names the service refuses:** `due_zone` accepts `"XYZ-3"`, `"+05:30"`, `"<+0530>-5:30"`, `"EST5EDT"`, `"localtime"`, `"posixrules"`, `"Factory"` and `"utc"`. PostgreSQL's `AT TIME ZONE` takes POSIX strings. p2's "my office zone" windows will read rows that the service would refuse.
* **Completion fields on an open task:** an OPEN row with only `completed_at`, or only `completed_by`, passes. The check is `(status='COMPLETED') = (completed_at IS NOT NULL AND completed_by IS NOT NULL)`, which is false = false. `completed_by = ''` with COMPLETED also passes, because `actor_check` allows length 0.
* **Assignment fields:** `assigned_by` set with no assignee passes, and so does an assignee with `assigned_by` null. `created_by = ' '` passes.

Fix: `char_length("title") BETWEEN 1 AND 200 AND "title" = btrim("title")` (the same for category); `completed_at IS NULL AND completed_by IS NULL` unless COMPLETED; `char_length(completed_by) >= 1`; `(assignee_staff_id IS NULL) = (assigned_by IS NULL)`; and a zone pattern `^[A-Za-z]+(/[A-Za-z0-9_+-]+)*$` or a check against `pg_timezone_names`.

## Observations (not findings; here for the record)
* Take it on a closed task that has an assignee returns 409 "Case officer (Sample) already has this task", not "Only an open task can be taken." Take it on my own task returns 409 "Representative (Sample) already has this task", naming myself (`service.ts:230-233`). The wording comes from p4's screen and the screen will not offer the button, so this is not a finding here.
* A COMPLETED or CANCELLED task still accepts PATCH of its title, due date and priority (200, status unchanged). BR-8 sets no status rule for Edit.
* Assigning a task to someone who cannot see its host is allowed, and the task is Restricted for them at once (200, `host:"RESTRICTED"`). The concept allows any active staff member as assignee.

## What held
* **RLS (xr_data and xr_app):** with no firm, a select returns 0 rows and an insert gives 42501. In firm A: firm B's rows return 0 on select, an update matches 0 rows, inserting a firm B row gives 42501, and moving a task to firm B gives 42501 (the gate fires before the definer triggers, so no cross-firm detail leaks out).
* **Immutability:** changing `created_by`, `id`, host or context gives 23514. So do a version jump of +5, an update without a version step, and a multi-row update without `+1`. `updated_at` set to 2000 is pushed forward to now().
* **Grants:** xr_data and xr_app hold SELECT, INSERT and UPDATE only (no DELETE, TRUNCATE, REFERENCES or TRIGGER), and xr_staff_bypass has no DELETE either. `CREATE TRIGGER` on plat_task with a `pg_temp` function gives 42501. Owner: the migration role. Both functions are owned by `xr_wall_reader` with `SECURITY DEFINER` and `search_path = pg_catalog, public, pg_temp` (pg_temp last, and xr_app has no CREATE on public). `platform_firm_first` stays INVOKER, so its bypass check reads the real caller.
* **Assignee trigger:** another firm's staff member, or a firm id used as a staff id, gives 23503 under both roles. (A deactivated assignee by direct SQL is accepted: documented, service-only.)
* **Checks:** title 200 is ok and 201 is refused; a tab in the title, a lower-case priority and `host_type "firm\n"` are refused; a cancel reason of only spaces, or of 501 characters, is refused (500 is ok); CANCELLED together with completion fields is refused.
* **Permissions through the routes:**
  * A hidden in-firm task, another firm's task and a random uuid all give the same 404 body ("No such task."), with the same timing (10.6 / 10.1 / 9.8 ms average over 40 calls).
  * A bad body is 422 before 404 for any id, so nothing about the record leaks.
  * Read-only Take it on a closed task gives 403 before 409.
  * Billing as assignee: Done 200, but reopen and edit 403.
  * A suspended assignee gets 401 on both GET and Done. Reopening while the assignee is suspended leaves the task Unassigned, and Take it then works.
  * Firm A's id, or firm B's staff id in upper case, as assignee gives 422 "Choose a member of your firm." (the same words as an unknown id).
* **Races, 10 runs each:** Done against Assign never let both or neither win. Take it against the Owner's Done never let both win (the take's `status IN OPEN` predicate holds).

## Could not check
* The full CI on GitHub.
* A multi-process run against a real RDS role setup. On RDS, whether TEMP is granted to PUBLIC decides whether m1 can be reached.

Verdict: Approve 51cdc5ddcddd00b3eef47b7fc3382300b1a94e40
