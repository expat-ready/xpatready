# QA-885 (R1.57, card payment of invoiced fees): break report, round 1 (money path)

Commit `1892a282b365800cfef98c53efeb56b9ffce300e`, diff against `origin/main` (c94cd8adcb). Scope: the diff and the code it
touches. No network, no Stripe key (stand-in fetch only), live AI off. Paths below are under `prototype/studio/`.

## Attempts

1. **Is the parameter real in the version we ship?** Read `node_modules/stripe` (23.1.0, API `2026-10-28.endive`):
   `Checkout.SessionCreateParams.allowed_payment_method_types?: AllowedPaymentMethodType[]` is there, `'card'` is in the enum
   (`cjs/resources/Checkout/Sessions.d.ts:2157, 2420`). CHANGELOG line 168-169 adds it and removes `payment_method_types`.
   Platform billing already sends it (`api/src/platform/billing/stripe.ts:84`). **Held.**
2. **What actually goes on the wire.** I used a stand-in fetch through `StripeCardRail.fromKey`. Body:
   `mode=payment&allowed_payment_method_types[0]=card&…&payment_intent_data[metadata]…`, with the `Stripe-Account` header set
   to the connected account (a direct charge), the idempotency key unchanged and `Stripe-Version: 2026-10-28.endive`. No
   `payment_method_configuration` or `excluded_` field. **Held.**
3. **Other ways to create a Checkout session for an invoice.** `createHostedPayment` has one caller,
   `api/src/client-money/card/pay.ts:189` (`session()`; the signed-link step goes through the same door). The only other
   `checkout.sessions.create` is platform billing (`billing/stripe.ts:84, 122`): that is the firm's subscription to us, not R1.57.
   A caller cannot add a method: `HostedPaymentInput` is a `z.strictObject` (`rail.ts:33`), and both rails parse it before
   they send anything. The new QA-885 fail line proves this for both rails. **Held.**
4. **Fake rail compared with the real one.** The fake models no payment methods at all; its pay page is always the card. It
   therefore cannot drift into offering another method. Its "same key, other parameters, refused" rule (`rail.ts:140-141`)
   compares only the input it receives, and the input carries no method field, so the new parameter changes nothing there.
   **Held** (the fake cannot prove the card-only limit; check line 2 does that on the adapter).
5. **Same idempotency key sent with the old parameters after a deploy.** The key is
   `fo7c-pay-<invoice>-<payment count>-sha(ask)` (`pay.ts:189`). The `ask` does not include the method list, so a click just
   before the deploy and a click just after it, in the same 10-minute slot with the same payment count, send the same key
   with different parameters. With the stand-in answering 400 `idempotency_error`, the adapter throws
   `RailRefused` with kind `stripe StripeIdempotencyError (400)`. That is one call, with no retry (`stripe-rail.ts:73`).
   `pay.ts:190-192` logs it and answers 409 CARD_NOT_OFFERED with the offline details. It is never a 500.
   I also stood in a 400 `parameter_unknown` and a 400 `payment_method_unactivated`: both come back as RailRefused, then offline.
   **Held as error handling**; see m1 for the effect on the client.
6. **Can the event path still book a payment that is not a card?** `PAYMENT_EVENT_TYPES` (`rail.ts:27`) contains no
   `payment_intent.processing` or `checkout.session.async_payment_*`. The `checkout.session.completed` event of a delayed
   method names its intent, but `onEvent` books only `status === "succeeded"` (`payments.ts:63, 70`), so a processing intent is
   "nothing to record". The `payment_intent.succeeded` that arrives later would be booked, though. Neither `onEvent`/`paid()` nor the
   poll (`stripe-rail.ts:100`) looks at the intent's method, and `RailIntent` carries none. With this change, no new session of
   ours can make such an intent. Sessions opened before the deploy (open for up to 41 minutes, `pay.ts:43, 187`) still can.
   See m2.
7. **Does the j_57 chooser step hide a real failure?** `tests/journeys/j_57.ts:83-90`: it waits 8 s for `#cardNumber`. If the
   field is hidden and no chooser exists, it goes on to `cardNumber.fill`, which times out and fails the journey. The error is
   not swallowed. If a chooser exists, it clicks it, then the fill must still succeed. A broken page is never reported as a pass.
   **Held** for hidden failures; see m3 for a regression the step could hide.
8. **The suite.** `tests/check_fo7c_card_payments.ts`: 57 passed, 0 failed (Postgres on 127.0.0.1:54329, no key). **Held.**

## Findings

No Blocker. No Major.

- **m1 (Minor): for up to 10 minutes after the deploy, a client who clicked Pay just before it sees "Online payment is
  temporarily unavailable."** Cause: attempt 5. The idempotency key does not change with the new parameter, so Stripe
  answers `idempotency_error`, and we show the offline details until the slot changes or a payment lands
  (`pay.ts:185-189`). It is handled cleanly: logged as `card_pay_refused_by_rail`, with no 500 and no charge. Repro: a stand-in
  fetch answers 400 `{error:{type:"idempotency_error"}}` to `createHostedPayment`, and the result is RailRefused, then 409
  CARD_NOT_OFFERED. A version tag in the hashed `ask` would remove this window. It is only an option; I am not asking for it.
- **m2 (Minor, until old pages expire): the booking side does not enforce "card only".** A Checkout page created before
  the deploy, with Checkout's dynamic methods, can still take a delayed method (a bank debit) until it lapses (41 minutes or less). The
  later `payment_intent.succeeded` is then booked by R1.57 as a card payment, and the client gets the card receipt
  (`payments.ts:63-80`; the poll does the same through `listSucceededIntents`). The money is real and is on the firm's account, so the
  ledger is right. Only the "card" wording is wrong, and only for pages made before this commit. Repro by reading the code: the intent
  status `succeeded` and our metadata are all `paid()` checks. The intent's method is never read.
- **m3 (Minor, test strength): j_57 would still pass if the card-only limit stopped working.** If Stripe ignored or dropped
  `allowed_payment_method_types`, Checkout would show the method chooser again. The new step clicks "Card" and the walk goes
  on green (`j_57.ts:86-89`). The only guard left is the check's parameter line (attempt 2), which reads what we send, not
  what Stripe shows. Not proven on Stripe, as `stripe-rail.ts:4-5` already says.

## What held
The parameter is real in stripe 23.1.0. The wire body has the card as its only method, on the connected account. There is
a single caller, with strict input on both rails. Every Stripe refusal, including `idempotency_error`, `parameter_unknown`
and an inactive method, becomes offline details and never a 500. No retries are spent on a 400. A processing intent is never
booked. The j_57 step never hides a missing card form. The FO-7c check passes (57/0).

Verdict: Approve 1892a282b365800cfef98c53efeb56b9ffce300e
