# SA7-AUTH-STG1 break report: our staff's Cognito sign-in door (PR #7282)

Head 07b8637487e528e167a760abe139a9e91bf0cb22, branch `claude/runtime-staffdoor`. Breaker, 15 Dec. Permissions path.
How: the recorded fake Cognito (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts`) behind small Nest apps built as
`tests/check_sa7_auth_stg1_cognito.ts` and `tests/check_sa7_auth_stg1_browser.ts` build theirs. Scratch scripts were outside the repo
(scratchpad `breaker/attack1.ts`, `battack.ts`), with scratch databases `xr_studio_sa7brk*_scratch_<pid>` on 127.0.0.1:54329,
the browser on :4434, web/dist as built at this head. The existing check passes 40/40 here. No live Cognito. Nothing fixed.
Out of scope, not findings: passkeys, recovery codes, the leaked-password list, forgot-password, step-up and token refresh on
Cognito, and linking identity_subject (PF-4s-STG).

**Count: 0 Blocker, 0 Major, 5 Minor.**

## Findings

1. **Minor. After the right code, a refusal by the guard leaves the card on the code step, and the next try says "too long".**
   Did: on the card at 1024 px, signed in as a staff member whose email domain is off staff.approved_email_domains, with the right
   password and the right code. Expected: the refusal ends the attempt and the card goes back to the password step with the guard's
   words. Actual: the card stays on "Type your 6-digit code" with "Your email's domain is not approved…" and Verify still active.
   The attempt is already spent (its nonce is marked used before `authenticate` runs), so the next code answers "That took too
   long. Start again." The same happens for STAFF_NOT_ACTIVE, SESSION_REVOKED and UNKNOWN_STAFF (the person not linked yet).
   No token leaks. `web/src/modules/platform/password-sign-in.tsx:111` (only ATTEMPT_EXPIRED, SIGN_IN_REFUSED and 429 restart);
   `api/src/platform/system-identity/cognito-door.ts:140,143`. Screenshot: scratchpad `breaker/shots/b5-domain-refused.png`.
2. **Minor. A person deactivated between the two steps is told so by name.** Did: password step OK, then the staff row set to
   DEACTIVATED, then the right code. Expected (brief): a deactivated person gets the one 401 SIGN_IN_REFUSED, which never says why.
   Actual: 401 `STAFF_NOT_ACTIVE` "This ExpatReady staff account has been deactivated. Ask a Platform Owner." Deactivation at the
   password step stays hidden (the one 401). Only someone who has both the password and the code learns this, and the PR body
   says the guard's refusal is the answer here. This is a wording gap against the brief, not a leak to a guesser.
   `cognito-door.ts:143` → `system-identity/service.ts:108`.
3. **Minor. The door's answers are not marked no-store.** Did: read the headers on `POST /session/cognito` (the attempt) and
   `/session/cognito/code` (the Bearer token). Expected: `Cache-Control: no-store`, as every firm and client sign-in door sets it
   (`identity/session/routes.ts:64,66`; `client-identity/routes.ts:72`). Actual: no Cache-Control at all.
   `api/src/platform/system-identity/routes.ts:28,32`.
4. **Minor. `session/door` says "cognito" when that door cannot work.** Did: a Cognito server with no pool or app client
   configured, and one with no sealing key. Expected: the card says "not set up" before anyone types a password. Actual: the door
   says `{door:"cognito"}`, the card shows email and password, and only Next answers 503 SIGN_IN_NOT_SET_UP. The words are clear
   and nothing leaks. `cognito-door.ts:74-76` (does not check `port.ready` or `box`, unlike `gate()` at :81-85).
5. **Minor. One limit answers 429, not the one 401.** Did: 27 wrong passwords for different emails from one address. Expected
   (brief: "over a limit" is the one 401): 401. Actual: the 26th and 27th get 429 TOO_MANY_TRIES "Too many sign-in tries from here."
   The per-email limits (5 per email and address, 25 per email) answer the one 401 as promised. This answer is about the address
   and says nothing about any person. It is the firm door's documented design (`identity/session/sign-in.ts:19`).
   `cognito-door.ts:97`.

## Attempts that held (expected = actual)
- Refusal words: a wrong password, an unknown email, a deactivated person, an empty password, and an email that is in Cognito
  but has no staff row all return the same 401 body (status, code, title, detail, keys). Over the 5-per-email-and-address limit:
  the same 401, Cognito not asked.
- Timing: medians with a fast fake were 252, 253 and 253 ms (known, unknown, deactivated). With the fake slowed to 400 ms they
  were 411, 407 and 409 ms. An empty password returns after 252 ms, but the caller already knows it sent an empty one.
- X-Forwarded-For rotated over 28 addresses for one email: Cognito was asked 25 times (the per-email backstop), then the one 401.
  12 wrong passwords sent at once for one email from one address: Cognito was asked 5 times.
- Codes: a leading space, "123 456", 7 digits, Arabic-Indic digits and 20 nines all got 401 CODE_REFUSED, and Cognito was not
  asked. 21 characters, a number or null got 422. The right code after 4 odd tries still signs in.
- Attempts: replaying a used attempt gives ATTEMPT_EXPIRED. One flipped character, or a made-up attempt, gives the one 401. The
  owner's attempt with another person's code gives CODE_REFUSED. An attempt after 15 minutes gives ATTEMPT_EXPIRED. A firm door's
  sealed attempt (same key, other purpose) does not open here.
- 8 right codes sent at once on one attempt give exactly 1 token; the rest get ATTEMPT_EXPIRED or 429. 12 wrong codes sent at
  once: Cognito was asked once.
- Between the steps: the domain taken off the list → EMAIL_DOMAIN_NOT_APPROVED, no token, a REFUSED line. Sessions ended →
  SESSION_REVOKED. Deactivated → refused (see finding 2 for the wording). A token for a staff member other than the one the email
  named → the one 401 (the check's twin scene, re-run).
- Input: an over-long email gives 422. CJK and accented emails give the one 401 and no 500. A space, a zero-width character or
  full-width letters give 422 EMAIL_INVALID. An extra field such as `role` gives 422. A 1,001-character password gives 422.
  A form-encoded body is treated like JSON. A garbage Bearer on the door routes changes nothing.
- No password or code appears in any audit line (68 lines checked) or in the process output.
- Card, keyboard only at 1024 px: Tab reaches the email field, Tab goes to the password, Enter goes to the code step with focus
  on the code field, and Enter signs in to /system. No horizontal scroll at 1024 px, or at 512 CSS px (200 % zoom), on the
  password, code or set-up step. A long CJK email does not overflow.
- Reload on the code step: back to the password step, and no attempt is kept in sessionStorage or localStorage. Back: leaves the
  page, and no session is kept.
- `session/door` failing (500) or answering an unknown value (including markup): "Could not check how to sign in here." with
  Retry, no form, no stand-in words, and the markup is not rendered. Retry recovers to the Cognito card.
- The stand-in still works locally and the Cognito door answers 404 there. "None" shows "not set up" with no stand-in words.
  Production and test config refuse PLATFORM_SYSTEM_IDENTITY=local (the check's config scenes, re-run).
