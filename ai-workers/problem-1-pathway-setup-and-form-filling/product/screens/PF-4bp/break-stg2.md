# PF-4bp-stg2 — break pass (R1.5 staff passkeys, identity path)

Breaker, 11 Dec 2026. Heads: dd4cc3494e (changes a–d plus logShape), then 7b032cfc26 (change e: turning on the TOTP preference). Scope: `git diff origin/main...7b032cfc26`, files under `studio/api/src/platform/identity/`. How it ran: scratch git worktrees at each head, with probe scripts kept in those worktrees only. The door ran in-process as in `tests/check_qa1060_passkey_decoy_shape.ts`, against the recorded fakes `fixtures/pf4bp-passkey/fake-cognito-passkey.ts` and `fixtures/pf4bs-cognito/fake-sign-in.ts`. No network was used. The branch was not touched.
Baseline at 7b032cfc26: `check_qa1060_passkey_decoy_shape` 12/12, `check_pf4bp_passkey_port` 68/68 and `check_pf4bs_sign_in` 100/100 all pass.

## What broke

**M1 — Major: the sealed attempt's length tells whether a non-ASCII email belongs to a staff member (BR-5, "start answers the same shape for every email").**
- What I did: in the default fake mode (`usernameInChallenge(false)`, the shape staging answered with), I added a staff member with a passkey whose email was `josé.garcía.müller@example.test`. On one door I called `start({email: <that email>})` and then `start({email: "nobody…@example.test"})`, and compared `attempt.length`. I repeated this with `usernameInChallenge(true)`.
- Expected: both attempts have the same length, as before this change (the existing check "the sealed attempts are the same length").
- Actual, without USERNAME in the challenge:

  | Email | Real attempt | Decoy attempt |
  |---|---|---|
  | `jose.garcia@…` | 3247 | 3247 |
  | `josé.garcía.müller@…` | 3251 | 3247 |
  | `顧客サービス担当者さん@例え.テスト` | 3290 | 3247 |

  With `usernameInChallenge(true)`, every pair is 3247 = 3247.
- Second case, ASCII only (a stub port, as in the qa1060 step-0 block): a 2,048-character Session (the documented maximum, per the comment at passkey-door.ts:77) with a 247-character email gives real 3275 against decoy 3247. With the old 36-character pool username it is 3247 = 3247.
- Cause:
  - The sealed `u` is now the email whenever Cognito leaves out USERNAME (cognito-passkey.ts:189). The decoy holds no email.
  - `padded()` pads to 2,400 by UTF-16 length (passkey-door.ts:99). The box encrypts UTF-8 bytes (secret-box/aes-gcm.ts:49), so every non-ASCII character in the email adds ciphertext after padding.
  - Long ASCII emails push the plaintext past ATTEMPT_PAD.
- Impact: an attacker who sends the same address and compares the length with a known non-staff address learns whether it is staff. That is the enumeration BR-5 exists to stop. Staff email validation (`emailOf`) accepts non-ASCII local parts. Unverified: whether the live Cognito pool accepts such an email as an alias. The long-ASCII case does not depend on that.

**m1 — Minor: `invalidDetail` keeps some values in the log line (cognito-passkey.ts:100–101).** Its own doc says "nothing that could be a value". Probes (`invalidDetail({message, reasonCode:"X\nY"})`):
- `User's attribute 'jane-doe' is invalid` gives `User[cut]jane-doe is invalid`. The apostrophe in "User's" pairs with the opening quote, so the quoted value survives.
- `Value "Jane Smith at 'name'` gives `Value Jane Smith at [cut]`. With no closing quote, the stray `"` is stripped and the name kept.
- `Invalid phone +15551234567 for user jdoe` gives `Invalid phone 15551234567 for user jdoe`. Short unquoted values are kept.

Newlines, control characters, ANSI escapes, emails and JWT runs are removed. Severity is Minor because the line is for operators only and Cognito's InvalidParameter messages rarely carry personal data.

**m2 — Minor: when the token has no `username` claim, the email fallback can write a refresh cookie that never opens.**
- What I did: called `finish()` where `usernameOf(access)` is null, so `a.username` (the email, up to 254 characters) is used.
- What happens: passkey-door.ts:196 stores the email as `username`. The cookie is set (refresh.ts:101–103) but rejected on open when `k.u.length > 128` (refresh.ts:147).
- Effect: a passkey sign-in with an email over 128 characters is silently not refreshable. Real Cognito access tokens carry `username`, so this is unlikely. Unverified: whether a refresh's SECRET_HASH should ever use the email.

## What held (exact attempts)
- **Case variants:** `ALICE@Example.TEST` is lowercased by `emailOf` and sent to Cognito as `alice@example.test`, with a real start.
- **Hidden characters:** spaces and invisible characters are refused (422) before any lookup, the same for staff and non-staff (service.ts:68).
- **Another person's passkey:** an attempt sealed for A and finished with B's passkey gives 401 PASSKEY_REFUSED. The fake refuses the credential, and `samePerson` (sub against `identity_subject`) stands behind that. A finishing A gives "signed in".
- **Alias of another person:** if Cognito's alias resolved to another user, the token's `sub` would not match A's `identity_subject`, so the finish is refused (passkey-door.ts:189–190, sign-in.ts:228).
- **Non-staff email:** Cognito is still asked, then `{ok:false}` with nothing logged (cognito-passkey.ts:184, suite check "(a) fail").
- **Timing and shape:** the `settle` MIN_START_MS path is unchanged. The 502 paths give one shape, and their log lines hold names and lengths only.
- **Log injection through names:** a `reasonCode` of `X\nY` logs as `XY`. Raw error names and challenge, parameter and result keys pass through `nameOf` (letters, digits, `_`, at most 60). Session, username and option values are never printed. The step-0 attempt-too-long line prints lengths only.
- **Crafted tokens (`usernameOf`):** non-JSON, `[1]`, `null` and `__proto__` give null. A 5,000-character or newline-containing `username` is returned as-is, but it can only come from Cognito's own answer. `authenticate` verifies the token (passkey-door.ts:193) before the cookie is written (:196), so a forged token never reaches refresh.
- **Third-client token:** refused as "for another application" (suite (c)). A `passkeyClientId` that is empty or equal to `clientId` falls back to the App client only (cognito.ts:33). This is the only CognitoJwtVerifier in `api/src`.
- **Change (e), set-up with SetUserMFAPreference failing:** NotAuthorizedException (logged 503), InvalidParameterException (logged 502), 500 (the SDK retry succeeds), and a hang that ignores the deadline. In every case `code()` still returns ok. A hang is bounded by the step's own deadline: 1,503 ms with deadlineMs 1,500. Log lines hold the operation and status only. An email planted in the error message is not printed.
- **Change (e), lockout:**
  - The pool has MFA REQUIRED with an authenticator app only (`mfaSecondFactor { otp: true, sms: false }`, deploy/cdk/lib/service.ts:243–244), so turning TOTP on cannot cause a SELECT_MFA_TYPE challenge or change who can sign in.
  - `mfa(off)` sends only `WebAuthnMfaSettings {Enabled:false}` and leaves TOTP on.
  - `mfa(on)` for a person with no TOTP registered gives 502 before the WebAuthn call, with a sanitised message logged. The outcome is the same as before (passkey MFA off; the door's `settle` logs it and continues).

Breaker: Changes 7b032cfc26be62d2a4dcc1303ca474f0723b4df2

## Round 2 (head 50d633b2ba; read only `git diff 7b032cfc26..50d633b2ba`)
Baseline at 50d633b2ba: `check_qa1060_passkey_decoy_shape` 15/15 and `check_pf4bp_passkey_port` 69/69. The probe ran the door in-process with a stub port and the AES-GCM box. Every email below passed `emailOf` unless a line says otherwise.

**M1 (attempt length shows staff membership): fixed.**

| Probe | Real attempt | Decoy | Result |
|---|---|---|---|
| Worst valid email: 254 characters of 3-byte CJK (754 UTF-8 bytes), Session 2,048 | 4447 | 4447 | held |
| 254-character ASCII email, Session 2,048 | 4447 | 4447 | held |
| 4-byte characters: an email that is too long is refused (422) for staff and non-staff alike; valid 4-byte emails stay under 508 bytes, below the CJK case | — | — | held |
| Username from Cognito's challenge: 128 four-byte characters | 4447 | 4447 | held |
| Username from Cognito's challenge: control characters, `"` and `\` (escaped by JSON to 430 bytes) | 4447 | 4447 | held |
| Finish input bound: real and decoy attempts of 4447 against ATTEMPT_MAX 4600 | — | — | held |

**Longest Session the pad covers (754-byte email):**
- Session 2,400: 4447 against 4447, equal.
- Session 2,500: 4554 against 4447, longer than the decoy but no 502.
- Session 2,600 and 2,700: 502, logged as "4821 > 4600; real, Session 2700 chars, username 254" (lengths only).

So with the worst valid email, lengths stay equal up to a Session of about 2,450. That is about 400 characters above Cognito's documented maximum of 2,048. Above that, the attempt length, and from about 2,560 the 502, would show staff membership. This happens only if a live Session exceeds AWS's stated maximum. It is not a finding; it belongs on the staging proof list with the real Session length.

**m1 (log message cleaning): cleaned as the code says, with a residue the code already admits (Minor, known limit, not blocking).**
- Cut now: the three round-1 messages, non-ASCII words (`Grüße für José` gives `[cut]`), words of 20 or more letters, and anything with digits, `@`, quotes or `-`.
- Still kept: plain-letter words of up to 19 characters.
  - `User jdoe not found` and `for user Jane Smith` are logged as they are.
  - `Invalid parameter: alice, bob.` is logged as it is.
  - A 19-letter mixed-case run (`abcdEFGHijklMNOPqrs`) is kept.
- The code comment at cognito-passkey.ts:100–102 already says a plain-letter name can pass ("Unconfirmed whether Cognito ever puts one in this message") and that the reasonCode is the reliable part.

**m2 (refresh cookie that never opens): not fixed, by decision.** It is a known limit in the PR; the email reaches the cookie only if Cognito's access token lacks `username`. Not re-reported.

No new Blocker or Major.

Breaker: Approve 50d633b2bab443d5348aecca80b96a716654b7c8

## Round 3 (head 07f20b3906; read only `git diff 50d633b2ba..07f20b3906`, which changes `tests/check_pf4bp_passkey_manage.ts` only)
`check_pf4bp_passkey_manage` gives 42/42 at the head, on its own scratch database (port 54329). Each mutation below was made in a scratch worktree and reverted afterwards.

| Mutation | Result |
|---|---|
| `mfa(on)` without the TOTP call (change e undone) | 30 passed, 6 failed: BR-4 add, M3 kept, sign-out, m5, M3 refused, run-to-end |
| `mfa(on)` sending WebAuthn first, then TOTP | 30 passed, 6 failed: the same checks |
| `finish` keeps the attempt's username (email), not the token's `username` claim | 40 passed, 2 failed: M2 "names the pool username" and M2 "SECRET_HASH of the pool username" |
| refresh.ts:182 without the subject comparison | this suite: 42 passed, 0 failed; `check_pf4br_refresh`: 75 passed, 1 failed (DW2 "another staff member's sub → 401") |

**BR-4 check: stronger, not weaker.**
- It now asks for exactly two SetUserMFAPreference calls with the person's own token: TOTP `{Enabled:true}` first, then WebAuthn `{Enabled:true}`.
- A missing TOTP call, the wrong order or an extra call fails it.

**M2 `subOf`: models the real verifier and fails closed.**
- It decodes the fake's JWT payload `sub`.
- A payload that is not JSON, or has no `sub`, falls back to the raw segment, which matches no subject. So a broken door, or a token for another person, still fails.
- Before this delta, `subOf` returned the base64 payload, so the M2 "refreshes through the Passkey client" pass could not hold on the JWT-shaped fake.

**Observation, not a finding:** this suite has no negative for the subject check on the Passkey-client refresh path. The same line (refresh.ts:182) is still guarded by `check_pf4br_refresh` DW2, as the last table row shows. The delta removed no check.

No Blocker, Major or Minor in this delta.

Breaker: Approve 07f20b3906545fce77b13368d2532fde912a790b

## Round 4 (head 49385305a3; read only `git diff 272ab2e6..49385305a3`)
`check_pf4bp_passkey_port` gives 71/71. I probed the door in-process on CognitoPasskeys with the recorded fake and `emailInAnswer(false)`. The staff member was `jane.doe+ops@example.test`.

| Probe | Door's answer | Time | New log line |
|---|---|---|---|
| Staff email, junk credential of the right shape | 401 PASSKEY_REFUSED | 251 ms | `(NotAuthorizedException; answered with the email)` |
| Non-staff email, the same junk credential | 401 PASSKEY_REFUSED | 250 ms | none (a decoy is refused before the port) |
| Staff member's real passkey, pool refuses the email | 401 PASSKEY_REFUSED | 251 ms | the same line |

**Leaks a value: held.**
- The line holds two things:
  - an error name, which can only be one of our own fixed REFUSED or EXPIRED names, also passed through `nameOf`;
  - one of two fixed phrases ("the email" or "the pool username").
- It never holds the email, username, session or credential. The probe's address, with its `+` tag, does not appear in any line.
- A pool username that contains `@` would read "the email". That wording is misleading but harmless.

**Changes the door's answer, its timing or the decoy shape between staff and non-staff: held.**
- Same status, code and body, and the same ~250 ms, because MIN_START_MS still evens the time out.
- start() is untouched, so the decoy shape is unchanged.
- The line is written only for a real staff attempt, but it goes to the server log, which a caller cannot see.

**Flooding: held.**
- One address doing start and finish 40 times gives 12 lines, then 429 TOO_MANY_TRIES. Start and finish share the 25-try budget per address per 15 minutes.
- Each line costs a sealed real attempt, used once, and a Cognito round trip. That is the same rate as the refusal audit line the door already writes.

No Blocker, Major or Minor in this delta.

Breaker: Approve 49385305a3be3aba7e088d24ae6ae3f93e35a83d

## Round 5 (head 768660e225; read only `git diff 49385305a3..768660e225`, whose only code change is the type cast at `tests/check_pf4bp_passkey_manage.ts:253`)

| Check | Result |
|---|---|
| esbuild output of the test file at 49385305a3 and at 768660e225 | identical (sha256 a17e0d59…), so the change is type-only and nothing runs differently |
| `check_pf4bp_passkey_manage` at the head | 42 passed, 0 failed |
| `mfa(on)` without the TOTP call (change e undone) | 30 passed, 6 failed, including "BR-4 pass (Cognito): after an add … turns passkey MFA on with their own token" (the same 6 as in round 3) |
| `tsc --noEmit -p api/tsconfig.json` | no error named in `check_pf4bp_passkey_manage.ts` |

**BR-4 check: as strict as in round 3.**
- It still needs exactly two calls with the person's own token: TOTP `{Enabled:true}` first, then WebAuthn `{Enabled:true}`.
- A first call that also carries WebAuthn still passes. That is correct behaviour, so it is not a weakening.

No Blocker, Major or Minor in this delta.

Breaker: Approve 768660e2250d138104e0cb4a060c6d26895573eb
