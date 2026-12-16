# PF-4bs3b break report, round 1 (commit 18c9ed3fba)

Scope: the set-password form on `/sign-in/callback` (R1.1 staff sign-in, R1.5 two-step sign-in), the `start` handoff into PasswordSignIn, `redeem` refusing a code once the person is no longer FORCE_CHANGE_PASSWORD, and tab paths saved without `#…`.
Method: a copy of `tests/check_pf4bs3b_set_password_page.ts` (in-process Nest app over the fake Cognito, the built web/dist, a scratch database, random ports, never :4400), with scripts in `/tmp/claude-0/s/574148605437/scratchpad/breaker/` (`brk.mts`, `brk2.mts`). Screenshots are in `…/breaker/shots/`. No repo file was changed except this one.

## Findings

**B-M1 (Major): the password is set, but the page says it is not, or that the link is used. Then it sends the person to the Owner.**
The route sets the password first and then calls the sign-in door (`api/src/platform/identity/session/routes.ts:45-46`). The page treats any failure from the door as if the password had not been set (`web/src/modules/platform/callback-page.tsx:138-140`).
- A real 429: I used up the address limit (25 sign-in tries) and then set a valid password. Cognito then showed **CONFIRMED**, but the page showed "Password not set. Too many sign-in tries from here. Wait 15 minutes and try again." When I waited and retried, the answer was 401 and the page showed "This sign-in link has been used or has expired… Ask your firm's Owner to send a new set-password link." (`shots/t12-429-after-set.png`)
- When AdminInitiateAuth failed with AccessDeniedException (503 SIGN_IN_NOT_SET_UP), the page said "Password not set" while the person was CONFIRMED. A retry gave the used link and "ask your Owner".
- When it failed with NotAuthorizedException or UserNotFoundException (the door answers 401), the page went straight to the used link and "ask your Owner", while the person was CONFIRMED (`shots/t1-t1a.png`).
- Expected: once the password step has passed, the page says "Your password is set. Sign in with your email and new password", the way it already does for an answer it cannot read (line 136). Actual: the person is told the password was not set, or that the link is dead, and is pointed to the Owner. They could sign in with the password they just chose.
- A related case, at the edge of this row: any 422 is shown under the password field as the password rule (line 139). In my harness the door answered 422 "That is not an email address" after the password had been set (I inserted a 65-character local part directly; the real invite form may refuse it). The page showed that email sentence under the password field and kept the form. The next try gave the used link.

**B-m1 (Minor): opening a second link in the same tab while a post is waiting breaks the second link's form.** Lines 80, 134 and 138 change shared parent state and `codeRef` with no "is this still the latest code" check. The earlier break M1/M2 rule (only the newest link's answer counts) is not followed here.
- I opened link C and pressed Set password with AdminSetUserPassword slowed to 1.5 s. Then I set `location.hash` to link D. D's form appeared. C's late success then ran `codeRef.current = null`, so pressing Set password on D's form **sent nothing** (0 posts) and showed "used or expired… Ask your Owner". D's link was still valid: D stayed FORCE_CHANGE_PASSWORD. C's password was set, but C never saw its set-up step. (`shots/t4-race.png`)
- Same set-up, but C's post answered 401 late: `onRefused` replaced D's open form with the used-link notice (D form count 0).

**B-m2 (Minor): focus falls to `<body>` after a refusal.** After the 401 used-link notice and after the "Could not reach the server" error, `document.activeElement` is BODY. Both notices are `role=alert`, so screen readers announce them, but keyboard users have to start again from the top (lines 80 and 126).

**B-m3 (Minor): a long password is silently cut to 256 characters.** Both fields have `maxLength={256}` (lines 150 and 153). I filled a 300-character password into both fields: each kept 256 and the form posted 256. Later, signing in with the full 300 characters gave 401, because the sign-in field has no maxLength and the server accepts up to 1000. Expected: the rule's "12 to 256" is checked and stated, not truncated without notice (a password manager that pastes a long password hits this).

**B-m4 (Minor): reloading the form says the link "has been used or has expired. Sign in again."** The link still works (opening it again showed the form), and the person has no password yet, so "Sign in again" with the sign-in card leads nowhere. Cause: `decide()` uses USED (lines 42-44). Back and then Forward behave the same way. Expected: "Open the link from your email again".

**B-m5 (Minor): the code is still visible to scripts on the page through the browser's navigation entry.** `performance.getEntriesByType("navigation")[0].name` still holds `/sign-in/callback#code=…` after `replaceState`. It is not in the address, storage, history or any request. It is not sent anywhere, but it contradicts "memory only". I note it so the team can decide whether a third-party script on this page would ever be allowed.

**B-m6 (Minor, 375 px): the long invited email is cut off inside the read-only input** ("very.long.person.namevery.long.person."), so the person cannot check whose password they are setting without scrolling inside the field (`shots/t7-375.png`). The set-up step's "For <email>" hint wraps correctly.

**B-n1 (note, not tested at runtime): `await res.text()` at line 127 is outside the try.** If the connection drops after the headers arrive, the promise rejects and `busy` stays true: the button keeps spinning and the fields stay read-only.

## What held
- After load, the code is not in the address, sessionStorage, localStorage, any request URL or any request body other than the callback's. Saved tab paths are `/sign-in/callback` with no hash (workspace.tsx fix). No password or code appeared in any URL. There were no page errors.
- Two or three simultaneous `{code, password}` posts with different passwords returned 200, 401 and 401, so the password was set once.
- A link opened again after success shows the used link at once, never the form (`redeem` status check).
- Network down: "Could not reach the server, so your password was not set" (role=alert). After that, the same link and form reach set-up.
- Two passwords that differ: the message is shown beside the confirm field, focus moves there, and nothing is sent. The password field gets focus on load. The set-up heading gets focus at the handoff.
- The `start` handoff: a wrong code keeps the step with focus on the code field. Start again returns to the password step with the email filled in and focus on the password field, and "Your password is set." stays above it.
- Signed in as person E, opening F's link in the same tab shows F's form with F's email and none of E's details. This matches the old link behaviour.
- 375 px: no horizontal scroll on the form or the set-up step; axe found no serious or critical issues on either.

Verdict: **Not ready: 1 Major (B-M1: a password that was set is reported as not set or as a dead link), 6 Minor, 1 note.**
