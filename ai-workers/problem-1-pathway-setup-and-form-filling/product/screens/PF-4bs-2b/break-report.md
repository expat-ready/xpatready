# PF-4bs part 2b: break report, round 1 (R1.5 staff sign-in: SignInPort's Cognito adapter, API only)

Head under test: `0412c4a7c` (branch `claude/runtime-pf4bs-2b`), in an isolated worktree, because the shared folder was moved to another branch while this round ran. Nothing was checked out in the shared folder and no app code was changed. Port 4400 was not used.
Harness: a throwaway script (scratchpad `brk2b.mts`) that builds the suite's in-process Nest app (`tests/check_pf4bs_sign_in.ts` `appOf`) on a scratch database on 127.0.0.1:54329. It uses `CognitoIdentity` to verify the recorded fake's tokens (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts`). The fake is wrapped in a request handler that can change any answer, slow a call down (respecting the abort signal, as the SDK's real handler does) or drop the connection.
Paths below: `S` = `prototype/studio/api/src/platform/identity/session/`. Line numbers are at the head under test.

## Findings

**Major M1: when Cognito fails, the attempts still count against the person, so someone with the right password is told it does not match.**
Repro: at one address, 27 posts to `/sign-in` with the right password, each while Cognito answers `AccessDeniedException` (a throttle or an outage behaves the same). Then one post once Cognito is healthy again.
Actual: posts 1-5 get 503. Posts 6-25 get **401 SIGN_IN_REFUSED, "That email and password don't match."**, and Cognito is never asked. Posts 26-27 and the healthy post get 429 TOO_MANY_TRIES for 15 minutes. Over 25 posts from any addresses (the per-email limit), this person cannot sign in from anywhere.
Expected: a provider failure is not a wrong password. Either give the tries back, as a success does, or at least never answer "don't match" to the right password. The busy answer itself says "Try again in a minute", which leads people straight into this lockout.
Evidence: `S/sign-in.ts:188-189` counts the tries. Only a success gives them back (`:200`). When `port.password` throws 503/502 (`S/cognito-sign-in.ts:91`), the tries stay counted. The code door does the same (`:218-220`): 5 busy answers end the attempt.

**Major M2: the 2,000-character limit on the sealed attempt is below what Cognito may send as a Session.**
Repro: change `AssociateSoftwareToken`'s answer to return a longer Session, then sign in as a person with a 30-character email.
Actual: a 1,300-character Session gives a 1,933-character attempt (200). At 1,400 characters, the right password gets **502 SIGN_IN_PROVIDER_ERROR**. Each Session character adds about 1.33 characters to the attempt, and so does each email character. With a 254-character email (which `emailOf` allows), the 502 starts at a Session of about 1,126 characters.
Expected: the limit fits any Session Cognito may legitimately send. The Cognito API reference gives Session a maximum length of 2,048. I could not re-read that offline in this round; the SDK's `dist-types` do not carry the constraint. If real Sessions are between about 1,130 and 1,350 characters or longer, every first sign-in (or every sign-in) fails.
Evidence: `ATTEMPT_MAX = 2000` (`S/sign-in.ts`, `CodeInput` and `:202`). The fake's Session is exactly 1,000 characters (`fake-sign-in.ts:75`), so the suite never reaches the limit. The builder's own header (`S/cognito-sign-in.ts:25-27`) lists the real length as unverified.

**Minor m1: if the pool is outside ca-central-1, the doors answer 422, 401 and 429 instead of 503.**
Repro: `new CognitoSignIn({userPoolId:"us-east-1_Abc", clientId, mfaRequired:true})` in the door. The wiring builds exactly this whenever both ids are set (`features/platform-staff-read.ts:26`).
Actual: `{}` to either door gets **422 INVALID**. A real email gets 503 for the first 5 tries, then 401 SIGN_IN_REFUSED ("don't match"), then 429.
Expected: 503 SIGN_IN_NOT_SET_UP first, whatever the body. That is DW6's own rule ("the gate answers first ... never 422"). `S/sign-in.ts:166-169` gates only on `instanceof NotSetUpSignIn` and never reads `CognitoSignIn.ready`.

**Minor m2: the code door does not check that the token's person is the one the email named.**
Repro: give the Cognito user's `sub` to another firm's staff member (`user-S`, sample-solo), and give `user-O` a different subject. Then sign in with `user-O`'s email, password and code.
Actual: 200, and `/me` is `user-S` in the other firm. The checks for active, locked, the audit refusal lines and the limits all ran against `user-O`.
Expected: refuse when `authenticate(...).staffId` differs from the person the password door looked up. This needs data where the two disagree, so it is a defence-in-depth gap. Evidence: `S/sign-in.ts:233`. The attempt keeps only the email (`u`) for Cognito, not the staff id.

**Minor m3: an ended Session and access-denied answers get the admin API's "not set up" wording.**
Repro: answer `AssociateSoftwareToken` with `NotAuthorizedException` (an ended Session) or `AccessDeniedException`.
Actual: 503 SIGN_IN_NOT_SET_UP, "This server may not manage sign-in accounts (its access to the sign-in service is not set up)". The same happens for `AccessDeniedException` on all four calls.
Expected: an ended Session gets "That took too long. Start again." (ATTEMPT_EXPIRED), as the code calls do. Not-set-up words should be about sign-in. Evidence: `S/cognito-sign-in.ts:112` (an empty `handled` set) and `S/provider.ts:281`.

**Minor m4: a challenge Cognito asks after the right password is recorded and answered as a wrong password.**
Repro: `fake.challengeNext("NEW_PASSWORD_REQUIRED")`, or change the answer to `SMS_MFA`.
Actual: 401 "That email and password don't match.", a `sign_in_refused (wrong password)` audit line, and the try stays counted.
Expected: still a refusal, but a truthful one, for example the line "challenge not supported". Evidence: `S/cognito-sign-in.ts:111` leads to `S/sign-in.ts:195`.

**Minor m5: ContextData's ServerName is always "unknown" in production.**
`features/platform-staff-read.ts:26` builds `new CognitoSignIn(c.cognito)` with no `serverName`. The adapter's own comment says it is STUDIO_PUBLIC_URL's host (`S/cognito-sign-in.ts:41,72`). Only the suite passes one.

**Minor m6: two sign-ins finished in the same second both keep working tokens.**
Repro: two attempts from two addresses. Finish one with the code for the current 30-second step and the other with the code for the next step, at the same instant.
Actual: both 200, and both tokens get `/me` 200. Only one sign-in line is written.
Expected: one session (AG-1-55: a new sign-in ends the older one). The cause is in the earlier rule: `recordSignIn` runs only when `lastSignInAt < auth_time` and `auth_time` is in whole seconds (`platform/identity/service.ts` `authenticateIn`). This door now makes it reachable: the fake accepts the code for the next step. Whether Cognito accepts it is not verified.

## What held
- **Email spelling:** an upper-case email is lower-cased and sent as USERNAME. A full-width @, an accent typed as a separate mark and a leading space get 422 before Cognito is asked. `İ` gets the same 401 as an unknown person.
- **Person changes between the doors:**
  - deactivated before the code: 401 STAFF_NOT_ACTIVE, no token;
  - firm locked before the code: 401 FIRM_LOCKED, no token;
  - deactivated, then the right password given: STAFF_NOT_ACTIVE.
- **The token's `sub` belongs to nobody:** 401 UNKNOWN_STAFF, no token.
- **Parallel code posts on one attempt:**
  - 6 posts with the right code: one 200, five ATTEMPT_EXPIRED, one sign-in line;
  - two different valid codes: one 200;
  - 4 parallel posts on set-up: one 200.
- **Malformed Cognito answers:** each gives 502 SIGN_IN_PROVIDER_ERROR, never a 500. Covered: a lower-case or injected SecretCode, a missing or numeric Session, an empty AdminInitiateAuth answer, no AccessToken, and a further challenge after the code. Verify Status ERROR gives CODE_REFUSED. A missing ExpiresIn gives 3600. An AccessToken that is not a JWT gives 401 from our guard.
- **Errors at each of the four calls:**
  - throttle: 503 BUSY (the SDK retries once);
  - AccessDenied: 503;
  - InternalError: 502;
  - an unknown error name whose message holds the email and password: 502, logged as `OtherError`, no email or password in any line;
  - NotAuthorized on the code calls: ATTEMPT_EXPIRED;
  - a dropped connection: 503 UNREACHABLE (one drop on Respond was retried, then 200).
- **The 3-second limit:** 1.8 s + 1.8 s across set-up's two calls stops at 3,006 ms (503). A hang on Respond or on AdminInitiateAuth stops at about 3,000 ms, with no retry after the abort.
- **Limits counted before Cognito is asked:** of 7 wrong passwords from one email and address, Cognito saw 5. Of 7 wrong codes on one attempt, Cognito saw 5; then ATTEMPT_EXPIRED.
- **Secrets:** no password, Cognito Session (first 40 characters checked) or `refresh.` token appears in anything the process printed or in any audit row. Only `token`, `tokenType` and `expiresIn` leave the door.

Verdict: Changes
