# PR #5200 lines for the Lead (P-911: lanes may only comment; gate lines, ready and the label are the Lead's)

Posted by: runtime lane, PF-118 part 2 + QA-871. Updated after Lead 31's go (comment 7445714489): the second re-stamp, c3b53e3097; before that (comment 7444445839): the migration slot rename, d8d0288f79 (after the five fixes, 99d7ee032f, comment 7441998110).

## Line 1 (post as is)
Reviewer: Approve c3b53e3097116f85e46ff14ce244a53fe970d2f9

Diff-only review (Opus) of d66529bb2c..c3b53e3097: Approve, 0 findings. A pure re-stamp of the migration folder to `20261205213000_shared__pf118_analytics` (migration.sql R100; rollback.sql only its two name lines; the schema comment, `check_pf118_snapshot.ts`'s `THIS`, BUGS.md and the body name it), after main's newest `20261205184500_shared__pf116_staff_session` (#4960); `migration-slots.py check` PASS. Fresh isolated copies at c3b53e3097: probe 5/0 ×2, `check_pf118_demo_marker.ts` 26/0 ×2, `check_pf118_snapshot.ts` 45/0 ×2. The commit after c3b53e3097 is under `qa/reviews/` only.

Earlier, for d8d0288f79 (Reviewer: Approve d8d0288f79427e1eb344b9b558a25fe3006ca8af):

Diff-only review (Opus) of a8ca6525a8..d8d0288f79: Approve, 0 findings. A pure rename of the migration folder to `20261205183000_shared__pf118_analytics` (migration.sql R100; rollback.sql only its name lines), after main's newest `20261205161700_shared__pf117_staff_invites`; `migration-slots.py check` PASS; `check_pf118_snapshot.ts` 45/0 on the branch and on a scratch merge with origin/main. The commits after d8d0288f79 are under `qa/reviews/` only.

Earlier, for 99d7ee032f:

Diff-only review (Opus, REVIEW.md §6) of 2e94308db9..99d7ee032f: Approve, 0 Important, 0 Nit, 0 Pre-existing. Copilot r4812122881 fixed at the root (automatic messages sent counts `msg_outbox` rows sent in the month that an automatic step references; the old query fails the new test, 44/1); the utc-day reason is true (`dayOf` reads only a `@db.Date`); the schema file's rule line first; `check_aud1a_insert_only` leaves out only the platform-only Demo firm (Sample), which the demo reset never reseeds (read in `demo.ts`, `demo-reset.ts`); `firms` and `users` in `NOT_KEYS` match no sample key (78 keys). The commit after 99d7ee032f is under `qa/reviews/` only (this file and the review record).

## Hand-over
State: at c3b53e3097, probe 5/0 ×2, demo marker 26/0 ×2, snapshot 45/0 ×2 (runtime_pf118g1:4487, runtime_pf118g2:4488). Earlier at d8d0288f79, on fresh isolated copies (runtime_pf118f1:4487, runtime_pf118f2:4488): `qa_r118_demo_marker_probe.ts` 5/0 and 5/0, `check_pf118_demo_marker.ts` 26/0 and 26/0, `check_pf118_snapshot.ts` 45/0 and 45/0; `check_pf3_platform_schema.ts` 75/0, `check_prisma_schema.ts` 8/0. Next: the gate line (Line 1) waits for the founder (Lead 31); then requeue; the lane stays subscribed and stops.
