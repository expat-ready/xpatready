# PF-4bs part 2b: review (round 1)

Row PF-4bs part 2b of R1.5 (staff sign-in with two-step): the Cognito adapter behind `SignInPort` (`CognitoSignIn`), tested on
recorded answers, plus one contract suite (`signInPortContract`) that both adapters run. API only, no screen.
Branch `claude/runtime-pf4bs-cognito`, head `0c686bbecc0d0c8e4ac8af281232f0821b4bcdfd`, against origin/main `ea7fa8297`.
Concept: `product/screens/PF-4bs/concept.md` r3 §2 and §6 item 2b (origin/claude/laughing-mccarthy-xlmzht; tech lead approved it 24 Nov on #3214).
Reviewer: an independent Opus context with no earlier round on this PR. Round 1 (full review). **Risky PR** (it touches sign-in: REVIEW.md §5).

**1 Important, 2 Nit, 1 Pre-existing**

## What I checked
* **The diff** `git diff ea7fa8297..0c686bbec` (9 files, +560/-16), all of it, and the proposed PR body (`/tmp/claude-0/pr/body.md`). I checked the body's claims against the code.
* **AWS shapes, checked against the installed SDK text** (`@aws-sdk/client-cognito-identity-provider` 3.1161.0, confirmed in its package.json; `dist-types/models/models_0.d.ts`, `models_1.d.ts`, `enums.d.ts`, `commands/*.d.ts`):
  * `AdminInitiateAuth` with `AuthFlow: ADMIN_USER_PASSWORD_AUTH` and AuthParameters `USERNAME`/`PASSWORD`. Correct.
  * `MFA_SETUP`, models_0.d.ts:1816-1824: "use the session returned in this challenge … as an input to `AssociateSoftwareToken`. Then, use the session returned by `VerifySoftwareToken` as an input to … `AdminRespondToAuthChallenge` with challenge name `MFA_SETUP`". The adapter does exactly this: Associate with the init session, Verify with Associate's session, then Respond with Verify's session.
  * `ChallengeResponseType`, models_0.d.ts:2298-2329: `SOFTWARE_TOKEN_MFA` takes `{USERNAME, SOFTWARE_TOKEN_MFA_CODE}`; `MFA_SETUP` takes `{USERNAME}` plus the session from Verify. Matches cognito-sign-in.ts:129-130.
  * `AssociateSoftwareTokenRequest/Response` (Session; SecretCode, Session; models_0.d.ts:3641-3673) and `VerifySoftwareTokenRequest/Response` (Session, UserCode, FriendlyDeviceName; Status `SUCCESS|ERROR`, Session; models_1.d.ts:1614-1653, enums.d.ts:798). Match.
  * Error names, from the commands' `@throws` lists. `CodeMismatchException` and `ExpiredCodeException` are on AdminRespondToAuthChallenge. `EnableSoftwareTokenMFAException` and `CodeMismatchException` are on VerifySoftwareToken. `NotAuthorizedException`, `UserNotFoundException`, `UserNotConfirmedException` and `PasswordResetRequiredException` are on AdminInitiateAuth. Every name the adapter maps exists on the call it is mapped for.
  * "All challenges require USERNAME and, when the app client has a client secret, SECRET_HASH" (models_0.d.ts:1849). The staff client has `generateSecret: false` and `preventUserExistenceErrors: true` (deploy/cdk/lib/service.ts:166-167), so no SECRET_HASH is needed. The task role has AdminInitiateAuth and AdminRespondToAuthChallenge (service.ts:49).
* **Never a sign-in without the second step.**
  * A token comes back only from `code()`, and `code()` needs a sealed attempt.
  * `password()` issues an attempt only for `SOFTWARE_TOKEN_MFA`, or for `MFA_SETUP` after Associate gives a base32 key.
  * Everything else returns 502: tokens with no challenge, other challenges, a missing session, a key that is not base32, and a further challenge after Respond (cognito-sign-in.ts:103-112, 132). Each has a failing test (check_pf4bs_cognito_sign_in.ts:107-131).
  * Verify's `Status: ERROR` returns "code" and never reaches Respond (:139).
* **Refusal mapping.**
  * The adapter maps refusals by the error's name only. `Said` carries the name, never the message.
  * Unknown names print as `OtherError`, and the log line holds only the call and the name (cognito-sign-in.ts:84-89).
  * Expected refusals write no log line. The test at :162 checks this.
* **The password.** It is never logged or echoed. The SDK's logger is unset in the app. A test logger receives over 20 lines, and none of the 21 passwords appears in it or in stdout or stderr (:187-189). DW7 also scans DW8's Cognito password across printed output and the audit table.
* **The door's not-set-up gate comes before the body.** `sealer()` checks `port.notReady` before `parseInput` (sign-in.ts:169). The check at :165-173 sends an empty body on both doors for all three not-set-up configs, gets 503 each time, and the fake records no request.
* **The contract tests behaviour on both adapters.**
  * Codes come from the key the port showed (RFC 6238 inside the contract), never from the adapter's insides.
  * The six cases run for LocalSignIn and for CognitoSignIn: 12 PASS lines.
  * "A code once" is real on the fake: `lastStep` refuses a reused step across sessions.
* **The fake is honest and additive.**
  * PF-4bc's ops are unchanged.
  * The pool-id check moved below only the two session-authorised calls. That is correct: those calls carry no pool id.
  * Sessions are single-use and expire after 15 minutes.
  * The fake has its own HOTP.
  * `check_pf4bc_cognito_admin.ts` gives 56 passed, 0 failed.
* **Suites I ran** (from studio/):
  * `check_pf4bs_cognito_sign_in.ts`: **46 passed, 0 failed**, exit 0.
  * `check_pf4bc_cognito_admin.ts`: **56 passed, 0 failed**.
  * `check_pf4bs_sign_in.ts` on local PostgreSQL :54329: **57 passed, 0 failed**. The DW8 lines all pass.
  * This matches the body's counts.
* **Judgement rules** (rules/review-judgement-rules.md): rule 12 holds (every file in the diff belongs to the row). No other rule is touched.

## Findings

### 1. Important: the Cognito adapter brings back a timing difference between a known and an unknown email
* **Bug class:** timing oracle (account enumeration).
* **Where:** `api/src/platform/identity/session/cognito-sign-in.ts:95` (`if (!person || !password) return { ok: false };`), together with the door's fixed floor `MIN_REFUSAL_MS = 250` (`sign-in.ts:134`, `settle` at :135 and :192).
* **What happens:**
  * Part 2a's review M1 set the rule that DW1 pins (check_pf4bs_sign_in.ts:118): "a refusal takes at least 250 ms either way, and the medians for a known and an unknown email differ by under 40 ms".
  * On Cognito, an unknown email returns at once and is padded to 250 ms.
  * A known staff email with a wrong password waits for AdminInitiateAuth, which can take up to the 3 s deadline, and is then padded to the same floor. So whenever Cognito takes longer than about 250 ms, the answer time tells an attacker that the email is a staff member here.
* **Evidence.** A scratch probe (not committed) ran the real `CognitoSignIn` over the PR's fake with `fake.slow(400)` and applied the door's 250 ms floor:
  * known staff, wrong password: **418 ms**;
  * unknown email: **250 ms**.
  * DW8 never measures timing on Cognito, because the fake answers instantly. So this rule has no passing or failing test on the new adapter. The real AdminInitiateAuth latency is Unconfirmed. The asymmetry comes from the code itself, not from Cognito.
* **Fix (the builder chooses one, with a failing test first):**
  * (a) Ask Cognito for unknown people too. The staff client's `preventUserExistenceErrors: true` already makes Cognito answer an unknown user the same way. The PR's reason for skipping Cognito ("never count a wrong password against a provider user who is not staff here") protects little: a deactivated person still has a staff row, so they are not `null`.
  * (b) Keep the short-circuit, but give an unknown person the same time cost as a known one. Examples: the port pads its own refusal to the time a Cognito call takes, or the door's floor for the Cognito port is set above the expected provider time.
  * Whichever is chosen, add a DW8 check, modelled on DW1, with `fake.slow(~400)`: known and unknown medians within 40 ms, and both at or above the floor. That check fails on this head.
* **Mutation note:** the body's mutation "unknown-person short-circuit removed → fails" is the test that pins the current behaviour. It would need to change under option (a).

### 2. Nit: the PR body still has an unfilled template slot
* **Bug class:** claim without evidence.
* **Where:** in `/tmp/claude-0/pr/body.md` under "Checks and results", the line reads `run-suites.sh --changed origin/main..HEAD`: **RESULT_SUITES**.
* **Fix:** paste the run's result, or delete the line.

### 3. Nit: DW8 says "Cognito not asked" for a tampered attempt but does not check it
* **Bug class:** test proves less than its name.
* **Where:** `tests/check_pf4bs_sign_in.ts:321-322`. The check tests only `status === 401 && code === "SIGN_IN_REFUSED"`.
* **Fix:** also assert that `fake.seen.length` did not change across the call, or drop "Cognito not asked" from the label.

### 4. Pre-existing: on Cognito, the code door answers before our `authenticate` runs
* **Bug class:** concept drift (sign-in record or audit timing).
* **Where:** `sign-in.ts:232` (part 2a's line; this PR changes only its comment).
* **What happens:**
  * Concept §2 door 2 says "our `authenticate` runs before answering (sign-in recorded, older session ended, audit line)".
  * On Cognito the door returns the token and leaves recording to the guard's first call. A token that is never used therefore never records a sign-in, and never ends the older session (AG-1-55, one session at a time).
  * The path goes live with this PR, but the line and its decision come from 2a.
* **Action:** a later row, not this PR.

## Questions (left-out or Unconfirmed work, for the Lead to add rows or staging-proof items)
1. **ContextData** (the PR's deviation from concept §2) is said openly. I agree with the recommendation: leave it out until a threat-protection row exists, because Essentials has no threat protection.
2. **USER_ID_FOR_SRP is maybe absent.**
   * The SDK text says Cognito returns `USER_ID_FOR_SRP` "in SRP challenges" (models_0.d.ts:1852). This flow is ADMIN_USER_PASSWORD_AUTH, which is not SRP.
   * If the field is absent, the adapter falls back to the email (cognito-sign-in.ts:102). The door's per-person code limit then counts by email instead of by the sub.
   * Recommended: add "USER_ID_FOR_SRP is present for MFA challenges on the admin password flow" to the staging proof list.
3. **A typo at set-up.**
   * The fake uses up the set-up session on a wrong code at VerifySoftwareToken (fake-cognito.ts:95, via `take`). On the fake, a person who mistypes at set-up therefore gets "That took too long. Start again." on the second try, not "try again".
   * A restart also issues a new key, so the app entry already added stops working. Concept M4 says to warn about this, and that warning belongs to PR 3.
   * Real Cognito's behaviour is Unconfirmed. Recommended: add it to the staging proof list beside "whether a session survives a wrong code".
4. **Cognito's own lock-out against the door's per-email limit (10 per 15 min, Sample).**
   * Cognito has its own temporary lock-out after repeated wrong passwords. Concept §2 lists this as a cost and mitigates it with the door's limits.
   * Recommended: add a staging check that the door's limit trips before Cognito's lock-out does. This is not a finding against this PR.

## Journey test
Not applicable: this PR has no screen. The demo at :4400 runs `PLATFORM_IDENTITY=local`, so nothing visible changes, and the web page is PR 3. No journey score is given for this PR. The journey test belongs to PR 3's review.

Reviewer: Changes 0c686bbecc0d0c8e4ac8af281232f0821b4bcdfd
