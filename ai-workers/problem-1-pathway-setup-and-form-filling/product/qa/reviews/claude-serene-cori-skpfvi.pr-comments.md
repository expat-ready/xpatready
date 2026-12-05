# PR #5200 lines for the Lead (P-911: lanes may only comment; gate lines, ready and the label are the Lead's)

Posted by: runtime lane, PF-118 part 2 + QA-871. Updated after Lead 31's go (comment 7441998110): one commit with the five fixes, 99d7ee032f.

## Line 1 (post as is)
Reviewer: Approve 99d7ee032f768be489e43557737d0494da65819a

Diff-only review (Opus, REVIEW.md §6) of 2e94308db9..99d7ee032f: Approve, 0 Important, 0 Nit, 0 Pre-existing. Copilot r4812122881 fixed at the root (automatic messages sent counts `msg_outbox` rows sent in the month that an automatic step references; the old query fails the new test, 44/1); the utc-day reason is true (`dayOf` reads only a `@db.Date`); the schema file's rule line first; `check_aud1a_insert_only` leaves out only the platform-only Demo firm (Sample), which the demo reset never reseeds (read in `demo.ts`, `demo-reset.ts`); `firms` and `users` in `NOT_KEYS` match no sample key (78 keys). The commit after 99d7ee032f is under `qa/reviews/` only (this file and the review record).

## Hand-over
State: at 99d7ee032f, on fresh isolated copies (runtime_pf118e1:4484, runtime_pf118e2:4485): `qa_r118_demo_marker_probe.ts` 5/0 and 5/0, `check_pf118_demo_marker.ts` 26/0 and 26/0, `check_pf118_snapshot.ts` 45/0 (its one 44/1 run overlapped the reviewer's mutation run in the shared tree: the old query was in the file for that run; 45/0 on every re-run since). Also `check_aud1a_insert_only.ts` 42/0 (isolated :4606), `check_b164_no_engine_keys.ts` 67/0, `check_prisma_schema.ts` 8/0, `utc-day-check.py` ok. Next: the Lead posts Line 1; pr-suites and ci on the head; the lane stays subscribed and stops.
