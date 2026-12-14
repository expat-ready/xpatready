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
