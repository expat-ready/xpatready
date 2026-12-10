# Journey test (reviewer): PF-4bp-su, "Confirm it's you" → "Sign in again" off the stand-in (R1.5), 10 Dec 2026

Head `91507f60df6b5b59427004624235ecc8fecdb8f2`. Isolated copy `rsurev` on :4432 (runtime ports), `PLATFORM_IDENTITY=local`,
with the two Cognito answers stubbed as in `tests/check_pf4bp_su_step_up_browser.ts` (`/platform/me` `via: "cognito"`;
`/platform/session/local` 403 LOCAL_SIGN_IN_OFF). Copy stopped after each run.

## Journeys (persona: a staff member at the Sample firm, "I want to add or remove a passkey")
1. Main: Profile → Add a passkey → Confirm it's you → Sign in again → password → code → "You signed in again" → Add a
   passkey → added. **Held** (builder's check re-run by me, 8/8).
2. Error: wrong password, then wrong code, inside the dialog. **Held**: refused in words ("That didn't work…", "That code
   didn't work…"), focus back on the code, nothing added.
3. Cancel on the password step. **Held** on screen. The claim that nothing is replayed later is untested (review Finding 2).
4. Recovery: browser Back with the form open, then back to Profile. **Held** on the account page: the workspace tab keeps
   the page, and the dialog and form return with nothing replayed (probe).
5. Recovery: the session ends with the form open, then someone signs in on the card. **Not walked**: needs two staff and
   a step-up on the team page. From the code, the change is replayed (review Finding 1).
6. Screen sizes: 1440 and 400 px. No sideways scroll at 400. Screenshots are clean (scratch, not committed).
7. Keyboard: after "Sign in again", focus is on the dialog box. The first Tab goes to Close (X), then the read-only email,
   then the password (review Nit 1).

## Data underneath
The browser check counts the authenticator's credentials (0 after the refusals, 1 after Add) and the stand-in route calls
(0). `check_pf4bs_sign_in.ts` (builder, 99/99) shows the new Cognito token passes `requireStepUp` as the same staffId.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1, 8/8 |
| Next step obvious | 1 | The form is in the dialog, "You signed in again. Choose Add a passkey to add it now." |
| Plain words | 1 | Refusals in words, journeys 2 and 3 |
| Feedback and state | 1 | The dialog stays open on a refusal, and the result is said in the live region |
| Correct data | ½ | The waiting change can outlive the dialog (Finding 1) |
| Error recovery | ½ | Cancel's no-replay is unproven (Finding 2), and journey 5 is from the code |
| Accessibility and screen sizes | ½ | axe clean at 1440 (builder's line), 400 px fine, focus lands on the dialog box (Nit 1) |
| Speed | ½ | No visible wait, not measured (no LCP or CLS run) |
| Visual quality | 1 | Clean at 1440 and 400. The read-only email is unmarked (Nit 2) |
| Trust and sources | 1 | Sample banner shown. No AI or official value on this screen |

**8/10: pass, no criterion at 0.** Most valuable fixes: Finding 1 (correct data), then Finding 2 (error recovery),
then Nit 1 (accessibility).

Not tested: real Cognito in a browser (the staging walk after deploy), a real screen reader, an intended user's unaided
walk (D17/D20 stay with the founder), widths of 1024 px, and two tabs.
