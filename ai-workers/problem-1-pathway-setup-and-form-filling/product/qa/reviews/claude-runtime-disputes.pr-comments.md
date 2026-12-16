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

**The Lead's answer (comment 7709338985, Lead 2, 14 Dec 23:49 IST), done:** origin/main merged once (b3b4a1b1, clean, at main 44666783); the migration re-dated to 20261214180000_client-money__connect_disputes_refunds (d196d911: migration.sql renamed byte for byte; rollback.sql gains the run line in its header and `DELETE FROM "_prisma_migrations"` naming the new folder; break, review and PR-body records updated; no test named the folder). Checks at d196d911: migration stamp PASS (after main's newest 20261214094800); typecheck PASS (no new errors, 15 known); CONNECT-DISPUTES-REFUNDS 35/0, FO-7b 108/0, PF-11 82/0, PF-11x-p2 16/0. rollback.sql was also run for real on the local demo database in one transaction (it dropped everything and removed the migration's rows), then `prisma migrate deploy` applied the migration again.
**Fresh reviewer, diff-only a293ca1c..d196d911:** `Fresh reviewer: Approve d196d91149ce8dc20d4e9bebe58ca744accc9415`. No Important findings. The merge is clean; main's 4 new migrations never touch `money_`, so nothing else redefines `money_invoice_due`. One nit, no change: PR body line 73 keeps "Migration 20261214070000" as the record of what the Lead read, with the new date beside it. Staged in `claude-runtime-disputes.approve`; the commit after it changes only this branch's records files.

**The Lead's answer 7711211358 (Lead 2, 00:56 IST), done (14 Dec):** origin/main merged once (at 6706d1e4, clean).
* check_stripe_proof_lines.ts (merge batch #7133, and pr-suites part 7 at 70743e56): cause, this PR's doc comment on `readDispute` in stripe-rail.ts also said "NOT PROVEN ON STRIPE YET", so the file had two marker lines (malformed). Fix: the comment reworded; the one marker line before `import Stripe` now also names `readDispute` and `readRefund`; both are registered in `tests/journeys/stripe-proof.ts` KEPT_UNPROVEN ("no step of this walk opens a dispute" / "fails a refund") and pinned in the check's L0 list (16 → 18 calls). Local: 25 passed, 0 failed. Mutation: `readDispute` taken off the marker line → L1 FAIL "readDispute left the NOT PROVEN line, but the walk cannot prove it".
* walk j_57: main's, not this PR's. Evidence: #7025 (STRIPE-PROOF-TEST-MODE, merged 17:56Z) walked j_57 on its head 87bb52bf (run 49240157895, job 151497812379) with the same 12 PASS, 14 FAIL, every FAIL "part missing: test-mode proof, part 5: no test connected account on this copy". j_57 fails W1–W9 by design without `J57_STRIPE_ACCOUNT` (j_57.ts lines 23-25, 52-57), and walks.yml sets none. A PR walks j_57 when it changes a file j_57 imports (walk-plan.mjs): this PR changes `card/rail.ts`, which j_57 imports for PAYMENT_EVENT_TYPES, and #7025 changed stripe-rail.ts. Main's push walks pass because they walk only the merged PR's named items. walks is not among .mergify.yml's queue checks. Nothing changed in j_57; the walk is not weakened.
* Checks at this head: stripe proof lines 25/0; CONNECT-DISPUTES-REFUNDS 35/0; FO-7b 108/0; PF-11 82/0; PF-11x-p2 16/0; typecheck PASS (15 known, 0 new); migration slots PASS (after main's newest 20261214094800).
**Fresh reviewer, diff-only 70743e56..e016522d (14 Dec):** `Fresh reviewer: Approve e016522dbf704644c1dbc83199ffca85ca510e63`. No Important findings:
* one marker line (line 7, directly before `import Stripe`) names all 11 Stripe-calling methods, and the reworded comment is accurate;
* KEPT_UNPROVEN is honest: no walk step opens a dispute or fails a refund, and C4 is a successful refund only. It feeds only L0 and problems(), so no proof is weakened;
* PINNED 16 → 18 keeps exact equality, so no rule is loosened;
* the merge 1e541e5e is clean, and main's newest migration is still 20261214094800.

The j_57 reasoning holds. One nit, no change: check_stripe_proof_lines.ts:53 does not check that a KEPT_UNPROVEN name is still a method of the file; that gap was already there, and L0 contains it. The Approve is staged in `claude-runtime-disputes.approve`; the commit after it changes only this branch's records files.

**The Lead's answer 7715652497 (Lead 2, 03:43 IST), done (15 Dec):** origin/main merged once (d9b0744f). One conflict: `api/src/features/client-money-card.ts`, where main's CP1-ACTIVITY (7f0b09a7) made `paymentsOf(money)` into `paymentsOf(money, db)`. Resolved by keeping this PR's `disputes: new CardDisputes(...)` and using main's `paymentsOf(money, db)` for both `payments`. The migration is re-dated to `20261214220000_client-money__connect_disputes_refunds`, after main's newest 20261214190000 (#6891); the stamps in flight are 20261214200000 (#6780) and 20261214210000 (#7058). migration.sql is renamed byte for byte, and rollback.sql's run line and DELETE line name the new folder. The pointer lines in the review, break and PR-body records follow the new name; the earlier entries in this file keep what was true then.

Checks in this commit, run locally:

| Check | Result |
|---|---|
| migration slots | see the PR comment |
| check_stripe_proof_lines | 25 passed, 0 failed |
| CONNECT-DISPUTES-REFUNDS | 35 passed, 0 failed |
| FO-7b | 108 passed, 0 failed |
| PF-11 | 82 passed, 0 failed |
| PF-11x-p2 | 16 passed, 0 failed |
| CP1-ACTIVITY (main's test for the conflicted file, on an isolated server) | 26 passed, 0 failed |
| typecheck | PASS, 15 known, 0 new |

rollback.sql was run again on the local demo database under the new name, and `prisma migrate deploy` then applied every migration in order. The diff-only reviewer's Approve names this commit, which is the PR's exact head; no records commit follows it, so the Approve line is in the PR comment, not in `.approve`.
**Fresh reviewer, diff-only a6757516..ef4504ee (15 Dec):** `Fresh reviewer: Approve ef4504ee5ed4092aa7e36c5bcb694bd444069166`. No Important findings, no nits. The conflict resolution is right: paymentsOf still memoises one CardPayments, shared by PaymentAccounts, CardDisputes and CardPoll, and a payment first recorded from a dispute event now also writes CP1's PAID client act. migration.sql is a pure rename; rollback.sql changes only its run and DELETE lines; 20261214220000 is the newest folder; the old date survives only in the history entries above, on purpose. Staged here and in `.approve`; the lane's hook refuses a lane posting the line on the PR (P-911). The commit after ef4504ee changes only this branch's records files (records tail).

**Lead 3's round N (comment 7730394213, 15 Dec 15:10 IST), re-date only, done (15 Dec 22:5x IST, after the account switch):**
- origin/main merged once, clean, at 6ee1fc84..origin/main.
- The migration is re-dated to `20261215230000_client-money__connect_disputes_refunds`. Main's newest is 20261215100000_client-money__cp1_portal_pay, and #6896 holds 20261215110000. None of main's newer migrations (sa1b_validity, ag17_offer, cp1_portal_pay) redefines a money function this migration defines.
- migration.sql is renamed byte for byte. rollback.sql changes only its run and DELETE lines. The pointer lines in the review, break and PR-body records follow; the earlier entries above keep their dates.
- Nothing else changed.

Local runs at this commit: stripe proof lines 25/0; CONNECT-DISPUTES-REFUNDS 35/0; FO-7b 108/0; PF-11 82/0; PF-11x-p2 16/0; main's CP1 portal pay 25/0 on an isolated copy; typecheck PASS (15 known, 0 new). rollback.sql ran under the new name on the local demo database, and every migration then applied in order. Migration slots and stamp: see the hand-over. The fresh exact-head review is in the hand-over comment, not in a later commit.
