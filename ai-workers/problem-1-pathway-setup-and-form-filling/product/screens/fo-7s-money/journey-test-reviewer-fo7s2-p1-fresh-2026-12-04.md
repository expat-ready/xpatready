# Journey test: FO-7s2 part 1, Money → Getting paid → Card payments (fresh reviewer)

Fresh reviewer, 4 Dec 2026. Head `001add852f0fd2fabacefac72a101577a5e7b2ed`. Isolated copy `frfo7s2` on port 4437 (`AI_LIVE=off PLATFORM_IDENTITY=local`, no Stripe key). Playwright Chromium. Sample firm. Owner user-R, Case Officer user-O. Step-up and odd answers were stubbed with `page.route`, as the suite does. Screenshots were taken in scratch only and not committed.

## Journeys
1. **Main (Owner, 1440 px).**
   * Steps: Money → Invoices → menu "Getting paid" (marked current) → reads the state in words → **Reconnect** / **Connect with Stripe**.
   * With no key, the page says "Card payments are not set up on this server yet. Nothing was changed." and focus goes to those words.
   * In the suite, with step-up stubbed: "Confirm it's you" → Sign in again → the Connect is sent once more → Stripe's hosted page (fake rail).
2. **The five states (suite S1).** Each uses the concept's words and one next step. Active has no step. No code shows.
3. **Wrong role (non-Owner, 1024 px).** "Only the Owner manages card payments." No button. The API answers 403.
4. **Recovery with Escape.**
   * Escape with the dialog open: the dialog closes and focus goes back to the button.
   * Escape during a sign-in again slowed by 2.5 s: 0 Connect calls, and the browser stays on the page.
5. **Recovery with Cancel and Back** (suite S4 M1). Nothing is sent.
6. **Error: server 500 with a raw title.** The page shows the fixed words "Could not reach Stripe now. Nothing was changed. Please try again."
7. **Double click and a third click while slowed.** 1 request.
8. **Back from Stripe** (S5). `?account=return` and `?account=refresh` show their words once, and the query is dropped from the address.
9. **Across the boundary.** Stripe sends the Owner back to `account.ts:95`. I read the code but no test covers it (review finding 1).

## Data underneath
S3: no account row and no audit line were written by a refused Connect. Onboarding writes are FO-7c's and are tested in `check_fo7c_card_payments.ts`.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Connect reaches Stripe's hosted page after step-up (S4) |
| Next step obvious | 1 | One button per state, named in the concept's words |
| Plain words | 1 | No codes. The refusal words say "Nothing was changed" |
| Feedback and state | 1 | Busy button, an alert only when the account is broken, back-words |
| Correct data | ½ | Nothing is written on refusal (S3). The resend's token and the return address are not asserted |
| Error recovery | 1 | Cancel, Escape and Back each drop the Connect. Try again on a failed read |
| Accessibility and screen sizes | 1 | axe 0 serious or critical at 375, 1024 and 1440 px. Keyboard works and focus is kept. No sideways scroll |
| Speed | ½ | No waits over 1 s seen. LCP and CLS not measured (`JOURNEY_STRICT` not used by the suite) |
| Visual quality | 1 | Team look, Money menu and breadcrumb correct at 1440 px |
| Trust and sources | ½ | The return link from Stripe is unproved. The non-Owner on/off line is missing (FO-7s2-1) |

**8.5/10: pass** (8 or more, no 0). To raise it:
* Assert the return, refresh and email links (review finding 1).
* Run the suite with `JOURNEY_STRICT=1`.
* Add the non-Owner on/off line in part 2.

**Could not test.** Real Stripe. A real screen reader. An unaided walk by the intended user (D17/D20 stay with the founder).
