**Shared contract changed:** `ports/client-money.ts` (additive: `MONEY_EVENT.PAYMENT_FAILED` and its payload, `CARD` allowed in `payment.succeeded`'s method, `InvoiceView.cardFailure` optional). No migration.

## What and why
R1.61 (Sign and pay by single-use link) and R1.57 (card payments) wait on one thing: nothing records a card payment. This is **FO-7c2b part 1** (row text: `product/design/backlog-drafts-S1-2026-12-02.md`, row FO-7c2b; shape `screens/FO-7c/shape-r1.57.md` row 2, Q2 and Q3, Lead 4 on #3633).

* **Paid by the processor's event, never by the redirect.** `POST /api/hooks/stripe-connect` (FO-7c part 1's door: signature first, receipt stored once, the firm found by the narrow lookup and run as that firm) now also routes `checkout.session.completed` and `payment_intent.succeeded`. The intent is read again from the rail on the event's own account (the event's body is never trusted for an amount) and recorded through FO-7b's recorder, new `InvoiceMoney.recordCard(tx, firmId, invoiceId, { intentId, amountMinor, currency })` (shape Q2): **one** `CARD` payment into **OPERATING** (P-567 (3)), actor `system:stripe-connect`, a receipt, `payment.succeeded` once, `invoice.paid` when settled. It shares `record`'s body (extracted into one private `book`), the same lock order, and is keyed by the intent id (unique per firm, re-read under the invoice's lock), so an event, its retry, a second event of the same intent and the poll make one payment. The receipt email goes after the commit.
* **The metadata's firm must be the account's firm**, else nothing is paid (DW4); what cannot be booked (another firm, a draft, a deposit invoice, another currency) is one `payment.card_not_recorded` audit line for a person to refund, once per intent.
* **Money above the amount due** is FO-7b's extra (Lead 5 on #3633), never fees.
* **A declined card** (`payment_intent.payment_failed`): one `payment.card_failed` audit line on the invoice with the processor's words and decline code, and one `payment.failed` event (shape Q3, no migration). The invoice is unchanged. The pay answer (`declined`) and the staff invoice read (`cardFailure`) show the newest decline since the last payment. Never card data: digit runs and month/year are cut from the words before anything is stored.
* **The hourly poll** (`card/poll.ts`, PF-14's runner, `23 * * * *` UTC, 73 h look-back, Sample) records a succeeded intent whose event was missed, once, through the same path. It reads the list of connected accounts through a new declared job bypass use `job:client-money.card-poll` (`card/poll.bypass.ts`, per-firm audit, firm id and account id only), then works as each firm.

## Plan (as built)
1. `card/rail.ts`: `RailEvent.intent` for payment events (`envelopeOf`, one reader for the fake and the Stripe adapter); `RailIntent.failure`; fake `decline()`; fake intent ids Stripe-shaped (`pi_Fake<n>`, the database's own `^pi_[A-Za-z0-9]{1,64}$`).
2. `card/stripe-rail.ts`: `last_payment_error` → `failure` (message, decline code else code).
3. `invoices/money.ts`: `book` (extracted, no change to `record`'s behaviour), `recordCard`, `sendCardReceipt`.
4. New `card/payments.ts` (`CardPayments`), `card/failures.ts` (`lastCardFailure`), `card/poll.ts` + `card/poll.bypass.ts`.
5. `card/account.ts`: route the three payment events to `CardPayments` inside the hook's transaction.
6. `features/client-money-card.ts`: wire the recorder and register the poll.
7. `card/pay.ts` and `invoices/drafts.ts`: one optional field each (the decline words).

## Files outside the row's touch list (named on purpose)
* `features/client-money-card.ts` (the wiring; part 2 also touches it), `card/pay.ts` (the pay answer's `declined`), `invoices/drafts.ts` (the invoice read's `cardFailure`), new `card/failures.ts` and `card/poll.bypass.ts`: the row asks that "the pay answer and the invoice read the latest one" and for a poll across firms, which these need.
* `tests/check_fo7c_card_payments.ts`: its walls check scanned every `card/` file for `asBypass`; it now excludes only the poll's two files and asserts the poll is the only user (the door still uses none). Also one cast (`as unknown as`) for the provider list's new member.
* **New bypass use** `job:client-money.card-poll`: a permissions change; the Lead reads it (P-423).

## Checks and results
* Done when: `tests/check_fo7c2b_card_event.ts` passes every bullet of the row's Part 1 tests (DW3, DW4, DW6, DW7, DW10, decline, extra), each with a pass and a fail: **43 passed, 0 failed, twice** (exit 0, exit 0) at c4e021efc; 45/0 twice after the firm-day test (below).
* Stop after 3 tries on any step (brief rule).
* Neighbours: `check_fo7c_card_payments` 43/0, `check_fo7c_pay_link` 52/0, `check_bypass_uses` 52/0 (at c4e021efc); `check_fo7b_invoices` 108/0, `check_fo6j_sign_then_pay` 58/0 (at ad4e9da77); `check_fo7b_refunds` 29/0, `check_fo7b_c5_scope` 37/0, `check_fo7lk_lock_order` 16/0, `check_fo7t_trust` 66/0, `check_fo7t_money_out` 51/0, `check_pf12_walls` 110/0 (all exit 0).
* `check_pf12_walls` caught a real fault at the first head: the poll's queue `client-money.card-poll` broke PF-14's job-name rule and **the API did not start**; renamed `client_money.card_poll`, tested, and the real `main.ts` starts ("Product Studio on http://localhost:4471").
* `check_fo7r_statement` S8 (a timing budget: page 1 in 261 ms) fails **the same way on plain `origin/main` in this container** (259 ms): pre-existing, not this PR.
* `run-suites.sh --changed origin/main..HEAD` chose 404 suites (the shared contract selects nearly all), so per `/next` §4 only the touched files' suites ran here (above); the PR's GitHub check runs the rest.
* tsc: `NODE_OPTIONS=--max-old-space-size=12288 node product/tools/typecheck.mjs` → PASS, no new type errors (15 known, 0 fixed).
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 415 at base, 415 now.
* Mutation (reviewer, round 2): `fromOurPage` removed → "review I1 pass" fails; the list's currency filter removed → the run dies on EUR; the hook's RailNotOurs catch removed → "review I2 fail" fails.
* Mutation (builder): M1 the metadata-firm check removed → caught by "DW4 fail: … names firm B, even with firm A's own invoice id" (it first survived: the walls alone stopped the other cases; that case was added); M2 the card-number cut removed → caught by "decline fail"; M3 the intent-id replay checks removed → caught by "DW6 fail" and "DW7 fail". All three restored.
* Events: `tests/fixtures/fo7c2b-stripe/` — **not recorded from Stripe** (docs.stripe.com blocked on the cloud network, 3 Dec); built from the `stripe` 23.1.0 types, each file says so. To be replaced by test-mode recordings in R1.57 part 5.
* Live AI off; no network; **cost US$0**.

## CI fix (Lead 6, 3 Dec)
* CI on 14964aa31 failed two sweeps, both in `card/payments.ts`: `check_pf23m_log_calls` DW1 (the log line held the reason's words) and `check_case_feed` (the audit entity was a ternary). Now `recordCard` answers a fixed `code` with each refusal (`NOT_RECORDED_CODES` in `invoices/money.ts`) and the log line holds that code only; the audit write is two calls with literal entities. No behaviour change otherwise. `check_pf23m_log_calls` 15/0, `check_case_feed` 42/0 (both failed before), `check_fo7c2b_card_event` 43/0 twice, `check_fo7c_card_payments` 43/0, `check_fo7c_pay_link` 52/0; tsc no new errors.
* Then the fast check's UTC-day rule (LR-138) flagged `recordCard`'s `today = dayOf(now)` and `sendCardReceipt`'s `dayOf(this.clock.now())`: both now take `localDate(<firm's zone>, clock.now())` (`readFirmCalendar`, as `card/pay.ts` does). New test: a card paid at 03:30 UTC on 4 Dec (22:30 on 3 Dec in Toronto) is received on 3 Dec, pass and fail; the old `dayOf` put back fails both (mutation). `utc-day-check` ok; `check_fo7c2b_card_event` 45/0 twice; `check_fo7b_invoices` 108/0, `check_fo6j_sign_then_pay` 58/0, `check_fo7c_card_payments` 43/0, `check_fo7c_pay_link` 52/0, `check_pf23m_log_calls` 15/0, `check_case_feed` 42/0; tsc no new errors.
* Copilot's four findings on 0064cd9f9 (pay page needs an invoice id; a decline in another currency; a late decline on a settled invoice; "by CARD" on the receipt) are fixed in 04a7f29b7, each with a pass and a fail test and a mutation; answers in `product/qa/reviews/claude-eloquent-curie-bdmjo5.copilot-answers.md` (the lane cannot comment). `check_fo7c2b_card_event` 53/0 twice; neighbours as above plus `check_fo7b_refunds` 29/0; tsc no new errors.
* Reviewer (diff c4e021efc..04a7f29b7): **Approve 04a7f29b70b4acec961966fe406bec2ed836c29b**, 0 Important (`product/screens/FO-7c/review-part2b-4.md`). Two Nits are left as follow-ups: `readFirmCalendar` reads three settings where the zone is enough; the `not_from_page` code is unused and `detail.code` is untested. One Pre-existing finding needs an X-row from the Lead (P-582): issue, hand-recorded payments and credit notes still use the UTC day, so only the card path uses the firm's day.

## Review and break
* Round 1 at cdaf9b448: reviewer **Changes** (2 Important: own sales told to refund; another currency → 500 forever), breaker **2 Major, 4 Minor** (the same two, plus a removed account → 500, card-shaped numbers through the words filter, a staff key blocking the card, an unreadable account's paid event lost silently, a missing intent → 500). All fixed in ad4e9da77, each with a pass and a fail test.
* Round 2 at ad4e9da77: reviewer **Approve** (2 Nits), breaker **Approve** (3 Minor). All five fixed in c4e021efc with tests.
* Round 3: the round-1/2 reviewer declined a third round without a `Lead allows round 3:` line (REVIEW.md §6), so a **fresh reviewer** reviewed the whole head: **`Fresh reviewer: Approve c4e021efc6df0a069b9746498a79485b1bbc9e9a`** (0 Important, 2 Nit). It also started the real `main.ts`: no injection error, `client_money.card_poll` scheduled hourly at :23 UTC, the hook 503 with no Stripe key as before.
* Left as follow-ups (Nits, listed rather than pushed so the approved head stands): (a) the receipt's word list (`invoices/documents.ts:40`) has no `CARD` entry, so a card receipt reads "by CARD"; add `CARD: "card"` with a check; (b) a decline event delivered late for an older page can show `cardFailure` on an invoice already paid on a newer page (staff read only; no money wrong; the client's link is already not-found); return null when nothing is due.
* Reports: `product/screens/FO-7c/review-part2b-1.md`, `review-part2b-2.md`, `review-part2b-3-fresh.md`, `break-report-part2b-1.md`, `break-report-part2b-2.md`.
* Known and named, not fixed: the hook reads the intent from Stripe inside its 30-second transaction while holding the firm's account lock (as FO-7c part 1 already reads the account); a slow Stripe rolls back and Stripe's retry recovers (breaker note, not reproduced).

## Walk
No screen in this part (the client's pay page and the copy's fake pay page are part 2, the next PR); the journey's W5 line waits on part 2 and #4556. The journey here is walked by the suite: pay link → card paid → return with no event (unpaid) → event → paid → link not-found; decline → words on the pay answer and the invoice → a later paid attempt clears them.

## On the demo
Nothing visible yet: the demo has no Stripe key, so the fake rail is bound and `notReady` keeps the card off (part 2 opens the copy's fake pay page for `local`).

Duplicate check: searched BACKLOG*.md and the S1 drafts (FO-7c2b is the only row), open PRs ("FO-7c", "Stripe", "card", "recordCard", "poll"), `main`'s `client-money/card/` (no `payments.ts` or `poll.ts`; no path wrote a `CARD` payment) and `qa/BUGS.md`; none.

Docs read: stripe@23.1.0 PaymentIntent.last_payment_error, Checkout.Session.payment_intent and the three event types (the package's own `esm/resources/PaymentIntents.d.ts`, `Checkout/Sessions.d.ts`, `Events.d.ts`; Context7 and docs.stripe.com not reachable from the cloud lane)

Card unchanged: the module card's frozen lines are not edited; the row's items are in `api/src/client-money/MODULE.rows/FO-7c2b.md`.

Context share: about 70% of this session.

**The PR could not be opened from this cloud lane** (the session's permission check refused the create call): this file is the PR body; the branch is pushed. Please open it as a draft from `claude/eloquent-curie-bdmjo5` with this body.

## Questions for the tech lead
0. **Open the PR** from `claude/eloquent-curie-bdmjo5` (title: `runtime: R1.57, R1.61 — FO-7c2b part 1: card payment recorded from the processor's event, decline, hourly poll`). **Recommend** as a draft, then ready: the approved head is c4e021efc; this records commit adds no code.
1. **The invoice read's decline words**: shape Q3 says "the pay answer and the invoice read the latest one". I added one optional field, `InvoiceView.cardFailure` (absent when none, so every existing answer is unchanged), filled only by the staff `GET …/invoices/:id`. **Recommend** keeping it optional; FO-7s2's screen reads it.
2. **`payment.card_not_recorded` lines reach no screen or home item yet** (reviewer's question too): a person may not see the refund instruction. **Recommend** a later row shows them (Money › Payments or a home item for the Owner).
3. **A card on a merged-away client or a deposit invoice** is never booked; it is written down once (`payment.card_not_recorded`) for a person to refund from the processor's dashboard. **Recommend** a later row adds it to the "To move" list or a home item; not in this part.

Part 2 (the copy's fake pay page) is the next PR, after this one.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqY7D3RkSefgS6QTx2
