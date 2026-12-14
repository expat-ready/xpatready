# PR #6805 (CP1-PORTAL-Q): lines for the Lead to post (P-911)

# Fresh reviewer (REVIEW.md §6), round 2, diff-only 44ed8bfa..3d03e0fc, after round 1 Changes on 44ed8bfa; Lead 7 asked for it on #6805.
Fresh reviewer: Approve 3d03e0fcc1504704d68e1aeab523447e3e5b9e72

# Queue batches #6994 and #7028 dropped #6805 (04:45 UTC 14 Dec) on two suites broken by main moving under it: check_cp1_portal_q_browser B3 (QA-439's order made the first "To answer" to-do a four-question part, which rightly stays put, QA-36) and check_all_screens_sweep_browser (ALL-SCREENS-SWEEP needs a route-access row for this PR's page). 8d2237fd3b = a clean merge of main + both test-only fixes.
# Reviewer, diff-only 15877c305b..8d2237fd3b (REVIEW.md §6: a push after Approve): Approve (0 Important, 1 Nit, 1 Pre-existing; screens/CP1-PORTAL-Q/review.md). Its runs: cp1_portal_q_browser 18/18; all_screens_sweep 9/10, the one FAIL pre-existing (the /front-office/bookings/:id row has no fallback on a copy with no booking; not this PR's, for the ALL-SCREENS-SWEEP owner); my own sweep run on a copy that had one: 9/9.
# Nit not fixed (a fix is a test push and another round): B3's to-do pick uses find(...)! with no setup ok(...) line, and the "Entries in" filter reads wording.
# reviewer-gate (observe only, LAB-AUT-1 step A) asks for a Lead read of 8d2237fd3b: main's merge brings studio/tools/safety/route-sweep.ts, a Lead-read path.
# The commit after 8d2237fd3b adds only this file and the review's section (records); name the PR's head at posting time if it is that records commit.
Reviewer: Approve 8d2237fd3b413a8f64dc7c3ae35a6f9815f939d5
