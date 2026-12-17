# Break report: BILLING-NO-CUSTOMER (R1.1, firm billing page)

Branch `claude/confident-volta-65j631` at `dd300178d3`. Money path. Breaker pass, 17 Dec.
Method: the branch's `tests/check_billing_no_customer.ts` (22 PASS, 0 FAIL, re-run here), plus a scratch copy outside the repo
(`break.ts` in the session scratchpad) on its own throw-away database on Postgres :54329. Fakes only (`fakeBilling`). No Stripe key, US$0,
no priced button, no :4400. There is no `concept.md` / `challenge.md` / `build-notes.md` for this item. Scope is the PR body's
"Explainer" and "Plan" (`qa/reviews/claude-confident-volta-65j631.pr-body.md`).
Not walked in a browser: keyboard-only, 1024 px and 200 % zoom. The page change is one `<p>` plus two buttons hidden, read in code only.
Uploads, hierarchy, renames and 100 programs / 400 combinations do not apply to this change.

## Findings

### M1 (Major): "Update card" after the self-heal goes to Stripe, and the page then never confirms the card
- Did: Stripe set up, firm Active, no customer and no Stripe subscription (the staging firm). Opened billing (self-heal linked
  `cus_fake000001`), then pressed Update card. Code path traced for the return to `?card=saved`.
- Expected: a card the firm saves is confirmed or used. If the firm has no Stripe subscription to put a card on, the page says so
  before sending the Owner to Stripe.
- Actual: `card()` opens a setup-mode Checkout (`api/src/platform/billing/stripe.ts:86`). The webhook uses the card only
  `if (... row.stripeSubscriptionId)` (`webhook.ts:101`), so the card is attached to nothing. On return, `cardOnFile` stays
  `null` (`account.ts:99`, `:105`, read only from a live subscription). `confirmed()` needs `cardOnFile === true`
  (`billing-contract.ts:81-83`). So the page polls for 60 s, then shows "This is taking longer than usual. We haven't seen the
  change from Stripe yet; refresh in a minute." (`billing-page.tsx:172-174`), every time. This is the founder's demo path, and
  the PR body says "With a test key the buttons open Stripe's test pages".
- Repro: scratch `break.ts`, step 7 (self-heal, then card URL returned), then follow the code lines above.

### m1 (Minor): Change plan right after the self-heal says the plan "is not connected to card payments"
- Did: after the self-heal linked a customer, called `PlanChanges.preview` (step 7).
- Actual: 409 "Plan changes are not set up for this firm yet: its plan is not connected to card payments. Your plan stays as it
  is." (`plan-change/service.ts:60`). The same page shows "Update card" and "Manage plan and billing" (cardPayments true), so
  the two answers contradict each other. Nothing false about sign-in, so not a blocker.

### m2 (Minor): an Ended plan on a server where Stripe IS set up hears "Card payments are not set up for this firm yet"
- Did: one subscription set to ENDED, no customer, Stripe set up (fake). Called view(), then card().
- Expected: a reason that is true (the plan has ended), and no button that can only refuse.
- Actual: view gives `cardPayments: true`, so both Stripe buttons show (`account.ts:114`). A press gives 409 "Card payments
  are not set up for this firm yet. Nothing on your plan was changed." (`account.ts:57`, `:78`). That is untrue on this server.

### m3 (Minor): payment hold plus Stripe not set up leaves the Owner at a dead end
- Did: subscription PAYMENT_HOLD, no customer, `notReady`. Called view() and card().
- Actual: the note says "Card payments are not set up for this firm yet. Nothing on your plan was changed.", there is no
  button, and the hold still asks the firm to pay (`account.ts:40-41`, STAYS has no PAYMENT_HOLD entry). This is only possible
  on a server without a key, hence Minor.

### m4 (Minor): the saved address is put on the new customer quietly, and a failure there is dropped
- Did: stored address, `failOn: updateCustomerAddress`, pressed Update card (step 4).
- Actual: Checkout opens, the Stripe customer has no address, and nothing is recorded. The read has no field for it and there
  is no audit line (`account.ts:69`, `.catch(() => undefined)`). `setAddress` returns `onStripe: false`, so the page asks again
  (`account.ts:142-148`); this path does not. Stripe Tax can then miss the address on a first invoice.
- Held: with Stripe up, the stored address does go on the new customer (1 Main St, Toronto, ON, CA). `country` and `phone`
  are stripped correctly.

### m5 (Minor): every page read calls Stripe while Stripe is failing
- Did: `failOn: ensureCustomer`, 20 calls to view().
- Actual: 20 Stripe calls (`account.ts:98`). After a card return the page re-reads every 3 s for 60 s
  (`billing-page.tsx:64`), so one Owner's return during a Stripe outage makes about 20 create-customer calls. There is no backoff.

### m6 (Minor): the self-heal trusts only Stripe's 24-hour idempotency key, not a customer the firm already has
- Did: added an older ENDED row for the same firm with `cus_EARLIER0001`; current row ACTIVE, no customer (step 6).
- Actual: a new customer is created and linked (`cus_fake000001`), and the earlier one is not reused (`account.ts:57-60`
  reads only the current row). With real Stripe, after the key's 24 h that is a second customer for the firm, and
  invoices(), which reads only `sub.stripeCustomerId`, no longer shows the old invoices. Related: Stripe refuses a reused key
  with different parameters. If the firm's name or contact email changed within 24 h of sign-up's own `ensureCustomer`, every
  press answers 503 "try again" until the key expires. The fake models neither case (it dedupes by firm, forever,
  `ports/billing.ts:174-181`). Only reachable today in edge cases (sign-up makes one row per firm), hence Minor.

### m7 (Minor): a database or audit failure is reported as "We could not reach our billing provider"
- Did: audit `record` throws (step 10).
- Actual: 503 BILLING_UNAVAILABLE "We could not reach our billing provider…", nothing linked, and a Stripe customer already
  made (`account.ts:77`). A retry recovers through the idempotency key. The wording blames Stripe for our own failure.

## What held
- The untrue words are gone. No "Sign in again", "trial has not started" or "Start your trial first" on card, portal or change
  plan, for ACTIVE, TRIAL ("Your free trial goes on."), OVERDUE, HOLD or ENDED, with or without a key, and on the stand-in.
- Not set up (no key, or the local stand-in): card and portal give 409 with the true words. view gives `cardPayments: false`
  plus the same note, the page hides both Stripe buttons (`billing-page.tsx:70-71`), and no customer is made.
- Set up: opening billing makes one customer through `ensureCustomer` with sign-up's parameters, linked once with one audit
  line. A second open makes nothing new.
- Double press plus a second tab plus a page open, all at once: one customer, one link line (branch check, re-run).
- Stripe failing: the page still opens, the press answers 503 "try again", nothing is linked, and the old words never appear.
- Firm walls: every read and write goes through `firmScope(s.firmId, …)`. The other Sample firm's rows were unchanged after
  every step.
- Roles: GET billing needs `subscription:pay` (Owner and Admin), checkout needs `:update-card`, and portal needs `:cancel`
  (Owner only) (`routes.ts:70-87`). The self-heal happens only behind those guards. An Admin's card press self-heals and works,
  and a role without keys is refused by the guard before the service runs (code read).
- PAYMENT_HOLD with Stripe set up self-heals, so the firm can reach the card page to pay.
- Stale state: the link is `updateMany … stripeCustomerId: null`, followed by a re-read, so the stored customer wins.
