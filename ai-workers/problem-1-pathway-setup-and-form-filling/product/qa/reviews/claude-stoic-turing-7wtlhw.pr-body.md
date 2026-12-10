Title: runtime: R1.5 PF-4bp-stg — staff App client allows USER_AUTH so Cognito takes Add a passkey (staging)

**R1.5 PF-4bp-stg (runtime; R1.5 passkeys, the last of Release 1's 110).** Live AI is off. Cost: US$0. Identity path (`deploy/cdk` Cognito clients, P-823): needs the Lead's "Lead read the diff: <head>" line before the ready opener. Breaker on.

## Explainer
What changed: on staging, "Add a passkey" failed: Cognito refused `StartWebAuthnRegistration` with `WebAuthnNotEnabledException` (400, `/xr/staging/app`, 07:07:56Z, correlationId 5574b746-5e75-4780-9d39-d918f90fa120), although the staff pool has passkeys on. The call carries the signed-in person's access token, which comes from the staff pool's public **App** client, and that client allowed only our API's admin password flow and refresh. Only the **Passkey** client had choice-based sign-in (`ALLOW_USER_AUTH`). Now, on a stack with a domain (where passkeys exist), both staff pools' App clients also allow `ALLOW_USER_AUTH`. With no domain nothing changes.
Why: without it no staff member can add a passkey, so R1.5 cannot be proven.
What could break: the public client id can now start Cognito's choice-based sign-in directly (see "Why (a) is safe enough" below). Nothing else moves: the staging template differs from main's in exactly two properties (below).

## What and why
* `deploy/cdk/lib/service.ts`: the staff App client's `authFlows` is `{ adminUserPassword: true, user: true }` when `passkeys(staff)` (a staff pool on a domain stack), else as before. Comments updated.
* `deploy/cdk/lib/service-checks.ts` `passkeyFindings`: the App client's exact list is `ALLOW_ADMIN_USER_PASSWORD_AUTH, ALLOW_REFRESH_TOKEN_AUTH, ALLOW_USER_AUTH` with a domain; with no domain still exactly the admin password flow and refresh (message unchanged there).
* Tests: `test/passkey-client.test.ts` new `R1.5 PF-4bp-stg fail` (USER_AUTH removed from both App clients is caught; the synth has it on both) and `SRP / plain password / custom auth still caught` (replaces the old "USER_AUTH on the App client is caught", which is now the intended state); pinned lists updated in `service.test.ts` (QA-643 pass and fail cases), `sign-in-task.test.ts` (per mode), and `edge.test.ts`'s "nothing else moves" hash takes out only `ALLOW_USER_AUTH` on a staff pool's no-secret client (the same flow anywhere else still changes the hash).

### Step 1: the cause, from AWS's docs
* **AWS's documentation could not be read from this lane** (10 Dec ~16:1x IST): `docs.aws.amazon.com`, `docs.amazonaws.cn` and `docs.aws.eu` are refused by this cloud environment's network policy (the saved environment that allows `docs.aws.amazon.com` cannot be switched to from here). So the "passkey" and "choice-based sign-in" pages were **not** read; I do not quote them from memory.
* What was read: the installed SDK model, `@aws-sdk/client-cognito-identity-provider` (studio's `node_modules`, `dist-types/models/errors.d.ts`, read 10 Dec): `WebAuthnNotEnabledException`: "This exception is thrown when the passkey feature isn't enabled for the user pool." `StartWebAuthnRegistrationRequest.AccessToken` (`models_1.d.ts`): "A valid access token that Amazon Cognito issued to the currently signed-in user. Must include a scope claim for `aws.cognito.signin.user.admin`." Neither names the client's auth flows.
* A web search (10 Dec) surfaced the same model text and `WebAuthnClientMismatchException` (Complete's token must be for the same client as Start's), nothing tying the error to `ALLOW_USER_AUTH`.
* moto (5.2.7, PyPI, read 10 Dec): `cognitoidp/models.py` has no WebAuthn call at all, so it cannot confirm this.
* So the cause is **Unconfirmed from AWS's docs**: it is Lead 97's reading, consistent with the facts (the pool has passkeys, Essentials, a relying party; the only passkey-related difference between the token's client and the Passkey client is `ALLOW_USER_AUTH`). The proof is the staging walk after the deploy below.

### Step 2: why (a), not (b)
* (b), registering through a token the Passkey client issues, means a password-signed-in person would need a second Cognito session on the Passkey client: the password sign-in would move from `ADMIN_USER_PASSWORD_AUTH` on the App client to `USER_AUTH` + `PREFERRED_CHALLENGE PASSWORD` + `SECRET_HASH` on the Passkey client, with its own TOTP step and refresh. That rewrites the sign-in and refresh doors (`session/sign-in.ts`, `refresh.ts`, `cognito-sign-in.ts`), far beyond one stack property.
* (a) is one property on two clients, synth-checked.

### Why (a) is safe enough (and what it gives up)
* The App client is public (no secret), so with `ALLOW_USER_AUTH` anyone holding the client id can call Cognito's `InitiateAuth` `USER_AUTH` directly. Our API **does** accept that client's access tokens as Bearer (`api/src/platform/identity/cognito.ts`: the verifier takes the App client id).
* What still holds: the pool requires two steps (`MfaConfiguration ON`, the authenticator app only), so a password first factor still needs the TOTP code, and a passkey counts only with user verification (`MULTI_FACTOR_WITH_USER_VERIFICATION`, `required`); the challenge lasts 15 minutes (`AuthSessionValidity`); no existence errors; no SRP, no plain password, no custom auth (caught by `passkeyFindings`). On the token's first call our API still applies the one-session rule and writes the sign-in audit line (`identity/service.ts` `authenticate`).
* What it gives up: a sign-in done at Cognito directly skips our sign-in door's own attempt limits (Cognito's own lockout still applies). It needs a person's real password plus their app code, or their passkey. Unconfirmed: no counsel.

### Step 3: the synth diff (what `cdk diff` should show)
Staging's template with its deploy context (`xr:domain=lab.expatready.com`, `xr:serviceTasks=1`), main 607c0038 against this branch: exactly two resources change, both `AWS::Cognito::UserPoolClient`, both only `ExplicitAuthFlows` gaining `ALLOW_USER_AUTH`: `AppPoolstaffApp1A6E888E` and `AppPoolownstaffApp718240B9`. No other line differs.

## The deploy (founder, CloudShell ca-central-1, from `deploy/cdk`)
`deploy.yml` changes the image only ("A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy`", RUNBOOK-deploy.md), so after merge:
```
npm ci --ignore-scripts
npx cdk diff xr-staging -c xr:domain=lab.expatready.com -c xr:serviceTasks=1
```
Expected: only the two clients above, `ExplicitAuthFlows` [+] `ALLOW_USER_AUTH`, no replacement. Paste it here. Then, only if it shows exactly that:
```
npx cdk deploy xr-staging -c xr:domain=lab.expatready.com -c xr:serviceTasks=1 --require-approval broadening
```
**Disagreement with the brief (with evidence):** the brief asked for the command "with no -c". On this stack that is wrong: with no `-c` the app builds staging for the default domain (`staging.expatready.com`, `lib/service.ts` `DEFAULT_DOMAIN`) and the diff would replace the zone, the mail identity and the passkey relying party. The live stack was deployed with these two values (qa/evidence/2026-12-05-R1.66-guardduty-live-proof.md step 3; P-979), and the R1.66 run shows what a wrong `-c` does (a REPLACE caught at the diff). Whatever runs, the diff goes first and must show only the two clients.

## Done when; stop after 3 tries on any step
* "synth checks pass": `npm test` in `deploy/cdk`: **274 passed, 0 failed, exit 0**.
* "a CDK synth test fails without the fix": see Mutation.
* "the Lead has read the diff": the Lead's `Lead read the diff: <head>` line.
* "after merge, the staging stack carries the change": the founder's `cdk diff` (pasted here) then `cdk deploy` UPDATE_COMPLETE.
* "the desk's walk shows the browser's passkey prompt on Add a passkey": the desk's staging walk after the deploy.

Mutation: `...(passkeys(staff) ? { user: true } : {})` removed from the App client in `lib/service.ts`: 11 tests fail (263 passed, 11 failed), among them `R1.5 PF-4bp-stg fail: a staff App client without USER_AUTH ... is caught`, `PF-4bp part 2 pass`, `QA-643 pass` and the `PF-4bs pass` cases; restored: 274/0.

Duplicate check: read origin/main 607c0038010b6167c7aab0f03cab825387172359 at 15:53 IST (the brief); searched BACKLOG*.md, open PRs and main's code (`ALLOW_USER_AUTH`, `WebAuthnNotEnabledException`, `PF-4bp-stg`) and qa/BUGS.md; none.
Docs read: none (no new library API; aws-cdk-lib 2.278.0 `UserPoolClient` `authFlows.user` already used on main by the Passkey client). AWS Cognito docs: not reachable from this lane (above).

## Questions for the tech lead
1. The cause is not confirmed from AWS's own pages (not reachable here). Recommendation: accept the staging walk after the deploy as the confirmation; if `StartWebAuthnRegistration` still answers `WebAuthnNotEnabledException`, revert this and take (b).
2. Found while reading (outside this row): the API's Cognito verifier accepts only the App client's tokens (`cognito.ts` `CognitoJwtVerifier.create({ clientId })`), while a passkey sign-in's tokens come from the Passkey client (`passkey-door.ts` returns Cognito's token). If that holds live, a passkey sign-in on staging would be refused on its first call ("This sign-in token is for another application"). Recommendation: qa checks it on the same walk; if it fails, a runtime row lets the verifier take both client ids.

## Review
Pending.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo7aGzDzKEoggDLEVK
