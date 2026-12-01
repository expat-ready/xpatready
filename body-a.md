**What and why.** Enforcement sprint, part (a) of 4 (founder decision A529 / P-881, 1 Dec 08:3x IST; tech lead Lead 9). Records only: one new design page, `product/design/rules-sorted-2026-12-01.md`. It sorts all 158 rows of `RULES.md` (origin/main ed969dc37) into Delete 39, GitHub setting 9, CI check (existing) 28, Claude Code permission or hook 18, and Human judgement 64. Each row gets one line with its reason and the row's current "Enforced by" cell copied word for word.

**Plan.** Read RULES.md, the full rows in `rules/*.md` for rows that only point there, `.claude/settings.json`, `.mergify.yml` and `.github/workflows/`, with git only. Sort each row. The table is generated from the register in register order, so no row is missed (158 in, 158 out).

**Checks and results** (each command and its exit code):
* `grep -c '^| [0-9]' design/rules-sorted-2026-12-01.md` → 158 (exit 0). The ID sets of the register and the sort compare equal (`diff`, exit 0).

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0. Live AI off.

**Risk:** low. A records page; nothing changes behaviour. The page proposes deletions; it deletes nothing.

**How to revert:** revert this PR

**Questions** (each with your recommendation):
* Should the register keep only the 55 machine-enforced rows and move the 64 judgement rows into the skills that already carry them? Recommendation: yes. That gets the register to 55 rows, 15 over P-857 (5)'s target of about 40.
* P-348e ("sessions start only in a founder-typed turn") conflicts with P-856's lane-starter routine. Recommendation: amend P-348e to "or the P-856 routine".

**Done when:** the page lists all 158 RULES.md rows (test: `grep -c '^| [0-9]' design/rules-sorted-2026-12-01.md` prints 158), pr-rules is green, and an Opus reviewer posts `Reviewer: Approve <head sha>`.

Reviewer (Opus, fresh context): round 1 Changes on 46cfc5be7 (2 Important, 6 Nit, all fixed); round 2 `Reviewer: Approve b8b5b392987aed43604ef9bd0d054c1891819f46`.

Item: none (pipeline; founder A529).

Duplicate check: searched open PRs and origin/main ed969dc37 at 08:31 IST for a rules-sorting file or .github/CODEOWNERS; none. Older sorts exist (design/rule-sort-2026-11-24.md, prose rows only; design/rule-triage-2026-11-16.md). This page is the first to sort every row into the A529 categories.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6uaZZALDEYaeFURfk
