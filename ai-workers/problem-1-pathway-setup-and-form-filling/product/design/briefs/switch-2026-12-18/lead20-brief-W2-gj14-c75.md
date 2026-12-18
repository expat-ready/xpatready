# Brief W2-4 · GJ14 nightly fix, clear #7680's c75 red (cloud lane, tests only; Lead 20, 18 Dec 16:5x IST)

Item: none (qa)

NIGHTLY-RED-1218. FILM-1-READY line 6 needs a green nightly (P-1107).
**PR:** https://github.com/expat-ready/xpatready/pull/7680 · **branch:** `claude/nightly-red-1218-gj14-midnight` · **head:** 36ad71e5a11c1df9b5b44d34e14037af256c181d (committed 07:28 IST; approved; no conflict with main at 16:52). Red: `parts (2)`, `pr-suites`; RESUME §6 names `check_c75_review_page_browser`.

**Do:** this PR changes one test, so first run c75 on origin/main and on the head, twice each, on fresh copies. Failing on both: it is main's; find the root cause and fix it in its own branch, never by weakening the check. Passing on both: say so on the PR with the four runs. Also record open item L4: c75 was skipped as quarantined in batch #7729 but ran and failed in batch #7728 at the same time. Say from the run logs which list each batch read. Do not change pipeline files.

**Do it yourself:** use your own tools: git (fetch, commit, push to this branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`.

**First check, before any write:** `git fetch origin` and compare the branch head with the sha above. If it moved, or a commit on it is under 30 minutes old, another session may still own it (old account): stop and report to the desk. Then read the PR's newest `Hand-over:`, `Reviewer:` and Lead comments.

**Rules:** Model: Opus 5.5, effort: medium (P-608, P-788). One row per session. Live AI off, US$0. Never open a PR yourself and never force-push; push after every step (P-557). Merge main only on a conflict (P-270). Reviews by Opus in a fresh context (P-303), diff-only after round 1; the gate line is `Reviewer: Approve <full head sha>` alone at the start of a line. Read PR state at most every 10 minutes. Questions as "Question for the tech lead" PR comments. If a permission is refused, report the refused text word for word and stop that step; never look for another way round. No deploy, no merge, no label.

**Done when:** the PR has a comment with the four c75 runs and their exit codes, the cause of the red, and the L4 finding with both run ids; and pr-suites is green on the head, or the fix branch is pushed with its PR body file. Stop after 3 tries on any step.
