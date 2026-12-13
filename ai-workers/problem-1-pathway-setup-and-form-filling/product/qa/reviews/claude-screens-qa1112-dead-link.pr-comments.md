# PR #6880 (QA1112-DEAD-LINK, a signing link that no longer works says why and what to do next): lines for the Lead to post (P-911)

Reviewer: Changes 03509b8dc15bfd83a8657a2ec915ddbd567124c6

Reviewer: Approve fff845e0596f352178599d2eacce2674b564cc53

## For the Lead
* Please refresh the PR body from `qa/reviews/claude-screens-qa1112-dead-link.pr-body.md` (a lane cannot PATCH it; P-911). The body on GitHub is round 1's.
* Round 1 (03509b8dc1): reviewer Changes (I1, a race in the check's live-link step, 1 run in 4), breaker Changes (M1, an expired Pay-step link told a signed client to ask for a new link). Both fixed in 46587be7d0 with fail-first steps; check 38/38 three runs; round 1's wording 32/38. Nits 1-3 and breaker m1 fixed; pre-existing 1 (DECLINED says the reply line twice, as on main) left for a later row.
* Round 2 (diff 03509b8dc1..fff845e059): reviewer Approve (check 38/38 x3 on its own copy, mutation 32/38 confirmed; `screens/qa-1112/review.md`), breaker Approve (M1 re-probed, including a real Pay click answered 409 LINK_EXPIRED; `break-report.md`). The worse of the two: Approve.
* Commits after fff845e059 are records only (`screens/qa-1112/review.md`, `break-report.md`, this file); no app or test file changed.
* Kept, with a reason: the reviewer's nit R2-1 and the breaker's m2 (the same point): "the most recent email that sent you this link" can read as the email with the broken link. Not a dead end (the next sentence says to reply and ask for a new link); changing it would open round 3. Recommendation: qa re-scores PL-13 and, if it reads wrong to a person, logs a Minor for "the most recent email with a signing link".
* The Approve line above was posted by the lane (issuecomment-7676504915). Ready and the label were refused to the lane by P-911 ("`repos/expat-ready/xpatready/issues/6880/labels` is not one of the two allowed paths"; the same for `pulls/6880/ccr/ready_for_review`). Please: refresh the PR body from `qa/reviews/claude-screens-qa1112-dead-link.pr-body.md`, mark #6880 ready, and add the label "review: approved".
