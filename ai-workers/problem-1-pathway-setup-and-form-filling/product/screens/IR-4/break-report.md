# IR-4 "Get your firm ready": break report

Head attacked: `facaeb142e583f6dbba08d5d1b00065bb55118ba` (branch `claude/screens-ir4-firm-ready`). Isolated copy http://localhost:4741, database `xr_studio_ir4` (never :4400). Live AI off, US$0, no Stripe call, no priced button pressed.
Scope: the PR body's concept (`qa/reviews/claude-screens-ir4-firm-ready.pr-body.md`): six steps, BR-1 to BR-5, the done-conditions table. "Hide this list" is its "Not here" line, so it is not a finding.
Set-up: Sample firms `brk-a` (one person in each of the six starter roles) and `brk-b` (Owner only), made in SQL plus `seedFirmFrontOffice` and `ensureBookingWording` (the same calls sign-up's `onFirmCreated` makes), each with a TRIAL subscription. Calls go through the API with local sign-in (`POST /api/platform/session/local`), terms accepted as in the test's `signIn`. Browser runs use Playwright.
Code paths are under `prototype/studio/`. Screenshots are in the session scratchpad (not committed): `/tmp/claude-0/s/954788231306/scratchpad/{held,fail,w320,w375,w640,w1024}.png`.

## Findings

**M1 Major: "Set up billing" reads Done once the no-card trial starts (BR-1: done only from what is stored).**
Steps: (1) Sign up a firm. `signup.ts:355` always starts the trial Checkout. `stripe.ts:124-126` opens it with `payment_method_collection: "if_required"` and a trial, so no card is asked for. (2) Stripe's `checkout.session.completed` arrives. `webhook.ts:152` writes `stripeSubscriptionId: snap.id` (`trialing` maps to TRIAL). (3) Open Home as the Owner.
Reproduced on the copy: `brk-b`'s subscription set to TRIAL with an id and no card, then `GET /api/platform/me/firm-ready` returned `{"key":"billing","done":true}`.
Expected: not done until a card is on file. The step's own words are "Add a card so your plan carries on after the trial", and the trial banner still says "Add a card".
Actual: every firm that finishes sign-up gets this step ticked before adding any card. The step then disappears from the list, and the firm is paused at trial end (`missing_payment_method: "pause"`).
Cause: `firm-ready.ts:56-58`. The comment at `firm-ready.ts:5` says "a card on file shows as a Stripe subscription id", which is not true for this trial. The subscription row stores no field that tells "card on file" apart from "trial with no card". `account.ts:56,62` gets that only from Stripe (`live.hasCard`).

**M2 Major: on the Solo plan, "Invite your team" can never be done, so the list never goes away (BR-5).**
Steps: (1) Use a firm on plan `solo` (seats_limit 1); `sample-solo` is one. (2) Its Owner runs `POST /api/platform/staff/invitations {email, roles:["CASE_OFFICER"]}`.
Actual: 409 `plan-limit-reached` ("Your plan (Solo (Sample)) allows 1 person"). `sample-solo`'s Owner gets 6 steps from `GET /me/firm-ready`, with team `done:false`.
Expected: a step that the firm's plan allows. Today a Solo firm's Owner and Admin see the card on every Home visit until they change plan.
Cause: `firm-ready.ts:18,45-46` does not take the plan's seat limit into account.

**M3 Major: a deactivated colleague still ticks "Invite your team" (a case the brief names).**
Steps on `brk-b` (Team plan): (1) Add a Case Officer. Team reads Done. (2) Owner calls `POST /api/platform/staff/{id}/deactivate {reason:"left the firm"}`, which returns 200 and the status is DEACTIVATED. (3) `GET /me/firm-ready`.
Actual: `{"key":"team","done":true}`. The Owner is the only active person, but Home strikes the step through and shows "Done" (screenshot `w375.png`).
Expected: not done. Billing already counts people as ACTIVE or SUSPENDED only (`account.ts:53`).
Cause: `firm-ready.ts:45`: `platformStaff.count({ where: firmScope(f) })` has no status filter.

**m1 Minor: an expired invitation still ticks "Invite your team".**
Steps on `brk-b`: (1) Send an invitation. (2) Let it pass `expires_at` (moved into the past in SQL to stand in for 72 h). (3) `GET /me/firm-ready`.
Actual: `done:true`. The Team page lists the invitation as `EXPIRED`, nobody can accept it, and billing's seat count leaves it out (`account.ts:54`, `expiresAt > now`).
Expected: not done. The step returns to not done only after the Owner revokes the expired invitation (checked: 200, then `done:false`).
Cause: `firm-ready.ts:46` filters on `revokedAt: null` only. It does not check `expiresAt` or `acceptedAt`.

**m2 Minor: "Set your hours" ticks for things that are not the person setting their own hours (BR-3: hours are each person's own).**
(a) The Admin of `brk-a` saves the Case Officer's "Normal hours" unchanged with `PATCH /api/front-office/staff/{coId}/availability-sets/{id}` (200). The Case Officer's own step then reads Done, although they did nothing.
(b) The Read-only person saves an empty week with `PATCH /me/availability-sets/{id} {windows:[]}`. The step reads Done, but no client can book them ("Clients can book you only inside your weekly hours").
(c) The Case Manager adds an empty second set with `POST /me/availability-sets {name:"Spare"}`. The step reads Done. After deleting that set it goes back to not done, which is consistent.
Cause: `firm-ready.ts:49-50` counts version > 1 or a second set. It does not look at who saved or whether any windows exist.

**m3 Minor: after "Try again", keyboard focus goes to the top of the page.**
Steps: make `/api/platform/me/firm-ready` answer 500. Home shows `role="alert"` "Could not load your checklist." with a "Try again" button (screenshot `fail.png`). Focus "Try again" and press Enter after the route recovers.
Actual: the list loads, but the button is removed from the page and focus falls back to `<body>`, so a keyboard user has to Tab through the whole menu again (about 25 stops) to get back to the steps.
Cause: `firm-ready.tsx:38`. Nothing moves focus to the section or its heading after the retry.

## What held
* **Roles (BR-2):** each of the six starter roles saw exactly the steps whose write route it can use.
  * Owner and Admin got all 6 steps, in order.
  * Case Manager, Case Officer, Billing/Finance and Read-only got only `hours` (0 of 1).
  * Using their own tokens, all four got 403 on `GET staff/invitations`, `GET web-forms`, `GET retainer-templates/starter`, `GET /platform/billing`, `PUT /platform/branding` and `PUT web-forms/:id/enabled`.
  * The database's `platform_role_permission` gives all six keys (`settings:edit`, `staff:manage`, `prospect:configure-form`, `retainer:configure-template`, `subscription:pay`, `subscription:update-card`) to OWNER and ADMIN only, so the `itemsFor` filter matches the routes.
* **Cross-firm:** the route takes no parameter, and every read goes through `firmScope` plus the staff id for hours. `brk-b`'s Owner got 404 on `brk-a`'s staff hours. The test's FR3 (sample-firm untouched) agrees.
* **Branding (BR-1):** both colour and logo are needed. Clearing the logo (`DELETE /platform/branding/logo`) and setting `colour:null` each untick the step, and setting them again re-ticks it. An empty colour is refused (422) and changes nothing.
* **Web form:** enabled ticks it and disabled unticks it. The Case Officer gets 403.
* **Retainer template:** a CONSULTATION template does not tick it. A RETAINER template ticks it. Switching that template off (`PATCH {active:false}`) unticks it.
* **Team:** a revoked invitation unticks the step.
* **Billing:** an old ENDED row next to a new TRIAL row read as not done. The unordered `findFirst` follows the `(firm_id, status)` index, so the live row is read first. This depends on the index rather than an explicit order, unlike billing's own `current()`.
* **Held firm (402):** `PAYMENT_HOLD` gives 402 for the Owner, Case Officer and Read-only. Home shows no checklist and no "Could not load" notice (`held.png`). No page error.
* **Failure states:** both 500 and a network abort show the danger notice. "Try again" can be reached by keyboard and reloads the list.
* **Layout:** no sideways scroll at 320, 375, 640 (1280 px at 200 % zoom) or 1024 px.
* **Keyboard:** Tab reaches every not-done step in order (hours, web-form, retainer, billing). Done steps are plain text, not links. The focus ring is visible (3 px ring).
* **BR-4:** the count is in words ("2 of 6 done"), each done step says "Done" in words with an icon, and the bar is `aria-hidden`.
* **Updating after a change:** `staleTime` of 2 s and a refetch when the window regains focus mean Home shows the new state when you come back to it.

Breaker: Changes facaeb142e583f6dbba08d5d1b00065bb55118ba
