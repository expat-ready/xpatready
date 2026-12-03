Verdict: Changes at 1b2efb71842b164948915beece467250af919535

# Review: Change plan on Plan and billing (R1.91-2, PF-5s S6 + PF-16 part 1a's screen), round 1

Independent reviewer (screen-review and journey-test skills, root REVIEW.md), 3 Dec. I did not build this screen. Branch `claude/amazing-hamilton-wq8ddf` at 1b2efb718, `git diff origin/main...1b2efb718`. Concept r2 (`concept-change-plan.md`), challenge and Lead response, board, shape row R1.91-2.
**Risky PR (money, REVIEW.md §5):** each Important below must be fixed, or resolved with a one-line reason I accept, before Approve.

**4 Important, 2 Nit, 0 Pre-existing.** Ship after fixes.

## What I ran
* API check `check_pf16_billing_rules.ts`: **49 passed, 0 failed**. Browser check `check_pf16_plan_change_browser.ts` on an isolated copy at :4438: **24/24 passed**, axe 0 violations at 400/1024/1440, no sideways scroll, no page error, no stripe.com request.
* **Mutation:** `lower()` (service.ts:82) changed to `return true`: API check still **49/49** (Important 1).
* Own walk on a plain isolated copy at :4438 (no harness, no Stripe key) as the Owner: keyboard only, 1440 px and 720 px CSS at 2x (200 % zoom). Fresh copy and copy after the check (Important 4).

## Findings
**1. Important: the higher-plan side of SA4-D28 (c) is not tested. Bug class: test proves nothing (money kind).** `service.ts:70, 76-83`. The concept (§6) lists "M3 lower + monthly → yearly: preview kind renewal / higher + monthly → yearly: now". Only the lower case is tested (`check_pf16_billing_rules.ts:297-300`). Every other monthly → yearly preview is the same plan (`:228, :245, :289`), which skips `lower()`. The browser check gives Firm no yearly price (`check_pf16_plan_change_browser.ts:48`). With `lower()` forced to `true`, a raise (Team monthly → Firm yearly) would book at the renewal and charge nothing now, and all 49 checks still pass. **Fix:** add a Firm yearly price in the API check. The pass test: Team monthly → Firm yearly previews kind `now` with Stripe's amount. Also test the fallback branch (the target has no price at the current period, so the yearly prices are compared).

**2. Important: the Stripe adapter's two changes are not tested. Bug class: test proves nothing (adapter).** `stripe-plan-change.ts:26` reads `cancel_at_period_end`, and `:64` sets phase 2's `duration.interval` to the target's. The recorded-answers harness (`check_pf16_billing_rules.ts:43-75`) has no `cancel_at_period_end` on its subscription and never asserts `phases[1][duration][interval]`. Every CANCEL_PENDING test uses the fake port. In production, the server refusal SA4-D24 needs (challenge M1) depends on that adapter line, and removing it passes every check. **Fix:** in `recordedStripe`, the subscription carries `cancel_at_period_end: true` and `current()` returns `cancelAtPeriodEnd: true`. A lower plan's yearly booking sends `phases[1][duration][interval]=year`, read from `lastForm()`.

**3. Important: a booked move whose price matches no plan is hidden, and the Owner is stuck. Bug class: missing state (concept BR-6).** `service.ts:93-96`: `booked` is null when `pendingPriceId` maps to no `platform_plan` row (for example, a plan's price id was replaced after the schedule was made). `offReason` (`plan-change-contract.ts:71-78`) then leaves Change plan on. Every preview answers 409 PLAN_CHANGE_BOOKED "Withdraw it first" (`service.ts:58`), but the page has no Withdraw. BR-6 says "while anything is booked, Change plan is off". The fix the builder agreed for challenge M4 says "An unmapped price reads 'A change is booked for <date>'". **Fix:** when no plan is found, return `booked: { plan: null, period: null, effectiveAt }`. The page shows "A change is booked for <date>." with Withdraw (the server's `withdraw` already releases the schedule), and Change plan is off. Add one fail test (unmapped pending price → booked shown, preview 409) and one pass test (withdraw clears it).

**4. Important: on a copy without a Stripe key (the demo), the panel gives false or misleading words. Bug class: wrong error state (concept §6 and §7 Q2, the Lead's answer).** The concept and the Lead's Q2: "a plain local copy with no Stripe key cannot change plan (preview 503 'Billing is not set up here'), and the demo at :4400 shows the button with that answer". What I saw on :4438:
* Fresh copy, Sample firm Active: Change plan is on. Picking Firm says "**Your free trial has not started yet. Sign in again to finish starting it.**" (409 NO_BILLING_ACCOUNT). That is false for an Active firm.
* A copy whose subscription has a Stripe id (left by the browser check): every pick says "**We could not reach our billing provider… Try again in a few minutes.**" (503 BILLING_UNAVAILABLE). That describes a passing outage, but the copy can never change plan.

Cause: `features/platform-billing-rules.ts:19` passes `notReady` only from the billing ports, so the no-key fake is used silently. The state GET and the preview never answer BILLING_NOT_SET_UP. **Fix:** when there is no key, give `PlanChanges` a `notReady` reason ("Plan changes need the billing provider, which is not set up here."). Then the GET and the preview answer 503 BILLING_NOT_SET_UP, and the panel shows those words. Add one check on a no-key copy. The wiring line is outside the diff, but this PR is what puts the button on the demo.

**5. Nit: the renewal date for monthly → yearly can be a day off. Bug class: date arithmetic.** `service.ts:34, 109`: `addPeriod` takes 29 Feb 2028 to **1 Mar 2029**. Stripe's billing anchor gives 28 Feb. **Fix:** take the preview invoice's period end from Stripe (the challenge's M2 fix), or clamp to the month's last day.

**6. Nit: if the period is unknown, the panel guesses. Bug class: fallback state.** `plan-change-panel.tsx:25, 80` and `plan-change-contract.ts:52`: when `GET …/change-plan` fails or returns `period: null`, the panel starts on Monthly and nothing is marked Current. My walk could focus and pick Team monthly, the current plan. A monthly → yearly "now" preview then reads "for the rest of this period". The server still refuses or prices it correctly, and the amounts are still the preview's. **Fix:** fall back to a period the page already knows, or have the preview return the from-period.

## Money correctness: what holds
* **The kind:** a trial switches now. Monthly → yearly is now, unless the target plan is lower (SA4-D28 (c)), when it books at the renewal. Same period: now only for a higher price. Everything else books at the renewal. `lower()` compares the target's price at the current period with Stripe's current amount (or, failing that, the two yearly prices). An unknown price counts as "not lower", so the move is now. That is a raise, so it is safe for SA4-D24's "more collected now". It needs Important 1's test.
* **The refusals:** OVERDUE is checked on the subscription (`service.ts:48`). The firm status has no OVERDUE value (`platform.prisma:16-20`). CANCEL_PENDING comes after Stripe's read, both at preview and at change (inside the locked transaction). Tested on the fake (`:279-284`).
* **renewsAt:** a raise keeps the period end; monthly → yearly gives a year from the proration date; a renewal move gives the period end; a trial gives the trial end. All tested (`:289-294`).
* **The state GET:** the Owner gets 200 and an Admin gets 403 (`:302-304`). A same-plan yearly → monthly booking that exists only as a Stripe schedule shows with plan and period (`:305-311`).
* **Phase 2 of the schedule:** its duration now takes the target's interval. That is correct for a lower plan's yearly booking (a yearly price for one year, then released) and for a yearly → monthly switch. It needs Important 2's test.
* **Confirm sends what was previewed:** `plan-change-panel.tsx:50` sends the preview's own plan, period, `prorationDate`, `kind` and `amountDueNowCents`. Confirm is off while the preview reloads (`:62`). The server checks the amount again (`service.ts:143`).
* **Numbers shown:** in What happens, the figures, the button label and Then come only from the preview. The plan list shows the prices from `/api/public/plans` (BR-2). The success note shows the server's `chargedCents`, which the server has already matched to the preview.

## The harness: is it a fair proof?
Mostly yes. The copy serves the built web, sign-in, the permission guard (the Admin's 403 is the real one, `:144`), our billing record and the public plans. PF-16's own `PlanChanges` answers the Owner's plan-change routes in-process, over the copy's database, with the fake Stripe. So the rules, the locks, the bookings and the audit run for real. Two limits:
* Two things are filled in by the harness: the billing read's `cancelAtPeriodEnd` and `cardOnFile` (`:100-105`), and BR-4's stale answer (`:97`). They prove the page's handling. The server side of each is proven in the API check.
* The Owner's Nest route and its guard are not in the browser path. The API check covers the guard.

Each BR has a real pass and a real fail, except M3's higher-plan pass (Important 1).

## Dimensions (1-5)
D1 4 (every BR is built; gaps: Important 3, Important 4) · D2 5 (one change per firm: lock; a double press charges once, `:255-257`) · D3 5 (words in one contract file) · D4 4 (Important 3 can leave a dead end) · D5 4 (a stale answer re-previews; a declined card says nothing was charged) · D6 5 (audit lines kept; no new write without one) · D7 N/A (no AI) · D8 5 · D9 5 (the button names the move; there is one next step) · D10 4 (Important 4's words) · D11 5 · D12 5 (screenshots: 1024-preview, 1440-booked) · D13 5 (axe 0; keyboard: Tab reaches the button, the panel keeps focus inside, Escape returns focus; no sideways scroll at 200 %) · D14 5 (team Panel, Notice and Button) · D15 4 (not timed; no request per row) · D16 3 (Important 1 and Important 2) · D17 simulated only · D18 4 (amounts named "Stripe works out the difference") · D19 N/A here (R1.91-4's j_91) · D20 simulated only.
BIC-01-20 scorecard: N/A by scope (EXPERIENCE §6 covers case-side screens; this is the firm's billing page, concept §4c).

## Journey test (reviewer role, the one score for this check)
Journeys:
1. The Owner raises Team to Firm: preview, then pay. Held.
2. The Owner moves to yearly. Held.
3. The Owner books Solo, is blocked by staff count, then books it and withdraws. Held.
4. A trial switch. Held.
5. A declined card. Held.
6. Overdue, on hold, a cancel set. Held.
7. An Admin by URL gets 403. Held.
8. A double press charges once. Held.
9. Keyboard only at 200 %. Held.
10. The demo with no Stripe key. **Failed** (Important 4).

The break pass found Important 3 (by code reading) and Important 1 (by mutation).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | BR-3 to BR-6 all pass |
| Next step obvious | 1 | The button names the move; the reason line shows when the button is off |
| Plain words | 1 | The BR-3 sentences |
| Feedback and state | 1 | Working…, stale, booked line, notes |
| Correct data | 1 | Plan, booking and charges read back in both checks |
| Error recovery | ½ | Important 3's dead end |
| Accessibility and screen sizes | 1 | axe 0; keyboard; 400-1440 px; 200 % |
| Speed | ½ | No LCP measured; previews felt instant on the fake |
| Visual quality | 1 | Screenshots |
| Trust and sources | ½ | Important 4's false words on the demo |

**8.5 / 10, pass** (8 or more and no 0). To raise it: Important 4, then Important 3.

## Questions (work left out, for the Lead)
* With a lower plan monthly → yearly at the renewal, the preview gives the change date, but not the renewal a year after it (SA4-D24, "the new renewal date shown"). Is that accepted for the renewal kind?
* Not checked: a real screen reader; Stripe test mode (R1.91-4's j_91); whether Stripe's `amount_due` includes tax (challenge m3); an intended user's unaided walk (D17 and D20 stay with the founder).

Reviewer: Changes 1b2efb71842b164948915beece467250af919535
