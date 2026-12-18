# QA-1420 break report (screen-breaker)

Target: PR #7741, `claude/runtime-qa1420-change-password`, head `c1fb6319a7eb027c01f25536099ac601f122bf2f`.
Scope: row QA-1420 (staff change their own password; OWASP ASVS 4.0.3 2.1.5; AG-1-67) and the lane brief. No concept.md.
Copy: isolated `brk_qa1420` on :4434, `PLATFORM_IDENTITY=local`. The API was driven over HTTP and the page in Chromium (Playwright + axe).
The Cognito path was checked by reading the code and the recorded fake. Throwaway scripts were kept in the scratchpad only.
Note: while this pass ran, the working tree had uncommitted builder edits to `change-password.ts` (review r1 I1, "unconfirmed" outcome). Findings are against the head commit.

## Broke

### B1: a password change goes through after a sign-in elsewhere has ended the session (Major, Must)
- Did: session A (front office) open. A psql transaction played a sign-in B in progress the way `recordSignIn` does it: it took `for update` on the person's row, then recorded B's sign-in and an `another-device` revocation, then committed. A sent POST /api/platform/me/password during that window.
- Expected: A's change is refused with 401 SESSION_REVOKED / SIGNED_IN_ELSEWHERE. Or the change ends every other session, including B (AG-1-67).
- Actual: 200 `{"changed":true,"otherSessionsEnded":true}` (took 1,235 ms, waiting on the row). A's next call answers 401. The password is changed, but B's session is newer than the `password-changed` revocation (A's sign-in time minus 1 ms), so B lives on.
- Why it matters: on Cognito, someone who signs in with the old password while the owner is changing it keeps a live session. The owner is then signed out and told the other sessions were ended.
- Cause: `inFirm` checks revocation once, under the firm lock only. Sign-in takes no firm lock and locks only the person's row (service.ts 200-215). The change never takes the person's row lock and never checks revocation again before it writes. `PlatformSession.endSessions` (session/service.ts:80) takes that row lock for exactly this reason (J-5 re-review m2).
- Where: `api/src/platform/identity/session/change-password.ts:155-164`.

### B2: Cognito NotAuthorizedException always means "That isn't your current password." (Minor)
- Did: read the code. The check's own case `forged` (tests/check_qa1420_change_password.ts:222) asserts this mapping.
- Expected: plain refusals that match the cause. The brief asks for "too many tries" in plain words.
- Actual: Cognito also returns NotAuthorizedException for "Password attempts exceeded" (its lockout, which counts sign-in failures too), for an access token that expired between the guard and the call, and for a token revoked or missing a scope. Each of these tells the person their current password is wrong. Each also spends one of their 5 tries and writes a false `password_change_refused` line ("wrong current password") to the trail. The fake does not model this, and its header says it is unverified.
- Where: `change-password.ts:124`, refused line at `:167-170`.

### B3: Cognito InvalidParameterException is reported as the new-password rule (Minor)
- Did: read the code against the API limits. Cognito's PreviousPassword field allows 256 characters at most and must not start or end with a space. Our input allows up to 1,000 characters and any text.
- Expected: a current password that is too long or has a space at either end gets "That isn't your current password."
- Actual: the person sees the new-password rule on the New password field (422 PASSWORD_RULE) for a mistake in the current password. The try is given back, but a wrong current password can never match, so no try is gained.
- Where: `change-password.ts:125` and `:135` (`z.string().max(1000)`).

### B4: a Cognito timeout after success leaves the change unrecorded (Major at head; uncommitted work addresses it)
- Did: read the code at the head commit.
- Expected: other sessions end, or the person is told why not, and the trail has its line.
- Actual: if ChangePassword succeeds at Cognito but our 3 s abort fires, or the reply is lost, the transaction rolls back. Then there is no revocation and no line, the person is told "could not be reached", and their next try says "That isn't your current password."
- Where: `change-password.ts:112-129` and `:155-165`.
- The working tree's uncommitted `PASSWORD_CHANGE_UNCONFIRMED` path (fail safe: revoke and write one line) covers this once it is committed. Re-check it on the next head.

### B5: the rule is said twice (Minor, cosmetic / screen reader)
- The rule paragraph is shown first, and also linked to the whole form through aria-describedby. The same words appear again as the hint under New password. A screen reader reads them two or three times.
- Where: `web/src/modules/platform/account/change-password.tsx:73` (hint), and the `<p id={ruleId}>` with the form's aria-describedby.

## Held
- No session, or a session ended by a sign-in elsewhere: 401. The route has no target id; staffId, roles and `__proto__` fields are refused with 422 "not allowed". Wrong types, an array body, or more than 1,000 characters get 422 in plain words.
- 12 parallel wrong current passwords give exactly 5 CURRENT_PASSWORD_WRONG, then 429 TOO_MANY_TRIES. After that a right password is also 429. A new session does not reset the count. Rule refusals are not counted.
- A successful change: one `platform.staff.password_changed` line holding staffId, via and firm only. No password, email or token appears in any line, answer or api.log (searched for every password used). The current session goes on, and survives a reload through the refresh cookie.
- The new password equal to the email in any case is refused. Same as the current password is refused. Leading or trailing space and the length rule are refused before anything is written.
- Local stand-in: the Sample password stays accepted as "current" after a change. This is documented, local-only behaviour, not a finding.
- Page: keyboard only at 1024 px. Tab reaches Change password, Enter opens it, and focus goes to Current password. The order is Show, New password, Show, Save, Cancel. Space toggles Show, Enter submits, and focus returns to Change password after success. axe 0 at 1024 and at 640 px (200% zoom of 1280), with no sideways scroll.
- After 6 wrong tries the page shows "Too many tries. Wait 15 minutes and try again." in a notice, with no page errors.
- Reload in the middle of a change: the server completes it (one line), the session stays signed in, and nothing typed survives the reload.
- The builder's own browser check passes 19/19 on :4434.
- NUL and other control characters in a new password are accepted locally, the same as the sign-up rule (`passwordBreaksRule`). Not new behaviour.
