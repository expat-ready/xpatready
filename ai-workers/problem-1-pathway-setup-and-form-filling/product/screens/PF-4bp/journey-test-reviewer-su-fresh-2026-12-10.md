# Journey test (fresh reviewer): PF-4bp-su, "Confirm it's you" → "Sign in again" off the stand-in (R1.5), 10 Dec 2026

Head `a5297e3293b9a7725f17729e65f875f537b92d70`. Isolated copy `fresh_su` on :4437, `PLATFORM_IDENTITY=local`, with the
two Cognito answers stubbed as in `tests/check_pf4bp_su_step_up_browser.ts` (`/platform/me` `via: "cognito"`;
`/platform/session/local` 403 LOCAL_SIGN_IN_OFF). Headless Playwright (no visible browser in this cloud session); copy stopped after.

## Journeys (persona: a staff member / an Admin at the Sample firm)
1. Main: Profile → Add a passkey → Confirm it's you → Sign in again → password → code → "You signed in again" → Add a
   passkey → added. **Held** (check 12/12, my run).
2. Error: wrong password, then wrong code, in the dialog. **Held**: refused in words, focus back on the code, nothing added.
3. Cancel on the form, close the panel, open the person again. **Held**: no PATCH (check line 194).
4. Wrong person: another Admin, or a Case officer then sign-out, through the asker's form. **Held** (lines 212, 251).
5. Recovery: Browser Back with the form open on Team › a person, then Forward. **Failed**: the role change was sent and
   saved with no new click (`patches: 1 roles: CASE_OFFICER,READ_ONLY`); review finding 1.
6. Screen boundary: the sign-in page (no `email` prop) unchanged: `check_pf4bs_signin_page_browser.ts` 32/32.
7. The stand-in's own Sign in again: `check_pf4bp_passkey_page_browser.ts` 42/42, `check_pf6_staff_browser.ts` 93/93.

## Data underneath
Roles read from `platform_role_grant` after each journey (unchanged on 3 and 4; changed on 5). Credentials counted by
the virtual authenticator (0 after refusals, 1 after Add). `check_pf4bs_sign_in.ts` 99/99: the Cognito token passes
`requireStepUp` as the same staffId.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1 |
| Next step obvious | 1 | "You signed in again. Choose Add a passkey to add it now." |
| Plain words | 1 | Journey 2 refusals |
| Feedback and state | 1 | Dialog stays open on a refusal, result announced |
| Correct data | ½ | Journey 5: an abandoned role change saved |
| Error recovery | ½ | Back is not a safe way out (journey 5) |
| Accessibility and screen sizes | ½ | axe clean at 1440 (check line 114); 1024 px / 200 % not walked by me |
| Speed | ½ | No visible wait; LCP/CLS not measured |
| Visual quality | 1 | Read-only email accepted with reason in round 1 |
| Trust and sources | 1 | No AI or official value on this screen |

**8/10: pass, no criterion at 0.** Most valuable fix: review finding 1 (raises correct data and error recovery).

Not tested: real Cognito in a browser (staging walk after deploy), a real screen reader, an intended user's unaided walk
(D17/D20 stay with the founder), two tabs, 1024 px and 200 % zoom.
