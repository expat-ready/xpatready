# Journey test (reviewer): PF-4bs part 3a, firm staff sign-in card (R1.5)

Head `ccf700562c3cab1f3ba973ef769690e060f4fe0b`, isolated copy :4571 (`PLATFORM_IDENTITY=local`, live AI off, US$0). Not :4400.

## Journeys (persona: a firm's case officer, then the Owner)
1. **Main, first sign-in:** "I was invited; I want to get in." Email + password → set-up (key, Copy key, otpauth link) → code → My account. Held (suite :107-131).
2. **Main, return visit at 375 px, keyboard:** email, Tab, password, Enter → code step only → code, Enter → signed in. Held (suite :137-156; my Tab order check: Email, Password, Next, stand-in).
3. **Error, wrong password:** door's words, the password is emptied, no session. Held.
4. **Error, wrong code or not 6 digits:** words, the same key, nothing sent for a malformed code. Held.
5. **Recovery, Start again or reload on the code step:** back to the password step, the attempt dropped. Held (a reload also drops the email; acceptable).
6. **Error, tampered attempt:** back to the password step with words, signed out. Held.
7. **Error, `/me` refused while the tab holds a token:** the reason shows inside the "Local stand-in" section. **Finding** (review-3a item 1, screenshot `me-refused-1440.png` in the reviewer's scratchpad).
8. **Break-it:** a double click on Next sends 1 request. A wrong password from a token-holding tab sends no bearer and the session is kept (right today, but untested: review-3a item 2).
9. **Boundary:** the local stand-in below still signs in the demo way. Held.

## Data underneath
The session token is the only thing in storage. The password and the attempt are in no storage and no URL. The doors' requests have no `authorization` header (checked live).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 |
| Next step obvious | 1 | One field focused per step; set-up steps numbered |
| Plain words | 1 | The door's words; "First time here? Install an authenticator app…" |
| Feedback and state | ½ | The `failed` reason sits under the stand-in (item 1) |
| Correct data | 1 | Storage holds the token only |
| Error recovery | 1 | Wrong code, Start again, tampered attempt |
| Accessibility and screen sizes | 1 | axe clean at 1440 and 375; keyboard; no sideways scroll; alerts |
| Speed | ½ | No waits over 1 s seen; LCP and CLS not measured under JOURNEY_STRICT |
| Visual quality | ½ | Two equal primary buttons (Next, stand-in Sign in) |
| Trust and sources | 1 | The stand-in is labelled Sample; no AI |

**8.5/10, pass** (no 0). Fixes to raise the low scores, most valuable first: (1) show `failed` at card level; (2) make the stand-in button secondary; (3) run under `JOURNEY_STRICT=1`.

## Not tested
A real screen reader; Cognito (part 2b is not on main); `ATTEMPT_EXPIRED` and 429 on the page; an intended user's unaided walk (D17/D20 stay with the founder).
