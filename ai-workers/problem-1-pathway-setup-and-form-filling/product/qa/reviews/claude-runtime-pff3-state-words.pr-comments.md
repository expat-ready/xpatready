<!-- PF-F3 part 6 (branch claude/runtime-pff3-state-words): lines for Lead 17 to post on the PR, in order, each its own comment. The cloud lane cannot open or comment on a PR (GraphQL 403). Open the PR as a draft from qa/reviews/claude-runtime-pff3-state-words.pr-body.md (title on its first line). -->

1. Reviewer: Changes 6c590999d8a66e151bc07db36193001edd83cbd1

2. Round 2 approved the code at 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8 (reviewer Approve; breaker Approve on 6c590999d, and the round-2 diff only narrows the route's permission). Every later commit is records only (product/screens/PF-F3f/, product/qa/reviews/). Check `git diff 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8..<PR head> --stat` shows only those, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Then mark ready and add the label `review: approved`.

Hand-over (4 Dec, Lead 17's runtime lane): PF-F3 part 6 built, round 2 Approve on 3bdb15db1; check_pff3_state 17/17, the touched files' suites green, typecheck no new errors; next step: Lead 17 opens the PR from the body file, posts lines 1-2, ready, label; questions 1-4 in the body (the client route on CS-D1's row first); head = this commit (see git log).
