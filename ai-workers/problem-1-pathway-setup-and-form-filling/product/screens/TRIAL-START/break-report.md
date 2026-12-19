# TRIAL-START (R1.19 "a self-serve firm starts its own free trial", QA-1545) — break report

Breaker, 19 Dec 2026. Commit `d230f93d3e7bd7176832ecf886294295f78a2305` (branch `claude/trial-start`). Scope: the brief's money and permissions (`night/briefs/2026-12-19-18.md` on `lead/2026-12-18-l21b`) and `qa/reviews/claude-trial-start.pr-body.md`.
Ran on an isolated copy `brk_trial` on :4790 with `PLATFORM_IDENTITY=local`, no Stripe key (the billing stand-in plays Stripe; US$0, no network). Seven firms were signed up by clicks, and staff were inserted for each role. Attacks went through the API (fetch) and in Chromium (Playwright). The copy is stopped.
**Code under test.** The API process started at 05:21:47 UTC (plain `tsx`, no watch mode). From 05:24 UTC someone else left uncommitted edits in this checkout (`account.ts`, `trial.ts`, `signup.ts`, `routes.tsx`, `check_pf5_signup_billing.ts`). One of them targets M1 below. The server never loaded them, so every result here is for d230f93. Those edits are not part of this verdict.
Screenshots (not committed): `/tmp/claude-0/s/562168640308/scratchpad/shots/brk-*.png`.

## Breaks

### M1 — Major: a second trial Checkout is made after the first one finished, while its webhook is not yet handled
* **Steps.** Firm E (PROVISIONING) presses the door and gets `cs_fake000004`, then finishes it: 200, and the firm is TRIAL. To act out a webhook that has not been handled yet, I put the record back by SQL: firm `PROVISIONING`, `stripe_subscription_id` null. On Stripe this is the state between "Checkout complete" and the webhook being handled: seconds normally, and up to Stripe's 3 days of retries if the endpoint fails. The PR body says staging's webhook endpoint is still "Unconfirmed". Then I pressed the door again.
* **Expected.** No new Checkout once one has finished: the brief says "a double click makes one", and the task asks "more than one Checkout?". A word such as "waiting for Stripe" instead.
* **Actual.** 200 with a new session, `cs_fake000005`. `trialCheckout` reuses only an **open** session. A **complete** session just raises the attempt count, so a fresh Checkout is made (`api/src/platform/billing/trial.ts:50-52`). On Stripe, finishing it makes a second trialing subscription on the same customer. The webhook then ignores that subscription as "not this firm's live subscription" (`webhook.ts` findSubscription, break M2), so nothing on our side tracks it.
* **Why it is about money.** The Customer Portal has `payment_method_update` enabled (`ports/billing.ts:143`). If a card saved there becomes the customer's default, the untracked subscription can charge a second plan fee when its trial ends, instead of pausing. I could not check that on Stripe (no key).
* **How a person gets there.** m2 below: back from Stripe, the Billing page hides the card while it waits. If the person goes to Settings, Billing again, the button is back. Pressing it before the webhook is handled makes the second Checkout.

### m1 — Minor: "Your free trial has started." shown to a firm that is on hold or already running
* **Steps.** The Owner of a firm on hold (PAYMENT_HOLD) opens `/sign-up/trial-started`. I also tried the Owner of a firm that had been TRIAL for a while.
* **Expected.** No trial message, or the plain Billing page.
* **Actual.** Both see the green "Your free trial has started." The held firm sees it under the red hold banner. The test is only `trialToStart === false` (`web/.../saas/billing-page.tsx:112, 267`). Screenshot: `brk-held-trial-started.png`.

### m2 — Minor: after the return page, no way back to the button if the webhook never comes
* **Steps.** The Owner of a PROVISIONING firm opens `/sign-up/trial-started` (Stripe's success address) and the webhook does not arrive.
* **Expected.** After the wait, the card comes back, or a way to try again.
* **Actual.** The card is hidden while `?trial=started` is in the address (`billing-page.tsx:269`). After 30 seconds the page says "…refresh in a minute". Refreshing keeps `?trial=started`, which is removed only once the firm has moved (`:112-113`), so it stays a dead end. This also feeds M1.

### m3 — Minor: trial dates passed, but the card and the Home line still offer a step that always fails
* **Steps.** Firm C, PROVISIONING, `trial_ends_at` set 1 hour in the past. Settings, Billing at 1024 px.
* **Expected.** The card says the dates have passed and that the next step is Help.
* **Actual.** The card still says "…not started yet … No card needed." with the button. The button answers "Your free trial's dates have passed…", which is correct. Home still lists "Finish starting your free trial" first. The plan card below says "Trial ended 19 Dec 2026" next to "Your free trial goes on." Screenshot: `brk-dates-passed-1024.png`.

### m4 — Minor: more trial days than are left (the stand-in always; Stripe up to about a day)
* **(a) Open session reused with its old days.** Firm F pressed and got a 14-day session. Then its stored end was set to now + 2 days, and it pressed again: the same session came back (`cs_fake000006`). Finished, its trial now ends 14 days out. The stand-in's sessions never expire. On Stripe the session expires after 24 hours, so the excess is at most about one day, as the PR's "Known difference" says.
* **(b) The stand-in finish ignores passed dates.** Firm G had an open session, then its dates passed. The door correctly answers 409 `TRIAL_DATES_PASSED`, but `stand-in/trial-checkout/complete` on the old session still answered 200 and gave a fresh 14-day trial (`stand-in.ts:172-175`). This happens on local servers only.
* **(c) Days rounded up.** `trialDaysLeft` uses `Math.ceil` (`account.ts:56`). 13 days and 1 hour left becomes 14 days on Stripe, up to about 23 hours beyond the stored end. This can happen only once per firm.

## What held
* **Roles.** `POST billing/start-trial` and `stand-in/trial-checkout/complete` answer 403 `MISSING_PERMISSION` to the Case Manager, Case Officer, Billing and Finance, Read Only and Sales Intake roles, and 401 with no session. The Admin is allowed, and so is the Owner.
* **Parallel presses.** 8 at the same time all returned the same `cs_fake000002`: one Checkout.
* **Other firms.** Firm B finishing firm A's session: 404, and firm A did not change. There is no input for a customer, session or price on the door: the customer is read firm-scoped from the stored row.
* **Bad bodies on complete.** Missing, empty, `[]`, a number, `""` and an unknown id answer 404. `null` and bad JSON answer 400.
* **Replay.** Finishing a done session again: 404. Three finishes at the same time all answered 200, but there is one webhook receipt (`evt_standin…`) and one move.
* **Refusals.** Already TRIAL: 409 "Your free trial has already started." On hold: 409, the same words. Dates passed: 409 `TRIAL_DATES_PASSED`.
* **Not a fresh trial.** Firm D with 3 days left was given 3 days: its end is now + 3 days, not 14.
* **Moves.** A firm only ever moved PROVISIONING → TRIAL, through the webhook's own `refresh` (receipt outcome `TRIAL → TRIAL`, firm TRIAL). The door and the stand-in set no status.
* **Mailbox.** For a PROVISIONING firm, connecting FIRM and PERSONAL mailboxes answers 409 `FIRM_NOT_STARTED` in the brief's words, before any provider address is made. A Case Officer connecting the FIRM mailbox gets the role words, which is correct because they lack the key. After the start, connect answers 201 with the provider's consent address.
* **Home line.** The trial line shows only for the Owner and Admin of a PROVISIONING firm, and is gone after the start. A Case Officer's list is just "hours".
* **Banner.** `billing/banner` is `show:false` before the start.
* **Return pages.** Signed out, `/sign-up/trial-started` and `/sign-up/trial` lead to the sign-in card. A Case Officer reaching them sees "Plan details are for the firm's Owner and Admin.", with no button and no waiting message.
* **Keyboard and zoom.** Tab reaches the button at 720 px with scale 2 (200 % of 1440), with no sideways scroll. The 1024 px layout is fine.
* **Builder's check.** `tests/check_trial_start_browser.ts`: 23/23 on this copy.

Breaker: Fail d230f93d3e7bd7176832ecf886294295f78a2305

## Re-break (19 Dec) on df90e97
Commit `df90e97f26deb0b3f82348aac80eee2b2aa1e739`, clean checkout (no stray edits this time). Isolated copy `brk_trial2` on :4791, `PLATFORM_IDENTITY=local`, stand-in billing, now stopped. Ten firms signed up by clicks; staff inserted per role. Also an in-process run of `trialCheckout` with the fake billing port against the copy's database, to set expired and complete sessions together. Screenshots (not committed): `/tmp/claude-0/s/562168640308/scratchpad/shots/brk2-*.png`.

### Earlier breaks, re-run
* **M1 (second Checkout after the first finished): fixed.** Firm E pressed (`cs_fake000004`) and finished; I then reset it by SQL to PROVISIONING with no Stripe subscription (the webhook not handled yet). Next press: 409 `TRIAL_WAITING_FOR_STRIPE` with "Stripe has your free trial. We are waiting for its confirmation: refresh this page in a minute." No new session.
* **Ways round M1, all held:** 12 presses at once from two Owners and two Admins: all 409, no Checkout. Complete plus passed dates: `TRIAL_DATES_PASSED`. Waiting and then held: `TRIAL_ALREADY_STARTED`. Finishing the done session again: 404, and no other `cs_fake` id finishes either. In process: expired then complete, and complete then a newer expired, both give "waiting" with 0 made. 12 presses after completion: all waiting. Presses racing the completion: all waiting, 0 made (`trial.ts:49` uses `some(complete)`, so order does not matter). Live, the stand-in finish racing 8 presses by the Owner and an Admin gave either the same open `cs_fake000007` or 409 waiting. One receipt, no second session.
* **m1: fixed.** The Owner of a held firm on `/sign-up/trial-started` sees no trial notice, no "checking" and no card, only the hold banner, and the marker leaves the address (`brk2-held-trial-started.png`). A firm in TRIAL still sees "started", which is what the fix says.
* **m2: fixed.** Firm E in waiting, Owner on Stripe's success address at 1024 px. At 4 s it shows "checking", no card, `?trial=started`. At 64 s it says "taking longer", the address is plain `/settings/billing`, and the card and button are back. Pressing shows the waiting words in the error box, with focus on it. A reload gives the plain page with the card (`brk2-m2-slow.png`, `brk2-m2-press-waiting.png`).
* **m3: card fixed, the rest still there (Minor, carried over).** Firm C (dates passed, 1024 px) now gets "Your free trial's dates have passed. Ask us through Help…" and no button. But:
  * Home still lists "Finish starting your free trial" (`firm-ready.ts:51-54` uses `trialPending`, which ignores the dates).
  * The plan card still says "Trial ended 19 Dec 2026" above "Card payments are not set up… Your free trial goes on."
  * The card still says "No card needed." (`billing-page.tsx:274`).
  * Screenshots: `brk2-dates-passed-1024.png`, `brk2-dates-passed-home.png`.
* **m4: (a) and (b) fixed on the stand-in.** Firm F: a 14-day session, then the stored end was set to now + 2 days and the same session was finished. The trial ends on the stored end (21 Dec), not in 14 days. Firm G: finishing an old open session after the dates passed answers 409 `TRIAL_DATES_PASSED`, and the firm does not move. Firm D, 3 days left: ends in 3 days. On Stripe, (a) and (c) (an old session's days, `Math.ceil`) stay as the PR's "Known difference" (at most about one day, once). Not raised again.

### New
* **n1, Minor: "waiting" has no end and no alert.** Any complete trial session on the customer makes every press answer "refresh this page in a minute" (`trial.ts:49`, `account.ts:197`). There is no time limit and no `billing_not_set_up`-style alert. Two cases where it never ends:
  * the webhook never lands (the staging endpoint is "Unconfirmed" in the PR, and Stripe retries for 3 days);
  * the subscription from that session is cancelled on Stripe's side.
  In both, the firm stays PROVISIONING for good: Home and the card keep offering the step, and the words never point to Help. I proved this only by code and the SQL reset, not on Stripe. No money is at risk: no second Checkout is made.

### Spot-checks: what held
* **Roles.** `start-trial` and `stand-in/trial-checkout/complete` answer 403 `MISSING_PERMISSION` to the Case Manager, Case Officer, Billing and Finance, Read Only and Sales Intake roles, and 401 with no session. The Admin and the Owner are allowed.
* **One Checkout.** 8 presses at once all got `cs_fake000002`.
* **Other firms.** Firm B finishing A's session: 404. Firm H finishing I's: 404. Neither firm changed.
* **Bad bodies.** Missing, `""`, `[]`, a number, an empty or unknown id: 404. `null` and bad JSON: 400. Replay: 404.
* **Moves.** Only the webhook moved a firm. Every move has one `evt_standin…` receipt "checkout.session.completed: TRIAL → TRIAL", which lands just after the stand-in answers. The door and the stand-in set no status.
* **Mailbox, banner, Home line.** PROVISIONING mailbox connect: 409 `FIRM_NOT_STARTED`. After the start: 201. Banner `show:false` before the start. The Home trial line shows only to the Owner and Admin. The Case Officer's Home list is "hours" only.
* **Signed out.** `/sign-up/trial-started` keeps `?trial=started` through sign-in and comes back to "checking", then the card after the wait.
* **Keyboard and zoom.** Tab reaches the button at 720 px with scale 2, no sideways scroll.
* **Builder's check.** `tests/check_trial_start_browser.ts` gave 23/23 on a fresh copy (the first copy had used up its sign-up limit per address after my 10 sign-ups; that is not a finding).

Breaker: Pass df90e97f26deb0b3f82348aac80eee2b2aa1e739
