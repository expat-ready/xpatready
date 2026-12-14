# PR comments for expat-ready/xpatready#7058 (SA1B-VALIDITY, branch claude/runtime-validity): the Lead acts on these

The lane hook refuses a lane posting a gate line, marking a PR ready or labelling it (P-911). The Hand-over line is posted (comment 7691378201).

**Round lines (none posted by the lanes):**
1. `Reviewer: Changes f35ca87ea213e6ddd7abfdbe9884adf8fb01622f` (round 1: 2 Important, 3 Nit).
2. `Breaker: Changes` on round 1 (schema: I1-I4 Important, 7 Nit), then `Breaker: Approve 5e3d92e3885042a62cba983359d3554648fb87d2`.
3. `Reviewer: Changes 5e3d92e3885042a62cba983359d3554648fb87d2` (round 2: finding 6 Important, finding 7 Nit).
4. `Reviewer: Approve abc4015a39508105151ac2d129fbcf5c900fa333` (round 3, allowed by the founder).
5. `Reviewer: Approve 75bbf158f00f0704c20468c2071a4a825b98fa18` (round 4, diff only, abc4015a39..75bbf158f0: a clean merge of main plus two comment-only `utc-day:` reasons for the LR-138 check; 0 Important, 2 Nit).
6. Every commit from 75bbf158f0 to the head is a record only: this file, the PR body and the review files. The app code at the head equals 75bbf158f0, so line 5's verdict holds for the head.

**Left for the Lead, in order:**
1. `Lead allows round 4:` (REVIEW.md §6). Round 4 was needed only because the LR-138 utc-day check refused two lines this PR added; the fix is comment-only.
2. The migration read (P-601, P-823): `prisma/migrations/20261213160000_shared__sa1b_validity/migration.sql` and its `rollback.sql`. It is additive: two nullable columns (`document_type.expiry_reference` and `filing.target_filing_on`) and two checks. Then `Lead read the diff: <head>`.
3. `Reviewer: Approve <full head sha>` on the head. ready-opener then marks the draft ready.
4. The proposed rows under "Rows for the Lead" in the PR body: ASSUMPTIONS C13, compliance-trace IRCC-P3-12, the focus-list line for R1.70, and the backlog size correction.
