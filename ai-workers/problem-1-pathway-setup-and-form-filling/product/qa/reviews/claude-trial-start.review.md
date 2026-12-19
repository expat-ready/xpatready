# Fresh review: TRIAL-START (R1.19, QA-1545), PR #7890

Round 1, full diff `git diff 59e64d1878...d230f93d3e` (head d230f93d3e7bd7176832ecf886294295f78a2305), read against the
brief `product/night/briefs/2026-12-19-18.md` (branch `lead/2026-12-18-l21b`), the PR body and `api/src/platform/MODULE.md`.
Reviewer has no earlier round on this PR. Risky PR (money, permissions): REVIEW.md §5 applies.

**1 Important, 3 Nit, 0 Pre-existing**

Severity scale asked for by the Lead: 0 Blocker, 1 Major, 2 minor, 1 nit. Minor and nit together are the 3 Nits
(REVIEW.md §3).

Journey test (journey-test skill, reviewer role): **not run, no score.** The Lead told this review not to start the app.
`tests/check_trial_start_browser.ts` covers the journey on an isolated copy (T1 to T6). Someone who can start the app on
the builder's ports should run the journey score.

## Findings

### 1. Major (Important): a completed but not yet confirmed trial Checkout lets a second press make a second Stripe subscription
*Bug class: stale read / double charge path. Root cause.*

- `api/src/platform/billing/trial.ts:46-49`: only an `open` session is reused. If none is open, a new session is made,
  even when the customer already has a `complete` one. `attempt: earlier.length` then gives a new idempotency key, so
  Stripe makes a new session.
- `api/src/platform/billing/account.ts:180-183` (and `trialPending`, line 56): the door's only guard is our own row
  (`stripeSubscriptionId` null, firm PROVISIONING). That row changes only when the webhook has been handled.
- `web/src/modules/platform/saas/billing-page.tsx:269`: the card is hidden only while `?trial=started` is in the address.
  Open Settings, Billing any other way (Home's "Finish starting your free trial" line, the menu, a new tab) and the card
  and button come back.
- `api/src/platform/billing/webhook.ts:147`: the second completion is ignored ("not this firm's live subscription"). That
  leaves an orphan trialing subscription on Stripe for the same customer, which we never track or end. Today it pauses at
  trial end because no card is on it. But once the firm saves a card as the customer's default, Stripe can bill the
  orphan on its own clock, and our record never shows it.

The window is the time from finishing Stripe's page to the webhook being handled. Normally that is seconds. It can be
hours or days when the webhook fails and the receipts retry (up to 3 days, webhook.ts). Two Owners or Admins pressing at
once also hit it.

Fix: in `trialCheckout`, if any of the customer's trial Checkouts is `complete`, make no new session. Answer with a 409
whose words say Stripe has the trial and we are waiting for its confirmation, and add that to `TRIAL_WORDS` and the page.
Optionally also hide the card while a completed session waits. Add a fake test: `settleCheckout(id, "complete")` with no
webhook, press again, expect no new session.

The tests miss this: `check_pf5_signup_billing.ts` covers open, expired and double click, but never "complete, webhook
not yet handled".

### 2. minor (Nit): the days left are rounded up, so the trial can end up to a day after the stored end
*Bug class: off-by-one (rounding).*

`api/src/platform/billing/account.ts:54` rounds up (`Math.ceil`). `stripe.ts:128` sends `trial_period_days`, which counts
from when the subscription is made. The webhook then writes Stripe's `trial_end` over the stored `trialEndsAt`
(`webhook.ts`, refresh). So the stored end moves later by up to 23h59 on each start. A reused open session (up to 24
hours old, with the days it was made with) adds up to another day.

The brief says "never a fresh trial". This is not a fresh trial, but the end is not kept either.

Fix: send `subscription_data.trial_end` set to the stored end when it is at least 48 hours away (Stripe's minimum for
Checkout), and `trial_period_days` (rounded down) only when it is nearer. Or accept the drift and say so in the PR.

### 3. minor (Nit): the alert and the words say "no price" when the server is only missing its webhook secret
*Bug class: misleading diagnostics.*

`api/src/platform/billing/account.ts:189`: `this.ports.notReady` (for example, no `PLATFORM_STRIPE_WEBHOOK_SECRET`) raises
`billing_not_set_up` with rule `TRIAL-START.no-price` and `entityKey` set to the plan code. The on-call person then looks
at the plan's prices, not at the secret.

Fix: use a separate rule name for the `notReady` case (for example `TRIAL-START.not-ready`), or raise only when there is
no price.

### 4. nit (Nit): a route comment is on the wrong line
*Bug class: misplaced comment.*

`web/src/modules/platform/routes.tsx:87,91`: the `/sign-up/invited` comment ("PF-5s S8 (public): a private sign-up link…")
moved to the `/sign-up/trial` line. Put it back on line 87.

## Checked and found sound (no finding)

- **Permissions:**
  - `POST billing/start-trial` and the stand-in finish door both use `agent/subscription:update-card`. The Case Officer
    403 is tested over HTTP.
  - The stand-in finish door matches the session to the caller's firm and to status `open`, and gives 404 on any server
    that is not the stand-in.
  - Home's trial line needs the same key.
- **No status set by hand:** the door and the stand-in write no status. The stand-in posts a signed event to the real
  `/api/hooks/stripe`, and the move stays in `webhook.ts` refresh. The test checks that the firm stays PROVISIONING until
  the event.
- **firmScope:** every new `platform_subscription` read uses `firmScope` (`trial.ts`, `firm-ready.ts`, `banner.ts`).
  `platform_firm` reads use `ownFirm`, or `findUnique` by `s.firmId` as the existing `view()` already does.
- **Double click:** two presses at once can both list zero open sessions. They then send the same key (same attempt,
  days and price), so Stripe and the fake answer one session. If one press lists after the other has created its
  session, it reuses that session. The customer link writes its audit line only when `updateMany` linked it
  (`count === 1`), which is better than before.
- **Expired session replaced:** the count only grows, so the next attempt gets a fresh key. Tested on the fake and on
  recorded Stripe HTTP.
- **Logs and alerts:** the alert holds only the rule, the firm id, the entity and the plan code, and `AlertDetail`'s `Id`
  regex refuses anything else. Repeats are deduplicated for 5 minutes.
- **No live Stripe:** unit tests use the fake and a recorded `fetch`. The browser check runs on the stand-in with no key.
- **Lookup key v2:** proven with v1 prices at old amounts present, and v1 ids are never returned. No other code reads `-v1`.
- **Mailbox:** PROVISIONING is refused before `authUrl` (nothing goes to Google), with the brief's exact words. The
  FIRM-kind role check still runs first, and the callback's audit reason is unchanged.
- **Banner and Billing:** the trial banner and `trialLine` are hidden while the trial has not started, so a firm that
  needs no card is never told "add a card". Held firms are unchanged.
- **a11y on the card:**
  - It is a `section` labelled by its `h2`, the button shows `busy` and `disabled` during the hand-off, and errors go to
    the focused error box.
  - axe ran at 1440 and 390 in the browser check.
  - Small gap (not raised): after "Finish starting your free trial" on the stand-in, the pressed button is replaced and
    focus falls to the page body. Stand-in only.
- **Sign-up:** still catches any failure and leaves the firm setting up, now with one more Stripe read (the list). On the
  stand-in, sign-up now also makes a Checkout. That is intended.

## Questions (left-out work, P-582)

- The brief's open question (trial from email confirmation, Stripe joined later) is for the PR body. It is not built here.
- An open session made before a price change (for example before `stripe-setup` v2 writes new ids) is reused with its old
  price for up to 24 hours, because `trial.ts:47` does not compare the price. The risk is low because sessions expire.
  The Lead may want a row for this.

Reviewer: Request changes d230f93d3e7bd7176832ecf886294295f78a2305
