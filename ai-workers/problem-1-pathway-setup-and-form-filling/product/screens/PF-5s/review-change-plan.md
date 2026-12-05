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

## Round 2 (b79e53fbc)
Diff only (P-277, REVIEW.md round 2): `git diff 1b2efb718..b79e53fbc1d9be0b060d670c90afed96e6086e64`, 3 Dec. Nothing raised outside that diff.

**0 Important, 3 Nit, 0 Pre-existing.** Risky PR (money, REVIEW.md §5, LR-133 (each Important fixed or resolved first)): all four round-1 Importants are fixed, and each fix has a test that fails when the fix is reverted.

### What I ran
* API check `check_pf16_billing_rules.ts`: **55 passed, 0 failed**. Browser check `check_pf16_plan_change_browser.ts` on an isolated copy at :4438: **29/29 passed**, axe 0 violations at 400/1024/1440, no page error, no stripe.com request.
* **Mutations** (each reverted one at a time, the file restored, `git status` clean afterwards):

| Reverted | Check result | Caught |
|---|---|---|
| `lower()` returns `true` (service.ts:84) | API 54/55 | yes (I1) |
| adapter `cancelAtPeriodEnd: false` (stripe-plan-change.ts:26) | API 54/55 | yes (I2) |
| adapter phase 2 `interval: cur.interval` (stripe-plan-change.ts:65) | API 54/55 | yes (I2) |
| `booked` needs a plan again (service.ts:106) | API 54/55 | yes (I3) |
| year's-cost fallback in `lower()` → `false` (service.ts:91) | API 53/55 | yes (break M1) |
| past_due/unpaid refusal removed (service.ts:61) | API 54/55 | yes (break m7) |
| no-key `notReady` removed (platform-billing-rules.ts:22) | browser 28/29 | yes (I4) |
| `|| !!s.cancel_at` removed (stripe-plan-change.ts:26) | API 55/55 | **no** (Nit 2) |
| month-end clamp removed (service.ts:37) | API 55/55 | **no** (Nit 3) |

### Round-1 findings
1. **I1 (higher-plan half of monthly → yearly untested): fixed in b79e53fbc.** `check_pf16_billing_rules.ts:311-316` adds Firm yearly, and the two yearly-only Sample plans. Higher → `now` with an amount due; the yearly-only dearer plan → `now`; the cheaper one → `renewal`. The `return true` mutation now fails.
2. **I2 (adapter's cancel flag and renewal interval untested): fixed in b79e53fbc.** `check_pf16_billing_rules.ts:124-132`: the recorded subscription carries `cancel_at_period_end` (false → false, true → true), and `phases[1][duration][interval]` is `year` for a yearly target (`month` with no interval given). Both mutations fail it. The `RenewalChange` port schema (`ports/plan-change.ts:30`) is strict and has `interval`, so the value is not stripped.
3. **I3 = break M2 (a booked change naming no plan hidden): fixed in b79e53fbc.** `service.ts:105-106` returns `booked` with `plan: null`; the contract accepts it (`plan-change-contract.ts:15`); `bookedLine` reads "A change is booked for <date>." (`:70`) and `offReason` turns Change plan off. Fail and pass tests: `check_pf16_billing_rules.ts:345-350` (shown, then withdraw releases the schedule). The page half has no browser test (Nit 1).
4. **I4 (no-key copy shows false words): fixed in b79e53fbc.** `platform-billing-rules.ts:16, 22`: no key → `notReady` = "Plan changes need our billing provider, which is not set up on this server. Nothing was changed." The state GET answers 503 BILLING_NOT_SET_UP, and `offReason(…, stateError)` (`plan-change-contract.ts:81`) shows it under a disabled Change plan. That also settles round-1 Nit 6 (break m6): with the period unknown the panel no longer opens. Browser check `check_pf16_plan_change_browser.ts:147-152`, caught by mutation.
5. **Nit (renewal date 29 Feb): fixed in b79e53fbc, untested.** `service.ts:34-39` clamps to the month's last day (29 Feb 2028 + 1 year → 28 Feb 2029; 31 Jan + 1 month → 28/29 Feb), which matches Stripe's anchor. See Nit 3.
6. **Break M1 (monthly-only plan → yearly-only cheaper plan charged now, SA4-D28 (c) (a lower plan with monthly → yearly waits for the renewal)): fixed in b79e53fbc.** `lower()` (`service.ts:84-92`) compares the target's other-period price with the current one as a year's cost. Test `check_pf16_billing_rules.ts:318-322`: kind `renewal`, nothing due, no charge. Caught by mutation.
7. **Break minors m1-m9** (the builder's answers are in `challenge-change-plan.md` "Build discoveries"): m1 (no limits line for a higher plan booked at the renewal, `plan-change-contract.ts:55-57`, browser `:186-190`), m2 (focus to the result, `billing-page.tsx:84`, browser `:236-237`), m3 (arrow keys and one Tab stop, `plan-change-panel.tsx:13-21`, browser `:166-169`), m4 (choices, Cancel and close off while paying, `plan-change-panel.tsx:75-76, 82, 98`), m5 ("Nothing is booked any more", `billing-page.tsx:121`, browser `:243-248`), m6/m8 (= I4), m7 (Stripe's past_due/unpaid refuse, `service.ts:60-61`, API `:327-329`) are fixed. m9 (a cancel set by date, `cancel_at`) is fixed in code (`stripe-plan-change.ts:26`) but untested (Nit 2). m4 has no test; it is a disabled state only (the server lock already stops a second charge, BR-8), so I do not raise it. Break m10 (the same price with fewer seats) is a question for the founder, correctly not built; the Stripe-tax question is left for j_91 (R1.91-4).

### New in the diff
* **Nit 1: the page half of I3 is untested. Bug class: test gap (UI state).** `plan-change-contract.ts:15, 70` and `billing-page.tsx:137`. A booking with `plan: null` is proven only at the API. If the contract's `.nullable()` were dropped, `ChangeState.parse` would fail. The page would then show a refusal with no Withdraw, which is round-1's dead end again, and no check would fail. TypeScript protects `bookedLine` but not the schema. **Fix:** in the browser check, set an unmapped pending price, then expect "A change is booked for <date>.", a Withdraw button and Change plan off.
* **Nit 2: break m9's `cancel_at` is untested. Bug class: test gap (adapter).** `stripe-plan-change.ts:26`. Removing `|| !!s.cancel_at` passes 55/55. **Fix:** in `recordedStripe`, a subscription with `cancel_at` set and `cancel_at_period_end: false` gives `cancelAtPeriodEnd: true`.
* **Nit 3: the month-end clamp is untested. Bug class: test gap (date arithmetic).** `service.ts:37`. Removing it passes 55/55. **Fix:** with a fixed clock, a monthly → yearly preview on 29 Feb 2028 gives `renewsAt` 28 Feb 2029.
* Checked and sound: `lower()` drops the `from` plan argument, and an unknown price is still "not lower" (a raise, so it is charged now, which is safe under SA4-D24 (more collected now → now)). `fromYearly` in the panel (`plan-change-panel.tsx:72-73`) comes from the public plan list. It affects only whether the limits line shows, never an amount. The arrow keys pick a plan as they move focus (WAI-ARIA radio group), so each press asks for one preview; Confirm stays off while it loads.

### Journey test (reviewer role, diff only)
Journey 10 (the demo with no Stripe key) now holds: Change plan is off, with the words above. Journey 3 holds with the orphan booking at the API (I3). The other journeys are unchanged, and both checks pass. Scores that change: Error recovery ½ → 1 (I3) and Trust and sources ½ → 1 (I4). Speed stays ½ (no LCP measured). **9.5 / 10, pass.**

Verdict round 2: Approve at b79e53fbc1d9be0b060d670c90afed96e6086e64

## Round 3 (diff only, 93831e1bd)
Diff only (P-277 and P-293: a push after Approve gets a diff-only review and counts as a round): `git show 93831e1bd999dc52925dbbbd4fa51488264a9127`, 3 Dec, checked against P-897 (founder, 3 Dec: a same-price plan with fewer seats is a downgrade, effective at the period's end). Nothing raised outside that diff. **Process:** I found no `Lead allows round 3:` line in the repository at this SHA (the PR body asks for one, item 1). This verdict counts only once the Lead has written that line (REVIEW.md §6).

**0 Important, 1 Nit, 0 Pre-existing.**

### What I ran
* API check `check_pf16_billing_rules.ts` at HEAD: **56 passed, 0 failed**. The builder ran the browser check at 30/30. My own browser runs at :4437 were mixed up by the builder's uncommitted edits to `billing-page.tsx` and the browser test, which appeared during my run. So I count from them only the pure `whatHappens` assertion, which runs in Node.
* **Mutations** (one at a time; I restored each file with `git checkout`; the builder's uncommitted files were not touched):

| Mutation | Result | Caught |
|---|---|---|
| seat clause dropped, `return a < b` (service.ts:93) | API 55/56 | yes |
| any equal price counts as lower, `a === b \|\| …` (service.ts:93) | API 55/56 | yes (the "more seats → now" half) |
| `to.seatsLimit < fromSeats` → `<=` (equal seats count as fewer) | API 56/56 | **no** (Nit 1) |
| `to.seatsLimit !== null` guard → `true` (an unlimited target counts as fewer, because JS gives `null < 5` as true) | API 56/56 | **no** (Nit 1) |
| panel: `\|\| (toYear === fromYearlyCents && fewer)` dropped (plan-change-contract.ts:59) | P-897 `whatHappens` assertion fails | yes |
| panel: `seats.to < seats.from` → `<=` | that assertion passes | **no** (Nit 1) |

### Correctness (checked and sound)
* Seat comparison (`service.ts:93`, `plan-change-contract.ts:58`):
  * Target unlimited (null): not lower. The `!== null` guard does this, and it matters, because `null < n` is true in JS.
  * Current unlimited and target limited: lower.
  * Equal seats: not lower.
  * More seats: not lower.
  * A strictly lower price is still lower whatever the seats.

  This matches P-897. `fromSeats` is `sub.plan.seatsLimit`, our record's current plan, which is loaded by `include: { plan: true }` (`service.ts:49`). `to` is the whole plan row, so it has `seatsLimit`.
* Nothing else changes behaviour. The server change reaches only the monthly → yearly branch (`service.ts:77`); the same-period branch and the trial and repair kinds are unchanged. The panel change only adds the limits line when the year's cost is equal and the target has fewer seats; amounts are not touched. If the plan list has not loaded, `fromYearly` is null and the line already showed before this change. The `.ts` import is allowed by both tsconfigs (`allowImportingTsExtensions`).
* SA-3-59 vs P-897 (out of scope; I checked only whether this diff makes it worse): **it does not.**
  * Before this diff, a same-price monthly → yearly move with fewer seats was `now`, so the smaller plan, and its seat limit, applied at once.
  * Now it is booked for the renewal. The PF-15b `least(...)` (`migration.sql:179`) applies the same seat limit from booking, but the price and features wait for the renewal.
  * For same-period same-price moves (already booked before), `least(...)` already applied the lower limit with no warning. The panel's limits line now tells the truth there.
  * Whether P-897 should end the limits-from-booking rule is still the founder's question (PR body item 2).

### Findings
1. **Nit 1: P-897's seat edges are not tested. Bug class: test gap (boundary).** The edges are equal seats, an unlimited target (null) and an unlimited current plan. Files: `service.ts:93`, `plan-change-contract.ts:58`, tests `check_pf16_billing_rules.ts:327-333` and `check_pf16_plan_change_browser.ts:192-195`. The `<=` and dropped-null-guard mutations above pass. An unlimited target booked for the renewal would wrongly delay a same-price raise in seats and show a false limits line. **Fix:** add three cases to the API check: same cost with the same seats → `now`; with `seats_limit` null → `now`; from an unlimited current plan to a limited one → `renewal`. Add the same three as `whatHappens` assertions.

### Journey test (reviewer role, diff only)
In the journey where the Owner changes plan (monthly → yearly, same price, fewer seats), the Owner now sees "Changes on <renewal>… nothing is charged now" and the limits line. Before, they were charged at once. No other journey changes. **9.5 / 10, pass** (unchanged from round 2).

Verdict round 3: Approve at 93831e1bd999dc52925dbbbd4fa51488264a9127 (it counts once the Lead's `Lead allows round 3:` line exists)

### Builder's answer to round 3 (3 Dec)
* Nit 1: added `R1.91-2 fail (P-897, review round 3 Nit 1)` (same year's cost with as many seats → now); the `<=` mutation now fails it (56/57), restored 57/57. Unlimited seats cannot occur: `platform_plan.seats_limit` is NOT NULL (the insert is refused), so there is no test for them; the null guard stays as a defence.
* Also in the same push, outside round 3's diff: Copilot's finding (Change plan off until the change state loads, a pass/fail browser line) and the keyboard line waiting for focus to come back (it read focus a frame early in 2 of 8 runs).
