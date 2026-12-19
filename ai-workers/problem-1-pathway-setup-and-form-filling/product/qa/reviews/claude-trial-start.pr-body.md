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

## Built: where it differs from the plan
* **The stand-in finishes through the real webhook door.** The stand-in step POSTs a signed `checkout.session.completed` to this server's own `/api/hooks/stripe`, the way Stripe sends it. My first version called `BillingEvents.receive` from inside the stand-in route. `firm-scope.ts` refused that: the webhook's bypass use is allowed on the hook route only. I did not widen the bypass list. The session is marked complete only after the webhook has taken the event, so a failed send can be tried again.
* **The local stand-in takes the stand-in price.** In `runtime-ports.ts` the stand-in is `fakeBilling({ standInPrices: true })`, so a plan with no Stripe price can still start its trial locally (`price_standin<plan>`). Staging and production use Stripe and never this.
* **No "days left / add a card" before the trial has started.** The page-wide trial banner (`banner.ts`) and the plan card's trial line are hidden while the trial is still to start. With them shown, the page said "Free trial: 14 days left … Add a card before then" next to "Finish starting your free trial". They come back once the webhook has moved the firm (checked in the browser).
* **The mailbox words are for PROVISIONING only.** A held firm never reaches `start` (the guard answers 402), and any other status keeps the callback's existing refusal. The firm's status is read with `ownFirm` (firm-scoped), as the card requires.
* **The Home line** is the firm-ready item `trial`. It is first in the list, needs the key `agent/subscription:update-card`, and is shown only while the trial is still to start (`trialPending`, the door's own test). It is never a step to tick.
* **Lookup key v2:** `stripe-setup.ts` makes `xr-plan-<code>-<interval>-v2`. On the fake, an account that holds v1 prices at other amounts gets new v2 prices at the plan amounts, and the old ids are never returned (`check_pf16_stripe_setup.ts`).

## Checks (isolated copies, local stand-ins, US$0)
| Check | Result |
|---|---|
| `tests/check_trial_start_browser.ts` (new) | **23/23** on the branch. **Fails on main**: with main's `api/`, `ports/` and `web/` in place, 4/8 passed and it stopped. The mailbox sent the not-started firm on to the provider (no words), the door was 404, and Home had no trial line. |
| `tests/check_pf5_signup_billing.ts` | **119/119** (was 107; new: door rules, reuse, replace, double click, no-price 503 with its alert, the webhook move, one function, a Case Officer's 403 over HTTP, the recorded-Stripe list) |
| `tests/check_pf16_stripe_setup.ts` | **71/71** (v1 → v2 on the fake) |
| `tests/check_pf19mc_connect.ts` | pass |
| `tests/check_ir4_firm_ready_browser.ts`, `tests/check_pf5sp3_hold_banner_browser.ts` | pass |
| `npm run typecheck` | PASS (15 known, 0 new) |
| `product/tools/module-cards.py pr` | Cards updated (`MODULE.rows/TRIAL-START.md` for api-platform and web-shell; `R1-91-1.md` now says v2). One FAIL is not from this PR: `api/src/MODULE.cases.md` is 41 lines, also 41 on main. |

The browser check proves, by clicks: sign-up leaves the firm PROVISIONING, the booking page is closed, and the mailbox refuses in the brief's words before Google. A Case Officer sees no line and no button and gets 403. The Owner's Home line opens Billing, whose card has the words and one button (axe clean at 1440 and 390, no sideways scroll). The stand-in step finishes it, the return waits, then "Your free trial has started.", and the firm is TRIAL through the webhook. The door then answers 409, the booking page opens, the mailbox reaches the provider's consent page, and `/sign-up/trial` opens Billing.

## Stripe docs read (19 Dec 2026)
* Idempotent requests (docs.stripe.com/api/idempotent_requests): keys "can be pruned once they're at least 24 hours old", and a reused key with different parameters is an error. So the key carries the attempt and the days.
* Checkout Sessions, create (docs.stripe.com/api/checkout/sessions/create), `expires_at`: a session expires "24 hours after creation" by default. So an expired session is replaced and an open one reused.
* Checkout Sessions, list (docs.stripe.com/api/checkout/sessions/list): filter `customer`; each session has `status` `open`, `complete` or `expired`, and `url`. This is `BillingPort.trialCheckouts`.
* Known difference: reusing an open session keeps the trial days it was made with. If a day has passed since, Stripe's trial end can be up to about one day later than our stored `trialEndsAt`. The webhook stores Stripe's end, as it does today.

## Proposal: setting up Stripe prices on staging with the test key staging already holds (propose only)
Nothing here was run, and no workflow file was changed.
1. **Prefer the existing staging task path.** `staging-reset.yml` runs one ECS task of the service's own task definition, by hand, from main only (`tools/staging-reset-task.sh`: RunTask with a container command override, the task's own environment, logs read back). The service task already has staging's database settings and `PLATFORM_STRIPE_SECRET_KEY` (the test key). `stripe-setup.ts` reads that key when `STRIPE_TEST_SECRET_KEY` is unset, and refuses a live key and `PLATFORM_ENVIRONMENT=production` before any call.
2. **The change I propose (a later PR, for the founder to merge, since it is a pipeline file):** a `stripe_setup` boolean input on `staging-reset.yml`, default false. When it is true, the task's command is `./node_modules/.bin/tsx --tsconfig api/tsconfig.json api/src/platform/billing/stripe-setup.ts --dry-run`, and with `dry_run: false` the same without `--dry-run`. Same guards: main only, the concurrency group, no deploy or walk running.
3. **Order:** a dry run first. It prints the prices it would make (v2 keys, the plan amounts) and any conflict, and writes nothing. Then a real run. Then a check that `platform_plan.stripe_*_price_id` are set, followed by one sign-up on staging that finishes its trial through Stripe test mode's Checkout.
4. **Unconfirmed, to check before the real run:** that the service task's database role may UPDATE `platform_plan`. The app connects as `xr_app`, which owns no table; if it is refused, the migrate task's role is the other option. Also that staging's Stripe test account has a webhook endpoint for `/api/hooks/stripe` whose secret is `PLATFORM_STRIPE_WEBHOOK_SECRET`, sending `checkout.session.completed` and `customer.subscription.*`.
5. Until the prices are there, the door on staging answers "Trials are not set up on this server yet. Nothing was changed." and raises the `billing_not_set_up` alert. Nobody is sent to an empty page.

## Review and break rounds (19 Dec)
* **Round 1 on d230f93d3e:** the reviewer asked for changes and the breaker failed it, both on the same Major. After Stripe's page was finished and before the webhook was handled, a second press made a second Checkout, so a second subscription we would never track. The breaker also found minors m1 to m4.
* **Fixes (e25b2fa370, df90e97f26):**
  * a finished trial Checkout makes no new one; the door answers 409 `TRIAL_WAITING_FOR_STRIPE` "Stripe has your free trial. We are waiting for its confirmation: refresh this page in a minute.", tested on the fake for the Owner and an Admin;
  * the alert rule now names its cause (`TRIAL-START.stripe-not-ready` or `TRIAL-START.no-price`);
  * "started" is said only to a firm in TRIAL (m1);
  * once waiting is slow, the return marker leaves the address and the card comes back (m2);
  * passed dates get the door's words and no button (m3);
  * the stand-in ends the trial on the stored end and refuses passed dates (m4).
* **Round 2 on df90e97f26:** a fresh reviewer approved it (diff-only), and the breaker passed it (12 presses at once from two Owners and two Admins all got 409 with no new Checkout; the earlier "held" list still holds). Browser check 23/23, check_pf5 120/120, the suite batch green.
* **Left as minor, not fixed, so the approved head stays (for the Lead):**
  * (a) "waiting" never ends and raises no alert if Stripe's webhook never lands. No money is at risk. My proposal: an alert on that branch, and a Help pointer in the words.
  * (b) With passed dates, Home still lists the trial line, the card still says "No card needed.", and the plan card's "Your free trial goes on." note sits beside "Trial ended". My proposal: firm-ready drops the line when no day is left, and the card drops "No card needed."
  * (c) No browser test yet covers m1 to m4 (the breaker checked each by hand).
  * (d) `stand-in.ts` writes out the passed-dates words again instead of using the shared copy.
  Each is a small follow-up I can do on the Lead's word.

## Sunday 20 Dec 12:00 IST
On track from my side: the code, checks and cards are pushed. What remains is the fresh reviewer, the breaker (money, permissions) and the Lead's read. Staging also needs the price set-up above, which is the founder's call: it needs a pipeline change or a run by hand.

Duplicate check: origin/main 05a31314a0 (plan), again at 59e64d1878 (build). No open PR matches "startTrial" or "trial-started". There is no BACKLOG row for it (DEMO-FIRM-MAPLE only walks it), and no branch `*trial*` apart from two old unrelated ones (`claude/opus-rereview-trial-2026-11-03`, `infra/rescore-trial`). #7817 (CL-AD2) touches `signup/verify-page.tsx`; this PR does not.

Docs read: Stripe API reference, Idempotent requests and Checkout Sessions (create, list, `expires_at`). Each is cited with its page and quote in the Checks section once read for the code.

Cost: US$0; live AI off; Stripe fake and the local stand-in only, nothing on staging.

Questions for the tech lead:
1. (Asked, not built, as the brief says.) Should a firm be on trial from the moment its email is confirmed, with Stripe joined later? It would need a rule for the trial's end when Stripe never joins. **My recommendation: decide after Monday.** This PR keeps today's rule (the webhook moves the firm), which can be undone.
