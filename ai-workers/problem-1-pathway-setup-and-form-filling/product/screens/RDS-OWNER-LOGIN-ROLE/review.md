# Review round 1: RDS-OWNER-LOGIN-ROLE (the owner's address signs in as its own login role)

Branch `claude/runtime-owner-login`, head `62a61c5b92e658fbef076f976f8ad2240501f2c7`, diff against `origin/main`. Risky PR (permissions, sign-in), so REVIEW.md §5 applies.

**1 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15451`: 51 PASS, `all passed`, exit 0. This matches the PR body.
* I ran my own probe on a throwaway PG 18 cluster (port 15460). The admin had LOGIN CREATEROLE CREATEDB NOSUPERUSER, was a member of `rds_superuser`, and owned a second database and a tablespace. I ran `owner-role.sql mode=handover` twice, once with an admin that has BYPASSRLS and once with an admin that does not. The results are in findings 1 and 2.
* App code with `current_user = xr_owner` and `session_user = xr_owner_a`:
  * `appRoleProblems` and `probeWalls` (`api/src/platform/firm-scope.ts:654`, `:692`) run on the xr_app pool (`appDatabaseUrl`, `APP_DATABASE_URL`), so the owner's role does not affect them.
  * The `set_config('role', …)` at `firm-scope.ts:603` runs only on that walled pool.
  * The owner-side checks all read `current_user`, never `session_user`: `holds/adapter.ts:47`, `secret-box/stores.ts:172`, `front-office/firm-seed.ts:171`. After the handover, xr_owner is NOBYPASSRLS, as staging's xr_admin is, so the same paths are taken.
  * The pg-boss schema is moved to xr_owner by REASSIGN.
  * `RESET ROLE` returns to xr_owner. `SET ROLE NONE` drops to xr_owner_a, which has no rights (checked: `permission denied for table t`).
  * I found nothing that breaks. The job runner itself was not started as xr_owner_a (see Questions).
* SQL design:
  * It is least-privilege. The login roles hold SET-only, non-INHERIT memberships. Step 3 copies memberships without ADMIN. CREATEROLE and BYPASSRLS are given only for the two named migrations, and mode=handover takes them away.
  * It runs in one transaction. On an error, ON_ERROR_STOP closes the session, so the transaction rolls back.
  * The other databases moved by REASSIGN are handed back. I confirmed this: `other|xr_admin`.
  * The guard against the PF-12 loop (the PF-12 firm walls) comes before any change.
* The runbook §3a contains no secret values. Step 7 is RDS-ROTATION-INSIGHTS §8 step 1 and prints only the user name.

## Findings

1. **Important.** Bug class: claim not proven (the test's admin does not match RDS).
   * **Where:** `deploy/owner-role.sql:59` and `:69`; `tools/rds-shape-check.sh:20` and `:52-122` (every cluster is started `bypass`).
   * **What happens:** on a re-run, the script runs `ALTER ROLE xr_owner … NOBYPASSRLS` and `ALTER ROLE xr_owner_a/_b … NOBYPASSRLS`. PostgreSQL 16 and later refuses any BYPASSRLS clause in ALTER ROLE unless the caller has BYPASSRLS. With an admin without BYPASSRLS, my probe gave:
     * run 1: exit 0;
     * run 2: `ERROR: permission denied to alter role / DETAIL: Only roles with the BYPASSRLS attribute may change the BYPASSRLS attribute`, exit 3.
   * **Why it matters on staging:** the records say staging's admin is this shape ("RDS xr_admin has neither" superuser nor BYPASSRLS, `product/history/STATE-2026-11-22-1709-…md:7`; also `RUNBOOK-secrets.md:90`). Every cluster in rds-shape-check gives `xr_admin` BYPASSRLS, so two claims are proven only for an admin staging does not have:
     * "Run again, it changes nothing new" (`owner-role.sql:19`, `RUNBOOK-secrets.md:63`);
     * a person may re-run §3a step 2.
   * **Impact:** the failure is safe (nothing changes, because of the transaction). But the error has no `stopped:` line, so it falls outside the runbook's guidance at `RUNBOOK-secrets.md:68`.
   * **Fix (root cause):**
     * In the ALTER branches, name CREATEROLE and BYPASSRLS only when the role's current value differs, the same way SUPERUSER and REPLICATION are already handled at `:54`.
     * Add an rds-shape-check line: in one staging-shaped cluster, after the admin's migrations, `ALTER ROLE xr_admin NOBYPASSRLS` as postgres, then run `mode=handover` twice. Both runs must exit 0.
2. **Nit.** Bug class: side effect outside the database.
   * **Where:** `owner-role.sql:86-93`.
   * **What happens:** `REASSIGN OWNED` also moves tablespaces the admin owns, and they are not handed back. In my probe, `ts|xr_owner` after the run; only databases are handed back.
   * **Fix:** hand back `pg_tablespace` rows with `spcowner = admin` the same way as databases, or stop with a message if any exist.
3. **Nit.** Bug class: lock held on a live database.
   * **Where:** `owner-role.sql:90` and `:94`, run while staging's service is up (§3a step 2).
   * **What happens:** REASSIGN and ALTER DATABASE take ACCESS EXCLUSIVE on every owned table and hold it until COMMIT, while the job runner, still signed in as xr_admin, polls pg-boss. A deadlock rolls everything back safely, but a long lock wait stalls requests.
   * **Fix:** `SET LOCAL lock_timeout = '5s'` after `BEGIN`, and one runbook line: "a lock time-out: nothing changed, run it again".
4. **Nit.** Bug class: incomplete copy.
   * **Where:** `owner-role.sql:101-107`.
   * **What happens:** the default-privileges copy drops `is_grantable` (WITH GRANT OPTION). For `defaclobjtype = 'n'` it would emit `IN SCHEMA … ON SCHEMAS`, which PostgreSQL rejects.
   * **Fix:** carry `WITH GRANT OPTION` when `a.is_grantable`, and treat `'n'` like the global case (stop with a message). No migration sets either today.

## Done when
* **Every migration on main applies as the new role on an RDS-shaped database, and xr_admin is never used:** met. Fresh, and both handover shapes, pass. The connection log shows no xr_admin session after the one step.
* **PF-12 wall checks pass:** the wall lines in rds-shape-check pass as the owner. `tests/check_pf12_walls.ts` was not run here (it needs the lane's cluster on 54329); `pr-suites` covers it. That is the PR's Question 2, for the tech lead.
* **The staging runbook ends with §8 step 1 printing the new role's name:** written (§3a step 7). It cannot be run without the founder's AWS session, which is correct for this lane.

## Journey test (reviewer role)
Not applicable. There is no screen and no app code, and :4400 is unchanged. No journey can be walked, so no score out of 10 is given; giving one would be made up.

## Questions (left-out work, P-582)
* The job runner (pg-boss start, its schema migration, one job) was never started as `xr_owner_a`. Only `prisma migrate deploy` and psql were run as that role. Suggestion: one line in rds-shape-check that starts pg-boss against the owner's login role. Otherwise §3a step 5 is the first real proof.
* rds-shape-check models the RDS admin with BYPASSRLS, but the records say staging's admin has none. This mismatch predates the PR and is the root of finding 1. The tech lead should decide whether the whole tool should model a non-BYPASSRLS admin. If so, the earlier migrations would need RDS's own exemption, which plain PostgreSQL does not have.

**Verdict: Block** (on the skill's terms). Fix finding 1, then ask for round 2 (diff only).

Reviewer: Changes 62a61c5b92e658fbef076f976f8ad2240501f2c7

# Review round 2: diff only (`62a61c5b92..33e553df6c`)

Head `33e553df6ccae603ad88a30351719dd6d66a7db7`. I read only the diff since round 1: `deploy/owner-role.sql`, `tools/rds-shape-check.sh`, `deploy/RUNBOOK-secrets.md` §3a, and the PR body. The break report was read for context only. Risky PR (permissions, sign-in), so REVIEW.md §5 applies.

**1 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15451; echo exit $?` gave 43 PASS, `all passed`, exit 0. This matches the PR body's count.
* I ran my own probe on a throwaway PG 18 cluster (port 15460, removed afterwards). It is RDS-shaped: the admin is non-superuser with CREATEROLE, CREATEDB and BYPASSRLS, and is a member of `rds_superuser`. It had a stub `_prisma_migrations` row for CS-W1. Results are in finding 5 and below.
* Rollback of a refusal on a database that has not been handed over yet:
  * Setup: a new database, the admin owns table `t2`, `xr_owner_b VALID UNTIL '2030-01-01'`, and `GRANT xr_owner TO xr_app` made as postgres.
  * Result: `stopped: xr_app may act as xr_owner`, exit 3.
  * Afterwards `t2` and the database are still `xr_admin`'s, and the expiry is still `2030-01-01`. The refusal happens after REASSIGN (step 6) and is still fully undone: the error closes the psql session with the transaction open.

## Round-1 findings
* **I1 (a re-run fails for an admin without BYPASSRLS): fixed, root cause.**
  * `owner-role.sql:57-64` and `:74-81` name an attribute only when it must change.
  * A BYPASSRLS removal the admin cannot make stops with a `stopped:` line (`:60-63`, `:78-80`).
  * Proved by two lines, both PASS: `rds-shape-check.sh:107-109` (the re-run passes and leaves `SIG` and `MSIG` unchanged) and `:142-143` (the staging-shaped hand-over, with `xr_admin NOBYPASSRLS` set before the first run).
* **N1 (tablespaces): fixed** (`owner-role.sql:103`, `:108-110`).
* **N2 (lock wait): fixed** (`owner-role.sql:26`, runbook "Locks" bullet). See Nit 7 for the wording.
* **N3 (default privileges WITH GRANT OPTION or on schemas): fixed.** `owner-role.sql:115-119` stops by name instead of copying wrongly.

## The design change: is "Departure from the row" sound and honestly stated?
* **Sound.**
  * The two role-making migrations are the only ones: a grep of `prisma/migrations/*/migration.sql` for CREATE ROLE finds `20261116013000_pf12_firm_walls` and `20261118090000_csw1_firm_id` only.
  * PostgreSQL 16+ grants the maker ADMIN, and a non-bootstrap role cannot revoke that grant. That is the right reason not to let `xr_owner` make roles.
  * The script refuses to run before CS-W1 (`owner-role.sql:36-40`).
  * It refuses an `xr_owner` holding ADMIN on any role (`:150-154`).
  * `rds-shape-check.sh:74-75` proves `xr_owner` holds ADMIN on nothing.
  * The breaker's M1 therefore cannot come back through this script.
* **Honestly stated.**
  * The PR body names the row's words, says what it does instead, and gives the counts. I checked them: 260 migrations, 108 up to CS-W1, so 152 apply as the owner.
  * It puts the choice to the tech lead (Question 3).
  * It is right that staging, being past CS-W1, sees no difference.
  * One wording slip on production is Nit 6.

## Findings (new, all inside the diff)
5. **Important.** Bug class: incomplete guard (a membership chain left unchecked).
   * **Where:** `deploy/owner-role.sql:136-148`.
   * **The claim:** the comment says "who may act as xr_owner: the admin and the two login roles, nobody else". The test line `rds-shape-check.sh:74-75` says "only the admin and the two login roles may act as it (break M1, M2)".
   * **The gap:** the guard checks who is a direct member of `xr_owner` (`:137-138`) and what the login roles hold (`:143-145`). It never checks **who is a member of `xr_owner_a`/`_b`**. Each login role has SET on `xr_owner`, so a role granted a login role can `SET ROLE xr_owner`. From there it can `SET ROLE xr_wall_reader` (BYPASSRLS).
   * **Probe:** an `xr_owner_a` made beforehand, then `GRANT xr_owner_a TO xr_app`, then `owner-role.sql`. The script printed `xr_owner owns database xr_rds` and exited 0. Then, as `xr_app`:
     * `set role xr_owner; select current_user` gave `xr_owner`;
     * `set role xr_wall_reader` gave `xr_wall_reader|t` (BYPASSRLS).
   * **Scope:** this is the same pre-existing-extras class as the breaker's M2, which this diff claims to close.
   * **What limits it:** the app's start-up check (`api/src/platform/firm-scope.ts:654`, `pg_has_role(current_user, owner, 'MEMBER')`) would refuse to serve. I checked: `pg_has_role('xr_app','xr_owner','MEMBER')` is `t`. That covers `xr_app` and the roles it may SET to. Any other login role granted `xr_owner_a`/`_b` passes silently.
   * **Fix (root cause):**
     * In step 6, also refuse any `pg_auth_members` row with `roleid` in (`xr_owner_a`, `xr_owner_b`) and a member other than the admin. The admin's own row is the creator's ADMIN-only grant.
     * Add one refusal line to rds-shape-check: `GRANT xr_owner_a TO xr_app` stops it, naming it, and `MSIG` is unchanged afterwards.
6. **Nit.** Bug class: record says a different order from the one it proves.
   * **Where:** `deploy/RUNBOOK-secrets.md` §3a "Production".
   * **What it says:** "the first migration task runs as the admin, as staging's did". That task applies every migration on main, so on production none of today's 260 would apply as `xr_owner`. The same paragraph then says `rds-shape-check.sh` "runs that order: admin up to CS-W1".
   * **What the test covers:** the order the paragraph describes is the staging-shaped cluster's (`:132-154`), which also passes. So nothing is unproven, but the two orders are mixed up.
   * **Fix:** say "the staging-shaped cluster in rds-shape-check runs that order", or have production's first task stop at CS-W1. The PR body's "152 of 260" is right only for the second choice.
7. **Nit.** Bug class: wording understates a wait.
   * **Where:** the runbook's "Locks" bullet and `owner-role.sql:24-25`.
   * **What it says:** "app queries on a busy table may wait up to 10 s".
   * **What happens:** once the script holds a table's lock, app queries on that table wait until COMMIT, which is the rest of the script's run, not 10 s.
   * **Fix:** "…may wait until the script ends (seconds)".

## What held (checked, no finding)
* **Each refusal really rolls back.** Every check is a `RAISE EXCEPTION` inside the one `DO` block between `BEGIN` and `COMMIT`, run with `ON_ERROR_STOP`. I confirmed this above for ownership and expiry, and `rds-shape-check.sh:167` confirms it for memberships.
* **The CS-W1 check** reads `finished_at` and `rolled_back_at`.
* **The loop guard** now follows the whole chain and names it (break m3).
* **The database-level start role check** (`:156-161`) needs exactly the two role-level `role=xr_owner` settings and no other `role=` setting.
* **The membership hash** (`MSIG`) covers every `pg_auth_members` row touching an `xr%` role with its three options. It is equal across the fresh cluster, the staging-shaped cluster, the re-run and the refusals.
* **The stop paths** (`rds-shape-check.sh:112-130`) are main's again, run as `xr_admin`.
* **The staging-shaped cluster:**
  * The admin applies all but the last 3 migrations, then loses BYPASSRLS before the hand-over (staging's shape).
  * Its `SIG` (rights and owners) and `MSIG` equal the first cluster's.
  * The connection log shows no admin session afterwards.
* **Runbook §3a otherwise matches the script:** the NOTICE text, the `stopped:` lines, the clearing of an expiry, the step-3 role and `admin_option` checks, and `openssl rand -hex 32` (no URL-encoding). It holds no values.

## Done when (round 2)
* **Every migration on main as the new role, `xr_admin` never used:** met for every migration after CS-W1 on both cluster shapes. The departure is sound and stated, and it is the tech lead's call (PR Question 3).
* **PF-12 wall checks pass:** unchanged from round 1. The RDS-shaped wall lines pass as the owner.
* **The runbook ends with §8 step 1 printing the new role:** written (step 7), not run (no AWS session in this lane).

## Journey test (reviewer role)
Not applicable, as in round 1: no screen and no app code, and :4400 is unchanged. No score is given.

## Questions (left-out work, P-582)
* The admin itself remains a way to reach `xr_owner` for any role granted the admin, on purpose (the emergency route). Anything already granted the admin on RDS (`rds_superuser` sits above it, not below) can be checked by the person at §3a step 3 if the tech lead wants it named.
* My round-1 question on pg-boss is answered: the breaker started pg-boss 12.38 as `xr_owner_a` (PR body).

**Verdict: Block.** This is round 2, and Important 5 is open (REVIEW.md §6: the tech lead decides). Fix: one more refusal in `owner-role.sql` step 6 for members of the login roles, plus its rds-shape-check line. A push after this is round 3 and needs the `Lead allows round 3:` line.

Reviewer: Block 33e553df6ccae603ad88a30351719dd6d66a7db7
