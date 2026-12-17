# PR #6634 (ADOPT-05): steps for the Lead (P-911)

Post this gate line on #6634, alone on its line (the lane hook refuses gate lines from a lane):

Reviewer: Approve d309be3d19a6eb7d493613d37a6d77f4f0cb94fb

Round 2 (diff since 1df9d96c48) by the screen-reviewer: I1 fixed in 3445b79c0e (bk384 34/34 on its own isolated copy), I2 fixed in the PR body; 0 Important, 0 Nit. Record: product/screens/adopt-05-nav-shell/review.md. Round 1 was "Reviewer: Changes 1df9d96c48c80071cf2e71d7d1d51d7ce55b39ae" (issuecomment-7651877150). Head d309be3d19 adds only the reviewer's record files on top of 32b1ffab6b; every commit after d309be3d19 touches only this comments file (check: `git diff --stat d309be3d19 origin/claude/screens-adopt05-nav-179707773323963`), so the reviewer's Approve carries to the PR's head: post the line with the PR's head SHA if the label guard needs it.

Then mark #6634 ready and add the label "review: approved" (the lane may not, P-911). Breaker not run: no money, schema or permission change and no new screen (reason in the PR body).

## Round 3 (CI `types` fix, 56fd02208a)

CI `types` failed on 365892e7e7 (3 new TS2835: nav-config's relative imports lacked an extension under the api's nodenext). Fixed in 56fd02208a (`.ts` on three imports, as header-identity.ts and today-bookings.ts do); local typecheck.mjs PASS, web tsc exit 0. The screen-reviewer read only the diff since d309be3d19: 0 Important, 0 Nit, Approve, pending your round-3 allowance (REVIEW.md §6). Record: product/screens/adopt-05-nav-shell/review.md, "Round 3 (types fix)".

Steps for the Lead:
1. Post `Lead allows round 3: <reason>` on #6634 (or choose a fresh reviewer, REVIEW.md §6).
2. Then post, alone on its line: `Reviewer: Approve 56fd02208ae8d43203ce1d1eb9b97394fcae2dce`. Every commit after 56fd02208a touches only this comments file and review.md (check: `git diff --stat 56fd02208a origin/claude/screens-adopt05-nav-179707773323963`), so it covers the PR's head; post it with the head SHA if the label guard needs it.
3. Re-add the label "review: approved" if the push dropped it.

### Round 3: allowed, gate line staged

The Lead allowed round 3 (issuecomment-7653632762), so the screen-reviewer's round-3 Approve counts (review.md, "Round 3 (types fix)": 0 Important, 0 Nit). Gate line for the Lead to post, alone on its line, with the PR's head SHA:

Reviewer: Approve <PR head SHA>

The reviewer approved the code at 56fd02208ae8d43203ce1d1eb9b97394fcae2dce; every commit after it touches only this comments file and review.md (check: `git diff --stat 56fd02208a origin/claude/screens-adopt05-nav-179707773323963`). Then the label "review: approved".
