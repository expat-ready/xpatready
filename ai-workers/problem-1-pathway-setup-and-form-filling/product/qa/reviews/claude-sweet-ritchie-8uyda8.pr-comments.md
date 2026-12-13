<!-- IR-4 follow-up (branch claude/sweet-ritchie-8uyda8, PR #6518): steps for the tech lead or the Founder desk. A lane's REST call to add a label is refused by hook P-911, so the request is staged here. -->

1. Already on the PR (comment 7642849611): `Reviewer: Approve 332448cb403e58955879d230de62500ef374b373`, round 2's Opus reviewer approving after its diff-only re-review of round 1's fix (F-1). Every later commit is records only: this file. Check that `git diff 332448cb403e58955879d230de62500ef374b373..<PR head> --stat` shows only `product/qa/reviews/claude-sweet-ritchie-8uyda8.pr-comments.md`, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

2. Add `review: approved` to #6518. No gate file, no migration, no money, no permissions; the ready opener has already marked it ready.
