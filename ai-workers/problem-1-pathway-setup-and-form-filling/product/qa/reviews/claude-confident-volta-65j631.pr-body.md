Title: screens: R1.1 BILLING-NO-CUSTOMER — billing makes a missing Stripe customer, or says the truth (no "sign in again")

No migration; no shared contract changed (the billing read gains two optional fields, `cardPayments` and `cardPaymentsNote`; an older page ignores them).

## Explainer
What changed: on `/settings/billing`, a firm whose plan is Active but which has no Stripe customer no longer reads "Your free trial has not started yet. Sign in again to finish starting it." That was untrue: signing in never creates the customer. Now:
* **Stripe set up** (a test key on staging, the live key only in production): opening the billing page, or pressing "Manage plan and billing" or "Update card", creates the firm's Stripe customer. It uses the same call sign-up uses (`ensureCustomer`, Stripe idempotency key `pf5-customer-<firm>`). The customer is linked only where none is stored, with one audit line, and the press then goes on to Stripe.
* **Stripe not set up** (no key, or the local stand-in): the page says "Card payments are not set up for this firm yet. Your plan stays active." and hides both buttons to Stripe. Pressing through the API gives the same words (409 `NO_BILLING_ACCOUNT`, code kept for QA-775's notes).
* **Change plan** with no Stripe subscription now says "Plan changes are not set up for this firm yet: its plan is not connected to card payments. Your plan stays as it is." This route does not self-heal: making a subscription is a priced step.
Why: the founder found the untrue words on staging before a demo (17 Dec, 09:3x IST, via desk 3).
What could break: a firm on a server with a Stripe key now gets a Stripe customer (test mode on staging) the first time its billing page opens. Nothing is charged: a customer has no subscription and no price.

## What and why
Item R1.1 (firm billing), founder ask BILLING-NO-CUSTOMER. Cause confirmed (P-502): `api/src/platform/billing/account.ts:110` and `:117` (card, portal) and `api/src/platform/billing/plan-change/service.ts:59` threw `NO_BILLING_ACCOUNT` with the sign-in words whenever the subscription had no Stripe customer or subscription. Only sign-up's `startTrial` ever made a customer (`firms/signup.ts:375`), and no sign-in path calls it. A firm seeded or set up outside sign-up (like the staging firm) could never get one.

## Plan
1. `BillingAccount.customerOf`: if no customer is stored, the plan is not Ended and Stripe is set up (no `notReady`, not the stand-in), call `ensureCustomer` with sign-up's parameters. Link it with `updateMany … where stripeCustomerId is null`, then re-read, so the stored customer wins a race. Write one `platform.subscription.customer_linked` audit line. Put a saved business address on the customer, best effort, as `setAddress` does. Done.
2. card and portal use it. If Stripe fails, they answer 503 "try again" and link nothing. If Stripe is not set up, they give the plain words. The view self-heals quietly and reports `cardPayments`. Done.
3. The page hides "Manage plan and billing" and "Update card" where `cardPayments` is false and shows the note. Done.
4. Audit of every other `NO_BILLING_ACCOUNT` caller: only `plan-change/service.ts:59`; reworded. Web code has no use of the code. Done.

Duplicate check: searched BACKLOG*.md and done rows for "NO_BILLING_ACCOUNT", "no customer", "BILLING-NO-CUSTOMER"; open PRs (one billing PR, expat-ready/xpatready#7020, Stripe email settings, a different file set); main's code; qa/BUGS.md; none.

## Done when; stop after 3 tries
Done when `tests/check_billing_no_customer.ts` fails on main and exits 0 on this head:
* an active firm with no customer gets one when Stripe is set up (the fake BillingPort stands in for Stripe), or gets the true message when it is not;
* no "Sign in again" or "trial has not started" on an active plan, from card, portal or change plan;
* the existing billing checks pass.
Stop after 3 tries on any step, then "Question for the tech lead" on this PR.

Mutation: main's code is the mutant (no self-heal, the old words): the check gives 11 FAIL there, then exit 1 (measured).

## Checks
* `tsx tests/check_billing_no_customer.ts`: 22 passed, 0 failed, exit 0 on this head. On main's code (test kept, `api/` and `web/` stashed): 11 FAIL (the old words quoted), exit 1.
* Breaker cases inside it: a double press plus a second tab plus a page open, all at once, give one customer and one link line. Stripe failing gives 503 "try again", nothing linked, and the page still opens.
* `run-suites.sh --changed origin/main..HEAD`: (filled in below after the run).

On the demo: after merge, open /settings/billing as the Owner of a firm with no Stripe customer. With no Stripe key the note shows and the two Stripe buttons are gone. With a test key the buttons open Stripe's test pages.
Cost: US$0. Live AI off; no Stripe call in any test.
Docs read: none (no new library API)

## Questions
Question for the tech lead: no `Completes: R1.1` line. This mends a merged item, and R1.1's proof is not re-run by this PR. Recommendation: leave it out unless you want item-proof to re-run R1.1. Money path (P-823): the Lead reads the diff before merge.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsN9EXjbC4JWYK7wKQ
