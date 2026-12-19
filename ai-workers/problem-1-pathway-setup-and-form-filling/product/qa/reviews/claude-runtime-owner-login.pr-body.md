Title: runtime: RDS-OWNER-LOGIN-ROLE — the owner's address signs in as its own login role, not xr_admin

No app code, no migration, no shared contract. Adds `deploy/owner-role.sql` (a person's one-time SQL, run as the admin) and changes `tools/rds-shape-check.sh` and `deploy/RUNBOOK-secrets.md` (`deploy/` is founder-merged).

## Explainer
What changed: the database login that runs migrations and the job runner gets its own roles. `xr_owner` owns every table and runs every migration; it never signs in. Two login roles, `xr_owner_a` and `xr_owner_b`, take turns in the owner's address and start every session as `xr_owner`. The RDS admin (`xr_admin`) is then used only by a person in an emergency.
Why: Lead 9's ruling (14 Dec, option (b) on RDS-ROTATION-INSIGHTS's question). Today `xr/<stage>/DATABASE_OWNER_URL` signs in as `xr_admin`, so the RDS-managed rotation of the admin password would stop the job runner and migrations. RDS-ROTATION-INSIGHTS's staging deploy waits on this row.
What could break: nothing on merge. No app code, task definition or CDK resource changes. The change on staging is a person's runbook step (§3a) under the founder's AWS session. If it stops part-way, its one transaction leaves the database as it was. After step 4, rollback puts the previous secret version back, and `xr_admin` keeps `xr_owner`'s rights.

## What and why
Row **RDS-OWNER-LOGIN-ROLE**. Its text is on `claude/answers-records-1214-next` at 5dfb0441 and reaches main with that records PR.
* `deploy/owner-role.sql` (new) is psql, run by a person as the admin, in one transaction, on a database where the admin has applied at least `20261118090000_csw1_firm_id`. Run again, it changes nothing new. It:
  1. makes `xr_owner` NOLOGIN, with none of SUPERUSER, REPLICATION, CREATEDB, CREATEROLE or BYPASSRLS. ALTER ROLE names only what must change, so an admin without BYPASSRLS (staging's) can re-run it;
  2. makes `xr_owner_a` and `xr_owner_b` LOGIN, with no password, no rights and no expiry. Each holds SET only on `xr_owner` and has `ALTER ROLE … SET role = 'xr_owner'`;
  3. makes the admin a member of `xr_owner` (INHERIT, SET), for emergencies and for REASSIGN;
  4. copies the admin's SET and INHERIT memberships in the app's roles (`xr_wall_reader`, `xr_case_lookup`) to `xr_owner`, never ADMIN;
  5. runs `REASSIGN OWNED BY` admin `TO xr_owner`, then hands back to the admin any other database and tablespace that REASSIGN moved (PostgreSQL 18 moves them all); this database goes to `xr_owner`;
  6. sets the admin's default privileges for `xr_owner` too;
  7. checks the result, or stops with a `stopped:` line, changing nothing.
  It also stops on: CS-W1 not applied; PF-12's loop, where the reader is a member of the admin (the line names the chain); a role made outside the script with something extra (another member of `xr_owner`, a login role in another role, `xr_owner` holding ADMIN or a role outside the app's, a database-level start role). It waits at most 10 s for a lock.
* **Which migrations need CREATEROLE (the row asks):** only `20261116013000_pf12_firm_walls` (it makes `xr_app`, `xr_data`, `xr_staff_bypass` BYPASSRLS and `xr_wall_reader` BYPASSRLS) and `20261118090000_csw1_firm_id` (it makes `xr_case_lookup`). They also need BYPASSRLS, because PostgreSQL lets only a BYPASSRLS role make a BYPASSRLS role. **These two, and the migrations before them, stay the admin's; every later migration applies as `xr_owner`** (see "Departure from the row").
* `tools/rds-shape-check.sh`:
  * **The main cluster:** the admin applies the migrations up to CS-W1, then runs `owner-role.sql`. The rest applies as `xr_owner_a`. Every wall check runs as the owner or `xr_app`, and the server's connection log (`log_connections=authorization`) shows no `xr_admin` session from then on. `xr_owner` holds no CREATEROLE, BYPASSRLS, CREATEDB or ADMIN, and only the admin and the two login roles may act as it. The admin then loses BYPASSRLS, and a re-run passes and changes no right or membership.
  * **The stop paths:** back to main's (the admin runs PF-12).
  * **A staging-shaped cluster:** the admin applies all but the last 3 migrations, the admin loses BYPASSRLS, the hand-over runs, and the last 3 apply as the owner. Every role's rights and owners, and every membership (hashed), equal the main cluster's. The walls hold, and the admin opens no session.
  * **Refusals:** each extra (a membership in `xr_owner`, `rds_superuser` held by a login role or by `xr_owner`, a database-level start role) is refused by name. An expiry is cleared. Memberships are unchanged afterwards.
* `deploy/RUNBOOK-secrets.md`: new §3a, the staging steps with exit codes, never a value; the next turn; rollback; the lock wait; production's order. Its last step is RDS-ROTATION-INSIGHTS's §8 step 1 command (inlined, since §8 is not on main yet), which must print `xr_owner_a`. §3's database bullet points to it.
* **CDK (`deploy/cdk/lib/`) is not changed:** `xr/<stage>/DATABASE_OWNER_URL` stays the same secret; only its value moves to `xr_owner_a` (§3a step 4), and the task definitions point at the secret. That keeps this PR clear of RDS-ROTATION-INSIGHTS's CDK files.

## Departure from the row (with evidence; not silent)
The row's Done when says "every migration on main applies as the new role". The first version did that (`mode=fresh` gave `xr_owner` CREATEROLE and BYPASSRLS for an empty database). The breaker's M1 showed why that is wrong. On PostgreSQL 16+ the role that makes a role keeps ADMIN on it, granted by the bootstrap superuser. Nobody on RDS can revoke that (tried: "Only roles with privileges of role postgres may revoke privileges granted by this role"). So production's owner address could run `GRANT xr_wall_reader TO xr_app`, making the internet-facing role the BYPASSRLS reader. Now the admin applies the migrations up to CS-W1 (the only two that make roles), and every migration after it (152 of the 260 on main: all but the first 108, every one since 18 Nov) applies as the new role, with no CREATEROLE. Staging is already past CS-W1, so on staging every pending and future migration runs as the new role, as the row wants. Recommendation in Questions 3.

## Plan
1. owner-role.sql (done). 2. RDS-shape proof as the new role, with mutations (done). 3. Runbook §3a (done). 4. Reviewer and breaker (schema and permissions) on the exact head; round 2 owed. 5. Staging: the founder's AWS session runs §3a; then RDS-ROTATION-INSIGHTS's deploy may go. Production stays on hold.

## Done when (stop after 3 tries)
* On an RDS-shaped database (`tools/rds-shape-check.sh`), every migration on main applies as the new role, and `xr_admin` is never used. **Met for every migration after CS-W1** (the departure above): `PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15431` gives 48 PASS, `all passed`, exit 0. The connection-log lines show no admin session after the hand-over.
* The PF-12 wall checks (`tests/check_pf12_walls.ts`) pass. **Met:** 111 passed, exit 0, on the lane's own cluster (see Questions 2); the RDS-shaped wall lines pass as the owner in `rds-shape-check.sh`.
* A staging runbook (steps and exit codes, never a value) ends with §8 step 1 printing the new role's name. **Written:** RUNBOOK-secrets.md §3a step 7. **Not run yet:** it needs the founder's AWS session (this lane has no AWS access).

Mutation: owner-role.sql step 6 (default privileges for xr_owner) removed -> `tools/rds-shape-check.sh` fails "the reader may read and write every table" (129) and the staging cluster's rights line, 5 failed, exit 1; restored, exit 0
Mutation: owner-role.sql step 4 (the admin's memberships copied to xr_owner) skipped -> `tools/rds-shape-check.sh` fails "every migration after CS-W1 applies" ("must be owner of function money_trust_request_write") and the staging cluster's ("must be able to SET ROLE xr_case_lookup"), 9 failed, exit 1; restored, exit 0

## Checks and results
* `PGBIN=/usr/lib/postgresql/18/bin bash tools/rds-shape-check.sh 15431`: 48 PASS, all passed, exit 0 (on main before this change: all passed, exit 0)
* `run-suites.sh --changed origin/main..HEAD` (at 530b07ca61): 26 chosen, exit 1. 22 passed, `check_screen01_api.ts` is quarantined, and 2 failed from clashes, not code. `check_pf8b_f7_data_walls.ts` ("cluster started" failed): its default port 15461 was in the breaker agent's port range, which was running at the same time. `check_pf4_identity.ts` (database `xr_studio_pf4` missing mid-run): another run at the same time. Each was re-run alone on its own usage line: f7 on port 15491, 17/17, exit 0; pf4 on an isolated copy (`isolated.sh … start PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`, then `tsx --tsconfig api/tsconfig.json tests/check_pf4_identity.ts 18541`), 121/121, exit 0. Neither suite reads the changed files: run-suites chose them by name match.
* `tsx --tsconfig api/tsconfig.json tests/check_pf12_walls.ts` (the PF-12 wall checks, on the lane's cluster): 111 passed, 0 failed, exit 0
* `node product/tools/graph.mjs --check`: exit 0
* `node tools/count-any.mjs --against origin/main`: 413 at base, 413 now, exit 0

## Review round 1 (reviewer agent on 62a61c5b92e658fbef076f976f8ad2240501f2c7: Changes, 1 Important, 3 Nits; `product/screens/RDS-OWNER-LOGIN-ROLE/review.md`)
* I1 (a second run fails where the admin has no BYPASSRLS, as staging's has none: PostgreSQL 16+ refuses even a restated NOBYPASSRLS): fixed in the next commit. ALTER ROLE now names only the attributes that must change. A BYPASSRLS change the admin cannot make stops with a `stopped:` line. Both clusters now run the script with an admin without BYPASSRLS ("owner-role.sql run again (admin without BYPASSRLS) passes and changes no right or membership"; the staging-shaped cluster's hand-over).
* N1 (tablespaces the admin owns are moved by REASSIGN): fixed; they are handed back like the other databases.
* N2 (no lock timeout while the job runner is live): fixed with `SET LOCAL lock_timeout = '10s'`. Nothing changes on a timeout; run it again.
* N3 (default privileges WITH GRANT OPTION or on schemas): fixed; the script stops on either and names it (no migration sets them).
* Reviewer's question (pg-boss never started as `xr_owner_a`): see Questions 4.

## Review round 2 (reviewer agent on 33e553df6ccae603ad88a30351719dd6d66a7db7: Block, 1 Important, 2 Nits)
* I5 (the guard checked direct members of `xr_owner` only; `GRANT xr_owner_a TO xr_app` passed, and `xr_app` could then `SET ROLE xr_owner` and then the reader): fixed. Step 6 now follows every chain of memberships down from `xr_owner`, and only the admin and the two login roles may be in it. Test: "a membership in a login role (a chain to xr_owner) stops it, naming the role (review r2 I5)".
* Nit 6 (§3a Production: the first task applies every migration, but the text said the check runs only "up to CS-W1"): reworded. The check proves both orders.
* Nit 7 (queries wait "up to 10 s"): reworded. Queries on tables the script already holds wait until it commits.
* The departure from the row: the reviewer found it "sound and honestly stated" (Question 3 stays with the tech lead).

## Break round 1 (breaker agent on 62a61c5b92e658fbef076f976f8ad2240501f2c7: Changes, 3 Major, 4 Minor; `product/screens/RDS-OWNER-LOGIN-ROLE/break-report.md`)
* M1 (after fresh, then handover, `xr_owner` keeps ADMIN on every wall role; `GRANT xr_wall_reader TO xr_app` succeeds as `xr_owner_a`): fixed by removing `mode=fresh` (see "Departure from the row"). Test: "xr_owner holds ADMIN on no role…" and the membership hash in both clusters.
* M2 (pre-existing `xr_owner*` roles keep their extras: xr_app may act as xr_owner, rds_superuser memberships, VALID UNTIL): fixed. The script refuses each by name, and an expiry is cleared. Tests: the four "stops it" lines and "an expiry on a login role is cleared".
* M3 (REASSIGN waits for locks with no limit): `lock_timeout` 10 s (round 1). §3a now says app queries may wait up to 10 s: run it at a quiet minute, and re-run after a time-out.
* m1 (a database-level `SET role` overrides the start role): refused by name. Test: "a database-level start role that overrides xr_owner stops it".
* m2 (`mode=fresh` needs an admin with BYPASSRLS): gone with `mode=fresh`. The admin's own PF-12 run needs it as before (unchanged; staging applied it).
* m3 (the loop guard's hint names the wrong REVOKE when the chain goes through another role): the stop line now names the whole chain, and the hint says to revoke its first membership.
* m4 (`openssl rand -base64 32` shows the password and needs URL-encoding): §3a uses `openssl rand -hex 32` into the clipboard.
* Already there before this PR (the breaker's note): `case_client_validate_link_check()` runs with the owner's rights, and an owner without BYPASSRLS sees one firm. Not this row. Question for the tech lead: a row of its own (Questions 5).
* What held, per the breaker: escaping the start role gives nothing; pg-boss 12.38 started as `xr_owner_a` and every object it made is `xr_owner`'s; no RESET, DISCARD or SET ROLE in pg-boss, the app's pools or the migrations; no value is printed anywhere.

## Break round 2 (breaker agent on 33e553df6ccae603ad88a30351719dd6d66a7db7: Changes, 1 Major, 4 Minor; the same report, "Round 2")
* Round 1 re-tested on 33e553d: M1, M2, M3, m1 fixed; m2 gone; m4 fixed (read only). m3 could not be reached: PostgreSQL refuses that chain after CS-W1.
* R2-M1 (a membership in a login role, or through a group, gives `xr_app` the owner): the same as review r2 I5, fixed at 928f4fd. The group case was spot-checked by the breaker; the test is "a membership in a login role (a chain to xr_owner) stops it".
* R2-m1 (other settings on a login role are kept: search_path, read-only, statement_timeout, CONNECTION LIMIT 0): any setting but `role=xr_owner`, at any level, now stops it by name, and a connection limit is cleared. Tests: "any other setting on a login role (a planted search_path) stops it" and "an expiry and a connection limit on a login role are cleared".
* R2-m2 (an existing `xr_owner` that owns another database keeps it): stops by name. Test: "xr_owner owning another database stops it".
* R2-m3 (raw error on an empty database): the CS-W1 check now runs through EXECUTE and stops with its own line. Test: "on an empty database it stops before anything, naming CS-W1".
* R2-m4 (an existing `xr_owner` with app-role memberships the admin lacks passes): stops; `xr_owner` may hold no more than the admin's own. Test: "xr_owner holding an app role the admin does not (the bypass role) stops it".
* What held, per the breaker: indirect chains, a login role in a group or in the other login role, ADMIN on an app role, running as `xr_app` or as another CREATEROLE role (both stop, the last two with a raw permission error), lock time-out with nothing changed, a re-run gives exit 0.

## Fresh reviewer (REVIEW.md §6, whole head ba4e5878bd0ce6f943245a42e093580b63da0146: Approve, 0 Important, 2 Nits; `product/screens/RDS-OWNER-LOGIN-ROLE/review-fresh.md`)
* Nit 1 (a session on the owner's address can still `SET ROLE xr_wall_reader`, as the admin's could; the runbook should say so): §3a now says it. This row narrows role-making and the admin password, not data access.
* Nit 2 (step 3's "same session" is a new one; how the SQL file reaches CloudShell): step 0 added (the §7 sparse checkout of `deploy/`), and step 3 reworded. Runbook text only.
* Its question: a static check that no migration after CS-W1 makes, alters or grants a role (CI runs as a superuser and would not catch one). See Questions 6.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("owner login", "xr_owner", "DATABASE_OWNER_URL"), open PRs (records PRs included: #7021, #6995 name it only as this row), main's code (`xr_owner` appears nowhere) and qa/BUGS.md; none. RDS-ROTATION-INSIGHTS only checks and stops; PF-8b-f5..f8 shaped the roles, not the owner's login.

## Docs
Docs read: none (no new library API). The PostgreSQL 18.3 behaviour this relies on was tried on the installed server (`/usr/lib/postgresql/18/bin`, the same major version as RDS 18.3), because neither Context7 nor postgresql.org is reachable from this lane: `ALTER ROLE … SET role` starts the session as that role (and `RESET ROLE` returns to it); `REASSIGN OWNED` needs the privileges of the target role and also moves every other database the old role owns; `ALTER ROLE` may not name SUPERUSER or REPLICATION unless run by a superuser.

## On the demo
Nothing changes on :4400 (no app code). Cost US$0 (local throwaway clusters only).

## Questions
1. Question for the tech lead: how does a person reach staging's database as the admin (the way `xr_app`'s password was set)? The repository does not say, and §3a says "not known". Recommendation: AWS CloudShell in a VPC environment in the database's subnets, with psql; the founder runs it.
2. Question for the tech lead: `tests/check_pf12_walls.ts` builds its scratch databases on the lane's superuser cluster (54329, `xr_studio`), not on an RDS shape. The RDS-shaped wall lines run as the owner in `rds-shape-check.sh`. Recommendation: count that as the row's "PF-12 wall checks pass", and run check_pf12_walls as it is for no regression (done, 111/111). Making it RDS-shaped would be a row of its own.
3. Question for the tech lead: accept "every migration after CS-W1 as the new role" for the row's "every migration on main"? Recommendation: yes. The alternative leaves the owner with ADMIN over the wall roles on any new database (break M1), and staging is already past CS-W1.
4. The job runner as `xr_owner_a`: the breaker started pg-boss 12.38 as it, and every object it made is `xr_owner`'s. Recommendation: §3a step 5's health check, plus one job on staging, is the live proof.
5. Question for the tech lead: the breaker's pre-existing note (`case_client_validate_link_check()` with an owner that has no BYPASSRLS throws instead of returning `f` when another firm has an old unlinked client) is a row of its own? Recommendation: yes, a runtime row; it does not block this one.

6. Question for the tech lead: a row for a static check in `tests/check_pf8b_f4_migrations.ts` that no migration after CS-W1 makes, alters or grants a role? Without it, such a migration passes CI (superuser) and stops staging's migration task as `xr_owner`; the stop would be loud, not silent. Recommendation: yes, a small runtime row.

Context share: about 40 %.
