# GitHub ruleset on main, in Evaluate mode first (1 Dec 2026, part b of the enforcement sprint)

Founder decisions A529 / P-881 and A530 / P-882 item 3, tech lead Lead 9. This page holds the exact settings for one GitHub ruleset on `main`, a draft CODEOWNERS file (`design/CODEOWNERS-draft-2026-12-01`), the Enforcer stamp alarm (A530), and a click-by-click walk the founder can do in **under 30 minutes**. It uses built-in GitHub features only; no script is added. Rows sorted "GitHub setting" in `design/rules-sorted-2026-12-01.md` are the reason for each rule.

## 1. Facts this design rests on (read 1 Dec, origin/main ed969dc37)

| # | Fact | Source |
|---|---|---|
| F1 | Mergify merges every PR (`merge_method: merge`, four queues, batches on `mergify/merge-queue/*` branches). | `.mergify.yml` lines 486-630 |
| F2 | PRs are opened by one GitHub user account, which the agents use too. The last 8 closed PRs were that account or `mergify[bot]`. The organization has one owner (P-859). | `gh api repos/.../pulls?state=closed` (GET) |
| F3 | No GitHub approving review exists on merged PRs. #4439 has 0 reviews. The reviewer's verdict is a PR comment, `Reviewer: Approve <sha>` (P-385), and `.claude/approvals.yml` is `mode: observe`. | `gh api .../pulls/4439/reviews` (GET); approvals.yml line 30 |
| F4 | Two rulesets already exist on the repository (the 18 Nov org move kept both). Sessions cannot read them because the deny list blocks `*/rulesets*` on purpose. | `library/engineering-system.md` line 154; engineering-change-log C23 |
| F5 | Only three checks report on **every** ready PR to main: `ci` (job `ci`), `pr-rules` (job `pr-rules`) and `pr-suites` (job `pr-suites`). `guards`, `workflow-lint`, `studio-lint`, `studio-audit`, `safety` and `trace` have `paths:` filters. `product-brake`, `xfa-engine`, `skeleton` and `queue-fresh` are conditional in Mergify. A required check that never reports holds a PR for ever. | `.github/workflows/*.yml` `on:` blocks |
| F6 | `product-brake` is a commit **status** posted by a workflow, not a check run. Anyone with write access can post a status of any name. | `.mergify.yml` lines 586-594 |
| F7 | GitHub ran this repository's scheduled workflows only every 8-11 hours between 18 and 26 Nov. | `.github/workflows/pipeline-heartbeat.yml` lines 10-12 |
| F8 | The account is GitHub Enterprise Cloud, so Evaluate mode and rule insights are available. | `rules/tokens-money-account.md` |

## 2. What the brief asked for, and three changes

The brief asked for required checks, a **required merge queue**, CODEOWNERS for money, permissions, schema and migrations, in Evaluate mode first. Three of those cannot work as asked. Each one below gives the reason and what to do instead (confidence in brackets).

1. **Do not turn on "Require merge queue" (high).** That rule means GitHub's own merge queue must merge every PR. Mergify merges through the API (F1), so GitHub would refuse Mergify's merges, and the queue's batches, scopes and priority rules (P-715, P-861, P-870) would stop. GitHub's merge queue has no scopes or priority rules. **Instead:** required checks plus Mergify as today, and "Restrict updates" with Mergify as the only bypass (§4, step 2, after Evaluate). That keeps "merges only through the queue" on the server.
2. **Required approvals and CODEOWNERS stay in Evaluate until a second identity exists (high).** No PR has a GitHub approval today (F3). GitHub never counts an author's approval of their own PR, and the author is the same account as the only possible human code owner (F2). A GitHub App such as Claude Approvals cannot be a code owner. In Active mode these two rules would stop **every** merge. P-858 also says no human approval blocks merges before production. **Instead:** keep them in Evaluate and turn them Active at production, when the founder's approver seat (P-858 (1)) is a separate account. **Caveat:** "Require review from Code Owners" is met by default while no CODEOWNERS file is live, so it gives no Evaluate data until the draft moves to `.github/CODEOWNERS`. Recommendation: the Lead moves it in its own PR right after the walk. In Evaluate it only adds review requests, and GitHub does not send one to a team whose only member is the PR's author, so the cost is close to nothing.
3. **The bypass list stays empty (high).** The account the agents use is an organization owner (F2). Any "organization admin" or "repository admin" bypass would therefore also be a bypass for every agent session; `gh pr merge --admin` is only refused by a Claude Code deny line, which is not a boundary. The same account can also edit or disable the ruleset itself, and only the deny line `Bash(*/rulesets*)` stops an agent from doing so: the same weakness. The drift check (§7, step 1) turns a disabled or weakened `main-hard` red, which is how it gets detected. **Instead:** for P-691's emergency hand merge, the founder switches the ruleset to Evaluate for the few minutes it takes. The organization audit log records the switch, which replaces the hand-written log entry.

## 3. The ruleset, exactly

Repository `expat-ready/xpatready` → Settings → Rules → Rulesets → New ruleset → **New branch ruleset**.

| Field | Value | Rule it enforces |
|---|---|---|
| Ruleset name | `main-enforcement-2026-12` | |
| Enforcement status | **Evaluate** | A529: test mode first |
| Bypass list | **empty** (§2.3) | P-691 |
| Target branches | Add target → **Include default branch** | |
| Restrict creations | off | |
| Restrict updates | off in this ruleset (§4, step 2) | |
| Restrict deletions | **on** | AGENTS rule 1 |
| Require linear history | off (Mergify merges with merge commits) | |
| Require deployments to succeed | off | |
| Require signed commits | off (agents do not sign; it would stop every push) | |
| Require a pull request before merging | **on** | P-371, P-384 |
| · Required approvals | **1** (Evaluate only, §2.2) | G-849, P-385 |
| · Dismiss stale pull request approvals when new commits are pushed | **on** | P-385 (Approve on the exact head) |
| · Require review from Code Owners | **on** (Evaluate only, §2.2) | P-823, P-637, P-387, P-553 |
| · Require approval of the most recent reviewable push | **on** | P-385 |
| · Require conversation resolution before merging | off (review findings live in comments, P-293) | |
| · Allowed merge methods | **Merge** only (Mergify's method) | |
| Require status checks to pass | **on** | P-606, P-610, P-526, P-822, P-317 |
| · Require branches to be up to date before merging | **off** (P-270; Mergify's batch tests with the latest main) | P-270 |
| · Do not require status checks on creation | on | |
| · Status checks: add `ci`, `pr-rules`, `pr-suites` | source **GitHub Actions** for each (F6: pinning the app stops a forged status) | P-651, P-822 |
| Block force pushes | **on** | AGENTS rule 1 |
| Require code scanning results | **on**: tool **CodeQL**, Security alerts **High or higher**, Alerts **Errors** | P-857 (2) |
| Require merge queue | **off** (§2.1) | |

**Not required, on purpose (F5):** `guards`, `workflow-lint`, `studio-lint`, `studio-audit`, `safety`, `trace`, `xfa-engine`, `skeleton`, `product-brake`, `queue-fresh`, `completes-ready` and `Claude Approvals`. Mergify keeps reading them in its queue conditions as today. Making any of them required needs the workflow to report on every PR first, which is a workflow change and out of this sprint.

**What Evaluate will show (judgement, medium).** The approval rule will "fail" on almost every PR (§2.2). That is expected, not a reason to stop. The Code Owner rule shows nothing until CODEOWNERS is live (§2.2 caveat). The code scanning rule judges each PR's own CodeQL analysis (CodeQL default setup is configured: weekly, plus PRs). It fails on a missing analysis or on alerts the PR adds, not on alerts already open on main. The three required checks should pass on every merged PR; a failure there is the real finding.

## 4. Going from Evaluate to Active (not part of the 30 minutes)

1. **After 24 h or 20 merges, whichever is later**, the Lead reads Settings → Rules → **Insights** filtered to this ruleset. If there are zero "would fail" results on deletion, force push, PR required, the three checks and code scanning, the founder turns those rules Active. Rulesets have one status each, so this is done by **splitting**: a copy named `main-hard` (Active) keeps deletion, force push, PR required with **0** approvals, the three checks and code scanning. `main-enforcement-2026-12` (Evaluate) keeps only the approval and Code Owner rules.
2. **Merges only through Mergify:** a second small ruleset, `main-queue-only` (Evaluate first), has only **Restrict updates**, with the bypass list set to the **Mergify** GitHub App. Bypass is per ruleset, so Mergify skips only this rule and still meets `main-hard`. Turn it Active once insights show only Mergify merging. This is the built-in form of "product code only through the queue" (P-371). It retires merge-guard.sh's merge part (part d).
3. **At production (P-858):** the founder's approver seat is its own account in the `code-owners` team, and `main-enforcement-2026-12` turns Active. `design/CODEOWNERS-draft-2026-12-01` moves to `.github/CODEOWNERS` in a Lead PR **before** that. While it is only a draft, it changes nothing, not even review requests.

## 5. Enforcer stamp alarm (A530): push the founder when `refs/heads/enforcer/stamp` is older than 45 min

**GitHub has no built-in alarm for "a ref is older than N minutes".** A scheduled workflow is the usual workaround, but this repository measured scheduled runs every 8-11 hours (F7), so a GitHub schedule cannot promise 45 minutes. The design therefore uses two built-in pieces with no new script:

* **Precondition: the stamp must exist.** On 1 Dec 09:xx IST, `git/ref/heads/enforcer/stamp` returned 404, and nothing on main writes it. Create the tasks only after the Enforcer has written the stamp at least once; otherwise the "cannot be read" clause pages the founder every 30 minutes from the first run.
* **Primary: two claude.ai scheduled tasks** (the account's scheduled tasks feature, the same kind as P-856's lane starter). Hourly is the usual minimum per task, so there are two: `CRON_TZ=Asia/Kolkata 7 * * * *` and `CRON_TZ=Asia/Kolkata 37 * * * *`, together a check every 30 minutes. Each has `create_new_session_on_fire: true` and `notifications: {push: true}`, so the push comes from the task's own completion notice and needs no tool inside the session. Each runs this prompt, word for word:
  > Read `gh api repos/expat-ready/xpatready/git/ref/heads/enforcer/stamp --jq .object.sha`, then `gh api repos/expat-ready/xpatready/git/commits/<that sha> --jq .committer.date`. Get the time now from `TZ=Asia/Kolkata date`. If the stamp is more than 45 minutes old, or the ref cannot be read, end with exactly one line: "Enforcer stamp is <N> min old (last <time IST>): the Enforcer has stopped; lead-gap is the backup." Otherwise end with the single word "ok" and do nothing else. Read-only: never write to GitHub.

  Before relying on it, the Lead checks once that a run ending "ok" does not push (the push is meant for noteworthy results). If it does, the alarm needs the in-session PushNotification route instead.

  Worst-case detection: 45 + 30 = 75 minutes after the last stamp. Cost: plan tokens only, about 48 short runs a day.
* **Backup: lead-gap.yml**, as now. It is scheduled, so it fires late but still leaves a GitHub trace. No change in this sprint.
* **Not used:** GitHub email on a red scheduled run. It mails whoever triggered the run, not reliably the founder (pipeline-heartbeat.yml lines 13-16).

The Lead can create the two tasks with the scheduled-task tool once the founder says yes (they act outside the repository, so they need his go-ahead).

## 6. The founder's walk, click by click (under 30 minutes)

Use a desktop browser signed in as the organization owner. Times are estimates.

| Step | Min | Where | What to click or type |
|---|---|---|---|
| 0 | 3 | github.com/expat-ready/xpatready → **Settings** → left menu **Rules** → **Rulesets** | Look at the two rulesets already there (F4). Note each one's name, status and rules, and tell the Lead. **Do not delete or edit them.** Rules from several rulesets add up, so the new one can sit beside them. |
| 1 | 4 | github.com/orgs/expat-ready/teams → **New team** | Team name `code-owners`, visibility **Visible**, **Create team**. On the team page: **Add a member** → yourself. Then repository **Settings** → **Collaborators and teams** → **Add teams** → `code-owners` → role **Write** → **Add**. |
| 2 | 2 | Settings → Rules → Rulesets → **New ruleset** → **New branch ruleset** | Ruleset name `main-enforcement-2026-12`. Enforcement status **Evaluate**. Bypass list: leave empty. |
| 3 | 1 | **Target branches** → **Add target** | **Include default branch**. |
| 4 | 2 | **Branch rules** | Tick **Restrict deletions** and **Block force pushes**. Leave creations, updates, linear history, deployments and signed commits unticked. |
| 5 | 4 | Tick **Require a pull request before merging**, then open its options | Required approvals **1**. Tick **Dismiss stale pull request approvals when new commits are pushed**, **Require review from Code Owners** and **Require approval of the most recent reviewable push**. Leave conversation resolution unticked. Allowed merge methods: keep **Merge** only (untick Squash and Rebase). |
| 6 | 5 | Tick **Require status checks to pass**, then open its options | Leave "Require branches to be up to date" **unticked**. Tick "Do not require status checks on creation". **Add checks** → type `ci` → choose the one marked **GitHub Actions**. Repeat for `pr-rules` and `pr-suites`. If a name does not appear, it has not run in the last week: tell the Lead, do not pick a look-alike. |
| 7 | 2 | Tick **Require code scanning results** → **Add tool** | **CodeQL**; Security alerts **High or higher**; Alerts **Errors**. |
| 8 | 1 | Leave **Require merge queue** unticked (§2.1) | **Create**. |
| 9 | 1 | Settings → **Code security** | Look only: secret scanning and push protection already show **Enabled** (API, 1 Dec). Change nothing. |
| 10 | 2 | Settings → Rules → **Insights** | Check that the new ruleset appears in the filter. Send the Lead one line: "Ruleset main-enforcement-2026-12 created in Evaluate at <time>". |
| | **27** | | |

Steps 0 and 10 are the founder's only judgement calls. Everything else is fixed by this page. If any screen differs from the wording here (GitHub renames settings), stop and send the Lead a screenshot rather than guess.

## 7. Drift check (P-885 / A533 (A)): red to the founder if builders' rights or the ruleset's protections change

P-885 (in effect since #4439): builders mark their own PRs ready and re-run their own failed tests. Those rights are the 4 `allow` lines in `.claude/settings.json`. The ask is a scheduled check that goes red, as a red line to the founder, when they or the ruleset's protections (required review, required checks, merge queue) change.

**Most of this already exists; no new workflow is needed (high).** `pipeline-heartbeat.yml` runs on every push to main, after every `ci` run on main, and on a schedule (`11,41 * * * *`). It runs `tools/conformance-check.py` against `design/engineering-approved-setup.json`, and a red scheduled run mails the owner. What it compares today:

| Protection | Checked today? | Gap |
|---|---|---|
| Deny lines in settings.json | yes, as a set: a missing line fails | none |
| **Allow lines in settings.json (the builders' rights)** | **no** | A widened allow, such as a new `gh pr merge` allow, passes unseen. |
| Hooks in settings.json | yes, with `if` exactly | none |
| Mergify queues, their order and conditions (our merge queue, §2.1) | yes (`check_mergify`) | none |
| ci's jobs, triggers and write scopes | yes (`check_ci`) | none |
| Ruleset on main | yes, but only `deletion`, `non_fast_forward` and required check `ci`, and `"required": false` | It reads GitHub's `rules/branches/main`, which returns **Active** rules only. Evaluate-mode rules are invisible to it, and `pr-rules`, `pr-suites` and the PR rule are not in the manifest. |

**To close the gaps (each is the tech lead's call under the A529 freeze):**
1. **Manifest only (no code), once `main-hard` is Active (§4.1):** in `engineering-approved-setup.json › ruleset`, set `"required": true`, `rules_required: ["deletion", "non_fast_forward", "pull_request", "required_status_checks"]`, `required_checks: ["ci", "pr-rules", "pr-suites"]`, plus a version and change_log row. From then on, a ruleset weakened in the GitHub UI turns the next heartbeat red.
2. **Done (freeze exception granted by the tech lead, Lead 10, 1 Dec):** conformance-check.py compares `permissions.allow` **exactly** against the manifest's new `settings.allow_exact` (manifest 1.12.0: main's 4 allow lines), so an added or removed line fails item `settings.allow`. Test: `test_builders_allow_lines_compared_exactly` in test_conformance_check.py (29/0; removing the check fails it, exit 1). Note: on main the heartbeat is **already red** on two other items, `mergify.queue.product` and `mergify.queue.pipeline` (their queue conditions differ from manifest 1.11.0), so a drift alarm today would not stand out until those are fixed.
3. **The red line to the founder:** a red **scheduled** heartbeat mails the owner (pipeline-heartbeat.yml lines 3 and 13-16). A red **event** run mails whoever triggered it, which is mostly mergify[bot]. With scheduled runs measured at 8-11 h apart (F7), the push-to-main trigger is what catches settings drift: a change to settings.json reaches main only through a merge, and that merge's run turns red at once. To also push the founder's phone, the §5 scheduled tasks can read the newest heartbeat result in the same prompt: one extra line, "and if the latest pipeline-heartbeat run on main is red, send a PushNotification naming its first failing item".

## 8. Each row this ruleset covers

| Rule | How it is enforced after the switch | Retires (part d) |
|---|---|---|
| P-385 (Approve on the exact head) | Dismiss stale approvals plus approval of the most recent push. Active at production. | label-guard.yml's head-sha logic |
| P-822 (`pr-suites` before the label) | Required check, enforced at merge | queue-gate's owed OS-3 label code |
| P-606, P-610, P-526, LR-138 (pr-rules) | Required check `pr-rules` | nothing (the check itself stays) |
| P-651, P-317, P-305, P-488 (ci) | Required check `ci` | nothing |
| P-823, P-637, P-387, P-553 (risky paths) | CODEOWNERS plus Code Owner review. Active at production. | lead-read.yml |
| P-691 (emergency hand merge) | Empty bypass list; the audit log records the ruleset switch | the hand-written change-log line |
| P-371, P-384 (only the queue merges) | `main-queue-only` with Mergify bypass (§4.2) | merge-guard.sh merge part |
| AGENTS rule 1 (no force push, no deletion) | Block force pushes, Restrict deletions | nothing (the deny lines stay as early warnings) |
| P-857 (2) (critical code-scanning alerts) | Require code scanning results | nothing |
