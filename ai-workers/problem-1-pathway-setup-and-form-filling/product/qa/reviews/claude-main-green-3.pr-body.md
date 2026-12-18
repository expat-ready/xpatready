Title: pipeline: MAIN-GREEN-3 — only new reds block a PR, a quarantine that expires within 24 h, a revert PR opened first when main turns red (P-1099)

## What and why
**P-1099 (founder "Yes, all three"), P-214 priority: a main-red fix, outside the build cap. Pipeline files: the founder merges.** Row: `product/BACKLOG.md` › MAIN-GREEN-3 (Lead 15's records PR #7686). Main's reds stop blocking PRs that did not cause them. No test is weakened: every suite still runs, and every red is still shown.

1. **Baseline** (`pr-suites.yml`, job `pr-suites`; `product/tools/main-green.py verdict`). Each part now uploads its rows (`pr-suites-rows-<i>`: set-up and suites outcomes plus run-suites.sh's table). This happens on PRs and on main's push runs. On a PR (never on a push to main) whose parts are red, each red suite is compared with its row in the newest of main's last 6 finished pr-suites push runs that ran it:
   * red there too: reported as "red on main too" and does not fail;
   * green there: fails (a new red);
   * not run there: fails (no baseline, fails closed).

   A set-up fault, a part with no table, or the script's own FAIL row still fails. A push run on main is judged exactly as before.
2. **Quarantine** (the existing list is extended, not a second one: `product/tools/pr-suites-quarantine.txt`). The line format is now `<suite>|<owner row>|<expires UTC>|<reviewer>|<reason>`, and the list is empty today.
   * The verdict reads **main's** copy, so a PR cannot quarantine its own red.
   * A quarantined suite now **runs** and shows its row. Until P-822 it was skipped in pr-suites; it no longer feeds `SUITES_QUARANTINE_AUTO`.
   * A quarantined suite that is red does not fail until its expiry. After the expiry it blocks again.
   * An entry a PR adds or changes must expire within 24 h, or `pr-suites` fails on that PR.
   * The Enforcer prints one `INFO C09 quarantine …` line per entry (owner, reviewer, hours left or EXPIRED) and a 🧪 block in its report.
3. **Revert first** (new `.github/workflows/main-revert.yml`, main's copy via `workflow_run`; `product/tools/main-revert.sh`). When a pr-suites push run on main finishes red:
   * It finds the suites that run made red (green or not run before; `main-green.py revert-plan`).
   * It finds the one first-parent merge in the run's range whose own pick (`run-suites.sh --changed c^1..c --modules --list`) holds one of them.
   * Exactly one such merge: it opens a plain `git revert` on `claude/main-green-revert-<12 hex>`. GITHUB_TOKEN pushes that branch only. The qa PR opener App opens the PR (titled "Revert …", body with "This reverts commit …") and labels it `urgent`.
   * It never merges. The urgent queue still needs ci, pr-rules (PIPE-CLEAN-REVERT), pr-suites, gates and Claude Approvals.
   * No candidate merge, or several: no PR. The summary says why.
   * One PR per merge: a branch or open PR that already exists stops a second one.
   * `queue-blocked.py` names an open `claude/main-green-revert-*` PR on its "main red" ACT line, and the Enforcer's C09 then says "reviewer: approve the revert PR's head" instead of asking the Lead to type a revert.
4. **Never relaxed.** The path list is `risk-suites.tsv` (main's copy), which already maps walls and permissions (tenant), two-step sign-in, migrations and schema, and money to their suites.
   * A red suite on that list always blocks: it is never "red on main too" and never quarantined.
   * A PR that changes a path on any of its lines gets no relaxation at all: every red blocks.

## Done when, with evidence
Run in this branch's clone (origin/main `2de1a0fcc0`), no network for the tests, US$0:
* `check-main-green.sh`: **12 passed, 0 failed**. It includes `main-green.py --self-test`, 20 rules: a main-only red does not block; a new red blocks; no baseline blocks; a part the plan dealt that left no rows blocks; an expired quarantine blocks; a never-relaxed suite red on main still blocks; a risk-path PR gets no relaxation; a never-relaxed suite cannot be quarantined; an entry over 24 h is refused. It also covers:
  * the four never-relaxed classes, each path hitting its line;
  * the workflows' wiring;
  * **a simulated red push** (scratch git remote, fake gh): exactly one revert PR, labelled urgent. Its branch is one commit back to main's tree before the merge, and pr-rules' `revert-clean.sh` passes it. A second run opens none, and a red already on main opens none.
* `check-main-smoke.sh`: 19 passed (+3: the ACT line names revert PR #77; an older revert PR left open does not stand for a new red; C09 points at the PR).
* `enforcer.sh --self-test`: exit 0 (+1: one quarantine line per entry, the expired one "blocks again").
* `check-write-token.sh` 44/0, `write-token.py` 0 findings (35 workflows), `check-workflow-security.sh` 24/0, `check-risk-suites.sh` 12/0, `check-revert-clean.sh` 15/0, `check-known-failures-quarantine.sh` 6/0, `ci-and-lists.mjs` clean, actionlint 1.7.9 clean on the three changed workflows.
* `check-main-green.sh` is added to ci.yml's `fast` list beside `check-main-smoke.sh`.

## Limits, said plainly
* **Bootstrapping:** until main's push runs have uploaded `pr-suites-rows-*` (the first push run after this merges), no red has a baseline, so every red still blocks as today. The first red main push after the merge can open a revert PR only once the previous run also has rows.
* **Queue batches:** the merge queue's `ci` shards (ci.yml) are not baselined here. A suite red on main still fails a batch, and revert first is what clears that. The row's "(and each queue check that runs suites)" is the next step if the Lead wants it.
* `run-suites.sh`'s hard-coded `QUARANTINE` (9 suites, P-205) still skips them in `--changed`. That list is untouched here (pre-existing), and the new list does not skip anything.
* GITHUB_TOKEN cannot push a commit that changes `.github/workflows/` (GitHub's `workflows` permission is not a GITHUB_TOKEN scope), so a merge that changed a workflow is not reverted automatically: the push is refused, the run says so, and C09 asks the Lead as before.
* `main-revert.yml` runs in environment `qa-pr-opener` (key, main only) with `contents: write` for the branch push. If the ruleset or the environment refuses, the run says so and C09 keeps asking the Lead.

## Risk
Medium (pipeline). The verdict only relaxes, with evidence from main's own runs. Every fault and every risk suite fails closed. Undo: the verdict step's MAIN-GREEN-3 branch, and delete `main-revert.yml`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
