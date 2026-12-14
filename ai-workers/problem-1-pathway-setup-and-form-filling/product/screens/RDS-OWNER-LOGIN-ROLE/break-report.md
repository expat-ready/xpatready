# Break round 1: RDS-OWNER-LOGIN-ROLE (the owner's own login role)

Target: `claude/runtime-owner-login` at `62a61c5b92e658fbef076f976f8ad2240501f2c7`. The branch moved during this round, to 530b07c (review round 1) and then 710656c. Every finding below was re-run against 62a61c5's `deploy/owner-role.sql`, taken with `git show` into the scratchpad. Where 530b07c already changes the result, the finding says so. Line numbers refer to 62a61c5.
Set-up: throwaway PostgreSQL 18 clusters on 15460–15465. Each was shaped like `tools/rds-shape-check.sh`: `xr_admin` LOGIN CREATEROLE CREATEDB BYPASSRLS NOSUPERUSER, a member of `rds_superuser`, and the server logs tersely. There were three shapes: fresh (`mode=fresh`, then `prisma migrate deploy` as `xr_owner_a`, then `mode=handover`); staging (the admin migrates everything, then `mode=handover`); and a lock test. All clusters were removed afterwards. Ports 54329 and 4400 were not touched. No files were changed apart from this one.

## Findings

**M1. Major: after the production order (`mode=fresh`, the migrations, then `mode=handover`), `xr_owner` still holds ADMIN on every wall role, so it can still grant or revoke them.**
* Steps: fresh cluster; `mode=fresh`; migrate as `xr_owner_a`; `mode=handover`. Then, as `xr_owner_a`:
  * `GRANT xr_wall_reader TO xr_app WITH INHERIT TRUE, SET TRUE` gives `GRANT ROLE`, and then `pg_has_role('xr_app','xr_wall_reader','SET')` = t (the reader is BYPASSRLS);
  * `GRANT xr_staff_bypass TO xr_owner_a`, `GRANT xr_wall_reader TO xr_owner_b` and `REVOKE xr_staff_bypass FROM xr_app` all succeed.
* Cause: `pg_auth_members` has `xr_owner` with admin_option=t, grantor postgres, on xr_app, xr_data, xr_staff_bypass, xr_wall_reader and xr_case_lookup. PostgreSQL 16+ gives this implicit grant to a CREATEROLE creator. PF-12 and CS-W1 created those roles as `xr_owner`. Taking away CREATEROLE in handover does not remove ADMIN.
* Expected: handover leaves no role-granting power. The script's own words at `owner-role.sql:75-76`: "never ADMIN (handover: no later migration grants or alters a role)". The shape check's own line also says "xr_app cannot become the reader".
* Actual: the owner can widen what `xr_app`, the internet-facing role, may do, and that change outlasts its session. The staging path differs: there the same GRANT gives `permission denied to grant role "xr_wall_reader" … Only roles with the ADMIN option`. So production and staging end in different role graphs.
* Why the proof misses it: `SIG` (`tools/rds-shape-check.sh:44-48`) hashes table and function rights only, not memberships. So "every role's rights … the same as the fresh database's" holds even though the two role graphs differ.

**M2. Major: `mode=handover` accepts roles named `xr_owner*` that already exist and keeps their extra memberships and settings, including `xr_app` → `xr_owner`.**
* Steps: on a staging-shaped cluster, run as the admin before the script:
  * `CREATE ROLE xr_owner NOLOGIN; GRANT rds_superuser TO xr_owner; GRANT xr_owner TO xr_app;`
  * `CREATE ROLE xr_owner_a LOGIN CREATEDB PASSWORD '…' VALID UNTIL '2030-01-01'; GRANT rds_superuser TO xr_owner_a; GRANT xr_staff_bypass TO xr_owner_a WITH SET TRUE;`
  * Then `mode=handover`.
* Expected: a stop. That is the script's claim ("what is true now, or stop", `:109`), and the fresh path already has this stop: PF-12's "xr_app's role memberships are not as required", from review M2.
* Actual:
  * exit 0, and the message "xr_owner owns database xr_rds; … start as xr_owner";
  * as `xr_app`: `SET ROLE xr_owner; ALTER TABLE platform_firm NO FORCE ROW LEVEL SECURITY` gives `ALTER TABLE`, so the app role can take down a wall;
  * `xr_owner` stays a member of `rds_superuser`;
  * `xr_owner_a` keeps `rds_superuser`, `xr_staff_bypass` (SET), its old password and `VALID UNTIL 2030-01-01`. The job runner and the migrations would stop on that date even after `\password`.
* Cause:
  * `:56-60` and `:66-70` only ALTER attributes;
  * the checks at `:114-120` cover only the role setting and SUPERUSER/REPLICATION;
  * in handover mode PF-12 has already run, so its membership check never runs again.

**M3. Major (fixed at 530b07c with a 10 s `lock_timeout`): at 62a61c5, `REASSIGN OWNED` waits with no limit while it holds ACCESS EXCLUSIVE locks, so the live app stalls.**
* Steps: staging-shaped cluster.
  * A 40 s transaction reads `case_link`, standing in for a slow job or report.
  * `mode=handover` starts.
  * `xr_app` runs `select count(*) from platform_firm`.
* Expected: what §3a and the PR body say ("no downtime").
* Actual: `pg_stat_activity` shows the DO block in `Lock` wait for 32 s. The `xr_app` read blocks for 7 s, until the 40 s transaction ends. The handover then finishes with exit 0.
* Where: `owner-role.sql:27`, `:90`; `RUNBOOK-secrets.md:68`.
* At 530b07c each try fails after 10 s and changes nothing. I saw this: `canceling statement due to lock timeout`, exit 3. Even so, app queries on tables already re-owned queue for up to 10 s per try. My 5 s `statement_timeout` read was cancelled. §3a does not warn that each try can stall the app this way.

**m1. Minor: a login role can drop its own start role, and the script's check misses a per-database override.**
* Steps, as `xr_owner_b`: `SET ROLE NONE; ALTER ROLE xr_owner_b IN DATABASE xr_rds SET role = 'none'`. This is allowed: a role may change its own settings.
* Result:
  * `mode=handover` re-run: exit 0, "xr_owner_a and xr_owner_b start as xr_owner";
  * a new session runs as `current_user` = `xr_owner_b`, with no rights, so it fails with `permission denied`;
  * `ALTER ROLE xr_owner_a RESET role` and `SET role = 'xr_owner_b'` are also accepted. Login then warns and drops to `xr_owner_a`.
* Cause: `:114-116` looks only at `setdatabase = 0`, and a per-database setting takes precedence.
* Impact: the failure is loud, and it needs the role's password. A plain re-run does repair the role-wide setting.

**m2. Minor: `mode=fresh` cannot run with an admin that has no BYPASSRLS.**
* The records, quoted in `review.md` finding 1, say RDS's admin has no BYPASSRLS.
* Steps: `ALTER ROLE xr_admin NOBYPASSRLS`, then `mode=fresh` on an empty database.
* Result: `ERROR: permission denied to create role / DETAIL: Only roles with the BYPASSRLS attribute may create roles with the BYPASSRLS attribute`, exit 3, nothing changed.
* Where: `owner-role.sql:57`.
* Impact: §3a's production order (`RUNBOOK-secrets.md:82`) is shown to work only for an admin shaped unlike the one the records describe. Production is on hold, so this is Minor.

**m3. Minor: the loop guard's hint is wrong when the loop goes through another role.**
* Steps: `GRANT xr_admin TO mid; GRANT mid TO xr_wall_reader`, then `mode=fresh`.
* Result: the stop is correct, but the message says `role xr_wall_reader is a member of role xr_admin`, and the HINT says `REVOKE xr_admin FROM xr_wall_reader`. That REVOKE does nothing here: the membership to remove is `mid`.
* Where: `owner-role.sql:49-50`.

**m4. Minor: §3a step 3 prints the new password and makes a person URL-encode it by hand.**
* `openssl rand -base64 32` is printed to the terminal (CloudShell keeps the scrollback). Its output contains `+ / =`, which step 4 needs URL-encoded by hand. A slip gives a wrong secret, and that only shows up at the deploy.
* Where: `RUNBOOK-secrets.md:69-70`.
* `openssl rand -hex 32` would avoid the encoding problem.
* The script itself prints no value. It echoes only `mode` and the final notice.

## Pre-existing, not counted against this PR
* `case_client_validate_link_check()` (`20261120100000_csk1_client_link_check/migration.sql:61-70`) is SECURITY DEFINER and owned by `xr_owner`. When the owner has no BYPASSRLS, its pre-check sees only the caller's firm (FORCE RLS on `case_client`).
* Test: firm B has an old unlinked client, and `xr_app` calls the function as firm A.
  * Owner with no BYPASSRLS: `ERROR … VALIDATE CONSTRAINT`.
  * Owner with BYPASSRLS: `f`.
* After handover, the no-BYPASSRLS case is the production owner's normal state. The records say staging's admin already has no BYPASSRLS, so this is not new to staging. It is worth its own row.

## What held
* Escapes: as `xr_owner_a`, `SET ROLE NONE` and `SET SESSION AUTHORIZATION xr_owner_a` leave a role with no rights. It has no CREATE in any schema or database, so it can make only TEMP objects, and nothing can end up owned by `xr_owner_a`. `RESET ROLE`, `RESET ALL`, `DISCARD ALL` and `SET SESSION AUTHORIZATION DEFAULT` all return to `xr_owner`. `SET SESSION AUTHORIZATION` to another role is refused (not superuser).
* `xr_app` cannot reach the owner on a clean run: `xr_app`, xr_data, xr_staff_bypass, xr_wall_reader and xr_case_lookup are all members of neither `xr_owner` nor `xr_owner_a`. `xr_app` can execute only 2 of the owner's 4 SECURITY DEFINER functions, as designed.
* pg-boss 12.38 (`node_modules/pg-boss`), started as `xr_owner_a` against `platform_jobs`: start, createQueue, send and fetch all work, and all 44 objects belong to `xr_owner`. There is no RESET, DISCARD, SET ROLE or SESSION AUTHORIZATION in pg-boss, in the app's pg pools, or in the migrations. The strings in Prisma's schema-engine are its SQL parser's tables, not statements it sends. `set_config('role', …)` (`firm-scope.ts:603`) runs only on the xr_app pool.
* REASSIGN:
  * a `pgboss` schema, its table, a large object, `extensions` and the extension owners of btree_gist and pg_trgm all move to `xr_owner`;
  * another database the admin owns (`other_db`) is handed back;
  * the tablespace is not handed back at 62a61c5 (a reviewer Nit, fixed at 530b07c).
* Re-runs:
  * handover twice: exit 0;
  * fresh after handover, or after migrations: stopped with "migrated already", exit 3, nothing changed;
  * an empty or bad `mode`: refused;
  * a stopped run leaves no role behind (0 `xr_owner*` roles after the loop-guard stop).
* The loop guard stops before any change, whether the reader is a member of the admin directly or through another role. An `xr_case_lookup` ↔ admin loop cannot be built while the admin is a member of it (PostgreSQL refuses it).
* No password or address appears in the SQL or in the shape check. The §3a step 7 command prints only the user name.

Verdict: Changes 62a61c5b92e658fbef076f976f8ad2240501f2c7

# Round 2 (target 33e553df6ccae603ad88a30351719dd6d66a7db7)

Set-up: `deploy/owner-role.sql` and `tools/rds-shape-check.sh` were taken from 33e553d with `git archive`. The branch moved to 928f4fd during this round (review r2 I5), and that commit is not tested here, except for the one line marked "928f4fd" under R2-M1. Every test used PostgreSQL 18 throwaway clusters on 15470–15479, shaped like RDS. The admin is `xr_admin`: CREATEROLE, CREATEDB and BYPASSRLS, a member of `rds_superuser`, and it applied every migration up to `20261118090000_csw1_firm_id`. Each case ran on a fresh copy of that cluster. All clusters were removed afterwards. Line numbers refer to 33e553d.

## Round-1 findings, re-tested
* **M1: fixed.** After the hand-over, `xr_owner` holds ADMIN on no role. Every grant row on `xr_owner*` has `admin_option=f`, apart from the admin's implicit ADMIN on the roles it made. As `xr_owner_a`, each of these is refused with `Only roles with the ADMIN option`: `GRANT xr_wall_reader TO xr_app`, `REVOKE xr_staff_bypass FROM xr_app`, `GRANT xr_staff_bypass TO xr_owner_a` and `GRANT xr_owner TO xr_app`.
* **M2: fixed for what it named.**
  * `xr_owner` in `rds_superuser` with `xr_app` → `xr_owner`: stopped, "xr_app may act as xr_owner", exit 3.
  * `xr_owner_a` in `rds_superuser` and in `xr_staff_bypass`: stopped, naming both, exit 3.
  * VALID UNTIL 2030: becomes `infinity`, exit 0.
* **M3: held.** A transaction held `platform_firm` for 25 s. The script stopped after 11 s with `canceling statement due to lock timeout`, exit 3, and `platform_firm` was still the admin's. Run again after the lock was released: exit 0. §3a now warns that app queries can wait.
* **m1: fixed.** `ALTER ROLE xr_owner_b IN DATABASE xr_rds SET role='none'` stops the script with the RESET hint. A start-role setting in another database (`IN DATABASE postgres`) stops it too.
* **m2: gone**, along with `mode=fresh`.
* **m3: not reachable at this stage.** After CS-W1 the admin is already a member of the reader, so PostgreSQL itself refuses to build the chain `xr_admin > mid > xr_wall_reader` ("role mid is a member of role xr_wall_reader"). The guard's new message was therefore not exercised.
* **m4: fixed in §3a** (`openssl rand -hex 32` into the clipboard). Checked by reading the text only.

## New findings
**R2-M1. Major: a membership in a login role lets `xr_app` act as `xr_owner`, and the script still ends with exit 0.**
* Steps: as the admin, before the script, run `CREATE ROLE xr_owner_a LOGIN; GRANT xr_owner_a TO xr_app WITH SET TRUE`. Then run `owner-role.sql`.
* Result: the script ends with exit 0 and "xr_owner owns database xr_rds". Then, as `xr_app`: `SET ROLE xr_owner` gives `SET`, `current_user` is `xr_owner`, and `ALTER TABLE platform_firm NO FORCE ROW LEVEL SECURITY` gives `ALTER TABLE`. The internet-facing role can take down a wall.
* The same happens through a group: `GRANT xr_owner_b TO grp; GRANT grp TO xr_app`, exit 0, and then `SET ROLE xr_owner` works.
* Expected: a stop. The script's own claim at `owner-role.sql:136` is "who may act as xr_owner: the admin and the two login roles, nobody else".
* Cause: `:137-138` looks only at direct members of `xr_owner`, and `:143-145` looks only at what the login roles are members of, never at who is a member of them. PostgreSQL 16+ follows SET along the whole chain `xr_app → xr_owner_a → xr_owner`.
* 928f4fd (review r2 I5) follows the chain with a recursive query. Against its SQL, the group case stops with "grp, xr_app may act as xr_owner", exit 3. That was one run, not a full re-test.

**R2-m1. Minor: settings other than `role` on a login role made earlier are kept.**
* Cause: `:156-161` look only at `role=…`.
* `ALTER ROLE xr_owner_a SET search_path = evil, public` (schema `evil` made by the admin; the script hands it over to `xr_owner`): exit 0. Then `prisma migrate deploy` as `xr_owner_a` creates the unqualified functions in `evil` and fails at `20261118200000_fo7ts_money_settings` with `permission denied for schema evil` (`ALTER FUNCTION money_trust_answer_move() OWNER TO xr_wall_reader`). The migration is recorded as failed and blocks every later migration until a person resolves it.
* Also kept, each with exit 0:
  * `default_transaction_read_only = on`: every write fails as read-only;
  * `IN DATABASE xr_rds SET statement_timeout = '1ms'`;
  * `CONNECTION LIMIT 0`: `FATAL: too many connections for role "xr_owner_a"`.
* All of these fail loudly at the first deploy, and each needs an admin to have planted it.

**R2-m2. Minor: an `xr_owner` made earlier that owns another database keeps it.**
* Steps: the admin runs `CREATE ROLE xr_owner; GRANT xr_owner TO xr_admin; CREATE DATABASE side OWNER xr_owner`, and a table in `side` belongs to `xr_owner`. Then the script.
* Result: exit 0. `xr_owner_a` then connects to `side` as `xr_owner`, creates a table and drops `side_t`.
* Cause: the checks at `:129-154` never look at what `xr_owner` owns outside this database: `pg_database.datdba`, or shared objects in `pg_shdepend`. The owner's address therefore reaches more than the app's database.

**R2-m3. Minor: on a database with no `_prisma_migrations`, the CS-W1 guard prints a raw error, not its `stopped:` line.**
* Steps: an empty database, i.e. production's before its first migration task.
* Result: `ERROR: relation "_prisma_migrations" does not exist`, exit 3, nothing changed. PL/pgSQL plans the whole `OR` expression at `:36-37`, so the `to_regclass` short-circuit never helps, and the HINT ("Apply the migrations up to it as the admin first") is never shown. §3a only says what to do after a `stopped:` line.

**R2-m4. Minor: an `xr_owner` made earlier with extra app-role memberships passes.**
* Steps: `GRANT xr_staff_bypass TO xr_owner WITH SET TRUE, INHERIT TRUE; GRANT xr_data TO xr_owner`. Result: exit 0, and both memberships remain.
* Cause: `:150-151` accepts any app role, not only the memberships copied from the admin, though the comment says "copied from the admin … nothing else".
* No new power: the owner owns the tables already. But the role graph no longer matches the shape check's membership hash (MSIG).

## What held in round 2
* These all stop by name, with exit 3 and nothing changed:
  * an indirect chain into `xr_owner` (`mid` in `xr_owner`, `xr_app` in `mid`): "mid may act as xr_owner";
  * a login role in a group (`grp` holding `xr_staff_bypass`, `xr_owner_a` with INHERIT in `grp`);
  * a login role inside the other login role;
  * `xr_owner` with ADMIN on `xr_app`.
* Running it as `xr_app` is refused by name. As a second CREATEROLE member of `rds_superuser` (`ops`), it stops with `permission denied for table _prisma_migrations`, exit 3, in one transaction. An `xr_owner` grant made by `postgres` with INHERIT stops at `permission denied to grant role "xr_owner"`, exit 3 (a raw error, but a stop).
* Run twice: the second run gives exit 0 and only "already granted" notices.
* `tools/rds-shape-check.sh` from 33e553d on 15474–15479 gave 43/43 PASS, exit 0.

Verdict: Changes 33e553df6ccae603ad88a30351719dd6d66a7db7
