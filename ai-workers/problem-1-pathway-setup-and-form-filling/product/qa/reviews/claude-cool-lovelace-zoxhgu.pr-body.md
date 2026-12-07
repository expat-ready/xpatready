Title: runtime: R1.5 — PF-4bp part 2 (staff pools' Passkey app client in CDK; PasskeyPort register and sign-in, local stand-in and Cognito, one contract)

Changes the config loader (`api/src/platform/config/settings.ts`): two new optional settings, additive.

**What and why.** R1.5 (staff sign-in with two-step), PF-4bp (passkeys on Cognito), PR 1 of 2 in Lead 43's brief (7 Dec): the pool and the API. Part 1, the pin test showing staging's staff pools already take passkeys, merged in #5293. This PR builds concept r2.1 §5 (P-934, Lead 39's answers on #5293), with the founder's rename decision of 7 Dec (P-892) applied to the push guard's four flagged lines.
* **Deploy (`deploy/cdk`).** Each staff pool gets a second app client, `Passkey` (`xr-<stage>-<pool>-passkey`), but only where the stack has a domain:
  * it has a client secret;
  * it allows exactly `ALLOW_USER_AUTH` and refresh;
  * it shares the App client's 15-minute challenge, gives no existence errors and has no OAuth.

  Passkey sign-in (USER_AUTH with WEB_AUTHN) goes through this client. Only our server holds its secret, so only our server can compute SECRET_HASH. The public App client keeps only the admin password flow and refresh, so nobody can sign in around our door. The service gets `PLATFORM_COGNITO_PASSKEY_CLIENT_ID` as a plain value and the secret by reference to `xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`. The stack creates that secret holding the placeholder. `RUNBOOK-secrets.md` has the deploy step.
* **The pool's QA-643 half is unchanged:** `MULTI_FACTOR_WITH_USER_VERIFICATION`, user verification required, relying party the stack's domain (`staging.lab.expatready.com` covers app.staging.lab.expatready.com). The new test re-checks it on staging's deploy context.
* **The config loader** gets two optional settings. The stack's placeholder secret reads as unset, so a deploy before the secret is supplied still starts; passkeys are then off, and the Cognito adapter answers 503 `PASSKEYS_NOT_SET_UP`. Two cases stop the start-up: a secret with no client id, and a client id equal to the App client's.
* **API, behind the identity port:** `PasskeyPort` (`identity/session/passkey.ts`) has register (start, finish) and sign-in (start, finish).
  * `LocalPasskeys` is the stand-in. Passkeys are held in memory. Its WebAuthn check (`webauthn.ts`) uses node:crypto and no new package, checking:
    * attestation none;
    * the client data's type, challenge and exact origin;
    * the rpIdHash;
    * user present and user verified;
    * an ES256 or RS256 signature;
    * a sign count that moves forward;
    * the user handle.
  * `CognitoPasskeys` (`cognito-passkey.ts`) works on the Passkey client:
    * sign-in: AdminInitiateAuth USER_AUTH with PREFERRED_CHALLENGE WEB_AUTHN and SECRET_HASH, then AdminRespondToAuthChallenge WEB_AUTHN;
    * register: Start/CompleteWebAuthnRegistration with the person's own access token, so no IAM action is added.
  * One contract (`ports/contracts/passkey-port.contract.ts`) runs on both adapters. Cognito runs on recorded answers (`tests/fixtures/pf4bp-passkey`).

**Explainer**
What changed: staging and production get a second, server-only sign-in client for passkeys. The API can now register a staff member's passkey and sign them in with it, on the local stand-in and on Cognito, with the same checks on both.
Why: R1.5's passkey sign-in (AG-1-40, QA-643). Passkeys need a Cognito flow that, on the public client, would let anyone go around our sign-in door. A client with a secret keeps every passkey sign-in on our server.
What could break: a deploy adds one Cognito client per staff pool and one secret. The app starts as before, with passkeys off, until the secret is supplied. No route, screen or existing sign-in changes.

## Plan
1. CDK: the Passkey client, the service's setting and secret, `poolFindings` rules, `test/passkey-client.test.ts` (pass and fail per rule), the hash re-pin, README and runbook.
2. Loader: the two optional settings and the placeholder rule.
3. API: PasskeyPort, the local WebAuthn check, the Cognito adapter, the contract on both, mutations.
4. Fresh Opus reviewer and the identity breaker on the exact head; gate lines staged.

## Done when; stop after 3 tries on any one step
Done when: CDK assertion tests and a port-contract test pass with a pass and a fail each (a passkey from another relying party refused).
* **CDK pass:** on staging's deploy context, each staff pool has one Passkey client (secret, USER_AUTH and refresh, 15 minutes, no existence errors, no OAuth), and the pool still requires user verification. The service names the staff pool's Passkey client and reads its secret only from `xr/<stage>/…`. With no domain there is no Passkey client, setting or secret. `poolFindings` finds nothing on both home stacks.
* **CDK fail:** each of these is caught by `poolFindings`:
  * USER_AUTH on the App client;
  * a Passkey client with a password flow, a 3-minute challenge or existence errors;
  * one without a secret, or a missing one;
  * the service pointed at our own staff's Passkey client;
  * the secret taken from another secret, or missing;
  * a Passkey client on the clients' pool, or on a no-domain stack.
* **Port contract pass (both adapters):** registration options name our relying party and require verification; the passkey is added; the person signs in with it.
* **Port contract fail (both adapters):** each of these is refused:
  * a passkey from another relying party, at sign-in (the page's origin ours: only the rpIdHash check can refuse it; and from the other site's own page) and at registration — the row's fail;
  * no user verification;
  * no user present;
  * a tampered signature;
  * someone else's passkey;
  * a second use of one challenge;
  * a sign count that did not move on;
  * an unknown email or a person with no passkey.
* **Not this PR:**
  * the doors (limits, decoys, the sealed attempt, one session, audit lines, step-up before adding, the passkey MFA switch: concept BR-2 to BR-6);
  * the page's "Sign in with a passkey" and the Profile row;
  * the virtual-authenticator browser test. These go in PR 2 (Question below).
* **The real-pool proof, outstanding: it waits for the founder's AWS deploy step.** The second client's add applies, the Passkey client's secret is supplied, and a passkey registers and signs in on https://app.staging.lab.expatready.com, with another site's passkey refused. Also unverified until then, because docs.aws.amazon.com is refused from this lane:
  * the WEB_AUTHN challenge's parameter names (`USERNAME`, `CREDENTIAL_REQUEST_OPTIONS` as a JSON string);
  * which challenge a person with no passkey gets;
  * which exception a real pool sends for each failed check.

Mutation: `webauthn.ts` rpIdHash checks removed -> contract "fail (the row's): a passkey from another relying party is refused" fails on LocalPasskeys (exit 1)
Mutation: `webauthn.ts` user-verified check removed -> contract "without user verification" fails (exit 1)
Mutation: `webauthn.ts` user-present check removed -> contract "no user present … sign count" fails (exit 1)
Mutation: `webauthn.ts` signature check removed -> contract "a tampered signature …" fails (exit 1)
Mutation: `webauthn.ts` sign-count check removed -> contract "… sign count did not move forward" fails (exit 1)
Mutation: `webauthn.ts` origin check removed -> "a registration with another origin is refused" fails (exit 1)
Mutation: `cognito-passkey.ts` WebAuthnRelyingPartyMismatchException dropped from the refusals -> contract's row fail case on CognitoPasskeys fails (exit 1)
Mutation: `webauthn.ts` asKey's try removed (break m1) -> "an EC point off the P-256 curve is refused (public key invalid)" fails (exit 1)
Mutation: `webauthn.ts` RSA exponent check removed (break m2) -> "an RSA key with exponent 1 (or 3) is refused; 65537 is taken" fails (exit 1)
Mutation: `cognito-passkey.ts` PasswordResetRequired and UserNotConfirmed dropped from the refusals (break m3) -> both "… from the pool is start not ok, never an error" fail (exit 1)
Mutation: `service-checks.ts` the ClientSecret walk removed (break M1) -> passkey-client.test.ts "a client's secret read into plain template text … is caught" fails (npm test exit 1)
Mutation: `service-checks.ts` the App client id rule removed (break m4) -> "the service's public client id pointed at the Passkey client is caught" fails (npm test exit 1)
Mutation: `service-checks.ts` the Fn::Sub read removed (breaker re-check M1) -> passkey-client.test.ts "a client's secret read into plain template text … is caught" fails (npm test exit 1)
Mutation: `webauthn.ts` the prime-modulus refusal removed (breaker re-check m2) -> "an RSA modulus that is prime, even, or over 4096 bits is refused" fails (exit 1); the 4096-bit cap removed -> the same fails (exit 1)

## Checks
Run in this lane on 7 Dec. The code head is 2c97f9da5f; the commits after it are records only.
* `deploy/cdk`, `npm test`: 250 pass, 0 fail (exit 0). Run four times on 2c97f9da5f; the breaker saw one failure in one of its five runs, which did not come back in six reruns (three of the breaker's, three of mine).
* `deploy/cdk`, `npx cdk synth -q --all -c xr:domain=lab.expatready.com -c xr:serviceTasks=1`: exit 0 (local templates only; no AWS call).
* `tests/check_pf4bp_passkey_port.ts`: 39 passed, 0 failed (exit 0). The contract runs on both adapters.
* Suites this change touches, each with `tsx --tsconfig api/tsconfig.json`, all exit 0:
  * `check_pf24_secrets` 84;
  * `check_pf24w_environment` 28;
  * `check_pf4bs_sign_in` 96;
  * `check_pf4br_refresh` 76;
  * `check_pf4s_system_signin` 104;
  * `check_fo6v_bind` 30;
  * `check_pff1b_bind` 33;
  * `check_pf8cf_edge_address` 15;
  * `check_pf17_demo_signin` 16;
  * `check_pf117_deactivate_handover` 34;
  * `check_pf15_limits` 69;
  * `check_pf8s_sealed_stores` 46;
  * `check_pf4bc_cognito_admin` 58;
  * `check_fo3s2_google_adapter` 83;
  * `check_r143p0_google_client` 14;
  * `check_pf8b_host_suffix` PASS;
  * `check_fo3s1_calendar_schema` 57.
* Not run here: `check_r121_invoice_number` needs its isolated server on port 4728 and stopped with ECONNREFUSED; it is left to CI. `run-suites.sh --changed` picked 809 suites because `settings.ts` is shared, so only the suites above ran (/next §4).
* `node product/tools/typecheck.mjs --project api=…/tsconfig.check.json`: PASS, no new type errors (15 known, 0 fixed).
* `node tools/count-any.mjs --against b386eedbb`: 413 explicit `any`, the same as at the base (exit 0).
* `module-cards.py --base b386eedbb`: exit 0. `graph.mjs`: exit 0 (G1 0, G2 0, G4 0, G5 0). `tools/check-port-contracts.mjs`: 0 problems (exit 0).
* ESLint on every changed file: exit 0. The push guard: clean on every push.
* No migration, no new package, no paid call, live AI off. No route or screen changes, so there is no isolated pack walk at 1440 px; the page's walk comes with PR 2.

## Review
Opus reviewer (P-303) and the identity breaker, each a fresh agent that did not build this. Files: `product/screens/PF-4bp/review-part2.md` (rounds 1 to 3), `break-part2.md` (the break, re-check, re-check 2), `review-fresh-part2.md` (whole head).
* **Round 1, Changes 0cc640a9e2.** I1: NO_IAM did not list the two WebAuthn registration commands, fixed in a616bec183. I2: `check_pf24_secrets` was refused by the loader, fixed in 42d6445718. N1 and N2 fixed; N3 answered with a comment, because changing the secret's description would re-stamp every stack.
* **Breaker, Changes 0cc640a9e2.** All five fixed in 3db6ca7d46, each with a fail test:
  * M1: a client secret readable in plain template text;
  * m1: an off-curve EC key gave a 500;
  * m2: the RSA exponent was not checked;
  * m3: PasswordResetRequired and UserNotConfirmed gave a 502;
  * m4: the service's public client id was not pinned to the App client.
* **Round 2, the reviewer Approve 1c3cd0b7e4 (N4); the breaker's re-check Changes 1c3cd0b7e4.** M1 still got past through Fn::Sub, and m2 still took a weak modulus (prime, even, over 4096 bits). Both fixed in 2c97f9da5f, each with a fail test; the breaker's forged RS256 signature is now refused at registration.
* **Round 3 (diff only, the reviewer) Approve 2c97f9da5f; the breaker's re-check 2 Approve 2c97f9da5f.** There is no `Lead allows round 3:` line, so a fresh reviewer then reviewed the whole head.
* **Fresh reviewer: Approve 2e06141ca8** (whole head, 0 Important, 2 Nit). Earlier Importants and M1 are fixed, and both Done-when lines are met.
* **Open, Minor or Nit, named for PR 2 or the staging proof (not fixed here, so the approved code does not move):**
  * breaker m2 residue: a weak but composite modulus (a small factor, p², close primes) still registers. On the stand-in only, the key's owner can then sign without the device; registration needs the person's own session and attestation is none.
  * breaker m5 / review N5: a hostile 4096-bit prime n blocks for about 1.6 s in `checkPrimeSync`. Stand-in only, a signed-in person, no route yet; PR 2's door limit, or the async `checkPrime`.
  * fresh N1: the comment at `settings.ts:51` names `PASSKEY_PLACEHOLDER`; the function is `isPlaceholder`.
  * fresh N2: `cognito-passkey.ts` takes a credential given as a JSON string as well as an object, and with passkeys off a bad credential answers refused, not 503. PR 2's door passes the parsed object; a test there pins it.
  * the staging proof: the WEB_AUTHN challenge parameter names (`USERNAME`, `CREDENTIAL_REQUEST_OPTIONS`); which username the answer's SECRET_HASH uses; what a person with no passkey is offered; whether registration takes an App client access token; which exceptions a real pool sends.
* Journey score: not applicable (no page or route); the virtual-authenticator browser test is PR 2's.

## Questions
* Question for the tech lead: the brief makes PR 2 the page only, but the HTTP doors (concept §5 contract; BR-2 to BR-6) are in neither PR as written. My recommendation: PR 2 carries the doors and the page together, and the browser test with a virtual authenticator closes the row's Done-when. The other option is a third PR for the doors before the page, as concept §8 planned.
* Question for the tech lead: the own-staff pool also gets a Passkey client with a secret (the same `pool()` builds both staff pools), and nothing reads it yet; the service reads only the firms' staff pool's. Keep it, so our own team's passkeys follow without a stack change, or leave it out until a row needs it? I recommend keeping it: its secret is only a placeholder until someone supplies it, and `poolFindings` holds its settings (review round 1, Q3).
* Question for the tech lead: `tools/check-port-contracts.mjs` finds ports only in `ports/*.ts` and `identity/port.ts`, so neither PasskeyPort nor SignInPort (both in `identity/session/`) is held by it, though both run their contracts. Widen the check in its own row? I recommend yes.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the PF-4bp row), open and closed PRs naming PF-4bp (#5293 part 1, merged; #5504 records), `main`'s code at b386eedbb (no Passkey client, no PasskeyPort, no `StartWebAuthnRegistration` call; QA-643's pool settings only) and qa/BUGS.md (QA-643 is the pool half this builds on); none.
Docs read: aws-cdk-lib@2.278.0 aws-cognito `AuthFlow.user` (ALLOW_USER_AUTH), `UserPoolClientOptions.generateSecret`, `userPoolClientName` (the installed package's user-pool-client.d.ts, 7 Dec)
Docs read: @aws-sdk/client-cognito-identity-provider@3.1161.0 `AdminInitiateAuthRequest.AuthParameters` (USER_AUTH, PREFERRED_CHALLENGE, SECRET_HASH), `AdminInitiateAuthResponse.ChallengeName` WEB_AUTHN, `RespondToAuthChallenge` WEB_AUTHN ChallengeResponses, `StartWebAuthnRegistrationResponse.CredentialCreationOptions`, `CompleteWebAuthnRegistrationRequest`, errors.d.ts `WebAuthn*Exception` (the installed package's dist-types, 7 Dec; docs.aws.amazon.com refused by this lane's network)
Docs read: node@22 `crypto.verify`, `createPublicKey` (JWK EC and RSA), `timingSafeEqual` (Node's own API, used as on main; W3C WebAuthn L3 §6.1, §7.1, §7.2 by section, w3.org not reachable from this lane)
Cost: US$0 (no model call; live AI off). Context share: about 60% of this session.
On the demo: nothing changes yet (no route or screen; the local stand-in is not wired into the app until the doors' PR).
Card: `api/src/platform/MODULE.rows/PF-4bp.md` adds the entry points and the test (no frozen line edited).
Not here: no screen, so no walk at 1440 px; no migration (passkeys on the stand-in are kept in memory, concept m7).
