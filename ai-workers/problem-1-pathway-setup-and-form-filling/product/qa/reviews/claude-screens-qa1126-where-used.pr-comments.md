<!-- screens lane, QA1126-WHERE-USED (QA-1126), branch claude/screens-qa1126-where-used, PR #6837, 13 Dec: steps for the Lead, since a lane's gate lines, ready, label and PR edit are refused by hook P-911. -->

1. Gate lines for you to post (P-911: a lane may not):
   * `Reviewer: Approve 67153dceda15e7f9823f1d1d9ffdbef932062646` (round 1: 0 Important, 2 Nit, 1 Pre-existing; breaker on the same head 0 Blocker, 0 Major, 3 Minor, all fixed in cb26a72).
   * `Reviewer: Approve cad10ab58c58c46b288f348f90961dc9d8154c80` (round 2, diff only: 0 Important, 1 new Nit (no check step for F3); `screens/PL-22-K4/review-qa1126.md`). Every commit after cad10ab5 is records only (the review file, this file), so the line to post on the head you label is `Reviewer: Approve <that head's full SHA>`.
2. Replace #6837's body with `qa/reviews/claude-screens-qa1126-where-used.pr-body.md` (from its third line), mark it ready for review (the full check runs once, P-371) and label `review: approved`.
3. Question for the tech lead (also in the PR body): reviewer Nit 2, a greyed row's actions take two lines (62 px row). Recommendation: keep; qa's re-score of PL-22-K4 judges it.
