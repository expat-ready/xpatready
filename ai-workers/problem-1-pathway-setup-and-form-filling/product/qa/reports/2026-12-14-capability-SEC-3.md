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
