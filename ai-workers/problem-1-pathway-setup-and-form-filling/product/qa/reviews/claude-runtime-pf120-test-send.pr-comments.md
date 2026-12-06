# PR #5446 lines for the Lead to post (runtime lane on the Mac, new account, 6 Dec 22:1x IST)

The PR's code head is 3633d971aa8c1fa30c93182b6c6e3d3c52d42e80. The commit on top of it is records only (`qa/reviews/`: this file, the PR body file, round 3 in `review-r2.md`); name the new head in the Reviewer line if the gate needs the exact head.

## Line 1 (post as is)
Reviewer: Approve 3633d971aa8c1fa30c93182b6c6e3d3c52d42e80

## Line 2 (post as is)
Breaker: Approve b99ac9f5866a06eeeb0e305f3a4c029441a33fbd (round 2, `break-r2.md`: 0 Major, 2 Minor, both fixed in 3633d97 with fail cases, which the reviewer's round 3 checked).

## Condition (from the reviewer)
Mark ready and label only when `ci` is green on the head. The full `run-suites.sh --changed` selection (176 suites) was not run on the Mac: the sandbox refuses tsx's CLI socket. Local results on 3633d97: check_pf120_templates 38/0, check_pf19r_every_sender 23/0, typecheck.mjs no new errors; check_bypass_uses 52/0 on b99ac9f.
