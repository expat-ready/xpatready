# PR comments for expat-ready/xpatready#6741 (SA1B-KEYDATES, branch claude/runtime-sa1b-keydates): the Lead acts on these

The lane hook refuses a lane marking a PR ready, labelling it or posting a gate line (P-911), so these are left for the Lead.

**Round lines:**
1. `Reviewer: Changes 1ed18a4a1e26dd5cfa9e39f28c811b79f220cdfb` (round 1, posted: 1 Important, 2 Nit; answered in e380f6205c).
2. `Reviewer: Approve 6efd2e23a34802438578e2a768f799c5af95d45f` (round 2, posted: diff 1ed18a4a1e..6964cef25c, 0 Important; 6964cef25c..6efd2e23a3 records only).
3. `Fresh reviewer: Changes 98921e27c9eda476db7232158b05636791822c30` (not posted: the hook refuses gate lines from a lane). This was a whole-head review after CI's LR-138 fix (REVIEW.md §6), with 1 Important and 2 Nit. I1: one open status expiry per case blocks the second person's date on a family case. It is answered in 52e3f657c8..05bc85f0f7 with a migration; see the PR body's "Fresh reviewer" section.
4. Owed: the fresh reviewer's round 2 (diff 98921e27c9..head) and the breaker (a schema change). Their lines are added here when they report.

**Note on Lead 3's carry-over (05:07 UTC):** `Reviewer: Approve 98921e27c9…` was posted before the fresh reviewer's Changes on that head, and before the I1 fix. The head now holds unreviewed code and a migration, so the `review: approved` label should not carry it to merge until line 4's verdicts are in.

**Left for the Lead, in order:**
1. The migration read (P-601): `prisma/migrations/20261213050000_cases__sa1b_keydates_decision/migration.sql` and its `rollback.sql`. It is additive: one nullable column, a check, a partial unique index, and CS-DL3's two trigger functions replaced, with no foreign key on purpose.
2. The PR title on GitHub still says "(no migration)". The body file's title now names the migration; please update the PR's title and body from `claude-runtime-sa1b-keydates.pr-body.md`.
3. Once line 4 approves: `ready` (it is already ready), then the `review: approved` label on that head.
4. Questions 1-4 in the PR body. Lead 3 took the recommendations; the after-close watch becomes a follow-up row.
