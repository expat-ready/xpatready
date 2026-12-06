Comments to post on QA-885's draft PR (R1.57, card payment of invoiced fees), in order, once the qa PR opener opens it (body: claude-determined-curie-b71pwj.pr-body.md). Gate lines (Reviewer: …) are the Lead's to post (lane-rest-guard.py refuses them from a lane).

1. Reviewer: Approve 1892a282b365800cfef98c53efeb56b9ffce300e
   (round 1: the Opus reviewer approved, with 0 Important, 2 Nit and 1 Pre-existing (`screens/QA-885/review-round1.md`). The breaker (money path) found no Blocker or Major, and 3 Minor (`screens/QA-885/break-report-round1.md`). Each finding is answered in the body. Commits after 1892a282b3 add only records: the PR body, the two reports and this file.)

2. Reviewer: Approve 8b94b3e89ab7cdfdb6ad8cc4d141c1aea4cac8bc
   (round 2, diff-only from 1892a282b3 (P-277): the reviewer approved, 0 Important, 0 Nit, 0 Pre-existing (`screens/QA-885/review-round2.md`). Round 2 changes two test files only, answering round 1's N1, N2 and breaker m3. The breaker's round-1 verdict stands because no app code changed. Commits after 8b94b3e8 add only records. This is the label guard's line (P-318 (1)).)

3. Checks (6 Dec, runtime lane):
   * `check_fo7c_card_payments` passed 57/57, exit 0. With the fix's line removed it fails at 56/57 (the QA-885 pass line goes red).
   * Unkeyed j_57 (`J57_RAIL=fake`) on a fresh isolated copy (`isolated.sh runtime_qa885 18457`, started and stopped in one command) passed 27/29. The 2 failing lines are the documented keyed-only ones.
   * `graph.mjs --check` exit 0; `count-any` 413, the same as the base.
   * `run-suites.sh --changed origin/main..HEAD` chose 89 suites, most because they read every file in api/src or reach j_57.ts through walk-plan.mjs. 42 finished and passed. The run then hit the lane's 20-minute timeout (exit 124), before the other 47 ran. The PR's GitHub check runs the whole selection (/next §4).
   * Re-run on 8b94b3e8 (14:5x IST): `check_fo7c_card_payments` 57/57, exit 0; unkeyed j_57 27/29 on a fresh isolated copy (`runtime_qa885b 18458`).
   * The keyed proof (j_57 on Stripe test mode) comes from walks-stripe on main after the merge.
