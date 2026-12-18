# Brief CL-C: bug cluster C, Shell frame (cloud builder; Opus 5.5 medium; US$0; Lead 19, 18 Dec 15:3x IST)

Founder decisions (typed to Founder desk 6, 16:1x IST, AskUserQuestion, all "Recommended"): P-1114 (bug bar: cluster C is "before Film 1"; one PR per cluster; rows labelled, never deleted), P-1113 (lanes for the before-Film-1 clusters as slots free), P-1111 (standard times). Source: `reports/2026-12-18-bug-clusters.md` (cluster C) and each row's full text in `qa/BUGS.md` on origin/main. Area: screens; `/next screens CL-C`.

**Root cause:** `components/frame.tsx` sets no page titles, the logo is not a link, there is no skip link, the module is named three ways, and the header and nav do not adapt below 640 px.
**Rows:** QA-1303, QA-1314, QA-1130, QA-1427, QA-426, QA-1331, QA-1460, QA-1128 (QA-1128's help-page grouping may be a second PR: say so).
**Files:** `web/src/components/frame.tsx`, `help-page.tsx`.
**Start condition:** `components/frame.tsx` is serial (UI-1a #7631 → #7572 → #7630 → UI-1b → UI-4b, P-1078: one lane per file). Build the title, skip-link and naming helpers in new files now; wire into `frame.tsx` only after UI-4b merges. Check every 15 min, at most 3 h at a time, then report.

**Duplicate check first:** search open PRs and branches for every row id and file above; report an overlap as a "Question for the tech lead" PR comment.
**Do:** one PR, branch `claude/bug-cluster-c-shell-frame`. Fix the root cause once (shared code), then each row through it. New check `tests/check_cluster_c_shell_frame.ts` (browser, both widths) with one line per row.
**Rules (every PR):** one cluster = one PR (P-1114). Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh Opus reviewer gives "Reviewer: Approve <full head sha>"; breaker no. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557). Questions as "Question for the tech lead" PR comments. The PR body lists "Fixes QA-…" for every row it closes, so the qa retest lane retests them. Start only while fewer than 8 PRs are approved and unmerged (P-1113), or when the desk starts you.
**Done when:** CI is green on the head; a reviewer Approve is on the head; each row's steps pass on a fresh isolated copy at 1440 and 390 px, axe 0; the new check passes twice and fails on main; standard time 6 h (P-1111). Stop after 3 tries on any step and report the refused text word for word on the PR.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.
