# Journey test (reviewer role): BILLING-NO-CUSTOMER, 17 Dec 2026

Commit `dd300178d3acc42f592cd4f8be61e54fa108139a`. The walks ran on an isolated copy at http://localhost:4441 (`studio/tools/isolated.sh rv_bnc 4441 start PLATFORM_IDENTITY=local`, database `xr_studio_rv_bnc`), never on :4400. Headless Chromium, the same as the existing billing browser check.
The copy runs locally with the stand-in, so Stripe counts as not set up. The Stripe-set-up path was checked through the branch's check on the fake BillingPort only: there is no test key, and none may be made. Screenshots are kept outside the repository: `/tmp/claude-0/s/611103773733/scratchpad/shots/billing-no-customer-{1440,1024,400}.png` and `…-change-plan.png`.

## Journeys
1. **Main (Owner, Stripe not set up).** The goal: "manage our plan before the demo." The Sample firm was set to Active with no Stripe customer and no Stripe subscription (the staging state). The Owner signs in and opens Settings › Plan and billing. Expected: the true note, no Stripe buttons, and no "Sign in again". **Held:** the note reads "Card payments are not set up for this firm yet. Your plan stays active." The only button is "Change plan". The page has no "Sign in again" and no "trial has not started". The first view took about 1 s.
2. **Words under the button.** Under "Change plan" the page still says "Opens Stripe's secure billing page. You'll come back here." That contradicts the note just above it (review finding 2).
3. **Alternate: pressing Change plan.** The page answers "Plan changes are not available yet: our billing provider is not connected. Nothing was changed." This is true. It comes from the existing wording.
4. **Wrong path by URL (`POST /api/platform/billing/checkout`).** 409 `NO_BILLING_ACCOUNT`, "Card payments are not set up for this firm yet. Your plan stays active." No customer was made (the database showed `ACTIVE:-` before and after).
5. **Stripe set up (simulated by the branch's check).** Opening the page makes one customer and writes one audit line. Update card and Manage plan and billing then return Stripe addresses. Stripe failing gives 503 "try again" and links nothing. A double press plus two tabs gives one customer. Here the journey ends badly (traced in code): after "Update card", the card is saved to a customer that has no subscription, and the page's "Checking for changes from Stripe…" never confirms. After 60 s it reads "This is taking longer than usual…" (review finding 1).
6. **Ended plan with Stripe set up (code read).** The buttons show, and a press says "not set up", which is untrue on that server (review finding 3).

## Automated replay
* axe WCAG 2.2 A/AA (serious or critical): 0 violations at 1440, 1024 and 400 px.
* No sideways scroll at any of the three widths.
* No console or page errors.
* The existing `check_pf5s2_billing_browser.ts` passes on this head: 55/55.
* Keyboard: the 40 Tab stops I recorded covered the side menu only. I did not reach the summary's button within that run, so a keyboard-only walk is **not confirmed** here.
* Not done: 200 % zoom; a run under `JOURNEY_STRICT=1`.

## Data underneath
* Not set up: `stripe_customer_id` is still null and no `customer_linked` line was written.
* Set up (from the check): one `platform.subscription.customer_linked` line with actor `staff:<id>`, and the customer stored once.
* The other Sample firm was not touched (the breaker read every query, and every query goes through `firmScope`).

## Score (0, ½ or 1 each)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Not set up: done. Set up: the card return dead-ends (journey 5). |
| Next step obvious | 1 | The note says the plan stays active; there is nothing to do. |
| Plain words | ½ | The Stripe hint under "Change plan" (journey 2). |
| Feedback and state | ½ | The card-return wait never resolves (journey 5). |
| Correct data | 1 | One customer, one audit line, and nothing linked on failure. |
| Error recovery | 1 | Stripe failing gives 503 "try again"; the page still opens. |
| Accessibility and screen sizes | 1 | axe clean at three widths, no sideways scroll (keyboard reach not confirmed). |
| Speed | 1 | About 1 s to first view. |
| Visual quality | 1 | The screenshots fit the page's own look. |
| Trust and sources | 1 | Sample labelled; no AI on this page. |
| **Total** | **8.5 / 10** | Pass (8 or more, no 0). |

Fixes that would raise the score, most valuable first: review finding 1 (card return), finding 2 (hint), finding 3 (ended plan).
Could not test: a real screen reader; the Stripe test pages themselves; an intended user's unaided walk (D17 and D20 stay with the founder).
