Comments to post on the PR once it is open, in this order (the review-rounds record, P-293):

1. Reviewer: Changes 6cf528953b702c48beae2431b0e69777dbd9de74
2. Reviewer: Approve 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf

Not yet posted, owed: an Approve line on the current head (3fc0db229a and the commit that adds this file are records-only since 6f07a2e5). Round 3 needs "Lead allows round 3:" or a fresh reviewer's whole-head review posted as "Fresh reviewer: <verdict> <full head SHA>" (REVIEW.md §6).

Hand-over (4 Dec, new account, Lead 17): opening the PR from this session was refused ("gh pr create": GitHub GraphQL is not available from Claude Code sessions, HTTP 403; the brief forbids gh api). Body pr-body-check.py exit 0. Next step: the Lead opens the draft PR from claude-screens-pf121-advanced.pr-body.md, posts lines 1–2 above, then a fresh reviewer on the head, its line, gh pr ready, the review: approved label. Code unchanged since the round 2 Approve.

3. Fresh reviewer: Approve 1341a74111c29329d08038aee2a2d4e7a6d4478b
   (whole head against origin/main; 0 Important, 3 Nit; row pack 35/35 exit 0 twice on isolated copies; web tsc 0; api tsc ran out of memory here at 12 GB, the changed api file and the pack type-checked clean through a narrowed config, so CI's types job confirms the rest; eslint 0; graph 0; journey 9/10. Review: screens/pf-121/review-fresh.md. The commit that adds this line and the review is records-only.)

4. Reviewer: Approve 4adf3a2e09d0c80cdb5c664b90bbb1185e667939
   (diff-only re-read after the merge of origin/main, Lead 21's P-270 exception for #5005's 24-part pr-suites: a pure merge, no conflict; the PR's own lines unchanged against the new main; main's changes in imported files additive; web tsc exit 0 on the merged tree; 0 Important, Nits 1–3 stand. The commit adding this line is records-only.)

5. Reviewer: Approve 556e0164dec479d331cd69d44770b541bb70c247
   (diff-only re-read since 4adf3a2e09: 3de2b1351f records only; 556e0164de changes the pack's usage line to the guard's form, run-suites.sh line 407, the cause of pr-suites part 5's FAIL; run-suites.sh --only check_pf121_switches_browser.ts PASS 35/35 exit 0, here and by the reviewer; 0 Important, Nits 1–3 stand. The commit adding this line is records-only.)
