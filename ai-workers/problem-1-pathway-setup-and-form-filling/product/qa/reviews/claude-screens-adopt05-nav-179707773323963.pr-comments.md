# PR #6634 (ADOPT-05): steps for the Lead (P-911)

Post this gate line on #6634, alone on its line (the lane hook refuses gate lines from a lane):

Reviewer: Approve d309be3d19a6eb7d493613d37a6d77f4f0cb94fb

Round 2 (diff since 1df9d96c48) by the screen-reviewer: I1 fixed in 3445b79c0e (bk384 34/34 on its own isolated copy), I2 fixed in the PR body; 0 Important, 0 Nit. Record: product/screens/adopt-05-nav-shell/review.md. Round 1 was "Reviewer: Changes 1df9d96c48c80071cf2e71d7d1d51d7ce55b39ae" (issuecomment-7651877150). Head d309be3d19 adds only the reviewer's record files on top of 32b1ffab6b; every commit after d309be3d19 touches only this comments file (check: `git diff --stat d309be3d19 origin/claude/screens-adopt05-nav-179707773323963`), so the reviewer's Approve carries to the PR's head: post the line with the PR's head SHA if the label guard needs it.

Then mark #6634 ready and add the label "review: approved" (the lane may not, P-911). Breaker not run: no money, schema or permission change and no new screen (reason in the PR body).
