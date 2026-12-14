# PR comments for expat-ready/xpatready#6741 (SA1B-KEYDATES, branch claude/runtime-sa1b-keydates): the Lead acts on these

The lane hook refuses a lane marking a PR ready, labelling it or posting a gate line (P-911), so these are left for the Lead.

**Round lines:**
1. `Reviewer: Changes 1ed18a4a1e26dd5cfa9e39f28c811b79f220cdfb` (round 1, posted: 1 Important, 2 Nit; answered in e380f6205c).
2. `Reviewer: Approve 6efd2e23a34802438578e2a768f799c5af95d45f` (round 2, posted: diff 1ed18a4a1e..6964cef25c, 0 Important; 6964cef25c..6efd2e23a3 records only).
3. `Fresh reviewer: Changes 98921e27c9eda476db7232158b05636791822c30` (not posted: the hook refuses gate lines from a lane). This was a whole-head review after CI's LR-138 fix (REVIEW.md §6), with 1 Important and 2 Nit. I1: one open status expiry per case blocks the second person's date on a family case. It is answered in 52e3f657c8..05bc85f0f7 with a migration; see the PR body's "Fresh reviewer" section.
4. `Fresh reviewer: Block 2d1527721d6390d071e0abab71e2d85e4c5f528f` (round 2, diff 98921e27c9..2d1527721d; not posted). R2-1 Important: replacing CS-DL3's trigger functions stripped CS-W4's walls (`check_pf12_walls.ts` 110/1).
5. `Breaker: Changes 05bc85f0f734762642b7c0859dbf39c67215e110` (schema; not posted). M1 Major: the migration could not run again after a rollback with kept rows. Also m1-m3 Minor.
6. `Fresh reviewer: Approve 03bb1e4e36cea083874e1cea075e20f5e2f39fd5` (round 3, diff 2d1527721d..03bb1e4e36, under "Lead allows round 3"; not posted). It found R2-1, M1 and m3 fixed at the root, with 0 Important and 2 Nit, both left as they are (PR body). Later commits change records only.

**Note on Lead 3's carry-over (05:07 UTC):** `Reviewer: Approve 98921e27c9…` was posted before the fresh reviewer's Changes on that head and before the fixes. Line 6 is now the verdict on the code; the migration changed after Lead 3's migration read of 2d1527721d (comment 7666697787).

**Left for the Lead, in order:**
1. The migration read again (P-601), at 03bb1e4e36 or later: `prisma/migrations/20261213150100_cases__sa1b_keydates_decision/migration.sql` and its `rollback.sql`. It is additive: one nullable column, a one-way check, a partial unique index, and two new trigger functions with the PF-12 walls. CS-DL3's functions are untouched. There is no foreign key, on purpose.
2. The PR title on GitHub still says "(no migration)". The body file's title now names the migration; please update the PR's title and body from `claude-runtime-sa1b-keydates.pr-body.md`.
3. Post line 6's gate line on the head, then: `ready` (it is already ready), then the `review: approved` label on that head.
4. Questions 1-5 in the PR body (5 is new: breaker m2). Lead 3 took the recommendations; the after-close watch becomes a follow-up row.

**Third merge of main (22:37 UTC, Lead's answer 7681802988):** origin/main merged cleanly in 2eeddf411b, bringing #6918 (check_demo_script's fix) and #6945. There were no conflicts.
5. Staged for the founder's 09:00 run: `Reviewer: Approve <head after 2eeddf411b>`. The head is the commit that records this merge, named in the PR comment asking for the tail read.

**Fourth merge of main (00:11 UTC 14 Dec):** merged in 5223c2e9dc. Only the pf21b "newest migration" line conflicted, and I took main's line (#6665). The census is unchanged.
6. Staged for the founder's 09:00 run: `Reviewer: Approve <head after 5223c2e9dc>`. This replaces item 5's head.
