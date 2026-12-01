<!-- PR title (first line below this comment) and body for the Lead to open (lab lane QA-PR, P-880; founder A512, A536 / P-888).
     Paste from "**What and why.**" down as the body. -->
lab: QA-PR — qa-pr-opener.yml opens a qa lane's PR when its gh writes are refused

**What and why.** Cloud qa lanes finish verdicts, but their gh writes (open PR, comment, label) are refused, so proofs sat on branches. R1.55 waited until the Lead opened #4423 by hand. The founder's rule (A536 / P-888) is that lanes open their own PRs. `qa-pr-opener.yml` opens the PR itself on a push to `claude/**` when all of these hold:
* the newest commit subject starts `qa:` and has a summary after it;
* every file the branch changes against main (three-dot diff, renames split into delete + add) is a regular file under `product/qa/`, `product/state/` or `prototype/studio/tests/` (no symlinks or submodules);
* the branch has no open PR, and no PR someone closed without merging.

Title = that subject, cut to 256 characters. Body = `product/qa/pr-body/<branch-slug>.md` at the commit (slug: branch minus `claude/`, `/` as `-`) if it is text and under 60 KB. Otherwise it is built from the branch's commit messages plus their `Done when:` and `Duplicate check:` lines. The messages sit in a text block and those two lines' text in inline code, so an @-mention notifies no one and a "closes #n" closes nothing. It never labels and never approves (P-277).

**Plan.** The rules are in `product/tools/qa-pr-opener.sh`, so they can be tested.
* The workflow's `open` job runs it, on push only, with `contents: read` and `pull-requests: write`; the top-level permissions are `{}`.
* **It runs main's copy of the script** (the checkout is `ref: default_branch`, fetch-depth 0). The pushed branch is read only through git at `github.sha`, so a branch cannot swap in its own script (the breaker's B1).
* Until this merges, main has no script, so the job says so and exits 0.
* Its `test` job runs `check-qa-pr-opener.sh` on a PR that changes any of the three files.
* The test job lives in this workflow because wiring it into `ci.yml` would touch a file outside this item's list (P-526b).

**Checks and results** (each command and its exit code):
* `actionlint .github/workflows/qa-pr-opener.yml` (v1.7.7): exit 0
* `bash product/tools/check-qa-pr-opener.sh`: 35 passed, 0 failed, exit 0.
  * **The workflow itself, on a simulated event.** The test reads the YAML, applies the push trigger's branch and path filters and the `open` job's `if`, fills its env with the `github.*` values, then runs its own `run:` line in a throwaway git copy against a stand-in `gh`:
    * a qa push to a claude/ branch with no PR **opens the PR** (head and title checked);
    * an app-code-only push does not trigger;
    * a push to main does not trigger;
    * a branch deletion skips the job;
    * a `pull_request` event never runs the open job;
    * **a branch that rewrites the script** (and touches qa/): main's copy runs and refuses it, and the rewritten script never runs.
  * **The rules:**
    * a qa commit with no PR opens one (title = newest subject, head/base, `Done when:` and `Duplicate check:` lines, every commit listed, no attribution trailer, one POST to `/pulls` and no label);
    * the body file is used, including a nested-branch slug;
    * a non-qa subject opens none;
    * app code anywhere on the branch, a workflow file or a product tool opens none;
    * an open PR is not duplicated, and a PR closed without merging is not reopened;
    * an earlier merged PR does not block;
    * a branch outside claude/, or an empty branch, opens none;
    * the workflow's permissions, triggers, job conditions, checkout of main and concurrency are as described.
  * **Round-1 findings, each now a fixture:**
    * a rename from app code into qa/ opens none;
    * a symlink under qa/ opens none;
    * a file name with a space and an accent works;
    * a bare `qa:` subject opens none;
    * a binary body file, or one over 60 KB (it used to fail with "argument list too long"), falls back to the commit messages;
    * a 300-character subject is cut to 256;
    * an @-mention in a commit body lands inside the text block;
    * GitHub's "Actions may not create PRs" refusal fails red and names the setting.
  * **Round-2 minors, each now a fixture:** a `Done when:` line with `@someone closes #2` lands in inline code; a commit gone by a force-push or deletion gives exit 0, not a stale red run.
* **Fail-first:**
  * path rule disabled: 3 FAIL; duplicate rule disabled: 2 FAIL;
  * workflow env `BRANCH` wired to `github.ref`: the workflow case fails;
  * checkout without `ref: default_branch`: 3 FAIL, including the rewritten-script case;
  * dropping `--no-renames` did **not** fail the rename case. With `--raw -z`, git lists a rename's old (app) path first, and that path is refused anyway, so the flag is a second layer, not the only one;
  * paths filter widened to `ai-workers/**`: the app-code trigger case fails.
  * All restored: 35/35 (after round 2's fixes).
* `bash product/tools/check-workflow-security.sh`: 24 passed (checkout SHA-pinned).
* `shellcheck` on both scripts: info notes only: SC1091 (the sourced lib), SC2094 (one file read twice, never written) and SC2016 (literal backticks, intended).
* The branch merged origin/main on 1 Dec (it was 307 behind); every check above was rerun after the merge.

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0, live AI off

**Precondition (blocks the outcome, not the merge).** Opening a PR with GITHUB_TOKEN needs the repository setting "Allow GitHub Actions to create and approve pull requests". `product/design/org-move-checklist-enterprise-2026-11-17.md:175` records it as off (P3c). This session could not read the live setting (the read was refused). While it is off, every qualifying qa push gets a red run that names the setting, and no PR. See Question 2.

**Risk:** medium (pipeline; a workflow with write rights).
1. **The opened PR has no checks at first.** GITHUB_TOKEN starts no workflow run (GitHub's rule), so the PR it opens gets no pr-rules, module-cards, CodeQL, ci or review-rounds run until the next push from the lane's own token. The qa skill needs the follow-up line in Question 1; without it the PR exists but stays checkless.
2. **Write rights.** The token has `pull-requests: write` and nothing else. It runs on same-repo pushes only (a fork cannot push to `claude/**`). Commit text reaches the script through env and jq, never `${{ }}` inside `run:`. The checkout keeps no credentials. The script is main's copy, so only this YAML comes from the branch, as for every push workflow; changing it needs the `workflow` scope. Labels and approvals stay with P-277.
3. **Run cost and gaps.** It runs on pushes to `claude/**` that touch the three paths. It is a 3-minute job, one per branch at a time, and nobody cancels one (P-371); GitHub does replace a waiting run with a newer push's run, which judges the newer commit. The paths filter sees only what a push changed, so a message-only amend or an empty `qa:` commit starts no run; the next real qa push does. A merge of main as the newest commit has git's subject, so it gets no PR (the skill line covers it).

**How to revert:** revert this PR

**Explainer**
What changed: a workflow opens the PR for a qa branch whose own session cannot.
Why: qa verdicts sat on branches until the Lead opened PRs by hand (P-888: lanes open their own PRs).
What could break: an opened PR has no checks until the lane pushes again. A wrong path rule could open a PR for non-qa work; 23 fixtures guard against that.

**Questions** (each with my recommendation):
1. **Line for `.claude/skills/qa/SKILL.md` (for the Lead to add).** I did not add it. The skill is at 10,231 bytes, and `check-docs.sh` fails it over 10 KB, so any added line fails. Recommendation: trim an older line and add this one under §5's "Commit your report…" line:
   `**gh write refused (QA-PR):** make your newest commit a qa: one (not a merge) and push: qa-pr-opener.yml opens the PR when the newest subject starts qa: and the branch touches only qa/, state/ or studio/tests/ (body: qa/pr-body/<branch minus claude/, / as ->.md, else your commit bodies' Done when: and Duplicate check: lines). Its PR starts no checks (GITHUB_TOKEN), so once it appears (gh api repos/{o}/{r}/pulls?head=…) push your next real record (the PR number in your report), never an empty commit; the Lead labels.`
2. **The setting, or an App token (founder).** There are two ways to make this open PRs:
   * **(a) Turn the setting on.** It also lets any workflow's token approve PRs. label-guard counts only OWNER, MEMBER or COLLABORATOR Approves, and label-sweep removes a `review: approved` added by github-actions[bot], so P-277 should still hold. That is reasoned, not proven.
   * **(b) A GitHub App token** (LR-174's Lead App, or a qa-only App with pull-requests: write). It needs no repo-wide setting, and **its PRs start checks**, so the follow-up push in Question 1 is no longer needed.

   Recommendation: (b). It fixes both GitHub limits at once. It needs a secret and `actions/create-github-app-token` (STANDARDS §1 gate), so it is a follow-up row and not part of this PR. Merging this now is safe: until (a) or (b) is in place it opens nothing, and every qualifying qa push gets a red run naming the setting (lead-watch should expect these; they block no PR).
3. **What this does not fix.** After the PR exists, qa lanes still cannot post the reviewer line, comment or label. The Lead does those (P-277 unchanged). P-888 says lanes open their own PRs; for builders' PRs that still needs the App-token route.
4. **This file.** This body file lives at `product/qa/pr-body/lab-qa-pr-opener.md`. Recommendation: keep it as the first example of the convention, or delete it in this PR before the merge; either is fine.

**Done when:** actionlint clean; `check-qa-pr-opener.sh` shows that the workflow, on a simulated push, opens a PR for a qa commit on a claude/ branch with no PR; a non-qa commit opens none; app-code paths open none; an existing PR is not duplicated; PR green (pr-rules, CodeQL, module-cards, review-rounds); a fresh reviewer and breaker Approve the head with "Reviewer: Approve <full sha>" (scope checked: GITHUB_TOKEN `pull-requests: write`, `contents: read` only); labelled.

Duplicate check: no other workflow opens PRs (`grep -rln 'pulls.*POST\|POST.*pulls' .github/workflows`: only this one). `search/issues "qa-pr-opener"` found 0 issues and 6 closed PRs that only match on words (#3556, #3367, #2406, #1506, #525, #1691); none is about opening PRs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda5bpBhazFG1TvhfVQC
