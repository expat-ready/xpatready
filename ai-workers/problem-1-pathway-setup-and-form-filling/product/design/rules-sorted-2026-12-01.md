# Rules sorted for enforcement (1 Dec 2026, part a of the enforcement sprint)

Founder decision A529 / P-881 (1 Dec 08:3x IST, tech lead Lead 9): turn text rules into built-in enforcement using GitHub and Claude Code features only, with no new custom scripts (the A529 freeze). Part (b) is `design/github-ruleset-2026-12-01.md`; part (c) is the deny lines in `.claude/settings.json`; part (d) is `design/retire-list-2026-12-01.md`.

**Source.** This sort was read from origin/main **ed969dc37** with git only: `RULES.md` (158 register rows), the full rows in `rules/*.md` for the rows that only point there, `.claude/settings.json`, `.mergify.yml` and `.github/workflows/`. No suite was run and nothing was executed. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/product/` unless they start with `.`.

## Five sorts

| Sort | Meaning | Rows |
|---|---|---|
| **Delete** | Not a rule: an index row, an expired time box, a plan or target, vocabulary, or a duplicate. The decision itself stays in DECISIONS, because rows are never deleted there (P-188). | **39** |
| **GitHub setting** | A ruleset rule, CODEOWNERS or a repository setting does the job server-side, where no session can route around it. | **9** |
| **CI check (existing)** | A workflow or Mergify condition on main already checks it. It **blocks** only once that check is required (part b). | **28** |
| **Claude Code permission or hook** | A deny line or a hook already wired in `.claude/settings.json`, or one added in part (c). This is an early warning, not a boundary (docs: a Bash rule "isn't a security boundary around the program"). | **18** |
| **Human judgement** | No machine can decide it, e.g. value, UX, evidence or order of work. It belongs in a skill or brief, not in a register of enforced rules. | **64** |

## What the sort shows (judgement, confidence in brackets)

1. **Most of the register is not enforceable rules (high).** 39 rows should go:
   * 22 index rows (`IDX-*`);
   * 3 expired time boxes or dates (G-847, P-609, P-663);
   * 8 duplicates or superseded rows (P-558, P-587, P-820, P-423, P-628, P-647, P-446f, P-175b);
   * 2 already struck (P-439, P-363);
   * 4 plan, vocabulary or staffing notes (P-501, P-286, P-636, P-644).

   Another 64 rows are judgement. P-857 (5) set a register target of about 40 rows. Keeping only the 55 GitHub, CI and Claude Code rows, and moving the 64 judgement rows into the skills and briefs that already carry them, gets to 55. That is 15 over the target; reaching 40 also needs some machine rows merged. Deleting the 39 alone leaves 119.
2. **The 9 GitHub-setting rows carry most of the safety value (high).** They are approval on the exact head (P-385), required `pr-suites` (P-822), the bypass log (P-691), CODEOWNERS on risky paths (P-823, P-637, P-387, P-553), Claude Approvals (G-849) and GitHub approval replacing the label (P-845 (3)). Each one replaces owed or custom code: label-guard, lead-read, queue-gate's label code and merge-guard (part d).
3. **"CI check (existing)" does not mean "blocks" yet (high).** Some steps are warnings even inside their check (for example safety.yml's migration step is continue-on-error). Today the only merge gate is Mergify's queue conditions. Anyone with write access can still click Merge in GitHub on a PR whose checks are red or missing. The ruleset in part (b) makes `ci`, `pr-rules` and `pr-suites` required on the server. Until then, the 28 CI rows are as strong as Mergify's config.
4. **Stale "Enforced by" cells (high).** F-7Nov and P-302 say `prose`, but PreToolUse hooks enforce them (main-copy-suite-guard.py, ist-time-guard.py). IDX-11 is met by `model` and `effortLevel` in settings.json.
5. **Conflicts to settle, not silently resolved (medium).**
   * P-348e says sessions start "only in a founder-typed turn". P-856's hourly lane-starter routine starts lanes with no founder turn.
   * P-558 (two Leads) looks superseded by the single `current_lead` line. Confirm with the Lead before striking it.
   * G-849 counts Claude Approvals as the approver, but `.claude/approvals.yml` is `mode: observe`. A required approval in Active mode would stop every merge until the founder turns enforcement on there (part b, step 7).
6. **Borderline calls (medium).** P-600, P-438b and P-521 could arguably be GitHub settings. They stay CI, human and Claude Code here for two reasons. Lanes and the Lead push under one GitHub identity, so CODEOWNERS cannot tell a builder from the Lead. And P-858 keeps any human approval from blocking merges until production.

## Every row

"Register says today" is the row's current **Enforced by** cell, copied word for word. Rows are in register order.

| # | ID | Register section | Sort | Register says today | Reason |
|---|---|---|---|---|---|
| 1 | G-847 | Goal and order | **Delete** | prose (STATE) | The lab-only time box ended 08:00 IST 30 Nov. Its "product first" part is now done by machine under P-870 (Mergify `lab-last` priority, product-brake.yml). |
| 2 | IDX-30 | Goal and order | **Delete** | prose | Index row pointing at P-850..P-867, not a rule. The rows stay in DECISIONS. |
| 3 | G-848 | Goal and order | **CI check (existing)** | CI: queue-gate.sh (owed, lab-automation) | queue-gate.yml may write "Batch failures covered" from run data (code owed). Stays a CI job until Mergify's own requeue makes it unneeded (retire list). |
| 4 | G-849 | Goal and order | **GitHub setting** | CI: Claude Approvals check, observe mode (.claude/approvals.yml on main; enforcement owed, audit item 1) | Claude Approvals as the counted approver: ruleset "Require 1 approval" plus the `Claude Approvals` check. approvals.yml is still `mode: observe`, so Evaluate first. |
| 5 | IDX-1 | Goal and order | **Delete** | prose | Index of milestone plans. Plans are records, not rules. |
| 6 | IDX-27 | Goal and order | **Delete** | prose | Index row (IDX-15, IDX-23, P-690). The rows stay in rules/tech-lead.md and DECISIONS. |
| 7 | P-728 | Goal and order | **CI check (existing)** | prose | Its enforceable part is item-proof.yml plus pr-rules `completes-ready`. The "ten a day, 4 qa lanes" targets are plan, not rule (move to STATE). |
| 8 | IDX-18 | Goal and order | **Delete** | prose | Index row (P-724, P-719). |
| 9 | P-418 | Goal and order | **Human judgement** | prose | The Lead's pick order each check. lead-watch.sh prints the order; choosing is judgement. |
| 10 | P-462 | Goal and order | **Claude Code permission or hook** | hook: lane-preflight.sh --hook (part: Mac caps) | Mac caps are already a PreToolUse hook (lane-preflight.sh on create_session). "A lane for every ready row" is judgement. |
| 11 | P-468 | Goal and order | **Human judgement** | prose | Deleting stale local copies on the Mac. No GitHub or session surface exists to check it. |
| 12 | P-464 | Goal and order | **Human judgement** | prose | XFA reuse "better wins" is an engineering comparison. |
| 13 | P-470 | Goal and order | **Human judgement** | prose | "Never read the ER v2 repository": no local path is known to deny. The reviewer reads PATCHES.md. If a path exists, add a Read deny. |
| 14 | P-473 | Goal and order | **Human judgement** | prose | UX style. The reviewer checks it against EXPERIENCE.md. |
| 15 | IDX-2 | Goal and order | **Delete** | prose | Index of one-time directions. |
| 16 | P-558 | Goal and order | **Delete** | prose | The two-Lead split looks stale: CURRENT-LEAD.md has one current Lead (P-293b). Confirm with the Lead before striking it. |
| 17 | IDX-5 | Goal and order | **Delete** | prose | Index of Release 1 scope rulings. |
| 18 | IDX-4 | Goal and order | **Delete** | prose | Index of product rulings. Each one stays in DECISIONS. |
| 19 | P-488 | Goal and order | **CI check (existing)** | CI: ci.yml gate B (part) | ci.yml gate B runs the REGRESSION-HELD packs (existing). |
| 20 | F-12Nov | Goal and order | **Human judgement** | prose | Value against cost. No machine can judge over-engineering. |
| 21 | P-500 | Goal and order | **Human judgement** | script: cockpit-data.py (part: board numbers carry source and class, P-596) | "The right sample" is analysis judgement. cockpit-data.py only labels board numbers. |
| 22 | P-501 | Goal and order | **Delete** | script: lead-watch.sh, flow-watch.sh, app-code-prs.sh | Says what lead-watch.sh and flow-watch.sh count. The script is the definition, not a rule to enforce. |
| 23 | P-502 | Goal and order | **Human judgement** | prose | Evidence before claims: reviewer judgement. |
| 24 | P-503 | Goal and order | **Human judgement** | prose | The shape of the Lead's report (lead skill). |
| 25 | P-504 | Goal and order | **Human judgement** | prose | "No team-app specifics in a public repo" needs a reader. GitHub secret-scanning push protection covers secrets only (turn it on, part b). |
| 26 | P-505 | Goal and order | **Human judgement** | prose | The clean-commit rule for a PR that once carried team-app detail. A person decides whether it carried detail. |
| 27 | P-521 | Goal and order | **Claude Code permission or hook** | hook: stop-check.sh (part: lane edits to records) | The Stop hook stop-check.sh catches lane edits to records. Lanes and the Lead share one GitHub identity, so CODEOWNERS cannot tell them apart. |
| 28 | P-530 | Goal and order | **Human judgement** | prose | Pushing founder blockers is the Lead's job each check. |
| 29 | P-532 | Goal and order | **Human judgement** | script: handover.sh (part) | The Lead as single contact. handover.sh helps; the content is judgement. |
| 30 | P-542 | Goal and order | **CI check (existing)** | prose | Product never waits on pipeline: .mergify.yml `lab-last` priority plus product-brake.yml (P-870). The "suspended until restart" text has expired; drop it. |
| 31 | P-551 | Goal and order | **Claude Code permission or hook** | prose | New deny lines in part (c) refuse `gh auth login/refresh`, `gh ssh-key` and `gh gpg-key`. Org billing is founder-only already (one owner, P-859). |
| 32 | P-553 | Goal and order | **GitHub setting** | prose | New open-source packages: pr-rules already requires a "STANDARDS §1:" line on a new package (E16). CODEOWNERS on package.json and package-lock.json (Evaluate) adds the review; whether the reason is good stays the reviewer's read. |
| 33 | P-565 | Goal and order | **Human judgement** | prose | Vendor facts from public sources. Context hand-over is judgement (context-line.sh only prints). |
| 34 | P-576 | Goal and order | **Human judgement** | prose | Order of work. Busy-file overlap is a Lead call: Mergify scopes serialise merges, not editing. |
| 35 | P-582 | Goal and order | **Human judgement** | prose | Left-out items as X-rows. The reviewer reads it. |
| 36 | P-587 | Goal and order | **Delete** | prose | Duplicate of P-553 and STANDARDS §1 (gold-class code goes through the same gate). |
| 37 | P-593 | Goal and order | **Human judgement** | script: library-freshness.py (part: a master behind its feeds is listed) | The board as the one door is a design principle. |
| 38 | IDX-13 | Goal and order | **Delete** | script: cockpit-data.py | Index (P-595, P-596). P-595's "Source:" line lives in trace.yml. |
| 39 | IDX-12 | Goal and order | **Delete** | prose | Index. Its P-597 part is already retired. |
| 40 | P-600 | Goal and order | **CI check (existing)** | prose | Additive migrations, own folder, later stamp: migration-slots.py in the Mergify scope check. safety.yml's migration step is continue-on-error (warning only), so it would not block even as a required check. The Lead's read becomes a CODEOWNERS review at production (P-858). |
| 41 | P-604 | Goal and order | **Human judgement** | prose | What a builder reads cannot be policed. sources/ is not in cloud copies anyway. |
| 42 | P-605 | Goal and order | **Claude Code permission or hook** | hook: agent-model-guard.sh --hook (part; `rules/tokens-money-account.md`) | agent-model-guard.sh hook plus `"model": "opus"` in settings.json (existing). "No mid-session switch" is judgement: `availableModels` binds only from managed settings. |
| 43 | P-606 | Goal and order | **CI check (existing)** | CI: pr-rules (part) | pr-rules brief-check.sh (Done when names its test). It blocks once `pr-rules` is a required check in the ruleset. |
| 44 | P-607 | Goal and order | **CI check (existing)** | prose | Trust never negative, fail-closed audit, read-only support: app tests in the ci.yml packs. "Times only from the clock" is the ist-time-guard hook. |
| 45 | P-610 | Goal and order | **CI check (existing)** | CI: pr-rules pr-size.sh (part: 800 changed lines; not yet a required check) | pr-rules pr-size.sh (800 lines). It blocks once `pr-rules` is required. |
| 46 | P-611a | Goal and order | **CI check (existing)** | script: check-docs.sh (register field; test check-rule-register.sh) | pr-rules rules-prose-check.py makes a new prose rule name its check or say "judgement". This sort covers the rest. |
| 47 | P-611b | Goal and order | **Human judgement** | script: items.py | One queue of questions and approvals with owners (items.py, run by hand in the Lead copy). |
| 48 | P-609 | Goal and order | **Delete** | prose | A plan and a date (Release 1 on 12 Dec, re-decide 1 Dec), not a rule. It belongs in STATE; the re-decision is due today. |
| 49 | P-820 | Goal and order | **Delete** | prose | Duplicate of P-733 (nearest done first). |
| 50 | P-821 | Goal and order | **Human judgement** | prose | The founder types every key in one sitting. Nothing to automate. |
| 51 | IDX-28 | Goal and order | **Delete** | prose | Index of 25 Nov rows. |
| 52 | P-615 | Goal and order | **CI check (existing)** | script: check-docs.sh (part: register, 25 KB) | module-cards.yml plus check-docs.sh in ci (register size), both existing. |
| 53 | IDX-11 | Goal and order | **Claude Code permission or hook** | hook: lane-preflight.sh | "Model and effort at every start" is already built in: `model` and `effortLevel` in settings.json. Drop the index row. |
| 54 | P-557 | Goal and order | **Claude Code permission or hook** | prose | The Stop hook stop-check.sh already looks for unpushed or uncommitted work. It warns; pushing stays the agent's job. |
| 55 | P-694 | Goal and order | **CI check (existing)** | prose (R1.58) | R1.58 app tests (a ledger reversal may go below zero): a business rule in code. |
| 56 | P-339 | When a capability counts as Works | **CI check (existing)** | CI: ci.yml gate B (part) | ci.yml gate B (pack green on main's head). The fresh Opus reader is the reviewer's step. |
| 57 | P-348c | When a capability counts as Works | **Human judgement** | prose (qa skill) | The gate A walk by qa (qa skill). |
| 58 | P-317 | When a capability counts as Works | **CI check (existing)** | CI: ci.yml gate B (gate-b.mjs) | ci.yml gate-b.mjs (existing; blocks through `ci`). |
| 59 | P-442 | When a capability counts as Works | **Human judgement** | prose | The scope of Adobe Validate: a qa rule of evidence. |
| 60 | P-305 | When a capability counts as Works | **CI check (existing)** | CI: ci.yml gate B (part) | ci.yml gate B (an open Major keeps the capability Partial). |
| 61 | P-405 | When a capability counts as Works | **Human judgement** | prose (qa skill) | What counts as "Not tested" is qa judgement (qa skill). |
| 62 | P-439 | When a capability counts as Works | **Delete** | prose | Already retired 29 Nov (LR-155 R15). Remove the struck row. |
| 63 | P-312a | When a capability counts as Works | **Claude Code permission or hook** | CI: check-write-token.sh (part) | Existing denies `gh secret*` and `*actions/secrets*`. Live-AI secrets could also sit behind a GitHub Actions environment with a required reviewer (part b, optional). |
| 64 | P-278 | Builders and qa | **Human judgement** | script: lane.sh (part: binding) | One row per session and branch. lane.sh binds the copy; the choice is judgement. |
| 65 | P-526 | Builders and qa | **CI check (existing)** | CI: pr-rules brief-check.sh (part: the "Duplicate check:" line; not yet a required check) | pr-rules brief-check.sh ("Duplicate check:" line). It blocks once `pr-rules` is required. |
| 66 | P-526b | Builders and qa | **Human judgement** | prose | Overlapping touch lists. The Lead schedules. |
| 67 | P-526c | Builders and qa | **CI check (existing)** | prose | The pr-rules LR-156 step fails a records or lead/* branch older than 24 h. |
| 68 | P-337 | Builders and qa | **Human judgement** | prose | When a lane ends. |
| 69 | P-438b | Builders and qa | **Human judgement** | prose | One builder at a time on schema.prisma and case-prepare.ts is an editing lock, not a merge rule. Mergify scopes only serialise merges. |
| 70 | P-270 | Builders and qa | **Human judgement** | prose | Merge main only on a conflict. pr-rules warns on it; keep the ruleset's "require branches to be up to date" OFF so GitHub does not force a merge of main. |
| 71 | P-303 | Builders and qa | **Claude Code permission or hook** | hook: agent-model-guard.sh --hook (part; `rules/tokens-money-account.md`) | agent-model-guard.sh hook (reviewer on Opus). The breaker choice is judgement. |
| 72 | P-277 | Builders and qa | **CI check (existing)** | prose | review-rounds.yml counts rounds (existing). |
| 73 | P-385 | Builders and qa | **GitHub setting** | CI: label-guard.yml | The ruleset's "Require approval of the most recent reviewable push" plus "Dismiss stale approvals" is GitHub's built-in form of "Approve on the exact head sha". label-guard.yml retires once the approval is a real GitHub review (retire list). |
| 74 | LR-138 | Builders and qa | **CI check (existing)** | CI: pr-rules mutation-check.py | pr-rules mutation-check.py (existing). |
| 75 | P-352 | Builders and qa | **Human judgement** | prose | A walk before the first review of a new screen. |
| 76 | P-319 | Builders and qa | **Human judgement** | prose (slice guards retired 8 Nov) | No form numbers in engine code. The slice guards were retired; the reviewer reads it. |
| 77 | P-348d | Builders and qa | **CI check (existing)** | CI: route-has-screen.mjs | route-has-screen.mjs in ci (existing). |
| 78 | QA-221 | Builders and qa | **Human judgement** | prose | Reading each form's official words. |
| 79 | P-335 | Builders and qa | **Human judgement** | prose | No multi-tenant work outside the named modules. The reviewer checks it. |
| 80 | P-251 | Builders and qa | **CI check (existing)** | prose | pr-rules held-check.py (a held part named in the PR). |
| 81 | P-293b | Builders and qa | **Human judgement** | script: current-lead.sh, check-docs.sh (part: one current_lead line) | Questions go to a PR comment headed "Question for the tech lead". |
| 82 | P-314 | Builders and qa | **Claude Code permission or hook** | hook: stop-check.sh (Stop) | The Stop hook stop-check.sh. It depends on role: the Lead and builders share settings.json, so a static deny would also block the Lead. |
| 83 | P-434b | Builders and qa | **Human judgement** | prose | qa lane layout. |
| 84 | P-175 | Builders and qa | **Claude Code permission or hook** | script: p2/ledger.ts, launcher live off by default (part) | New Bash denies on `STUDIO_*_LIVE=1/true` (part c), on top of live-off-by-default in code. Bash patterns are an early warning, not a boundary. |
| 85 | P-478 | The tech lead | **Human judgement** | prose | The report's opening lines. |
| 86 | P-591 | The tech lead | **Human judgement** | script: cockpit-data.py; CI: cockpit-tests.yml (part: data) | One cockpit. cockpit-tests.yml checks the data only. |
| 87 | P-486 | The tech lead | **Human judgement** | prose | What goes to the founder. |
| 88 | P-486b | The tech lead | **Human judgement** | prose | What a lane brief contains. |
| 89 | P-384 | The tech lead | **Human judgement** | hook: merge-guard.sh (part: only the Lead copy merges, closes or reviews) | Who owns product and who owns pipeline. The "only the Lead merges" part moves to the ruleset (merges only through Mergify), and merge-guard.sh retires. |
| 90 | P-402 | The tech lead | **Human judgement** | hook: merge-guard.sh (part: only the Lead copy merges) | The Lead's standing approvals are allows, and this sprint never widens an allow. |
| 91 | P-423 | The tech lead | **Delete** | prose | Superseded by P-823 and P-849 (auto-label then after-read; a Code Review gate on risky paths). |
| 92 | P-823 | The tech lead | **GitHub setting** | CI: queue-gate (owed, OS-3) | Risky paths: CODEOWNERS plus the Claude Approvals Code Review gate (approvals.yml) instead of the owed queue-gate label code. |
| 93 | P-294 | The tech lead | **Human judgement** | prose | The Lead rules on product questions. |
| 94 | P-390 | The tech lead | **Human judgement** | prose | Preference questions one at a time (grilling skill). |
| 95 | P-254 | The tech lead | **CI check (existing)** | prose | decision-impact.sh runs inside check-docs.sh in ci.yml. |
| 96 | P-170 | The tech lead | **Human judgement** | prose | Official sources with page, quote and date (AGENTS rule 4). The reviewer checks them. |
| 97 | F-6Nov | The tech lead | **Claude Code permission or hook** | hook: lead-check-guard.sh | lead-check-guard.sh on CronCreate and Stop (existing). |
| 98 | P-339b | The tech lead | **Human judgement** | script: lead-watch.sh (part) | What each check reads. lead-watch.sh prints it. |
| 99 | P-338 | The tech lead | **Human judgement** | prose | Report contents. |
| 100 | P-348e | The tech lead | **Claude Code permission or hook** | hook: lane-preflight.sh --hook (part: Mac disk, load, copy cap) | lane-preflight.sh hook (Mac caps). It conflicts with P-856's lane-starter routine on "founder-typed turn only". |
| 101 | P-286 | The tech lead | **Delete** | prose | A staffing note (standby count), not a rule. |
| 102 | P-388 | The tech lead | **Claude Code permission or hook** | prose | away-guard.sh on AskUserQuestion (existing). |
| 103 | F-7Nov | The tech lead | **Claude Code permission or hook** | prose | main-copy-suite-guard.py PreToolUse hook (existing). The register still says prose: a stale cell. |
| 104 | P-363 | The tech lead | **Delete** | prose | Already retired 29 Nov (LR-155 R17). |
| 105 | P-387 | The tech lead | **GitHub setting** | hook: stop-check.sh (part: lane edits); sandbox denies settings writes | CODEOWNERS on .claude/** and .mergify.yml (Evaluate now, required at production). stop-check.sh stays the early warning. |
| 106 | P-302 | The tech lead | **Claude Code permission or hook** | prose (check-docs.sh warns on STATE times, never fails) | ist-time-guard.py PreToolUse hook on Edit and Write (existing; the register cell is stale). |
| 107 | P-336 | The tech lead | **CI check (existing)** | script: check-docs.sh | check-docs.sh in ci (STATE 12 KB) plus records-label.yml. |
| 108 | P-440 | The tech lead | **CI check (existing)** | script: check-docs.sh (RULES LAG; test check-rules-lag.sh) | check-docs.sh RULES LAG in ci. |
| 109 | P-371 | The tech lead | **Claude Code permission or hook** | prose | Existing denies on `gh run cancel` and `*actions/runs/*/cancel*`. "Product code only through the queue" moves to the ruleset. |
| 110 | P-618 | The tech lead | **Human judgement** | script: outside-deps-watch.py | Outside-dependency dates (outside-deps-watch.py, run by hand). |
| 111 | IDX-29 | The tech lead | **Delete** | prose | Index row. |
| 112 | P-622 | The tech lead | **Human judgement** | prose (B193, B194) | Theory-of-constraints practice. |
| 113 | P-623 | The tech lead | **Human judgement** | prose (B193, B194) | "2 waiting per group or 24 h" has no machine check: product-brake.yml measures approval-to-merge time, not WIP, and lab-cap.py (12 open lane PRs) only reports. The Lead holds the cap. |
| 114 | P-628 | The tech lead | **Delete** | prose | Duplicate of P-294 and P-390 (the Lead rules while the founder is away and records the reasons). |
| 115 | P-632 | The tech lead | **Human judgement** | prose (B198) | Escalating a missing tool. |
| 116 | P-636 | The tech lead | **Delete** | script: cockpit-data.py (part) | Vocabulary (Planned, Built, Proven). It belongs in GLOSSARY.md. |
| 117 | P-637 | The tech lead | **GitHub setting** | CI: queue-gate.sh label (part) | The "Lead read the diff" line (lead-read.yml) is replaced by required approval on CODEOWNERS paths at production. Until then the P-823 after-read stands. |
| 118 | P-639 | The tech lead | **Human judgement** | prose (part script; see full row) | The board and the check verify each other. The Lead acts on it. |
| 119 | P-644 | The tech lead | **Delete** | prose (plan in design/) | A daily target, not a rule. |
| 120 | P-646 | The tech lead | **Human judgement** | script: lead-watch.sh (1b, 2b) | Jam alarms (lead-watch.sh) and acting unasked. |
| 121 | P-647 | The tech lead | **Delete** | prose (built-in browser script) | Duplicate of P-339b (read every lane each check). |
| 122 | P-651 | The tech lead | **CI check (existing)** | prose | Full tests once in the merge queue: `merge_conditions: check-success = ci` in .mergify.yml (existing). |
| 123 | IDX-7 | The tech lead | **Delete** | prose | Index of dated rulings. |
| 124 | IDX-10 | The tech lead | **Delete** | prose | Index row. P-539 (public repo, private strategy) stays a DECISIONS row. |
| 125 | IDX-8 | The tech lead | **Delete** | prose | Index of the finished org move. |
| 126 | P-663 | The tech lead | **Delete** | prose | The 19-24 Nov ramp dates have expired. The "no new row while P95 > 60 min" part is a Lead call. |
| 127 | P-678 | The tech lead | **Human judgement** | script: private-sync.sh | Private home sync (private-sync.sh, run by hand). |
| 128 | P-683 | The tech lead | **CI check (existing)** | prose | pr-rules warns on a ready PR with no Approve line (LR-047). With required approval in the ruleset, the order stops mattering. |
| 129 | P-685 | The tech lead | **Human judgement** | script: tools/pr-ready.sh | The one-time draft clean-up is done; its standing part, "the Lead runs it, never the founder", is judgement. |
| 130 | P-686 | The tech lead | **CI check (existing)** | script: pr-size.sh, decision-impact.sh, check-docs.sh | pr-size.sh skips records-only PRs (existing). |
| 131 | P-691 | The tech lead | **GitHub setting** | prose (ruleset bypass; library/engineering-change-log.md) | Ruleset bypass list: organization admin only, "for pull requests only". GitHub's rule insights log every bypass, which replaces the hand log. |
| 132 | P-699 | The tech lead | **Human judgement** | prose | Do the step yourself in the browser when a tool path is stuck. |
| 133 | IDX-9 | The tech lead | **Delete** | prose | Index row. |
| 134 | P-731 | The tech lead | **CI check (existing)** | CI: label-guard (CI-PRE, owed) | label-guard re-labels after a failed batch (CI-PRE, owed). A retire candidate once required approval and Mergify requeue replace labels. |
| 135 | P-822 | The tech lead | **GitHub setting** | CI: queue-gate (owed, OS-3) | `pr-suites` as a required check in the ruleset. It is enforced at merge, which is stronger than "before the label", and needs no queue-gate code. |
| 136 | P-733 | The tech lead | **Human judgement** | CI: walks.yml (ENF-733), #2233; prose | Nearest-done-first lane order. The automatic proof is item-proof.yml. |
| 137 | P-734 | The tech lead | **Human judgement** | script: check-focus-list.sh (#2254) | Its 22 Nov lock has expired. The live part is the focus-list brief guard (check-focus-list.sh, #2254), which no workflow on main runs, so it is a Lead step today. "Daily number: Proven" duplicates P-636. |
| 138 | IDX-14 | The tech lead | **Delete** | prose | Index of product rulings. |
| 139 | IDX-17 | The tech lead | **Delete** | CI: queue-gate.sh FULL_FROM; script: records-only.sh | Index. The live parts (FULL_FROM, records-only.sh) are code already. |
| 140 | IDX-19 | The tech lead | **Delete** | script: B204 waves check | Index row. |
| 141 | IDX-20 | The tech lead | **Delete** | script: lead-pr.sh | Index row. |
| 142 | IDX-21 | The tech lead | **Delete** | script: lead-watch.sh (part), check-docs.sh lock; hook: founder-click-guard | Index row. Its founder-click-guard hook stays where it is wired. |
| 143 | IDX-25 | The tech lead | **Delete** | script: human-sample.py (ENF-782b) | Index row. |
| 144 | IDX-26 | The tech lead | **Delete** | prose | Index row. |
| 145 | P-738 | The tech lead | **Human judgement** | script: flow-constraint.py (ENF-738) | Measure the flow and name the constraint. |
| 146 | P-446 | Tokens, money, account | **Human judgement** | prose (lead skill) | Lead hand-over at 200k. The context-line.sh Stop hook only prints the number. |
| 147 | P-446f | Tokens, money, account | **Delete** | prose | Duplicate of P-565 and P-446 (context limits per session type). |
| 148 | P-440b | Tokens, money, account | **Claude Code permission or hook** | script: check-docs.sh (part: 25 KB, lag) | The SessionStart hook session-start.sh prints the start read (existing). |
| 149 | P-440c | Tokens, money, account | **Human judgement** | prose | No raw dumps into context. |
| 150 | P-440d | Tokens, money, account | **Human judgement** | prose (usage-log.sh logs only) | Burn watch (usage-log.sh only logs). |
| 151 | P-445b | Tokens, money, account | **Claude Code permission or hook** | prose | Deny unused connectors in settings.json. Part (c) denies the Gmail connector ("no email", AGENTS rule 1). |
| 152 | P-175b | Tokens, money, account | **Delete** | script: STUDIO_*_LIVE off by default in api/src (part) | Duplicate of P-175 (live AI off on every copy). |
| 153 | P-295 | Tokens, money, account | **CI check (existing)** | script: p2/ledger.ts (part: reserve before the call) | The day cap in p2/ledger.ts, covered by its app tests in ci. |
| 154 | P-295b | Tokens, money, account | **Human judgement** | script: p2/ledger.ts (part) | The paid-run protocol. The ledger reserves the money; the rest is the Lead's. |
| 155 | P-377 | Tokens, money, account | **Human judgement** | prose | Live runs from a Terminal tab. |
| 156 | P-461 | Tokens, money, account | **Human judgement** | prose | Use the plan to its limit; tell the founder at 98%. |
| 157 | P-845 | Tokens, money, account | **GitHub setting** | prose | Part (1), the machine user, is superseded by P-849. Parts (2) and (3) stand (the ~US$1,000 first-month agent cap; Code Review on risky paths; keep Mergify; GitHub approval replaces the label). The label-to-approval switch is a ruleset item (part b, retire list R2). |
| 158 | P-458 | Tokens, money, account | **Human judgement** | prose | Account switch order (get_usage first). |
