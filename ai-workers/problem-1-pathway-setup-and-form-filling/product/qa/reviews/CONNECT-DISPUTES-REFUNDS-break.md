# Break report: CONNECT-DISPUTES-REFUNDS (Connect disputes and failed card refunds, R1.57)

SHA: f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b (branch claude/runtime-disputes). Breaker run, 14 Dec 2026. Nothing in the repository was changed by this run.

**Harness.** This is the row's own `tests/check_connect_disputes_refunds.ts` setup with absolute imports: a scratch Postgres on 127.0.0.1:54329 with every migration, the Nest app with the hook, and the fake rail signing each event. The attacks ran after its setup. The scratch file, outside the repo, is `/tmp/claude-0/s/847376426243/scratchpad/breaker/attack.ts` (`head.ts` + `mid.ts` + `tail.ts`). The row's own check passed first (22 passed, 0 failed). Every result below is a line the harness printed (`INFO Xn …`). "facts" is `invoiceFacts`, "sql" is `statusSql` + `FACTS_LATERAL`, and "due_fn" is `money_invoice_due`. Paths are under `prototype/studio/`.

## Findings

### M1 (Major): a dispute that arrives before its payment is recorded is dropped, and the invoice then reads Paid while the bank holds the money
* Repro (X3): open a hosted payment, then pay it on the rail with `pageEvent(id,"pay")`, but hold back that event. Set `rail.dispute(acct, pi, "dp_X3", "needs_response")` and POST `charge.dispute.created` for dp_X3. Then POST the held payment event.
* Expected: the invoice reads Disputed, with 1,000.00 outstanding. At the least the dispute event is retried, or it is picked up when the payment lands.
* Actual: the dispute answers 200 with outcome `a dispute naming no card payment of this firm: ignored`. The receipt is stored, so the processor's retry answers `{"duplicate":true}`. After the payment is recorded, the invoice reads `facts=Paid due=0 | sql=Paid due_fn=0`, and nothing re-reads the dispute. It stays Paid until a later `charge.dispute.updated` or `.closed` arrives, which can be weeks away. If the close is a win, the code at `card/disputes.ts:78-81` writes no step at all.
* Cause: `card/disputes.ts:73` returns a "handled" outcome when no payment matches, and the receipt is committed (`card/account.ts:148-155`). The payment path (`card/payments.ts`, and the poll in `card/poll.ts`) never asks the rail whether the intent is disputed. Stripe does not promise event order, and a payment that the poll records late is exactly the case where the dispute can come first.

### M2 (Major): a payment already charged back can still be refunded in full, so the client is paid back twice
* Repro (X4): pay by card, then set the rail to `lost` and POST `charge.dispute.closed` (a LOST step is written). Call `Refunds.standing(payment)`, then `Refunds.refund(ctx, payment, {amountMinor:100000, method:"BANK_TRANSFER", …})`.
* Expected: what is left to refund excludes the amount the bank took back (0 here), so the refund is refused with OVER_REFUND.
* Actual: `standing` gives `{"refundableMinor":100000}`, so the screen offers Refund. The refund is ACCEPTED, and the invoice then reads `facts=Refunded paid=-100000 due=200000`. The firm has paid out 2,000.00 on a 1,000.00 payment.
* Cause: `invoices/refunds.ts:164-165` (`leftToRefund`) and `money_refund_write` (migration 20261115042334, l.1062-1064) count payments less refunds and ignore `money_card_dispute`. The PR's known limits name the failed-refund side of these caps, but not disputes.

### M3 (Major): after a chargeback, a partly refunded payment reads "Refunded" (settled, takes no payment) while more than the invoice total is due
* Repro (X1): pay by card (1,000.00), then add an OFFLINE refund of 400.00. Then set the rail dispute to 1,000.00 and POST created, then closed as lost. Stripe can dispute the whole charge after a partial refund. The PR says "the hold is the dispute's own amount, capped at the payment", which allows this.
* Actual: while the dispute is OPEN the invoice reads `Disputed paid=-40000 due=140000`. After LOST it reads `facts=Refunded … due=140000 | sql=Refunded due_fn=140000`, and `notPayable` gives `SETTLED` ("INV-0001 is refunded: it takes no payment"). X4 reads the same way: Refunded with 2,000.00 due.
* Expected: a status word that does not say settled while money is due, and a due amount no greater than the open amount. Either cap the hold at payment less counted refunds, or put a LOST step ahead of the "Refunded" rule.
* Cause: `invoices/facts.ts` (`paidMinor = operating - refunded - disputed …`) feeds `invoiceStatus` (`ports/client-money.ts:81`, `refunded > 0 && paid <= 0` → Refunded). `reads/status-sql.ts` gives the same word, so the two reads agree on the wrong word.

### M4 (Major): a Disputed invoice still takes offline and trust payments through the API, and trust money pays an invoice that is later paid again when the dispute is won
* Repro (X5): pay by card, then open a dispute (the invoice reads Disputed, 1,000.00 due). `InvoiceMoney.record(…, {receivedInto:"OPERATING", 50000})` and `{receivedInto:"TRUST", 50000}` are both ACCEPTED. Then set the rail to `won` and POST closed.
* Actual: the invoice reads `Paid paid=200000 extra=100000 | due_fn=-100000`, and `money_trust_paid` = 500.00. Client trust money has been applied to fees that were already paid, and nothing refuses it. Paying from trust (`trust/money-out.ts:123-127`) checks only `dueMinor`, which a dispute raises.
* Expected: the server refuses a payment and a trust application on a Disputed invoice, as the PR says the screen does ("A Disputed invoice offers no Record payment or pay link"), or at least refuses trust money there. `invoices/money.ts:116` refuses only Credited. The pay-link guard (`card/pay.ts:73-74`) is the only server-side refusal.

### M5 (Major): a dispute breaks the kept-credit rule, so credit kept from a payment survives that payment's chargeback and can be spent
* Repro (X6): pay by card (1,000.00), then record a 500.00 overpayment and `Refunds.choose(KEEP_AS_CREDIT)`. Set the rail to lost and POST closed. Then insert an APPLIED −500.00 on another invoice of the same client.
* Actual: the dispute step is written with no check, and the invoice reads Part paid with 500.00 due. Applying the credit is ACCEPTED, so the same 500.00 is counted both as paid on invoice 1 and as credit on invoice 2. `money_credit_kept_holds(A, inv)` now raises ("must stay paid over … (now -500.00): reverse the kept credit first"). Every later refund, trust entry or line change on that invoice is refused until the credit is unwound by hand.
* Cause: the trigger `money_card_dispute_write` (migration 20261214070000) never calls `money_credit_kept_holds`, which the other writers do.

### Minor and Nit
* **m1 (Minor):** disputes are capped one row at a time, never in total. Two dispute ids on one 1,000.00 payment (X2) give `Disputed due=200000`. Stripe allows one dispute per charge, so this is reachable only through a misbehaving rail or the SQL path. Trigger `money_card_dispute_write` checks `NEW.amount_minor > p.amount_minor` only.
* **m2 (Minor):** the app role can set `seq` (X10: `insert … (seq, …) values (999999999, …)` accepted). Because "newest step = max seq", a hand-written step with a huge `seq` would pin a dispute's state for good. The trigger forces `created_at` (that held) but not `seq`, although the migration says "the order [is] the database's".
* **m3 (Minor):** a dispute on an account that can no longer be read (X13, deauthorized) is stored as handled ("the dispute was not recorded"). The retry is a duplicate and no Owner is told, so the invoice stays Paid. `card/disputes.ts:60` says "a person checks", but no person is alerted.
* **m4 (Minor, Unconfirmed):** `prevented` → WON (`card/disputes.ts:34`) has no source. Stripe 23.1.0's `Disputes.d.ts:95` lists the word without its meaning. If "prevented" means the charge was refunded through a prevention service, the invoice would read Paid while the money went back.
* **m5 (Minor):** inquiries (`warning_needs_response`) hold the full amount and read Disputed, although no money has moved yet at Stripe. Together with M4, this invites a second payment. It is a design reading, so name it in the PR.
* **n1 (Nit):** a rail amount of 0 is recorded as a 0.01 hold, `OPEN/1` (X11; `card/disputes.ts:75` `Math.max(…,1)`). Each change of amount writes one more audit line on the invoice (6 lines for one dispute in X11).

## What held
* The invoice never read Paid while the processor said the dispute was open, once the payment was recorded first. That held after replays, after closed-before-created, and after won→lost→appeal (X11 steps `OPEN,WON,LOST,OPEN` → Disputed).
* Concurrency: 12 deliveries at once (6 of the same id, 6 distinct) gave one OPEN step and one audit line. 12 refund events at once gave one `money_refund_failure` row and one line (X7). A refund later read as succeeded does not undo the failure a second time.
* Forged bodies: the figures and state always come from the rail. A refund id inside a dispute event, an id of 65 characters, and a null account were each ignored with 200. A stale signature got 400 (X12).
* Cross-firm: account A's dispute naming B's intent was ignored, and B stayed Paid (X9). RLS: B reads 0 of A's rows, `money_invoice_disputed(A,…)` as B gives 0, and an insert naming A as B is refused by policy (X10).
* Insert-only: UPDATE and DELETE are refused by the trigger. TRUNCATE, DISABLE TRIGGER and `session_replication_role` are refused for `xr_app` (X10).
* A failure on an OFFLINE refund is refused by the database, `stripe_refund_id` on OFFLINE is refused by the route check, and an unknown `re_` is ignored (X8). The case of a dispute larger than its payment is capped.
* No 500 was found: an unknown dispute, an unknown refund, another currency and a gone account each answer 200 with a reason.
* The SQL twin, the facts and `money_invoice_due` agreed in every scenario (X1-X11). The function is signed, the facts take max(0).

Breaker: Changes f173fd7d32d1bc2d0a1b0d56ea1561d869b8605b. Major: M1 a dispute before its payment is dropped (Paid while disputed) · M2 a refund ignores chargebacks (paid back twice) · M3 LOST on a partly refunded payment reads Refunded/SETTLED with more than the total due · M4 offline and trust payments accepted on a Disputed invoice (trust pays fees later paid) · M5 a dispute breaks the kept-credit rule (credit spent twice).

## Round 2 (5629124)
SHA 5629124daa63027b511eb89a698c1c2a0ff466f9, diff from f173fd7 only. Breaker run, 14 Dec 2026. The branch moved on in the shared checkout during the run (6147523, acefeeb, adecb4f), so every result below comes from a `git archive` copy of 5629124 in the scratchpad. The harness is the 5629124 check's own setup with absolute imports into that copy: `/tmp/claude-0/s/847376426243/scratchpad/breaker/attack3.ts`, output `out3.txt`. The row's own check gives 31 passed, 0 failed. One mistake by this run: a scratch copy of the check (`tests/.cdr_tmp_breaker.ts`) was briefly left in the working tree. The builder's commit acefeeb picked it up, and adecb4f took it out of the index. The working copy is removed and the tree is clean.

### Round 1 reproductions, re-run
* **M1: fixed.** X3 (dispute before payment): `recorded CAD 1,000.00 from dispute event …; dispute OPEN`. The late payment event records nothing more: one payment, `Disputed due=100000`, and the processor's retry is a duplicate.
* **M2: fixed.** X4 (refund after a lost dispute): `standing` gives `refundableMinor 0`, and the refund is refused with 409 OVER_REFUND (`leftMinor 0`).
* **M3: fixed.** X1 (400 refunded offline, then 1,000 lost): `Open paid=0 due=100000`. The sql read and `money_invoice_due` agree, and the invoice takes a pay link again. Two disputes on one payment (X2) give `due=100000`, so breaker m1 is also fixed.
* **M4: fixed for the Disputed word.** X5 and Y5: record (bank transfer, cheque or trust) and `applyTrust` on a Disputed invoice each get 409 DISPUTED, and nothing is written. But see R2-M1: the guard keys on the status word.
* **M5: accepted with the stated reason** (a chargeback can't be refused). X6 is unchanged: the step is written, and applying the kept credit by SQL is still accepted. The lost/opened line now names the credit to reverse. Residual: no route in `api/src` writes a REVERSED credit entry, so the remedy the line and the alert name has no action in the app. The wording "reverse the kept credit first" was already used before this row, and see R2-m3 for the amount.

### New findings
**R2-M1 (Major): an invoice that reads "Written off" with a disputed card payment still takes trust money. After the dispute is won, the same fees are paid twice (M4's harm through status order).**
* Repro (Y6), every step through the app's own services: invoice 1,000.00; record a bank transfer of 500.00 and pay the other 500.00 by card; refund the bank 500.00; `WriteOffs.writeOff` writes off the 500.00 now due. The card's 500.00 is then disputed (`needs_response`): the invoice reads `Written off`, `due=50000`, `due_fn=50000`. `applyTrust` 500.00 is ACCEPTED, and so are a trust-received payment and a bank payment of 500.00 each. The dispute is won: `Written off paid=150000 extra=100000`, `money_trust_paid` 500.00.
* Effect: client trust money paid fees that the won card payment also covers. The whole lifecycle stays in the "Written off" word, which takes no pay link (`SETTLED`).
* Cause: the new guards test `statusWord === "Disputed"` (`invoices/money.ts:121`, `trust/money-out.ts:125`). Review question 3 put "Written off" (and "Credited") ahead of Disputed (`ports/client-money.ts:80-82`), so an open dispute is invisible to both guards whenever the word is "Written off". The guard should read the dispute itself (`disputeOpen`, or `money_invoice_disputed` > 0), not the word.

**R2-m1 (Minor): a write-off is accepted on a Disputed invoice and hides the open dispute.** Y5: a Disputed invoice is written off for 1,000.00, which is the amount the bank holds. The invoice then reads `Written off due=0`, and a hand payment of 1,000.00 is accepted. After the dispute is won it reads `Written off extra=200000`. `write-offs/write-off.ts:45` refuses only an invoice already written off.

**R2-m2 (Minor): the statement's CARD_DISPUTE line carries today's hold at the date of the dispute's newest step, so the running balance and past periods are rewritten.**
* Repro (Y7): a CARD refund of 1,000.00, then a dispute opens (hold capped at 0); 1.1 s later the refund fails. Lines: `REFUND:100000→100000 | CARD_DISPUTE:100000→200000 | REFUND_FAILED:-100000→100000`, so a statement cut between the two shows 2,000.00 owed on a 1,000.00 invoice. Y8: a dispute opened and later won loses its line entirely, so a reprint of the period in which it was open no longer shows it.
* Cause: `reports/statement.ts:133` takes `money_payment_disputed` (now) at `d.at` (the newest step).

**R2-m3 (Minor): kept credit plus a partial dispute: the statement disagrees with the invoice, the summary and the ageing report, and the line overstates the unbacked credit.**
* Repro (Y9): 1,500.00 paid by card on a 1,000.00 invoice, 500.00 kept as credit, then 300.00 disputed (open). Invoice `due=0`, summary owed 0, ageing 0, `due_fn=-20000`; the statement's closing balance is 300.00 (`…KEPT_AS_CREDIT:50000→0 | CARD_DISPUTE:30000→30000`).
* The line says "CAD 500.00 kept as credit … is no longer backed", but only 300.00 is unbacked (`card/disputes.ts:100-102` sums the kept credit, not min(kept, hold)). The I1 claim that "they say the same" fails in this combination.

**R2-m4 (Minor): an open dispute that holds nothing still blocks money in.** Y1: a payment refunded in full by card, then a dispute is opened. The hold is 0, because Stripe caps a dispute at the charge less its refunds. The invoice reads `Disputed due=100000`, and a bank transfer of 1,000.00 is refused with 409 DISPUTED, although the bank holds nothing. `money_invoice_dispute_open` ignores the cap.

**R2-n1 (Nit): when the dispute comes first, the client is still thanked for paying.** Y4e: the payment the dispute path records emits `payment.succeeded` and `invoice.paid`, and queues the client's card receipt email (`card/payments.ts:80`). By then the dispute is already known.

### What held (round 2)
* The M1 path never records the wrong thing: another firm's intent on this account (Y4a: not recorded, `other_firm`, B stays Open); an intent that has not succeeded (Y4b: ignored); a deposit invoice (Y4c), USD on a CAD invoice (Y4d), an unknown invoice (Y4h): each `notRecorded` with its reason, written down once across a dispute event, an update and a late payment event; a Credited invoice (Y4g): recorded as extra, then held.
* Double-recording: dispute first, then the checkout event and the payment-intent event (Y4e), gives one payment. Two dispute events and two payment events at once (Y4f) give one payment, one OPEN step and status 200 each.
* `money_payment_disputed` caps: 300 open plus a 700.00 refund (Y2): the offer is exactly 700.00, 701.00 is refused, LOST reads `Open due=100000`; a 400.00 refund, 600 lost and 600 open (Y3): hold 600, 0 left to refund; a failed CARD refund (Y1): the hold rises to 1,000.00 when it fails, and LOST reads `Open due=100000`.
* Facts, the sql read, `money_invoice_due`, the summary, the statement's closing balance and the ageing report agreed in Y1, Y2, Y3, Y7 and Y8. The exception is the kept-credit case in R2-m3.
* Status order: Credited outranks Disputed and still refuses a recorded payment. A dispute first seen as lost before its payment (Y10) records the payment, then LOST, and reads Open with 1,000.00 due.

Breaker: Changes 5629124daa63027b511eb89a698c1c2a0ff466f9. M1-M4 fixed, M5 accepted. New Major R2-M1: a trust payment is accepted on a "Written off" invoice whose card payment is disputed, so the fees are paid twice when the dispute is won. The guards read the status word, not the dispute.
