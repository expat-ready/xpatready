Title: evidence: SEC-1 — the walls between firms on staging: 9 of 9 held on the first deploy with the wall user (deploy 49071571691)

No migration; no shared contract changed (records only: this body file, and a qa/BUGS.md row only if a wall is open).

## Explainer
What changed: nothing in the app. This PR is the record for SEC-1 (the walls between firms, shown live on staging, P-999). #6642 (STAGING-DEMO-FIRM) let the staging-wall-user job add the Sample firm `sample-demo` when staging lacks it; the job's real run 49068944051 added it and made that firm's staff user (the "wall" user). The next staging deploy's smoke check 8 then signs in as two firms' staff and probes firm A's records as firm B. This body holds the run ids, their exit codes and the walls lines word for word.
Why: SEC-1's Done when is "a recorded walk on staging where firm B's staff cannot see, open or change firm A's records (each by URL and API), with the run in the PR". Check 8 of `tools/deploy-smoke.sh` is that probe; it skipped on every deploy until now because staging had no wall user.
What could break: nothing. No code, workflow or staging data is changed by this branch.

## What and why
Row SEC-1 (BACKLOG.md), brief W2-4 from the Lead, started by Founder desk 2 on 13 Dec. Touch: `product/qa/reviews/claude-runtime-staging-walls.pr-body.md` only (no wall is open, so no `product/qa/BUGS.md` row).

## Plan
1. Record the staging-wall-user dry run and real run (ids, exit codes, the `wall:` lines). Done below.
2. Record the walls lines (check 8) of the first staging deploy after the wall user exists. Done below (49071571691).
3. Any line `WARN  walls: BREACH ...` or a wall shown as not held → one qa/BUGS.md row per wall. None: 9 of 9 held, no BREACH line.

## Done when; stop after 3 tries
Done when: the wall-user job's dry run output and the walls lines of the next staging deploy are in this body with run ids and exit codes; any wall that is open is a qa/BUGS.md row. Test: deploy-smoke.sh check 8's lines on the staging deploy run (report only: `PASS  walls: firm B ...: refused (404)` held; `WARN  walls: BREACH ...` open). Stop after 3 tries on the same step, then "Question for the tech lead" on this PR.

Mutation: none (records only; no code or test changed).

## Checks (runs on GitHub, main)
* staging-wall-user dry run, https://github.com/expat-ready/xpatready/actions/runs/49067404390 (main 728e4decd, 13 Dec 04:35 UTC): success, script exit 0. WALL_FIRM was the default `sample-demo`. Its lines:
  * `INFO  wall: xr/staging/SMOKE_STAFF_TOTP holds no wall user yet`
  * `INFO  wall: task definition copy xr-staging-wall-owner:2 registered (it stays registered: no grant narrower than every task definition may deregister it)`
  * `PASS  wall: DRY RUN: sample-demo is not on staging yet; a real run (dry_run false) first adds it through seedDemoFirm (the Sample firm, internal plan, no staff), then invites and accepts its first Owner in the task (no email), sets its password, sets up its authenticator, accepts its pending terms, proves a fresh sign-in and writes the "wall" field. No app data and no secret were written (only the task definition copy and its one task).`
* staging-wall-user real run, https://github.com/expat-ready/xpatready/actions/runs/49068944051 (main c3c1ea62d, 13 Dec 04:54 UTC): success, script exit 0. Its lines:
  * `INFO  wall: xr/staging/SMOKE_STAFF_TOTP holds no wall user yet`
  * `INFO  wall: task definition copy xr-staging-wall-owner:3 registered (it stays registered: no grant narrower than every task definition may deregister it)`
  * `PASS  wall: sample-demo's first Owner was invited and accepted in the task (no email)`
  * `PASS  wall: a new password was set through Cognito's admin API on the staff pool`
  * `PASS  wall: the authenticator app was set up through our own sign-in doors (password, then a code from the key our door showed)`
  * `PASS  wall: the "wall" field was written to xr/staging/SMOKE_STAFF_TOTP (the smoke user's fields kept)`
  * `PASS  wall: a fresh sign-in (password, then a code of a later step) passed, no terms are pending and Home's read answered 200; the next staging deploy's check 8 runs the walls`
* Last staging deploy before the wall user, https://github.com/expat-ready/xpatready/actions/runs/49063482581 (main 96c929c9b, 13 Dec 03:49 UTC): success. Check 8: `SKIP  walls: xr/staging/SMOKE_STAFF_TOTP holds no second firm's staff user (its "wall" field: RUNBOOK-deploy.md §2, SEC-1)`.
* **The first staging deploy with the wall user**, https://github.com/expat-ready/xpatready/actions/runs/49071571691 (push to main 010f9a31e, #6699's merge, 13 Dec 05:25 UTC): success; jobs gate, build, staging success, production skipped; the smoke step exit 0 (`deploy-smoke: every check passed against https://app.staging.lab.expatready.com (environment test)`). Check 8's lines, word for word:
  * `PASS  walls: two firms signed in: the smoke user (firm A) and the wall user (firm B), each through our own sign-in page`
  * `PASS  walls: control: firm A reads its own probe lead and its timeline (200)`
  * `PASS  walls: firm B reads firm A's lead (the lead page, GET /api/front-office/leads/<A's lead>): refused (404 NOT_FOUND), nothing of firm A's record`
  * `PASS  walls: firm B reads firm A's lead timeline (GET /api/front-office/leads/<A's lead>/timeline): refused (404 NOT_FOUND), nothing of firm A's record`
  * `PASS  walls: firm B reads firm A's person's activity (GET /api/front-office/people/<A's person>/engagement): refused (404), nothing of firm A's record`
  * `PASS  walls: firm B takes firm A's lead (POST /api/front-office/leads/<A's lead>/take): refused (404 NOT_FOUND), nothing of firm A's record`
  * `PASS  walls: firm B closes firm A's lead (POST /api/front-office/leads/<A's lead>/close): refused (404 NOT_FOUND), nothing of firm A's record`
  * `PASS  walls: firm B adds a note to firm A's lead (POST /api/front-office/leads/<A's lead>/notes): refused (404 NOT_FOUND), nothing of firm A's record`
  * `PASS  walls: firm B's lead list (GET /api/front-office/leads?view=all, 200) does not hold firm A's lead`
  * `PASS  walls: firm B's lead list (GET /api/front-office/leads?view=closed, 200) does not hold firm A's lead`
  * `WARN  walls: firm A has no case on staging (GET /api/runtime/cases answered 200), so the case wall was not shown live (report only, SEC-1)`
  * `INFO  walls: firm B types firm A's /front-office/leads/<A's lead> address: answered 200, the bare web app, nothing of firm A's record (the screen's data is the API read above)`
  * `INFO  walls: firm B types firm A's /front-office/prospects/<A's lead> address: answered 200, the bare web app, nothing of firm A's record (the screen's data is the API read above)`
  * `PASS  walls: firm A's probe lead and its timeline read the same after firm B's writes`
  * `PASS  walls: 9 of 9 walls held between firm A and firm B on https://app.staging.lab.expatready.com`
* The same deploy's seed line says why firm A has no case: `WARN  seed: staging holds no released combination, so the smoke firm's case list stays empty (a case opens only on a released configuration; A2 on #6466 carries one) (report only, STAGING-SEED)`.
* Result: no wall is open (no BREACH line), so no qa/BUGS.md row. One wall is **not shown**, not open: the case wall, because firm A has no case on staging (Questions 1).

## Review findings, each answered once
* Reviewer round 1 on d21b5626980e6b44b8f443ba844627997234bb01: Approve, 0 Important, 3 Nits. Nit 1 (shortened quote of the task definition line): fixed, the full line. Nit 2 (#6642 did not itself put `sample-demo` on staging; the real run did): fixed in the Explainer. Nit 3 (Question 1 left out the logged reason): fixed, the seed line is quoted in Checks and A2 on #6466 named as the carrier.

## Deviations and interpretations (said, not silent)
* The brief asks for a `WALL_FIRM=sample-solo` dry run. The workflow has no `WALL_FIRM` input (`staging-wall-user.yml` takes `dry_run` only), and the script's default moved to `sample-demo` on Lead 11's word (12 Dec: "sample-solo's one Solo seat is taken"). So the dry run on record is `sample-demo`'s, the firm the real run then used. A `sample-solo` dry run would need a workflow change on a pipeline file, and the script refuses a firm whose staff have signed in. Not done: see Questions 2.

## Questions
1. Question for the tech lead: SEC-1's Done when names firm A's records "each by URL and API"; the lead walls are shown, the case wall is not, because firm A (the smoke user's firm) has no case on staging. Recommendation: SEC-1 stays open for the case wall only, and it is shown by the first deploy after staging holds a released combination (A2 on #6466 carries one, per the deploy's seed line); the smoke test's check 6b then opens the smoke firm's case and check 8 already probes a case when firm A has one, so no code change is needed. Or close SEC-1 on the 9 lead walls if the tech lead takes them as enough for R1.3/R1.4.
2. Question for the tech lead: is the `WALL_FIRM=sample-solo` dry run still wanted now that the `sample-demo` real run is green? Recommendation: no; the sample-demo dry run (49067404390) and real run (49068944051) stand in for it.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (SEC-1 open, STAGING-DEMO-FIRM merged as #6642), open PRs on 13 Dec 05:05 UTC (#6677 dispatch guard, #6529 SEC-3, #6117 staging domain, #6751 qa retest: none records SEC-1's walls), remote branches (claude/runtime-csw4-walls is CS-W4, walls in the case code, not staging), main's code at c3c1ea62d and product/qa/BUGS.md (no walls row); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off; GitHub minutes on a public repository). Context share: about 15% of this session.
On the demo: nothing changes; staging now has a second firm's staff user (Sample), and every staging deploy's smoke test probes the walls.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox5Qzdq5DSKXZyvX5E
