<!-- OPENER-ROOT-BODY (branch claude/serene-ride-6ppsom): lines for the founder or the Lead to post on the PR, in order. The PR touches .github/ and guard scripts (gate files): the founder merges by hand. -->

1. The fresh reviewer approved code commit 0dc4976dd1c4160f6ce4348e06a5687cf5ec9d44 with 0 Important, 2 Nits and 0 Pre-existing (qa/reviews/claude-serene-ride-6ppsom.review.md). The Nits are left as they are: both only change the wording of a skip line, and nothing opens either way. Every commit after it is records only. Check that `git diff 0dc4976dd1c4160f6ce4348e06a5687cf5ec9d44..<PR head> --stat` shows only product/qa/reviews/claude-serene-ride-6ppsom.*, then post:

Reviewer: Approve <the PR's full head SHA>

(Reviewer's own line, on the code commit: Reviewer: Approve 0dc4976dd1c4160f6ce4348e06a5687cf5ec9d44)

2. Mark PR #5904 ready (a lane's ready call is refused by hook P-911; the ready opener never readies gate files), so the full `ci` runs; the founder merges it (gate files: `.github/`, guard scripts).
