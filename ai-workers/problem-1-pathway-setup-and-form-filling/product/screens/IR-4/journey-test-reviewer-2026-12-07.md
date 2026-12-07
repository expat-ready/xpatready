# IR-4 journey test (reviewer role, 2026-12-07)

Commit `facaeb142e583f6dbba08d5d1b00065bb55118ba`. Isolated copy `:4741`, database `xr_studio_ir4` (never :4400). Sample firms only. Live AI off, US$0.

Tools:
* The builder's `tests/check_ir4_firm_ready_browser.ts`, rerun by me: 15/15, exit 0.
* My own Playwright walk with a new Sample firm (Owner, Admin): screenshots `screenshots/review-*.png`.

## Journeys
1. **Main path.** A new firm's Owner wants to know what to do before the first client. Home shows "Get your firm ready", "0 of 6 done" and six linked steps. Held: FR1, `ir4-new-firm-owner-1440.png`.
2. **Alternate.** A Case Officer wants their own setup. They see "0 of 1 done" with only "Set your hours". After saving their hours, their Home has no list. Held: FR1 fail line and FR2.
3. **Wrong role.** I checked whether a Case Officer sees firm-wide steps. They see none, on the API and on the page. An Admin sees all 6. Held: my walk, `admin API` with total 6.
4. **Visit is not doing.** Opening Availability (its first read makes "Normal hours") ticks nothing; saving does. Colour alone does not tick branding; logo plus colour does. Held: FR2, FR3.
5. **Error.** The route answers 500, so a `role="alert"` Notice "Could not load your checklist." appears with "Try again". Held: `review-error-1440.png`.
6. **Held firm (402).** No checklist; the hold banner explains. Held: `review-held-1440.png`.
7. **All done.** The list goes away. Held: FR2.
8. **Screen sizes.** At 375, 1024, 1440 px and 200 % zoom (1280 at 2x) there is no sideways scroll, and axe finds no serious violations at any of them. Held: FR4 and my walk.
9. **Keyboard.** Tab reaches a step and Enter opens its page. Held: FR4.
10. **Cross-boundary, billing.** A firm that finished the no-card trial sign-up (a trialing Stripe subscription id stored) reads "Set up billing · Done" while the step's own line says "Add a card…". **Failed**: review I-1.

## Data underneath
* The API reads only. Every query is firm-scoped (`firmScope`), and identity comes from the session.
* Another firm (sample-firm) is untouched (FR3 fail line).
* Billing: `platform_subscription.stripe_subscription_id` set on a TRIAL row makes the step done (I-1).

## Break it
* A wrong role going by URL to Branding or Billing is refused by each page's own route; nothing in this PR changes that.
* The list refetches on window focus, so a second tab that saves hours ticks the step when the user returns to Home.
* No input is taken, so long text and hostile files do not apply.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | FR1–FR3: steps tick from stored state |
| Next step obvious | 1 | each step is a link to its page |
| Plain words | 1 | "0 of 6 done", "Done" in words, a one-line why under each step |
| Feedback and state | 1 | count, Done, error, hold and all-done states |
| Correct data | ½ | billing is Done without a card (I-1) |
| Error recovery | 1 | Try again on error; refetch on focus |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024, 1440 and 200 %; keyboard path; status not shown by colour alone |
| Speed | 1 | first draw about 0.6 s; queries run in parallel |
| Visual quality | 1 | same card as Needs you; team tokens |
| Trust and sources | 0 | the user is told billing is set up when it is not, which misleads (I-1) |

**8.5 / 10: fail (pass needs 8 or more and no criterion at 0; "trust and sources" is 0).** Most valuable fix: I-1, with a test line for it. Once billing's Done reflects a real card or payment, "correct data" and "trust" each rise to 1, which gives 10.

## Could not test
A real screen reader. A real Stripe sign-up (no priced or Stripe call). An intended user's unaided walk (D17 and D20 stay with the founder).
