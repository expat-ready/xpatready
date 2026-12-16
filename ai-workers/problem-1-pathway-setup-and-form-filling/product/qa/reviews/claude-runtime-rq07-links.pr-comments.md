# PR comments for expat-ready/xpatready#6636 (RQ-07 part 1, branch claude/runtime-rq07-links): the Lead acts on these

The lane hook refuses a lane marking a PR ready or labelling it (P-911), so these are left for the Lead.

**Round lines (already posted as PR comments; the hook allows comments):**
1. `Reviewer: Changes 885d972ecc45ec1e830f949149e1e771a91c89c8` (round 1: reviewer Changes, 2 Important and 3 Nit; breaker Changes, 1 Major and 2 Minor; answered in the PR body file, "Review round 1").
2. `Reviewer: Approve 23763368cba74d18164d1073247c1f7ea5775338` (round 2, diff 885d972ecc..711847f269: reviewer Approve with 2 Nits, breaker Approve. The reviewer confirmed that 711847f269..23763368cb is records only). Staged in `claude-runtime-rq07-links.approve` (P-964); the commit that adds it, and this file, is records only on top of 23763368cb.

**Ready for label:** the head adds only files under `product/qa/reviews/` on top of the approved 23763368cb (`git diff 23763368cb..HEAD --stat`).

**Left for the Lead, in order:**
1. The migration read (P-601, the brief's Done when): `prisma/migrations/20261212160000_shared__rq07_case_links/migration.sql` and its `rollback.sql`. It is additive: one new table, two trigger functions, PF-12's wall, and REVOKE DELETE, TRUNCATE FROM xr_data.
2. `ready` (the full check runs once), then the `review: approved` label.
3. Questions 1-3 in the PR body: the `.mergify.yml` line and slot for `case-links.prisma`; who ends a link (D9 Q133); queue after RQ-04 #6563.
