# PR comments for expat-ready/xpatready#7058 (SA1B-VALIDITY, branch claude/runtime-validity): the Lead acts on these

The lane hook refuses a lane posting a gate line, marking a PR ready or labelling it (P-911). The Hand-over line is posted (comment 7691378201).

**Round lines (none posted by the lanes):**
1. `Reviewer: Changes f35ca87ea213e6ddd7abfdbe9884adf8fb01622f` (round 1: 2 Important, 3 Nit).
2. `Breaker: Changes` on round 1 (schema: I1-I4 Important, 7 Nit), then `Breaker: Approve 5e3d92e3885042a62cba983359d3554648fb87d2`.
3. `Reviewer: Changes 5e3d92e3885042a62cba983359d3554648fb87d2` (round 2: finding 6 Important, finding 7 Nit).
4. `Reviewer: Approve abc4015a39508105151ac2d129fbcf5c900fa333` (round 3, allowed by the founder).
5. `Reviewer: Approve 75bbf158f00f0704c20468c2071a4a825b98fa18` (round 4, diff only, abc4015a39..75bbf158f0: a clean merge of main plus two comment-only `utc-day:` reasons for the LR-138 check; 0 Important, 2 Nit).
6. `Reviewer: Approve 4ea8e784d19bb7da7b2007c953460a193b583330` (round 5, diff only, 75bbf158f0..4ea8e784d1: a merge of main, plus the migration re-dated to 20261214170000 as the tech lead asked in comment 7707004598; 1 Important (fixed at the head), 1 Nit).
7. After 4ea8e784d1: records (this file, the PR body, the review files) and one merge of main, ed8c7e708f (18 commits, no conflict, no migration). This row's files at the head equal 4ea8e784d1; every other file equals main at ea474b1c44.
8. `Reviewer: Approve d09c283949df51c2681226f050d1ae9d82ed5aaf` (round 6, diff only, 4ea8e784d1..d09c283949: the merge of main and records; 0 Important, 1 Nit (this file's stale line, fixed in the next commit)). The head's verdict is staged as `qa/reviews/claude-runtime-validity.approve` (reviewer-gate path 2).

**Left for the Lead, in order** (the tech lead read the migration on 070c3a6b3e: no schema objection; the folder is renamed since, and its body is unchanged):
1. `Lead allows round 5:` and round 6 (REVIEW.md §6), as comment 7707004598 offers. It also covers round 4, the comment-only LR-138 fix; round 6 is the diff-only review of the second merge of main.
2. `Lead read the diff: <head>` on the head (`prisma/migrations/20261214170000_shared__sa1b_validity/`).
3. `Reviewer: Approve <full head sha>` on the head. ready-opener then marks the draft ready.
4. The proposed rows under "Rows for the Lead" in the PR body: ASSUMPTIONS C13, compliance-trace IRCC-P3-12, the focus-list line for R1.70, and the backlog size correction.
