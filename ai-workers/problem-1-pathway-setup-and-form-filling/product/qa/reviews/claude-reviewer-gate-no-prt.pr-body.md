Title: pipeline: RG-NO-PRT — reviewer-gate drops pull_request_target (GitHub blocks it on public repositories; every such run was a startup_failure)

**What and why.** Every `pull_request_target` run of `reviewer-gate.yml` ends in **startup_failure**: all 7 such runs among its last 80, on every PR, not only pipeline PRs. The run page's annotation (run 49146595274, https://github.com/expat-ready/xpatready/pull/6915) says GitHub restricts `pull_request_target` on public repositories by default and that an Actions policy is needed to allow it. `reviewer-gate.yml` is the only workflow that still uses the trigger. The policy that allowed it for the gate workflows was deleted on 3 Dec (`design/lab-cleanup-checklist-2026-12-03.md` H7), and the 9 Dec reviewer-gate brought the trigger back.

**Decision (Lead 7, 14 Dec):** drop the trigger and do **not** allow it in the Actions policy. On a public repository it would run with the App key's environment on untrusted PR heads.

**What is lost, and what is not:**
* **Lost:** only the instant run when a PR opens or gets a push.
* **Not lost:** the gate itself. On a PR the same rule (`reviewer-gate.py` `judge_pr()`) runs through ready-opener (`ready-opener.sh` rule 2), which never used `pull_request_target`, and Claude Approvals holds the merge. `ci.yml`'s `reviewer-gate.py` call (line 157) runs only in a full run started by `workflow_dispatch`. (Review round 1 corrected an earlier wording that said ci.yml ran it on every PR.)
* **Still judged within minutes:** `reviewer-gate.yml` still runs on a "Reviewer:" or "Lead read" comment (`issue_comment`), when `ci` completes (`workflow_run`), when Claude Approvals completes (`check_run`), and every 20 minutes (`schedule`). Nothing requires its check run yet: it is observe-only, LAB-AUT-1 step A.

**Change:**
* `.github/workflows/reviewer-gate.yml`: the `pull_request_target` trigger, its `if` clause and its `github.event.pull_request.number` fallbacks are removed, and the header says why (RG-NO-PRT).
* `tools/check-ready-opener.sh`, its shape test: the allowed events no longer include `pull_request_target`, and a new assertion fails if the trigger or a `github.event.pull_request.` reference comes back. The fork guard it replaces stays in `reviewer-gate.py`, whose "a fork's claude/x head -> skipped" case still passes.

**Checks:**
* `check-ready-opener.sh` **116 passed, 0 failed**; `check-write-token.sh` **44 passed, 0 failed**.
* **Fail step:** the shape test against main 9675287ce's `reviewer-gate.yml` gives 115 passed, 1 failed.

**Gate:** a pipeline file, so the founder merges it (Lead 7's 09:00 IST list). US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
