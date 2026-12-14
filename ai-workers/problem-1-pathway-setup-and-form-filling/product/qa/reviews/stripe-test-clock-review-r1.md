# Review round 1: STRIPE-TEST-CLOCK (j_91 W13), branch claude/evidence-stripe-test-clock at 49ededf3b32ca322f66fb7eb5398c54718678200

3 Important, 3 Nit, 0 Pre-existing

Reviewed against root `REVIEW.md` (Important / Nit / Pre-existing, at most two rounds) and `rules/review-judgement-rules.md`. Diff: `git diff origin/main...49ededf3b3`, 4 files: `tests/journeys/j_91.ts`, `product/evidence/stripe-test-clock-2026-12-14.md`, `api/src/platform/MODULE.rows/STRIPE-TEST-CLOCK.md` and the PR body. This is not a risky PR under §5: it changes no app, money, schema or workflow code. It is a test step. It is not a screen, so the screen-review and journey-test skills have nothing to walk. W13 has no page, and the keyed drive runs only on main. **Journey score: not applicable.** The no-key path is reported below in its place.

## What I ran
* The no-key path at the head, on its own copy (port 4694, never :4400): `zsh studio/tools/isolated.sh rv_tc 4694 start --ttl 30 PLATFORM_IDENTITY=local` and then `tsx … studio/tests/journeys/j_91.ts rv_tc 4694` gave **4/4 passed, exit 0**: the W10 rule, the **STRIPE-TEST-CLOCK W13 rule** (3 pass cases and 10 fail cases, `[]` wrong), W11 pass and W11 fail. W13, W1–W10 and W12 were HELD by name. I stopped the copy afterwards.
* I made no call to Stripe. I checked the keyed code against stripe@23.1.0's own types (`node_modules/stripe/esm/resources`; API version `2026-10-28.endive`). These calls and fields match their declarations: `testHelpers.testClocks.create({frozen_time, name})`, `advance(id, {frozen_time})`, `retrieve`, `del`, `TestClock.Status` (`advancing | internal_failure | ready`), `customers.create({test_clock})`, `paymentMethods.attach(id, {customer})`, `customers.update({invoice_settings.default_payment_method})`, `Invoice.attempt_count`, `Invoice.id` (optional) and `Event.created`. The advance steps are 4 to 7 days each. That is far inside "Cannot be more than two intervals in the future from the shortest subscription in this test clock" on a monthly price, and a subscription exists before the first advance.
* Matching, read through: `ports/billing.ts:86-97` `eventFacts` takes an invoice's subscription and firm from `parent.subscription_details`. For the drive's `customer.subscription.created`, `findSubscription` (`webhook.ts:126-132`) finds the firm's unlinked row by metadata `firm_id`. `refresh`'s customer check (`webhook.ts:143`) passes because line 295 points the row at the clock's customer and the subscription carries the firm's `firm_id`. `invoice.upcoming` has no invoice id but does name its subscription, so `findUnique` matches it. The outcomes come out as `"<type>: TRIAL → TRIAL"` and similar, and these satisfy `tcEventProblems`. The sign-up creates its customer synchronously in `verify` (`signup.ts:376-383`), so the update at line 295 is not raced by a later `stripeCustomerId: null` write. The relay's `only` filter (customer = the clock's customer) applies to every type in its list. W1–W5's `relay` is only polled and never started, so it cannot double-deliver. Even if it did, the receipt is stored once.
* Quotes in the evidence file, checked against `Events.d.ts` lines 1010, 1114, 1621, 1660 and 2193 and `Invoices.d.ts` lines 177 and 181: all are word for word. `payment_method.card_automatically_updated` really is absent from the package. `allowed_payment_method_types: ["card"]` is in `stripe.ts:84`. The desk's settings ("up to 8 times within 2 weeks", "7 days before") come from the open STRIPE-EMAILS-RETRIES branch (`stripe-setup.ts:42-44` on claude/confident-carson-94jyij), not from main. The PR body says so.
* The timing budget: recent walks-stripe runs took 6–15 min in total (`gh run list`). walk.mjs stops a journey at 40 min (`walk.mjs:52`).

## Findings

### 1. Important: the sign-up's own Stripe customer is orphaned and never deleted, and the reason given contradicts the cited package docs
*Bug class: clean-up leak; invented claim.*
* `j_91.ts:295` repoints the W13 firm's row from the customer that the sign-up made (`signup.ts:380`, `ensureCustomer`, with metadata `firm_id`) to a new customer made on the clock. Nothing keeps the first customer's id. `cleanUp` (`j_91.ts:258-266`) deletes the clock, W6's `firmCustomer` and W4's `customer`, but not this one. Every keyed run on main therefore leaves one customer, and its open no-card trial Checkout Session, in the shared test account. W6 avoids exactly this by deleting its sign-up customer.
* The reason given for the swap, "a clock holds only the customers made on it" (`j_91.ts:49-50`, `j_91.ts:293`, PR body Plan 1), is contradicted by the package's own docs. `TestHelpers/TestClocks.d.ts:100-102` (`TestClockCreateParams.customer`) says: "Existing customer this test clock will be attached to. Once attached, customers can't be removed from a test clock."
* The PR body's "What could break" says the run "makes one test clock, deleted at the end (deleting it deletes its customer and subscription)". That is incomplete for the same reason.
* **Fix (either one):** (a) create the clock with `customer: <the sign-up's customer>` and drop the SQL repoint at line 295. W13 then also runs on the app's own customer link. If Stripe refuses to attach (for example because of the open Checkout Session), it fails by name on try 1. Or (b) read the sign-up's `stripe_customer_id` before line 295, delete it in `cleanUp`, and reword the three places to the true reason ("the drive uses a fresh customer made on the clock"). Correct the PR body line either way.

### 2. Important: "after the last retry" is not proven; with "leave past due" the final check passes mid-dunning
*Bug class: test proves less than it claims.*
* `dunningProblems` (`j_91.ts:155-156`) accepts any final Stripe status in `TC_OURS`, and that includes `past_due` (`j_91.ts:136`). It also needs only two attempts (`j_91.ts:150`). Nothing records whether Smart Retries had finished when `sEnd` was read (`j_91.ts:345`). If the account's end action is "leave past due", or if retries are still scheduled at day 26 + 2 h, the check passes all the same.
* Despite that, the third ok line (`j_91.ts:353`), the EVIDENCE line "after the last retry (day 26)" (`j_91.ts:349`) and the evidence file §3 ("The end state after the last retry … the run records it") all say the state was read after the last retry.
* **Fix:** retrieve the invoice (`failed[0].invoice`) at the end. Record `nextPaymentAttempt` (`Invoice.next_payment_attempt`, `Invoices.d.ts:337`) in `TcRecord.final`. In `dunningProblems`, require it to be `null` (no retry still scheduled). Add the failing case "a retry still scheduled at the end".

### 3. Important: W13 runs before W6–W12, and its time is close to unbounded, so a slow clock can cut off R1.91's own proof
*Bug class: timeout budget; isolation claim not true.*
* `j_91.ts:431-432` puts W13 ahead of W6–W12, with the comment "its own try, so a W13 failure stops neither W6–W12 nor the clean-up". The try catches thrown failures, but not slow ones.
* W13's waits add up to about 40 min in the worst case. That is six advances at up to 300 s each (`j_91.ts:304-313`), plus `waitFor` at 90 s and 3 × 120 s, two `settle` loops of 60 × (1 s + a poll), and up to 30 s per receipt. walk.mjs sends TERM at 40 min (`walk.mjs:52`). A slow test-clock day would therefore kill W6–W12, the journey that carries `Completes: R1.91`, with "stopped by SIGTERM". Today the whole job takes 6–15 min.
* **Fix:** move the W13 call to after W12 (inside the same `try`, before `finally`), or give W13 one total deadline (for example 15 min, checked in `advance` and `first`) that fails W13 by name. Moving it is the smaller change, and it keeps the comment true.

### Nit 1: the PR body says "nine clock advances"
The code advances the clock six times: to day 4 + 1 h, 8, 10 + 2 h, 17, 24 and 26 + 2 h (`j_91.ts:322-334`; evidence §2 also lists six). The line to fix is PR body line 8. *Wording.*

### Nit 2: the retry window and the "day N" labels rest on `Event.created` being clock time
`at: ev.created` (`j_91.ts:342`) feeds the 2-week check (`j_91.ts:154`) and the printed "day X". The package docs say only "Time at which the object was created" (`Events.d.ts:36-38`), so it is unverified whether a clock-driven event carries the frozen time or the wall time. If it is wall time, the window check passes vacuously and every attempt prints "day 0.0". A sturdier source: the clock's `frozen_time` at the advance step after which each delivery first appeared. Or at least print which source was used. *Unverified assumption.*

### Nit 3: the rule's fail cases check that some problem fires, not the intended one
`j_91.ts:178` flags a fail case only when `dunningProblems` returns nothing. A case could keep "failing" for an unrelated reason after a later edit. Pair each case with the problem it is meant to raise (a substring) and compare against that. *Weak negative test.*

## Questions (left-out work, for the Lead)
* **BACKLOG row.** STRIPE-TEST-CLOCK is not yet a BACKLOG line (PR body Questions). The launch check is not yet on the go-live checklist, and the event ids are a later records change. These are for the Lead to add.
* **Behaviours the drive assumes without docs.** These are unverified because the docs were unreachable: that `invoice.upcoming` fires before a *trial's* end on a test clock, that Smart Retries runs on test clocks, and that `pm_card_chargeCustomerFail` is the right PaymentMethod name. The first run on main is the test of each one (try 1 of 3, as the PR says). A desk read of docs.stripe.com (PR body Questions) would settle them sooner.
* **Dangling references.** The header's `stripe-setup.ts LAUNCH_LINES` (`j_91.ts:46`, `j_91.ts:354`) and the evidence file's "the three LAUNCH lines" point at the open STRIPE-EMAILS-RETRIES PR, not at main. They dangle until that PR merges.
* **Expiring card.** Not driven, for a stated reason (sourced, not invented). It is covered only by the launch check, so the founder's "expiring card" ask is answered "live only".

## Evidence file and PR body: anything invented?
Apart from Finding 1's premise and Nit 1's count, nothing. The docs-unreachable gap is said plainly. Every package quote is word for word. "Proven in test mode" is phrased as "once its run on main is green". There is exactly one dated launch check (14 Dec 2026).

Reviewer: Changes 49ededf3b32ca322f66fb7eb5398c54718678200
