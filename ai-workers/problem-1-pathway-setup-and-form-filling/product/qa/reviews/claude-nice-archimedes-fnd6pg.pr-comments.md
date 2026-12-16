<!-- Track C3, clean-up stage 3 (branch claude/nice-archimedes-fnd6pg): lines for the qa PR opener, the current Lead or the Founder desk to post, each as its own PR comment, in this order. A lane's gh writes are refused. Pushed only after the Lead's "hold lifted" (P-936 hold from 12:08 IST, 7 Dec). -->

1. Review round 1 (on d98e61ebf6e58b8d1900a0a83d1015ec85901174): a fresh reviewer approved, 0 Important, 2 Nits, 0 Pre-existing (`qa/reviews/claude-nice-archimedes-fnd6pg.review.md`).
   * Nit 1 (PATHS-MOVED says "four tests" read c1-v3; it is at least six): kept as it is, so the approved head stays the head. The row's point (c1-v3 stays) is right; the next PATHS-MOVED row can correct the count.
   * Nit 2 (records name c1-v1/c1-v2): records keep their facts (P-188); no change.
   Every commit after d98e61ebf is records only (`product/qa/reviews/claude-nice-archimedes-fnd6pg.*`). Check that `git diff d98e61ebf6e58b8d1900a0a83d1015ec85901174..<PR head> --stat` shows only those files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Gate file: the PR edits `.claude/skills/qa/SKILL.md` (one sentence), so it stays a draft and the founder merges it.
