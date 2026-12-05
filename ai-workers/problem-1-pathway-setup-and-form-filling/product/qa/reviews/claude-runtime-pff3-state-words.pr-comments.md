<!-- PF-F3 part 6 (branch claude/runtime-pff3-state-words): lines for Lead 17 to post on the PR, in order, each its own comment. The cloud lane cannot open or comment on a PR (GraphQL 403). Open the PR as a draft from qa/reviews/claude-runtime-pff3-state-words.pr-body.md (title on its first line). -->

1. Reviewer: Changes 6c590999d8a66e151bc07db36193001edd83cbd1

2. Round 2 approved the code at 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8 (reviewer Approve; breaker Approve on 6c590999d, and the round-2 diff only narrows the route's permission). Every later commit is records only (product/screens/PF-F3f/, product/qa/reviews/). Check `git diff 3bdb15db129b1f98927e8ef3dd0bda6c88155cb8..<PR head> --stat` shows only those, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Then mark ready and add the label `review: approved`.

Hand-over (4 Dec, Lead 17's runtime lane): PF-F3 part 6 built, round 2 Approve on 3bdb15db1; check_pff3_state 17/17, the touched files' suites green, typecheck no new errors; next step: Lead 17 opens the PR from the body file, posts lines 1-2, ready, label; questions 1-4 in the body (the client route on CS-D1's row first); head = this commit (see git log).

---
Round 3 (4 Dec, after Lead 18's comment on #4952: a strict zod query parse, PF-28). Diff-only review of c30e769e14a876d57e3234468848d9abfe5c729a..6d37120119054fe9c7ea10630df5816d5872408f: Approve, 0 Important, 1 Nit (cosmetic, left). check_pff3_state 21/21; check_pf28_inputs 51/51 on an isolated copy of the branch (0 inputs without a zod parse); check_pff2_uploads 52/52, check_pf1_module_routes 28/28, check_pf21w_routes 83/83, check_aud3_access 67/67; typecheck no new errors. Every commit after 6d3712011 is records only (product/screens/PF-F3f/review.md, product/qa/reviews/); check `git diff 6d37120119054fe9c7ea10630df5816d5872408f..<PR head> --stat`, then post with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

Hand-over (4 Dec, runtime lane): PF-28 query parse fixed and approved on 6d3712011; next step: Lead 18 posts the Reviewer line above, then the label (the PR keeps its earlier ready state); head = this commit (see git log).
