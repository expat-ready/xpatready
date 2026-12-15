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
8. `Reviewer: Approve d09c283949df51c2681226f050d1ae9d82ed5aaf` (round 6, diff only, 4ea8e784d1..d09c283949: the merge of main and records; 0 Important, 1 Nit (this file's stale line, fixed in the next commit)).
9. A fresh reviewer approved 009f130bff (round 7 in the other run's count; records only), staged in bb8ede9767.
10. `Reviewer: Approve 4244e70df9919ee7b7ae9f1df05aeee7e66928f7` (round 7, diff only, bb8ede9767..4244e70df9, done on the tech lead's comment 7709526493). This is the CS-W3/CS-W4 census fix: `document-validity` is on CS-W3's PROVEN list with its proof, and the firm-wall test is added. 0 Important, 1 Nit: Nit 14, optional, says the new test cannot tell the walls' 404 from Runtime.reach's. It is staged in `qa/reviews/claude-runtime-validity.approve`. Every commit after 4244e70df9 is a record only.
11. `Reviewer: Approve 161c9f5fb84430cc792d270fd25a6bb2788ee6b3` (round 8, diff only, 739b168b50..161c9f5fb8, done on the tech lead's comment 7712825316). This is the merge of main (29d5da58ed) for #7107's conflict in CS-W3's PROVEN list: both entries are kept, PROVEN 68, census 81. 0 Important, 0 Nit. It is staged in `qa/reviews/claude-runtime-validity.approve`. Every commit after 161c9f5fb8 is a record only.
12. `Reviewer: Approve 3591c2d9fffa37b03fe67d3d176a21b54f39294d` (round 9, diff only, a80637d553..3591c2d9ff, done on the tech lead's comment 7715651963). It covers the merge of main (no conflict) and the re-date to 20261214210000; migration.sql is byte-identical. 0 Important, 0 Nit. It is staged in `qa/reviews/claude-runtime-validity.approve`. Every commit after 3591c2d9ff is a record only.

**Left for the Lead, in order** (the tech lead read the migration on 070c3a6b3e: no schema objection; the folder is renamed since, and its body is unchanged):
1. `Lead allows round 9:` (REVIEW.md §6) for the re-date (round 8 was allowed in comment 7713630614) (round 5 was allowed in comment 7707619963).
2. `Lead read the diff: <head>` on the head (`prisma/migrations/20261214210000_shared__sa1b_validity/`, re-dated after round 8).
3. `Reviewer: Approve <full head sha>` on the head. ready-opener then marks the draft ready.
4. The proposed rows under "Rows for the Lead" in the PR body: ASSUMPTIONS C13, compliance-trace IRCC-P3-12, the focus-list line for R1.70, and the backlog size correction.
