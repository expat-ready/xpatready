# FO-7c2b part 2: journey test, reviewer, 2026-12-03

Copy: isolated `revfo7c2b` on :4431 (runtime ports), `PLATFORM_IDENTITY=local`, `PLATFORM_ENVIRONMENT=local`, no Stripe settings. It was stopped afterwards.
Code: the branch's working tree. By the time of the walk it had moved from 9bd4c870a to 59d3ef102. The walked paths are the same in kind.
Script: `studio/tests/journeys/j_61.ts revfo7c2b 4431` (headless Chromium). The browser blocks stripe.com and the `.example` hosts.

## Journeys
1. Client A (main path): sign the retainer → the same link shows invoice INV-0001, CAD 250.00 → Pay by card → the copy's test page → "Pay (test card)" → back to the success address.
2. Client A (error): opens the used link again → it is refused in words.
3. A forwarded used link in a fresh browser → refused.
4. An expired link → refused in words.
5. Break (from the review's API checks): unknown, malformed or used id; Pay twice; Decline then Pay; test or production environment; local with both settings.

## Results
* W1–W5 pass. W5: `payUrlHost` was `localhost:4431` (the copy's own origin), and one CARD payment was recorded from the processor's event (16/20 overall).
* W6/W7 (4 checks) fail on the journey's wording regex only. The page says "This link has been used: the agreement is signed and nothing is left to pay on its invoice.", and no Sign, Pay or card form is shown. This is pre-existing (`tests/journeys/j_61.ts:65`).
* No page errors.
* Data: one `money_payment` CARD/OPERATING row for the invoice's amount, with an intent id (the walk's SQL check).
* Break: every listed case gives the one 404 or nothing paid (suite `check_fo7c2b_fake_pay_page.ts` 17/17). The 404 is raw JSON to a person (review N2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W5 pays, one payment recorded |
| Next step obvious | 1 | Two labelled buttons, a note that no card is charged |
| Plain words | ½ | 404 shown as JSON (N2) |
| Feedback and state | ½ | At 9bd4c870a, the 502 says "nothing was recorded" though the intent is succeeded (N1) |
| Correct data | 1 | CARD into OPERATING once; no trust row |
| Error recovery | ½ | At 9bd4c870a, no retry after a failed hook (N1); Decline then Pay works |
| Accessibility and screen sizes | ½ | Semantic HTML and a viewport meta, but axe and widths were not run |
| Speed | ½ | W5 within its 30 s wait; not timed against the §9 budgets |
| Visual quality | ½ | Not screenshotted; plain styled test page |
| Trust and sources | 1 | Clearly labelled as a test page, Sample values |

**7/10, no 0: below the 8 pass line.** Fixes, most valuable first: an HTML 404 (N2); undo or retry on a failed hook (N1, appears fixed at 59d3ef102); then measure axe and widths.

Not tested: a real screen reader, keyboard-only, widths 400/1024/1440, an unaided walk by an intended user (D17/D20 stay with the founder).
