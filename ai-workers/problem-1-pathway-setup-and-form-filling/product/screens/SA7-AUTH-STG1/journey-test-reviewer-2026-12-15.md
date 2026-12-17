# Journey test: SA7-AUTH-STG1 console sign-in card on Cognito (reviewer, 15 Dec 2026)

Reviewer role (the one journey score for this check). Head `07b8637487e528e167a760abe139a9e91bf0cb22`. The walk used a scratch
Playwright script on the PR's own harness: a scratch database on 127.0.0.1:54329, small Nest apps of the feature's
classes serving the built `web/dist`, and the recorded fake Cognito (`tests/fixtures/pf4bs-cognito`) on our own staff's
pool. Ports were OS-chosen (never :4400). No AWS. The persona is an ExpatReady staff member (Platform Owner) signing in to
the console. Code was read first, because this is a review: this is not an unaided first-use walk.

## Journeys
1. **Main path, keyboard only, 1024 px.** Tab to the email, type, then Tab to the password, type, then Enter. The code
   step opens with focus in the code field (about 0.3 s). Typing 5 digits and pressing Enter gives "Type the 6 digits your
   authenticator app shows." Six digits and Enter reach `/system/firms` with "Sample Owner" in the header. Held.
2. **Wrong password, 400 px.** The answer is "That didn't work. If you're sure of your password, wait 15 minutes and try
   again." after 342 ms, focus back on the password. An unknown email gets the same words. No sideways scroll. Held.
3. **Wrong role: email domain off `staff.approved_email_domains`, 1440 px.** First-time set-up shows the key, and the
   app's code is accepted by Cognito. The card then answers "Your email's domain is not approved for ExpatReady staff.
   Ask a Platform Owner." and no session is kept. But it stays on the set-up step, and the next code gives "That took
   too long. Start again." (review N1).
4. **Recovery: reload on the code step.** Back to an empty password step: nothing is kept in the browser. Held.
5. **The PR's own browser check** (C1 main and wrong code, C2 first-time set-up, S stand-in, N none): 11/11. A wrong code
   stays on the code step with the door's words. The stand-in shows only where it exists, and there are no stand-in
   words on Cognito or "none".
6. **Data underneath** (`check_sa7_auth_stg1_cognito.ts`, 40/40): one ALLOWED line for each sign-in on the code route.
   A known person's refusal gets a REFUSED line naming why. The domain refusal gets the guard's line and no ALLOWED line.
   An attempt is used once (401 ATTEMPT_EXPIRED on reuse). A firm attempt never opens here. `/api/system/me` is the person.

## Break it
* A wrong password, an unknown email, a deactivated person, an empty password and the 6th try all get one 401, no
  sooner than the least time. Held.
* A made-up attempt, or a firm door's sealed attempt, gets 401 SIGN_IN_REFUSED. Held.
* A Cognito user carrying another staff row's subject is refused, but only after the guard has judged the other row
  (review I2).
* Staging itself: the task role has no Cognito grant on the own-staff pool, so the door would answer 503 (review I1).
  The fakes cannot show this.

## Accessibility and sizes
axe WCAG 2.2 A/AA: 0 violations on the password step (1024), the code step (1024) and the error state (400). No
sideways scroll at 400, 1024 or 1440. The 400 px width stands in for 200% zoom at 800 px. The step heading and the code
field take focus, and errors are announced in an alert.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 and C1/C2 reach /system with password plus code (on fakes; staging blocked by I1, scored under correct data) |
| Next step obvious | 1 | One field group and one button per step; the lead line names all three steps |
| Plain words | ½ | Clear refusals; "add ExpatReady to it" on the password step against "ExpatReady Console" later (N2) |
| Feedback and state | 1 | Busy button, alert errors, focus returned, "Checking how to sign in…" while the door loads |
| Correct data | ½ | Audit lines and one-use attempts are right; I2 puts a refusal line on the wrong person in the mis-link case |
| Error recovery | ½ | A wrong password or code recovers well; after a guard refusal the card is stuck on a spent attempt (N1) |
| Accessibility and screen sizes | 1 | axe 0 on three states; keyboard-only main path; 400/1024/1440 with no sideways scroll |
| Speed | 1 | Each step answers in about 0.3 s (the refusal floor); the door query is cached |
| Visual quality | 1 | The team's card, the same PF-4bs form; screenshots J1 (1024), J2 (400), J3 (1440) |
| Trust and sources | 1 | No AI; the card says which sign-in this is and never shows stand-in words where there is none |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

To raise it, most valuable first: I2 (check the person before authenticate), N1 (restart on a spent attempt), N2 (one
name).

## Could not test
Real Cognito and staging. A real screen reader. A strict console-error run (the cut-down harness lacks some console
routes, so 404s were logged, plus the expected 401s from refusals). An intended user's unaided walk (D17/D20 stay with the
founder). Screenshots are in the reviewer's scratch folder (git-ignored), not committed.
