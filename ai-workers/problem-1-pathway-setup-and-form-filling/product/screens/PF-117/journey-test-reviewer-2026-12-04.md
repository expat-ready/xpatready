# PF-117 part 1 (staff invites): journey test, reviewer role, 4 Dec 2026

Commit `8889dbdf40f1854e57c6b69495e82293e737d6f2`, isolated copy on :4491 (`PLATFORM_SYSTEM_IDENTITY=local`, as `start.sh`), now stopped.
Part 1 has **no screen** (the Staff page and the accept-invite page are part 3), so I walked the journeys through the API as a
person's browser would call it, then read the database. No Playwright, axe or screen-size run: there is nothing to render yet.

## Journeys (persona · goal · result)
1. **Main path.** Platform Owner (Sample): "invite our new support colleague someone@expatready.com".
   `POST /api/system/staff` gave **500** "Something went wrong" (log: `BypassRefused` in `asBypass`, `invites.ts:130`).
   No staff row and no invite row; one REFUSED `ERROR` line. **Failed.** (review I1)
2. **Error, wrong domain.** Owner invites x@gmail.com: 422 `EMAIL_DOMAIN_NOT_APPROVED`, which names the email in `fields.email`
   and lists the approved domain. **Held.**
3. **Staff list.** Owner reads `GET /api/system/staff`: both Sample staff Active, the Owner's last sign-in shown, countries empty.
   `?status=Active&role=platform-support` filters correctly. 23 ms. **Held.**
4. **Recovery, reactivate.** Owner deactivates Support (Sample), 200, then reactivates, **422** (`expatready.example.com` is not
   approved). The demo's Support cannot come back. **Failed.** (review I4)
5. **The link (new hire).** Because journey 1 fails, I planted one invite row by hand (hash only).
   * `look` answers the name, email and `next: password`.
   * `accept` with only the second step is 422 "Set a password first", naming `password`.
   * Two parallel password submits are both 200 `second-step` (serialised by the row lock).
   * The second step answers `done`. A second use is 410 "This invite link has already been used…". An unknown token is 404.
   * Accept takes about 0.5 s (scrypt N=2^17). **Held.**
6. **Data underneath.** One credential (scrypt hash and parameters, the second step set). The invite has `used_at` set. Three
   ALLOWED lines and one REFUSED `INVITE_USED` line. No raw token in the database. **Held.**
7. **Wrong role and expiry at 71:59 / 72:01.** Covered by `check_pf117_invites.ts` (27/0, run by me); not walked again by hand.

## Break it
* A double submit on accept: safe.
* A path-like token (`../../etc`): 404.
* Reading the code: the accept door is open off the stand-in (review I3). A deactivation that races an accept can leave a
  credential behind (review N1).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 0 | Journey 1: the invite is a 500 in the running app |
| Next step obvious | ½ | `look` gives `next`; there is no page until part 3 |
| Plain words | 1 | Every refusal is in words with a code (journeys 2 and 5) |
| Feedback and state | ½ | The main path's answer is a generic 500 |
| Correct data | 1 | Nothing saved on the 500; hash only; one audit line per call |
| Error recovery | ½ | Reactivating a Sample staff member is refused (journey 4) |
| Accessibility and screen sizes | N/A | No screen in part 1 (part 3) |
| Speed | 1 | List 23 ms; accept about 0.5 s including scrypt |
| Visual quality | N/A | No screen in part 1 |
| Trust and sources | 1 | The domains and people are labelled Sample; the requirement ids are cited |

**5.5 of 8 scorable, about 6.5/10, with a 0: FAIL.** Fixes, most valuable first:
1. Make the invite email send in the running app, with a test on the real `MESSAGES_MAIL` (I1).
2. Align the Sample staff domain with the approved Sample domain (I4).
3. Commit the change before the email is dispatched (I2).

Not tested: a real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder), SES, and Cognito.
