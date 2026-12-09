Title: pipeline: LAB-AUT-1 step A — reviewer-gate check run, observe only (ADR-2 option R)

Pipeline path (.github/workflows/, product/tools/): the **founder merges** this PR (P-214); ready-opener never marks it ready (gate files).

**Built on #6113 (PIPE-247c, approved, not merged yet):** this branch merges #6113's head 51942c1d2d into main. Once #6113 merges, the branch is rebased onto main and its diff is this item's commit alone.

## What and why
ADR-2 (LAB-AUT-1), option R, picked by Lead 81 in #6129 (comment 7536385655). The design note is product/design/reviewer-gate-status-2026-12-09.md (#6129) §2–§3. Today the reviewer gate acts at draft → Ready, so anyone who presses Ready skips it. Option R moves it to the merge queue as a check that only the qa PR opener App can sign. **Step A (this PR) posts the check and nothing reads it.** Step B, requiring it in `.mergify.yml`, is a separate PR after 24 h of agreement with ready-opener.

**What it posts:** one check run named `reviewer-gate` on the head of every open `claude/**` PR in this repository, signed by the qa PR opener App:
- `success`, "Reviewed": `judge_pr()` passes the head. That means one of:
  - the reviewer's `Reviewer: Approve <head>` comment;
  - claude[bot]'s APPROVED review plus the staged `.approve` line, P-964;
  - a merge from main that keeps its parent's Approve, PIPE-247c.
  A path in lead-read-paths.txt also needs `Lead read the diff: <head or that parent>` (P-823).
- `failure`, "Not reviewed": the same reason ready-opener gives.
- `failure`, "GitHub could not be read: re-run": a read error. It never posts success on an error.

**Only claude/** branches of this repository are judged** (fresh review B1 at 8ea3081): `post_check()` reads the PR first and posts nothing, saying "skipped", on a fork's head or a non-claude branch, whichever event reached it; the `pull_request_target` condition also requires `head.repo.full_name == github.repository`.

The App's existing run on the head is updated (PATCH). A new run is created only when the App has none there, so each head has one verdict.

**One rule, two readers.** `reviewer-gate.py judge_pr()` holds rules 2 and 4: judge(), the PIPE-247c parent rule and the Lead-read rule. They were moved word for word out of ready-opener.sh's inline Python (net −80 lines there), so ready-opener and the check cannot disagree on a head. Rule 3 stays in ready-opener only: gate files keep the PR a draft for the founder. At merge, gate files are Claude Approvals' rule, so the check passes a reviewed, Lead-read gate-file PR. The 24 h agreement count leaves gate-file PRs out.

**Events.** Each event runs main's copy of the workflow:
- `pull_request_target` opened, synchronize, reopened, ready_for_review (claude/** heads);
- `issue_comment` created by a writer with `Reviewer:` or `Lead read`;
- ci's `workflow_run`;
- Claude Approvals' `check_run` completed;
- a 20-min sweep of the open claude/** PRs;
- `workflow_dispatch`.

Every run checks out `ref: main` only and reads the PR through the API, as data. The key's environment `qa-pr-opener` admits main only. Runs form one concurrency group per PR, never cancelled.

**App token (Lead 81's condition).** `permission-checks: write`, `permission-pull-requests: read`, `permission-contents: read`, named explicitly. New rule **write-token.py A1**: any step that mints an App token with no `permission-*` input fails CI. Such a token would get every right the App holds, Checks: write included. Both existing App-token workflows (ready-opener.yml, qa-pr-opener.yml) already name theirs.

Files:
- `.github/workflows/reviewer-gate.yml` (new);
- `product/tools/reviewer-gate.py`: `read_paths`, `lead_read`, `judge_pr`, `post_check`, and the `--post-check` CLI;
- `product/tools/ready-opener.sh`: the inline judge shrinks to one `judge_pr()` call;
- `product/tools/write-token.py`: A1;
- `product/tools/check-ready-opener.sh`: 10 cases for posting (two are a fork's claude/x and a non-claude branch: nothing posted), plus the workflow shape. The shape asserts that `.mergify.yml` names no reviewer-gate and that in-place queue checks stay impossible (design §2.2);
- `product/tools/check-write-token.sh`: A1 fails, and reviewer-gate.yml's shape passes.

## Founder step before it can post (A607)
In the "expat-ready qa PR opener" App's settings, open Permissions and set **Checks: Read and write**. Then accept the permission update on the installation. Until then, every post gets HTTP 403. The run is red and names the call. No merge is affected, because nothing requires the check.

## Not in this PR
- Step B: `check-success = @<app slug>/reviewer-gate` in the product, product-alone and pipeline queues.
- Step C: PRs open ready.
- No `.mergify.yml` change, no ruleset change, no approvals.yml change. Live AI stays off.

## Done when
- [x] check-workflow-security.sh: 24 passed, 0 failed. write-token.py: 25 workflows, 0 findings.
- [x] On `git archive` of the head: check-ready-opener.sh 90/90, check-write-token.sh 44/44, check-reviewer-gate.sh PASS, check-approvals-policy.sh PASS, check-lead-blockers.sh 16/16, ci-and-lists.mjs clean. check-flaky.sh (61), check-comment-run.sh (16) and check-flaky-rerun.sh (1) fail identically on `git archive` of origin/main 3eeac1f229 on this Mac: that is the local environment, not this change, which touches none of their files.
- [ ] After the founder's Checks permission and the merge: the check appears on open claude/** PRs. For 24 h it agrees with ready-opener on every non-gate PR (design §2.3, step A's exit).

CI is red while GitHub billing is locked; that is not a failure of this change.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
