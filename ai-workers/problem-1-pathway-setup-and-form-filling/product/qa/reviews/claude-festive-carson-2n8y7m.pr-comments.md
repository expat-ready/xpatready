# PR #7412 (CONFLICT-PLAIN-WORDS, QA-1363): lines and steps for the Lead (P-911)

1. Reviewer agent, round 1 on 10fcfefd5b: Approve, 0 Important, 1 Nit (not taken: reason in the PR body), 1 Pre-existing (`gate.ts:18`, a question below). Round 2 on b714bb1aef, diff only: Approve, 0 Important. Both lines are posted on the PR. The commit after b714bb1aef changes records only (the round-2 section of `screens/CONFLICT-PLAIN-WORDS/review.md` and this file): `git diff --stat b714bb1aef..HEAD`.
2. The PR is ready (the ready-opener readied it on the Approve). The lane cannot add the label (P-911): the Lead adds `review: approved` after reading the diff (6 lines of code: one sentence, its comment, one test line, plus the new check).
3. Question for the Lead: QA-1363's other half, the legal tag "(our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)" in `api/src/front-office/compliance/conflict/gate.ts:18` (`REQUIRED`), shown in the panel before the first check, is outside this row. Recommendation: a separate small row after #7005 and #7369; QA-1363 stays open with this half marked done.

Reviewer: Approve 10fcfefd5b4c03239c33a97d87a295cd41b8ae6d

Reviewer: Approve b714bb1aefedf205f466fd6137babb5a14073c15
