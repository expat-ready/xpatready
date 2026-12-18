# Brief CL-G: bug cluster G, Date, time and phone formatting (cloud builder; Opus 5.5 medium; US$0; Lead 19, 18 Dec 15:3x IST)

Founder decisions (typed to Founder desk 6, 16:1x IST, AskUserQuestion, all "Recommended"): P-1114 (bug bar: cluster G is "before Film 1"; one PR per cluster; rows labelled, never deleted), P-1113 (lanes for the before-Film-1 clusters as slots free), P-1111 (standard times). Source: `reports/2026-12-18-bug-clusters.md` (cluster G) and each row's full text in `qa/BUGS.md` on origin/main. Area: screens; `/next screens CL-G`.

**Root cause:** There is no single formatter in the firm's time zone: `toLocaleString()` and local helpers each format their own way.
**Rows:** QA-407, QA-1365, QA-922, QA-613, QA-1310, QA-311, QA-330, QA-1129. (QA-407 was in BB-A, merged in #7693: if the retest closes it, drop it.)
**Files:** a new `web/src/lib/format.ts` (date, time, date-time and phone in the firm's time zone, LR-138's ymdToday for days), then `sales/time.ts`, `team-page.tsx`, `acceptances-page.tsx`, `readiness.ts`, `out-of-date.ts` and the review pages the rows name.
**Start now.** Stay out of `runtime/cases.tsx` (serial chain). If a row's file is held by another open PR, leave that call for a follow-up line.

**Duplicate check first:** search open PRs and branches for every row id and file above; report an overlap as a "Question for the tech lead" PR comment.
**Do:** one PR, branch `claude/bug-cluster-g-one-formatter`. Fix the root cause once (shared code), then each row through it. New check `tests/check_cluster_g_one_formatter.ts` (browser, both widths) with one line per row.
**Rules (every PR):** one cluster = one PR (P-1114). Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh Opus reviewer gives "Reviewer: Approve <full head sha>"; breaker no. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557). Questions as "Question for the tech lead" PR comments. The PR body lists "Fixes QA-…" for every row it closes, so the qa retest lane retests them. Start only while fewer than 8 PRs are approved and unmerged (P-1113), or when the desk starts you.
**Done when:** CI is green on the head; a reviewer Approve is on the head; each row's steps pass on a fresh isolated copy at 1440 and 390 px, axe 0; the new check passes twice and fails on main; standard time 6 h (P-1111). Stop after 3 tries on any step and report the refused text word for word on the PR.
