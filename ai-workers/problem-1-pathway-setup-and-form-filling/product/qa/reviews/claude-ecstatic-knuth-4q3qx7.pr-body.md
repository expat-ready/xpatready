Title: pipeline: PIPE-MAIN-SMOKE — pr-suites on every push to main; a red one turns the Enforcer's C09 red (Lead + founder push)

**PIPE-MAIN-SMOKE (recovery b, 8 Dec; founder A604).** Pipeline and agent-settings files (`.github/workflows/`, `.claude/skills/enforcer/`): **the founder merges this PR**, not the queue.

## Why
#5900 merged at 10:00 IST 8 Dec on `ci` and Claude Approvals while its own `pr-suites` was still running. That run (47983578107) finished **red at 10:21 IST, after the merge**. Main then stayed red for 6+ hours until the revert (#5971), and nothing told the Lead. (#5900's merge had first parent 49bc5323, not its PR base 8dcbd81: main had moved on in between.)

## What changes
1. **`.github/workflows/pr-suites.yml`** also runs on `push` to `main` (and to `main-smoke/**` scratch replay branches). It reuses the same jobs (plan, parts, verdict). No job is copied. On a push it tests the pushed commit as checked out (no test merge). The suites come from what the push brought: `<before>..<sha>`, or `<sha>^1..<sha>` when `before` is not an ancestor. Those are the same pick tools as a PR run: change-kind.sh, full-suites-when.py, pr-suites-plan.sh and run-suites.sh `--changed --modules`. The whole set runs only for the risky class. A records-only push runs no suite (green in about a minute). Each push gets its own concurrency group (`pr-suites-push-<sha>`), so GitHub never drops a waiting main run. The run is named `main-smoke <branch> <sha>`. The PR and dispatch paths are unchanged.
2. **`product/tools/queue-blocked.py`** reads the newest finished `pr-suites` push run on main (cancelled and skipped runs are left out). If it is red, it prints `ACT   main red: pr-suites on main <sha> failed (run <id>, <url>): open a plain git revert …` first. If the runs can't be read, it prints a warn line, never a silent pass. If there is no finished run yet, it prints a note. `QB_SMOKE_BRANCH` reads a replay branch instead (dry run only).
3. **The existing notifier, no new one.** The Enforcer's C09 (`queue-blocked.py`) already turns red on any ACT line. A red C09 is sent to the current Lead (the `TO:` line from CURRENT-LEAD.md) and pushed to the founder at once (`PUSH:`). The Enforcer runs every 15 min, so the Lead hears within 15 min of the red run finishing. `enforcer.sh` C09 now gives the main-red line its own action ("open a plain git revert of the merge that broke main now") instead of "merge the check-only fix". SKILL.md's C09 row says so. The check count stays 21 (A553).
4. **`product/tools/check-main-smoke.sh`** (new, 8 cases, fake GitHub answers, no network) runs in ci.yml's tools list.

## Done when (the row)
1. **Replaying #5900's merge commit on a scratch branch turns the check red:** REPLAY_RESULT
2. **One green main push shows it passing:** GREEN_RESULT
3. **A red dry run reaches the Lead within 15 min:** DRYRUN_RESULT

## Checks run here
* `check-main-smoke.sh`: 8 passed, 0 failed.
* `enforcer.sh --self-test`: every line ok.
* `check-workflow-security.sh`: 24 passed. `check-ready-opener.sh`: 54 passed (it reads queue-blocked.py's grammar; unchanged).
* actionlint was not run here (its download host is outside this session's network). The `workflow-lint` check runs it on the PR.

## Cost and load
US$0, GitHub's machines, no model call, live AI off. Each code push to main adds one pr-suites run with the parts its change picks (ceil(units/25), most often 1 to 3 parts, the full 24 only for the risky class). Records pushes add only the plan job. Nothing is cancelled (P-371).

Duplicate check: `grep -rn "push: { branches: \[main\]"` in .github/workflows finds only demo-update.yml (deploy, no suites). nightly.yml tests main once a day. queue-blocked.py read guards.yml on main (PR-only since 20 Nov, so "not measured").
Breaker: no (pipeline). Reviewer: a fresh Opus reviewer posts `Reviewer: Approve <head>`.
On the demo: nothing changes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKox3DJ3kAkzXYppuZrQ
