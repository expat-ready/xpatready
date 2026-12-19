Title: pipeline: MAIN-REVERT-AUTO — a 30-min grace before the main-red revert; the clean revert merges with no reviewer line; the reverted PR is told (P-1116)

## What and why
Founder P-1116 (typed to Desk 6, 18 Dec 16:3x IST, "do whatever you recommend"; brief PIPE-FINISH-FIRST-3 PR 2, Lead 19). Today `main-revert.yml` (#7698) opens an urgent revert PR **at once** when a pr-suites push run on main is red, and its body asks a reviewer for `Reviewer: Approve <head>`.

1. **30-min grace** (`main-revert.sh`): when there is one merge to revert, it waits until 30 min after the red run ended (`GRACE_MIN`), then reads main's pr-suites push runs again:
   * the red run itself was **re-run and passed** (a re-run keeps its id) → no PR, the red was flaky; still re-running → it waits as below;
   * a newer run is **green** → no PR; the run summary says which run passed (a fix merged, or the red was flaky);
   * a newer run is **still running** → it reads again every 60 s, at most 30 more min (`EXTRA_MIN`), then decides;
   * a newer run is **red**: only if its rows show **every** suite this run found newly red (e.g. `check_b.ts`) as PASS again is the revert called off (that run's own red is its own main-revert run's to decide); a newer red run with no rows (set-up fault, lost runner) or no row for those suites says nothing new → the PR now;
   * no newer run → the PR, as today. It fetches main again before branching.
   The job's time-out goes 15 → 80 min (it holds one Linux job while it waits, only when a revert is planned).
2. **No reviewer line for an exact inverse.** Finding: no setting needs to change for this. Claude Approvals already passes such a PR with **0 humans**: its own summary on #7715 says "Claude approved this change. All rules are met. Humans in the loop: 0" (`.claude/approvals.yml` catch-all `claude: approves, seats: 0`); the urgent queue reads ci, pr-rules, pr-suites, gates and Claude Approvals, none of which is a reviewer line; the main ruleset asks for a PR and `ci`. So the revert PR already merges by itself through the urgent queue once its checks are green; only its body told people to wait for a reviewer. What this PR changes so that **only this branch AND the proven inverse** go through unreviewed:
   * `revert-clean.sh` (pr-rules' PIPE-CLEAN-REVERT step): a PR from `claude/main-green-revert-*` is held to "exactly the inverse of one merge" **whatever its title**. Before, retitling it (not "Revert …") skipped the check. A hand edit on that branch now fails pr-rules, so it never merges; the fix goes in its own PR, reviewed as usual.
   * `pr-rules.yml`: passes `HEAD_REF` (the PR's head branch) to that step.
   * The revert PR's body now says it merges by itself and no reviewer line is needed; `queue-blocked.py`'s line about an open revert PR says the same.
   * I did not touch `.claude/approvals.yml` or any classifier, so the claude-approvals skill was not needed. No such skill exists in this repo or session.
3. **The reverted PR is told**: after opening the revert, a comment on the reverted PR (`Merge pull request #N`) gives the red suite(s), the run id and link, the revert PR, and "Re-open with the fix".

## Settings changed, and the undo for each
| Setting | Changed? | Undo |
|---|---|---|
| Branch ruleset on main (`main: PR + ci required`, `no force push or delete`) | **No** (read via REST: PR + `ci`, 0 approving reviews) | — |
| Approvals policy `.claude/approvals.yml` | **No** (already 0 humans for non-gate paths) | — |
| `.mergify.yml` | **No** (the urgent queue and priority as today) | — |
| `main-revert.yml`: `GRACE_MIN: "30"`, `EXTRA_MIN: "30"`, time-out 80 | Yes | set both to `"0"` (back to "at once") and time-out 15 |
| `pr-rules.yml`: `HEAD_REF` to the clean-revert step | Yes | delete the `HEAD_REF` line (back to "title decides") |
| `revert-clean.sh`: the branch rule | Yes | revert this PR's change to it |
| Comment on the reverted PR | Yes | delete the "P-1116 (3)" block at the end of main-revert.sh |

## Done when, with evidence
Run in this cloud lane's copy, branch from origin/main `f850a0fe`:
* `bash product/tools/check-main-green.sh` → **exit 0, 29 passed / 0 failed** (12 before, 17 new; round 1 added: the red run re-run and passed → no PR; the red run being re-run counts as still running; a newer red run with no rows → PR; with no suite row → PR): red for 30+ min (no newer run) → it waits the 30-min grace, then one PR; red then a green push run within 30 min → **no PR**, summary says why; a newer run still red on the same suite → PR now; a newer red run showing our suite green again (another suite red) → no PR here; a newer run still running → reads again, at most 30 more min, then the PR; a job starting after the grace waits no more; the PR body says no reviewer line; the reverted PR #9 gets the comment (suite, run id, revert PR, re-open with the fix); **an edited revert on the branch fails pr-rules with a non-Revert title and with its Revert title** (an extra file), the untouched one passes whatever its title; pr-rules passes `HEAD_REF`; main-revert.yml carries grace 30, extra 30, time-out ≥ 75.
* Mutations (each → check-main-green.sh exit 1): the branch rule removed from revert-clean.sh → 1 FAIL; the grace wait removed → 2 FAIL; the green-again exit removed → 1 FAIL; round 1: the re-run check removed → 1 FAIL; a newer run with no rows treated as "no PR" → 1 FAIL.
* `check-revert-clean.sh` → exit 0 (15 passed); `check-workflow-security.sh` → exit 0 (24); `write-token.py --dir .github/workflows` → 37 workflows, 0 findings.

### Dry run: a planted red commit in a scratch repository (real clock, grace shortened to 2 min, fake GitHub)
Differs from the brief's "scratch branch": main-revert.yml reacts only to **main**'s push runs, so a real end-to-end run needs a red merge on main. This is the same script against a scratch git remote and a fake GitHub API (run 2 red), before round 1's changes (the grace path is unchanged by them).
A scratch git remote with main = c0, then merge #9 (changes `b.txt`, picks `check_b.ts`), a red pr-suites run 2 on it ending now (`check_b.ts` FAIL), a green run 1 before. Same fixture as check-main-green.sh, `GRACE_MIN=2 EXTRA_MIN=2 MR_POLL=30`, times UTC:

    10:40:01 planted: merge c366b8f5ad66 (#9) on main; red pr-suites run 2 ended 2026-12-18T10:40:01Z
    10:40:01 **main-revert (MAIN-GREEN-3):** run 2 on c366b8f5ad66, range 9adbc204d436..c366b8f5ad66 (1 merges): new reds check_b.ts; the one merge in range whose change picks them
    10:40:01 main-revert: grace: waiting 2 min, to 10:42 UTC
    10:42:01 main-revert: still red after the grace: no newer pr-suites push run on main since 2
    10:42:01 main-revert: waited 2 min in all; opening the revert PR
    10:42:01 main-revert: opened #41 (claude/main-green-revert-c366b8f5ad66), labelled urgent: Revert "Merge pull request #9 from o/feat"
    10:42:01 main-revert: told #9 (re-open with the fix)
    --- case B: a newer green run appears ---
    10:42:01 **main-revert (MAIN-GREEN-3):** run 2 on c366b8f5ad66, range 9adbc204d436..c366b8f5ad66 (1 merges): new reds check_b.ts; the one merge in range whose change picks them
    10:42:01 main-revert: no revert PR: main went green again within the grace (pr-suites run 3 on x passed after red run 2; a fix merged or the red was flaky)

With the real `GRACE_MIN=30` the open happens at red end + 30 min (the 25-case test checks "waiting 30 min, to 02:30 UTC" for a run ending 02:00).

Mutation: see above.
Duplicate check: searched BACKLOG*.md and open PRs (REST list) for main-revert / grace / revert reviewer; #7698 is the merged origin; none open.
Docs read: none (no new library API; the Actions runs list fields `status`, `conclusion`, `created_at`, `updated_at` are those main-revert.sh already reads).
Explainer: when main turns red, the robot now waits half an hour; if main is green again by then it does nothing, otherwise it opens the undo, which merges by itself because a check proves it is an exact undo, and it tells the PR that was undone to come back with a fix.

## Risk
* **Breaker: yes** (the brief): this decides who may merge without review. Who now merges without a reviewer: only a PR from `claude/main-green-revert-*` whose diff pr-rules proves to be exactly the inverse of one merge on main. As today, such a branch is pushed only by main-revert.yml (its GITHUB_TOKEN); anyone with write access could push a branch by that name, but then pr-rules holds it to the exact-inverse rule, so all they can merge is a clean revert of a merge on main. A revert of a merge that touched gate files (`.github/**`, `.mergify.yml`, …) still gets Claude Approvals' block, so the founder merges it.
* Unchanged and worth knowing (Question 1 on the WIP-CAP-APPROVED PR): every other product PR also merges with no reviewer line today; Claude Approvals approves with 0 humans and nothing in the queue reads `Reviewer: Approve`.
* The waiting job holds one of the 180 Linux job places for up to 60 min, only on a red push with one merge to revert.
* GitHub keeps one pending run per concurrency group (review nit 4): jobs now hold the group 30-60 min, not a few, so while one waits a second red queues behind it and a third replaces the second far more often than before. The newer run's range from main's last green still holds the merge, so nothing is lost (one PR per merge), but that revert comes later, from the later run.
* Pre-existing (review item 6): revert-clean.sh compares hunks with no context and no line numbers, so a hand-made "revert" that removes identical lines elsewhere in the same file would pass. On this branch only main-revert.sh pushes, with a plain `git revert`; it matters only if someone pushes a crafted branch of that name. Worth a follow-up row; not changed here.
* Pipeline files: the founder's merge.

On the demo: nothing. Cost: US$0 (runner minutes only while waiting). Context share: small.

## Review
* Round 1 (`7baf8737`, fresh Opus reviewer + breaker, REVIEW.md): **Changes**. No new hole in the bypass (branch-name trick, base, rename, binary, mode, quoting, a non-"Merge pull request" subject, time-out). I1 (a re-run of the red run was ignored, so a flaky red would be reverted unattended): fixed in `160e8a2f`, the red run is read again. I2 (a newer red run with no or empty rows blocked the revert for good): fixed, only proof that our suites are green again calls it off. Nit 3 (the PR body's "close it if a re-run shows flaky"): reworded. Nits 4, 5 and pre-existing 6: under Risk and the dry run.

## Questions
* **Question for the tech lead:** this PR waits behind WIP-CAP-APPROVED (brief: one at a time). Open it for review now, or keep it a draft until that one merges? I am keeping it a draft.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJs5SegePn4TwtH29yR
