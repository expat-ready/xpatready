# PR comments for branch claude/runtime-fo3s45 (R1.43: FO-3s4 + FO-3s5, own calendar on the fake) — post these in order

Comment 1 (reviewer round 1 on 8d2f99627f6d3d10631e72ffc37cb876f24f8a21: Changes I1-I3; breaker round 1: Changes M1-M4; all fixed in 1c062a72fe):

Reviewer: Changes 8d2f99627f6d3d10631e72ffc37cb876f24f8a21

Comment 2 (reviewer round 2, diff since 8d2f99627f: Block on one race in the I3 fix; breaker round 2: Approve; both rounds' findings fixed in 84bd819609):

Reviewer: Block 4bd345b3c902d842817501f6613bda5c43b4a179

Comment 3 (a fresh reviewer read the whole head, REVIEW.md §6, no "Lead allows round 3:" line needed: Changes I1-I3, fixed in 163e7a88e6):

Fresh reviewer: Changes 84bd819609f6bc141c8052b64773d9d8ca594887

Comment 4 (the fresh reviewer's round 2, diff 84bd819609..163e7a88e6: Approve, 0 Important; this is the gate line. Commits after 163e7a88e6 change records only: qa/reviews/ and screens/FO-3s5/ review files):

Fresh reviewer: Approve 163e7a88e695f485b1c962ae460db169de07df03

Reviewer: Approve <full current head; code reviewed at 163e7a88e695f485b1c962ae460db169de07df03, see git log 163e7a88e6..HEAD --stat: records only>

Comment 5 (report to the current Lead; this cloud lane lists no Lead session):

Lead: FO-3s4 + FO-3s5 (R1.43) are built on CalendarPort's fake. j_43 passes its three clauses 16/16 on fresh copies, twice: a busy event blocks the slot, the booking appears, and disconnect stops both. check_fo3s4 passes 70/70, check_fo3s5 23/23 (keyboard, axe, 375/1024/1440), and the related suites are green. My Opus reviewer approves the code head 163e7a88e6 after a fresh-reviewer round, and the breaker approved round 2. No migration. Four questions are in the body: SLOT_TAKEN wording, override in audit, the public callback path, Completes R1.43 waiting on FO-3s2. There are also FO-3s2 and X-row questions.

Comment 6 (Question for the tech lead, from the reviewers, left-out work P-582):

Question for the tech lead: the fresh reviewer's two Nits on 163e7a88e6 are left for a follow-up row so the approved head stays reviewed.
(1) sync.job.ts re-reads the booking calendar and updates the event row in two statements; a choose() committing in the milliseconds between them can still leave one orphan event. Fix: one short transaction that locks the connection row first.
(2) The I3 guard compares tokenCredential, which a token refresh during the call also changes, so a correct status write can be skipped (it heals on the next read; no false email). Fix: guard on connectedAt.
My recommendation: one small runtime row after FO-3s2 merges, when a real adapter's refresh makes (2) reachable.

Comment 7 (CI `fast` red on 99e84e63f8: check_pf19r_every_sender S1 did not list the calendar break email; fixed in 6923d6ae32 by adding the one table entry, 23/23; reviewer round on the diff 99e84e63f8..6923d6ae32: Approve, 0 findings, screens/FO-3s5/review-r3-sender.md; later commits records only):

Reviewer: Approve 6923d6ae32b54fa4ac7e44dca9576ce63519ec2f

Comment 8 (pr-suites red on 07532f35a5: check_forms_qa53, part 2, and check_pf28_inputs, part 15, both caused by this PR; fixed in 3abb6ec1cb and 5c881a3a78; reviewer round on the diff 07532f35a5..5c881a3a78: Approve, 0 Important, 3 Nits carried to the next push, screens/FO-3s5/review-r4-sweeps.md; later commits records only):

Reviewer: Approve 5c881a3a7863567b8b6e829f2376aab3824aa555

Comment 9 (Lead 37's agreed Nits N1-N3 in 61a2462693; reviewer round 5 on the diff e5622d5082..61a2462693: Approve, 0 findings, screens/FO-3s5/review-r5-nits.md; later commits records only):

Reviewer: Approve 61a24626931bd6c1fa03964832145500e6cdda40
