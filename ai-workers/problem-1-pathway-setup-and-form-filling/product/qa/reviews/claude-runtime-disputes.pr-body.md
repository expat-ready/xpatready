Title: runtime: CONNECT-DISPUTES-REFUNDS — migration: a chargeback or a failed card refund never leaves an invoice paid (R1.57)

Migration (add-only: `20261215230000_client-money__connect_disputes_refunds`, with `rollback.sql`). Changed shared contracts: `ports/client-money.ts` (`StatusWord` gains "Disputed"), `ports/notifications.ts` (two kinds added).

## Explainer
What changed: the Connect webhook (`POST /api/hooks/stripe-connect`) now handles `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `refund.updated` and `refund.failed`. A dispute opened makes the invoice read **Disputed**, never Paid, with the amount outstanding again. A lost dispute records the reversal, and the amount stays outstanding. A won dispute makes it **Paid** again. A failed card refund stops counting as refunded, so the amount is owed back to the client again, and each Owner gets an alert.
Why: vendor audit item 3, plus the founder's ask on 14 Dec ("fix those real gaps … switch on those features, and test it"). Until now a chargeback left the invoice showing as paid.
What could break: invoice status and due amounts for invoices with a disputed card payment or a failed card refund. On main there are none: no dispute was ever recorded, and no card refund is ever written (FO-7c part 3 is not built). Every other invoice reads exactly as before.

## What and why (row CONNECT-DISPUTES-REFUNDS, word for word from origin/claude/answers-vendor-rows-1214)
Done when: Tests per event on the fake rail: invoice paid → dispute created → invoice reads disputed and the balance is outstanding; dispute lost → reversal recorded; dispute won → paid again; refund failed → the refund is undone and the alert shows. The same event twice changes nothing. A mutation (the dispute ignored) FAILS the dispute test. Unknown event types still ignored. Breaker report attached. Stop after 3 tries.

Stop after 3 tries (try 3 of 3: round 1 Changes, round 2 Block (reviewer, 3 Important). Round 2's findings are fixed or resolved below. Round 3: a fresh reviewer's whole-head review, the tech lead's decision).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("dispute", "refund.failed"), open PRs (titles and branches: dispute, refund, stripe, connect), main's code (`api/src`, `ports`, `prisma/migrations`: "charge.dispute", "refund.failed", "dispute") and qa/BUGS.md; none (FO-7c: Connect built, no dispute handling; X-12: disputed-invoice screens, later; metrics.ts says "no dispute is recorded on main").

## Plan (as built)
1. **Rail** (`card/rail.ts`, `card/stripe-rail.ts`): `DISPUTE_EVENT_TYPES` and `REFUND_EVENT_TYPES`. The envelope names the event object's dispute id (`dp_`/`du_`) or refund id (`re_`), and anything else is null. New `readDispute` and `readRefund` calls on the fake and on the Stripe adapter (`disputes.retrieve` and `refunds.retrieve` on the connected account). Figures and states always come from the rail, never from the event body.
2. **Handler** (`card/disputes.ts`, `CardDisputes`): called inside the hook's own transaction, after the signature check, with the `webhook_receipt` stored once, so an event id is handled once.
   * A dispute is matched to this firm's CARD payment into OPERATING by its payment intent. Stripe's status is mapped to OPEN, WON or LOST (won, warning_closed and prevented count as WON; lost is LOST; every other word, including future ones, is OPEN, so never paid). A new step is written only when the state differs from the newest one, so out-of-order or repeated events converge. Each step gets one audit line on the invoice. OPEN and LOST alert each Owner.
   * A refund read as failed or canceled, if it is one of this firm's CARD refunds (`stripe_refund_id`), gets one `money_refund_failure` row, one audit line and an Owner alert. Anything else is ignored, with a reason on the receipt.
3. **Data** (migration): `money_card_dispute` (insert-only steps; `seq` gives the order; the database refuses a dispute on a non-card or trust payment, another currency, or more than the payment). `money_refund_failure` (insert-only, once per refund, CARD refunds only). Both sit behind PF-12's walls, and both trigger functions run as `xr_wall_reader`. `money_invoice_disputed` and `money_invoice_dispute_open` are new; `money_invoice_due` now holds disputes back and leaves failed refunds out.
4. **Reads**: `invoices/facts.ts` and its SQL twin `reads/status-sql.ts` take OPEN and LOST disputes out of "paid", drop failed refunds from "refunded", and give the status word "Disputed" when a dispute is open. `card/pay.ts` refuses a new card pay link on a Disputed invoice (code `DISPUTED`, so no double charge). The web contract has the word, its tone and its hint. The `status=DISPUTED` filter is accepted.
5. **Wiring**: `features/client-money-card.ts` passes `CardDisputes` (rail, audit, notifications) into `PaymentAccounts`.

## Round 1 findings, each answered once (reviewed f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b)
Each fix has a test that fails on f173fd7 and passes now (run with the fixes put aside: 22 passed, 5 failed, exit 1 for M1-M5; 28 passed, 1 failed, exit 1 for I1).
* Review I1 (the reports said 0 owed on a disputed invoice): fixed. The client statement gets two new line kinds, `CARD_DISPUTE` (what a dispute holds back, one line per payment) and `REFUND_FAILED` (a failed refund's amount back). The summary adds them up the same way. The ageing report (`metrics.ts` openSql) holds disputes back and leaves failed refunds out. Test: "CDR review I1".
* Review I2 (firm-first index): fixed. The index is `money_card_dispute_firm_id_seq_key (firm_id, seq)`; `check_fo7a_money_schema` gives 122 passed, exit 0.
* Review N1 (a repeated "won" line): fixed. Test: "CDR review N1".
* Review N2 and breaker m1 (two disputes on one payment held twice): fixed. New `money_payment_disputed` holds back at most the payment less its refunds that did not fail.
* Breaker M1 (a dispute before its payment's event was dropped): fixed. The disputed intent is read from the rail and, if it succeeded on our pay page, recorded first through the one recorder (`CardPayments.paid`). Test: "CDR break M1".
* Breaker M2 (a payment lost to a chargeback could be refunded again): fixed. `Refunds.leftToRefund` takes the dispute hold off. Test: "CDR break M2".
* Breaker M3 (lost dispute on a partly refunded payment read "Refunded"): fixed. The hold is capped, and "Refunded" never applies while a dispute holds money back (port and SQL twin). Test: "CDR break M3".
* Breaker M4 (hand and trust payments accepted on a Disputed invoice): fixed. `invoices/money.ts` record and `trust/money-out.ts` refuse with 409 DISPUTED. Test: "CDR break M4" (hand record; the trust path has the same guard, under its own lock, and `check_fo7t_money_out` passes).
* Breaker M5 (kept credit left unbacked): resolved, with a reason. The bank's chargeback is a fact and cannot be refused, and kept credit may already be spent, so nothing a person chose is undone automatically. The lost/opened line names the kept credit to reverse (`keptCreditMinor`), Owners are alerted, and the database's kept-credit rule names the same remedy on the next write. Test: "CDR break M5".
* Review question 3: Written off and Credited now outrank Disputed, so a credited invoice still refuses a recorded payment.
* Breaker nit (a 0 amount became a 0.01 hold): fixed; a dispute of no amount records nothing.

## Round 2 findings, each answered once (reviewed 5629124daa63027b511eb89a698c1c2a0ff466f9; fixes in the next head)
* R2-I1 (race: a dispute step written beside a refund or payment): fixed. `CardDisputes.dispute` takes FO-7lk's lock order (the party's trust lock, then the invoice row) before reading the dispute's state, as refunds and payments do. Test "CDR review R2-I1": a transaction holding the invoice lock makes the dispute event wait (nothing written), then the step lands. With the lock removed: 30 passed, 1 failed, exit 1.
* R2-I2 (trust refusal untested): fixed with test "CDR review R2-I2": paying a Disputed invoice from trust gives 409 DISPUTED and no trust entry; an Open invoice is refused for another reason.
* R2-I3 (the statement's CARD_DISPUTE line is today's hold, dated at the newest step): resolved as a known limit (below), with a proposed X-row. Every reader agrees on what is owed now; only a reprint of a past period can move. Recommendation: X-CDR-STEPS, one statement line per dispute step carrying the change in the hold.
* R2-N1: the statement and summary header comments now name the two new line kinds.
* P1 (FO-7r S8 timing): the dispute line now starts from the firm's disputes (none: nothing read). `check_fo7r_statement` gives 46 passed, exit 0 on 6147523.

## Breaker round 2 findings, each answered once (broke 5629124daa63027b511eb89a698c1c2a0ff466f9: Changes)
* M1–M4 fixed, M5 accepted (breaker re-ran each). Residual of M5: nothing in the app reverses kept credit yet: in X-CDR-CREDIT below.
* R2-M1 (Major: a Written off invoice with a disputed card payment still took a hand or trust payment): fixed. The guards on a recorded payment, a trust payment and a write-off now test what an open dispute holds (`openDisputeMinor`, from the facts read), never the status word, because "Written off" and "Credited" outrank "Disputed". A lost dispute holds nothing open: the invoice is owed again and takes money (test R2-I2 keeps that). Test "CDR break R2-M1".
* R2-m1 (a Disputed invoice could be written off): fixed, 409 DISPUTED. Test "CDR break R2-m1".
* R2-m4 (a dispute that holds nothing still blocked payments): fixed by the same guard. Test "CDR break R2-m4".
* Mutation (the three guards back to the status word, the write-off guard off): 31 passed, 3 failed, exit 1; restored: 34 passed, 0 failed, exit 0.
* R2-m2 (the statement's dispute line is today's hold at the newest step's date): the same as review R2-I3, a known limit, X-CDR-STEPS.
* R2-m3 (kept credit plus a partial open dispute: the statement owes 300.00 where the other reads say 0; the line names all kept credit as unbacked): a known limit, in X-CDR-CREDIT.
* R2-n1 (dispute first: recording the payment still sends "payment succeeded" and the receipt): a known limit, in X-CDR-CREDIT's note; the payment did succeed at the processor.
* Checks on the fix: typecheck exit 0; check_connect_disputes_refunds 34/0 exit 0; r196_write_offs 40/0, fo7b_invoices 108/0, fo7t_money_out 51/0, fo7c_card_payments 57/0, fo7b_refunds 29/0, fo7q_reads 56/0, each exit 0.

## Tech lead's decision after round 2 (Lead 9, 14 Dec)
* Round 3 is a fresh reviewer's whole-head review ("money paths get a fresh full read"), posted as `Fresh reviewer: <verdict> <full head SHA>`.
* X-CDR-STEPS and X-CDR-CREDIT: yes, as later rows in the vendor-audit section. The Answers Lead added them word for word on the records branch claude/answers-records-1214-next (5dfb0441); this PR does not touch BACKLOG.md. The rows as added:

| X-CDR-STEPS | runtime (client money: statements; later) | **A statement reprinted for a past period never changes after a later dispute step.** Today the CARD_DISPUTE line is the hold now, dated at the dispute's newest step; a won dispute leaves no line. One statement line per dispute step, carrying the change in the hold (lag over `money_card_dispute` by seq). | A statement for a period printed before and after a later step (won, lost, amount changed) reads the same; the running balance never exceeds the invoice's due; a mutation (the hold now, not the step's change) FAILS. Stop after 3 tries. | From CONNECT-DISPUTES-REFUNDS review R2-I3, breaker R2-m2 · Touch: `reports/statement.ts`, tests · Size S |
| X-CDR-CREDIT | runtime (client money: credit; later; money path: Lead read + breaker) | **Credit kept from a payment the bank took back is never spent or shown as backed.** Credit kept from a disputed card payment can still be applied elsewhere; applying credit to an invoice with an open dispute has no DISPUTED refusal; nothing in the app reverses kept credit; with kept credit and a partial open dispute the statement owes 300.00 where the invoice, summary and ageing say 0, and the audit line names all kept credit as unbacked. Also: a dispute arriving first still sends "payment succeeded" and the receipt (decide the words). | Tests: credit from a disputed payment refused or held while the dispute is open; credit applied to an invoice with an open dispute → 409 DISPUTED; a reversal of kept credit as a new ledger row; the statement, invoice, summary and ageing agree in the kept-credit case; a mutation FAILS each. Stop after 3 tries. | From CONNECT-DISPUTES-REFUNDS review round 2, breaker M5 residual, R2-m3, R2-n1 · Touch: the credit path, `card/disputes.ts`, `reports/statement.ts`, tests · Size M |

## Fresh reviewer's findings (whole head 9c2b7d9e3a7bef89606f4024e65832c0b3bbb188: Changes), each answered once
* F-I1 (Important: "Fees collected" on both money dashboards still counted money the bank took back): fixed in `reports/metrics.ts` `collectedSql`. It takes off what a card dispute holds, at the dispute's newest step (the statement's CARD_DISPUTE term; per-step is X-CDR-STEPS), and a failed refund no longer counts as paid out (the limit this PR had named is closed, as in ageing). The comment "no dispute is recorded on main" is corrected. Test "CDR fresh review F-I1": that client's fees collected are 2,000.00. With `collectedSql` as on 9c2b7d9: 34 passed, 1 failed, exit 1.
* F-N1: `disputeOpen` and `disputedMinor` are required in `InvoiceFacts`, so a caller that leaves them out fails the typecheck (FO-7b's status table gives both).
* F-N2: the check lines above are re-run on the head.
* The fresh reviewer's questions for the tech lead (FO-7c part 3: one counted-refund rule as a Done-when line; ageing and summary count a Disputed invoice past due as overdue while the list's Overdue filter does not; the refunds and payments exports have no dispute or failed-refund rows): recorded here for the tech lead, no change in this PR.
* Checks on the fix: typecheck exit 0; check_connect_disputes_refunds 35/0, pfr2cm_metrics 46/0, fo7b_invoices 108/0, fo7r_statement 46/0, fo7r3_exports 49/0, each exit 0.

## Lead read (money path)
* Lead read the diff: the Answers Lead, for Lead 9, read the money and migration diff at ffcf3e9cb34a0c0b4e0148cf337fb622d4e14093: fine. Migration 20261214070000 (re-dated 20261214180000, then 20261214220000 on 14 Dec, then 20261215230000 on 15 Dec, the Lead's answers) is additive and walled (RLS forced, pf12 policy, firm-first trigger, firm_id in the foreign keys, xr_wall_reader's grant given and taken back in the file); rollback.sql restores `money_invoice_due` word for word; `money_invoice_due` differs from main's only by the failed-refund exclusion and `+ money_invoice_disputed`; `disputes.ts` reads from the rail on the event's own account, every lookup is firm-scoped, and the lock order is the trust lock, then the invoice row.
* Tail: 4086e1bd375ccf39de857ec4e12d7bfd31ae0a05 and every commit after ffcf3e9 touch only files under `product/qa/reviews/` (records); the Lead ruled that 4086e1bd carries the approval.

## Deviations and known limits
* Review R2-I3: the statement's CARD_DISPUTE line is today's hold, dated at the dispute's newest step, so a statement for a past period printed after a later step shows the later hold, and a won dispute leaves no line. Proposed X-row: X-CDR-STEPS.
* Left for an X-row (reviewer's questions): credit kept from a disputed payment can still be applied elsewhere, and applying client credit to a Disputed invoice has no DISPUTED refusal. Recommendation: one row, X-CDR-CREDIT.
* Not changed, on purpose: `money_refund_write`'s cap, `money_credit_kept_holds` and `ledger-check.ts` L4 still count a failed refund, so they refuse more, never less. The refund lines in `exports.ts` list the refund as it happened (fees collected in `metrics.ts` now leaves a failed one out: fresh review F-I1). No CARD refund can exist on main until FO-7c part 3. Recommendation: FO-7c part 3 swaps them for one "counted refund" rule.
* Breaker minors left, each with a reason: (a) the app role can set `seq` on a hand-written step: only the hook writes the table, and a step is insert-only; (b) a dispute on a deauthorized account is written on its receipt only (as payment events, `payments.ts` unread); (c) `prevented` counted as won: Unconfirmed, read from the status list in stripe 23.1.0 `Disputes.d.ts`; (d) an inquiry (`warning_*`) holds the full amount: cautious by choice (review question 2), wording for the Lead.
* `metrics.ts` MS-D24 "Disputed" count stays "not known"; the screens are X-12.
* Dispute on a payment that was already partly refunded: the hold is the dispute's own amount, capped at the payment.
* Fixtures are built from the `stripe` 23.1.0 types, not recorded from Stripe: docs.stripe.com is not on the cloud allowlist, and `stripe trigger` needs the founder's test keys. The real-Stripe proof is STRIPE-PROOF-TEST-MODE.

## Checks
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_connect_disputes_refunds.ts`: **35 passed, 0 failed, exit 0** (on the head after the fresh review's fixes; 29/0 on 6147523) (each Done-when bullet has a pass and a fail; also the SQL twin, `money_invoice_due` and the reports agree, the walls, the unsigned door, the insert-only rule, and one test per round-1 finding).
Mutation: the hook ignores dispute events (`dispute = false && CardDisputes.handles(ev.type)` in `card/account.ts` `receive`) → `check_connect_disputes_refunds.ts` **8 passed, 27 failed, exit 1** (both places in `card/account.ts`, `receive` and `handle`; run on the head after the fresh review's fixes; 7/15 on f173fd7); restored → 35 passed, exit 0.
* `npx prisma migrate diff` (scratch database with every migration → `prisma/schema`): nothing for the new tables.
* Suites: see the lines below.

Docs read: stripe@23.1.0 Events.d.ts (ChargeDisputeCreated/Updated/Closed, RefundFailed/Updated), Disputes.d.ts (Dispute.status, payment_intent, amount), Refunds.d.ts (status, failure_reason) — the package's own published types (docs.stripe.com not reachable on the cloud network)

Card unchanged: the frozen lines stay; this row's tables, entry points and test are in `MODULE.rows/CONNECT-DISPUTES-REFUNDS.md`.

On the demo: nothing new to click. The status filter has a "Disputed" choice, and an invoice reaches that state only through a signed Connect event (no Stripe account on the demo).

## Questions for the tech lead
* Round 3: the stop rule's 3 tries are used (round 2 was a Block). Question for the tech lead: allow round 3 (a diff-only review of the round-2 fixes) or name a fresh reviewer's whole-head review? Recommendation: a fresh whole-head review, since the money path changed twice.
* Money path: please read the diff before the Approve line (Lead read). The breaker report is attached on the PR.
* A Disputed invoice offers no Record payment or pay link (`OWING` stays Open, Overdue, Part paid). Recommendation: keep it that way until the dispute closes.

Live AI off, US$0. Staging only: no `cdk deploy` of production.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotJMkyUDC6v7kbkyaj
