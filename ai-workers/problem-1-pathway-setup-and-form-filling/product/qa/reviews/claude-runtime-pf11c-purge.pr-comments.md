# PR comments for expat-ready/xpatready#5609 (PF-11c part 2 plus QA-801, branch claude/runtime-pf11c-purge): the Lead acts on these

The lane hook (P-911) refuses a lane posting gate lines, so the round lines are kept here for the Lead.

**Round 1:** `Reviewer: Block f8f46e37c55c332822e3634cb3ff129485cae392` (the reviewer's Changes, 3 Important, and the breaker's Block: B1, M1, M2). Reports: `claude-runtime-pf11c-purge.review.md`, `claude-runtime-pf11c-purge.break-report.md`. Each finding is fixed with a fail test at 6c6b09ad5 and 70e052478, and answered once in the PR body ("Review findings").

**Round 2:** the reviewer and the breaker read the diff since f8f46e3 (to come).

---
Round 2 (diff since f8f46e3, on 70e0524): reviewer Block (I1), breaker Changes (M2r, M3). Worse verdict, for the Lead to post:

Reviewer: Block 70e052478dce15bd6be5099cf22004ce22a1cfbb

Round 3 (fresh reviewer and breaker, diff since 70e0524, on 3a2cdcf): reviewer Changes (I1), breaker Changes (M1, M2). Worse verdict, for the Lead to post:

Reviewer: Changes 3a2cdcf771ce3a93296c8212064d73fc1d76646a

Each round 3 finding is fixed in the next commit with a fail test and a mutation (PR body, "Review findings"). The stop rule (3 tries) is reached on the review step: a round 4 needs "Lead allows round 4:" or a fresh reviewer; the Lead's P-600 migration read is owed before any label.

---
Staged for the Lead to post (round 4, Lead 46 allowed it on 33be7de: review Changes and break Block on 33be7de, fixed in d9f193b/20a5a17; round 4b diff-only 33be7de..20a5a17: reviewer Approve, breaker Approve):

Reviewer: Approve 20a5a17eb0358fe05dcca416d4a5ea83c5b3d99e

Notes for the Lead: 20a5a17 is the last code commit; later commits hold only review records and the PR body. Still owed before #5609 rejoins the queue (Lead 46): your migration/P-600 read (the migration now also adds plat_firm_rows_left, SECURITY DEFINER owned by xr_wall_reader), and j_105 W5 (AUD-2c) green or ruled.

---
For the Lead to do (Lead 48 asked for #5609 to be a draft until the migration/P-600 read and the W5 (AUD-2c) result): convert #5609 to draft. The lane's call was refused by the P-911 hook (lanes may only open their own draft PR or comment), so it is not retried (P-892).

---
Staged for the Lead to post (round 5, allowed by Lead 48: diff-only 20a5a17..0a1a132, e1f7d8c included; reviewer Approve, breaker Approve):

Reviewer: Approve 0a1a132d26edba14f6f034627cc841a9fd892301

Notes for the Lead: 0a1a132 is the last code commit; later commits hold only review records and the PR body. Still owed before #5609 leaves draft (Lead 48): your migration/P-600 read and the W5 (AUD-2c) result. Breaker m1 bears on your reason 4 (see the PR comment).

---
Staged for the Lead to post (round 6 by Lead 49's rulings; round 6 Changes/Block fixed in 471d985; round 7 diff-only 1b9543b..471d985: reviewer Approve, breaker Approve). Not to be posted before the Lead's migration/P-600 read (Lead 49):

Reviewer: Approve 471d985b491842e32b2ca455d2ed9492d4eeb412

Notes for the Lead: 471d985 is the last code commit; later commits hold only review records and the PR body. The migration to read: prisma/migrations/20261207060000_shared__pf11c_firm_deletion/migration.sql (plat_writer_xid, plat_firm_rows_left's committed-state refusal). Open question: break r6 m2 (commit DELETED, ask, set ACTIVE).
