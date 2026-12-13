Title: runtime: R1.5 R15-C4 — staging deactivation walk and its leaver (QA-1090; founder merge: workflow files)

Pipeline change: `.github/workflows/staging-walk.yml` and `.github/workflows/staging-wall-user.yml` change, so the founder merges this PR. No migration, no shared contract.

## Explainer
What changed: staging can now prove R1.5's last clause, "a removed or deactivated member is signed out of every device at the next request". A new walk signs in a second staff member of the smoke user's firm (the "leaver", a Case officer), has the smoke user deactivate them, checks that the leaver's kept session is refused at the very next request (401 on their account read, and their case reads refused), then reactivates them and checks a fresh sign-in works again. The existing seed job makes that leaver once (a new `kind: leaver`), with no email and no hand step.
Why: QA-1090 (Gap · Major, qa capability R1.5 on #6761): R1.5 is Partial 4 of 5, only clause 4 missing. Lead 4 on #6509 (12 Dec): "The staging walk will deactivate a second staff member, expect 401 at the next request, then reactivate them … follow-up row R15-C4." The wall user from run 49068944051 cannot serve: it is sample-demo's only Owner (`service.ts` refuses deactivating the only Owner) and on another firm.
What could break: nothing that runs today until the leaver exists. With no `leaver` in the secret, the new walk step prints one WARN and the staging-walk job stays as it is. Kind `wall` (the default) of staging-wall-user is unchanged (its 36 earlier checks still pass). Staging only: the production role holds none of the grants the job uses.

## What and why
* `studio/tests/check_r15c4_deactivation_walk.ts` (new): the walk over HTTP. Two people of one firm: the manager (staging: the smoke user) and the leaver (staging: the secret's `leaver`). Before: the leaver's token reads `GET /api/platform/me` 200 and their case list 200 (and one case, when they see one). Then the manager's `POST /api/platform/staff/<id>/deactivate` 200. At the next request: the kept token answers 401 on `GET /api/platform/me`, and the case list (and case) with it is refused (401 or 403). Then reactivate 200; the kept token stays 401; a fresh sign-in reads me 200. A finally reactivates if a step stopped after the deactivation. A FAIL after the deactivation exits 1 (the clause itself); a missing leaver, a refused sign-in or a manager without `agent/staff:manage` is a WARN, exit 0 (nothing proven, said in words). Every line starts `PASS  walk: deactivated:`, which `tests/qa/check_qa1090_staging_deactivation.sh` (qa's branch) reads. Runs locally on a fresh copy (`--local`: the Sample seed's representative deactivates user-o, through the stand-in sign-in) and is a regression suite by its usage line. `R15C4_CONTROL=skip-deactivate` (local only) is its fail check. "Every device": one person holds one session at a time (a newer sign-in ends the older one, `identity/service.ts`), so the kept token is the leaver's only live session.
* `studio/tools/staging-member.ts` (new): the leaver made in a one-off task from the service's own image, like `first-owner.ts --accept-in-task`: the app's own `PlatformIdentity.invite` as the smoke user (Case officer only, every role rule and the seat check kept), an in-memory mailer, then `PlatformSession.accept` in the same process; the token never leaves memory. Same settings guard (`inTaskSettingsRefusal`: PLATFORM_ENVIRONMENT test, Cognito, the stack's own pool). It also checks the inviter holds `agent/staff:manage` (the invite route's key; the task calls the service, not the route). Exits 0 made, 2 refused, 3 no such firm, 4 already the firm's active Case officer.
* `studio/tools/staging-wall-user.sh`: `WALL_KIND=leaver` (default `wall`, unchanged). The leaver's firm is not a setting (WALL_FIRM refused): the job signs the smoke user in once through our doors, reads its firm and staff id from `GET /api/platform/me`, stops (exit 1, nothing changed) unless it holds `agent/staff:manage`, signs it out, then runs `staging-member.ts` in the same task family (`xr-staging-wall-owner`, the existing WallOwnerRun grant: no IAM change), sets the password, sets up the authenticator, writes `{"leaver": {...}}` into `xr/staging/SMOKE_STAFF_TOTP` (smoke fields and any wall kept), proves a fresh sign-in. The wall and the leaver must be two people.
* `.github/workflows/staging-wall-user.yml`: input `kind` (wall | leaver, default wall) → `WALL_KIND`; it also waits for no open staging-walk run (the leaver kind signs in as the smoke user).
* `.github/workflows/staging-walk.yml`: masks the `leaver` fields; after the browser walk, and only if no deploy run opened meanwhile (checked again), runs the deactivation walk; its exit joins the job's.

## Plan
1. The walk, local pass and control fail on a fresh copy. 2. The leaver tool and its scratch-database test. 3. The seed job's `leaver` kind and its fake-door test. 4. The two workflows. 5. Suites, review, breaker (permissions).

## Done when; stop after 3 tries on any failing step
Done when: the walk exists with a pass and a fail check runnable locally against a fresh isolated copy (PASS/FAIL counts, exit codes below), the staging run it needs is named exactly as a "Question for the tech lead" PR comment, and the proposed R15-C4 row is in this body. Never prints a password, code, key or token.
* Walk, pass: fresh copy `zsh studio/tools/isolated.sh rt_r15c4 4813 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local`, then `tsx studio/tests/check_r15c4_deactivation_walk.ts 4813 --local`: **7 PASS, 0 FAIL, 0 WARN, exit 0** ("the leaver's kept token … answers 401 on GET /api/platform/me at the next request (STAFF_NOT_ACTIVE)"; "the leaver's case list … with the kept session is refused at the next request: 401").
* Walk, fail check: same copy, `R15C4_CONTROL=skip-deactivate`: **1 PASS, 2 FAIL, 0 WARN, exit 1** (the kept token answers 200, the case list 200: both FAIL).
* `run-suites.sh --only check_r15c4_deactivation_walk.ts`: PASS, "7 checks passed" (its own copy rt_r15c4 :4813).
* The qa check's patterns (`^PASS .*deactivat.*401`, `^PASS .*deactivat.*(case|runtime).*(401|403)`) match the walk's lines: 2 and 1 matches on the pass run's output.
* Leaver tool: `check_staging_leaver_member.ts` **15/15, exit 0** (guard fails ×4, no firm, stranger inviter, inviter without the key, dry, real, idempotent, the smoke user's own email, a deactivated leaver, the tool's own process, no token printed or in an audit line).
* Seed job: `check_staging_wall_user_job.ts` **45/45, exit 0** (36 earlier wall checks unchanged + 9 leaver: dry, no key, WALL_FIRM refused, WALL_KIND refused, wall ≠ leaver, real run keeps smoke and wall fields, no secret printed).

Mutation: staging-member.ts without the agent/staff:manage check -> check_staging_leaver_member "an inviter without agent/staff:manage … is refused" fails (10/15, exit 1)
Mutation: staging-wall-user.sh without the smoke user's agent/staff:manage stop -> check_staging_wall_user_job "a smoke user without agent/staff:manage stops the job" fails (44/45, exit 1)
Mutation: the deactivation not made (R15C4_CONTROL=skip-deactivate, the walk's own fail check) -> check_r15c4_deactivation_walk "kept token answers 401" and "case list refused" fail (exit 1)

## Checks
* On f9ac759c06: `run-suites.sh --changed origin/main..HEAD`: every other selected suite PASS (check_staging_leaver_member 15/15, check_staging_wall_owner 23/23, check_staging_wall_user_job 45/45, plus 19 more); `check_screen01_api.ts` quarantined (P-205). The first run listed the walk as FAIL "exit 2" (it had no usage line in the runner's form yet); fixed in 4789229a23; re-run alone on 82547c4bcd: PASS, 7 checks.
* `typecheck.mjs`: no new type errors (15 known). `eslint` on every changed file: clean.
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* `check-workflow-security.sh`: 24 passed, 0 failed. Both workflow files parse.
* Card unchanged: only `tools/`, `tests/` and workflow files change, no module's files (`module-cards.py pr`: 0 modules touched; its one FAIL is the pre-existing `MODULE.cases.md` at 41 lines, not this PR's).
* Not run here: the walk at 1440 px (no screen changes; the walk is HTTP, as the clause is "at the next request"); the staging run itself (needs the merge and a deploy: the comment below names it).

## Proposed BACKLOG row (for the tech lead; a lane does not edit BACKLOG.md)
`| R15-C4 | runtime | R1.5 c4 on staging (QA-1090; Lead 4 on #6509): staging-walk deactivates a second staff member of the smoke firm (the secret's "leaver", made by staging-wall-user kind leaver), expects 401 at the next request and the case read refused, then reactivates them | Done when: check_r15c4_deactivation_walk.ts passes on a fresh copy (pass + control fail), staging-wall-user kind leaver is green on main, and a staging-walk run on main prints the "PASS  walk: deactivated:" lines so that tests/qa/check_qa1090_staging_deactivation.sh exits 0; stop after 3 tries | this PR, then the staging runs below |`

## Questions for the tech lead
1. The staging runs, in order, after this PR merges and its deploy to staging is green (the image must hold `tools/staging-member.ts`): posted as a PR comment.
2. qa's Question 2 on #6761 (does the smoke user hold `agent/staff:manage`?) is answered by run (a) below: its dry run stops with that words if not. Recommendation if it does not: give the smoke user Admin on its own firm through Team (a named change), rather than seeding the leaver another way.
3. `deploy.yml`'s staging job does not mask the `leaver` fields (deploy-smoke.sh reads only the smoke fields and `wall`, and prints none of them). Recommendation: leave it; add masking only if a later check reads `leaver`.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no R15-C4 row: the reason for this PR), open PRs (#6761 qa capability R1.5 names R15-C4 as missing; #6564 IJ-3 is the local copy's side, not touched here), branches (no `r15-c4`, `qa-1090` or deactivation branch), main's code at fd0a6e0bd (no staging step deactivates anyone; `staging-wall-user.sh` makes only the wall) and qa/BUGS.md (QA-1090 on claude/qa-capability-r15-1213, which this PR answers); none.
Docs read: none (no new library API: node fetch, the app's own services, jq and the aws CLI calls the wall job already uses).
Cost: US$0 (no model call; live AI off). On staging: one Fargate task of a few minutes and a few Cognito calls per walk (Sample sizes).
On the demo: nothing to see (no screen).
qa/built: none (R1.5 c4 is proven only by the staging run).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxUUpL83DeDUJMy3eU
