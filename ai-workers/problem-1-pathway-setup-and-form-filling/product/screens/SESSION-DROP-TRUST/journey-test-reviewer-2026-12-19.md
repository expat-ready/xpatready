# SESSION-DROP-TRUST: journey test, reviewer, 19 Dec 2026

Head `5bff71ddaaab4b31a81b755f611ce87ecf346d65`. Copy: isolated `runtime_sdt` on :4431 (`PLATFORM_IDENTITY=local`, live AI
off), restarted fresh before each run. The walk was replayed by the builder's Playwright check (headless). I did not walk
it by hand in a visible browser.

## Journeys
1. **Main path.** The Owner (user-R, the Sample firm) signs in with password and code, opens Settings › Trust, waits for the
   live box, presses Verify now, then opens Settings, Home and My account, and reloads. Expected: still signed in throughout.
   **Held** (16/16 on two fresh runs; 49 `/api` answers, none 401).
2. **Error.** Trust's live read answers 401 `SESSION_REVOKED` (stood in). Expected: the session ends on the spot and the
   sign-in card shows. **Held.**
3. **Recovery.** A reload after sign-in comes back signed in through the refresh cookie. **Held**, but the refresh call is
   not asserted (review finding 4).
4. **Wrong role and two sessions.** A second sign-in as the same Owner in the middle of the walk should give 401
   `SIGNED_IN_ELSEWHERE`. **Not walked** (named under Questions in the review).

## Data underneath
* No revocation row other than the sign-in's own `another-device` row was written for user-R during the walk (test line
  129).
* The refresh cookie `xr_staff_refresh` was present after sign-in.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 16/16, two fresh runs |
| Next step obvious | ½ | After the drop the sign-in card shows; the words "Please sign in again" are only checked as absent, never read on screen |
| Plain words | 1 | No new words; the app is unchanged |
| Feedback and state | 1 | The user menu and the Owner's own email show on My account after Trust |
| Correct data | 1 | No 401s, no extra revocation, Verify now 200 |
| Error recovery | ½ | The drop is shown; signing in again after it is not walked |
| Accessibility and screen sizes | ½ | 1440 px only, no axe run (outside this runtime row) |
| Speed | 1 | Whole run 9.7 s, including two sign-ins |
| Visual quality | ½ | Not judged; no screenshots taken |
| Trust and sources | ½ | The leading suspect is labelled as a suspect; one cause line is overstated (review finding 2) |

**7.5/10. Below the pass line of 8, with no criterion at 0.** The half points are for areas this test-only row does not touch,
not for defects. The two fixes most worth making: assert the refresh call after the reload (finding 4), and add the
second-sign-in journey (4) to show the leading suspect.

## Not tested
Staging, a real deploy, a token older than 1 hour, a real screen reader, and an intended user's own unaided walk (D17 and
D20 stay with the founder).
