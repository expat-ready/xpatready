# Brief W1-2 · UI-1a, clear the conflict on #7631 (cloud screens lane; Lead 20, 18 Dec 16:2x IST)

Item: R1.80

Row UI-SHELL-POLISH, PR UI-1a. Film 1 path (P-1107). **This is the shell chain's blocker:** UI-2, UI-5, UI-1b, UI-4b and UI-3 all wait for it.
**PR:** https://github.com/expat-ready/xpatready/pull/7631 · **branch:** `claude/ui-shell-a-ui1a-tokens` · **head:** c97cb9561d941a0354ca6051b933909596a458f2 (committed 11:11 IST).

**Found 16:17 IST (git merge-tree):** one content conflict with main, in `web/src/components/frame.tsx`, since #7572 merged. Main now writes `data-workspace-open="menu"` on the menu wrapper; this branch adds the gutter comment and `xl:px-8` on `<main>`. Take both: main's attribute value and this branch's gutter. The PR body expected this merge. No other file conflicts.

**Do:** merge origin/main into the branch (a merge commit, no rebase), take both sides, then run `check_ui1a_page_scaffold_browser.ts`, `check_ui1a_shell_tokens.ts`, `check_pf31_multitab_browser.ts`, #7572's own check, and `run-suites --changed --direct`. Update the PR body file. Post the owed "Batch failures covered:" line only if the cause is shown by the batch's own log. Then a fresh reviewer, diff-only, on the new head.

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** `git merge-tree origin/main <head>` shows no conflict; the four checks exit 0 on the new head; a fresh `Reviewer: Approve <full head sha>` is posted; ci, pr-rules and pr-suites are green, or each red is named with its cause. Then post `Hand-over:` and end; the Lead labels it. Stop after 3 tries on any step.
