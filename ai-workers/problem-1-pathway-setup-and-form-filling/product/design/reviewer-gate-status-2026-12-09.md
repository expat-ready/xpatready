# Reviewer gate as a required check — design note (LAB-AUTONOMY plan item 1, P-980; 9 Dec 2026)

Status: design, challenged once (round 1: "Sound with changes", 7 findings, all taken in §6). Needs the Lead's choice in §7 before any build. Owner: the Lab Autonomy session. Lead 80 asked for it on 9 Dec.

## 1. The problem, in one line each
- Today the lane's reviewer gate acts at **draft → Ready**, not at **merge**. `ready-opener.sh` marks a draft ready only when `reviewer-gate.py` says the head is reviewed. The queue (`.mergify.yml`) never reads the reviewer's verdict. Its conditions are `ci`, `pr-rules`, `pr-suites` and **Claude Approvals**, and Claude Approvals approves every non-gate path with no review (`.claude/approvals.yml` catch-all, `claude: approves, seats: 0`).
- So **anyone who presses Ready skips the review**. A PR opened ready by a person's account, or a draft someone clicks, merges on green CI alone.
- A draft authored by a person (not by the App) can never be marked ready by the App, so it waits for a human click (#6113's evidence: refused runs 47982355798 and others). Lanes that open PRs with `gh pr create` on the founder's token land there.
- Founder ask P-975 (a), "PRs open ready", cannot be done safely while the review lives at Ready.

## 2. The design
Move the reviewer gate from Ready to the merge queue, as a check Mergify requires.

### 2.1 What posts it, and on which events (question 1)
A new workflow `reviewer-gate.yml` posts a **check run** named `reviewer-gate` on the PR's head. It posts `success` when `reviewer-gate.py` (CLI `--repo --pr --head`) prints `OK`, and `failure` with the reason otherwise. It writes nothing else.

Events. Each one runs **main's copy** of the workflow, so a branch cannot change the job:
| Event | Why |
|---|---|
| `issue_comment: created` (writer association, body contains `Reviewer:`) | The comment path: a "Reviewer: Approve <head>" line |
| `workflow_run` of `ci` (completed, event pull_request) | The staged path: the `.approve` file at the head is pushed together with the code, and `ci` finishing is the first main-copy event after that push |
| `pull_request_target: opened, synchronize, reopened, ready_for_review` | **Judges** at once (never a blind failure: a reopened or ready head may already be approved). It checks out **only main**. Head SHA and branch go through `env:` (write-token.py T1–T3) |
| `check_run: completed`, name `Claude Approvals` | Re-judges as soon as claude[bot]'s check finishes. It runs main's copy and fires for other Apps' check runs; only suites created by Actions are excluded |
| `schedule` every 20 min, sweeping the open `claude/**` PRs | Backstop only |

**One result per head.** A concurrency group per PR (no cancel), and the job **updates the one `reviewer-gate` check run on the head** (creates it once, then PATCHes it) rather than creating a new one each time. The App's runs on a head share one suite, where "a suite's current run is the one it created last" (Mergify conditions doc), so a slow run must never overwrite a newer verdict.
| `workflow_dispatch` (pr) | Manual re-judge |

**Who signs it (the security point).** Mergify's `check-success = <name>` matches a check **or a commit status** of that name posted by anyone with write access (docs.mergify.com/configuration/conditions, "Qualifying checks by GitHub App"). A status posted by a person, or a workflow on a branch (a `push` workflow runs the branch's own copy), could fake it. So:
- The check is posted with the **qa PR opener App's token**. Its key lives in environment `qa-pr-opener`, whose deployment branches are main only, so no branch workflow can obtain it.
- The queue condition uses the **qualified form** `check-success = @<qa-pr-opener app slug>/reviewer-gate`. The docs say: "a status posted by a GitHub App also matches `@<slug>/<name>`, while one posted by a person is reachable only through the bare form". A check run carries the App's identity too.
- **Founder step (a permission widening, P-387):** give the "expat-ready qa PR opener" App the permission **Checks: Read and write**. Today it asks only for pull-requests: write and contents: read. This is one setting in the App's GitHub settings, plus accepting the new permission on the installation.

### 2.2 A merge from main keeps its Approve (question 2)
Reuse #6113's `main_merge_parent()`. On #6113 it is only a library function: the CLI `main()` never calls it, and its rules (base must be main; a claude[bot] Changes review on the head vetoes; one level back only) sit in ready-opener.sh's inline Python. So step A first moves that wrapper into `reviewer-gate.py` as one `judge_pr()`, used by both ready-opener and the check: one rule, one answer. **Dependency:** PR A (below) is cut after #6113 merges. Until then the check reports a merge-from-main head as not reviewed, which is fail-closed.

A queue run never moves the PR's head today, because in-place checks need `mode: serial`, `max_parallel_checks: 1` and single-step CI (docs.mergify.com merge-queue/rules, `allow_inplace_checks`). This repository runs `mode: parallel` with different merge_conditions, so every queue run uses a draft batch PR. `.mergify.yml:18` names "undo: mode: serial", which would make in-place (and a moved head) possible for product-alone (batch_size 1). Step A adds a test that fails if in-place checks become possible. A queued PR that the author updates leaves the queue (PULL_REQUEST_UPDATED) and needs a new verdict anyway.

### 2.3 Go-live order (question 3): observe first, require second, simplify third
| Step | PR | What | Done when |
|---|---|---|---|
| 0 | founder setting | The App gets Checks: Read and write | The App's installation shows the permission |
| A | `judge_pr()` in reviewer-gate.py (with #6113's merge-from-main rule and the **Lead-read rule from lead-read-paths.txt**, P-823, moved in from ready-opener.sh) + `reviewer-gate.yml` + its test (check-reviewer-gate-workflow.sh: shape, main-copy events, no PR checkout, App token only, one check per head) | The check is posted on every open PR. **Nothing reads it yet** | **24 h of agreement**: for every PR that ready-opener marked ready, the check said success on that head; for every PR the check passed, ready-opener agreed. A disagreement is fixed before step B. **And** the list of open ready PRs on product, product-alone and pipeline that the check fails is empty, or each one is named to its lane: Mergify dequeues a queued PR whose queue_conditions stop matching (merge-queue/lifecycle) |
| B | `.mergify.yml` | `check-success = @<slug>/reviewer-gate` added to the queue_conditions of **product, product-alone and pipeline** only. records and verdicts keep P-915 (records and qa paths open ready with no review) | One app-code PR merges through it. One PR without an Approve is shown waiting with "reviewer-gate: failure" |
| C | qa-pr-opener.sh + next/qa skill text | Builder PRs open **ready**, not as drafts. ready-opener.yml's sweep and the draft step are retired. #6113's second part (merge-from-main) stays in reviewer-gate.py | A week of PRs: founder clicks 0; runner minutes measured (ablation test 5) |

Never the reverse. If step B lands before the check is live and green on open PRs, every queued app-code PR stalls on a missing check.

## 3. Costs and risks
- **CI load (the 180-job cap).** A ready PR runs full `ci` on every push, where a draft runs only the push guard (P-371). Builders push several times per row. `ci` cancels older runs on the same PR (concurrency), but the load still rises. Measure it in step C (test 5). If it is too high, keep drafts for app code and use the check only to remove the ready-opener's founder click for person-authored PRs. Step C is optional; steps A and B close the Ready bypass for every path, money, migration and permission included, because the Lead-read rule is in the check from step A.
- **A wrong failure blocks merges.** The check fails closed on a GitHub read error (`reviewer-gate.py` exit 2 → `failure`, "GitHub could not be read: re-run"). The 20-min sweep re-judges. Undo for step B is one line per queue.
- **API budget (LR-174).** About one PR read plus comments, reviews and contents per judgement, on the App's installation token (15,000/h), with the sweep capped at the open claude/** PRs. This is the same order as ready-opener's sweep.
- **Lead reads (P-823)** stay in ready-opener's rule 4 until step C. Then they move into the check: money, migration and permission paths need the "Lead read the diff: <head>" line too, through the same lead-read-paths.txt.

## 4. Not in this design
- Claude Approvals' policy (`.claude/approvals.yml`) is unchanged. Gate files stay founder-merged.
- No label and no new comment format: the reviewer still writes "Reviewer: Approve <40-hex head>" or stages `<branch>.approve`.

## 5. Sources (read 9 Dec 2026)
- Mergify, conditions: https://docs.mergify.com/configuration/conditions.md ("Commit statuses have no suites … only the latest one posted counts"; "Qualifying checks by GitHub App").
- Today's code: `.github/workflows/ready-opener.yml`, `product/tools/ready-opener.sh` (rules 1–5, author rule), `product/tools/reviewer-gate.py` (P-964, the comment and staged paths), `.mergify.yml` queue_rules, `.claude/approvals.yml`.
- #6113 (PIPE-247c), for main_merge_parent and the App author rule.

## 6. Challenge round 1 (fresh challenger, 9 Dec): findings and what changed
1. **The check cannot be forged, but what it reads can.** The qualified `@<slug>/reviewer-gate` is safe: the key is main-only, and a person's or branch workflow's result matches only the bare form. But `reviewer-gate.py`'s staged path passes on claude[bot] APPROVED plus a `.approve` file, and claude[bot] approves every routine head with no review (approvals.yml catch-all). The `.approve` file is staged by the lane that built the change. The comment path counts OWNER, and lanes post with the founder's token. **A lane can pass the gate on its own today**, and that is true before this design too. This design moves *where* the gate acts. It does not make the gate prove an independent reviewer: the fresh reviewer agent is trusted by convention. Stated here, not fixed: proving independence needs a reviewer identity a lane cannot use (a separate App or account), which is a founder decision (P-849 chose no bot account).
   - Separately, the ruleset on main asks only for a PR and green `ci` (`.mergify.yml:466` comment), so a `gh pr merge` on the founder's token skips Mergify. On the Mac, merge-guard.sh refuses it. Off the Mac, nothing does. **Proposed:** also make `@<slug>/reviewer-gate` a ruleset required check, bound to the App, which posts `success` for records-only PRs. That is a founder setting.
   - **Hardening:** every workflow that mints a token from this App's key passes explicit `permission-*` inputs, so no token gets the new Checks: write unless it needs it. write-token.py gains a rule for this.
2. **The merge-from-main rule lives in ready-opener.sh, not the CLI.** Moved into `judge_pr()` (§2.2).
3. **The Lead-read gap** (money, migration and permission paths would merge with no Lead read after step B). The Lead-read rule moves into the check in step A.
4. **Events.** Judge on every event, never post a blind failure. Use one check run per head, updated, with a per-PR concurrency group. Add `check_run` on Claude Approvals (§2.1).
5. **§2.2's reason.** Corrected, and a test guards it.
6. **Dequeues at go-live.** Added to step A's exit criterion.
7. **A simpler option** (below).

## 7. Choice for the Lead
| Option | What | Founder steps | Gives |
|---|---|---|---|
| **S (simpler)** | A `pull_request_target` job (main's copy, existing App permissions) that turns any **ready** app-code PR on a `claude/**` branch whose head `judge_pr()` does not pass **back into a draft**, with one comment saying why. Every queue already requires `-draft`. | none (existing App rights) | Closes the Ready bypass for App-authored PRs. P-975 (a) "open ready" is not met |
| **R (this design, steps A–C)** | The required check | App Checks: write; optional ruleset check | Closes the bypass at merge for every author; enables "open ready" (step C) |

Note on S: GitHub lets the App change the draft state only of PRs it authored (#6113's author rule). For a person-authored PR, S can only comment, which is weaker. R covers every author.

**Recommendation: R**, built in order A → B, with step C decided after the CI measurement (test 5). S is a fallback if the founder declines the App permission.
