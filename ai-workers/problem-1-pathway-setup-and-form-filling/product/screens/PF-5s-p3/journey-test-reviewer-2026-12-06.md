# Journey test (reviewer): PF-5s-p3, the hold banner. 6 Dec 2026, head ddbac5578

The copy: isolated `rev_pf5sp3` on :4661, `PLATFORM_IDENTITY=local`, built from the head; Sample solo firm (`sample-solo`) set to PAYMENT_HOLD and then put back. Wording is Sample.

## Journeys
1. **Main path (Owner):** "Why is everything paused, and how do I fix it?" Sign in, then Home: banner, Home heading, "Needs you" paused. Then Tasks: banner. Then "Go to Plan and billing" opens Plan and billing, where the banner shows no link to itself. **Held.**
2. **Alternate (Case Officer, no billing key):** Home and Tasks: banner says whom to ask (Owner or an Admin) and shows no link. **Held** (check H2).
3. **Keyboard only (Owner, 1024 px):** Tab reaches the link (38 Tabs, after the side menu); Enter opens Plan and billing. **Held.**
4. **Small screen and zoom:** 400 px and 512 px (1024 at 200 %): no sideways scroll, banner above the menu. **Held.**
5. **Wrong state (active firm):** `held: false`, no banner on Home or Tasks, "Needs you" not paused. **Held** (H3).
6. **Error (any other failure):** a non-hold error still shows the danger notice with Try again (`isHoldError` is narrow; code read, not forced).
7. **Crossing the screen boundary:** Tasks page lists stay on skeletons and then show "Could not load the tasks." under the banner. This is outside the row (named in the review's Questions).
8. **Recovery (after paying):** the banner is cached 60 s and not refreshed by Plan and billing's reread (review Nit 3; code read, not walked).

## Automated replay
`tests/check_pf5sp3_hold_banner_browser.ts` with `JOURNEY_STRICT=1`: 12/12 (axe WCAG 2.2 A/AA: 0 at 1024 and 1440; no page error; no Stripe call). Neighbour `check_pf21s_complaints_browser.ts`: 119/120. It fails because the frame calls the new `/api/platform/billing/hold` read (review Important 1). Timing, two runs: banner at 463 ms and 477 ms; paused line at 1755 ms and 1766 ms, because each paused 402 is retried once (review Nit 2).

## Data underneath
The route writes nothing and reads only the session's own firm status. H1 checks the Owner and the Case Officer both get `held: true`, and that `me/needs-you` still answers 402 (the hold is not widened).

## Break it
* Wrong role: a Case Officer gets the read, as intended. It is one boolean, already told by every 402.
* Reload mid-page: the banner comes back (fresh read).
* Two tabs and hostile input: not applicable (read only, no input).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Owner reaches Plan and billing from the banner (J1) |
| Next step obvious | 1 | link for payers; "Owner or an Admin" for others |
| Plain words | 1 | matches the billing tip; no legal duty |
| Feedback and state | ½ | about 1.3 s of skeleton before "paused"; banner can lag after payment |
| Correct data | 1 | own firm only; `held` true and false both proved |
| Error recovery | ½ | Tasks page lists still say "Could not load" on hold (outside the row) |
| Accessibility and screen sizes | 1 | axe 0 at 1024 and 1440; keyboard; 400 and 512 px |
| Speed | 1 | banner under 0.5 s |
| Visual quality | 1 | warn Notice, team tokens (screenshots in the reviewer's scratchpad) |
| Trust and sources | ½ | Sample wording; a broken neighbour check means the frame change was not verified in full |

**8.5 / 10, pass** (8 or more, no 0). Fixes that raise it, most valuable first: (1) allow the new read in `check_pf21s_complaints_browser.ts:469` and run the neighbours; (2) do not retry a 402 PAYMENT_HOLD; (3) refresh `billing-hold` after a payment.

Not tested: a real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder).
