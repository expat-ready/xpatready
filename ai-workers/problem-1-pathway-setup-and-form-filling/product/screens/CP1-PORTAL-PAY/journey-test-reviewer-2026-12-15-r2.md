# CP1-PORTAL-PAY: journey test, reviewer, round 2, 15 Dec 2026 (commit 9532ea14f8)

Shared copy :4437 (`xr_studio_runtime_pay3`, never :4400), local sign-ins, live AI off, fake card rail. My own Sample family and invoices each run (CP1-STILLNEEDED's `cp1Family`; drafts given their case by SQL, as the PR's check).
The walk was a headless Playwright script acting like a person (focus, Enter, click, Back), plus API reads underneath. Scripts are in the reviewer scratchpad (`rv2.mts`, `rv3.mts`, `rv4.mts`), not committed. Scope: the round-2 diff (two-link pages, Pay on a phone, the failure paths, the limit).
**Score 8.5/10. Pass on the number, no criterion at 0, but `review.md` R2-1 (Important) is open.**

## Journeys (client signed in to the portal; the main path first)
1. **Main path at 375 px.** Home shows the payment to-do; Pay is 44 px tall. Enter shows "Opening the payment page…" with `aria-busy`, and focus stays on the button. It then opens `/money/pay/<token>`. **Held.**
2. **Alternate: email, then portal, then email, then portal (and staff re-link in between).** Each Pay gives a live card page. The page it replaced answers 404, and a repeat on the same link gives the same live page. After a staff re-link the portal link is 404, and a fresh portal Pay works beside the new emailed link. **Held** (round-1 journey 3 now passes).
3. **Error: network or server failure (500).** "We couldn't open the payment page. Check your connection and try again." shows and takes focus, and a retry works. **Held.**
4. **Error: stale to-do (invoice paid after Home loaded).** Pay → the row, its message and focus all vanish within 300 ms; focus is on `BODY`; the client never reads why. **Failed:** `review.md` R2-1.
5. **Error: too many tries (429).** It shows "Check your connection…", which is the wrong cause (`review.md` R2-2, Nit).
6. **Recovery: double Enter while busy.** The second Enter is ignored, and focus stays. **Held.**

## Replayed checks
* axe WCAG 2.2 A/AA on Home with a payment to-do at 375, 1024 and 1440 px: 0 violations. No sideways scroll; no page errors.
* Home settles in about 1.0 s on the shared copy (the breaker is using it at the same time).
* Underneath: `pay_page_turn` stays 0 with one link, so the key is the fo7c key. It rises by one per switch of link (0→9 over 9 switches). `portal_pay_token_hash` is null after a staff re-link. A 429 writes no audit line (builder's `PAY Y7`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every link switch gives a card page that takes a card (journey 2) |
| Next step obvious | 1 | "Pay Invoice INV-…" with the amount due |
| Plain words | 1 | Separate words for gone and for failed |
| Feedback and state | 1 | `aria-busy` with "Opening the payment page…"; the paid row goes after a 404 |
| Correct data | 1 | Turn and hash as designed; one audit line per issue; the staff line names the portal link's end |
| Error recovery | ½ | The 500 path is right; the 404 message is lost with its row (R2-1); the 429 has the wrong words (R2-2) |
| Accessibility and screen sizes | ½ | 44 px, axe clean, focus kept on 500; focus lost to `BODY` on a real 404 (R2-1) |
| Speed | 1 | Home about 1.0 s; Pay opens at once |
| Visual quality | 1 | Team `Button` and card; screenshot at 375 px in the scratchpad |
| Trust and sources | ½ | Same no-login page as the email; Sample banner. Half: a paid invoice vanishes without saying so (R2-1) |

**8.5/10.** To raise it: R2-1 (error recovery, accessibility, trust), then R2-2.

## Not tested
A real screen reader; real Stripe (fake rail only); two API processes (R2-3 is from reading the code); an intended user's unaided walk (D17, D20 stay with the founder).
