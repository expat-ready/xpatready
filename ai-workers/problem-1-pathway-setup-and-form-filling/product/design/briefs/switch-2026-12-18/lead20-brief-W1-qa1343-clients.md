# Brief W1-3 · QA-1343, clear #7627's red suite (cloud screens lane; Lead 20, 18 Dec 16:2x IST)

Item: none (qa)

Bug QA-1343 (Major, film path): an unknown client under /cases shows Page not found. First in the `runtime/cases.tsx` order: #7627, #7634, #7679, then UI-9.
**PR:** https://github.com/expat-ready/xpatready/pull/7627 · **branch:** `claude/film-majors-qa1343-clients-notfound` · **head:** 76b978d00dbfdc7e3f6d8ca7757313eb442601db (committed 17 Dec 23:10 IST; no conflict with main at 16:19).

**Do:** it was approved, but `check_bk3_client_browser` is red (RESUME §6 item 8). Run that suite on a fresh copy of the head and of origin/main. Red on both: it is main's; say so on the PR with both runs. Red only on the head: fix the app code, never weaken the assertion, and get a fresh diff-only review. Do not touch `claude/film-majors-qa1342-picker-session` (#7630): it is in a merge batch.

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** `check_bk3_client_browser` exits 0 on the head, or is shown red on main by its own run; a `Reviewer: Approve <full head sha>` is on the current head; and ci, pr-rules and pr-suites are green, or each red is named with its cause. Then post `Hand-over:` and end. Stop after 3 tries on any step.
