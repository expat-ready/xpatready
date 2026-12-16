# qa capability R1.1 — 9 Dec 2026 (cloud qa lane, for Lead 87)

Run: `/qa capability R1.1`, started on the founder's "go" (9 Dec 21:3x IST, P-880). Commits: the cloud clauses are read from deploy run 48197048709, which deployed **3d9036498** (staging trails main; clause 1 is recorded at 3d9036498). The local checks ran on **c084c48b8** (origin/main head). Opus 5.5, medium. No AWS call, no model call, US$0.

## Verdict
**Partial — parts missing, no verdict (P-606).** R1.1 is **not** "waiting only on qa": one part is not merged and two outside steps are not done.

| Clause (`qa/clauses.tsv`) | Status | Evidence |
|---|---|---|
| 1 The app runs in ca-central-1 from PF-7's image | **confirmed** (staging) | deploy run [48197048709](https://github.com/expat-ready/xpatready/actions/runs/48197048709) (workflow_dispatch, main 3d9036498, 9 Dec 00:33Z), GitHub runner: build job builds `studio/Dockerfile` (PF-7) and pushes to `$ACCOUNT.dkr.ecr.ca-central-1.amazonaws.com/xr-staging-studio`; staging job log: "xr-staging runs sha256:ba6d0bd257d9…0b1303 (took 214s)", AWS_REGION ca-central-1 |
| 2 Database, files and logs in Canada, read from the cloud account | confirmed (unchanged) | `qa/reports/2026-12-06-capability-R1.1-clause-c.md` |
| 3 The smoke passes against the cloud address | **not** | same run: 7 PASS, `SKIP firm address` (no domain, R1.24), **`SKIP signed-in: these AWS credentials may not read xr/staging/SMOKE_STAFF_TOTP (it is absent, or the staging role's read grant SmokeStaffRead is not deployed yet)`**; production job **skipped** |

## What is missing, exactly
1. **PF-PRD1 not merged** (production's first create): `deploy/cdk/lib/service.ts:171` on main still throws `xr:serviceTasks=0 is for staging only: production always runs 2 tasks`, so a first production create with an empty image registry cannot come up. Founder merges (deploy/ path).
2. **Outside step: the smoke staff secret.** PF-8cs (#5330, merged 7 Dec) is on main and its step works on fakes, but on staging it SKIPs: `xr/staging/SMOKE_STAFF_TOTP` is absent or the `SmokeStaffRead` grant is not deployed. `cycle-plan.json` names it: "after #5684 (SES sender) merges, type xr/staging/SMOKE_STAFF_TOTP". #5684 merged 9 Dec 00:03Z; staging was deployed at 00:33Z, after it, and still SKIPs.
3. **Outside step: a production deploy** (P-938 order). No deploy run has ever run the production job: all 9 deploy.yml runs (3 Dec to 9 Dec) show the production job `skipped`.

## Like a person
The person for R1.1 is the operator watching a deploy. Read the deploy run as they would (jobs gate, build, staging green; production skipped; smoke lines above).
**Could not test:** a browser walk on https://app.staging.lab.expatready.com from this cloud copy. The container's proxy refuses the host (`curl: (56) CONNECT tunnel failed, response 403`). It is a permission widening, so it goes to the founder; not asked, because the GitHub runner's smoke covers the same address. No local isolated copy was walked: R1.1's clauses are about the cloud, and a local copy proves none of them.

## Underneath (on c084c48b8, twice each)
* `tests/check_pf8cs_smoke_signin.ts`: 26/26 twice (right key PASS, wrong key FAIL in our words, absent secret SKIP with its reason, nothing secret printed). Run with `tsx --tsconfig api/tsconfig.json` from `studio/` (it needs decorators on).
* `tests/check_pf8cf_edge_address.ts`: 15/15 twice.
* `deploy/cdk` `npm test` (`node --test`): **260/260** (service, edge, backup, observability, deploy-access, ses-sender, sign-in-task …).
* Suites, coverage, graph: not rerun (capability mode on a deploy row with no app-code change since the last after-merge round; Actions minutes were reported billing-locked in today's after-merge report). The CI of main's head is the record.

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor. No new replayable check: nothing broken was found, only parts missing (already rows: PF-PRD1, PF-8cs's secret step).

## Questions for the Lead
1. R1.1 was started as "built, waiting only on qa". It is not: PF-PRD1 is unmerged and two founder steps (type `xr/staging/SMOKE_STAFF_TOTP` and deploy `SmokeStaffRead`; order the production deploy) are open. Should the cycle plan move R1.1 to "waits on the founder" so P-968's "finish first" list shows the real holder?
2. Clause 3 "the smoke passes against the cloud address": does a production smoke count as part of it (P-938), or is staging's signed-in PASS enough for Works? qa reads it today as staging signed-in PASS **and** a production deploy with its smoke.

## Suggestions
* *Needed for the proof · Capability:* after the founder types the secret, one staging dispatch of `deploy.yml` re-scores clause 3 in minutes (qa reads the log; no walk needed).
* *Later · Scaffolding:* give cloud qa lanes read access to the staging host (allowlist `app.staging.lab.expatready.com`) so a person-like walk of the cloud address is possible here (a founder decision; a permission widening).
