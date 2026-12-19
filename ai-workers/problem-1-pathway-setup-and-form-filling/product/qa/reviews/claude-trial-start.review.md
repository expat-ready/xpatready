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
Round 1 verdict above was: Request changes d230f93d3e7bd7176832ecf886294295f78a2305

## Re-review (19 Dec), fixes d230f93..df90e97, diff-only

Round 2 by a fresh reviewer, diff only: `git diff d230f93d3e..df90e97f26` (two commits: the review Major plus Nits 3 and 4 of
round 1; then the breaker's m1 to m4). The branch diff against `59e64d1878` was read only for context. The app was not
started. Journey test (reviewer role): **not run, no score**, because this review is diff-only and the Lead said not to
start the app. Risky PR (money, permissions): REVIEW.md §5 applies, and round 1's Important is resolved below.

**0 Important, 3 Nit, 0 Pre-existing** (0 Blocker, 0 Major, 2 minor, 1 nit)

### Round 1 findings

- **#1 Major: fixed (root cause).**
  - `api/src/platform/billing/trial.ts:49`: when any of the customer's subscription-mode Checkouts is `complete`, the
    function now returns `{ waiting: true }`, before an open session is reused and before a new one is made. The guard
    reads Stripe (`stripe.ts:137-141`, newest 100, `mode === "subscription"`, so card-saving setup Checkouts never trip
    it). It does not depend on the page or on our row, so every way to the door is covered: Home's line, a new tab, a
    second Owner or Admin.
  - `account.ts:197`: the door answers 409 `TRIAL_WAITING_FOR_STRIPE` with `TRIAL_WORDS.waiting` (`account.ts:52`). The
    page shows a non-503 problem's message in its error box (`billing-page.tsx:191`), so the words reach the person.
  - `firms/signup.ts:423`: the sign-up maps `waiting` to "no Checkout", and the firm stays setting up as before.
  - Test: `tests/check_pf5_signup_billing.ts:566-570` settles the session as `complete` with no webhook. Presses by the
    Owner and by an Admin each get 409 in the right words, and no new Checkout is made. The fake lists the customer's
    sessions with their status (`ports/billing.ts:209-211`), so the test runs the real branch.
  - Once the webhook is handled, `trialPending` is false and the door answers 409 "already started" as before. No second
    subscription can come from our door.
- **#2 minor (days rounded up): still open, no change.** The PR body says "rounded up" (pr-body l.35) and states the
  known one-day difference for a reused session (l.92). That is enough to accept it as a Nit. It is not raised again.
- **#3 minor (alert rule): fixed.** `account.ts:192` raises `TRIAL-START.stripe-not-ready` when `notReady` is set, else
  `TRIAL-START.no-price`.
- **#4 nit (route comment): fixed.** `web/src/modules/platform/routes.tsx:87`.

### Breaker's minors

- **m1: fixed for the case that matters.** `billing-page.tsx:113,270`: "Your free trial has started." needs
  `firmStatus === "TRIAL"`, so a held or paid firm on the return address sees nothing, and the marker still leaves the
  address. A firm that has been in TRIAL for days still sees it. That is true, so no finding.
- **m2: fixed.** `billing-page.tsx:117,272`: after `SLOW_MS` (60 s) the marker leaves the address and the card comes back
  under the "refresh" notice. `trialBack` is a one-time `useState`, so the notice stays until a reload, and a reload gives
  the plain page. A press then gets the 409 waiting words instead of a second Checkout, so m2 no longer feeds the Major.
- **m3: partly fixed.** See Nit 2.
- **m4 (b): fixed.** `stand-in.ts:176-178`: the stand-in's subscription ends on the firm's stored `trialEndsAt`, read with
  `firmScope` (firm scope), and passed dates get 409 `TRIAL_DATES_PASSED`. `db` became `protected` (`:83`) for that
  read, which is harmless. (a) and (c) are round 1's #2, which is accepted.

### New findings

#### 1. minor (Nit): "waiting for Stripe" has no end, so a Checkout whose webhook never lands leaves the firm stuck with "refresh in a minute"
*Bug class: dead end / missing escalation. New in this diff.*

`trial.ts:49` returns `waiting` for any `complete` session, however old. Two cases never clear: the webhook fails past
Stripe's 3 days of retries, or the session's subscription is refused as "not this firm's live subscription"
(`webhook.ts:147`, for example an orphan left by d230f93 on staging). In both, the firm stays PROVISIONING. Every press
then answers `TRIAL_WORDS.waiting` ("refresh this page in a minute", `account.ts:52`) for good, with no pointer to Help and
no alert to us. No money is at risk, so this is minor. Before the fix the same state made a second subscription.

Fix: in `account.ts` at the waiting branch, raise an alert (for example rule `TRIAL-START.waiting`, firm id only, as the
no-price alert does). Add "If this lasts, ask us through Help (the ? at the top of the page)." to `TRIAL_WORDS.waiting`.

#### 2. minor (Nit): passed dates still show the "not started… No card needed" line, Home's step and "Your free trial goes on" (breaker m3, partly fixed)
*Bug class: contradictory words.*

- `billing-page.tsx:274-275`: when `trialDaysLeft === 0` the button is now replaced by `WORDS.trialPassed`, which is right.
  But `trialToStartLine(b)` plus the bold "No card needed." are still shown just above it.
- Not touched in this diff: Home still lists "Finish starting your free trial" first, because the firm-ready item uses
  `trialPending`, which ignores the dates. The plan card still says "Your free trial goes on." (`account.ts:42` `STAYS`)
  next to "Trial ended".

Fix: when `trialDaysLeft === 0`, leave out the "No card needed." part. Make the Home item read the dates too (or point it
to Help). Or say in the PR body that these two are left as they are.

#### 3. nit (Nit): the m1 to m4 fixes have no test, the stand-in copies the passed words, and the PR body does not mention the new 409
*Bug class: missing test / duplicated words / stale record.*

- `tests/check_trial_start_browser.ts` and `check_pf5_signup_billing.ts` have no case for: a held firm on
  `?trial=started` (m1), the card coming back after `SLOW_MS` (m2), the passed-dates card (m3), or the stand-in refusing
  passed dates and using the stored end (m4).
- `stand-in.ts:177` writes the `TRIAL_DATES_PASSED` words out again instead of using `TRIAL_WORDS.passed`. The web's copy
  (`billing-contract.ts:149`) is a third copy.
- The PR body at head df90e97 has no line on `TRIAL_WAITING_FOR_STRIPE` or on the breaker fixes.

Fix: add the stand-in case (m4 (b)) and one page case (m1) at least. Import `TRIAL_WORDS.passed` in `stand-in.ts`. Add one
line to the PR body.

### Checked in this diff, sound

- **Money:** the waiting guard comes before the open session is reused and before a new session, so no path makes a
  second Checkout once one has finished. The stand-in can no longer give more days than the stored end.
- **Permissions:** no change. The door and the stand-in keep `agent/subscription:update-card`, and the new test also
  checks the Admin.
- **firmScope:** the new `platform_subscription` read in `stand-in.ts:176` is firm-scoped.
- **No status set by hand:** none added. The stand-in still moves the firm only through the signed webhook.
- **Words:** the new words are plain and say what happens. Minor 1 above covers the missing Help pointer.
- **a11y:** the passed-dates line is plain text in the labelled card section. The notices keep their tones. No new
  control was added.

Verdict: Approve. No Important is open, and round 1's Major is fixed at the root with a test. The three Nits are for the
builder to fix or answer and do not block.

Reviewer: Approve df90e97f26deb0b3f82348aac80eee2b2aa1e739
