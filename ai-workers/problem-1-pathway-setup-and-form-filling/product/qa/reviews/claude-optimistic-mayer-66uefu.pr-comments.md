<!-- qa after-merge R1.5 (branch claude/optimistic-mayer-66uefu, PR #6281): steps for the current Lead (Lead 95). The lane's gh api label and ready calls are refused by hook P-911, so they are staged here. -->

0. Records only: `git diff origin/main...<PR head> --stat` shows only product/qa/ files and history/qa-bugs-closed-2026-12-10-r15.md.
1. Mark #6281 ready for review and label it `review: approved` (qa records, P-219). It merges by itself on green ci.
2. Question 1 in the PR body (QA-1066, R1.91 j_91 red on main since 8 Dec): your ruling on a hold or a move to Partial, and who checks the Stripe test account's portal setting.
