# FO-7c2b part 1 review, fresh reviewer (REVIEW.md §6): a card payment recorded from the processor's event

0 Important, 2 Nit, 0 Pre-existing

* **Head reviewed (whole head, not a diff round):** `c4e021efc6df0a069b9746498a79485b1bbc9e9a` on `claude/eloquent-curie-bdmjo5`, base `331ca3733` (`git diff 331ca3733..c4e021efc`). I had no earlier round on this PR. I read the earlier rounds (`review-part2b-1.md`, `review-part2b-2.md`, `break-report-part2b-1.md`, `break-report-part2b-2.md`) for context and judged the code myself. No finding from those rounds is repeated here.
* **The bar:** row FO-7c2b Part 1 (`design/backlog-drafts-S1-2026-12-02.md` §3); `shape-r1.57.md` row 2 with Q2 (one additive recorder method) and Q3 (a decline is an audit line plus `payment.failed`, with no migration); Lead 5 on #3633 (money above what is due is extra); P-567 (3) (card money never goes into trust). This is a **risky PR** (money, a public hook route, a new bypass use), so REVIEW.md §5 applies.
* **What I ran** (Postgres on :54329, scratch databases each dropped afterwards; the builder's port range 4430-4439; never :4400):

| Check | Result |
|---|---|
| `tests/check_fo7c2b_card_event.ts` (run twice) | 43/0, 43/0 |
| `tests/check_fo7c_card_payments.ts` / `check_fo7c_pay_link.ts` / `check_bypass_uses.ts` | 43/0 / 52/0 / 52/0 |
| `tests/check_fo7b_invoices.ts` (proves `record` behaves the same after `book` was extracted) | 108/0 |
| `tests/check_features_registry.ts` | 27/0 |
| Full app started from `api/src/main.ts` on :4431 against a migrated scratch database. This was needed because the new test builds `PaymentAccounts` and `CardPoll` by hand, so it never exercises the real start-up wiring in `features/client-money-card.ts` | Started cleanly with no injection error. `platform_jobs.schedule` holds `client_money.card_poll`, `23 * * * *`, UTC. With no key set, the hook answers 503 (`notReady`), as before this PR |

## What holds (checked in the code)
* **Recorded from the processor's word, never from the redirect.** `card/payments.ts:164-179`: the intent is read again from the account that sent the event, and its amount and currency come from the processor, never from the event's body. The firm comes from the account (`firmOfAccount`), the account row is checked again inside that firm's scope, and the metadata's `firm_id` must equal the account's firm (DW4, `payments.ts:187`).
* **One payment per intent.** Before the lock and again under it, `recordCard` looks for a payment already holding the intent's id (`invoices/money.ts:581-592`). The hook takes the firm's account lock, then the trust lock, then the invoice row. The poll and a staff `record` both take the trust lock, then the invoice row. No path takes these locks in the opposite order. The unique `stripe_payment_intent_id` per firm is the backstop. A receipt and the payment are written in one transaction, so a failure rolls both back and the processor's retry handles the event again.
* **Never into trust.** `recordCard` hard-codes `OPERATING` and refuses a deposit invoice. `book` is the body `record` had before, moved without change (FO-7b's 108 checks pass). Money past what is due is FO-7b's extra, whatever the invoice's state (Lead 5).
* **A declined card.** `payments.ts:198-210` writes one `payment.card_failed` audit line, carrying the processor's words and a code checked against `^[a-z0-9_]{1,60}$`. It also writes one `payment.failed` event (`PaymentFailedPayload`: ids, figures and the code; no words). No migration. The pay answer (`pay.ts:157`) and the staff invoice read (`drafts.ts:503`) show the newest decline through `card/failures.ts`. Events that arrive in the wrong order are safe: a decline event read after the same intent succeeded records the payment (or "already recorded"), never a decline.
* **The poll.** It only reads firm id and account id, through the declared bypass use `job:client_money.card_poll`, checks each firm with `touchEachFirm`, then does each account's work inside `withFirm`. A failing account or intent never stops the others. It only looks at intents our pay page made for this firm.
* **Rule 80 (no new account, key or purchase, P-551, P-821):** no key, account or paid plan is added. **Rule 12 (every file in the diff belongs to the row):** every file is the row's own (code, test, fixtures, its review and break records).

## Findings

**1. Nit: the card receipt the client receives says "by CARD"** (`api/src/client-money/invoices/documents.ts:40`, reached for the first time by this diff through `invoices/money.ts:607-611` `sendCardReceipt` and the receipt PDF). Bug class: missing word for a code. `METHOD` has no `CARD` entry, so `receiptData` falls back to the raw code. The emailed receipt and its PDF then read "Received: CAD 1,000.00 by CARD on …" (`samples/client-money-wording/receipt.txt`). The staff screens already say "Card" (`web/src/modules/client-money/payments/contract.ts:15`). Fix: add `CARD: "card"` to `METHOD`, plus one check in `check_fo7c2b_card_event.ts` that the card payment's receipt data reads "card".

**2. Nit: a decline event that arrives late, for an older pay page, shows "declined" on an invoice already paid by card** (`api/src/client-money/card/failures.ts:73-74`). Bug class: ordered by when the line was written, not by when the attempt happened. `lastCardFailure` hides a decline only when a payment was created after the decline's audit line. Here is how it goes wrong. Pay page 1's intent is declined, but its `payment_intent.payment_failed` is delayed (the hook was down, and the processor retries for up to three days). The client then pays on page 2. When page 1's event finally lands, `declined()` writes a newer `payment.card_failed` line, because that intent still reads `requires_payment_method` with its failure. From then on, the staff invoice read (`drafts.ts:503`, status `ISSUED` covers a paid invoice) shows `cardFailure` with nothing due. The client's pay answer is not affected: a settled link is not found. No money is wrong. Fix: in `lastCardFailure`, return null when the invoice has nothing due, or skip the audit line in `declined()` when the invoice already holds a payment.

## Questions (left-out work, REVIEW.md §1)
* Part 2 (the copy's fake pay page, `check_fo7c2b_fake_pay_page.ts`, j_61 W5) is the next PR, as the row says.
* The `payment.card_not_recorded` lines ("Refund it …", "check it in the firm's own dashboard") reach no screen or Needs you item yet. Already asked in round 1's Questions; it still needs a row.
* `stripe-rail.ts:4` still says "NOT PROVEN ON STRIPE YET": `readPaymentIntent` and `listSucceededIntents` have been run only against canned answers and fixtures built from the library's types (the fixtures say they were not recorded from Stripe). A run on the founder's test account is still owed before real money goes through this path.
* The processor call made inside the hook's 30-second transaction stays the tech lead's note (break round 1). It is not raised again here.

## Journey test (reviewer role)
**Not scored: part 1 has no screen.** The client's pay page and the copy's fake pay page come in part 2, so the journey-test skill's browser walk, axe checks, screen sizes and visual criteria cannot be run, and a score out of 10 would be invented. I walked the API-level journey through the suite and the started app: pay link, card paid, client returns with no event (unpaid), event (paid once, receipt, link settled), decline words, a later paid attempt, a missed event picked up by the poll, and the poll run twice. It found Nit 2 and no break. I wrote no separate journey-test report. FO-7c2b's one journey score belongs with part 2's check, where j_61 W5 can be walked, as rounds 1 and 2 also said.

**Verdict: Approve.** No Important is open (risky PR, REVIEW.md §5 met). The two Nits are safe to leave or fix in part 2. This approval covers `c4e021efc6df0a069b9746498a79485b1bbc9e9a` only.

Fresh reviewer: Approve c4e021efc6df0a069b9746498a79485b1bbc9e9a
