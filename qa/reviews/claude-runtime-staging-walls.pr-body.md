Title: evidence: SEC-1 — the walls between firms on staging: the wall user is made (staging-wall-user runs) and the next staging deploy's walls lines

No migration; no shared contract changed (records only: this body file, and a qa/BUGS.md row only if a wall is open).

## Explainer
What changed: nothing in the app. This PR is the record for SEC-1 (the walls between firms, shown live on staging, P-999). #6642 (STAGING-DEMO-FIRM) put the Sample firm `sample-demo` on staging, and the staging-wall-user job made that firm's staff user (the "wall" user). The next staging deploy's smoke check 8 then signs in as two firms' staff and probes firm A's records as firm B. This body holds the run ids, their exit codes and the walls lines word for word.
Why: SEC-1's Done when is "a recorded walk on staging where firm B's staff cannot see, open or change firm A's records (each by URL and API), with the run in the PR". Check 8 of `tools/deploy-smoke.sh` is that probe; it skipped on every deploy until now because staging had no wall user.
What could break: nothing. No code, workflow or staging data is changed by this branch.

## What and why
Row SEC-1 (BACKLOG.md), brief W2-4 from the Lead, started by Founder desk 2 on 13 Dec. Touch: `qa/reviews/claude-runtime-staging-walls.pr-body.md` and, only if a wall is open, `product/qa/BUGS.md`.

## Plan
1. Record the staging-wall-user dry run and real run (ids, exit codes, the `wall:` lines). Done below.
2. Record the walls lines (check 8) of the first staging deploy that runs after the wall user exists. The last deploy (49063482581, 96c929c9b, 03:49 UTC) ran before it and skipped check 8. Waiting on a deploy: see Questions 1.
3. Any line `WARN  walls: BREACH ...` or a wall shown as not held → one qa/BUGS.md row per wall, in this PR.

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
  * `INFO  wall: task definition copy xr-staging-wall-owner:3 registered (...)`
  * `PASS  wall: sample-demo's first Owner was invited and accepted in the task (no email)`
  * `PASS  wall: a new password was set through Cognito's admin API on the staff pool`
  * `PASS  wall: the authenticator app was set up through our own sign-in doors (password, then a code from the key our door showed)`
  * `PASS  wall: the "wall" field was written to xr/staging/SMOKE_STAFF_TOTP (the smoke user's fields kept)`
  * `PASS  wall: a fresh sign-in (password, then a code of a later step) passed, no terms are pending and Home's read answered 200; the next staging deploy's check 8 runs the walls`
* Last staging deploy before the wall user, https://github.com/expat-ready/xpatready/actions/runs/49063482581 (main 96c929c9b, 13 Dec 03:49 UTC): success. Check 8: `SKIP  walls: xr/staging/SMOKE_STAFF_TOTP holds no second firm's staff user (its "wall" field: RUNBOOK-deploy.md §2, SEC-1)`.
* Next staging deploy's walls lines: **waiting** (Questions 1). No deploy has run on main since 49063482581 (checked 13 Dec 05:05 UTC).

## Deviations and interpretations (said, not silent)
* The brief asks for a `WALL_FIRM=sample-solo` dry run. The workflow has no `WALL_FIRM` input (`staging-wall-user.yml` takes `dry_run` only), and the script's default moved to `sample-demo` on Lead 11's word (12 Dec: "sample-solo's one Solo seat is taken"). So the dry run on record is `sample-demo`'s, the firm the real run then used. A `sample-solo` dry run would need a workflow change on a pipeline file, and the script refuses a firm whose staff have signed in. Not done: see Questions 2.

## Questions
1. Question for the tech lead: the walls lines need a staging deploy on main after 04:54 UTC 13 Dec. Staging deploys itself on the next merge to main that touches `prototype/studio/**` or `deploy.yml`. If none is due soon, the step for the Founder desk in the browser, word for word: "Actions → deploy → Run workflow → Branch: main → Run workflow", then post the run link on this PR. This cloud lane cannot dispatch `deploy.yml` (the lane REST guard, P-911; #6677 would allow only staging-wall-user, load-sec3 and zap-baseline, not deploy). Recommendation: wait for the next app merge if one lands within about 2 hours; else the dispatch.
2. Question for the tech lead: is the `WALL_FIRM=sample-solo` dry run still wanted now that the `sample-demo` real run is green? Recommendation: no; the sample-demo dry run (49067404390) and real run (49068944051) stand in for it.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (SEC-1 open, STAGING-DEMO-FIRM merged as #6642), open PRs on 13 Dec 05:05 UTC (#6677 dispatch guard, #6529 SEC-3, #6117 staging domain, #6751 qa retest: none records SEC-1's walls), remote branches (claude/runtime-csw4-walls is CS-W4, walls in the case code, not staging), main's code at c3c1ea62d and product/qa/BUGS.md (no walls row); none.
Docs read: none (no new library API).
Cost: US$0 (no model call; live AI off; GitHub minutes on a public repository). Context share: about 10% of this session.
On the demo: nothing changes; staging's sign-in now has a second firm's staff user (Sample).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox5Qzdq5DSKXZyvX5E
