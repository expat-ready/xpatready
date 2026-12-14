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
