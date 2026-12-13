# PR comments for expat-ready/xpatready#6741 (SA1B-KEYDATES, branch claude/runtime-sa1b-keydates): the Lead acts on these

The lane hook refuses a lane marking a PR ready or labelling it (P-911), so these are left for the Lead.

**Round lines (already posted as PR comments; the hook allows comments):**
1. `Reviewer: Changes 1ed18a4a1e26dd5cfa9e39f28c811b79f220cdfb` (round 1: 1 Important, 2 Nit; answered in e380f6205c, see the PR body's "Review round 1").
2. `Reviewer: Approve 6efd2e23a34802438578e2a768f799c5af95d45f` (round 2, diff 1ed18a4a1e..6964cef25c: 0 Important, 0 Nit. The reviewer confirmed that 6964cef25c..6efd2e23a3 is records only: their own review file). Staged in `claude-runtime-sa1b-keydates.approve` (P-964); the commit that adds it, and this file, is records only on top of 6efd2e23a3.

No breaker: no schema, money, permission-key or new-screen change. The one web line words the existing panel's reminders in the row's unit.

**Ready for label:** the head adds only files under `product/qa/reviews/` on top of the approved 6efd2e23a3 (`git diff 6efd2e23a3..HEAD --stat`).

**Left for the Lead, in order:**
1. No migration read: this PR has no database change (no migration folder).
2. `ready` (the full check runs once), then the `review: approved` label.
3. Questions 1-4 in the PR body: a follow-up row for watching after close (and storing the decision id); the offsets stay Sample; a correction after the status expiry; an inactive filing and at-risk/queue behaviour accepted as built.
