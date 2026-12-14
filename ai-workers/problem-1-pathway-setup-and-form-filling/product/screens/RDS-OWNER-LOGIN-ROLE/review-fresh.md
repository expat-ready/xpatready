# Fresh review: RDS-OWNER-LOGIN-ROLE (the owner's own login role), whole head

Head `ba4e5878bd0ce6f943245a42e093580b63da0146` on `claude/runtime-owner-login`, against `origin/main` (`git diff origin/main...ba4e5878bd`).
The tech lead chose a fresh reviewer under REVIEW.md §6, after two review rounds. I had not reviewed this PR before. I formed my view from the diff, the code and my own runs, and read `review.md` and `break-report.md` only after that.
This PR is risky (REVIEW.md §5): it touches permissions, sign-in and database roles.

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `cd …/prototype/studio && PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15451; echo exit $?` gave **48 PASS, `all passed`, exit 0**.
* My own throwaway cluster on 15455 (PostgreSQL 18; removed afterwards). The admin had CREATEROLE and CREATEDB but no BYPASSRLS, as staging's does. It owned `postgres`, a second database and a tablespace (`tsx`), and `_prisma_migrations` held the CS-W1 row. Results:
  * `owner-role.sql` ran with exit 0.
  * The current database went to `xr_owner`. `postgres`, `side` and `tsx` went back to `xr_admin`. rds-shape-check never tests this hand-back of other databases and tablespaces, but on RDS the master user owns `postgres`, so the path will run there.
  * The memberships were exactly the ones the PR claims: the login roles hold SET only on `xr_owner`, the admin holds INHERIT and SET on it, and `xr_owner` holds INHERIT and SET on `xr_wall_reader`.
  * As `xr_owner_a`: `session_user|current_user` gave `xr_owner_a|xr_owner`. `RESET ROLE` returned to `xr_owner`. `SET ROLE NONE` left a role with no rights (`has_table_privilege` gave `f`). `SET ROLE xr_wall_reader` succeeded (see Nit 1).
* Static checks:
  * 260 migrations on main, 108 of them up to and including CS-W1. No migration after CS-W1 contains `CREATE ROLE`, `ALTER ROLE` or `GRANT <role> TO`. The departure from the row holds for every migration on main today.
  * Every migration grants `TO current_user` either before CS-W1 (memberships) or on functions owned by the reader or the case lookup role. `xr_owner` inherits both, so the owner keeps EXECUTE whichever role applied them. rds-shape-check's staging-shaped cluster shows this: its rights hash (SIG) equals the first cluster's.

## Correctness, least privilege, rollback
* **Every refusal rolls back.** The file is one `BEGIN … DO … COMMIT` with `\set ON_ERROR_STOP on`, so every `RAISE`, including the ones after `REASSIGN` (owner-role.sql:133-184), aborts before `COMMIT`. The rds-shape-check line "…after the refusals every membership is still the first cluster's" shows it. The CS-W1 guard runs before any change (owner-role.sql:37-44).
* **Least privilege.** `xr_owner` is NOLOGIN with no CREATEROLE, BYPASSRLS, CREATEDB, SUPERUSER or REPLICATION, and holds ADMIN on no role.
  * Its only memberships are the admin's own app-role memberships, copied without ADMIN (owner-role.sql:95-100). The check at owner-role.sql:158-164 caps them at the admin's.
  * The login roles hold SET only, and owner-role.sql:150-155 rejects anything more.
  * Owner-role.sql:143-148 now walks every chain down from `xr_owner` (review r2 I5 and break R2-M1, fixed at 928f4fd). A group or another login role on that chain is caught too.
  * The SET membership on `xr_wall_reader` is needed: on PostgreSQL 16+ a migration that runs `ALTER FUNCTION … OWNER TO xr_wall_reader` must be able to SET ROLE to the reader. The PR's step-4 mutation shows it fails without that membership.
* **Default privileges.** `REASSIGN OWNED` does not move default privileges, so owner-role.sql:118-131 is needed. The step-6 mutation in the PR body shows this. Global defaults, WITH GRANT OPTION and schema-type defaults stop the script rather than being copied wrongly.
* **Departure from the row ("every migration on main as the new role"): sound.**
  * On PostgreSQL 16+, a role made by a non-superuser with CREATEROLE leaves its maker holding ADMIN on it, granted by the bootstrap superuser. Nobody on RDS can revoke that.
  * An owner that made the wall roles could therefore make `xr_app` the reader.
  * Keeping the two migrations that make roles with the admin is the safer reading of "least grants". It is stated openly, and it is the tech lead's call (PR Question 3). Staging is past CS-W1, so on staging the row's wording holds in full.

## The app as `xr_owner` (current_user) / `xr_owner_a` (session_user)
* Nothing in `api/src` reads `session_user` or names `xr_admin`.
* `firm-scope.ts:101`: `firmInTransaction` refuses only when `current_user` is `xr_app`. `xr_owner` passes, as the admin did.
* `firm-scope.ts:655` (`appRoleProblems`) and `:692` (`probeWalls`) run on the app pool, which uses `APP_DATABASE_URL`, so they are unaffected.
* `secret-box/stores.ts:171`, `front-office/firm-seed.ts:171` and `register/holds/adapter.ts:47` check `rolbypassrls OR rolsuper` for `current_user`. That gives `false` for `xr_owner`, the same as staging's admin (no BYPASSRLS), so they behave as on staging today. `platform_sealed_store_counts` stays executable through the reader: the rds-shape line "the sealed-store count runs for the owner" passes.
* `platform/jobs/platform-jobs.ts:45`: pg-boss connects with `DATABASE_URL` (CDK `service.ts:220`, the owner's secret). `xr_owner` owns the database, so it may `CREATE SCHEMA`. The existing `pgboss` schema is reassigned to `xr_owner`. Job handlers run on the app's walled pool (`withFirm` / `asJob`), not as the owner. The breaker started pg-boss 12.38 as `xr_owner_a` (break round 1, "What held").
* `firms.ts:114` (`fillCaseFirmIdsOnStart`) runs `case_firm_backfill()` on the owner's address. Its EXECUTE is part of the matching rights hash.

## Runbook §3a
It is accurate and contains no values: placeholders only, `\password` for each password, `openssl rand -hex` piped to the clipboard, and step 7 prints only the user name. The step order is right: secret version, then deploy, then the migration task, then §8 step 1. Rollback is correct, because the admin keeps `xr_owner`'s rights with INHERIT.

## Findings
1. **Nit.** Bug class: incomplete statement of access. `deploy/RUNBOOK-secrets.md:61` and `:62` say `xr_owner` has no BYPASSRLS and that "on its own a login role holds no right". Both are true, but a session on the owner's address can `SET ROLE xr_wall_reader`, which has BYPASSRLS, and read every firm's rows (checked above). The admin's address could do the same before this PR, and migrations need it, so this is not a regression. Fix: add one clause to the bullet, for example "it may SET ROLE to the BYPASSRLS reader (migrations hand it functions), as the admin may: treat the owner's address as able to read every firm".
2. **Nit.** Bug class: unclear step. `deploy/RUNBOOK-secrets.md:73-74`: step 2's `psql … -f` exits when it finishes, so step 3's "Same session" is a new `psql` session. Also, `deploy/owner-role.sql` is a path relative to `prototype/studio/` on a machine that may be CloudShell. Fix: "Open `psql` as the admin again (no `-f`)", and say the file comes from the reviewed commit of the repository (for example `git show <sha>:…/deploy/owner-role.sql > owner-role.sql`).

Earlier rounds, checked after forming this view: review r1 I1 and N1-N3, review r2 I5 and Nits 6-7, break r1 M1-M3 and m1-m4, and break r2 R2-M1 and R2-m1 to m4. Each is answered in the PR body and shown by a passing rds-shape-check line. The fixes after round 2 (928f4fd, ba4e5878bd) had no reviewer until this review. Their lines pass in my run, and my own checks above found no hole in them.

## Done when
* **Every migration on main applies as the new role, and `xr_admin` is never used:** met for all 152 migrations after CS-W1, on both cluster shapes. The server's connection-log count shows no admin session after the hand-over. The departure is sound (above).
* **PF-12 wall checks pass:** the RDS-shaped wall lines pass as the owner. `tests/check_pf12_walls.ts` runs on the lane's superuser cluster and this PR does not change it. That is PR Question 2, for the tech lead.
* **Staging runbook ends with §8 step 1 printing the new role:** written (§3a step 7), not yet run. It needs the founder's AWS session.

## Journey test (reviewer role)
Not applicable: there is no screen and no app code, and :4400 is unchanged. No journey can be walked, so no score out of 10 is given, and no journey-test report was written.

## Questions (left-out work, P-582)
* **A guard for future migrations.** `tools/rds-shape-check.sh` is not in CI (nothing under `.github` names it), and `tests/check_pf8b_f4_migrations.ts` only points to it. A future migration with `CREATE ROLE`, `ALTER ROLE`, `GRANT <role> TO` or a BYPASSRLS need would pass CI, which runs as a superuser. It would then stop staging's migration task as `xr_owner`. The failure would be loud, not silent. Suggested row: a static check in `check_pf8b_f4_migrations.ts` that no migration after CS-W1 does these, naming the admin-run path in RUNBOOK §3a.
* PR Questions 1-5 stand as written. The breaker's pre-existing `case_client_validate_link_check()` note is PR Question 5, so it is not repeated here.

**Verdict: Approve.** No Important is open. The two Nits do not block.

Fresh reviewer: Approve ba4e5878bd0ce6f943245a42e093580b63da0146

## Head 7bdcd27 (diff only: `git diff ba4e5878bd..7bdcd27686`)
**0 Important, 0 Nit, 0 Pre-existing.** The diff changes only the RUNBOOK-secrets.md §3a wording and the records (this file, the PR body). There is no SQL, check-script or app change.
* **Nit 1: fixed.** A new §3a bullet (RUNBOOK-secrets.md:62) says the owner's address can `SET ROLE xr_wall_reader`, a BYPASSRLS role, as the admin's could. It says the row narrows role-making and the admin password, not data access, and that the owner's address stays as secret as the admin's. This matches what I checked on 15455.
* **Nit 2: fixed.** Step 3 now opens "A new `psql` session as the admin". The new step 0 takes the file from a sparse checkout and runs from `…/prototype/studio`, so `deploy/owner-role.sql` is found. In step 0, `sparse-checkout set` replaces §7's path list rather than adding to it ("the same … as §7"). That does no harm, so it is not a finding.

Fresh reviewer: Approve 7bdcd2768638ea50e0b3d57922fdfc8ba91d3d41
