# GitHub pipeline audit, for the founder's 09:00 IST window, 14 Dec 2026

Read-only. Written by a cloud session for the founder and Lead 7 on 13 Dec, 23:47-00:50 (14 Dec) IST. Nothing was changed: no setting, workflow, label, comment or PR, other than this records PR.
**Base:** `history/lab-2026-12-06/lab-audit-2026-12-03.md` (the 3 Dec audit). This file reports only what has changed since then, and does not repeat that audit.
**Decisions respected:** P-1009..P-1016 (main), P-1017 (records PR #6904, open) and P-1018 (#6910, open), P-892 and P-771.

**Window and sample.** All counts cover **48 h: 11 Dec 18:20 UTC to 13 Dec 18:20 UTC** (11 Dec 23:50 IST to 13 Dec 23:50 IST), read from the GitHub REST API between 23:47 IST on 13 Dec and 00:50 IST on 14 Dec, unless a line names another sample.
* **Workflow runs:** 25,330 runs of 34 workflows, read per workflow in 6-hour slices. reviewer-gate hit the API's 1,000-run cap in 5 of its 8 slices, so its 6,436 is a floor.
* **Pull requests:** 413 created in the window (197 Mergify batch drafts, 125 by the qa PR opener App, 89 by the founder's login, 2 by Dependabot).
* **Mergify:** the "Mergify Merge Queue" check summary on each of 216 PR heads, plus the bodies of the 197 batch drafts.
* **Jobs:** 22,969 jobs of 2,190 runs. Taken: every completed `ci` and `pr-suites` run that was not cancelled, plus one cancelled run in three; one run in four of codeql, walks, skeleton, safety and deploy. Other workflows are not in the job sample, so concurrency figures are a floor. A first full pull was lost at the 30-minute background limit and was re-run smaller (try 2 of 3).
* **Opener logs:** the qa-pr-opener job log of each of 820 completed runs.
* **Wall time:** a run's `run_started_at` to its last `updated_at`, so it includes time spent waiting for a machine.

**Refused (P-892):** reading `GET /repos/.../rulesets` (plus repository settings, environments, cache usage, Actions permissions and runners, in the same call) was refused by the safety check as "Undermining Oversight". It was not tried another way. So the ruleset's bypass list, its other rules and the runner list are **not verified** here. The only ruleset facts below are what Mergify's own check summaries print about the ruleset; they have to be read anyway for scope item 3. To verify, the founder or the desk can open Settings > Rules > Rulesets.
**Skill not found:** no `claude-approvals` skill exists in this repository (`.claude/skills/`) or in this session. Item 4 instead uses the official pages approvals, approvals-policy and approvals-github-rules (code.claude.com/docs/en/…, read 13 Dec, 23:5x IST).

---

## Red now

| # | What | Measured (48 h) | Owner / already in hand |
|---|---|---|---|
| R1 | **Code batches fail at twice the bar.** | **28 of 136** `ci` runs on product and product-alone batch drafts failed (**20.6%**): product 11/48, product-alone 17/88. The bar is under 10% (P-1011 (4)). Records, verdicts and pipeline batches failed 0 of 56. | 16 of the 28 failed on a PR whose final head was already in the batch, and that PR later merged **through the queue unchanged** (git compare of PR head and batch head). So the cause was not that PR's code. See row 4. |
| R2 | **Merges outside the queue reset the queue.** | 18 PRs (of 155 merged) merged outside Mergify. **36 batch drafts were closed** with "Merge queue reset: the base branch head moved outside the merge queue". A further 13 were closed because a PR ahead of them was removed. Only 125 of 197 batch drafts merged. | P-1011 (1) and P-1013 (1) set the slots (09:00 and 20:00 IST). P-1017 is the cure (row 1). Row 2 covers the 7 of them that were GitHub auto-merges. |
| R3 | **Drafts turn ready under the founder's login, not the App's.** | On the 125 opener-App PRs, **45 of 66 ready_for_review events** were made by the founder's login and 21 by the App. From the reviewer's Approve comment to ready: App median **0.4 min** (p90 33, n=21); founder's login median **12.6 min** (p90 301, n=38). | #6910 (P-1018, founder merge, open). |
| R4 | **The opener drops branches that "moved on".** | **26 of 820** opener runs skipped with "the branch has moved on … the newer push has its own run". At least one branch never got a PR (`claude/mergify-bug-priority`; #6908 was opened by hand hours later, per #6915). | #6915 (row OPENER-MOVED-ON, founder merge, open as a draft). |
| R5 | Scheduled and manual suites red. | `nightly` 3 of 4 runs failed; `load-sec3` 3 of 3 (manual); `walks-stripe` 3 of 11; `staging-wall-user` 1 of 5. None blocks a merge. | Lead. |
| R6 | **A founder-merge file merged with no click at merge time.** | #6867 (`.mergify.yml`): GitHub auto-merge was enabled at 21:44 IST under the shared login, then merged at 00:18 IST with Claude Approvals failed and no review (the login's bypass). 9 auto-merge enables in 48 h, 7 merged outside the queue. | Row 2 (founder setting). |
| — | Cleared since the morning. | `queue-only-merge` failed 56 of 64 pushes to main, the last at 16:01 UTC. It has been green on all 8 pushes since #6861 merged at 16:15 UTC. | Done. |

---

## What changed since the 3 Dec audit

| Then (3 Dec) | Now (main at 9675287c, 13 Dec 17:53 UTC) | Source |
|---|---|---|
| 39 workflows | **32**: 21 deleted (queue-gate, label-guard, lead-read, review-rounds, records-label, product-brake, guards, red-on-old, pipeline-heartbeat, studio-lint, studio-audit, test-graph, trace, measures, module-cards, lab-proofs ×2, cockpit-tests, cycle-timeline, enf-803, lead-tools-tests) and 14 added (reviewer-gate, ready-opener, queue-only-merge, flaky-rerun, codeql, migration-stamp-recheck, claude-builder, staging-walk, staging-wall-user, walks-stripe, walks-boldsign, load-sec3, zap-baseline, lead-gap-test) | `git diff --name-status` 82658a85..9675287c |
| 572 tool files | **270** | `git ls-tree` |
| `.mergify.yml` 663 lines, 4 queues | **622 lines, 5 queues** (verdicts, product, product-alone, pipeline, records). There is **no `urgent` queue or priority rule on main**: it is planned for the 09:00 window (P-1013 (b), P-1015). | file |
| Approvals in observe mode | **Enforcing** (the mode line was deleted on 3 Dec). The catch-all rule "Claude approves", seats 0. Gate and guard files are `claude: blocks` with no override, so a pipeline PR can never pass the check and is merged by the founder outside the queue (approvals.yml header). | `.claude/approvals.yml` |
| Label gate (Approve line, then label, then Mergify) | Label gone; Mergify queues on `check-success = Claude Approvals` plus ci, pr-rules, pr-suites and gates. **The "Reviewer: Approve <head>" comment remains, as the ready-opener's trigger:** all **164** such comments on opener PRs in the window came from the founder's login. | queue_conditions; issue comments |
| Ruleset "main: PR + ci required" with no approval | Mergify's summary on #6764 lists `github-review-approved` and `check-success = @github-actions/ci` as "required by GitHub repository ruleset rule `main: PR + ci required`". So the rule now also asks for an approval. **Not verified through the API** (refused, see top). | Mergify summary, #6764 |
| No CodeQL workflow | `codeql.yml` (8 Dec), with records excluded by path filter | file |
| max_parallel_checks 4 | Still 4 (8 Dec, citing 180/180 Linux jobs); ticket 5023043 for 500 is open | `.mergify.yml` L12 |
| CODEOWNERS: PR #4038 open | **No CODEOWNERS file on main.** The 3 Dec audit (B4) found it cannot be satisfied while one login writes every PR. That stays true until P-1017. | `git ls-files` |

---

## 1. Ruleset on main and required checks

* **Not read** (refused, P-892). The parts Mergify reports: rule `main: PR + ci required` asks for an approving review (`github-review-approved`) and `@github-actions/ci` (success, neutral or skipped).
* **Effective gate for a queued PR**, from `.mergify.yml` on main: queue on `Claude Approvals`, `ci`, `pr-rules`, `pr-suites` (and `gates` for product and product-alone; `xfa-engine` when engine paths change), then merge on `ci` (plus `skeleton` for product paths). `Claude Approvals` is the approver GitHub counts (P-849).
* **The bypass:** 18 outside-queue merges in 48 h. #6528, #6533, #6589, #6612, #6659, #6664, #6678, #6690, #6691, #6693, #6788, #6836, #6854 and #6861 are pipeline, lab, tooling or REVIEW.md. #6636, #6642, #6663 and #6667 carry app or test code (#6663 and #6667 were merged together at 19:11 UTC on 12 Dec, after their batches failed 4 times). Each one resets every running batch (P-1011 (1)).

## 2. Workflows: runs, wall time, failure and cancel rates (48 h)

Wall time is in minutes, over completed runs that were not skipped. The failure rate counts failure, startup_failure and timed_out over all completed runs. Skipped means the job-level `if` was false: such a run uses no machine.

| Workflow | Runs | Median | p90 | Failed % | Cancelled % | Skipped % | Main triggers |
|---|---:|---:|---:|---:|---:|---:|---|
| reviewer-gate.yml (floor) | 6,436 | 0.2 | 3.5 | 32.5 | 21.4 | 46.1 | check_run 3304, issue_comment 1373, pull_request_target 886 |
| ready-opener.yml | 3,063 | 0.7 | 7.7 | 0.0 | 6.3 | 47.2 | issue_comment 1856, workflow_run 1204, schedule 3 |
| flaky-rerun.yml | 2,564 | 0.4 | 3.6 | 0.0 | 0.0 | 96.0 | workflow_run 2564 |
| comment-run.yml | 1,855 | 1.0 | 0.8 | 0.0 | 0.0 | 99.9 | issue_comment 1855 |
| pr-rules.yml | 1,725 | 0.6 | 4.4 | 1.3 | 8.5 | 39.9 | pull_request 1725 |
| pr-suites.yml | 1,371 | 8.0 | 78.0 | 3.2 | 15.6 | 49.5 | pull_request 1210, push 161 |
| ci.yml | 1,210 | 2.6 | 44.8 | 7.9 | 21.3 | 0.0 | pull_request 1209, workflow_dispatch 1 |
| walks.yml | 1,102 | 1.9 | 8.0 | 0.3 | 6.1 | 51.6 | pull_request 941, push 161 |
| walk-report.yml | 1,100 | 0.5 | 4.2 | 0.0 | 0.0 | 85.3 | workflow_run 1100 |
| codeql.yml | 1,087 | 12.3 | 17.6 | 0.0 | 0.0 | 0.0 | pull_request 926, push 161 |
| qa-pr-trigger.yml | 837 | 0.4 | 5.4 | 0.5 | 0.0 | 0.0 | push 827, pull_request 10 |
| qa-pr-opener.yml | 825 | 0.8 | 6.6 | 0.0 | 2.8 | 0.6 | workflow_run 825 |
| skeleton.yml | 794 | 2.5 | 6.7 | 0.0 | 0.9 | 49.0 | pull_request 794 |
| safety.yml | 505 | 1.8 | 5.2 | 0.0 | 19.4 | 16.6 | pull_request 505 |
| deploy-synth.yml | 196 | 1.3 | 5.3 | 0.0 | 0.5 | 10.7 | push 161, pull_request 35 |
| demo-update.yml | 161 | 1.0 | 5.1 | 6.8 | 25.5 | 0.0 | push 161 |
| item-proof.yml | 161 | 0.5 | 4.6 | 0.0 | 0.0 | 0.0 | push 161 |
| staging-walk.yml | 82 | 2.3 | 12.2 | 0.0 | 0.0 | 0.0 | workflow_run 81, workflow_dispatch 1 |
| deploy.yml | 80 | 10.1 | 22.0 | 0.0 | 12.5 | 0.0 | push 80 |
| queue-only-merge.yml | 64 | 2.0 | 6.5 | 87.5 | 0.0 | 0.0 | push 64 |
| Copilot review (dynamic) | 32 | 3.6 | 7.4 | 0.0 | 0.0 | 0.0 | dynamic 32 |
| workflow-lint.yml | 25 | 0.3 | 4.2 | 0.0 | 0.0 | 0.0 | pull_request 25 |
| walks-stripe.yml | 11 | 9.8 | 15.1 | 27.3 | 0.0 | 0.0 | push 10, workflow_dispatch 1 |
| migration-stamp-recheck.yml | 9 | 0.5 | 0.7 | 0.0 | 0.0 | 0.0 | push 9 |
| xfa-engine.yml | 6 | 4.6 | 8.1 | 0.0 | 0.0 | 0.0 | pull_request 4, schedule 2 |
| staging-wall-user.yml | 5 | 3.0 | 4.6 | 20.0 | 0.0 | 0.0 | workflow_dispatch 5 |
| nightly.yml | 4 | 43.0 | 46.3 | 75.0 | 0.0 | 0.0 | workflow_dispatch 2, schedule 2 |
| dynamic/dependabot/dependabot-updates | 4 | 2.7 | 3.3 | 0.0 | 0.0 | 0.0 | dynamic 4 |
| claude-builder.yml | 3 | 24.8 | 24.8 | 0.0 | 0.0 | 0.0 | schedule 3 |
| lead-gap-test.yml | 3 | 0.2 | 0.2 | 0.0 | 0.0 | 0.0 | pull_request 3 |
| lead-gap.yml | 3 | 0.2 | 0.2 | 0.0 | 0.0 | 0.0 | schedule 3 |
| load-sec3.yml | 3 | 0.8 | 0.8 | 100.0 | 0.0 | 0.0 | workflow_dispatch 3 |
| zap-baseline.yml | 3 | 5.5 | 5.5 | 0.0 | 0.0 | 0.0 | workflow_dispatch 3 |
| walks-boldsign.yml | 1 | 7.4 | 7.4 | 0.0 | 0.0 | 0.0 | workflow_dispatch 1 |

Note: reviewer-gate's 32.5% "failed" was not examined. Its runs start on every check_run and comment, and 46% are skipped. The 1,855 comment-run and 2,564 flaky-rerun runs are 96-100% skipped, so they cost API events, not machines.

**Split of the two heavy ones:**

| | Runs | Result | Median / p90 wall |
|---|---:|---|---|
| `ci` on batch drafts | 192 | 164 success, 28 failure (14.6%; code queues 20.6%) | 47.5 / 72.2 min |
| `ci` on PRs | 1,002 | 680 success, 255 cancelled (superseded by a newer push, 25%), 67 failure (6.7%) | 1.7 / 20.2 min |
| `pr-suites` on PRs | 1,004 | 290 success, 474 skipped, 211 cancelled, 29 failure | 5.1 / 61.3 min |
| `pr-suites` on batch drafts | 197 | all skipped (by design) | — |
| `codeql` on batch drafts | 143 | all success | 12.1 / 16.6 min |

**Jobs per merge batch** (189 batch `ci` runs with jobs read): median **36 jobs** (p90 36, max 37). Add 3 CodeQL jobs on 143 of 192 batches and 1 skeleton job on product paths: about **40 jobs a batch**. Job time per batch: median **871 job-min** (p90 919) for `ci` alone.
**Slowest batch jobs** (124 successful or failed runs each; median / p90 / max min): shard 6 34.4 / 42.0 / 47.4; **shard 5 33.8 / 41.2 / 45.1** (second slowest by median); shard 4 33.7 / 40.0 / 45.0; shard 11 33.2 / 40.8 / 46.1; shard 17 32.7 / 42.8 / 49.2 (the highest p90). The 24 shards run 25.0-34.4 min median, so no single shard is an outlier: shard 5 is 1.4 min over the median shard. `pr-suites` parts (4,802 jobs): median 30.8, p90 38.8, max 51.4 min.
**Set-up inside a shard** (12 sampled batch runs, 144 shard jobs): about 1.8 min of about 30 (see §7).
**Failed jobs in the 28 failed batch runs:** the aggregate `ci` 27; `regression` packs 8; `fast` 5; shard 22 5; shard 9 5; shard 6 4; shards 15 and 17 2 each; shards 2, 19 and 24 and `gates` 1 each.
**Where the job-minutes go** (sampled jobs, 272,420 job-min in 48 h): `ci` on batches 110,705 (41%); **`pr-suites` on pushes to main 78,188 (29%)**; `pr-suites` on PRs 73,208 (27%); everything else under 4%. The push run (PIPE-MAIN-SMOKE) re-tests main after each push. **70 of its 161 runs tested a tree identical to a batch draft's head** (git tree sha of the pushed commit compared with the trees of the 197 batch drafts): 30,444 job-min. See row 6.

## 3. Mergify queues (48 h)

**Queue time** comes from the "Mergify Merge Queue" summary on each merged PR ("N in the queue, M of it CI"), 137 PRs:

| Queue | Merged | Queue time median / p90 | CI part median / p90 |
|---|---:|---|---|
| records | 58 | 7 / 60 min | 2 / 5 min |
| product-alone | 41 | **92 / 230 min** | 61 / 86 min |
| product | 34 | 77 / 120 min | 52 / 77 min |
| verdicts | 3 | 34 min | 4 min |
| pipeline | 1 | 13 min | 10 min |
| all | 137 | 51 / 151 min | 23 / 70 min (CI is 50% of queue time) |

**Batch drafts by queue and size** (197): product 52 (**41 of size 1**, 11 of size 2); product-alone 88 (size 1 by rule); records 53 (42 of 1, 11 of 2); verdicts 3; pipeline 1. `batch_size: 2` is reached in 11 of 52 product batches: the 5-minute wait rarely finds a partner.
**Outcomes:** 125 merged; 36 closed by a base reset (a merge outside the queue); 13 closed because a PR ahead was removed (11 "checks failed", 2 "manually dequeued"); 3 closed with "merge conditions cannot be satisfied due to failing checks"; 2 dequeued by a command; 14 closed while their body still read "being checked" (12 of them have a failed `ci` run, see R1); 4 still running at the end of the window.
**Batch failure rate:** see R1 (code 20.6%, all queues 28/192 = 14.6%).
**Bounced PRs** (Mergify's own "Left the queue" lines, as now shown on the 216 heads; a PR that was later requeued and merged shows only its last cycle, so this is a floor): **9**. That is 3 "checks failed" (#6663 and #6667, "the failure is in this pull request"; #6665, "not proven to be this pull request's failure"), 5 "conflict with base branch" and 1 manual dequeue.
**max_parallel_checks 4 against the 180-job cap:** from job start and end times (sampled workflows only, so a floor): **peak 188 jobs running at once; 366 minutes of the 48 h with 170 or more running.** One batch is about 40 jobs, so 4 parallel checks is about 160 jobs before any PR-level job. Queue wait for a machine (job created to started; 14,201 jobs): all median 1.6 min, p90 21.7, p99 161; **`pr-suites` median 4.2, p90 33.8, p99 209 min**; `ci` median 0.8, p90 16.0. This is the P-771 check done twice (concurrency from job intervals, and queue wait from job timestamps): the cap binds at peaks. It is not a standing shortage (median waits under 2 min, except pr-suites at 4.2).
**urgent:** not on main (see the change table); nothing to measure.

## 4. Claude Approvals policy and CODEOWNERS

* `.claude/approvals.yml` (190 lines) has 3 rules: a catch-all `**` "approves, seats 0"; gate files (`.github/**`, `.mergify.yml`, `.githooks/**`, CLAUDE.md, AGENTS.md, REVIEW.md, `**/.claude/**`) `blocks`; and **about 120 named tool scripts** `blocks`. P-1013 (1) already orders that list cut to "the scripts that decide a gate" in the window PR.
* **What the official pages say about P-1017's plan** (approvals-policy, approvals-github-rules, read 13 Dec 23:5x IST):
  * "A machine user … counts as a person." An agents' machine account **would fill a `humans` seat** unless it is named out: `seats: [{ count: 1, from: [humans, "!<agents' login>"] }]`.
  * "The author can fill one seat without approving." So also add `"!pr/authors"`, or a PR the founder's login opens counts the founder twice.
  * "Require no more than one approval in GitHub, and ask for more people in `seats`." The ruleset keeps its 1 approval.
  * Pair it with "Dismiss stale pull request approvals" or "Require approval of the most recent reviewable push".
  * On a GitHub merge queue the check is "Stamped for merge queue". **The pages say nothing of Mergify**, so the P-1017 dummy-PR trial is the only proof that a seat approval lets a pipeline PR pass through Mergify.
* **The gap this audit can measure:** today an Approve comment, a ready flip and a seat approval all come from one login. 164 of 164 Approve comments and 45 of 66 ready flips on opener PRs came from it. Until P-1017, no policy can tell the founder from an agent. That is why rows 1, 2 and 5 below come first or early.
* **CODEOWNERS:** none on main. Not proposed: it adds nothing until there are two identities (3 Dec audit B4), and after P-1017 the Approvals seat does the same job with the author excluded.

## 5. The qa PR opener and ready-opener Apps (48 h)

| Measure | Value | Sample |
|---|---|---|
| Opener runs | 825 (820 completed: 2.8% cancelled, 0 failed) | runs |
| Outcomes from the log | 507 "already has a PR"; **124 opened**; 26 "moved on"; 38 "subject does not start with qa:" (no body file); 25 "body file at the repo-root qa/reviews/" (5 lanes); 5 "path outside qa records"; 32 with no opener line in the log | 820 job logs |
| Success (a PR opened when one was due) | 124 opened, against 26 moved-on skips: **at most 82.7%** of the runs that should have opened one did. At least 1 confirmed lost branch. | logs |
| Push to PR | median **1.0 min**, p90 12.0, max 27.9 (the last qa-pr-trigger push run before the PR, to the PR's creation) | 125 App PRs |
| Approve to ready | App: median 0.4, p90 33 min (n=21). Founder's login: median 12.6, p90 301 min (n=38) | 59 PRs with both events |
| ready-opener runs | 3,063 (47% skipped, 6% cancelled, 0 failed) | runs |
| Open App PRs at the window's end | 26 | PRs |

**OPENER-MOVED-ON.** This row is not on main or on the Lead's branches; its text is #6915's body. Measured: 26 skips in 48 h, 3.2% of runs. They cluster in bursts (11 between 04:55 and 05:19 UTC on 13 Dec). The workflow_run event reports `main` as its branch, so the log does not name which lane branch was skipped. Which of the 26 ended with no PR is therefore **not measured**, beyond the one #6915 names. #6915 re-judges the current head (at most 3 times) instead of trusting a run that a push outside the path filter never starts.

## 6. Runners and concurrency

* **Queue wait per job, 48 h** (created to started, 14,201 jobs that ran): median 1.6 min, p90 21.7, p99 161.4, max 264.1. By workflow (median / p90 / p99): pr-suites 4.2 / 33.8 / 208.8; ci 0.8 / 16.0 / 30.7; walks 0.8 / 11.1 / 21.9; codeql 0.1 / 5.2 / 15.3; skeleton 0.7 / 5.6 / 7.9; safety 0.2 / 3.6 / 15.3; deploy 0.05 / 4.3 / 12.4. Compare 3 Dec: "3-4 seconds, no machine shortage". That is no longer true at peaks.
* **Concurrency:** peak 188 sampled jobs, 366 min at 170 or more (§3). Self-hosted: only `demo-update` (runner label `xr-mac-light`); the runner list could not be read (refused).
* **Cancelled runs and why** (48 h): `ci` PR runs 255 of 1,002 (25%) and `pr-suites` 211 of 1,004 (21%) were superseded by a newer push to the same PR (`cancel-in-progress` on PR events; batch branches excluded). `safety` 98 of 505 and `walks` 67 of 1,099, the same. `reviewer-gate` 1,376 and `ready-opener` 192 were replaced by a newer event in their concurrency group. `demo-update` 41 of 161 (a newer push to main). `deploy` 10 of 80. No batch `ci` run was cancelled (P-1014: orphan runs of closed batches run to the end).
* **Cost of the 36 reset batch drafts:** 52 runs on them used **28,954 job-min** in 48 h (jobs read), all thrown away.

## 7. Built-in features not used (or used)

| Feature | State | Verdict |
|---|---|---|
| GitHub merge queue (ruleset) | Not used; Mergify is kept (3 Dec audit, P-845) | Keep Mergify. Its scopes and parallel mode have no GitHub equivalent. |
| Mergify `max_checks_retries`, `skip_intermediate_results`, priority rules, freeze | Not in `.mergify.yml` on main | Already ruled for the window (P-1011 (3), P-1012 (b), P-1013 (b)(c)). Row 4 gives the measured case. |
| Auto-merge (GitHub) | **On**, and used outside the queue: 9 enables in 48 h, all by the shared login; 7 merged outside the queue, among them #6867 (`.mergify.yml`) merged with Claude Approvals failed. Mergify does not need it (its own `merge_protections_settings.auto_merge_conditions: true` queues PRs). | **Switch it off until P-1017** (row 2) |
| Environments with required reviewers | The opener's key lives in environment `qa-pr-opener` (main only, per ready-opener.yml); the environment list could not be read (refused) | A required reviewer on a deploy environment is a review gate a person holds. It waits for P-1017's second identity, so it is not proposed now. |
| Larger runners | Not used; the repository is public, so standard runners are free | The cap is concurrent jobs, not machine size. A 4-core runner would shorten a ~30 min shard, but it is billed even on a public repository. Not measured here, so not proposed (P-771). |
| Dependency caching | `setup-node` npm cache on in ci's jobs; Playwright Chromium installed per job | Sampled shard set-up (12 batch runs, 144 shard jobs): checkout 0.75, cloud-setup 0.78, setup-node 0.12 and Chromium 0.13 min median, about **1.8 min of a ~30 min shard (6%)**. Caching has little left to win. |
| Path filters | On codeql, walks, skeleton, safety, deploy-synth, xfa-engine and qa-pr-trigger; not on ci, pr-suites or pr-rules (they decide inside their `kind` and `plan` jobs) | Job-level filters were already weighed in P-1012 (d) (dry run first) |
| Job re-use (`workflow_call`) | None: 0 reusable workflows; `setup-node` and cloud-setup are repeated in 6 ci jobs | Only tidier. No gain measured, so not ranked. |
| CodeQL on Mergify batch drafts | Runs on every batch draft (143 in 48 h) | Row 7 |

---

## Ranked changes (at most 7; official settings first; nothing weakens a review gate; nothing lets an agent approve or merge its own work)

| # | Change | Official setting or code | Measured gain (number; source) | Risk | Undo | Who acts |
|---|---|---|---|---|---|---|
| 1 | **Finish P-1017: an agents' machine account, then one Approvals seat for the founder on gate paths, excluding the agents' login and the author.** Pipeline PRs then pass `Claude Approvals` on the founder's approval and merge through Mergify's `pipeline` queue, not by hand. | **Setting:** a GitHub account with Write (founder, ~30 min per P-1017); `.claude/approvals.yml` gate rules `verdict: { claude: blocks }` gain a seat `[{ count: 1, from: [humans, "!<agents' login>", "!pr/authors"] }]` (approvals-policy: "a machine user … counts as a person"; "the author can fill one seat without approving"). | **18 merges outside the queue → 36 batch resets → 28,954 job-min thrown away** in 48 h (PR merge data, batch draft bodies, jobs of the 36 drafts). Plus 13 drafts closed because a PR ahead left. | If the exclusion is wrong, an agent's login fills the seat: self-approval. P-1017's dummy-PR pair (the founder's approval merges, an agent's stays red) must pass **before** any real PR. Mergify behaviour with seats is not documented: the trial is the proof. | Revert the approvals.yml PR; remove the account's Write. | Founder: account, token, merge of approvals.yml. Lead: the policy PR and the trial (15 Dec per P-1017). |
| 2 | **Switch off GitHub's own auto-merge until P-1017 is live** (added on Lead 7's ask, 14 Dec ~00:3x IST). Afterwards, **give the ruleset bypass list the founder's own login only**, never the agents'. | **Setting:** Settings > General > Pull Requests > "Allow auto-merge" off. After P-1017: the bypass list of the main ruleset holds the founder's login only. Optionally, a push ruleset "Restrict file paths" on the gate paths with the same bypass (Enterprise; **not verified** that it applies to a PR merge, so test it on a dummy PR). | **#6867** (`.mergify.yml`, a founder-merge file): auto-merge was enabled at 16:14 UTC (21:44 IST) by the shared login, and it merged at 18:48 UTC (00:18 IST) by that login with **0 approving reviews and `Claude Approvals` failed**, so through the login's bypass and with no click at merge time. In 48 h, **9 auto-merge enables, all by the shared login; 7 merged outside the queue** (#6528, #6642, #6690, #6691, #6693, #6854, #6861), 2.3 h after enabling at most. That is **7 of the 18** outside-queue merges, and each reset the running batches (R2). Mergify does not use it: none of the 137 queue merges carries an `auto_merge_enabled` event (PR events of 216 PRs). | The founder must click at merge time; that is the point. PRs with auto-merge already on (#6786 at the window's end) should be checked after the switch. **The proposed pr-rules check does not work**: pr-rules is not a ruleset-required check (Mergify lists only `ci` and an approval as the ruleset's), it does not run on `auto_merge_enabled`, and #6867 shows the bypass merges past a failed required check anyway. Until P-1017, nothing on GitHub can tell his click from an agent's on the same login. This setting removes only the deferred, unattended path. | Tick "Allow auto-merge" back on. | Founder: the setting (now) and the bypass list (after P-1017). Lead: the dummy-PR test of the push ruleset. |
| 3 | **Ask GitHub again to raise the 180 concurrent-job cap** (ticket 5023043), then `max_parallel_checks` 4 → 6, the yml's own undo line. | **Setting:** an enterprise support request; one Mergify line after it lands. | Peak **188** jobs at once, **366 min** of 48 h at 170 or more; `pr-suites` jobs wait p90 **33.8 min**, p99 **209 min** (14,201 jobs, created to started). P-771: measured twice (intervals and waits). | None from the ticket. Raising parallel checks before the cap rises would starve PR checks again (8 Dec). | Mergify line back to 4. | Founder: ticket (P-1012 (a), already yes). Lead: the Mergify line, only after GitHub confirms. |
| 4 | **Mergify `max_checks_retries: 1`** on product and product-alone, with `skip_intermediate_results: true`, in the 09:00 window PR. Playwright reports retried tests as flaky (P-1012 (c)). | **Setting:** `.mergify.yml` `queue_rules` (Mergify docs). Already ruled: P-1011 (3), P-1012 (b). | 28 of 136 code batches failed (20.6%). **16 of them failed on a PR that later merged through the queue unchanged** (git compare). From failure to merge took median **37 min** (p90 85), **16.4 PR-hours** in 48 h (15 of the 16 timed). | A retry costs one more batch run (36 jobs, ~871 job-min) and can hide a flaky test, so keep the flaky report. | Delete the line. | Founder merges `.mergify.yml`; Lead or the Answers Lead drafts (09:00 window). |
| 5 | **Merge #6910 (P-1018), then #6915 (OPENER-MOVED-ON).** Lanes leave PR opening to the opener App, so the ready-opener, not the founder's login, turns drafts ready. On "moved on", the opener re-judges the branch's current head (at most 3 times). | Code, already built: one line of `.claude/skills/next/SKILL.md`; `product/tools/qa-pr-opener.sh` (85/85 checks). | Approve to ready: App median **0.4 min** (p90 33) vs the founder's login median **12.6 min** (p90 301). **45 of 66** ready flips on App PRs were made by the founder's login. **26 of 820** opener runs skipped as "moved on" (3.2%), and at least 1 branch lost its PR (#6908, opened by hand hours later). | Lanes depend on the opener once #6910 lands, so #6915 should follow it the same day. The re-judge loop is bounded at 3 and tested. PRs a lane already opened stay as they are. | Revert either. | Founder merges both (`.claude/` and a gate script). |
| 6 | **Skip the `pr-suites` push run on main when the pushed tree equals a batch draft's tree whose `ci` passed.** Keep it for every other push (cross-scope merges, merges outside the queue). | Code: a step in `pr-suites.yml`'s plan job (git tree compare, read-only API). No setting does this. | **70 of 161** push runs re-tested an identical tree: **30,444 job-min** in 48 h, 11% of all sampled job time and about 4 batch-equivalents a day of the cap. | The guard must require that draft's `ci` success, or a red tree slips by. A dry run (P-1012 (d) style) proves it first. | Revert. | Lead designs; founder merges (`.github/`). |
| 7 | **Do not run CodeQL on Mergify batch drafts.** The PR head and the push to main are both scanned already. | Code: job `if: ${{ !startsWith(github.head_ref, 'mergify/merge-queue/') }}` in `codeql.yml` (a `pull_request` branch filter matches the base, not the head). | **143** batch runs, **429** job starts, about **1,890 job-min** in 48 h (median 13.2 job-min a batch, 42 sampled). Small, but every job counts at the cap peaks. | None for coverage: the PR run scans the same code, and the push run scans main. Check CodeQL is not a required check first (ruleset not read). | Revert. | Lead; founder merges. |

**Not proposed, on purpose:**
* Raising `max_parallel_checks`, or larger runners, without the 500-job ticket answered (P-771: see §6).
* CODEOWNERS (§4).
* Anything that lets `Claude Approvals` pass gate files, or lets a lane mark ready or merge: out of scope until P-1017 is live.
* Cancelling orphan batch runs (P-1014: accepted).
