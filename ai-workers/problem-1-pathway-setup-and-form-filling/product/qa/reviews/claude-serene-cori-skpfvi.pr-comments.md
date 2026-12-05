# PR #5200 lines for the Lead (P-911: lanes may only comment; ready and the label are the Lead's)

Posted by: runtime lane, PF-118 part 2 + QA-871. Already posted on the PR by this lane: `Reviewer: Approve 9fe7548adbb3909d0f46c12826a514abaf67b12f` (comment 7439704911) and the fresh reviewer's line for 8c9c158fdc (comment 7439682754).

## Line 1 (post as is, naming the head after this records commit if the label guard needs the exact head)
Reviewer: Approve 9fe7548adbb3909d0f46c12826a514abaf67b12f

Fresh reviewer (REVIEW.md §6, after two review rounds): whole head 8c9c158fdc Approve (0 Important, F1 and F2 Nits fixed in 94d724f334); diff-only 8c9c158fdc..94d724f334 Approve (0 findings; `check_pf118_snapshot.ts` 44/0); 9fe7548adb adds only its review record. Breaker round 2 (29fed960a0): R2-1 Major fixed (run at 03:17 Toronto, a fail test that the time exists every day of 2026-2028), R2-2 and R2-3 Minor fixed. Every commit after 9fe7548adb is under `qa/reviews/` only (records).

## Line 2 (actions)
`ready_for_review` (if ready-opener.yml has not already done it) and the `review: approved` label on #5200.

## Hand-over
State: Done-when met in the lane: `qa_r118_demo_marker_probe.ts` 5/0, `check_pf118_demo_marker.ts` 26/0 and `check_pf118_snapshot.ts` 42/0, each twice on fresh isolated copies (at 58cb590864; 44/0 after the round 2 tests); QA-871 marked Fixed in `qa/BUGS.md` (seed `seedDemoFirm`, key `sample-demo`); pr-body file checked (`pr-body-check.py` PASS). Open: Question 2 in the PR body (no plan-gated feature on main yet, so nothing calls `FeatureUsage.used`). Next: pr-suites and ci on the head; the lane stays subscribed and answers any check or Copilot finding.
