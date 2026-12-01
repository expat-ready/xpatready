# Agent never-rules as deny lines (1 Dec 2026, part c of the enforcement sprint)

Founder decisions A529 / P-881 and A530 / P-882 item 4, tech lead Lead 9. This change adds 33 lines to `permissions.deny` in `.claude/settings.json`. **Deny only: the allow list is unchanged (4 lines) and no hook is added.** JSON has no comments, so this page is where each line is tied to its rule.

**What a deny line is worth.** The Claude Code docs (code.claude.com/docs/en/permissions, read 1 Dec) say: a deny rule from any scope wins over any allow ("deny rules from any scope are evaluated before allow rules"). They also say a Bash rule "covers the invocation Claude usually produces and isn't a security boundary around the program", and Edit rules do not cover "a Python or Node script that opens files itself". So these lines are early refusals. The boundary is the GitHub ruleset (part b) and the push guard.

| Deny lines | Rule replaced (and the register row) | Why this form |
|---|---|---|
| `Edit(/sources/**)`, `Edit(/code/**)`, `Edit(/archive/**)` | AGENTS rule 3: sources/, code/, archive/ are read-only references | `/path` in project settings anchors at the primary working directory, which is the repository root (CLAUDE.md: open Claude Code at the root). An Edit rule also covers Write and MultiEdit (docs: "Edit rules apply to all built-in tools that edit files"). |
| `Edit(/ai-workers/problem-1-pathway-setup-and-form-filling/domain/requirements-*/**)` | AGENTS rule 3: the requirement snapshot is read-only, refreshed only by `sync-requirements.sh` on the Mac | The sync script runs in Bash, which an Edit rule does not touch, so the one allowed writer still works. |
| `Bash(git add -f *)`, `Bash(git add --force*)` and the two `git -C *` forms | AGENTS rule 1: never commit sources/, code/, archive/, PDFs or secrets | These paths are git-ignored, and `-f` is the only way past .gitignore. The push guard stays the boundary. |
| `Bash(git push * +*)`, `Bash(git -C * push * +*)` | AGENTS rule 1: never force-push | `+branch` is a force push that the existing `--force`/`-f` lines miss. |
| `Bash(git push *:main*)`, `Bash(git push origin main*)` and the two `git -C *` forms | AGENTS rule 1 (push only your own branch); P-371 (product code only through the queue) | The ruleset blocks it on the server; this line refuses it before the network call. It may also refuse a branch whose name starts with "main" (accepted). |
| `Bash(git filter-branch*)`, `Bash(git filter-repo*)` and the two `git -C *` forms | AGENTS rule 1: never rewrite history | |
| `Bash(gh api *repos/*/issues -f*)`, `-F*`, `--field*`, `--raw-field*`, `--input*` | AGENTS rule 1: never open issues | `gh api` with a field and no `-X` sends a POST, so the existing `-X POST` lines miss it. Comment routes (`issues/<n>/comments`) do not match. A GET listing that passes `-f` is refused too; use `?state=` in the URL instead. |
| `Bash(gh auth login*)`, `Bash(gh auth refresh*)`, `Bash(gh ssh-key *)`, `Bash(gh gpg-key *)` | P-551 (no new account or key), P-312a (write tokens never widened) | `gh auth refresh --scopes` is how a token gets wider. |
| `Bash(gh workflow run deploy*)`, `Bash(gh workflow run *deploy.yml*)` | P-175, P-551: never press a priced button | deploy.yml's dispatch reaches staging and production. |
| `Bash(*STUDIO_AI_LIVE=approved*)`, `Bash(*STUDIO_PEOPLE_AI_LIVE=approved*)` | P-175, P-175b, P-377: live AI off in every session; a paid run only from a Terminal tab with the Lead's approval | `approved` is the value the API reads (`STUDIO_AI_LIVE === "approved"`). A paid run is started by a person in a Terminal tab, which these lines do not touch. |
| `mcp__plugin_product-management_gmail__*` | AGENTS rule 1 (no email), P-445b (unused connectors stay off) | Plugin servers are named `mcp__plugin_<plugin>_<server>__*` (docs). |
| `mcp__*__send_email` | AGENTS rule 1 (no email), for any other mail connector | The docs allow globs in deny tool names, but give no example with a glob in the server part. Like the existing `mcp__*__create_file`, it may match nothing; it is harmless if so. |

**Considered and not added (judgement):**
* `Edit(.claude/settings.json)` for P-387. The Lead's settings PRs (like this one) are legitimate. CODEOWNERS on `/.claude/` (part b) is the right control.
* Edit denies on STATE, RULES, DECISIONS and BACKLOG for P-314. The Lead and builders share this file, so a static deny would also block the Lead. stop-check.sh stays.
* `availableModels` for P-605. The docs say a model list binds only from managed settings, and that is the founder's organization setting, not this file.
* `gh workflow run` in general. The Lead dispatches nightly.yml (P-402, P-854).

**Proof (1 Dec, this branch):** the guard tests that read settings.json pass: check-model-rule 11/0, check-hooks-wired 16/0, check-hook-wiring 16/0, check-outside-write-guard 111/0, check-g4-rules 53/0, check-main-copy-suite-guard 45/0, check-shell-trap-guard 32/0, test_conformance_check 28/0. conformance-check compares deny lists as sets, so the extra lines are allowed.
