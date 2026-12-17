Title: screens: R1.1 BILLING-NO-CUSTOMER — billing makes a missing Stripe customer, or says the truth (no "sign in again")

No migration; no shared contract changed (the billing read gains two optional fields, `cardPayments` and `cardPaymentsNote`; an older page ignores them).

## Explainer
What changed: on `/settings/billing`, a firm whose plan is Active but which has no Stripe customer no longer reads "Your free trial has not started yet. Sign in again to finish starting it." That was untrue: signing in never creates the customer. Now:
* **Stripe set up** (a test key on staging, the live key only in production): opening the billing page, or pressing "Manage plan and billing" or "Update card", creates the firm's Stripe customer. It uses the same call sign-up uses (`ensureCustomer`, Stripe idempotency key `pf5-customer-<firm>`). The customer is linked only where none is stored, with one audit line, and the press then goes on to Stripe.
* **Stripe not set up** (no key, or the local stand-in): the page says "Card payments are not set up for this firm yet. Your plan stays active." and hides both buttons to Stripe. Pressing through the API gives the same words (409 `NO_BILLING_ACCOUNT`, code kept for QA-775's notes).
* **Card return with no Stripe subscription:** with no subscription, nothing can confirm a saved card. So after a return from Stripe's card page the page no longer waits 60 s and then says "taking longer". It says "You finished on Stripe's card page. Your plan is not billed through Stripe yet, so nothing was charged." (breaker M1). The new optional read field is `onStripe`.
* **Ended plan where Stripe is set up:** no Stripe buttons are shown, and the press answers "This firm's plan has ended, so it has no card payments to manage." (breaker m2).
* **Change plan** with no Stripe subscription now says "Plan changes are not set up for this firm yet: its plan is not billed through Stripe yet. Your plan stays as it is." This route does not self-heal: making a subscription is a priced step.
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
* `run-suites.sh --changed origin/main..HEAD` selected **every browser suite** (a shared-route match on `account.ts`). Per `/next` §4 I ran the suites of the files touched instead; the PR's GitHub check runs the rest. After merging main (ece2145a9e), all with `tsx --tsconfig api/tsconfig.json`, each exit 0:
  * `check_billing_no_customer` 27/27
  * `check_pf5_signup_billing` 107/107
  * `check_pf16_billing_rules` 58/58
  * `check_pf16_billing_emails` 47/47
  * `check_pf5_exit_clock` 34/34
  * `check_csmv1_money_visibility` 33/33
  * `check_fo7g3_bill_to` 30/30
* `check_pf5s2_billing_browser` 55/55, exit 0, on the isolated copy `screens_bnc` on :4742 (never :4400). Its three DW4 card-return steps fake a Stripe-billed firm over a record with no Stripe subscription, so their rewrites now also say `onStripe: true`. This is a test change, and it keeps them testing what they meant to.
* Walk like a person at 1440 px on the same copy (Owner of the Sample firm, Active plan, no customer, no Stripe key), exit 0. The page shows the note. It has no "Manage plan and billing", no "Update card", no Stripe hint, and no "Sign in again" anywhere. The API answers 409 with the same words. A card return with no Stripe subscription shows the new words with no "Checking…", and the return marker leaves the address. No page errors. Screenshots stay on the lane copy.
* `typecheck`: web 0 errors; api "no new type errors (15 known, 0 fixed)". `eslint` on the touched files: exit 0. `graph.mjs --check` exit 0. `count-any`: 413, the same as the base.
* Module cards: rows in `api/src/platform/MODULE.rows/BILLING-NO-CUSTOMER.md` and `web/src/MODULE.rows/BILLING-NO-CUSTOMER.md`. `module-cards.py pr` still fails on `api/src/MODULE.cases.md` at 41 lines. That is pre-existing: main has 41 lines too, and this PR does not touch the file.

On the demo: after merge, open /settings/billing as the Owner of a firm with no Stripe customer. With no Stripe key the note shows and the two Stripe buttons are gone. With a test key the buttons open Stripe's test pages.
Cost: US$0. Live AI off; no Stripe call in any test.
Docs read: none (no new library API)

## Review
Round 1, on dd300178d3. Reviewer verdict **Changes**: 3 Important, 3 Nit, 1 Pre-existing. Breaker: 0 Blocker, 1 Major, 7 Minor. Reports: `screens/BILLING-NO-CUSTOMER/review.md` and `break-report.md`. Each finding is answered once:
* Review I-1 / breaker M1 (a card return never confirms with no Stripe subscription): fixed in d123164bc4, with a test (`onStripe`, the page stops waiting).
* Review I-2 (the Stripe hint under "Change plan" alone): fixed in 376df7e4bb. Seen in the browser walk; the source test also checks it.
* Review I-3 / breaker m2 (Ended plan with Stripe set up): fixed in d123164bc4, with pass and fail tests.
* Breaker m1 (the change-plan words contradicted the card buttons): reworded to "not billed through Stripe yet" in d123164bc4.
* Breaker m3 (a held firm with no Stripe key cannot pay): not changed. With no key there is no payment rail at all, and the hold line already says what is needed. This is not this row's to solve.
* Breaker m4 (address put on the new customer, failure dropped): kept best effort. Saving the address again repeats it, and Stripe Tax's hold on a draft invoice (webhook.ts) still guards the first invoice.
* Breaker m5 (Stripe called on every read while it is down): only while the firm has no customer and Stripe fails, and at most 20 reads (the 60 s return window). Accepted.
* Breaker m6 / reviewer's question (a second customer when the firm has one on an older row): fixed in d123164bc4. The firm's earlier customer is linked again, with a test. The 24-hour idempotency window is covered by that and by the stored link.
* Breaker m7 / review Nit 5 (a database failure blamed on Stripe): fixed in d123164bc4. Only `ensureCustomer`'s failure gives the Stripe words.
* Review Nit 4 (real Stripe gives a 409 idempotency conflict on simultaneous requests): safe. It becomes 503 "try again", and the next press finds the linked customer. The race test proves "one customer", and "all go on" holds for the fake.
* Review Nit 6 (placeholder run line): filled in above.
* Round 2, on 68169a91c7: **Approve**, 0 Important, 2 Nit. Both are kept for a follow-up, so that this approved head needs no round 3:
  * Nit 1: the page side of the card-return fix is proved by the browser walk and a source pattern, not by a committed rendered step. Follow-up: one DW4 step in `check_pf5s2_billing_browser.ts` with `onStripe: false`.
  * Nit 2: the audit line says "created" when an earlier customer is linked again. Follow-up: add `reused` to the detail and say "linked" in the summary.
* CI after the Approve, on f4af8f27b9: pr-suites part 11 failed in `check_sa4_taxnum_browser.ts` ("the Owner reaches Add numbers by Tab"). The cause is this PR's: `canPortal` had come to mean "the Owner, and card payments set up", but the tax numbers section uses it to mean "the Owner". So with card payments off, the Owner lost Add numbers. Fixed in 60dc406512: the person's keys stay the person's, and only the Stripe buttons wait on card payments. `check_billing_no_customer` checks it too. Local runs, each exit 0:
  * `check_sa4_taxnum_browser` 14/14 (it failed on f4af8f27b9, same step)
  * `check_pf5s2_billing_browser` 55/55
  * `check_pf16_plan_change_browser` 34/34
  * `check_pf16_banner_browser` 29/29
  * `check_adopt13_settings_hub_browser` 45/45
  * `check_billing_no_customer` 27/27
  
  This head needs a fresh Approve.
* Review Pre-existing 7 (`firms/signup.ts:371` "Sign in to finish starting your free trial."): out of this row (not a `NO_BILLING_ACCOUNT` caller). See the question below.

## Questions
Question for the tech lead: no `Completes: R1.1` line. This mends a merged item, and R1.1's proof is not re-run by this PR. Recommendation: leave it out unless you want item-proof to re-run R1.1. Money path (P-823): the Lead reads the diff before merge.
Question for the tech lead: sign-up's own "Sign in to finish starting your free trial." (`firms/signup.ts:371`) is untrue in the same way. Recommendation: a small follow-up row that makes the billing page's self-heal also start the no-card trial Checkout, or rewords that line.
Question for the tech lead: an Active firm with no Stripe subscription is never billed (the staging firm). Recommendation: an X-row on how such firms move onto a Stripe subscription; this PR only tells the truth about it.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsN9EXjbC4JWYK7wKQ
