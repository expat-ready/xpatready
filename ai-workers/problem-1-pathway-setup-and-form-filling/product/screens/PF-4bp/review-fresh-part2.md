# PF-4bp part 2 (R1.5 passkeys), PR 1 of 2: fresh whole-head review (REVIEW.md §6)

Fresh reviewer, 7 Dec 2026. Head `2e06141ca86579f0bd08c82b4c66ef294dedc827`, base `b386eedbbeb438efc9240aa1692a16de386fb8cd`
(merge-base with origin/main). Whole change read (`git diff b386eedbb..2e06141ca8`). I formed this view before reading
`review-part2.md` and `break-part2.md`. Risky PR (sign-in, REVIEW.md §5).

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

## What was run (no deploy, no AWS call, no paid call, live AI off)
From `prototype/studio`:
* `(cd deploy/cdk && npm test)`: 250 pass, 0 fail (`passkey-client.test.ts`: 3 pass tests on the real templates, 7 fail tests on broken copies).
* `node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_pf4bp_passkey_port.ts`: 39 passed, 0 failed (the contract on `LocalPasskeys` and `CognitoPasskeys`).
* `… tests/check_pf24_secrets.ts`: 84 passed, 0 failed. `… tests/check_pf4bs_sign_in.ts`: 96 passed, 0 failed.

## Done when: proved?
* **CDK assertion tests, a pass and a fail each:** yes. `deploy/cdk/test/passkey-client.test.ts:39-75` pass on staging's
  deploy context (`xr:domain=lab.expatready.com`, relying party `staging.lab.expatready.com`, which covers
  `app.staging.lab.expatready.com`), both home stacks and no-domain mode. `:79-141` fail on broken copies: USER_AUTH on the
  public client, extra flows, no secret, the wrong client or secret on the service, a client on the clients' pool, the client
  secret read into plain template text (`Fn::GetAtt` and `Fn::Sub`). The pool keeps `MULTI_FACTOR_WITH_USER_VERIFICATION`
  and user verification required (`:42-43`, QA-643).
* **Port-contract test with a pass and a fail (a passkey from another relying party refused):** yes, on both adapters
  (`ports/contracts/passkey-port.contract.ts:67-83`). The first sign-in case keeps our origin and changes only the relying
  party, so only the rpIdHash check can refuse it (`webauthn.ts:274` locally; the fake's `WebAuthnRelyingPartyMismatchException`
  for Cognito, which the adapter maps to refused, `cognito-passkey.ts:48`). Registration with another relying party is refused too.
  On Cognito this proves our mapping, not the real pool. The brief says the real-pool proof waits for the founder's deploy.

## What held (checked, no finding)
* The public App client keeps admin password and refresh only. The Passkey client has a secret, so only our server can compute
  SECRET_HASH. The secret reaches the task only by reference to `xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`.
  `poolFindings` catches a read of the secret into plain template text.
* No IAM change: `StartWebAuthnRegistration` and `CompleteWebAuthnRegistration` authorise with the access token. They join
  `NO_IAM` (`sign-in-task.test.ts:191`), and the import-versus-grant test stays green.
* SECRET_HASH uses the email at `AdminInitiateAuth` and the pool's username at `AdminRespondToAuthChallenge`
  (`cognito-passkey.ts:127,143`). A test checks each hash (`check_pf4bp_passkey_port.ts:56-63`).
* The loader reads the stack's placeholder as unset only for this one secret (`settings.ts:181`). A secret with no id, the
  App client's id reused, or the console's Key/value JSON is refused. The secret is a `Secret` and never prints (`check_pf24_secrets.ts`).
* WebAuthn check (`webauthn.ts`): exact type, challenge (constant time), origin, no cross-origin, rpIdHash, UP and UV,
  credential id match, ES256 P-256 or RS256 at 2048 to 4096 bits with e = 65537, signature, forward sign count, user handle.
  CBOR is bounded (depth, lengths, no floats, tags or indefinite lengths). Malformed input is refused, never a 500.
* No personal names: emails are `@example.test` only. No new package (`node:crypto` only, STANDARDS §1).

## Nit
1. **`settings.ts:51`, a stale name (comment names something that does not exist).** The comment says
   "the stack's placeholder (PASSKEY_PLACEHOLDER)", but no such constant exists. The check is `isPlaceholder` (`settings.ts:136`).
   Failure scenario: a reader searches for the constant to change the placeholder text and finds nothing. Fix: name `isPlaceholder`.
2. **`cognito-passkey.ts:117` and `:139`, the input is checked before readiness (contract wording drift).** `registerFinish`
   validates the credential before `call()` checks readiness. On a server whose secret is still the placeholder, a garbage
   credential gets `{ok:false, why:"refused"}` instead of the 503 that `passkey.ts:33` promises ("else every step answers 503").
   `objectOf` also accepts a JSON string. Then `:143` `JSON.stringify`s it a second time, and `:118` sends a string as `Credential`.
   Failure scenario: PR 2's door forwards the raw string body, and Cognito gets a double-encoded credential and refuses a good
   passkey. Fix: call `this.send()` first in `registerFinish`, and accept only an object (or parse once and forward the parsed object).

## Questions (left-out work to name for an X-row, P-582)
* **Unverified Cognito names.** `ChallengeParameters.USERNAME` and `CREDENTIAL_REQUEST_OPTIONS` are named as unverified
  (`cognito-passkey.ts:10-13`; the SDK 3.1161.0 models do not name them). If a real pool's WEB_AUTHN challenge has no
  `USERNAME`, `start` answers 502 for every person (`:133`). The staging proof must check this first.
* **PR 2's parts:** the doors, the token guard taking the Passkey client's id, refresh through the Passkey client with
  SECRET_HASH (concept §5 M2), limits, decoys, the audit line and step-up. These are named in `passkey.ts:13-15`.
* **The own-staff pool's Passkey client** (`deploy/cdk/lib/service.ts:232`) is created, but nothing reads it and no secret
  is stored for it. The concept says "each staff pool". Wiring our own staff's sign-in to it needs a row.
* **Breaker Minors m2 residue and m5** (a weak RSA product accepted; a 4096-bit prime modulus blocks for about 1.6 s in
  `checkPrimeSync`). Local stand-in only, no route yet. They are for a later row, before PR 2 puts `registerFinish` behind a door.

## Earlier rounds (read after forming this view)
`review-part2.md`: round 1's I1 and I2 are fixed (`sign-in-task.test.ts:189-191`, `check_pf24_secrets.ts:34-35,136`), and
the later rounds Approve `2c97f9da5f` with nits only. `break-part2.md`: M1 is fixed (the `Fn::Sub` walk,
`service-checks.ts:148-150`). m2 residue and m5 stay open as Minor. Nothing Important is open. The only commits after
`2c97f9da5f` are those two record files.

## Journey test
Not applicable: this PR has no page and no route (no user-facing surface). No journey score; the journey test belongs to PR 2's page.

Fresh reviewer: Approve 2e06141ca86579f0bd08c82b4c66ef294dedc827
