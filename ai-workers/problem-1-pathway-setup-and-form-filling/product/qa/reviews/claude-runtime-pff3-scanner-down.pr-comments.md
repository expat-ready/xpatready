<!-- PF-F3 part 5 (branch claude/runtime-pff3-scanner-down): lines for Lead 17 to post on the PR, in order, each its own comment. The cloud lane cannot open or comment on a PR (GraphQL 403). Open the PR as a draft from qa/reviews/claude-runtime-pff3-scanner-down.pr-body.md (title on its first line). -->

1. Reviewer: Changes 99122a1757dd4aea90beca115e8763c7c2edf1dd

2. Round 2 approved the code at f76eba47abfc350a4768720a8e7a947c387384f9 (reviewer Approve, breaker Approve); every later commit is records only (product/screens/PF-F3e/, product/qa/reviews/). Check `git diff f76eba47abfc350a4768720a8e7a947c387384f9..<PR head> --stat` shows only those, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Then mark ready (the full check runs once: `ports/notifications.ts` is shared, so every suite) and add the label `review: approved`.

Hand-over (4 Dec, Lead 17's runtime lane): PF-F3 part 5 built, round 2 Approve (reviewer and breaker) on f76eba47a; check_pff3_scanner_down 27/27, part 1 and part 4 suites green, typecheck no new errors; next step: Lead 17 opens the PR from the body file, posts lines 1-2, ready, label; questions 1-6 in the body; head = this commit (see git log).
