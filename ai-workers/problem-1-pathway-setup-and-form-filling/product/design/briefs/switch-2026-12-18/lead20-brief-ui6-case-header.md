# Brief (wave 4, when quiet) · UI-6, finish #7634 (cloud screens lane; Lead 20, 18 Dec 16:2x IST)

Item: R1.80

Row UI-SHELL-POLISH, PR UI-6. Film 1 path (P-1107). Order in `runtime/cases.tsx`: #7627, #7634, #7679, then UI-9.
**PR:** https://github.com/expat-ready/xpatready/pull/7634 (draft at 14:56 IST) · **branch:** `claude/ui6-case-header` · **head:** 65a953528fe84ba4277a54f2be7296229fb2b9a1 at 16:19 IST, and moving: the old account's lane pushed at 16:17. Start only after 30 quiet minutes, on the head of that time.

**Do:** the old account ran a round-2 reviewer (brief `lead18-brief-review-7634-r2.md`). Its verdict is a PR comment, which the Lead could not read from git.
* `Reviewer: Approve` on this exact head: change nothing. Read the checks and report any red with its cause.
* `Reviewer: Changes`: fix only those findings, push, and get a fresh diff-only review.
* No verdict: start one fresh reviewer from `lead18-brief-review-7634-r2.md`, at most two rounds.

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** `Reviewer: Approve <full head sha>` is on the current head; `check_case_rq07b_links_page_browser.ts` exits 0 on it; and ci, pr-rules and pr-suites are green, or each red is named with its cause. If it is still a draft, say in `Hand-over:` who can press Ready. Stop after 3 tries on any step.
