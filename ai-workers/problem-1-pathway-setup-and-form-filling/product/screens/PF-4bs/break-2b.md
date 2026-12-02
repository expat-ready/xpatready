# PF-4bs part 2b (staff sign-in on Cognito, R1.5): break pass

Head 0c686bbecc0d0c8e4ac8af281232f0821b4bcdfd against origin/main ea7fa8297. API only. I read `git diff ea7fa8297..0c686bbec`, the PR body, the SDK models (3.1161.0 `models_0.d.ts`, `models_1.d.ts`) and the deploy app client (`deploy/cdk/lib/service.ts:166`).
Suites on this head: `check_pf4bs_cognito_sign_in.ts` 46/0 and `check_pf4bs_sign_in.ts` 57/0 (PostgreSQL on 54329). Both exit 0.
Attacks were run from a throwaway `tests/zz_break_scratch.ts`, deleted afterwards. It ran the real `CognitoSignIn` and `SignInDoor` on the recorded fake, with `person`/`refusedLine` stubbed and no database. Nothing on the branch was edited.

## Findings

**M1 (Major). A refused password now shows by its timing whether the email belongs to a staff member.**
- What I did: sent a wrong password through `SignInDoor.password`, 4 times for a staff email and 4 times for an unknown one, each from a new address. The fake answered after 400 ms (`fake.slow(400)`), standing in for Cognito's own latency.
- Expected: the same time for both, which is part 2a's rule ("a known email and an unknown one take the same time", review M1 / break M1; `sign-in.ts` header).
- Actual: staff email 402-404 ms. Unknown email 250 ms every time.
- Why: the new short-circuit `if (!person || !password) return { ok: false }` (`cognito-sign-in.ts:95`) answers an unknown person without calling Cognito. The door's `settle` only lifts answers up to `MIN_REFUSAL_MS` = 250 ms (`sign-in.ts` `settle`). A known person's refusal costs a full `AdminInitiateAuth` round trip, while an unknown one finishes at exactly 250 ms.
- Failure scenario: a stranger works through a list of candidate emails, one or two tries each, from different addresses so no limit is reached. Every answer slower than about 260 ms marks a staff account at a firm. Even when Cognito's median is under 250 ms, the slow tail still separates the two groups.
- Effect: it undoes the pool's `PreventUserExistenceErrors: ENABLED` and the door's identical 401. The local stand-in answers instantly, so DW1-DW8 cannot see this.

**M2 (Major). After one wrong code during first-time set-up, "try again" can never succeed, and starting again shows a different key.**
- What I did: called `password` (step set-up), then `code` with a wrong code, then `code` again on the same attempt with the right code.
- Actual: `{why:"code"}`, then `{why:"expired"}`. At the door these are "That code didn't work. Check the code in your authenticator app and try again." followed by "That took too long. Start again." Signing in again gave step set-up with a **different key**, because `AssociateSoftwareToken` makes a new secret each time.
- Cause in the fake: its `VerifySoftwareToken` uses up the session before it checks the code (`fake-cognito.ts:94`, `take(...)` then `codeOk`). Its `SOFTWARE_TOKEN_MFA` keeps the session on a wrong code (`:113-114`). Neither choice cites a source.
- Failure scenario: a new staff member adds the key, mistypes one digit, retypes it and is told it took too long. On the next sign-in they get a new key while the old entry stays in their app. They then type codes from the stale entry until the per-person limit (10 wrong codes) blocks them for 15 minutes. Every new staff member goes through this step once (AG-1-10).
- Either way something is wrong:
  - if real Cognito keeps the session after a failed Verify, the fake differs from it, and the contract's "a wrong set-up code → code" does not show the retry works;
  - if real Cognito does use the session up (the fake's choice), the adapter should not answer "code" (try again) for a session that is gone.
- Not pinned: the contract (`sign-in-port.contract.ts`) checks only "still not set up" after a wrong set-up code, never a second try on the same attempt. The PR's Unconfirmed list names this for the code step only, not for set-up.

**m1 (minor). The person's id can fall back to the email.** `username = ChallengeParameters.USER_ID_FOR_SRP || email` (`cognito-sign-in.ts:102`). The SDK text promises `USER_ID_FOR_SRP` only "in SRP challenges" (`models_0.d.ts:1852`), and this flow is not SRP. If a real `SOFTWARE_TOKEN_MFA` answer leaves it out (scratch F: username becomes `f@x.com`), the door's per-person code limit counts the same person under two keys, the sub at set-up and the email afterwards. That makes the limit looser. Only the fake supplies the field.

**m2 (minor). While Cognito is in trouble, known and unknown emails get different status codes.** When Cognito is throttling, slow (past 3 s) or failing, a staff email gets 503/502 (`call`, then `mapProviderError`) while an unknown email still gets 401 straight away (`:95`). This is a narrower form of M1, limited to times of provider trouble.

**m3 (minor). The SDK may resend sign-in calls whose session works only once.** `maxAttempts: 2` (`cognito-sign-in.ts:71`) lets the SDK resend `VerifySoftwareToken` and `AdminRespondToAuthChallenge` after a timeout or dropped connection. Scratch D showed the resend happening (the operation appeared twice in `seen`). The fake's `"drop"` throws before it uses the session, so the resend succeeds in tests.
- Failure scenario (unconfirmed): on real Cognito, if the first request arrived but its answer was lost, the resend meets a used session and the person reads "expired" although Cognito had signed them in.
- A resent `AdminInitiateAuth` also counts a wrong password twice toward Cognito's own lock-out.

**m4 (minor). Configuration errors named `NotAuthorizedException` leave no log line.** `NotAuthorizedException` at the password step becomes a plain 401, and at the code step "expired", both without a log line (`:42`, `:44`, `:86`). The PF-4bc fake's header lists as unverified that a missing role permission may come back under this name. If it does, every sign-in on that server reads "That email and password don't match" (or every code reads "That took too long"), and nothing in the logs points to the setup fault. There is no SECRET_HASH risk, because the client has `generateSecret: false`.

**m5 (minor, unconfirmed). Two set-ups at once.** Two tabs signing in for set-up at the same time each call `AssociateSoftwareToken`. The fake keeps one secret per session (`fake-cognito.ts:91`), so both keys work in tests. If Cognito keeps one pending secret per user, the first tab's key fails with `EnableSoftwareTokenMFAException`, which reads "code". Worth adding to the staging proof list.

## What held
- **No sign-in without the second step.** Tokens with no challenge, `NEW_PASSWORD_REQUIRED`, `SELECT_MFA_TYPE`, a missing session, a key that is not base32, a missing `Session` from Verify, and another challenge at the respond step all fail closed with 502 (`:103`, `:107`, `:113`, `:124`, `:132`). Verify `Status` ≠ SUCCESS stops before `AdminRespondToAuthChallenge`.
- **Replays and other people's sessions are refused.** A replayed attempt or used session gives expired, with no second token. A session sent with another person's username gives expired. The username sits inside the sealed attempt, so it cannot be edited (a tampered attempt gives 401 with no Cognito call). The door's nonce check after a success stops a parallel second token.
- **Refusals do not reveal whether an account exists.** A wrong password, a missing, disabled, unconfirmed or reset-required user and an unknown person all get the same 401 body. M1 and m2 above are the exceptions, by time and by status.
- **Provider text stays out.** The provider's message never reaches an answer (`Said` carries the error's name only). A log line names the call and a name from an allow-list, else "OtherError". No logger in the app (the SDK defaults to its no-op logger). In tests the passwords and keys appear in neither printed output nor the SDK's logger, and DW7 finds the passwords in no audit line.
- **The not-set-up gate comes first.** `sealer()` runs before `parseInput`. No pool, no client, or a pool outside ca-central-1 gives 503 `SIGN_IN_NOT_SET_UP` even for an empty body, with no request made.
- **Deadline.** A Cognito hang gives 503 UNREACHABLE at 3001 ms (scratch B). A slow `AssociateSoftwareToken` shares the same one deadline as the call before it (scratch B2).
- **Length cap.** A 1400-character session gives 502 at the door and never a cut attempt (scratch E). 1352 characters is the measured limit and is listed as Unconfirmed.
- **Fake shapes match the SDK models.** `AdminRespondToAuthChallenge` MFA_SETUP with `{USERNAME}` plus Verify's session, SOFTWARE_TOKEN_MFA with `SOFTWARE_TOKEN_MFA_CODE`, `AssociateSoftwareTokenResponse{SecretCode, Session}`, `VerifySoftwareTokenResponse{Status, Session}` and errors as `__type` plus `x-amzn-errortype` all match `models_0.d.ts:2302-2329` and `models_1.d.ts:1647-1653`.
- **The role does not need the two non-admin calls.** The task role's `SIGN_IN_ACTIONS` does not need `AssociateSoftwareToken` or `VerifySoftwareToken`, because those calls are authorised by the session.

Verdict: Changes 0c686bbecc0d0c8e4ac8af281232f0821b4bcdfd

## Round 2 (diff only: `git diff 0c686bbec..3a629d676`)

Suites on 3a629d676: `check_pf4bs_cognito_sign_in.ts` 47/0 and `check_pf4bs_sign_in.ts` 58/0. Both exit 0.
Attacks were run from a throwaway `tests/zz_break_r2.ts`, deleted afterwards. As in round 1, it ran the real `CognitoSignIn` and `SignInDoor` on the fake, with `person`/`refusedLine` stubbed.

- **M1 (timing): fixed.**
  - Retried with the fake answering after 400 ms, a wrong password through the door, 3 each. Staff email 403-428 ms, unknown email 403-404 ms. A Cognito user with the right password but no staff row: 403-405 ms, same 401.
  - The adapter now calls Cognito before the person check (`cognito-sign-in.ts` `password`, `if (!person)` after `AdminInitiateAuth`). A user with no staff row never reaches `AssociateSoftwareToken`.
  - m2 is fixed with it: Cognito busy gives an unknown email 503 `SIGN_IN_PROVIDER_BUSY`, the same as a staff email.
- **M2 (set-up "try again"): fixed in the fake and the contract.**
  - At the door: a wrong set-up code gives 401 CODE_REFUSED, then the right code on the same attempt gives 200 with a token.
  - The new contract case covers both adapters. The fake now uses the same rule at Verify and at `SOFTWARE_TOKEN_MFA`, and both are on the Unconfirmed / staging list.
  - If a real pool uses the session up, the person reads "start again", which they can recover from. I accept that as the staging question.
- **m1 (username): fixed.** The username is now the email throughout, and `emailOf` lowercases it, so the per-person code count has one key per person.
  - Unconfirmed: `USERNAME` = email in `AdminRespondToAuthChallenge` on a pool built with `signInAliases: {email: true}` (`service.ts:152`). The SDK quote "any of their alias attributes" covers admin calls. It goes on the staging list; it is not a finding.
- **m3 (resend): fixed.** The sign-in client now uses `maxAttempts: 1`, and the new check confirms a dropped call is sent once.
  - Edge case: `VerifySoftwareToken` succeeds but `AdminRespondToAuthChallenge`'s answer is lost. Result: 503 UNREACHABLE, then the same attempt reads "expired". The next sign-in asks for the code (the app is already set up), so it recovers.
- **m4 (quiet wrong password): the reasoning is accepted.** An IAM denial is `AccessDeniedException`, which is logged and gives 503, and the role's actions are pinned by part 1's CDK test.
- **m5 (two tabs): accepted.** It is named Unconfirmed in the adapter header.

No new findings in the diff.
The only remaining timing difference is the door's audit write for a known person, which comes from part 2a and is outside this diff. DW8's 40 ms test covers it.

Verdict: Approve 3a629d676b8c0a1ea0f8bea8efe8230597c0257a
