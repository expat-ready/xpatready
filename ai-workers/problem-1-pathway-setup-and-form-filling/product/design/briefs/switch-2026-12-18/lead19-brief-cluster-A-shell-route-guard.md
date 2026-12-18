# Brief CL-A: bug cluster A, Shell route guard (cloud builder; Opus 5.5 medium; US$0; Lead 19, 18 Dec 15:3x IST)

Founder decisions (typed to Founder desk 6, 16:1x IST, AskUserQuestion, all "Recommended"): P-1114 (bug bar: cluster A is "before Film 1"; one PR per cluster; rows labelled, never deleted), P-1113 (lanes for the before-Film-1 clusters as slots free), P-1111 (standard times). Source: `reports/2026-12-18-bug-clusters.md` (cluster A) and each row's full text in `qa/BUGS.md` on origin/main. Area: screens; `/next screens CL-A`.

**Root cause:** App.tsx still mounts the old demo frame and the simulated-person picker with no real session check, so signed-out or wrong-role addresses open firm pages, and signing out lands on an error.
**Rows:** QA-1345, QA-1330, QA-1351; and QA-1340, QA-1341 only if the qa retest lane (QA-RETEST-1218, first round ~18:00 IST) re-opens them; QA-1342 is #7630's (https://github.com/expat-ready/xpatready/pull/7630), not yours.
**Files:** `web/src/App.tsx` (route guard), `web/src/lib/api.ts`.
**Start after** the QA-RETEST-1218 first round posts (so the scope is the rows still open). Build the guard in a new file first; wire it into `App.tsx` last. UI-9 (branch `claude/ui-shell-c-ui9-case-tabs`) also wires `App.tsx` case routes: touch only the guard lines, and rebase on conflict.

**Duplicate check first:** search open PRs and branches for every row id and file above; report an overlap as a "Question for the tech lead" PR comment.
**Do:** one PR, branch `claude/bug-cluster-a-shell-route-guard`. Fix the root cause once (shared code), then each row through it. New check `tests/check_cluster_a_shell_route_guard.ts` (browser, both widths) with one line per row.
**Rules (every PR):** one cluster = one PR (P-1114). Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh Opus reviewer gives "Reviewer: Approve <full head sha>"; **breaker yes (sign-in and permissions)**. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557). Questions as "Question for the tech lead" PR comments. The PR body lists "Fixes QA-…" for every row it closes, so the qa retest lane retests them. Start only while fewer than 8 PRs are approved and unmerged (P-1113), or when the desk starts you.
**Done when:** CI is green on the head; a reviewer Approve is on the head; the breaker has no open Must; each row's steps pass on a fresh isolated copy at 1440 and 390 px, axe 0; the new check passes twice and fails on main; standard time 6 h (P-1111). Stop after 3 tries on any step and report the refused text word for word on the PR.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.
