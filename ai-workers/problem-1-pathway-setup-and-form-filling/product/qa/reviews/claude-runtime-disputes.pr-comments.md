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

**Red at da94d1e8 (pr-suites run 49231204273, parts 14 and 21), answered in the next head (14 Dec 14:1x IST, the new account's lane):** `check_pf11_firm_export.ts` (PF-11 DW10) and `check_pf11x_p2_export_schema.ts` named the two new tables, MoneyCardDispute and MoneyRefundFailure, as not placed in the firm's full data download. Fix: both are firm-scoped firm content, so they are exported as two sections beside Refunds (`api/src/client-money/export/sections.ts`, 5 lines; no column held back: the processor's event id is the firm's own record of what Stripe said). Re-run locally: PF-11 82/0, PF-11x-p2 16/0, CONNECT-DISPUTES-REFUNDS 35/0. The new head changes a money path, so it needs a reviewer's Approve and the Lead's read on it again. walks (run 49231204255) is not a required check: j_57 (R1.57 card walk) failed 14 steps, each "part missing: test-mode proof, part 5: no test connected account on this copy"; j_69 passed 16, failed 0, then exited on a TimeoutError.

**Fresh reviewer, diff-only re-review of da94d1e8..3e3dd1e7 (14 Dec 14:2x IST):** `Fresh reviewer: Approve 3e3dd1e7a42a3ddb8de833804f28078da8b41a60`. No Important findings. Both tables are firm-scoped through firm_id with composite (firmId, id) links; no column matches the secret-name rule; stripe_dispute_id and event_id are processor references like the stripe_refund_id already exported; the section keys are new and unique. Nits, no change: (1) the header line at sections.ts:6 is long, and disputes belong to payments rather than refunds; (2) nothing in the file states that event_id is exported on purpose. Staged in `claude-runtime-disputes.approve` for a writer to post; the commit after it changes only this branch's records files (records tail). Needs again: the Lead's read of the money-path diff on the new head.
