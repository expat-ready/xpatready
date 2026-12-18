# Brief W1-4 · UI-8, clear #7679's own reds (cloud screens lane; Lead 20, 18 Dec 16:2x IST)

Item: R1.80

Row UI-SHELL-POLISH, PR UI-8. Film 1 path (P-1107). UI-9's wiring and UI-8b wait for it.
**PR:** https://github.com/expat-ready/xpatready/pull/7679 · **branch:** `claude/ui8-open-case-panel` · **head:** a88d0f9d676777e8528d9957c979c3bd21b8a381 (committed 07:30 IST; no conflict with main, #7634 or #7627 at 16:17).

**Do:** Lead 18 named two reds as this PR's own: `check_runtime_r1c` (the no-name error) and `check_pl10_tokens` (spacing). Read Lead 18's answer on the PR, reproduce each on the head, fix it in the app code or update the words the dialog really changed, and never weaken an assertion. Re-run `check_ui8_open_case_panel_browser.ts` and the axe journey. Then a fresh reviewer, diff-only if round 1 is done.

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** `check_runtime_r1c`, `check_pl10_tokens` and `check_ui8_open_case_panel_browser.ts` exit 0 on the new head; a fresh `Reviewer: Approve <full head sha>` is posted; and ci, pr-rules and pr-suites are green, or each red is named with its cause. Then post `Hand-over:` and end. UI-8b is a separate session, after this merges. Stop after 3 tries on any step.
