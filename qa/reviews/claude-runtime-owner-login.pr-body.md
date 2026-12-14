Title: runtime: RDS-OWNER-LOGIN-ROLE — the owner's address signs in as its own login role, not xr_admin

No app code, no migration, no shared contract. Adds `deploy/owner-role.sql` (a person's one-time SQL, run as the admin) and changes `tools/rds-shape-check.sh` and `deploy/RUNBOOK-secrets.md` (`deploy/` is founder-merged).

## Explainer
What changed: the database login that runs migrations and the job runner gets its own roles. `xr_owner` owns every table and runs every migration; it never signs in. Two login roles, `xr_owner_a` and `xr_owner_b`, take turns in the owner's address and start every session as `xr_owner`. The RDS admin (`xr_admin`) is then used only by a person in an emergency.
Why: Lead 9's ruling (14 Dec, option (b) on RDS-ROTATION-INSIGHTS's question). Today `xr/<stage>/DATABASE_OWNER_URL` signs in as `xr_admin`, so the RDS-managed rotation of the admin password would stop the job runner and migrations. RDS-ROTATION-INSIGHTS's staging deploy waits on this row.
What could break: nothing on merge. No app code, task definition or CDK resource changes. The change on staging is a person's runbook step (§3a) under the founder's AWS session. If it stops part-way, its one transaction leaves the database as it was. After step 4, rollback puts the previous secret version back, and `xr_admin` keeps `xr_owner`'s rights.

## What and why
Row **RDS-OWNER-LOGIN-ROLE**. Its text is on `claude/answers-records-1214-next` at 5dfb0441 and reaches main with that records PR.
* `deploy/owner-role.sql` (new) is psql, run once by a person as the admin, in one transaction. Run again, it changes nothing new.
  1. It makes `xr_owner` NOLOGIN NOSUPERUSER NOCREATEDB NOREPLICATION. With `mode=fresh` it also gets CREATEROLE BYPASSRLS. With `mode=handover` it gets NOCREATEROLE NOBYPASSRLS.
  2. It makes `xr_owner_a` and `xr_owner_b` LOGIN with no password and no rights of their own. Each holds a SET-only membership in `xr_owner` and has `ALTER ROLE … SET role = 'xr_owner'`.
  3. The admin becomes a member of `xr_owner` (INHERIT, SET). This is for emergencies, and REASSIGN needs it.
  4. It copies the admin's memberships in the app's roles (SET and INHERIT on `xr_wall_reader` and `xr_case_lookup`) to `xr_owner`, without ADMIN.
  5. It runs `REASSIGN OWNED BY` admin `TO xr_owner`. On PostgreSQL 18 that also moves every other database the admin owns, so the script hands those straight back in the same transaction. The current database goes to `xr_owner`.
  6. It sets the admin's default privileges (to `xr_data` and the reader on new tables, sequences and functions) for `xr_owner` too.
  7. It checks the result and stops if anything is wrong.
  It also stops if the reader is a member of the admin (PF-12's loop), naming the one REVOKE that fixes it.
* **Which migrations need CREATEROLE (the row asks):** only `20261116013000_pf12_firm_walls` (it makes `xr_app`, `xr_data`, `xr_staff_bypass` BYPASSRLS and `xr_wall_reader` BYPASSRLS, with GRANT and ALTER ROLE) and `20261118090000_csw1_firm_id` (it makes `xr_case_lookup`). PostgreSQL lets only a BYPASSRLS role make a BYPASSRLS role, so those two also need BYPASSRLS. Every later migration applies as an owner with no CREATEROLE and no BYPASSRLS (proved below). So `mode=fresh` grants them only for an empty database's first migrations, and `mode=handover` takes them away afterwards.
* `tools/rds-shape-check.sh`:
  * The main cluster: the admin runs `owner-role.sql mode=fresh`, the one admin step. After that, every migration and every check runs as `xr_owner_a`. The server's connection log (`log_connections=authorization`) shows no `xr_admin` session from then on. Owners are checked (the admin owns nothing). Then `mode=handover` narrows the owner, and a second run changes nothing.
  * The four stop paths now migrate as the owner: no BYPASSRLS → PF-12 stops naming `xr_owner`; verbose logs; a pre-existing membership of `xr_app` in the owner; the rds_superuser chain.
  * Two new staging-shaped clusters. The admin migrates up to CS-W1, or all but the last 3. Then `mode=handover`, then the rest applies as the owner (no CREATEROLE, BYPASSRLS, CREATEDB). After that: `migrate status` is up to date; the admin owns nothing; the reader reads and writes every table; every role's rights (`xr_owner` included) on every table, sequence and function, and every owner, hash the same as the fresh database's; the walls hold for `xr_app`; and the admin opens no session.
* `deploy/RUNBOOK-secrets.md`: new §3a (staging steps with exit codes, never a value; the next turn; rollback; production's order). Its last step is RDS-ROTATION-INSIGHTS's §8 step 1 command (inlined, since §8 is not on main yet), which must print `xr_owner_a`. §3's database bullet points to it.
* **CDK (`deploy/cdk/lib/`) is not changed:** `xr/<stage>/DATABASE_OWNER_URL` stays the same secret. Only its value moves to `xr_owner_a` (§3a step 4), and the task definitions point at the secret. That keeps this PR clear of RDS-ROTATION-INSIGHTS's CDK files.

## Plan
1. owner-role.sql (done). 2. RDS-shape proof as the new role, fresh and handover, with mutations (done). 3. Runbook §3a (done). 4. Reviewer and breaker (schema and permissions) on the exact head. 5. Staging: the founder's AWS session runs §3a; then RDS-ROTATION-INSIGHTS's deploy may go. Production stays on hold.

## Done when (stop after 3 tries)
* On an RDS-shaped database (`tools/rds-shape-check.sh`), every migration on main applies as the new role, and `xr_admin` is never used. **Met:** `PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15431` gives 53 PASS, `all passed`, exit 0. The one admin step is the person's `owner-role.sql`; the connection-log lines show no admin session after it.
* The PF-12 wall checks (`tests/check_pf12_walls.ts`) pass. **Met:** 111 passed, exit 0, on the lane's own cluster (see Questions 2); the RDS-shaped wall lines pass as the owner in `rds-shape-check.sh`.
* A staging runbook (steps and exit codes, never a value) ends with §8 step 1 printing the new role's name. **Written:** RUNBOOK-secrets.md §3a step 7. **Not run yet:** it needs the founder's AWS session (this lane has no AWS access).

Mutation: owner-role.sql step 5 (default privileges for xr_owner) removed -> `tools/rds-shape-check.sh` fails "the reader may still read and write every table" (129) and "every role's rights … the same as the fresh database's", exit 1; restored, exit 0
Mutation: owner-role.sql step 3 (the admin's memberships copied to xr_owner) skipped -> `tools/rds-shape-check.sh` fails both handover clusters ("must be owner of function money_trust_request_write", "must be able to SET ROLE xr_case_lookup"), 8 failed, exit 1; restored, exit 0

## Checks and results
* `PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15431`: 53 PASS, all passed, exit 0 (on main before this change: all passed, exit 0)
* `run-suites.sh --changed origin/main..HEAD` (at 530b07ca61): 26 chosen, exit 1. 22 passed, `check_screen01_api.ts` is quarantined, and 2 failed from clashes, not code. `check_pf8b_f7_data_walls.ts` ("cluster started" failed): its default port 15461 was in the breaker agent's port range, which was running at the same time. `check_pf4_identity.ts` (database `xr_studio_pf4` missing mid-run): another run at the same time. Each was re-run alone on its own usage line: f7 on port 15491, 17/17, exit 0; pf4 on an isolated copy (`isolated.sh … start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`, then `tsx --tsconfig api/tsconfig.json tests/check_pf4_identity.ts 18541`), 121/121, exit 0. Neither suite reads the changed files: run-suites chose them by name match.
* `tsx --tsconfig api/tsconfig.json tests/check_pf12_walls.ts` (the PF-12 wall checks, on the lane's cluster): 111 passed, 0 failed, exit 0
* `node product/tools/graph.mjs --check`: exit 0
* `node tools/count-any.mjs --against origin/main`: 413 at base, 413 now, exit 0

## Review round 1 (reviewer agent on 62a61c5b92e658fbef076f976f8ad2240501f2c7: Changes, 1 Important, 3 Nits; `product/screens/RDS-OWNER-LOGIN-ROLE/review.md`)
* I1 (a second run fails where the admin has no BYPASSRLS, as staging's has none: PostgreSQL 16+ refuses even a restated NOBYPASSRLS): fixed in the next commit. ALTER ROLE now names only the attributes that must change. A BYPASSRLS change the admin cannot make stops with a `stopped:` line. The first handover cluster now runs with an admin without BYPASSRLS, and `mode=handover` twice passes there ("run again changes nothing and passes (admin BYPASSRLS: f)").
* N1 (tablespaces the admin owns are moved by REASSIGN): fixed; they are handed back like the other databases.
* N2 (no lock timeout while the job runner is live): fixed with `SET LOCAL lock_timeout = '10s'`. Nothing changes on a timeout; run it again.
* N3 (default privileges WITH GRANT OPTION or on schemas): fixed; the script stops on either and names it (no migration sets them).
* Reviewer's question (pg-boss never started as `xr_owner_a`): see Questions 4.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("owner login", "xr_owner", "DATABASE_OWNER_URL"), open PRs (records PRs included: #7021, #6995 name it only as this row), main's code (`xr_owner` appears nowhere) and qa/BUGS.md; none. RDS-ROTATION-INSIGHTS only checks and stops; PF-8b-f5..f8 shaped the roles, not the owner's login.

## Docs
Docs read: none (no new library API). The PostgreSQL 18.3 behaviour this relies on was tried on the installed server (`/usr/lib/postgresql/18/bin`, the same major version as RDS 18.3), because neither Context7 nor postgresql.org is reachable from this lane: `ALTER ROLE … SET role` starts the session as that role (and `RESET ROLE` returns to it); `REASSIGN OWNED` needs the privileges of the target role and also moves every other database the old role owns; `ALTER ROLE` may not name SUPERUSER or REPLICATION unless run by a superuser.

## On the demo
Nothing changes on :4400 (no app code). Cost US$0 (local throwaway clusters only).

## Questions
1. Question for the tech lead: how does a person reach staging's database as the admin (the way `xr_app`'s password was set)? The repository does not say, and §3a says "not known". Recommendation: AWS CloudShell in a VPC environment in the database's subnets, with psql; the founder runs it.
2. Question for the tech lead: `tests/check_pf12_walls.ts` builds its scratch databases on the lane's superuser cluster (54329, `xr_studio`), not on an RDS shape. The RDS-shaped wall lines run as the owner in `rds-shape-check.sh`. Recommendation: count that as the row's "PF-12 wall checks pass", and run check_pf12_walls as it is for no regression. Making it RDS-shaped would be a row of its own.
4. pg-boss was not started as `xr_owner_a` here; only `prisma migrate deploy` and psql ran as it. Not verified here: whether pg-boss does anything that depends on the session's role; its schema, if the admin made it, is moved to `xr_owner` by REASSIGN. Recommendation: §3a step 5's health check plus one job run on staging is the proof.
3. Production's empty database needs `mode=fresh` (CREATEROLE BYPASSRLS) before the first migrations, then `mode=handover`. Recommendation: keep that order in §3a and decide nothing more until production's hold is lifted.

Context share: about 40 %.
