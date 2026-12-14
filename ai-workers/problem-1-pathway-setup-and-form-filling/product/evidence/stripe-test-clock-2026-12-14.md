# Stripe customer emails, Smart Retries and dunning: what test mode proves, what only live proves (14 Dec 2026)

Row STRIPE-TEST-CLOCK (Lead 8, 14 Dec 2026: "build the test-clock drive as a new row that runs on main after merge; no environment or key change by agents"), from the founder's ask of 14 Dec 07:2x IST. Follows STRIPE-EMAILS-RETRIES (the desk's read of the sandbox, 14 Dec 06:5x IST). Sample data only; US$0 (Stripe test mode charges nothing); live AI off.

## 1. Stripe's own docs on testing these emails: not read
* docs.stripe.com was refused by this cloud lane's network (all 9 pages tried, 14 Dec 2026). Nothing below is filled from memory.
* Not known until the docs are read (a session in the repository's own "xpatready" environment, which allows docs.stripe.com, can read them): Stripe's official way to test the Billing customer emails in a sandbox; whether test-mode emails go to verified team-member addresses; whether each email setting has a preview (the eye icon).
* What the desk saw instead (14 Dec 06:5x IST, the founder's signed-in sandbox "Expat Ready"): all five customer emails OFF and greyed out, "Settings that affect live integration are disabled, but can be edited in live mode."
* Read from the Stripe library's own type docs (stripe@23.1.0, pinned in `prototype/studio/package.json`; `node_modules/stripe/esm/resources/`):
  * `customer.subscription.trial_will_end`: "Occurs three days before a subscription's trial period is scheduled to end, or immediately when a trial is ended early" (Events.d.ts).
  * `invoice.upcoming`: "Occurs X number of days before a subscription is scheduled to create an invoice that is automatically charged—where X is determined by your subscriptions settings … The received `Invoice` object will not have an invoice ID." (Events.d.ts; the desk read X = 7 days.)
  * `invoice.payment_failed`: "Occurs whenever an invoice payment attempt fails, due to either a declined payment, including soft decline, or to the lack of a stored payment method." (Events.d.ts)
  * `customer.source.expiring`: "Occurs whenever a card or source will expire at the end of the month. This event only works with legacy integrations using Card or Source objects. If you use the PaymentMethod API, this event won't occur." (Events.d.ts; our billing uses PaymentMethods.)
  * `payment_method.card_automatically_updated` is not an event type in stripe@23.1.0; `payment_method.automatically_updated`: "Occurs whenever a payment method's details are automatically updated by the network." (Events.d.ts)
  * Test clock advance: "Cannot be more than two intervals in the future from the shortest subscription in this test clock." (TestHelpers/TestClocks.d.ts)
  * `attempt_count`: "Number of payment attempts made for this invoice, from the perspective of the payment retry schedule … only automatic retries increment the attempt count." (Invoices.d.ts)
  * `attempted`: "An invoice is not attempted until 1 hour after the `invoice.created` webhook" (Invoices.d.ts)

## 2. The test-clock drive (j_91 W13; runs on main only)
`prototype/studio/tests/journeys/j_91.ts` step W13, run by `walks-stripe.yml` on main (environment `stripe-test`, the test key; a merge that changes j_91.ts starts it). One firm signed up by the public door; a Stripe test clock attached to that firm's own Stripe customer (the one the sign-up made; `TestClockCreateParams.customer`: "Existing customer this test clock will be attached to. Once attached, customers can't be removed from a test clock."), with the test card that attaches and then fails every charge (4000000000000341, as Stripe's test PaymentMethod `pm_card_chargeCustomerFail`: the name is unverified until the first run, docs not reachable); a 10-day trial on a Sample monthly price. The clock goes to day 4, 8, 10 + 2 h, then 17, 24 + 2 h, 26 + 2 h (six advances). W13 runs after R1.91's own steps (W6–W12) with one 15-minute limit; the clock, and with it the customer, is deleted at the end. Every event is relayed to the copy's webhook (`stripe-relay.ts`) and its receipt read back. The run prints one `EVIDENCE  W13 …` line per event id and state; they are in the walk's log and artifact `walk-j_91-stripe-<sha>`.

Event ids: not yet: this file is written before the first keyed run. After it, the ids are copied here from the run's EVIDENCE lines (run link, date).

## 3. Proven in test mode, and the one launch check
Proven in test mode by W13 (once its run on main is green):
* `invoice.upcoming` (the 7-day renewal event) and `customer.subscription.trial_will_end` fire on the clock and reach our webhook, matched to the firm: the triggers of the upcoming-renewal and trial-ending emails.
* A failed card payment at the trial's end (`invoice.payment_failed`, attempt 1): Stripe past_due, ours OVERDUE, the firm Active.
* Smart Retries: further attempts on the same invoice, `attempt_count` rising, within 2 weeks (the sandbox setting: up to 8 times within 2 weeks), each reaching our webhook once. Each attempt is timed by the clock time it was first seen at (an upper bound), not by the event's `created`.
* The end state after the last retry (the invoice's `next_payment_attempt` null: no retry left): Stripe's status, and ours as webhook.ts maps it (canceled → ENDED, unpaid or paused → PAYMENT_HOLD, past_due → OVERDUE, or active with the last invoice marked uncollectible → ACTIVE). Which end state Stripe picks is the account's setting, not read by the desk: the run records it.

Not proven in test mode:
* The five customer emails themselves (trial ending reminder, upcoming renewal, expiring card, failed card payment, failed bank debit): the settings are greyed out in the sandbox and can be edited only in live mode.
* The expiring-card trigger: no test event drives it with PaymentMethods (above).
* Failed bank debits: no bank-debit method is set up on the platform (cards only, `allowed_payment_method_types: ["card"]` in stripe.ts).

The one launch check (dated 14 Dec 2026; at live activation, before the first live charge): in live mode, switch on the five customer emails and confirm Smart Retries, then on one internal live subscription owned by the platform (a team member's address as the customer's email), see Stripe send the failed-payment email for a declined charge and the trial-ending and upcoming-renewal emails at their times, and record each email's date. It joins the three LAUNCH lines of `stripe-setup.ts` (STRIPE-EMAILS-RETRIES).
