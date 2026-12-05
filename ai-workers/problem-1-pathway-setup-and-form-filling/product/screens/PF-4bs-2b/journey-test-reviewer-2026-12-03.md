# Journey test (reviewer): PF-4bs part 2b, 3 Dec 2026, head 0412c4a7c

**What could be tested:** part 2b has no screen (the sign-in card is part 3), so nothing could be walked in a browser and there is no Playwright replay. The journeys were walked at the API doors, on the recorded fake Cognito, through `tests/check_pf4bs_sign_in.ts` at 0412c4a7c in a scratch worktree (80 passed), plus two probes of the fake (review.md, Evidence run). Port 4400 was not used.

## Journeys (persona: a firm staff member, the Owner of Client A's firm)
1. **First sign-in.** Password, then the set-up step with the key as text and the `otpauth://` link, then the code. Held: a token our guard accepts, `/me` 200, one audit line.
2. **Next sign-in.** Password, then the code step (no key), then the token. Held; the earlier session gets 401 (AG-1-55, one session at a time).
3. **Wrong code, then the right one.** 401 `CODE_REFUSED`, then success on the same attempt. Held on the fake; unverified on a real pool.
4. **Wrong password, or an unknown email.** The same 401 body. Held.
5. **Someone Cognito knows who is not staff here.** The same 401, after one call to Cognito. Held.
6. **Too slow.** An expired attempt gets 401 `ATTEMPT_EXPIRED`; a tampered attempt gets 401 `SIGN_IN_REFUSED` without asking Cognito. Held.
7. **The pool is wrongly set up.** Tokens with no second step get 503 `TWO_STEP_REQUIRED`; NEW_PASSWORD_REQUIRED gets 401; Cognito busy gets 503 in our words. Held.
8. **Break it.** A 2,048-character Session (Cognito's documented maximum): the first sign-in is 502, so nobody can sign in. A pool that refuses the email as USERNAME in challenge answers: every code step is "That took too long. Start again." in a loop. Both are **Major**: review findings 1 and 2.

## Data underneath
One `platform.staff.sign_in` line per sign-in (+1 after set-up and `/me`). No password or Session in any answer, printed output or audit line.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Works on the fake; fails under the two real-pool conditions in journey 8 |
| Next step obvious | 1 | `step: "set-up"` or `"code"`, and set-up words |
| Plain words | 1 | SIGN_IN_WORDS; no Cognito text reaches the caller |
| Feedback and state | 1 | Distinct codes: CODE_REFUSED, ATTEMPT_EXPIRED, TWO_STEP_REQUIRED |
| Correct data | 1 | One audit line; nothing stored that should not be |
| Error recovery | ½ | "Start again" works, but finding 1 would make it loop |
| Accessibility and screen sizes | N/A | No screen in 2b (part 3) |
| Speed | 1 | 250 ms settle; one 3 s deadline (not tested: review Nit 5) |
| Visual quality | N/A | No screen |
| Trust and sources | ½ | Shapes cited from the SDK; the "not verified" list misses the alias question |

**6.5 of 8 that apply, scaled to 8/10. No criterion at 0.** Pass on the bar, but review findings 1 and 2 must be fixed before merge.
The two fixes that raise the low criteria, most valuable first: (1) use `USER_ID_FOR_SRP` in challenge answers; (2) size the attempt cap for a 2,048-character Session.

**Not tested:** a real Cognito pool (the staging proof, the founder's), a screen reader, an intended user's own walk (D17 and D20 stay with the founder).
