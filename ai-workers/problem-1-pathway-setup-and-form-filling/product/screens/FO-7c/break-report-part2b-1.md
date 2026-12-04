# FO-7c part 2b, part 1 (FO-7c2b): break report, round 1 (money; a public route)

**Head:** `cdaf9b448066971f386e728bdad3e3f3917a2e69` (branch `claude/eloquent-curie-bdmjo5`), base `331ca3733`. No screen in this part, so it was broken through the hook, the services and the poll.
**Method:** scratch harnesses `probe1.ts` and `probe2.ts` in the session scratchpad (not in the repo). `probe1.ts` is the setup of `tests/check_fo7c2b_card_event.ts` lines 1-132 with attacks added. It runs on its own scratch database on 127.0.0.1:54329 (dropped afterwards) with Nest on an ephemeral port, never :4400. It uses the fake rail. Where the Stripe adapter matters, `StripeCardRail.fromKey(…, fetchFn)` gets canned answers, with no network, no key and US$0. The builder's own check gives 26 passed, 0 failed.

## Verdict: **Request changes** (no Blocker, 2 Major, 4 Minor)

## Major

**M1. Every one of the firm's own charges on its account (not made by our pay page) writes "Refund it from the payment account" through the hook.** payments.ts:58-59. The poll skips these charges (poll.ts:57), but the hook does not.
* Steps (probe1 A1):
  1. On acctA, create a hosted payment with `metadata: {}` (the firm's own sale, CAD 77.00) and make it succeed.
  2. POST signed `payment_intent.succeeded` for it, then `checkout.session.completed` for it.
* Expected: as the poll does, the charge is not ours, so nothing is written down (the row: "only intents our pay page made … the firm's other charges on its own account are not ours to record").
* Actual: 200 each. One `payment.card_not_recorded` line on firm A: "A card payment of CAD 77.00 was taken on this firm's account but not recorded: the payment names another firm (or none); nothing was paid. Refund it from the payment account." There is also a `card_payment_not_recorded` warn log.
* Why Major: Connect sends every payment event of the account, and firms have the full dashboard (controller properties), so each unrelated sale tells a person to refund a real customer's money. The DW4 line should be written only when the metadata names an invoice (an `invoice_id`) or another firm, not when it names neither.

**M2. The Stripe adapter throws plain errors where the fake throws `RailAccountGone` or answers. This makes the hook answer 500 forever (Stripe retries for 3 days) and aborts the poll for the whole account every hour.** stripe-rail.ts:9 (`currencyOf` throws `Error("a payment in EUR is not ours")`), stripe-rail.ts:78 and :80-83 (no mapping of a revoked account to `RailAccountGone`, unlike `readAccount` at :37-40).
* Steps (probe1 A2): a `payment_intent.succeeded` for an EUR intent on acctA (the firm's own sale) goes through `PaymentAccounts.receive` with the adapter's `readPaymentIntent`.
  * Actual: `receive` throws "a payment in EUR is not ours". In the app this is a 500, no receipt is stored, and every retry does the same.
  * Poll with the adapter's `listSucceededIntents`: the account lists one EUR sale beside a missed CAD pay-page intent (`firm_id`=A, `invoice_id`=I). Actual: `{accounts:2, recorded:0, failed:2}`, and the CAD intent is never recorded. For 73 h (the lookback) every hourly run fails that account.
* Steps (probe2): the adapter with a 403 `account_invalid` answer.
  * Actual: `readAccount` maps it to `RailAccountGone`, but `readPaymentIntent` and `listSucceededIntents` throw `StripePermissionError`.
  * Effect: a payment event delivered or retried after the firm removed our platform gets a 500 on every retry, where the fake gives "the account cannot be read: nothing recorded".
* Expected: a foreign-currency or not-ours intent is skipped (as metadata is), and a revoked account is gone. Only transient errors should cause a retry.
* Why Major: the Connect endpoint is shared by all firms, and Stripe disables an endpoint after repeated failures, which stops every firm's account and payment events. The fake hides both cases (its `Currency` is CAD|USD only, and its gone check is in `have()`), so no test can catch this.

## Minor

**m1. The decline-words filter misses card-shaped digits it claims to cut, and it keeps direction-changing characters on the public page.** payments.ts:34: the digit rule runs before `\s+` is collapsed and allows one separator only.
* Steps (probe1 A7): decline with "Card 4242  4242  4242  4242 was declined" (two spaces between groups), then POST `payment_intent.payment_failed` and GET `/api/public/pay/:token`.
* Actual: `declined` and the audit `detail.words` are "Card 4242 4242 4242 4242 was declined", so the number is stored and shown.
* Also passed through unchanged: `4242.4242.4242.4242`, full-width `４２４２…` (16 digits), the expiry `12-34`, and U+202E/U+202C (the other money text fields refuse these through `money_text_ok`).
* Minor because Stripe's `last_payment_error.message` is not expected to carry card data. Still, the rule "never card data, any long run of digits cut out" does not hold.

**m2. A staff payment whose idempotency key is `card:<intent id>` stops that card payment from ever being recorded: the hook answers 500 forever and the poll fails that account.** money.ts:158 books with key `card:${intentId}` without checking it, and the key pattern `^[A-Za-z0-9:._-]{8,200}$` lets staff use that prefix.
* Steps (probe1 A10):
  1. `money.record(...)` on another invoice with `{ method: "E_TRANSFER", amountMinor: 1000, idempotencyKey: "card:pi_FakeN" }` is accepted.
  2. Then the card on pi_FakeN succeeds and the event is posted twice.
* Actual: 500, 500. No receipt and no payment. `poll.run()` gives `failed: 1`, and the intents listed after it on that account are not reached (poll.ts:56-63 throws out of the loop).
* Minor: this needs an insider who knows the intent id. It is a "500 forever" all the same.

**m3. A paid card whose account can no longer be read is marked handled with nothing written down for a person.** payments.ts:48.
* Steps (probe1 A11): firm B's page succeeds, the account is deauthorized, then the event arrives.
* Actual: 200, receipt outcome "the account cannot be read: nothing recorded", 0 `payment.card_not_recorded`, the invoice still unpaid. The poll skips this account too (RailAccountGone → 0 at poll.ts:54, and DISCONNECTED is not listed).
* Expected: the row's "what cannot be booked → one audit line for a person" (the event names the intent, so a line on the firm is possible).

**m4. An event naming an intent the account cannot find answers 500 forever.** payments.ts:48 rethrows anything that is not `RailAccountGone`.
* Steps (probe1 A12 r3): a signed acctA `payment_intent.succeeded` naming `pi_Fake1` (an intent not on acctA).
* Actual: 500, no receipt, so the retries repeat. Stripe returns `resource_missing` (StripeInvalidRequestError) here too.
* Minor because only a Stripe-signed event can name such an intent. A 4xx-class rail answer should be recorded as handled with its reason, not retried.

**Not reproduced (note only):** the hook calls Stripe inside the hook's 30 s transaction while it holds the firm lock (account.ts:136-141). The adapter's 10 s timeout with 2 retries can go past 30 s, which rolls back and causes a retry. The retry recovers.

## What held
* **Same payment twice:** the event, the poll and a second event of the same intent, all at once (`Promise.all` of `checkout.session.completed`, `payment_intent.succeeded` ×2 with the same id, and `poll.run()` ×2), give one payment `CARD/OPERATING`, one receipt and `payment.succeeded` once, all 200. No intent is held twice anywhere (A3, TRUST).
* **The door:**
  * an unsigned or wrongly signed body, or `{` → 400, nothing stored
  * a signed body with a 300-character intent id → 400 `NOT_AN_EVENT`
  * an unknown account → 200 with nothing written (builder's check)
* **DW4 (the metadata firm must equal the account's firm):**
  * an acctA decline naming firm B's invoice, under firm A or firm B metadata → nothing on firm B (no audit line, no `payment.failed`, no `cardFailure`) (A8)
  * a succeeded intent naming firm B → nothing paid (builder's check, re-run)
* **Currency:** a USD intent on a CAD invoice → not recorded, written down once (A5).
* **Amounts:** an intent of 0.01 and one of 5,000.00 (with upper-case firm and invoice ids in the metadata) both record whole amounts as the rail reports them. Due reaches 0 and the rest is extra (A5).
* **Credited and written-off invoices:** a card paid after a full credit note or a write-off → recorded as 1,000.00 extra, the status stays Credited or Written off, no 500 (A4, Lead 5).
* **Deposit invoices:** never booked, written down once across polls (builder's check).
* **Trust:** no `money_trust_entry`, and every CARD payment is OPERATING. The constraint `money_payment_card_not_trust` backs this.
* **Poll across two firms:** with acctA's list failing, firm B's missed intent is still recorded (`{recorded:1, failed:1}`) (A9).
* **Secrets:** no `sk_`/`rk_`/`whsec_` in any probe output.
* **Malformed decline codes:** dropped (null). Words are cut to 200 code points.
