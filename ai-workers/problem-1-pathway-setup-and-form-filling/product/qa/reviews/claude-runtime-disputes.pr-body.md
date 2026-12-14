Title: runtime: CONNECT-DISPUTES-REFUNDS — migration: a chargeback or a failed card refund never leaves an invoice paid (R1.57)

Migration (add-only: `20261214070000_client-money__connect_disputes_refunds`, with `rollback.sql`). Changed shared contracts: `ports/client-money.ts` (`StatusWord` gains "Disputed"), `ports/notifications.ts` (two kinds added).

## Explainer
What changed: the Connect webhook (`POST /api/hooks/stripe-connect`) now handles `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `refund.updated` and `refund.failed`. A dispute opened makes the invoice read **Disputed**, never Paid, with the amount outstanding again. A lost dispute records the reversal, and the amount stays outstanding. A won dispute makes it **Paid** again. A failed card refund stops counting as refunded, so the amount is owed back to the client again, and each Owner gets an alert.
Why: vendor audit item 3, plus the founder's ask on 14 Dec ("fix those real gaps … switch on those features, and test it"). Until now a chargeback left the invoice showing as paid.
What could break: invoice status and due amounts for invoices with a disputed card payment or a failed card refund. On main there are none: no dispute was ever recorded, and no card refund is ever written (FO-7c part 3 is not built). Every other invoice reads exactly as before.

## What and why (row CONNECT-DISPUTES-REFUNDS, word for word from origin/claude/answers-vendor-rows-1214)
Done when: Tests per event on the fake rail: invoice paid → dispute created → invoice reads disputed and the balance is outstanding; dispute lost → reversal recorded; dispute won → paid again; refund failed → the refund is undone and the alert shows. The same event twice changes nothing. A mutation (the dispute ignored) FAILS the dispute test. Unknown event types still ignored. Breaker report attached. Stop after 3 tries.

Stop after 3 tries (try 1 of 3 so far).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md ("dispute", "refund.failed"), open PRs (titles and branches: dispute, refund, stripe, connect), main's code (`api/src`, `ports`, `prisma/migrations`: "charge.dispute", "refund.failed", "dispute") and qa/BUGS.md; none (FO-7c: Connect built, no dispute handling; X-12: disputed-invoice screens, later; metrics.ts says "no dispute is recorded on main").

## Plan (as built)
1. **Rail** (`card/rail.ts`, `card/stripe-rail.ts`): `DISPUTE_EVENT_TYPES` and `REFUND_EVENT_TYPES`. The envelope names the event object's dispute id (`dp_`/`du_`) or refund id (`re_`), and anything else is null. New `readDispute` and `readRefund` calls on the fake and on the Stripe adapter (`disputes.retrieve` and `refunds.retrieve` on the connected account). Figures and states always come from the rail, never from the event body.
2. **Handler** (`card/disputes.ts`, `CardDisputes`): called inside the hook's own transaction, after the signature check, with the `webhook_receipt` stored once, so an event id is handled once.
   * A dispute is matched to this firm's CARD payment into OPERATING by its payment intent. Stripe's status is mapped to OPEN, WON or LOST (won, warning_closed and prevented count as WON; lost is LOST; every other word, including future ones, is OPEN, so never paid). A new step is written only when the state differs from the newest one, so out-of-order or repeated events converge. Each step gets one audit line on the invoice. OPEN and LOST alert each Owner.
   * A refund read as failed or canceled, if it is one of this firm's CARD refunds (`stripe_refund_id`), gets one `money_refund_failure` row, one audit line and an Owner alert. Anything else is ignored, with a reason on the receipt.
3. **Data** (migration): `money_card_dispute` (insert-only steps; `seq` gives the order; the database refuses a dispute on a non-card or trust payment, another currency, or more than the payment). `money_refund_failure` (insert-only, once per refund, CARD refunds only). Both sit behind PF-12's walls, and both trigger functions run as `xr_wall_reader`. `money_invoice_disputed` and `money_invoice_dispute_open` are new; `money_invoice_due` now holds disputes back and leaves failed refunds out.
4. **Reads**: `invoices/facts.ts` and its SQL twin `reads/status-sql.ts` take OPEN and LOST disputes out of "paid", drop failed refunds from "refunded", and give the status word "Disputed" when a dispute is open. `card/pay.ts` refuses a new card pay link on a Disputed invoice (code `DISPUTED`, so no double charge). The web contract has the word, its tone and its hint. The `status=DISPUTED` filter is accepted.
5. **Wiring**: `features/client-money-card.ts` passes `CardDisputes` (rail, audit, notifications) into `PaymentAccounts`.

## Deviations and known limits
* Not changed, on purpose: `money_refund_write`'s cap and `money_credit_kept_holds` still count a failed refund, so they refuse more, never less. The reports' refund sums (`metrics.ts`, `statement.ts`, `exports.ts`, `ledger-check.ts` L4) also still count it. No CARD refund can exist on main until FO-7c part 3, so this changes nothing today. Recommendation: FO-7c part 3 swaps them for one "counted refund" rule.
* Disputed money is not marked on the reports yet. `metrics.ts` MS-D24 "Disputed" stays "not known", and the screens are X-12.
* Dispute on a payment that was already partly refunded: the hold is the dispute's own amount, capped at the payment.
* Fixtures are built from the `stripe` 23.1.0 types, not recorded from Stripe: docs.stripe.com is not on the cloud allowlist, and `stripe trigger` needs the founder's test keys. The real-Stripe proof is STRIPE-PROOF-TEST-MODE.

## Checks
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_connect_disputes_refunds.ts`: **22 passed, 0 failed, exit 0** (each Done-when bullet has a pass and a fail; also the SQL twin and `money_invoice_due` agree, the walls, the unsigned door, the insert-only rule).
Mutation: the hook ignores dispute events (`dispute = false && CardDisputes.handles(ev.type)` in `card/account.ts` `receive`) → `check_connect_disputes_refunds.ts` **7 passed, 15 failed, exit 1** ("CDR dispute pass … FAIL"); restored → 22 passed, exit 0.
* `npx prisma migrate diff` (scratch database with every migration → `prisma/schema`): nothing for the new tables.
* Suites: see the lines below.

Docs read: stripe@23.1.0 Events.d.ts (ChargeDisputeCreated/Updated/Closed, RefundFailed/Updated), Disputes.d.ts (Dispute.status, payment_intent, amount), Refunds.d.ts (status, failure_reason) — the package's own published types (docs.stripe.com not reachable on the cloud network)

Card unchanged: the frozen lines stay; this row's tables, entry points and test are in `MODULE.rows/CONNECT-DISPUTES-REFUNDS.md`.

On the demo: nothing new to click. The status filter has a "Disputed" choice, and an invoice reaches that state only through a signed Connect event (no Stripe account on the demo).

## Questions for the tech lead
* Money path: please read the diff before the Approve line (Lead read). The breaker report is attached on the PR.
* A Disputed invoice offers no Record payment or pay link (`OWING` stays Open, Overdue, Part paid). Recommendation: keep it that way until the dispute closes.

Live AI off, US$0. Staging only: no `cdk deploy` of production.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotJMkyUDC6v7kbkyaj
