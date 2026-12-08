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
1. **Replaying #5900's merge commit on a scratch branch turns the check red:** **met.** Branch `main-smoke/replay-5900`: commit 26b9b82c is pre-#5900 main (8dcbd81) plus this PR's pr-suites.yml. Commit c254122c merges #5900's merge commit 07e5123b onto it, so the tree is exactly #5900's merge tree. Run [48049397130](https://github.com/expat-ready/xpatready/actions/runs/48049397130) (`main-smoke main-smoke/replay-5900 c254122c…`) picked the whole set (full=true, 24 parts). It finished **red** at 17:33 IST: parts 10, 12, 14, 17 and 18 red, and job `pr-suites` red. The suites that "failed twice" are `check_qa395_q8a_counts.ts`, `check_qa165_readiness_paths_api.ts`, `check_qa165_taiwan_israel_api.ts` and `check_fo3st3_types_browser.ts`: the same family #5971 names (India read back as Afghanistan). The replay's range is wider than #5900 alone (8dcbd81 to the merge, because main had moved before #5900 merged). The tree is the same, and the failures are #5900's.
2. **One green main push shows it passing:** **partly met; the main part is owed after the founder merges.** A push run passing end to end: [48049302361](https://github.com/expat-ready/xpatready/actions/runs/48049302361) on 26b9b82c (the replay base) went plan, 1 part, then `pr-suites` all **green** in 4 min. The workflow reads its push trigger from the pushed commit, so a run *on main* can only happen after this PR merges. The first push to main after that is the proof. Lead: check that `queue-blocked.py` prints `main smoke: pr-suites on main <sha> success`. Until then it prints `main smoke: no finished pr-suites push run on main in the newest 30: not measured`, as it did here at 17:34 IST.
3. **A red dry run reaches the Lead within 15 min:** **met up to the Enforcer's own send, which runs on the Mac.** At 17:34:18 IST, 22 s after the replay run finished (17:33:56 IST), the real `queue-blocked.py` against GitHub (`QB_SMOKE_BRANCH=main-smoke/replay-5900`) printed `ACT   main red: pr-suites on main-smoke/replay-5900 c254122c636d failed (run 48049397130, …)`. enforcer.sh's C09 lines, run on that output, gave `FAIL C09 red queue-held: main red: … -> Lead: open a plain git revert of the merge that broke main now`. A red C09 is what the Enforcer sends to the current Lead (step 8, every run) and pushes to the founder at once (step 9, `PUSH:`). It runs every 15 min (:14, :29, :44, :59), so the Lead hears within 15 min of a red run finishing. This cloud lane cannot reach the Mac Lead session (ListAgents: no reachable agent). **Question for the tech lead:** to close this with a message the Lead actually received, run the Enforcer once with `QB_SMOKE_BRANCH=main-smoke/replay-5900` in its environment, then note the time it reached you. Then delete the scratch branch `main-smoke/replay-5900` (it ran 24 parts once and runs nothing more unless pushed again).

## Review round 1 (fresh Opus reviewer on 6dfcff98: Changes, 1 Important, 2 Nit), answered in this head
* **Important: a later, quicker green push run hid an earlier red one.** queue-blocked.py took the newest run by created_at. #5941 merged at 10:10 IST, between #5900's merge (10:00) and #5900's red (10:21). A records run that went green at 10:11 would have cleared the alarm before it ever fired. **Fixed twice over:**
  * (1) pr-suites.yml: a push now tests everything since main's **last green smoke** (`<last green sha>..<sha>`, read with `actions: read`). It falls back to `<before>..<sha>`, then `<sha>^1..<sha>`. So any push made while a code run is red or unfinished re-tests that code's suites and cannot come out green over it.
  * (2) queue-blocked.py: the newest red run is cleared only by its own re-run turning green, or by a green run **created after the red one finished**.
  * Tests for the #5900/#5941 order and for "green after the red finished clears it" are in check-main-smoke.sh.
  * **Live proof:** commit e9534ea1 on `main-smoke/replay-5900` holds only this round's pr-suites.yml and was pushed after the red c254122c. Its run [48060215947](https://github.com/expat-ready/xpatready/actions/runs/48060215947) planned `range=26b9b82c…..e9534ea1…` (the last green). It did not plan `c254122c..e9534ea1` (the push's before), so it ran #5900's whole set again (full=true, 24 parts): ROUND1_RESULT.
* **Nit:** the smoke's status line dropped "main's guards green," from the not-held line. **Fixed:** it is now an info line apart from the guards' "not measured" note. Tested.
* **Nit:** C09's main-red branch had no test. **Fixed:** check-main-smoke.sh runs enforcer.sh's own C09 lines (extracted with sed, not copied) on a main-red answer (red C09 with the revert action), a check-only ACT (its old action) and a not-held answer (PASS).

## Checks run here
* `check-main-smoke.sh`: 13 passed, 0 failed. `check-write-token.sh`: 37 passed.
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
