# Fresh review: PF-4bp-stg2 fix (R1.5 staff passkeys, runtime lane, identity path)

**1 Important, 2 Nit, 0 Pre-existing**

Reviewed: the whole change at `272ab2e69aeca86ccb56e6e1c4a17bd82516e211` on `claude/focused-pasteur-k4wh9p` (`git diff origin/main...272ab2e69a`). I went through the heads one at a time:
* `dd4cc3494e`: fixes (a) to (d), plus logShape.
* `7b032cfc26`: fix (e), turning the TOTP preference on.
* `50d633b2ba`: the breaker's M1 and m1.
* `07f20b3906`: tests and records only.
* `272ab2e69a`: the breaker's round-3 text in `break-stg2.md` only, no code or tests. The results below at `07f20b3906` therefore hold for this head.

I am a fresh reviewer with no earlier round on this PR (root `REVIEW.md` §6). The PR touches sign-in, so it is risky (§5). Every run used scratch worktrees at each exact head. The branch was not modified.

Note: the shared checkout `/home/user/xpatready` has uncommitted edits from another session, an early copy of (e). With those edits, `check_pf4bp_passkey_port` gave 63/1. A clean worktree at `dd4cc3494e` gives 64/0. Every result below comes from clean worktrees.

## What was checked, with evidence

1. **(a) can a non-staff email start, or can people be mixed up?** No.
   * `cognito-passkey.ts:187`: `if (!person) return { ok: false }` runs before the fallback to the email at :192.
   * The door seals a real attempt only when `a.ok && p` (`passkey-door.ts:155`).
   * At finish, `samePerson(a.p, r.token)` compares the token's `sub` with the `identity_subject` of the staff member the email named (`sign-in.ts:220-231`). Then `id.authenticate(r.token)` verifies the token before any session is made.
   * If the alias led to another pool user, the finish would be refused.
   * Suite case "(a) fail: the email fallback never starts anyone the staff list does not name" covers this.
   * Whether SECRET_HASH is consistent with the alias answer: see finding 1.
2. **(b) is reading an unverified claim safe here?** Yes.
   * The `username` from `usernameOf()` goes to one place only: `KeptSession.username` → the sealed refresh cookie `u` → `refresh()`'s `SECRET_HASH`.
   * Before the cookie is written, the same token passes `id.authenticate` (`passkey-door.ts:193`) and the cookie writer's `this.id.port.verify(token)` (`refresh.ts:99`). By then the claim has been checked under Cognito's signature.
   * A hostile value could at worst make Cognito refuse that person's own refresh.
   * The cookie opener refuses `u` over 128 characters (`refresh.ts:147`).
   * Mutant `username: a.username` → 2 cases fail: (b) pass, and part 4 M2 refresh.
3. **(c) does the second client widen anything else?** No.
   * `cognito.ts:33`: the array is built only when `passkeyClientId` is set and differs from `clientId`.
   * `system-identity/service.ts:51` builds `CognitoIdentity` without `passkeyClientId`, so it stays on one client.
   * `platform-integrations.ts:22,32` reads only `.ready`.
   * `service.ts:57` (the staff guard) is the only verifier that gains the Passkey client. That gain is intended. Without it, a passkey sign-in's token would fail `id.authenticate` and the cookie writer's `verify`, so (c) also fixes a second latent bug on main.
   * `verify()` still maps `sub` to `identitySubject` (`cognito.ts:62-64`).
   * Tests: a third client is refused ("for another application"). With no Passkey client configured, its token is refused.
   * Mutant `make(userPoolId!, clientId!)` → the (c) pass case fails.
4. **(d) does the log leak a value?** Not in the head form (`cognito-passkey.ts:98-106`).
   * Only words made entirely of letters, 1 to 19 characters long, survive. Anything containing an address, a digit, a quote, a hyphen or `_` becomes `[cut]`.
   * `reasonCode` goes through `nameOf`.
   * A plain-letter name can still pass. The code comment says so (see Nit 2).
   * Mutants: dropping the detail → 2 cases fail; the dd4cc message rules restored → the break-m1 case fails.
5. **(e)** `mfa(on)` sends `SoftwareTokenMfaSettings {Enabled:true}` and then `WebAuthnMfaSettings`. `mfa(off)` sends WebAuthn only.
   * The rule is quoted from SDK 3.1161.0, `WebAuthnMfaSettingsType`.
   * Set-up in `cognito-sign-in.ts:156-163` turns TOTP on. A refusal there is logged by name or status only and never fails the sign-in.
   * The pool is TOTP-only with MFA required (`deploy/cdk/lib/service.ts:243-244`), so this cannot change who can sign in.
   * Mutants: removing the passkey-side call → 9 contract cases fail; disabling the set-up call → the (e) sign-in case fails.
6. **Breaker M1 (BR-5, the attempt's length).** `padded()` now counts UTF-8 bytes up to `ATTEMPT_PAD` 3300 (`passkey-door.ts:101`).
   * `emailOf` caps the email at 254 UTF-16 units (`service.ts:69`), which is at most 762 UTF-8 bytes.
   * 2,048 (Session) + 762 + about 110 of fixed fields stays under 3300.
   * Sealed, that is about 4,450, under `ATTEMPT_MAX` 4600.
   * Mutant `t.length` → 2 cases fail (34- and 50-byte non-ASCII emails: real 4451/4490 against decoy 4447).
7. **Tests at `07f20b3906`:**

   | Suite | Result |
   |---|---|
   | `npx tsx tests/check_pf4bp_passkey_port.ts` | 69/0 |
   | `npx tsx --tsconfig api/tsconfig.json tests/check_qa1060_passkey_decoy_shape.ts` | 15/0 |
   | `check_pf4bs_sign_in` | 100/0 |
   | `check_pf4bp_passkey_manage` | 42/0 (scratch database on :54329) |
   | `check_pf4br_refresh` | 76/0 |
   | `check_pf4bs_callback` | 35/0 |
   | `check_pf4s_system_signin` | 104/104 |
   | `check_pf4_identity` | 111/112 |

   The one `check_pf4_identity` miss is part B, "the isolated copy on :4541 answers". It needs a running server and is environment only.
8. **Against main's api files** (head tests, main's 4 api files, scratch worktree):
   * Port suite: a SyntaxError, because the `invalidDetail` export is missing.
   * With stub exports added: the contract cases fail with 502 `SIGN_IN_PROVIDER_ERROR`. That is staging's failure, reproduced by the fake that now omits USERNAME.
   * qa1060: exit 1, also 502.
   * The per-fix mutants in points 2 to 6 show that each new case fails without its own fix.
9. **Typecheck.** `tsc -p api/tsconfig.check.json --noEmit` at `50d633b2ba` (the last api change) reports no errors in any changed api, test or fixture file. The errors it does report are all in untouched files (`p2/*`, `contracts/portal-capture.ts`, `check_c18`, `check_c69`, `check_cost_check`, `check_vv_checklist`, `check_x2b`). The same set of files appears at `dd4cc3494e`.

## Findings

1. **Important: (a)'s finish answer with the alias is unproven, and if Cognito refuses it nothing in the log says why. Bug class: test proves nothing (unverified provider assumption).**
   * Where: `cognito-passkey.ts:192` (fallback to the email) and :211 (`USERNAME: a.username, SECRET_HASH: this.secretHash(a.username)`).
   * The staff pool is `signInAliases: { email: true }` (`deploy/cdk/lib/service.ts:241`), so the pool username is not the email.
   * The SDK says "All challenges require `USERNAME`". The only rule it gives about aliases goes against this fix: "You must use the username and not an alias in the ChallengeResponses" (SRP challenges; `models_0.d.ts` ~1850, `AdminRespondToAuthChallengeRequest`). It says nothing about WEB_AUTHN.
   * This repository's own password adapter takes the pool username (`USER_ID_FOR_SRP`) for that reason (`cognito-sign-in.ts:123-126`, review r1 #1), and its fake refuses the alias.
   * This PR changed the passkey fake to accept the alias in finish (`fake-cognito-passkey.ts:133`: `r.USERNAME !== u.sub && r.USERNAME !== s.email`). So "(a) pass" proves only that the fake agrees with the fix.
   * If real Cognito refuses (NotAuthorizedException: "SecretHash does not match" or "Invalid session for the user"), `call()` throws `Said`. `finish` returns `refused` with no log line (:212). The door writes only "passkey refused". Staging would then fail at the next step with no line naming the cause, which is the same diagnosability gap this row set out to close.
   * Root cause or symptom: (a) fixes the root cause of the start's 502, but may move the failure to finish.
   * Fix, either one:
     * (i) When `ChallengeParameters.USERNAME` is missing, resolve the pool username with `AdminGetUser { Username: email }`. The SDK documents that this takes an alias: "it can be any of their alias attributes" (`AdminGetUserRequest.Username`, `models_0.d.ts:1164`). `cognito-idp:AdminGetUser` is already in `SIGN_IN_ACTIONS` (`service.ts:102`). Call it only for a staff `person`, inside the door's `settle` window, so BR-5 timing is unchanged. Make the fake refuse the alias in finish as the sign-in fake does.
     * (ii) Or resolve with a one-line reason: the tech lead accepts the alias as a staging-proof item. In that case, finish logs a refused `AdminRespondToAuthChallenge`'s error name, and whether the username sent was the fallback (never the value), so a staging refusal names itself.
2. **Nit: (e) adds a provider call to every list. Bug class: extra provider call.**
   * Where: `cognito-passkey.ts:255`.
   * `settle()` runs `mfa()` on every `GET me/passkeys` and every passkey sign-in. Each one now sends two `SetUserMFAPreference` calls, so this server's Cognito request quota is used twice as fast.
   * Fix (optional): send the TOTP call only when the WebAuthn call is refused with InvalidParameterException. Or accept it.
3. **Nit: the `invalidDetail` doc overstates what it removes. Bug class: comment drift.**
   * Where: `cognito-passkey.ts:94-97`.
   * The header still says "with nothing that could be a value: ... a quoted part is cut out". The code at :100-102 now keeps plain-letter words, and its own comment admits a plain-letter name can pass.
   * Fix: make the header match the inline comment.

The breaker's m2 (`break-stg2.md`: the email fallback over 128 characters gives a cookie that never opens) is not repeated here. It only applies if a token has no `username` claim.

## Where AWS behaviour is assumed rather than documented
* The alias works as `USERNAME` in WEB_AUTHN `ChallengeResponses`, with `SECRET_HASH` of the alias (finding 1). This is undocumented, and the nearest SDK rule goes against it.
* `ChallengeParameters.CREDENTIAL_REQUEST_OPTIONS` is a JSON string, and USERNAME may be absent. The first is the concept's §5 (the file header says so). The second comes from staging (the field names were logged).
* The access token's `username` claim is the pool username used by REFRESH_TOKEN_AUTH's `SECRET_HASH`. The fake enforces this, but nothing is quoted from AWS (the developer guide was not reachable).
* A passkey sign-in's access token carries `client_id` = the Passkey client. Assumed. (c) is written so that either client works.
* TOTP `Enabled:true` is refused without a verified software token. The fake's message and reasonCode are invented (the fixture says so).
* (e)'s rule itself is documented (SDK `WebAuthnMfaSettingsType.Enabled`, quoted).

## Questions (work left out, P-582)
* The staging proof of a full passkey sign-in (start, then finish, then refresh) on this head. It is the only test of finding 1 and the first two assumptions above.
* Review-stg2 finding 3 (the door's 502 before `settle`) is still open as a row candidate. It is not raised again here.

## Journey test
Not applicable to this change. No screen changes. A real passkey start or finish needs a Cognito pool, and none exists locally: the local port never takes these paths. So I give no journey score. The behaviour evidence is the suite and mutant runs above.

Reviewer: Changes 272ab2e69aeca86ccb56e6e1c4a17bd82516e211

Fresh reviewer: Changes 272ab2e69aeca86ccb56e6e1c4a17bd82516e211

## Round 2

**1 Important (open: waiting on the Lead), 0 Nit, 0 Pre-existing**

**Reviewed:**
* Diff only, `git diff 272ab2e69a..49385305a3`: 3 code and test files, plus this review file committed by the builder.
* Then `49385305a3..4ac6ab66c3`, which adds the breaker's round-4 text in `break-stg2.md` only: no code and no tests.

**Root `REVIEW.md` §6:** nothing outside this diff is raised. Scratch worktree at `49385305a3`; the branch was not modified.

### Round-1 findings
1. **Finding 1 (Important): the logging half is fixed, the other half is with the Lead.**
   * **Logging, fixed.** When `finish` gets a refusal, `cognito-passkey.ts:212-217` now logs `passkeys: Cognito refused the passkey answer (<ErrorName>; answered with the email|the pool username)`.
     * The error name passes through `nameOf`.
     * The second part is a fixed word chosen by `a.username.includes("@")`. The pool usernames here are not addresses, so that test is sound.
     * No value is logged. What the person sees does not change (`this.outcome(e)` as before).
   * **The fake.** `fake-cognito-passkey.ts:79,133,189` adds `emailInAnswer(false)`, which refuses the email at finish as a strict pool would.
     * The default stays permissive, and the fixture comment says it is not known which behaviour AWS has.
     * The test proves the log line in both behaviours. It does not, and cannot, prove which one AWS has.
   * **Evidence: the new case fails on the old code and passes now.**
     * At `49385305a3`: `npx tsx tests/check_pf4bp_passkey_port.ts` gives 71/0.
     * With `272ab2e69a`'s `cognito-passkey.ts` swapped in, the same command gives 70/1. The failing case is "fresh review fail→pass: a pool that refuses the email in the answer ...".
     * Also at `49385305a3`: `check_qa1060_passkey_decoy_shape` 15/0, `check_pf4bp_passkey_manage` 42/0, `check_pf4br_refresh` 76/0.
   * **Still open.** Under §5 this half is resolved only by the Lead's written choice (PR #6393, comment 7606687573), between:
     * accepting the email as a staging-proof item (option ii), or
     * looking up the pool username with AdminGetUser (option i).
   * **The builder's point on option i is sound.** To keep BR-5's equal round trips, AdminGetUser would have to run on every start, decoys included. Otherwise a real start makes one more provider call than a decoy, and `settle` hides that only while the call stays under `MIN_START_MS`.
2. **Nit 2 (the double SetUserMFAPreference): left as is, with a reason.** Accepted; this Nit does not block.
3. **Nit 3 (the `invalidDetail` comment): fixed.** `cognito-passkey.ts:95-97` now matches the code. It says a name made only of letters can pass.

### An observation, not a finding (outside this diff; CI's `types` job enforces it, §2)
`tsc -p api/tsconfig.check.json --noEmit` at `49385305a3` reports one error that is not on main's list:

```
tests/check_pf4bp_passkey_manage.ts(253,135): error TS2339: Property 'SoftwareTokenMfaSettings' does not exist on type 'Body'.
```

* This line came in with `07f20b3906`, which was in my round-1 scope. My round-1 typecheck ran at `50d633b2ba`, before that line existed, so I missed it.
* It is not on `product/tools/typecheck-known.txt`, so `ci`'s `types` job should fail on it until it is fixed.
* The fix is the same type widening the port test already uses: `(sets[0].body as { SoftwareTokenMfaSettings?: { Enabled?: boolean } })`.
* No other changed file has a type error.

### Verdict
After round 2 the only open item is finding 1's Lead decision, so by §6 the verdict is **Block** and the tech lead decides. What turns this into Approve:
* **The Lead's written choice of option ii**, accepting the email in the WEB_AUTHN answer as an item on the staging proof list. The refusal log line is now in place to show the result. That resolves finding 1 under §5, and with it I have no open Important on this head.
* **Or option i (AdminGetUser on every start, decoys included).** That is new code. It needs its own diff-only review, which is a third round and so needs a `Lead allows round 3:` line.

Either way, `ci` (including `types`, see the observation above) must be green for the merge itself.

Reviewer: Block 4ac6ab66c3f454eff95101e279834a71491e4fd1

Fresh reviewer: Block 4ac6ab66c3f454eff95101e279834a71491e4fd1

## Round 2 close

**0 Important open, 0 Nit, 0 Pre-existing**

**Reviewed:** `git diff 4ac6ab66c3..768660e225`. It holds the one-line cast in `tests/check_pf4bp_passkey_manage.ts:253` and my round-2 record, nothing else.

**Finding 1 is closed by the Lead's decision (REVIEW.md §5, resolved with a one-line reason):**
* **The decision.** "Use the email, no AdminGetUser. The staging walk after merge is the proof item."
  * The coordinator relayed it.
  * It was posted with the stack evidence in PR #6393, comment 7606838835 (11 Dec). That comment was posted from the builder's account; I did not see a Lead line first-hand.
* **The evidence, as I read it:**
  * `deploy/cdk/lib/service.ts:241` sets only `signInAliases: { email: true }`.
  * CDK turns that into UsernameAttributes `["email"]`.
  * The pool already takes the email with SECRET_HASH(email) at the start, which is the call staging accepts.
* **I accept that reason.**
  * The one unproven step is whether WEB_AUTHN's RespondToAuthChallenge takes the email.
  * If it does not, the refusal now names itself in the log ("answered with the email").
  * The comment lists that step and the other assumptions as staging proof owed.
* **A note for the Lead.** The line "Staging proof owed: passkey sign-in on staging.lab.expatready.com" is in that PR comment, not in the PR description (checked with `gh api .../pulls/6393`). Move it into the description if the Lead's "write it into the PR" means the body.

**The cast:**
* `(sets[0].body as { SoftwareTokenMfaSettings?: { Enabled?: boolean } })` only widens the type of the value being read. The check still asks for:
  * exactly two calls;
  * TOTP `{Enabled:true}` first;
  * WebAuthn `{Enabled:true}` second;
  * the person's own token on both.
* At `768660e225`, `npx tsx --tsconfig api/tsconfig.json tests/check_pf4bp_passkey_manage.ts` gives 42/0.
* `tsc -p api/tsconfig.check.json --noEmit` no longer reports `check_pf4bp_passkey_manage.ts`. The errors left are in the same untouched files as before.

No open Important remains on this head.

Reviewer: Approve 768660e2250d138104e0cb4a060c6d26895573eb

Fresh reviewer: Approve 768660e2250d138104e0cb4a060c6d26895573eb
