<!-- PR title (first line below this comment) and body for the Lead to open (lab lane QA-PR, P-880; founder A512, A536 / P-888).
     Paste from "**What and why.**" down as the body. -->
lab: QA-PR — qa-pr-opener.yml opens a qa lane's PR when its gh writes are refused

**What and why.** Cloud qa lanes finish verdicts, but their gh writes (open PR, comment, label) are refused, so proofs sat on branches. R1.55 waited until the Lead opened #4423 by hand. The founder's rule (A536 / P-888) is that lanes open their own PRs. `qa-pr-opener.yml` opens the PR itself on a push to `claude/**` when all of these hold:
* the newest commit subject starts `qa:`;
* every file the branch changes against main (three-dot diff) is under `product/qa/`, `product/state/` or `prototype/studio/tests/`;
* the branch has no open PR, and no PR someone closed without merging.

Title = that subject. Body = `product/qa/pr-body/<branch-slug>.md` at the commit (slug: branch minus `claude/`, `/` as `-`) if present. Otherwise it is built from the branch's commit messages plus their `Done when:` and `Duplicate check:` lines. It never labels and never approves (P-277).

**Plan.** The rules are in `product/tools/qa-pr-opener.sh`, so they can be tested.
* The workflow's `open` job runs it, on push only, with `contents: read` and `pull-requests: write`; the top-level permissions are `{}`.
* Its `test` job runs `check-qa-pr-opener.sh` on a PR that changes any of the three files.
* The test job lives in this workflow because wiring it into `ci.yml` would touch a file outside this item's list (P-526b).

**Checks and results** (each command and its exit code):
* `actionlint .github/workflows/qa-pr-opener.yml` (v1.7.7): exit 0
* `bash product/tools/check-qa-pr-opener.sh`: 23 passed, 0 failed, exit 0.
  * **The workflow itself, on a simulated event.** The test reads the YAML, applies the push trigger's branch and path filters and the `open` job's `if`, fills its env with the `github.*` values, then runs its own `run:` line in a throwaway git copy against a stand-in `gh`:
    * a qa push to a claude/ branch with no PR **opens the PR** (head and title checked);
    * an app-code-only push does not trigger;
    * a push to main does not trigger;
    * a branch deletion skips the job;
    * a `pull_request` event never runs the open job.
  * **The rules:**
    * a qa commit with no PR opens one (title = newest subject, head/base, `Done when:` and `Duplicate check:` lines, every commit listed, no attribution trailer, one POST to `/pulls` and no label);
    * the body file is used, including a nested-branch slug;
    * a non-qa subject opens none;
    * app code anywhere on the branch, a workflow file or a product tool opens none;
    * an open PR is not duplicated, and a PR closed without merging is not reopened;
    * an earlier merged PR does not block;
    * a branch outside claude/, or an empty branch, opens none;
    * the workflow's permissions, triggers, job conditions and never-cancel setting are as described.
* **Fail-first:**
  * path rule disabled: 3 FAIL; duplicate rule disabled: 2 FAIL;
  * workflow env `BRANCH` wired to `github.ref`: the workflow case fails;
  * paths filter widened to `ai-workers/**`: the app-code trigger case fails.
  * All restored: 23/23.
* `bash product/tools/check-workflow-security.sh`: 24 passed (checkout SHA-pinned).
* `shellcheck` on both scripts: only SC1091 (info: the sourced `guard-test-lib.sh` was not followed).
* The branch merged origin/main on 1 Dec (it was 307 behind); every check above was rerun after the merge.

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0, live AI off

**Risk:** medium (pipeline; a workflow with write rights).
1. **The opened PR has no checks at first.** GITHUB_TOKEN starts no workflow run (GitHub's rule), so the PR it opens gets no pr-rules, module-cards, CodeQL, ci or review-rounds run until the next push from the lane's own token. The qa skill needs the follow-up line in Question 1; without it the PR exists but stays checkless.
2. **Write rights.** The token can create PRs only. It runs on same-repo pushes only (a fork cannot push to `claude/**`). Commit text reaches the script through env and jq, never `${{ }}` inside `run:`. The checkout keeps no credentials (`persist-credentials: false`). Labels and approvals stay with P-277.
3. **Run cost.** It runs on pushes to `claude/**` that touch the three paths. It is a 3-minute job, one per branch at a time, never cancelled (P-371).

**How to revert:** revert this PR

**Explainer**
What changed: a workflow opens the PR for a qa branch whose own session cannot.
Why: qa verdicts sat on branches until the Lead opened PRs by hand (P-888: lanes open their own PRs).
What could break: an opened PR has no checks until the lane pushes again. A wrong path rule could open a PR for non-qa work; 23 fixtures guard against that.

**Questions** (each with my recommendation):
1. **Line for `.claude/skills/qa/SKILL.md` (for the Lead to add).** I did not add it. The skill is at 10,231 bytes, and `check-docs.sh` fails it over 10 KB, so any added line fails. Recommendation: trim an older line and add this one under §5's "Commit your report…" line:
   `**gh write refused (QA-PR):** push anyway: qa-pr-opener.yml opens the PR when the newest subject starts qa: and the branch touches only qa/, state/ or studio/tests/ (body: qa/pr-body/<branch minus claude/, / as ->.md, else your commit bodies' Done when: and Duplicate check: lines). Its PR starts no checks (GITHUB_TOKEN), so once it appears (gh api repos/{o}/{r}/pulls?head=…) push your next real record (the PR number in your report), never an empty commit; the Lead labels.`
2. **Checks on the opened PR.** The clean fix is a GitHub App token, because its events do start runs; the Lead App key exists (LR-174). It is a founder decision on a secret (STATE F6), so it is not in this PR. Recommendation: use the follow-up push now, and decide on the App token if that proves unreliable.
3. **What this does not fix.** After the PR exists, qa lanes still cannot post the reviewer line, comment or label. The Lead does those (P-277 unchanged). P-888 says lanes open their own PRs; for builders' PRs that still needs the App-token route.
4. **This file.** This body file lives at `product/qa/pr-body/lab-qa-pr-opener.md`. Recommendation: keep it as the first example of the convention, or delete it in this PR before the merge; either is fine.

**Done when:** actionlint clean; `check-qa-pr-opener.sh` shows that the workflow, on a simulated push, opens a PR for a qa commit on a claude/ branch with no PR; a non-qa commit opens none; app-code paths open none; an existing PR is not duplicated; PR green (pr-rules, CodeQL, module-cards, review-rounds); a fresh reviewer and breaker Approve the head with "Reviewer: Approve <full sha>" (scope checked: GITHUB_TOKEN `pull-requests: write`, `contents: read` only); labelled.

Duplicate check: no other workflow opens PRs (`grep -rln 'pulls.*POST\|POST.*pulls' .github/workflows`: only this one). `search/issues "qa-pr-opener"` found 0 issues and 6 closed PRs that only match on words (#3556, #3367, #2406, #1506, #525, #1691); none is about opening PRs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda5bpBhazFG1TvhfVQC
