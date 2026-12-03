# Review, round 1: PF-4bs part 2b (staff sign-in, SignInPort's Cognito adapter, API only)

Reviewed head: `0412c4a7c16a495daf66362ab949c70f0a4ae675` (branch `claude/runtime-pf4bs-2b`), `git diff origin/main...0412c4a7c`.
Reviewer: a fresh context that did not build it. Risky PR (sign-in, a public door): REVIEW.md §5 applies.

**2 Important, 3 Nit, 0 Pre-existing**

## Evidence run
* `tests/check_pf4bs_sign_in.ts` at 0412c4a7c (a detached scratch worktree; the shared checkout had moved to another commit): **80 passed, 0 failed**, 19 DW8 lines.
* Two probes, only in the scratch copy of the fake and then put back (no PR code changed):
  - fake Session at 2,048 characters (Cognito's documented maximum): **61 passed, 3 failed**. The first Cognito sign-in is 502 `SIGN_IN_PROVIDER_ERROR`.
  - fake requires the pool's real username (the `sub`, as its own `USER_ID_FOR_SRP` and token `username` say) in challenge answers: all 4 Cognito contract cases and DW8's set-up and code steps **fail**.
* Sealed-attempt length against Session length, measured with `aesGcmSecretBox` and a 52-character email: 1,000 → 1,551; 1,300 → 1,951; 1,400 → 2,085; 2,048 → 2,949. So the cap holds only Sessions up to about 1,330 characters.
* SDK 3.1161.0 models checked: `ContextDataType` (IpAddress, ServerName, ServerPath, HttpHeaders required); `VerifySoftwareTokenResponseType` SUCCESS/ERROR; the challenge-response shapes for SOFTWARE_TOKEN_MFA and MFA_SETUP; the error names. They match, except for finding 1.

## Findings

**1. Important: the challenge answers send an alias as USERNAME.** Bug class: unverified provider assumption.
* Where: `api/src/platform/identity/session/cognito-sign-in.ts:110,114` set `username: email`, then `:128,132` send `ChallengeResponses: { USERNAME: a.username }`.
* Why it is wrong: the staff pool is `signInAliases: { email: true }` (`deploy/cdk/lib/service.ts:165`), so a person's username is a generated id and the email is a sign-in attribute. The SDK's `AdminInitiateAuthResponse.ChallengeParameters` (models_0.d.ts:1850-1856) says: "Amazon Cognito returns the `username` attribute in `USER_ID_FOR_SRP` … You must use the username and not an alias in the `ChallengeResponses`".
* The test cannot catch it: the fake says it models "one app client whose username is the email" (`tests/fixtures/pf4bs-cognito/fake-sign-in.ts:5`) and accepts the email (`:115,120`). Yet the same fake returns `USER_ID_FOR_SRP: u.sub` (`:99-100`) and puts `username: u.sub` in its tokens (`:71`), so it contradicts itself.
* What a person sees if Cognito refuses the alias: NotAuthorizedException, which `:140` maps to "expired". Every staff member gets "That took too long. Start again." in a loop and nobody can sign in.
* The fake's "Not verified against a real pool" list (`:31-34`) does not name this assumption, so the list is not complete.
* Fix: take `out.ChallengeParameters.USER_ID_FOR_SRP` (required; `odd()` when it is missing) as the session's `username`; it stays in the sealed attempt. Make the fake require the `sub` in both challenge answers. Add the alias question to the "not verified" list until the staging proof.

**2. Important: Cognito's documented 2,048-character Session does not fit the 2,000-character sealed attempt.** Bug class: limit too tight for a documented value; the test uses a guessed size.
* Where: `sign-in.ts:137,202` (`ATTEMPT_MAX` 2000, and 502 when the seal is longer) and `:140` (`CodeInput` attempt ≤ 2000) now carry Cognito's Session (`cognito-sign-in.ts:110,114`).
* The numbers: Cognito's API reference gives Session "Length Constraints: Minimum length of 20. Maximum length of 2048" (Unconfirmed in-repo: the SDK's d.ts files carry no lengths). The fake picks 1,000 characters ("Unconfirmed", `fake-sign-in.ts:74-75`). The cap holds only Sessions up to about 1,330 characters (see Evidence run).
* Effect: once a real Session (from AdminInitiateAuth or from AssociateSoftwareToken) is longer than that, every sign-in is 502 for everyone. It fails closed, but nobody can sign in. The probe above proves it.
* Fix: size the cap from the documented maximum. Raise `ATTEMPT_MAX` (the seal check and `CodeInput` together) so a 2,048-character Session plus a 320-character email fits (about 3,400), and test it with the fake's Session at 2,048. The concept's line "tested under the doors' 2000-character cap" (concept §2 door 3) then needs a `challenge.md` note. The other way: keep 2,000 and seal less (a compact binary framing). Either way, the DW8 length line must test the documented maximum, not 1,000.

**3. Nit: ContextData's ServerName is never set.** Bug class: dead option.
* `features/platform-staff-read.ts:26` builds `new CognitoSignIn(c.cognito)` with no `serverName`, so Cognito always gets `ServerName: "unknown"` (`cognito-sign-in.ts:72,102`). The option's comment says it is STUDIO_PUBLIC_URL's host.
* Fix: pass that host, or drop the option and say so in the comment.

**4. Nit: the door's not-set-up gate misses a wrongly configured Cognito adapter.** Bug class: gate bypass (ordering).
* `SignInDoor.sealer()` (`sign-in.ts:167`) checks only `instanceof NotSetUpSignIn`. A pool outside ca-central-1 builds a `CognitoSignIn` with `ready === false` (`cognito-sign-in.ts:70,80`), so the door first parses the body (an empty body gets 422) and counts tries, and only then the adapter answers 503. DW6 wants the gate first.
* Fix: `if (this.port instanceof NotSetUpSignIn || (this.port as { ready?: boolean }).ready === false)`.

**5. Nit: no test proves the 3-second deadline.** Bug class: claim not tested.
* The mechanism is right: one `AbortSignal.timeout` covers both set-up calls and both code calls (`cognito-sign-in.ts:97,119`), with `maxAttempts: 2` inside it. But the fake's handler ignores `abortSignal`, so no test shows that a slow Cognito answers 503 `SIGN_IN_PROVIDER_UNREACHABLE` within about 3 s. It is not a Done-when line.
* Fix: a fake answer that waits past `deadlineMs: 200`, then assert the 503 and the time taken.

## Checked and found sound
* **Mapping:** NotAuthorized, UserNotFound, PasswordResetRequired and UserNotConfirmed on the password step give the one 401. CodeMismatch, EnableSoftwareTokenMFA and ExpiredCode give "code"; NotAuthorized on a code gives "expired". Tokens with no challenge give 503 `TWO_STEP_REQUIRED`, and no token leaves. NEW_PASSWORD_REQUIRED and other challenges are refused. Busy gives 503; other errors go through `mapProviderError`.
* **Timing:** a non-staff email asks Cognito exactly once, as an unknown email or a wrong password does (DW8 checks the call count). The door's 250 ms settle covers the rest. The extra AssociateSoftwareToken call comes only after a right password.
* **Door `authenticate`** (`sign-in.ts:233`): runs before any token leaves; a refusal there is the answer. Set-up plus `/me` gives exactly +1 audit line (no double record). AG-1-55 (one session at a time: a new sign-in ends the older session) holds: the earlier token gets 401.
* **No leaks:** the password and every Session are absent from answers, printed output and audit lines (DW8). The log line names only the call and a known error name. The SDK has no logger. The refresh and ID tokens are dropped. The Nest filter answers in our words only.
* **Library calls** match the 3.1161.0 models, apart from finding 1.

## Questions (left-out work, P-582: name what this PR leaves out)
* The staging proof against a real pool (the founder's AWS session) is still owed. Findings 1 and 2, and whether a Session survives a wrong code, are its first checks.
* Cognito tokens issued to a person whom `authenticate` then refuses are not revoked at Cognito. Nothing holds the refresh token, so the risk is low; it belongs with PF-4br (keeping the refresh token, a later row).

## Journey test
Reviewer score **8/10** (scaled from 6.5 of the 8 criteria that apply; this part has no screen): `product/screens/PF-4bs-2b/journey-test-reviewer-2026-12-03.md`.

Verdict: Changes 0412c4a7c16a495daf66362ab949c70f0a4ae675 (fix Important 1 and 2, each with a failing test first; the Nits are optional)

Reviewer: Changes 0412c4a7c16a495daf66362ab949c70f0a4ae675
