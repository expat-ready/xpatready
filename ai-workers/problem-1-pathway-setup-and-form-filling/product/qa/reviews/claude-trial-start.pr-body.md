Title: runtime: R1.19 TRIAL-START — a self-serve firm finishes starting its free trial by its own clicks, no card (QA-1545)

No migration. No firm status rule changes (no `FIRM_MOVES`, no serving-status list, no status set by hand): the webhook stays the one move from `PROVISIONING` to `TRIAL`.


## Second PR on this branch (19 Dec)
The first PR of this branch (https://github.com/expat-ready/xpatready/pull/7883) held only this plan. The opener App opened it ready, not as a draft, and it merged by itself at 04:49 UTC. My `convert_to_draft` call was refused by P-911 before that (quoted on #7883). The branch was then started again from main 59e64d1878 with the code, so this PR is the build. It opens as a draft because it holds app code.

## Lead 21's additions (19 Dec)
* **Price ids nulled by `20261217130100_shared__pricing_apply_bands`:** as ruled, the lookup key in `stripe-setup.ts` moves to `xr-plan-<code>-<interval>-v2`. `check_pf16_stripe_setup.ts` shows, on the fake, that an account holding v1 prices gets new v2 prices at the plan amounts, and that the old ids are never used.
* **No price on the server:** the door answers 503 `TRIAL_NOT_SET_UP` "Trials are not set up on this server yet. Nothing was changed.", raises one `billing_not_set_up` alert (rule, firm id, plan code only), and never sends the person to an empty page.

## What and why
QA-1545 (Critical), found 19 Dec on staging by the founder and proven in the code by Lead 21 (brief `product/night/briefs/2026-12-19-18.md`):
* Sign-up makes the firm `PROVISIONING` (`api/src/platform/firms/signup.ts`). The only move to `TRIAL` is the webhook of a finished no-card trial Checkout (`billing/webhook.ts` `refresh`).
* That Checkout's address comes back as `checkoutUrl`, and no page uses it. Its return pages `/sign-up/trial-started` and `/sign-up/trial` have no route.
* Saving a card does not help: with no Stripe subscription, the webhook answers "no subscription yet".
* So every self-serve firm stays `PROVISIONING`, and its mailbox, booking page, web enquiry form, web address, logo on public pages, client card payments and data download all refuse it.

## Plan (written before the code, as asked)
1. **One shared function for the trial's Checkout** (`api/src/platform/billing/trial.ts`, `trialCheckout`). It holds what `SignUp.startTrial` does now:
   * the stored customer wins, or else `ensureCustomer`;
   * the price comes from the stored plan and period;
   * then the Checkout.
   `signup.ts` calls it (no copy), and so does the new door.
2. **Stripe's 24 hours, twice** (cited on the PR from Stripe's public docs: idempotency keys "can be pruned once they're at least 24 hours old"; a Checkout Session "expires 24 hours after creation" by default):
   * A new port read, `BillingPort.trialCheckouts(customerId)`: the customer's subscription-mode Checkout Sessions with their status. In the Stripe adapter this is `checkout.sessions.list({ customer })`; the fake keeps them in memory and a test can expire one.
   * An **open** session is reused (same address, nothing created).
   * Otherwise a new one is made with the idempotency key `pf5-trial-<firm>-<price>-<n>-<days>`, where `n` counts the firm's earlier trial sessions. So:
     * an **expired** session is replaced (a new `n`);
     * a **double click** makes one (same `n`, same days, so Stripe replays one answer);
     * the same key never carries different parameters.
3. **The door** `POST /api/platform/billing/start-trial`, under the card door's key `agent/subscription:update-card` (Owner and Admin), `@HoldOpen` like the other billing doors.
   * Only for a firm that is `PROVISIONING`, whose current subscription is `TRIAL` with no Stripe subscription.
   * The trial days are those **left** to the stored `trialEndsAt`, rounded up, at least 1. It is never a fresh trial.
   * Refusals, in words:
     * 409 "Your free trial has already started." (the firm is not `PROVISIONING`, or the subscription already has a Stripe subscription);
     * 409 "Your free trial's dates have passed. Ask us through Help." (no day left);
     * 503 "billing not set up" or "unreachable" (the existing words).
   * The answer is `{ url }`. A Case Officer gets 403 from the key.
4. **The stand-in** (a local server with no Stripe key; Stripe fake only, US$0):
   * A plan with no Stripe price uses the stand-in price `price_standin<plan code>`, which the stand-in fake accepts.
   * A local-only door `POST /api/platform/billing/stand-in/trial-checkout/complete` (the same key, 404 on any server that is not the stand-in) plays Stripe finishing that Checkout. It puts a trialing subscription with no card on the fake, and hands a signed `checkout.session.completed` event to the real webhook handler.
   * The firm then moves by the existing rule (`refresh`); nothing sets a status by hand.
5. **Billing view** gains `trialToStart` (the door's own test) and `trialDaysLeft`.
6. **Screens.**
   * **Settings, Billing:** for such a firm, a card that says "Finish starting your free trial", "No card needed.", and has one button. The button goes to Stripe's page, or on the stand-in to the stand-in step.
   * **Back from Stripe** (`/sign-up/trial-started`, a real page that opens Billing with `?trial=started`): it waits for the webhook as the card page does, then says "Your free trial has started." Cancelling (`/sign-up/trial`) goes back to Billing with the card still there.
   * **Home:** "Get your firm ready" gets a first line, "Finish starting your free trial", with the same link. It is shown only to a person who holds the key, while the firm needs it.
7. **The mailbox's words** (`connections.ts` `start`):
   * When the firm is not started, it refuses **before** sending the person to Google: 409 `FIRM_NOT_STARTED`, "Your firm's free trial has not started yet. The Owner can finish it in Settings, Billing."
   * Never "your role can't connect this mailbox".
   * The callback's own check and its audit reason stay as they are.
8. **Tests.**
   * `check_pf5_signup_billing.ts`: the door's rules (each refusal, the stored plan and period, days left), reuse, replace and the double click on the fake, and the recorded-Stripe adapter's list.
   * New `tests/check_trial_start_browser.ts` (isolated copy, stand-in). It signs a firm up by clicks and finds the booking page closed and the mailbox refusal in the right words. It finishes the trial by clicks (the webhook on the fake), then the booking page opens and the mailbox connect step reaches the provider. A Case Officer sees no button and the door refuses them. axe at 1440 and 390. It fails on main.

## Done when
* The browser check above passes, and fails on main.
* A Case Officer sees no button and the door refuses them.
* `check_pf5_signup_billing.ts` passes.
* A fresh reviewer and a breaker (money, permissions) pass.
* The Lead reads the whole diff.
* Wanted on staging by Sun 20 Dec 12:00 IST; if it will not make that, I say so here by 18:00 IST today.
* Stop after 3 tries on one check, then ask the Lead here.

Duplicate check: origin/main 05a31314a0. No open PR matches "startTrial" or "trial-started". There is no BACKLOG row for it (DEMO-FIRM-MAPLE only walks it), and no branch `*trial*` apart from two old unrelated ones (`claude/opus-rereview-trial-2026-11-03`, `infra/rescore-trial`). #7817 (CL-AD2) touches `signup/verify-page.tsx`; this PR does not.

Docs read: Stripe API reference, Idempotent requests and Checkout Sessions (create, list, `expires_at`). Each is cited with its page and quote in the Checks section once read for the code.

Cost: US$0; live AI off; Stripe fake and the local stand-in only, nothing on staging.

Questions for the tech lead:
1. (Asked, not built, as the brief says.) Should a firm be on trial from the moment its email is confirmed, with Stripe joined later? It would need a rule for the trial's end when Stripe never joins. **My recommendation: decide after Monday.** This PR keeps today's rule (the webhook moves the firm), which can be undone.
