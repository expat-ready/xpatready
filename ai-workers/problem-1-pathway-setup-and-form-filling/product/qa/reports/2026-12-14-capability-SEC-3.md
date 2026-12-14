# qa capability SEC-3 — k6 load on staging (14 Dec 2026)

**Run:** mode `capability SEC-3`, main 3bc0a01d7 (14 Dec ~00:25Z). Ask: seed the Sample estate with `tools/staging-reset.ts` (#6763, merged 13 Dec 14:20Z, b006de465), then one `load-sec3` dispatch (firms_today=1 → 10 Sample firms, 40 virtual staff, 5 min ramp, 20 min steady; read p95 ≤ 300 ms, write p95 ≤ 600 ms).

**Verdict: NOT RUN — blocked before the seed.** No load-sec3 dispatch was made (tries used: 0 of 3). No p95 number is reported (P-1009: counts only when proven).

## What was checked (proven, with sources)
| Check | Result | Evidence |
|---|---|---|
| Load profile in the script matches the row | Yes: `sampleLoad("1")` → firms 10, vus ceil(10×20×0.2)=40; RAMP 5m, STEADY 20m; thresholds case_list / case_page / form_fill_read p95<300, save_answer p95<600 | `tools/load/sec3-lib.mjs:50-55`, `tools/load/sec3.k6.js:24,36-43` |
| Staging holds a released combination (the seed SEC-3 reads) | **No** | deploy run 49183901277 (14 Dec 00:16Z, e7b97788c, success), check 6b: `WARN seed: staging holds no released combination, so the smoke firm's case list stays empty` |
| staging-reset.ts has a dispatchable runner | **No.** It is an `aws ecs run-task` by hand on the service image with `--expect-account` / `--expect-role` given by hand; header: "Run by hand from main on staging only"; SEC-3-SEED (closed) names the desk for `--dry-run` then the real run | `tools/staging-reset.ts:1-6`; BACKLOG SEC-3-SEED |
| Earlier load-sec3 runs | 49073606147 (13 Dec 05:50Z) and 48917925791 / 48917824945 (12 Dec): all failure, the last ends `k6 exit 108` (0 cases) | Actions › load-sec3 |
| Staging deploys at the time of this round | 49184698414 and 49184690561 queued (00:23Z): load-sec3's own guard refuses to start while a deploy is queued | Actions › deploy |

## Why qa stopped here
1. The reset needs staging AWS access (ECS run-task with the staging task role) and two values given by hand (staging account id, task role name). This cloud lane has no staging role: staging's role trusts GitHub OIDC from `main` only, and no workflow runs `staging-reset.ts`. That is an access step, so it goes to the desk / founder, not around it.
2. Dispatching load-sec3 without the seed repeats exit 108 (0 cases) and spends a try for nothing; with two deploys queued it would also be refused at its first guard.

## Bugs
0 Blocker · 0 Critical · 0 Major · 0 Minor. No new QA rows: the block is a missing step in the order SEC-3-SEED set, not a product defect.

## Not tested
The whole load run: no p95, no error rate, no VOID check. CAPABILITIES.md is unchanged (nothing proven).

## Questions for the Lead
1. Who runs `staging-reset.ts --dry-run` then the real run on staging, and when? (SEC-3-SEED option A says the desk.) If a dispatchable path is wanted, should a `staging-reset.yml` (workflow_dispatch, main only, dry_run default true, in the staging-wall-user.yml pattern) become a row? (*Needed for the proof* · *Scaffolding*.)
2. After the reset, does the next deploy's check 6b print `PASS seed: one Sample case opened`? If Provincial nominees is missing, SEC-3-SEED says the release comes from SE-5b: is SE-5b ready?

## Next step (once the seed is in)
The desk dispatches `load-sec3` from main with firms_today=1 when no deploy is queued and never with zap-baseline; qa then triages the run's `sec3-load-report` artifact against the budgets, run id in the record PR.

## Round 2 (Lead 7's ask, 14 Dec ~00:35Z): SE-5b checked on GitHub; local dry run
**SE-5b has no PR.** BACKLOG SE-5 (line 1298) names three parts, 5a/5b/5c, one PR each; 5b = "the Visitor visa program with releases 1 and 2". A GitHub search for "SE-5" PRs finds only #6806 (records: the SE rows, merged) and SE-4 work (#6901 concept, #6955 SE-4c, both open); no SE-5a, SE-5b or SE-5c PR exists, open or merged. SE-5 also waits on the founder's design-page Question 3 (estate on `sample-firm` or `sample-demo`) and SE-4.
**Staging still has no release:** the last three deploys (49178961395, 49182889855, 49183901277; 13 Dec 23:28Z to 14 Dec 00:16Z) succeeded; 49183901277's check 6b: `WARN seed: staging holds no released combination`. So no load run (0 of 3 tries used).

**Dry run, here, no staging request:** k6 v1.7.1 from its GitHub release, SHA-256 checked (cc127a65…655b, as load-sec3.yml pins).
| Check | Result |
|---|---|
| `SEC3_K6=<k6> npx tsx tests/check_sec3_load.ts` | **42 passed, 0 failed** (incl. k6 refuses `https://app.expatready.com` and `http://127.0.0.1:4400` before any request, exit 107; the session token stays out of the summary; refusals never echo credentials) |
| `k6 run tools/load/sec3.k6.js` against localhost | refused at init, exit 107: the script runs only on `app.staging.lab.expatready.com` or the `xr-staging-app-*` load balancer (`sec3-lib.mjs:12`), so a full local run is not possible by design |
The script needed no change; nothing was rewritten. No password, key or token was used or written (P-1022).

**Waiting on, in order:** SE-5b's PR (none yet: the Visitor visa program, releases 1 and 2, added to `tools/staging-reset.ts`) merged → the desk runs `staging-reset.ts --dry-run`, then the real run, on staging → a deploy's check 6b prints `PASS seed: one Sample case opened` → one load-sec3 dispatch (firms_today=1). Shorter path if the Lead prefers: any released combination on staging (e.g. the five provincial streams from #6763's reset, if staging has a Provincial nominees program) is enough for check 6b; then SE-5b is not needed for SEC-3.

## Round 3 (Lead 8 via desk 5, 14 Dec): "run on what main's reset gives today, without the streams" — seed NOT confirmable
Checked in main's code (origin/main, 14 Dec):
* `tools/staging-reset.ts` steps a–c (`seedSampleFirms`, `seedSampleFirmsFrontOffice`, `resetSampleFirmSettings`, lines 165-172) add firms, staff, grants, front office and settings only: **no configuration, no release, no case.** The only releases the reset makes are step d's provincial streams (lines 181-192).
* The load needs at least one case on the smoke firm, or setup aborts: `sec3.k6.js` setup, "the Sample firm needs at least one case" (exit 108).
* A case opens only on a released combination: `deploy-smoke.sh` check 6b (lines 258-273) opens one Sample case on the first combination `GET /api/runtime/openable` names, and otherwise WARNs "staging holds no released combination" (deploy 49183901277, 14 Dec 00:16Z).
**So "without the streams" means 0 cases: a dispatch would end exit 108, a try spent for nothing (as 49073606147).** Seed status for desk 5: NOT confirmed; no dispatch yet. Tries used: 0 of 3.
The streams would be the release the load reads, not what it measures: SEC-3 times case list, case page, form-fill read and answer save, not stream content. Not covered in the run either way: provincial stream content, Configurator authoring, release and client-link routes (only the four routes above are measured).
Ways to a confirmed seed (Lead decides): (A, recommended) desk runs the reset **with** step d; if staging has a Provincial nominees program, one stream releases, the next deploy's check 6b prints PASS and qa tells desk 5 to dispatch. (B) If not, the Lead's A2 on #6466: release one combination on staging by the app's own release screens. (C) Wait for SE-5b (no PR yet).

## Round 4 (route A, desk 5 asks for the reset's workflow and inputs)
**There is no reset workflow on main (ceed1f1e7):** no file in `.github/workflows/` runs `staging-reset.ts`. The staging role GitHub's runners take may only run the migration and wall-owner task families (`deploy/cdk/lib/deploy-access.ts:81`, `:98`; no reset grant). So route A as written cannot run from Actions today. Two ways:
* **A1 (fastest; founder, sign-in):** the founder, signed in to the staging AWS account on the Mac, runs the task by hand in `tools/staging-wall-user.sh`'s pattern (stack `xr-staging`: cluster, service task definition `AppTask…`, outputs `AppAppSubnets` and `AppMigrateSecurityGroup`; container command override `./node_modules/.bin/tsx --tsconfig api/tsconfig.json tools/staging-reset.ts --expect-account <staging account> --expect-role <service task role name> --dry-run`, then the same without `--dry-run`). Exit 0 done, 2 refused, 1 a step failed; words in CloudWatch `/xr/staging/app`.
* **A2 (repeatable; founder merges):** a new row: `staging-reset.yml` (workflow_dispatch, main only, input `dry_run` default true) plus a `ResetRun` grant in deploy-access.ts. Both are pipeline / policy files: the founder merges.
**What qa checks to confirm cases:** (1) the reset's real run prints `<stream>: <label> released (combination …)` for at least one stream (not "not released"); (2) the next staging deploy's smoke log has `PASS  seed: one Sample case opened` or `PASS  seed: the smoke firm holds a case` (qa reads it with `gh api …/actions/jobs/<id>/logs`), replacing today's WARN (deploy 49183901277). Only then qa says "seed confirmed" here and desk 5 dispatches load-sec3.yml with firms_today=1.
