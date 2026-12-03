# FO-7c part 2b, part 1 (FO-7c2b): break report, round 2 (money; a public route; diff only)

**Head:** `ad4e9da777abc300857fd7d90541df7aa886e067`. **Diff:** `git diff cdaf9b448..ad4e9da77`, which touches:
* `card/payments.ts`: `fromOurPage`, `unread`, and the new `declineWords`
* `card/stripe-rail.ts`: `gone()`, and `RailNotOurs` for another currency or `resource_missing`
* `card/rail.ts`: `RailNotOurs`
* `card/poll.ts`: a catch per intent, and the queue renamed to `client_money.card_poll`
* `invoices/money.ts`: the next free `card:<intent>:<n>` key

**Method:** scratch harness `probe3.ts` in the session scratchpad (not in the repo). It is the setup of the new `tests/check_fo7c2b_card_event.ts`, lines 1-134, with the round-1 attacks re-run and new ones added. It uses its own scratch database on 127.0.0.1:54329 (dropped afterwards) and Nest on an ephemeral port, never :4400. It uses the fake rail. For the Stripe adapter it calls `StripeCardRail.fromKey(…, fetchFn)` with canned answers: 200, 403 `account_invalid`, 404 `resource_missing`, and a list holding an EUR sale. No network, no key, US$0.

## Verdict: **Approve** (no Blocker, no Major, 3 Minor)

Round 1's M1, M2, m2 and m4 are fixed. m1 and m3 are fixed for the cases reported, with the residues below.

## Minor

**n1 (residue of M1). An own sale whose metadata has an `invoice_id` or `firm_id` key of its own is still told "Refund it from the payment account".** payments.ts `fromOurPage` treats any string under either key as "ours". The poll uses a stricter test at poll.ts:57: the firm id must match and `invoice_id` must be a uuid.
* Steps (probe3 M1): on acctA, three own sales of CAD 77.00 succeed. The hook gets `payment_intent.succeeded` for each.
  * Metadata `{ invoice_id: "INV-2026-0042" }`: 200, and one `payment.card_not_recorded` line "…names another firm (or none); nothing was paid. Refund it from the payment account."
  * Metadata `{ firm_id: "acme-shop" }`: the same line.
  * Metadata `{}` or `{ order_id: "77" }`: "not one of our pay pages: ignored", and nothing is written (fixed).
* Expected: the same rule as the poll. "Ours" would mean `firm_id` is a uuid or `invoice_id` is a uuid, so a uuid naming another firm is still written down (DW4).
* Minor: this only happens when the firm's other tools use these two common key names on the same account.

**n2 (from the m3 fix). A payment already recorded is written down as "could not be read or recorded … record or refund it" when a later event of the same intent comes after the account became unreadable.** `unread()` in payments.ts does not check `money_payment` by `ev.intent` before writing.
* Steps (probe3 m3 fake):
  1. Firm B's page succeeds and `checkout.session.completed` records it (`1:CARD/OPERATING/100000/pi_Fake9`).
  2. `rail.deauthorize(acctB)`.
  3. `payment_intent.succeeded` for the same intent arrives.
* Actual: 200, outcome "the account cannot be read: written down", and the line above is on firm B while the payment stays booked. The adapter gives the same result on a 403 after `pi_Cad1` was recorded by the poll (probe3 "m3 recorded-then-gone").
* Risk: a person refunds from the dashboard money that is already booked as paid on the invoice.
* Expected: "already recorded" when a payment holds that intent id. Minor, because it needs a disconnect between two events of one intent.

**n3 (residue of m1). `declineWords` still lets card-shaped digits through when they are separated by characters outside its separator set.** The function is at payments.ts:32-37.
* Shown unchanged (probe3 m1):
  * `4242,4242,4242,4242`
  * `4242 | 4242 | 4242 | 4242`
  * soft hyphens (U+00AD) between the groups
  * Arabic-Indic digits `٤٢٤٢…` (NFKC does not fold them, and `\d` is ASCII only)
* U+061C (Arabic letter mark) is kept. The other direction marks are now dropped.
* Fixed: two spaces, dots, full-width digits, `12/34`, `12-34`, U+202E, U+2066.
* Minor, because Stripe's messages are not expected to carry card data. Cutting any 8+ digits with any non-letter between them, using `\p{Nd}` with the `u` flag, would close it.
* Side effect, cosmetic: a date such as `2026-12-03` is now shown as `[number removed]`.
* No slowdown: 100 kB of digits and separators took 4 ms.

## Round-1 findings re-tried: held
* **M1:** an own sale with `{}` or unrelated keys gives "not one of our pay pages: ignored", 200, nothing written. The poll does the same (`recorded:0, failed:0`).
* **M2 (adapter):**
  * an EUR intent on read gives 200 "not ours (a payment in EUR is not ours): ignored"
  * the list skips the EUR sale, so the missed CAD pay-page intent beside it is recorded by the poll (`recorded:1, failed:0`)
  * a 403 `account_invalid` on read gives `RailAccountGone`, 200, written down once across two events; on the list it gives `RailAccountGone`, so the poll has `failed:0`
* **m2:** with staff payments under `card:<pi>`, `card:<pi>:2` and `card:<pi>:3` planted first, the card is recorded under `card:<pi>:4`, once across two events. A later staff record with that key is refused (409).
* **m3:** a gone account's paid event is written down once per intent. A gone account's declined event gives "nothing recorded" and writes nothing.
* **m4:** a missing intent on the fake, and 404 `resource_missing` on the adapter, give 200 "not ours: ignored", with the receipt stored (not retried).
* **Concurrency:** the event, a second event and two polls at once (with the new key loop) give one payment, all 200.
* **Trust:** no trust entries, every CARD payment is OPERATING, and no intent id is held twice.
* **Queue:** no file outside the diff still names `client-money.card-poll`. `client_money.card_poll` fits the jobs schema-name rule (`^[a-z_][a-z0-9_]*$`).
* **Stripe call inside the 30 s transaction:** stays the tech lead's note, not reported again.
