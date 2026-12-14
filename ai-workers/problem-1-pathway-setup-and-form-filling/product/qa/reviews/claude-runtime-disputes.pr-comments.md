# PR comments for CONNECT-DISPUTES-REFUNDS (branch claude/runtime-disputes): posted once the opener App opens the PR

The lane posts these on the PR in this order when it opens (the opener's run waits behind GitHub's Actions queue, 14 Dec). The Approve line goes on the founder's 09:00 list (P-964: staged in `claude-runtime-disputes.approve`).

**Round lines, in order:**
1. `Reviewer: Changes f173fd7` (round 1: reviewer Changes, I1 reports drift, I2 index, N1, N2; breaker Changes, M1–M5; all answered in 5629124, PR body "Round 1 findings").
2. `Reviewer: Block 5629124daa63027b511eb89a698c1c2a0ff466f9` (round 2: reviewer Block, R2-I1 race, R2-I2 trust untested, R2-I3 statement line; breaker Changes, R2-M1; answered in acefeeb and 3dd26c2; R2-I3 a known limit, X-CDR-STEPS).
3. `Lead allows round 3: a fresh reviewer's whole-head review` (the tech lead, Lead 9, 14 Dec: "money paths get a fresh full read").
4. `Fresh reviewer: Changes 9c2b7d9e3a7bef89606f4024e65832c0b3bbb188` (whole head: F-I1 fees collected, F-N1, F-N2; answered in ffcf3e9).
5. `Fresh reviewer: Approve ffcf3e9cb34a0c0b4e0148cf337fb622d4e14093` (diff-only re-review of 9c2b7d9..ffcf3e9: no findings).
6. `Lead read the diff: 4086e1bd375ccf39de857ec4e12d7bfd31ae0a05` (the Answers Lead, for Lead 9: money and migration diff read at ffcf3e9, fine).
7. Tail note: the head adds only files under `product/qa/reviews/` on top of ffcf3e9cb34a0c0b4e0148cf337fb622d4e14093 (`git diff --stat ffcf3e9cb34a0c0b4e0148cf337fb622d4e14093 HEAD`); 4086e1bd375ccf39de857ec4e12d7bfd31ae0a05 carries the approval (the Lead's ruling, 14 Dec).
8. `Fresh reviewer: Approve 4086e1bd375ccf39de857ec4e12d7bfd31ae0a05` (staged for the founder's 09:00 list).

**Then:** mark ready, the label `review: approved`; the full suites run on GitHub (the migration selects ALL). The breaker reports are attached in `CONNECT-DISPUTES-REFUNDS-break.md`.

**Questions for the tech lead (from the fresh reviewer; no change in this PR):** FO-7c part 3 to carry one counted-refund rule as a Done-when line; ageing and summary count a Disputed invoice past due as overdue while the list's Overdue filter does not; the refunds and payments exports have no dispute or failed-refund rows.
