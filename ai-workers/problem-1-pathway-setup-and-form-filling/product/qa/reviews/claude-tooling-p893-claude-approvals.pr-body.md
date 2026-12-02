**What and why.** Tooling P-893 (Lead 2, 2 Dec 16:5x IST; P-214, ahead of the queue). Every PR-gate step (the Approve line, the label, ready) needs a founder click on this account because the safety check refuses agents' gate steps. Founder decision P-893 (A578, 2 Dec 16:2x IST, "Yes, do both steps (Recommended)"): the gate accepts a GitHub APPROVED review by claude[bot] on the EXACT head SHA, for records-only and tooling PRs only.

Main merged: the founder desk asked for it on 3 Dec 05:1x IST (the branch was 82 behind main; no conflict).

Fixes main: every PR-gate step (Approve line, label, ready) needs a founder click on this account (the safety check refuses agents' gate steps)

**Plan.** One reader, `product/tools/claude-approve.sh check` (REST: `pulls/<n>/reviews`, user.login == "claude[bot]", the last verdict (APPROVED, CHANGES_REQUESTED or DISMISSED) whose commit_id == the head must be APPROVED; `pulls/<n>/files`, both sides of a rename, every path a record or a pipeline path, the same list as `.mergify.yml`'s pipeline queue). Every gate asks it only when no "Reviewer: Approve <head>" line is found:
1. `queue-gate.sh` `approved()`: label (records PRs; tooling PRs still meet the Lead-read paths, unchanged), ready (A567) and the full or pr-suites runs it starts. A verdict by the owner's account or a known reviewer about the head still wins (their "Changes requested" beats claude[bot]'s approval). New `claudestatus`: the commit status `claude-approve` (success only, posted once per head; every label pass and the 30-minute sweep, which now also covers unlabelled non-draft PRs).
2. `label-guard.sh`: claude[bot] counts on the head itself only (no walk back over merges of main), and never through the write-access review clause.
3. `ci.yml` full run (workflow_dispatch), `pr-suites.yml` dispatched run, `pr-rules.yml` ready warning: fall back to main's `claude-approve.sh`.
4. `comment-run.yml` (checks out nothing): the same rule inline; `claude-approve.sh --self-test` proves its path list is the tool's and `.mergify.yml`'s.
5. `.mergify.yml` records and pipeline queues: `label = review: approved` OR (`approved-reviews-by = claude[bot]` AND `check-success = claude-approve`). The status sits on one commit, so a new push voids the route (Mergify's approved-reviews-by alone is not tied to a commit). verdicts and product keep the label alone.
6. Not touched: `.claude/approvals.yml` (the founder's own PR switches enforcement on after this merges).

**Checks and results** (each command and its exit code, run in a scratch clone of the test merge onto main 397b8121e):
* `bash product/tools/check-claude-approve.sh` → 27 passed, exit 0 (new: the reader, plus ci.yml's, pr-suites.yml's and pr-rules.yml's steps run as written)
* `bash product/tools/claude-approve.sh --self-test` → all passed, exit 0
* `bash product/tools/check-queue-gate.sh` → 396 passed, exit 0 (16 new P-893 rows)
* `bash product/tools/check-label-guard.sh` → 76 passed, exit 0 (7 new)
* `bash product/tools/check-comment-run.sh` → 193 passed, exit 0 (6 new)
* `python3 -I product/screens/B119/check-queue-rules.py` → 140 passed, exit 0 (7 cases, 7 breaks caught)
* `bash product/tools/check-pr-suites-job.sh` → 26 passed, exit 0
* `check-ready-approve.sh` 19/19, `check-comment-words.sh` 31/31, `check-checks-changed.sh` 70/70, `check-pr-rules-closed.sh` 61/61, `check-g4-rules.sh` 53/53, `check-product-brake.sh` 20/20, `check-mergify-scopes.sh`, `check-tooling-checks.sh`, `check-guards-d.sh` 18/18, `check-guard-parts.sh` 13/13, `change-route.sh --self-test`: all exit 0
* Mutation rows `guards.d/OS-893.sh` (12): each edit applied, its test fails (MUTATION_RESULTS)

Each gate's three required cases: claude[bot]'s approval on the head passes for records/tooling; on an older SHA fails; an app-code PR with only claude[bot]'s approval fails (check-claude-approve.sh for ci.yml, pr-suites.yml, pr-rules.yml; check-queue-gate.sh for label, ready, status and sweep; check-label-guard.sh; check-comment-run.sh; check-queue-rules.py for the queues).

Checks changed: the four below; nothing weakened, each still fails without its gate.
* `guards.d/000-base.sh` row 15 "full reviewed": its sed now matches ci.yml's new approve line (`|| REPO=... claude-approve.sh check \`), still switching the whole check off.
* `check-queue-gate.sh` CI-PRE wiring regex: accepts the claude-approve fallback between the grep and the `|| { ... exit 1; }`.
* `check-pr-suites-job.sh` "pull_request only": accepts the same fallback form.
* `check-queue-rules.py`: the review-gate rule now asks the exact P-893 OR form in records and pipeline, the plain label in verdicts and product, and no claude route outside records and pipeline; the "records skips the review label" break follows the new form. Nothing weakened: each still fails when the gate is removed (new breaks for pipeline, product, verdicts).
* New: `check-claude-approve.sh`, `guards.d/OS-893.sh` (12 rows).

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0 (GitHub's machines; queue-gate adds one reviews read per judged PR, and per unlabelled open PR in the 30-minute sweep). Live AI off.

**Risk:** medium (pipeline). App code is unchanged by construction: the scope rule is a path regex shared with the pipeline queue, and every gate keeps the reviewer agent's line for app code.

**How to revert:** revert this PR.

**Explainer**
What changed: on a records-only or tooling PR, claude[bot]'s GitHub "Approve" review of the exact head now counts where the gates read "Reviewer: Approve <head>", and in place of the label in Mergify's records and pipeline queues (via a per-commit status).
Why: founder P-893 (A578): gate steps needed a founder click because the safety check refuses agents' gate steps.
What could break: if Mergify's approved-reviews-by does not count claude[bot] (it lists only reviewers with write access), the Mergify route stays closed (fails closed) and tooling PRs still need the label; records PRs are still labelled by queue-gate. An approval reaches queue-gate within 30 minutes (the sweep): a pull_request_review trigger would run the PR's own workflow copy, so none was added. Any workflow with statuses: write could post claude-approve, so Mergify also needs approved-reviews-by claude[bot].

**Questions** (each with your recommendation):
* Question for the tech lead: should a claude[bot] approval also wake queue-gate at once (a small `pull_request_review` workflow with no permissions whose end queue-gate reads through workflow_run), instead of waiting up to 30 minutes for the sweep? Recommendation: yes, as a follow-up row, once this route is proven.

**Done when:** `bash product/tools/check-claude-approve.sh`, `check-queue-gate.sh`, `check-label-guard.sh`, `check-comment-run.sh` and `python3 -I product/screens/B119/check-queue-rules.py` exit 0, and the check `guards` is green on this PR.

Duplicate check: no open PR changes the approval readers (2 Dec: searched "Reviewer: Approve" in .github/; the files of the 12 open tooling, pipeline and lab PRs: only #4038 touches ci.yml, and not its approval reader).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo3f8kPPVPqsKzeFnt
