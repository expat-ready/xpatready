# Review round 1: PF-5cog (R1.1, Cognito self-serve sign-up), branch claude/loving-planck-rfjk00

Head reviewed: c6996686f909d2eb5066d7ade71d4913418130fc, against origin/main 79ec80a4a0. Risky PR (sign-in, REVIEW.md §5).

**1 Important, 2 Nit, 1 Pre-existing**

## Checks run
* `tsx --tsconfig api/tsconfig.json tests/check_pf5cog_signup.ts` on the head: 19 passed, 0 failed, exit 0.
* The same test on origin/main 79ec80a4a0 (clean worktree, only the test copied in): 1 passed, 3 failed, exit 1 (`notReady` "... (PF-5 part 2: Cognito)", no adapter). The row's "fails on main" holds.
* `check_pf5_signup_billing.ts` 107/0 and `check_pf5v_signup_mail.ts` 28/0 on the head, exit 0. Its 503 case (cognito with no pool) still answers 503 SIGNUP_NOT_SET_UP.
* `check_r190_invited_signup.ts` on an isolated server (:4437, PLATFORM_IDENTITY=local): 7/18. Every failure is a 429 "Too many tries from here" from the first link GET onward. That door's rate limit is code this diff does not touch, and on local identity the diff changes nothing (no `passwordProblem` or `provision`). So I think the cause is the environment, but I have not proved it on main. The builder's `run-suites.sh --changed` should be the evidence.
* Journey score: not given. This head is not deployed, and P-1045 (staging only) rules out a walk anywhere else. The staging walk after deploy is the row's own last Done-when line.

## Findings

1. **Important** (dead end with no way back; a claim the tests do not prove). `api/src/platform/firms/signup.ts:217` with `cognito-signup.ts:72-73`. The fallback leaves a firm whose only Owner is a FORCE_CHANGE_PASSWORD pool user with no password. The only way in is a 60-minute link that appears once, on one screen, in the verify answer. Staging and production run 2 app copies (`deploy/cdk/lib/service.ts:418`), so about half of all sign-ups take this path. The Owner is locked out for good if:
   * they close the tab, or open the link after 60 minutes; or
   * `handOff` fails. The `.catch(() => null)` at :217 swallows the failure, for example the 503 when no secret box is configured (`provider.ts:256`). The page then shows plain **Sign in**, and sign-in cannot work: there is no password, and cognito-sign-in refuses NEW_PASSWORD_REQUIRED (`cognito-sign-in.ts:13`).

   They have no way back:
   * Signing up again finds the staff row (`knownAccount`, signup.ts:407) and sends "You already have an account".
   * Cognito's ForgotPassword does not work for a FORCE_CHANGE_PASSWORD user.
   * Re-sending the set-password link (`session/service.ts:239-249`) needs another Owner.
   * The first-owner `--resend` tool is staging-only and run by an operator.

   The PR body says "so the sign-up never dead-ends". The test (5) checks only that a link comes back on the happy path.

   **Fix:**
   * When `needsPassword`, also email the set-password link to the Owner through MessagesMail. The firm exists by then, so reuse PF-4bs's `setPasswordMail` and `publicLink`, as `session/service.ts:249-252` does. The link then survives a closed tab.
   * Do not answer a plain "Sign in" when `needsPassword` is true and no link was made. Answer a retryable problem instead, or give a route that re-issues the link while `passwordState().pending` holds. One option: the "already have an account" path sends a fresh set-password link when the pool user still waits for a password.
   * Add a failing-first test case for each: `handOff` throws, and the link is emailed.

   This fixes the root cause. The deviation itself (password held only in memory per P-566, with a set-password fallback) is sound. Sealing the password into the pending row would break P-566, so keep the approach and close the dead end.

2. **Nit** (stale read after a refused write). `cognito-signup.ts:73`. When `setFirstPassword` is refused, the code answers `needsPassword: true` without reading the state again. Two cases go wrong:
   * Two tabs submit the right code at once. One request sets the password, the other's set is refused (already CONFIRMED). If the refused one then wins the firm's transaction, the page shows **Choose your password** with a link that `redeem` refuses (`provider.ts:317`), although the password is set.
   * At :71, an already CONFIRMED pool user means "Sign in with the password you chose", even when this sign-up's held password was never applied. Example: a user orphaned by an earlier failed transaction, signing up again with a new password.

   **Fix:** after a refused set, call `passwordState` again. When it is not pending, answer `needsPassword: false`.

3. **Nit** (no test for the new UI branch). `web/src/modules/platform/signup/verify-page.tsx:428-440`. The **Choose your password** branch and its path guard have no test. The guard is safe: `startsWith("/sign-in/callback#code=")` admits no other host (no open redirect), and the link is a same-origin `<a href>`. Add one web or journey assertion for `data-signup-set-password` when a fix round touches this file.

4. **Pre-existing** (rate limit kept in one process's memory). `api/src/platform/firms/signup.ts` `wrongCodes` (WRONG_CODES, verifyPerIp): the wrong-code count lives in one process's memory. With the code hash now on the pending row, any copy accepts the code, so the 5-try limit becomes 5 per copy and resets on restart. This matters little, because the email link carries the token and the code together, and the token hash alone cannot be used. The salted SHA-256 of 6 digits on the row can be brute-forced by anyone who can read the database, but the token is still needed to verify. Log it for a later row (a count on the pending row). Not for this PR.

## Checked and fine
* Order of `provision` and the firm's transaction. `provision` runs outside the transaction and after the code, account, country and plan checks. A repeat or a double submit reuses the pool user (UsernameExistsException → AdminGetUser), and the test proves one user and one firm. A transaction that fails afterwards leaves the pending row unused, so a retry reuses the user.
* An existing pool user's password is never replaced. It is set only while the user is FORCE_CHANGE_PASSWORD, and an email with a staff row is refused first (`knownAccount`).
* The Owner's `platform_staff.identity_subject` is now the pool `sub`. That is exactly what Cognito sign-in looks up (`identity/cognito.ts:58`, `identity/service.ts:144`). The column is `@unique`. A second live pending row for the same email cannot exist (REPLACED), so no duplicate.
* The password reaches no table, mail, answer or printed line. The test scans all four, and the `catch {}` at :73 logs nothing.
* The door stays shut on cognito with no pool. Local identity is unchanged.

## Questions (left-out work, P-582)
* The Lead decides whether to keep the web file outside the row's Touches (verify-page.tsx). Recommendation: keep it, once finding 1 is fixed.

Reviewer: Changes c6996686f909d2eb5066d7ade71d4913418130fc
