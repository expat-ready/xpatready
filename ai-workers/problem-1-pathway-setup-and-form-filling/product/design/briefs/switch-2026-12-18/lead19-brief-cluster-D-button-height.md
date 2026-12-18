# Brief CL-D: bug cluster D, Primary button height (cloud builder; Opus 5.5 medium; US$0; Lead 19, 18 Dec 15:3x IST)

Founder decisions (typed to Founder desk 6, 16:1x IST, AskUserQuestion, all "Recommended"): P-1114 (bug bar: cluster D is "before Film 1"; one PR per cluster; rows labelled, never deleted), P-1113 (lanes for the before-Film-1 clusters as slots free), P-1111 (standard times). Source: `reports/2026-12-18-bug-clusters.md` (cluster D) and each row's full text in `qa/BUGS.md` on origin/main. Area: screens; `/next screens CL-D`.

**Root cause:** The shared Button's filled size is 32-40 px, under the 44 px rule at phone width.
**Rows:** QA-1111, QA-1122.
**Files:** `web/src/components/controls.tsx`.
**Start now.** Only the Button size rule at phone width; nothing else in `controls.tsx`.

**Duplicate check first:** search open PRs and branches for every row id and file above; report an overlap as a "Question for the tech lead" PR comment.
**Do:** one PR, branch `claude/bug-cluster-d-button-height`. Fix the root cause once (shared code), then each row through it. New check `tests/check_cluster_d_button_height.ts` (browser, both widths) with one line per row.
**Rules (every PR):** one cluster = one PR (P-1114). Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh Opus reviewer gives "Reviewer: Approve <full head sha>"; breaker no. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557). Questions as "Question for the tech lead" PR comments. The PR body lists "Fixes QA-…" for every row it closes, so the qa retest lane retests them. Start only while fewer than 8 PRs are approved and unmerged (P-1113), or when the desk starts you.
**Done when:** CI is green on the head; a reviewer Approve is on the head; each row's steps pass on a fresh isolated copy at 1440 and 390 px, axe 0; the new check passes twice and fails on main; standard time 4 h (P-1111). Stop after 3 tries on any step and report the refused text word for word on the PR.
