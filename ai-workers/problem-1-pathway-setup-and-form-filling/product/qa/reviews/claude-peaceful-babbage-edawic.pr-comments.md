# PR comments for the AS-1c PR (branch claude/peaceful-babbage-edawic, stacked on #4747), for Lead 17 to post

Cloud lane, 4 Dec. GitHub GraphQL is refused here (403) and the brief forbids `gh api`, so the lines are here. The PR opener bot opens the draft from `claude-peaceful-babbage-edawic.pr-body.md` (base: `claude/pensive-ride-1gablz`, i.e. #4747; Depends-On: #4747). Post each line as its own comment, in order.

1. Reviewer line (round 2, screen-reviewer in a fresh context; diff 82e9e27d1..6c0539312390b6623ec37023a7b67b6baa9339ba; 0 Important; `product/screens/AS-1c/review.md`). It names the reviewed code head; the commit after it adds records only (review.md, the PR body, this file):

Reviewer: Approve 6c0539312390b6623ec37023a7b67b6baa9339ba

2. Evidence line:

AS-1c part 1, 4 Dec, runtime lane (isolated copies only, live AI off, US$0): check_as1c_express_entry_cited 14/14, check_as1s_scores 34/34, check_as1m_eligibility_move 52/52 (run by the reviewer), exit 0. Walks: j_106 (:4476) 4/10 and j_107 (:4477) 22/23, equal to #4747's baseline. j_107 W2 and W3 pass for all five streams. j_106 W1-W3 wait on the cited grids and the door (screens/AS-1c/questions.md Q1-Q4). graph --check exit 0; count-any 413 = base; tsc web exit 0.

3. Question for the tech lead: the Express Entry grids cannot be written in AS-1g/AS-1s's grid language. CRS's "with spouse" columns, caps shared across factors and between principal and spouse, and "CLB 9+ on all four" with a second fact all need it extended, and CRS changed on 3 Nov 2026 (the Labour Market Integration factor). Recommendation: one engine part AS-1x first (about 300 lines), then AS-1c stays one data PR. Also a browser read of three IRCC pages for word-for-word quotes (the cloud fetch tool condenses rows), and the FSW education (ECA) page. Details and the door question (Q4, open from #4747): product/screens/AS-1c/questions.md.

4. Hand-over line:

Hand-over: AS-1c part 1 on claude/peaceful-babbage-edawic (stacked on #4747), code head 6c0539312390b6623ec37023a7b67b6baa9339ba. State: below-pass-mark → Not eligible built (Lead 17), 14/14, walks equal to the baseline, review round 2 Approve. The cited grids are not built: waiting on Q1-Q4. Next step: the bot opens the draft, Lead 17 posts lines 1-3 and answers Q1-Q4; then AS-1x, or this lane, builds the grids.
