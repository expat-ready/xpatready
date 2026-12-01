**What and why.** Enforcement sprint part (c), item 4 (founder A529 / P-881, A530 / P-882 item 4; tech lead Lead 9). Agent never-rules become deny lines. `.claude/settings.json` gets 43 lines appended to `permissions.deny`. **Deny only:** the allow list is byte-identical (4 lines), the old deny lines are an unchanged prefix, and no hook is added. `product/design/deny-rules-2026-12-01.md` ties each line to the rule it replaces and names the known gaps.

**What the new lines refuse:**
* edits to sources/, code/, archive/ and the requirement snapshot (AGENTS rule 3);
* forced `git add` (AGENTS rule 1);
* `+refspec` force pushes and pushes to main (AGENTS rule 1, P-371);
* filter-branch and filter-repo (AGENTS rule 1);
* issue creation through `gh api` with fields (AGENTS rule 1);
* `gh auth login`, `refresh` and `switch`, and `gh ssh-key` / `gh gpg-key` (P-551, P-312a);
* deploy dispatch (P-175, P-551);
* the Gmail connector (AGENTS rule 1, P-445b).

**Plan.** Append the deny lines with a script that asserts the allow list is unchanged, write the mapping page, run every guard test that reads settings.json, then a reviewer and a breaker (P-303: permissions).

**Checks and results** (each command and its exit code):
* `bash product/tools/check-model-rule.sh` → 11/0 (exit 0)
* `bash product/tools/check-hooks-wired.sh` → 16/0 (exit 0)
* `bash product/tools/check-hook-wiring.sh` → 16/0 (exit 0)
* `bash product/tools/check-outside-write-guard.sh` → 111/0 (exit 0)
* `bash product/tools/check-g4-rules.sh` → 53/0 (exit 0)
* `bash product/tools/check-main-copy-suite-guard.sh` → 45/0 (exit 0)
* `bash product/tools/check-shell-trap-guard.sh` → 32/0 (exit 0)
* `python3 -I product/tools/test_conformance_check.py` → 28/0 (exit 0)

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0. Live AI off.

**Risk:** low to medium (permissions, every session). A deny line can refuse legitimate work. The breaker's round 1 found one: the live-AI lines refused P-192 test usage lines, so they were dropped. Read-only listings of issues written as a quoted path or with `-H` are refused; use `?state=` in the URL. The lines are early refusals; the server ruleset (part b) is the boundary.

**How to revert:** revert this PR

**Explainer**
What changed: 43 "never do this" lines added to the agents' deny list; nothing allowed was widened.
Why: AGENTS.md and RULES rows said "never" in text only; Claude Code now refuses the everyday forms itself.
What could break: an agent typing a refused form gets a refusal and must use the allowed form (named on the page).

**Questions** (each with your recommendation):
* P-175 has no deny line: the code's `STUDIO_AI_LIVE === "approved"` check and the fake launcher stay the control, because a deny line blocked P-192. Recommendation: keep it that way.

**Done when:** the allow list is unchanged and the guard tests above pass (exit 0). Reviewer and breaker approve the head.

Reviewer (Opus, fresh context): round 1 `Approve 0f5e8667b`; round 2 `Reviewer: Approve 494c4394f00782d094a1d7b6ae24a9c3b776ed9f`.
Breaker (Opus, P-303 permissions): round 1 Changes on 0f5e8667b (4 Important, all fixed); round 2 `Breaker: Approve 494c4394f00782d094a1d7b6ae24a9c3b776ed9f`.

Item: none (pipeline; founder A529, A530 item 4).

Duplicate check: searched open PRs and origin/main ed969dc37 at 08:31 IST for a change to permissions.deny; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6uaZZALDEYaeFURfk
