# PF-4bp part 2 (R1.5 passkeys) — break report, PasskeyPort, settings and the Passkey-client checks

Breaker, 7 Dec 2026, commit 0cc640a9e2e4d251744b17cba3610dc7e3e95576 (branch claude/cool-lovelace-zoxhgu). No screen and no
HTTP door in this PR (concept §5: the doors are PR 2's other half), so the code was attacked directly with throw-away scripts
(`npx tsx` from `studio/`, `node` from `studio/deploy/cdk/`), made-up keys only, no AWS, no network. Baseline: 
`tests/check_pf4bp_passkey_port.ts` 34 passed / 0 failed; `deploy/cdk/test/passkey-client.test.ts` 8 / 0. Scripts: the
scratchpad's `breaker/w1.mts` `w2.mts` `w3.mts` (WebAuthn), `c1.mts` (Cognito), `s1.mts` (settings), `k1.mts` (CDK).

## Findings

**M1 (Major): the Passkey client's secret can be put in a plain value of the template and every check passes.**
`poolFindings` reads the service's `PLATFORM_COGNITO_PASSKEY_CLIENT_ID` through `refId` (`deploy/cdk/lib/service-checks.ts:17`,
`:276-277`), which keeps the resource id of a `Fn::GetAtt` and drops the attribute. On a copy of the staging-context template:
`svc.Environment["PLATFORM_COGNITO_PASSKEY_CLIENT_ID"].Value = {"Fn::GetAtt":[<staff Passkey client>,"ClientSecret"]}` →
poolFindings, taskSettingFindings, secretReadFindings, signInTaskFindings, exposureFindings, roleFindings, bypassFindings and
typeFindings all return []. Same result for the secret under `PLATFORM_COGNITO_CLIENT_ID`, under any other variable name
(`XR_PK`), or as a stack `Outputs` value. `AWS::Cognito::UserPoolClient` returns `ClientSecret` through GetAtt, and the value
would sit in plain text in the task definition (or in DescribeStacks for an Output), readable by anyone with those read
rights, who could then compute SECRET_HASH and sign anyone with a passkey in at Cognito, around our door. That is the
reason the second client has a secret (concept §5 question 1). The `CREDENTIAL` pattern (`service-checks.ts:24`) does not
match it. Expected: any `Fn::GetAtt [*, "ClientSecret"]` anywhere in the template is a finding, and the passkey id is
`{Ref: <Passkey client>}` exactly. Repro: `k1.mts` cases "PASSKEY_CLIENT_ID -> GetAtt Passkey ClientSecret", "an extra env
var", "Output of the passkey ClientSecret".

**m1 (Minor): a bad EC public key escapes `LocalPasskeys.registerFinish` as a TypeError, not a refusal (a 500 at the door).**
`coseKey` (`api/src/platform/identity/session/webauthn.ts:100`) calls `createPublicKey` on the COSE x/y without a try;
a point not on P-256 throws `TypeError: Invalid JWK EC key`, which `passkey.ts:244` re-throws. Repro: a registration whose
COSE map is `{1:2, 3:-7, -1:1, -2:<32 random bytes>, -3:<32 random bytes>}` (or both all-zero), every other field correct →
`THREW TypeError`. Expected `{ok:false, why:"refused"}`. The RSA branch (`:103`) has the same shape, but the cases tried
(empty n, 1-byte n) were refused. Local stand-in only (never in test or production).

**m2 (Minor): an RS256 key with public exponent e = 1 is accepted, and then anyone can sign in with it without the device.**
`coseKey` checks only the modulus length (`webauthn.ts:103-104`), never e. Repro (`w2.mts`, last block): register a passkey
for a person whose COSE key is a real 2048-bit n with `-2: h'01'` → `{ok:true}`; then, knowing only the credential id
(which `start` puts in `allowCredentials`), send `signature = 0x00 01 FF…FF 00 || DigestInfo(SHA-256(authData ||
SHA-256(clientDataJSON)))` with no private key → `finish` answers `{ok:true, username:"carol"}`. Needs the person (or a
broken or hostile authenticator) to register such a key; then the passkey has no secret in it. Expected: refuse e < 65537,
an even e and an even n. Also accepted, lower risk: an empty e, an even random 2048-bit "modulus", a 600-byte e, a
16384-bit n.

**m3 (Minor): `CognitoPasskeys.start` tells some existing people apart from unknown emails.** For a person in
`PasswordResetRequiredException` or `UserNotConfirmedException` it throws 502 (`cognito-passkey.ts:79-80`, via
`mapProviderError`); an unknown email answers `{ok:false}`, which the door will turn into decoy options (concept BR-5). So the
door's answer would show which emails are staff accounts in those states. Repro: `c1.mts` "start(person)
PasswordResetRequired" → 502, "start(person) UserNotFound" → `{ok:false}`. Whether a real pool sends these errors with
PreventUserExistenceErrors on is not known (fake not captured from a live pool); add it to the staging proof list, or answer
`{ok:false}` for both.

**m4 (Minor): `PLATFORM_COGNITO_CLIENT_ID` pointed at the Passkey client is not a template finding.** Repro: `k1.mts`
"COGNITO_CLIENT_ID (App) -> Passkey client" → all checks []. The loader then refuses to start (passkey id = app id,
`settings.ts:201`), so it shows up as an outage at deploy rather than a check failure. Expected: poolFindings pins
`PLATFORM_COGNITO_CLIENT_ID` to the staff pool's secretless client, as it pins the passkey id.

Nits (no action needed for this PR):
* n1 `clientData` (`webauthn.ts:75`) refuses only `crossOrigin === true`: `"true"` (a string) and a `topOrigin` from another
  site with no crossOrigin are accepted.
* n2 ECDSA high-S: `n − s` of a good signature is accepted (`w2.mts` "high-S variant"). No replay follows (the challenge can
  be used once only); WebAuthn does not require low-S.
* n3 With the ED flag set, the bytes after the COSE key or the sign count are never parsed (`webauthn.ts:82,88`): `ED` +
  `ff ff 00` registers.
* n4 CBOR duplicate keys are found only for integer and text keys (`webauthn.ts:44`, `Map.has` by identity): two equal byte-string
  keys, or a map used as a key, decode.
* n5 A credential id written as non-canonical base64url (last character's spare bits set) registers and is stored in its
  canonical form.
* n6 Cognito `finish`/`registerFinish` take a credential sent as a JSON *string* and pass it on double-encoded; `ExpiresIn` has no upper bound.
* n7 Settings: a passkey client id equal to the app client id in another letter case, or equal to
  `PLATFORM_SYSTEM_COGNITO_CLIENT_ID`, loads. `{"placeholder":"supplied at deploy","secret":"<real>"}` reads as unset
  (it fails closed: 503).
* n8 CDK: `AllowedOAuthFlowsUserPoolClient: "true"` (a string, which CloudFormation accepts) on the Passkey client, and
  `GenerateSecret: "true"` (a string) on the App client, pass (`=== true`, `service-checks.ts:269,286,325`).
* n9 `LocalPasskeys` takes an IP origin (rpId `127.0.0.1`), which browsers refuse as a relying party id (matters for PR 3's lanes).

## What held
* WebAuthn, registration: another relying party; a missing, other, trailing-slash or upper-case origin; a wrong or padded
  challenge; type `webauthn.get`; UP off; UV off; AT off; attestation other than none or with a statement; credential id
  length 15, past the end, or 2000 characters; id ≠ rawId; Ed25519, P-384, kty/alg mismatch, RSA 1024 (also padded to 256
  bytes); trailing bytes without ED; 10 MB, `+`/`/` or length%4=1 base64url; non-object credential, response or client data;
  `__proto__`-shaped credential and client data JSON. Each was refused.
* WebAuthn, sign-in: replay of a captured assertion into a new session; a second use of a session; another username on a
  session; Bob's credential in Alice's session; Bob's or an empty userHandle; UV or UP off; a cloned key (same count); a
  rolled-back count; a flipped signature byte; another RP or origin; expiry at 5 minutes; null, string, number or array
  credentials. Each was refused, and none threw anything but WebAuthnRefused.
* CBOR bombs: 100 000 levels of nesting, arrays and byte strings declaring 2^32−1 items, break bytes, info 28. All refused in
  0 ms; 8 192 nested arrays decoded in 47 ms.
* Registering a credential id that belongs to someone else is refused (`passkey.ts:241`).
* Cognito: no path ever sends PASSWORD or answers a PASSWORD, SELECT_CHALLENGE or SOFTWARE_TOKEN_MFA challenge (only
  AdminInitiateAuth, AdminRespondToAuthChallenge, Start/CompleteWebAuthnRegistration). Tokens with no challenge, a missing
  Session, options that are not JSON, an array or have no challenge, an empty or non-JSON body, a second challenge after
  WEB_AUTHN, and an empty AccessToken are each a 502 and never success. Refusals and expiry map correctly. The warn lines
  name the operation and the error name only: no client secret, session, credential or email, even when Cognito echoes them
  in `message`.
* Settings: a 15-character secret, a newline inside it, a JSON array or `null` are refused. The id equal to the app id
  (after trim) is refused. The secret is removed from `process.env`.
* CDK: SRP or duplicate flows on the Passkey client, `Fn::If` flows, OAuth (boolean), a third client (with or without a
  secret), swapping the secret between the two clients, the passkey id set to the App client, the secret as a plain
  environment value (with or without its Secrets entry), a `:json-key::` ValueFrom, a missing own-staff Passkey client,
  another RP, a pool named as a string, and an extra Cognito grant on the task role. Each was caught.

Verdict: Changes 0cc640a9e2e4d251744b17cba3610dc7e3e95576

## Re-check (head 1c3cd0b7e4907248c4ba7e7a73d89d2a7943d84a)

Breaker, 7 Dec 2026, fixes in `0cc640a9e2..1c3cd0b7e4` (mainly 3db6ca7d46). Suites: `deploy/cdk` `npm test` 250 / 0;
`tests/check_pf4bp_passkey_port.ts` 38 / 0. Scratchpad scripts: `breaker/k2.mts` (CDK), `w4.mts`, `w5.mts` (WebAuthn). No AWS, no network.

* **M1 (Major) — still open, another spelling gets past.** The walk (`deploy/cdk/lib/service-checks.ts:285-293`) looks only
  at `Fn::GetAtt` objects. `Fn::Sub` reads attributes inside its string: `{"Fn::Sub": "${<staff Passkey client>.ClientSecret}"}`
  as a service setting, in the array form `["x-${<client>.ClientSecret}", {}]`, or as a stack Output → every check returns
  nothing new (`k2.mts` "Fn::Sub …", three cases). CloudFormation resolves `${Resource.Attribute}` in Fn::Sub, so the secret sits
  in plain text in the task definition or DescribeStacks. Expected: a `Fn::Sub` string (either form) naming
  `<any client id>.<anything but ClientId>` is a finding. Caught now: GetAtt as an array or the string `"X.ClientSecret"`, nested in
  Fn::If, Fn::Select, Fn::Base64 or Fn::Join, an attribute given by Ref, in Metadata, in an SSM String parameter; CDK's
  `userPoolClientSecret` custom resource (`Custom::DescribeCognitoUserPoolClient`) is caught as "not an estate type".
* **m1 (Minor) — fixed.** All-zero, random and out-of-field EC points are `WebAuthnRefused: public key invalid`
  (`webauthn.ts:93,103`). A good point with an extra `-4` (private d) is accepted (harmless). Compressed or 33-byte coordinates,
  Ed25519, text `kty`, kty/alg mismatch, PS256 and a plain object are refused.
* **m2 (Minor) — e fixed; a weak modulus still gets in.** e = 1, 3, `00 01 00 01`, `01 00 01 00` and a CBOR integer 65537 are
  refused (`webauthn.ts:108`; the leading-zero form is refused too, which fails closed). But n is still only length-checked:
  a 2048-bit **prime** n with e = 65537 registers, and anyone who knows it computes d = e⁻¹ mod (n − 1) and signs without the device
  (`w5.mts`: forged RS256 signature → `verify` true). An even n and a 16 384-bit n also register (the forged signature over
  n = 2q came back false). Same threat model as before (a person or a hostile authenticator registers the weak key); local stand-in only.
  Expected: refuse an even n and a probable-prime n (`crypto.checkPrimeSync`), and cap the size (e.g. 4096 bits).
* **m3 (Minor) — fixed.** `PasswordResetRequiredException` and `UserNotConfirmedException` answer `{ok:false}` like an unknown
  email (`cognito-passkey.ts:50`). A disabled person comes as `NotAuthorizedException` (already refused). Other account-state
  names Cognito might send for `USER_AUTH` cannot be checked without a live pool; keep it on the staging proof list.
* **m4 (Minor) — fixed.** `PLATFORM_COGNITO_CLIENT_ID` pointed at the Passkey client, at the own-staff App client, given as
  `GetAtt … ClientId`, removed, or named twice is caught; the Passkey id named twice is caught too. The GetAtt-ClientId form is
  also refused, which is stricter than needed but fails closed.
* Nits n1–n9: not part of this round's fixes and unchanged; none is raised to a finding.

Held: every case above marked "caught", "refused" or "fixed"; both suites green; the real staging template has no new finding.

Verdict: Changes 1c3cd0b7e4907248c4ba7e7a73d89d2a7943d84a (M1 by Fn::Sub; m2's weak modulus is Minor)

## Re-check 2 (head 2c97f9da5fac6bfc63b8b8a61e9b8bdfbfe8a4dc)

Breaker, 7 Dec 2026, fixes in `1c3cd0b7e4..2c97f9da5f`. Suites: `deploy/cdk` `npm test` 250 / 0 on four of five runs (one run
showed 1 fail and did not repeat in three more; not traced to this change); `tests/check_pf4bp_passkey_port.ts` 39 / 0.
Scratchpad: `breaker/k2.mts`, `k3.mts` (CDK), `w4.mts`, `w5.mts`, `w6.mts` (WebAuthn). No AWS, no network, no deploy.

* **M1 (Major): fixed.** `Fn::Sub` reading `${<staff Passkey client>.ClientSecret}` as a string, in the array form, in an
  Output, a Parameters default, a Condition, or through the variable map (a GetAtt or a nested Sub) is caught
  (`deploy/cdk/lib/service-checks.ts:291-294`; the walk now covers the whole template, `:297`). `${X.Name}` (any attribute but
  ClientId) is caught; `${X.ClientId}` and the escaped literal `${!X.ClientSecret}` pass, which is correct.
  Not caught, and not a leak: spaces, a tab or a newline inside `${ … }` or around the dot, and a logical id with `_ - .` or a
  space. CloudFormation refuses a Sub variable name with whitespace and a logical id that is not alphanumeric, so these
  templates fail at deploy instead of leaking (recalled from CloudFormation's rules: unconfirmed, because no AWS call was made).
  `Fn::ImportValue` of another stack's export passes here; the export would sit in that stack's Outputs, which the same walk checks.
* **m2 (Minor): prime, even and over-size are fixed; a weak product of primes still gets in.** A prime n, an even n,
  4097+ bits, under 2048 bits and a leading zero byte are refused (`webauthn.ts:111-116`). Real 2048 and 4096-bit keys are accepted.
  But n = 3·q, n = p·q with a 20-bit p, n = p², n = p³ and n = p·q with q the next prime after p (Fermat-factorable)
  all register, and a signature forged from the factors verifies (`w6.mts`: `true` for all five). No public-key check can
  rule out every weak modulus, and someone who registers a weak key could just as well publish a strong private key, so this
  stays Minor. A later row could add trial division by small primes (catches the first two). Local stand-in only; Cognito does its own check.
* **m5 (Minor, new): a 4096-bit prime n blocks the process for about 1.6 s.** `checkPrimeSync` on a 4096-bit prime takes
  about 1 644 ms per call (`w6.mts`); a 4096-bit product takes about 13 ms. It runs synchronously in `registerFinish`
  (`passkey.ts:85`) after the challenge check. Each try needs a signed-in person and an open challenge (one try per challenge,
  `passkey.ts:83`). This is the stand-in only, and there is no route yet. Expected for a later row: check size and evenness first (already done),
  then trial division, and pass `{ checks: <small number> }`, or use the async `checkPrime`.
* Unchanged from Re-check 1 and still held: m1, m3, m4, every GetAtt spelling in `k2.mts` (19 cases caught), the real
  staging template (no M1 finding). Nits n1–n9 unchanged.

Held: everything above marked caught, refused, fixed or held. Both suites are green.

Verdict: Approve 2c97f9da5fac6bfc63b8b8a61e9b8bdfbfe8a4dc (no Major open; m2 residue and m5 are Minor, for a later row)
