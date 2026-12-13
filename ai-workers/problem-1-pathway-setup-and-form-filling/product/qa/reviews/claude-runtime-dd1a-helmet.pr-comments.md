<!-- DD-1a (branch claude/runtime-dd1a-helmet, PR #6514): lines for the qa PR opener, Lead 4 or the Founder desk to post, each as its own PR comment, in this order. A lane's gate lines are refused by hook P-911, so they are staged here. -->

1. Review round 1, on 62f0e5b0fbf1b74fe27573757a6bcbafb6623c1a: **Changes**, with 2 Important and 1 Nit (qa/reviews/claude-runtime-dd1a-helmet.review.md). All three are fixed in 5d2ef09947, each with a case that failed first (24 passed, 4 failed before the fix; 28/0 after). Post:

Reviewer: Changes 62f0e5b0fbf1b74fe27573757a6bcbafb6623c1a

2. Review round 2, diff only, on ea20ff492618de5bd599887cca8a4d599cbc3d50 (P-277): **Approve**, with 0 Important, 0 Nit and 0 Pre-existing. The reviewer ran the check on its own copy (rev_dd1a :4671), 28/28, and showed that both new browser cases fail under round 1's policy. No breaker: no screen, money, permission or schema (REVIEW.md §5, not risky). Every commit after ea20ff4926 is records only (product/qa/reviews/claude-runtime-dd1a-helmet.*). Check that `git diff ea20ff492618de5bd599887cca8a4d599cbc3d50..<PR head> --stat` shows only those files, then post this with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Results at ea20ff4926: `check_dd1a_security_headers.ts` 28/28 on fresh isolated copy dd1a :4661, exit 0. Mutation (middleware removed): exit 1, 16 FAIL. Before round 1, also on fresh isolated copies, each exit 0: check_c65_documents_api 74/74, check_screen02_fix 64/64, check_fo4b_embed_browser 45/45, check_fo3st3_types_browser 56/56, check_fo3_booking 133/0, check_pf8cf_edge_address 15/0, check_pf0bp_body_errors 15/0. graph.mjs --check exit 0; count-any 413 at base 413. `run-suites.sh --changed` selects ALL (`main.ts` is shared), and pr-suites runs the rest on GitHub. Then: ready, then label `review: approved`.

4. The two questions for the tech lead are in the PR body ("Questions"): the focus-list line for DD-1a, and a hand check of blob-PDF new tabs under `object-src 'none'` in headed browsers after staging's deploy.

5. CI on 1413552b1e: parts (12), `check_as2cs_share_browser`, failed twice ("Failed to fetch", an in-page fetch of a blob: URL). Fixed in 4795764a06 with `connect-src 'self' blob:` and a case that failed first. The two rounds were used, so a **fresh reviewer read the whole head** ed3868f914b5c69b912a2114fa59686f50e2b7da (REVIEW.md §6): **Approve**, with 0 Important, 1 Nit and 0 Pre-existing. It ran 29/29 on the header check and 5 browser suites on its own copy (fr_dd1a :4672): csd5 54/54, as2cs 50/50, fo4b 45/45, fo6cs 86/86, fo5s 66/66. It also confirmed that another site can frame /book but not /cases. Post:

Fresh reviewer: Approve ed3868f914b5c69b912a2114fa59686f50e2b7da

   Answer to the Nit (`frame-src https:` is wider than BoldSign alone): kept for this PR, because a code push now would restart the full run and need a fifth review. Question for the tech lead: a small follow-up row could narrow `frame-src` to `https://boldsign.com https://*.boldsign.com`, with a unit case. My recommendation is yes, in the DD track. The `.approve` file names ed3868f914, and the commit after it changes only review files (this file, the review file and `.approve`). Then the label `review: approved`.
