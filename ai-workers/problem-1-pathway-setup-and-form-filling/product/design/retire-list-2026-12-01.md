# What each new setting lets us retire (1 Dec 2026, part d of the enforcement sprint)

Founder decisions A529 / P-881 and A530 / P-882 item 5, tech lead Lead 9. **Nothing is deleted by this page.** Each row names a custom workflow, script, hook or hand step, the built-in setting that replaces it, and the **trigger**: the point at which the Lead may retire it, in its own PR with the reviewer's Approve. Settings refer to `design/github-ruleset-2026-12-01.md` (part b) and `design/deny-rules-2026-12-01.md` (part c). Read from origin/main ed969dc37.

**The rule for every row:** retire only after the replacing setting has been **Active** for 24 h with zero "would fail" results in rule insights that the old gate would have caught. Retire one row per PR, so each removal can be reverted alone.

## Retire (the replacement covers all of it)

| # | Custom piece | Rule | Replaced by | Trigger to retire |
|---|---|---|---|---|
| R1 | **merge-guard.sh, the `gh pr merge*` hook entry** in `.claude/settings.json` | P-384, P-402 (only the Lead copy merges) | The deny line `Bash(gh pr merge *)`, already on main, refuses the call before any hook. Server side: the ruleset `main-queue-only` (Restrict updates, Mergify the only bypass, part b §4 step 2). | `main-queue-only` Active. The deny line already refuses a typed `gh pr merge <n>`, but merge-guard.sh also catches the command inside heredocs, `bash -c` and loops, which a deny line misses. So the server rule is the real trigger. |
| R2 | **label-guard.yml + label-guard.sh + label-sweep.sh** (and their tests check-label-guard.sh, check-label-sweep.sh) | P-385 (label only on `Reviewer: Approve <exact head sha>`) | Ruleset: required approval 1, dismiss stale approvals, approval of the most recent reviewable push. Mergify's conditions move from `label = review: approved` to `#approved-reviews-by >= 1` (P-845: "GitHub approval replaces the label"). | Production (P-858): the approval rules Active, a second identity approving, and Mergify switched in the same PR. **Not before:** today no PR has a GitHub approval (part b F3). |
| R3 | **lead-read.yml + lead-read-gate.sh, rule (a) (paths) only** ("Lead read the diff: <sha>"; report-only today, per the lead-read.yml header) | P-637, P-423, P-823 | CODEOWNERS (`design/CODEOWNERS-draft-2026-12-01` moved to `.github/CODEOWNERS`) plus "Require review from Code Owners" | Production: the Code Owner rule Active. **Rule (b) stays (K14):** it works on content (added `@PermissionKeys(`, `@AnyStaff(` or `agent/<area>:<verb>` lines in any studio/api/src file, and route lines in platform/, front-office/ and client-money/), and CODEOWNERS works on paths only. |
| R4 | **queue-gate.sh's `suitesok()` (P-822: pr-suites green before the label) and `afterlabel()`/`afterline()` (P-823: risky paths labelled now, Lead reads after).** Both are already built: the RULES cells that say "owed, OS-3" are stale. | P-822, P-823 | `pr-suites` as a required check (enforced at merge, stronger than at the label), plus the Claude Approvals Code Review gate on risky paths | `suitesok()`: once `main-hard` is Active and pr-suites is required. `afterlabel()`: with R2 (production). Also fix the stale RULES cells for P-822 and P-823. |
| R4b | **queue-gate.sh's `label`/`eligible` job**, which puts `review: approved` on today | P-385, P-637 | GitHub approval read by Mergify (R2) | With R2. **Before it goes,** its refusals need a new home: Lead-read paths (CODEOWNERS), destructive migrations or schema changes (`destructive()`: keep it as a CI step or a pr-rules check), and the CI-PRE batch coverage. |
| R5 | **label-guard CI-PRE (owed)**, relabel after a failed batch | P-731 | With R2 done, the label is gone; Mergify requeues a PR that failed a batch, and the required checks rerun on the PR head | **Do not build it.** Drop with R2. |
| R6 | **tools/pr-ready.sh** | P-685 (one-time clean-up of old drafts) | `gh pr ready` (allowed for builders, P-885) | Now: a grep finds no caller. The retiring PR also updates the P-685 row and the guards-map.tsv rows that name the file. |
| R7 | **The hand-written bypass line** in `library/engineering-change-log.md` for an emergency hand merge | P-691 | An empty bypass list. The founder switches the ruleset to Evaluate for the minutes needed, and the organization audit log records who did it and when. | The ruleset Active. |
| R8 | **The register's IDX index rows and expired rows** (42 rows sorted Delete) | P-611, P-857 (5) | The rows themselves stay in DECISIONS (never deleted) | The tech lead's next RULES edit, moved word for word (P-188, records-keep-facts.py). |

## Keep (no built-in equivalent; the reason)

| # | Custom piece | Why it stays |
|---|---|---|
| K1 | ci.yml, pr-rules.yml, pr-suites.yml | They **are** the required checks. The ruleset makes them blocking; it does not replace them. |
| K2 | .mergify.yml (four queues, scopes, priority rules) | GitHub's merge queue has no scopes or priorities, and requiring it would stop Mergify (part b §2.1). |
| K3 | queue-gate.yml / queue-gate.sh: the `fresh` job (the `queue-fresh` status that Mergify's product queue needs) and batch bookkeeping (the "Batch failures covered" line, G-848) | GitHub has no setting for either. (FULL_RUN_FROM is no longer read, B206 part 2.) Revisit after R2 and R4b. |
| K4 | product-brake.yml | A WIP cap and product-first brake (P-863, P-870). There is no GitHub setting for it. |
| K5 | review-rounds.yml | It counts review rounds (P-277). GitHub counts reviews, not rounds with a limit. |
| K6 | records-label.yml | It routes records PRs to their own queue. |
| K7 | pipeline-heartbeat.yml + conformance-check.py | They become **the drift check** (P-885 (A), part b §7). Add the ruleset manifest fields and the allow-exact comparison; do not retire. |
| K8 | lead-gap.yml | The backup to the Enforcer stamp alarm (part b §5). |
| K9 | Hooks: stop-check.sh, agent-model-guard.sh, lane-preflight.sh, away-guard.sh, lead-check-guard.sh, main-copy-suite-guard.py, ist-time-guard.py, outside-write-guard.py, shell-trap-guard.py, queued-push-guard.sh, edit-lint.sh | Each depends on role or content, which no static deny line can express. The new deny lines (part c) sit in front of them. |
| K10 | merge-guard.sh, the `gh pr close*` and `gh pr review*` entries | Closing and reviewing are not merges. They retire only if those calls get deny lines, which is the tech lead's call. |
| K11 | lead-sync.sh + lead-sync-gate.sh | Fixed by item 2 (A530, P-885 (B)), not retired. A local copy's sync has no GitHub equivalent. |
| K12 | The .githooks/pre-push guard and its CI twin | It blocks git-ignored and secret files. GitHub push protection covers secrets only, not sources/, code/, archive/ or PDFs. |
| K13 | check-write-token.sh (tests write-token.py) | P-214, part of P-312a: no PR-controlled code runs with `pull-requests: write` or `issues: write`. A ruleset does not check workflow token scopes. |
| K14 | lead-read-gate.sh rule (b) (content: permission decorators, agent verbs, routes in walled modules) | CODEOWNERS works on paths only (R3). |

## Net effect (judgement, medium confidence)

* **Can go once the triggers fire:** 1 workflow (label-guard); parts of 2 more (lead-read rule (a); queue-gate's label, suites and after-label code); 3 scripts (label-sweep.sh, pr-ready.sh, one merge-guard entry) plus label-guard.sh; 1 owed build never started (CI-PRE); and one hand step (the bypass log line). queue-gate's and lead-read's checks on content and freshness stay.
* **Most of the retiring waits for production (R2, R3)**, because today's merges have no GitHub approval and only one human account. Before production, the gain is **blocking**, not removal: `ci`, `pr-rules` and `pr-suites` become server-side, and force push and deletion are blocked on the server.
* **Risk if done early:** removing label-guard before Mergify reads approvals would let an unreviewed PR enter the queue on CI alone. That is why R2 waits for production.
