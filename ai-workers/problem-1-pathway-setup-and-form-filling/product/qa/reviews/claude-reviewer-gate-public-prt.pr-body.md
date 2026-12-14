Title: pipeline: reviewer-gate drops pull_request_target — GitHub refuses that trigger on this public repository (every run startup_failure)

**What and why.** All 1,876 `pull_request_target` runs of `.github/workflows/reviewer-gate.yml` end in `startup_failure`, with no job started. The newest is run 49106682530. The file is unchanged since 8b49a93a64 (9 Dec).

**Root cause, from the run's own annotation (run 49106682530, "1 error"):**

> GitHub restricts `pull_request_target` on public repositories by default. To allow the event trigger, configure an Actions policy. Learn more: https://gh.io/securely-using-pull_request_target#default-policy-for-pull_request_target

expat-ready/xpatready is public (API: `visibility=public`). The workflow's other triggers do start and run jobs: issue_comment, workflow_run and check_run (thousands of runs, none startup_failure), and schedule. Only `pull_request_target` is refused, so this is GitHub's default policy, not a fault in the file.

**The fix (this PR, option A):**
* Take `pull_request_target` out of the workflow: the trigger, its branch of the job's `if:`, and `github.event.pull_request.number` from `concurrency` and the `PR` env.
* No security setting is loosened.
* Nothing is lost:
  * a push is judged when its `ci` run completes (`workflow_run`, already in the file);
  * a verdict is judged when Claude Approvals completes (`check_run`) or a gate line is posted (`issue_comment`);
  * the 20-minute `schedule` sweep is the backstop.
* Forks stay out: `workflow_run.pull_requests` is empty for a fork's run, and reviewer-gate.py skips a fork's head (the ready-opener guard's "a fork's claude/x head -> skipped" case).
* The ready-opener guard (`product/tools/check-ready-opener.sh`) asserted the old event set. It now asserts the five remaining events and that no `github.event.pull_request` is left in the file. Under the guard, the old file FAILS and the new one PASSES (its assertion block, run on a scratch copy).

**Option B, not taken (the founder's call):** set the Actions policy that allows `pull_request_target` on this public repository. That loosens a security default GitHub sets on purpose, and a gate that judges on ci's completion needs no such exception.

**Checks run (scratch clone of origin/main):**
* The ready-opener guard's reviewer-gate.yml assertions: PASS on the new file, FAIL on the old (as intended).
* write-token.py on the new workflow: "1 workflows, 0 findings: no PR-controlled code runs with a write token".
* The full guard script was not run here: hook F-7Nov keeps guard suites out of the Lead's main copy. CI's `ci` runs it on this PR.

**Not covered:**
* The reviewer-gate check is OBSERVE ONLY (step A): nothing requires it, so merges do not change.
* Separately, the 6 `schedule` runs end in `failure`, not `startup_failure`. That is a different cause, not in this PR.

**Merge:** a pipeline path (`.github/`, `product/tools/`), so the founder merges it.

**How to revert:** revert this PR.

Mutation: the old reviewer-gate.yml under the new guard fails `set(on) == {...}` (pull_request_target present).
Docs read: the run's annotation and the policy page it names (gh.io/securely-using-pull_request_target).
Cost: US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
