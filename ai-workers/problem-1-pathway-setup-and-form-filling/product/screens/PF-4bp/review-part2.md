# PF-4bp part 2 (R1.5 passkeys, QA-643): review, round 1

2 Important, 3 Nit, 0 Pre-existing

* **Reviewed:** `0cc640a9e2e4d251744b17cba3610dc7e3e95576` on branch `claude/cool-lovelace-zoxhgu`, the whole diff
  `git diff origin/main...0cc640a9e2` (merge-base `b386eedbbeb438efc9240aa1692a16de386fb8cd`, 16 files). Fresh, independent
  reviewer (P-303), no earlier round on this PR. Risky PR (sign-in, `deploy/cdk`, the config loader): REVIEW.md §5 applies.
* **Read:** the row (`task-spec.py PF-4bp`), concept r2.1 §5 and §7, P-934, the lead's brief for this PR, REVIEW.md and the 18
  judgement rules.
* **While this review ran**, two more commits landed on the branch (`a616bec183`, `42d6445718`). They are outside the
  reviewed SHA. From their messages they target I1 and I2. They are for round 2 (diff only, `git diff 0cc640a9e2..HEAD`) and
  are not judged here.

## What I ran (no AWS, no network, no paid call)
| Command | Result at 0cc640a9e2 |
|---|---|
| `cd studio/deploy/cdk && npm test` | **247 of 248, 1 fail**: `sign-in-task.test.ts:221` "the grant equals the admin commands the app imports" (I1) |
| `cd studio && npx tsx tests/check_pf4bp_passkey_port.ts` | 34 passed, 0 failed |
| `npx tsx tests/check_pf24_secrets.ts` (the reviewed tree, exported to the scratchpad) | **crashes**: `ConfigRefused … invalid: PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET` (I2) |
| Synth at the merge-base and at 0cc640a9e2 (default, `xr:domain=lab.expatready.com`, no-domain contexts), JSON compared | Only additions (see "The edge.test.ts re-pin") |

## Important

**I1. The CDK suite is red: the app now imports two Cognito commands the grant test does not know.** Bug class: *existing
check broken by the change*. `deploy/cdk/test/sign-in-task.test.ts:189` (`NO_IAM`), triggered by
`api/src/platform/identity/session/cognito-passkey.ts:30` (imports `StartWebAuthnRegistrationCommand`,
`CompleteWebAuthnRegistrationCommand`). The import-reader test sees the two commands and asks for
`cognito-idp:StartWebAuthnRegistration` and `cognito-idp:CompleteWebAuthnRegistration` in the task role's grant:
`+ ['cognito-idp:CompleteWebAuthnRegistration', 'cognito-idp:StartWebAuthnRegistration']`. `deploy-synth.yml` runs `npm test`
on this PR, because it touches `deploy/cdk/**`. So the brief's Done-when, "CDK assertion tests … pass", is not met at this SHA.
**Fix (root cause):** add both commands to `NO_IAM` and cite the reason. The installed SDK 3.1161.0 says, in
`dist-types/commands/StartWebAuthnRegistrationCommand.d.ts:31` and `CompleteWebAuthnRegistrationCommand.d.ts:29`: "Authorize this action with a signed-in user's
access token". `dist-es/auth/httpAuthSchemeProvider.js:190` lists them among the operations signed without IAM. Do not widen
the grant.

**I2. `tests/check_pf24_secrets.ts` crashes, because its generated secret set lacks the new secret setting.** Bug class:
*existing check broken by the change*. `api/src/platform/config/settings.ts:53` adds the secret setting
`PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`. The scrub check copies every secret setting into `process.env` from its own set.
Without the new pair it sets the value `"undefined"`, which the new rule refuses: `invalid: [{ name:
'PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET', … }]`. That ends the run at `check_pf24_secrets.ts:135`. **Fix (root cause):** give
the check's generated set valid values for `PLATFORM_COGNITO_PASSKEY_CLIENT_ID` and `…_SECRET`, as FO-7c, FO-6v and R1.43 did
for theirs. Then rerun the related checks that read `SETTINGS` (`check_pf24w_environment.ts` passes on the same code).

## Nit
**N1. Wrong role named in the re-pin note.** Bug class: *stale comment*. `deploy/cdk/test/edge.test.ts:195` says the new
secret comes "with its task-role read". The synthesized templates put the read (`secretsmanager:GetSecretValue`,
`DescribeSecret` on the new secret) in `AppTaskExecutionRoleDefaultPolicy…`, the execution role. No task-role policy changed.
Fix: say "execution-role read".

**N2. The runbook's rotation line contradicts the installed SDK.** Bug class: *stale doc claim*.
`deploy/RUNBOOK-secrets.md:17` says "Cognito has no second secret per client, so a new secret is a new client". The installed
3.1161.0 has `AddUserPoolClientSecretCommand`, `ListUserPoolClientSecretsCommand` and `DeleteUserPoolClientSecretCommand`
("Supports up to 2 active secrets per app client for zero-downtime credential rotation"). Fix: describe rotation as add a
second secret, update `xr/<stage>/…`, redeploy, delete the old one. Or mark the line "to confirm at the staging proof".

**N3. The secret's own description is now untrue for this one secret.** Bug class: *stale comment*.
`deploy/cdk/lib/service.ts:164` (the `secret()` description, now also on `xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`)
says "Created holding a JSON placeholder, which every loader rule refuses". The loader now reads this secret's placeholder as
unset (`settings.ts:181`, `isPlaceholder`). Fix: "…which every loader rule refuses, except the Passkey client's secret, read
as unset". Changing it re-pins the hashes, so it can wait for the next CDK change.

## Checked and sound
* **The edge.test.ts hash re-pin hides nothing else.** I synthesized all 12 stacks in three contexts at the merge-base and at
  0cc640a9e2. Only the four home stacks changed (`xr-staging`, `xr-production`, in default and lab domain mode; no-domain
  production too, because only staging takes the no-domain context). After removing exactly these, every stack was identical
  to the merge-base (12 of 12): the two `…Passkey` clients, the new secret, the service's
  `PLATFORM_COGNITO_PASSKEY_CLIENT_ID` env, the secret reference, and the one execution-role statement on that secret. The
  copies and no-domain staging did not move. `f3.xr-staging` unchanged is consistent with that.
* **The CDK rules and their fail tests** (`service-checks.ts:251-330`, `passkey-client.test.ts`). Each fail case is caught by
  the rule it names:
  * USER_AUTH on the App client: the existing flows rule.
  * A Passkey client without a secret: it counts as a second public client, "2 app clients, not its own one".
  * A missing client: "0 Passkey clients, not one".
  * Extra flows, a 3-minute challenge, LEGACY existence errors: each its own line.
  * The env pointed at own-staff's client: the same fixed rule.
  * The secret pointed at Stripe's or missing: the same fixed rule.
  * A Passkey client on the clients' pool, or on a no-domain stack: its own line.

  A secret on the App client would also be caught: it is reclassified as Passkey, which leaves 0 public clients and fails the
  flows rule.
* **Relying party and QA-643.** `staging.lab.expatready.com` covers `app.staging.lab.expatready.com`. The test pins
  `MULTI_FACTOR_WITH_USER_VERIFICATION` and user verification `required` on both staff pools in staging's deploy context.
* **The Passkey client is not a way around our door.** It takes `ALLOW_USER_AUTH`, which the SDK model says "covers
  username-password, SRP, passwordless, and passkey". That is safe only because every call needs SECRET_HASH. The App client
  keeps `ALLOW_ADMIN_USER_PASSWORD_AUTH` and refresh only. The adapter never answers a non-WEB_AUTHN challenge
  (`cognito-passkey.ts:129`).
* **SECRET_HASH** = Base64(HMAC-SHA256(key = client secret, message = username + client id)) (`cognito-passkey.ts:86`). This
  is AWS's published formula and matches the SDK model's "Add a SECRET_HASH parameter if your app client has a client secret"
  (`models_0.d.ts:1443`).
* **The API shapes match the SDK models:** AuthFlow `USER_AUTH` with `USERNAME`, `PREFERRED_CHALLENGE`, `SECRET_HASH`
  (`models_0.d.ts:1448-1460`), and the WEB_AUTHN response `{USERNAME, CREDENTIAL: "[AuthenticationResponseJSON]"}`
  (`:2212-2218`). `ChallengeParameters.USERNAME` and `CREDENTIAL_REQUEST_OPTIONS` are not in the SDK text. The adapter says so
  and fails closed (502) if they are absent (Q2).
* **The loader's placeholder rule** (`settings.ts:137-141, 181`). A real secret can never be read as the placeholder: the
  value rule `^[A-Za-z0-9+/=_-]{16,512}$` cannot start with `{`, and the test only treats `{…"placeholder":"supplied at
  deploy"…}` as unset. Every other JSON is refused, never read. The placeholder cannot leak: it is never stored, and its shape
  matches the stack's `secretStringTemplate`, which I checked in the template. The test applies to this one setting only.
  * A secret without an id stops start-up.
  * The id equal to the App client's is refused.
  * The id alone, with the secret still the placeholder, starts with passkeys off. The template gives exactly that until the
    runbook step.
* **WebAuthn check** (`webauthn.ts`, local stand-in only). I could not reach w3.org, so this is reasoned from WebAuthn L3
  §7.1, §7.2 and §6.1 as I know them.
  * Covered: client data type, challenge (constant time), exact origin, crossOrigin refused; rpIdHash; UP and UV required;
    attestation `none` with an empty attStmt; the credential id in authData equal to the one named, and never registered to
    anyone else.
  * Keys and signature: ES256 P-256 and RS256 of 2048 bits or more. The signature is over authData ‖ SHA-256(clientDataJSON),
    DER ECDSA, Node's default. The sign-count clone rule is right. The userHandle is checked when present.
  * Not checked (optional in L3, acceptable for a stand-in): BE/BS consistency, and the AT flag absent in assertions.
  * CBOR is safe: bounded lengths (`need` before every read), no 64-bit or indefinite lengths, no floats or tags, depth 6,
    duplicate keys refused, trailing bytes refused. Each array or map item eats at least one byte, so a huge count ends at
    "cut short".
* **The row's fail test proves what it says.** In `passkey-port.contract.ts:72-73` only the rpId differs and the signature is
  valid, so only the rpIdHash check can refuse it. Registration is the same. The Cognito run maps the fake's
  `WebAuthnRelyingPartyMismatchException` to `refused` (concept §7 M4's recorded answer).
* **The split is acceptable for the brief.** Nothing provides `PASSKEY_PORT` and no route uses it (grep of `api/src`,
  `web/src`, `ports`, `tools`), so nothing is reachable without the doors. The deployed Passkey client needs a secret that
  only Cognito and, after the runbook step, the service hold.
* **Judgement rules:**
  * 12: every file belongs to the row.
  * 80: no new account, key or paid plan. The secret is created empty, and the founder supplies it from the existing pool.
  * 92: sources are named, and the unverified points are labelled.
  * Rule 4 of AGENTS.md (no unsourced values): the immigration values do not apply here, and no personal names appear.

## Journey score
Not applicable (n/a, not scored). This PR has no person-facing page or route. The browser Done-when (virtual authenticator,
register, sign out, sign in, another site's passkey refused in our words, QA-643 re-tested) is part 3's, and its reviewer
scores it there.

## Questions (left-out work, for the Lead's X-rows or register, P-582)
* **Q1.** The doors are deliberately out of this PR and named in `passkey.ts:13-15`:
  * BR-2: limits, the sealed attempt, one session, the audit line, the refresh cookie naming its client, and refresh with
    SECRET_HASH.
  * BR-3: step-up before adding.
  * BR-4: the passkey MFA switch and older passkeys deleted after a reset.
  * BR-5: decoy options and the same answer for every email.
  * BR-6: the audit lines.
  * The guard accepting both client ids (§5).
* **Q2.** For the staging proof (the adapter and fake already say "not verified"):
  * The `ChallengeParameters` names (`USERNAME`, `CREDENTIAL_REQUEST_OPTIONS`).
  * Whether the respond SECRET_HASH uses the pool username.
  * What a passkey-less person is offered.
  * Whether `StartWebAuthnRegistration` accepts an access token issued to the App client, which has no `ALLOW_USER_AUTH`.
* **Q3.** `own-staff` also gets a Passkey client with a secret (`service.ts:229`), but no service names it or holds its
  secret. Is that intended now (concept §5 speaks of "the staff pool"), or should it wait for the system console's row?

Verdict: Changes 0cc640a9e2e4d251744b17cba3610dc7e3e95576

## Round 2 (diff only)

0 Important, 1 Nit, 0 Pre-existing

* **Reviewed:** `git diff 0cc640a9e2..1c3cd0b7e4907248c4ba7e7a73d89d2a7943d84a` only (commits `a616bec183`, `42d6445718`,
  `3db6ca7d46`, `1c3cd0b7e4`; 13 files). Nothing outside that diff is raised (P-277).
* **Ran** (from `studio/`, no AWS, no network, no paid call, live AI off):
  * `(cd deploy/cdk && npm test)`: 250 of 250 pass.
  * `tsx --tsconfig api/tsconfig.json tests/check_pf4bp_passkey_port.ts`: 38 passed, 0 failed.
  * `tsx --tsconfig api/tsconfig.json tests/check_pf24_secrets.ts`: 84 passed, 0 failed.
* **Fails without the fix:** I undid each fix in the working tree, ran its test, then restored the file with `git checkout`.
  The tree is clean afterwards.

| Finding | Fixed at the root? | Test fails without the fix? |
|---|---|---|
| **I1** (round 1 Important; NO_IAM is the list of commands that need no IAM grant) | Yes. `sign-in-task.test.ts:189-191`: both commands join `NO_IAM` and cite the SDK's "Authorize this action with a signed-in user's access token". The grant is not widened. | Yes. Taking them out of `NO_IAM` turns `sign-in-task.test.ts` "the grant equals the admin commands the app imports" red. |
| **I2** (round 1 Important) | Yes. `check_pf24_secrets.ts:34-35,136`: valid `…PASSKEY_CLIENT_ID` and `…_SECRET` join the generated set, and the id is set as the secret's pair, as R1.43 did. | Yes. Deleting the three lines brings back `ConfigRefused … PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET is set but not valid`. |
| **N1** (round 1 Nit) | Yes. `edge.test.ts:195` now says "execution-role read". | n/a (comment) |
| **N2** (round 1 Nit) | Yes. `RUNBOOK-secrets.md:17`: rotation uses `AddUserPoolClientSecret`, marked Unconfirmed until the staging proof, and is a founder's step. | n/a (doc) |
| **N3** (round 1 Nit) | Accepted as a comment. `service.ts:162-163` names the exception and keeps the description text, so no stack re-stamps (round 1 allowed this). | n/a |
| **M1** (breaker Major) | Yes for every path the stack can take. `service-checks.ts:283-293` walks all of `Resources` and `Outputs`, and any `Fn::GetAtt` on a `UserPoolClient` for anything but `ClientId` is a finding. CDK's own route, `userPoolClientSecret`, is not a `UserPoolClient` GetAtt: in aws-cdk-lib 2.278.0 it adds a `Custom::DescribeCognitoUserPoolClient` resource, and `typeFindings`' estate allow-list (`checks.ts:568`) already refuses that type. The real template passes. One remaining route is N4 below. | Yes. Disabling the walk turns `passkey-client.test.ts` "fail (break M1)" red. It plants the secret in the setting, in another variable, in an Output, and nested in `Fn::Join`. |
| **m1** (breaker Minor) | Yes. `webauthn.ts:93` `asKey` turns node's throw into `no("public key invalid")`, for both EC and RSA. | Yes. With plain `createPublicKey` in the EC branch: `threw TypeError: Invalid JWK EC key`. |
| **m2** (breaker Minor) | Yes. `webauthn.ts:106-107` takes the exponent 65537 (`01 00 01`) only, so e = 1, 3, even, empty or oversized exponents are all refused. The modulus check still applies. | Yes. Removing the line gives `["accepted","accepted"]` for e = 1 and e = 3. |
| **m3** (breaker Minor) | Yes. `cognito-passkey.ts:50-51` moves `PasswordResetRequiredException` and `UserNotConfirmedException` from KNOWN (a 502) to REFUSED (`{ok:false}`), the same answer as an unknown email. The fake gets `failNext` for this. | Yes. Moving them back gives `threw 502` twice. |
| **m4** (breaker Minor) | Yes. `service-checks.ts:278-281` requires `PLATFORM_COGNITO_CLIENT_ID` to be exactly `{Ref: <staff pool's App client>}`, the client with no secret. | Yes. Disabling the rule turns "fail (break m4)" red. |

The breaker's nits n1–n9 were "no action needed". They are untouched and not raised.

**Nothing new broken.**
* The `KNOWN` set lost only the two names that moved to `REFUSED`. `KNOWN` spreads `REFUSED`, so the two names are still known
  and their warn line is unchanged.
* `asKey` wraps only `createPublicKey`, so the RSA length check still runs.
* `failNext` is a test-fixture hook only.
* The M1 walk passes on every real template in the 250-test run.
* No template text changed, so no hash moved: `edge.test.ts` has only the comment edit.

### Nit
**N4. The M1 walk does not read `Fn::Sub`.** Bug class: *check incomplete* (a symptom fix of M1's general shape, not of its
named cases). `deploy/cdk/lib/service-checks.ts:288-291` only inspects `Fn::GetAtt`. So
`{"Fn::Sub": "${<Passkey client>.ClientSecret}"}` in an environment value or an Output would pass `poolFindings`. Nothing
writes that today, and CDK's own secret route is caught by `typeFindings`, so this is not a blocker. Fix: when a `Fn::Sub`
string (or the first item of its array form) holds `${<client id>.<attr>}` with `attr` other than `ClientId`, it is a
finding, with one more planted case in the M1 test.

### Journey score
Not applicable (n/a, not scored), as in round 1. This PR has no person-facing page or route.

Verdict: Approve 1c3cd0b7e4907248c4ba7e7a73d89d2a7943d84a

## Round 3 (diff only, `1c3cd0b7e4..2c97f9da5fac6bfc63b8b8a61e9b8bdfbfe8a4dc`, one commit)

Reviewer (did not build this), 7 Dec 2026. This is a push after round 2's Approve, so it is a diff-only round (P-293). No
`Lead allows round 3:` line is on file; the caller asked for this round, so the verdict is also given on a `Fresh reviewer:`
line (REVIEW.md §6) for the tech lead to take or leave. Only the diff was read. Suites, run from `prototype/studio`:
`deploy/cdk` `npm test` **250 / 0**; `tests/check_pf4bp_passkey_port.ts` **39 / 0**. No deploy, no AWS, no paid call.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

| Earlier finding | Fixed at the root? | Does the new test fail without the fix? |
|---|---|---|
| **N4 / breaker M1** (Fn::Sub) | Yes. `service-checks.ts:291-294` reads the `Fn::Sub` string in both forms (a string, or the first item of `[string, vars]`) for `${<client id>.<attr>}`, with `attr` other than `ClientId`. CloudFormation logical ids are alphanumeric, so the regex's id class is exact. `${!Literal}` escapes do not match, which is correct. The variable map in the array form is still walked, so a `GetAtt` placed there is caught by the existing rule. The walk now covers the whole template (`walk(t, "Template")`), not only Resources and Outputs. This only widens the check, and the real template still has no M1 finding. | Yes. Deleting the three Fn::Sub lines turns `passkey-client.test.ts` "fail (break M1)" red (249 / 1). The negative cases (`${Other.ClientSecret}`, `${AWS::Region}`, plain text) guard against false findings. The whole-template widening has no test of its own: reverting it to Resources + Outputs keeps 250 / 0. That is harmless, because it only adds coverage. |
| **breaker m2** (weak modulus) | Yes. `webauthn.ts:111-117` checks n on its raw bytes. It must be 2048 to 4096 bits, odd, and not a probable prime (`checkPrimeSync`), and its leading byte must not be 0. The bit count is `len*8 - clz32(n[0]) + 24`, the true bit length once a leading zero is refused. | Yes for each rule on its own. Without the prime test: `prime: "accepted"`. Without the odd test: `even: "accepted"`. Without the 4096 cap: `huge: "accepted"`. Each run gives 38 / 1, and the file was restored with `git checkout`. |

**Would a real authenticator's key be refused?** No. I generated 5 keys each at 2048, 3072 and 4096 bits
(`generateKeyPairSync`, e = 65537) and all 15 were accepted. A real RSA modulus always has its top bit set (exact length) and is
odd. It is the product of two primes, so `checkPrimeSync` returns false. The leading-zero refusal matches RFC 8230 §4 ("MUST
utilize the minimum number of octets"). A spec-conformant authenticator never sends that form. The exponent check from round 2
already refuses `00 01 00 01` the same way, so both checks fail closed in the same manner. No test covers the leading-zero
refusal. It is a one-line rule, so this is not a finding.

**Cost of `checkPrimeSync`.** I measured this on node v22.23.5. A real (composite) modulus costs one Miller–Rabin round. The
whole `coseKey` takes about 2–3 ms at 2048 bits, 5–6 ms at 3072 and 13–15 ms at 4096. A hostile **prime** 4096-bit n runs every
round and blocks the event loop for about **1.6–1.7 s**. Passing `{ checks: 1 }` does not shorten this (1.685 s; OpenSSL 3 picks
its own round count). The exposure is small. The person must be signed in (`passkey.ts:79-85`). Each challenge allows one try.
Only the local stand-in (`LocalPasskeys`) runs this code, while Cognito checks WebAuthn itself. The HTTP door with its limits
is still to come (PR 2).

### Nit
**N5. A hostile prime modulus can block the event loop for about 1.6 s per registration attempt.** Bug class: *unbounded
synchronous work on input*. `api/src/platform/identity/session/webauthn.ts:116` calls `checkPrimeSync`. Fix (choose one):
- call async `checkPrime` from `registerFinish`, which is already async, so the work runs on the thread pool;
- or name the cost in the outstanding-part list, so that PR 2's per-person registration limit covers it.

Not a blocker: the code is the local stand-in only, the caller must be signed in, and each challenge allows one try.

**Anything new broken:** nothing found. `asKey` still builds the key from the same `b(-1)`/`b(-2)` fields, after the new checks.
The old `modulusLength` check is replaced by the byte-level count, which gives the same answer once a leading zero is refused.
No template text changed in the diff, so no hash moved.

### Journey score
Not applicable (n/a, not scored), as in rounds 1 and 2. This PR has no person-facing page or route.

Verdict: Approve 2c97f9da5fac6bfc63b8b8a61e9b8bdfbfe8a4dc

Fresh reviewer: Approve 2c97f9da5fac6bfc63b8b8a61e9b8bdfbfe8a4dc
