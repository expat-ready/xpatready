<!-- FO-8-f1 (branch claude/youthful-cannon-mbwhwb): lines for the qa PR opener, Lead 33 or the Founder desk to post, each as its own PR comment, in this order. The cloud lane cannot comment before the PR exists. -->

0. First, PR #5309's title: the opener took it from the branch's first commit ("records: FO-8-f1 PR body for the qa PR opener"). Set it to the body file's first line, `runtime: FO-8-f1 — "Open a case?" refuses a principal that is not the offer's (422, nothing opened)`, so the PR is not routed as records. The lane's PATCH was refused, so it did not change the title.

1. Review round 1 (on 3cc759c803bb20b9036b17d9b8e0b9bbeb1a743b): the reviewer said Changes (1 Important, 2 Nits) and the breaker said Approve. The worse of the two counts:

Reviewer: Changes 3cc759c803bb20b9036b17d9b8e0b9bbeb1a743b

2. Review round 2 (diff 3cc759c80..cedfd93c1): the reviewer approved the code commit cedfd93c195613ffaa53922fa55c70a5c2871a82, and the breaker had no Blocker or Major. Every commit after cedfd93c1 is records only (product/qa/reviews/claude-youthful-cannon-mbwhwb.pr-body.md and this file). Check that `git diff cedfd93c195613ffaa53922fa55c70a5c2871a82..<PR head> --stat` shows only those two files, then post this line with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Question for the tech lead: outside production, the persona route POST /api/runtime/cases (x-actor) with an offer client's clientId still opens a case with any principal, writes no case.opened and uses up the offer. Recommendation: a small follow-up row that refuses that clientId on the route while the offer is OPEN (409, pointing to open-case).

4. Question for the tech lead: when a client's name is under 2 characters, the offer takes the principal from the body, but the screen sends none, so the click gets 400 and there's no way forward. Recommendation: keep the API as it is and add a principal field to the offer card for that case only (a screens row).

5. Question for the tech lead: an unknown key nested in principal is dropped, not refused (this was already so before FO-8-f1, and the contract is shared). Recommendation: put `.strict()` on NewCase.principal in contracts/runtime.ts as a separate row.

Results on cedfd93c1: check_fo8_prospect_won.ts 48/48 twice, each on its own fresh isolated copy; graph.mjs --check exit 0; count-any 413 at base 413. pr-suites runs on GitHub the 719 suites that --changed selected. Then: ready, label `review: approved`.
