# Brief W2-3 · UI-7 billing, then UI-A2 Tasks pill: take both branches to PRs (cloud screens lane; Lead 20, 18 Dec 16:5x IST)

Item: R1.80

Row UI-SHELL-POLISH, PRs UI-7 and UI-A2. Film 1 path (P-1107, P-1113). One owner for both branches; neither has a PR.
* UI-7: `claude/ui-shell-g-ui7-billing` at fedaa11a3e82413c8a2f32eedf42a9e1aa160484 (15:55 IST): `saas/billing-page.tsx` and its checks.
* UI-A2: `claude/ui-shell-g-ui-a2-tasks-pill` at 71d72d5bfc9f2830ac62ca18a06274187bedf6ec (16:15 IST): `tasks/badge.tsx` and its check.
Source brief: `lead17-speed-brief-UI-7.md` (this folder). Neither branch conflicts with main at 16:52.

**Do:** finish UI-7's checks on the branch as it is, and write its PR body file. Its shots need UI-1a's tokens (https://github.com/expat-ready/xpatready/pull/7631): take them after that merges, checking with `git fetch` every 15 minutes, at most 3 hours, then report. UI-A2 does not wait for UI-7: write its PR body file and have it reviewed while UI-7 waits. Settled already: the crumb G8 belongs to UI-1b, group labels G14 to UI-3, and the button keeps "Manage plan and billing".

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** each branch has a pushed `qa/reviews/<branch>.pr-body.md`; `check_ui7_billing_browser.ts` and `check_ui_a2_tasks_pill_browser.ts` exit 0 on their heads; each has a fresh `Reviewer: Approve <full head sha>`; and ci, pr-rules and pr-suites are green, or each red is named with its cause. Stop after 3 tries on any step.
