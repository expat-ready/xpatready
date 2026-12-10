Title: runtime: R1.5 PF-4bp-stg — staff App client allows USER_AUTH so Cognito takes Add a passkey (staging)

**R1.5 PF-4bp-stg (runtime; R1.5 passkeys, the last of Release 1's 110).** Live AI is off. Cost: US$0. Identity path (`deploy/cdk` Cognito clients, P-823): needs the Lead's "Lead read the diff: <head>" line before the ready opener. Breaker on.

## Explainer
What changed: on staging, "Add a passkey" failed: Cognito refused `StartWebAuthnRegistration` with `WebAuthnNotEnabledException` (400, `/xr/staging/app`, 07:07:56Z, correlationId 5574b746-5e75-4780-9d39-d918f90fa120), although the staff pool has passkeys on. The call carries the signed-in person's access token, which comes from the staff pool's public **App** client, and that client allowed only our API's admin password flow and refresh. Only the **Passkey** client had choice-based sign-in (`ALLOW_USER_AUTH`). Now, on a stack with a domain (where passkeys exist), both staff pools' App clients also allow `ALLOW_USER_AUTH`. With no domain nothing changes.
Why: without it no staff member can add a passkey, so R1.5 cannot be proven.
What could break: the public client id can now start Cognito's choice-based sign-in directly, which **reverses two earlier rulings** (PF-4bs, Lead 23: "the public client id goes around nothing"; P-934, Lead 39 on #5293: passkey sign-in only on a client with our server's secret). This needs the tech lead's written acceptance (Question 1). Nothing else moves: on staging and production the template differs from main's in exactly two properties (below).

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

### What (a) keeps and what it gives up
* The App client is public (no secret), so with `ALLOW_USER_AUTH` anyone holding the client id can call Cognito's `InitiateAuth` `USER_AUTH` directly. Our API **does** accept that client's access tokens as Bearer (`api/src/platform/identity/cognito.ts`: the verifier takes the App client id).
* What still holds: the pool requires two steps (`MfaConfiguration ON`, the authenticator app only), so a password first factor still needs the app code, and a passkey counts only with user verification (`MULTI_FACTOR_WITH_USER_VERIFICATION`, `required`); the challenge lasts 15 minutes (`AuthSessionValidity`); no existence errors; the separate `ALLOW_USER_SRP_AUTH`, `ALLOW_USER_PASSWORD_AUTH` and `ALLOW_CUSTOM_AUTH` flows stay off (caught by `passkeyFindings`). On the token's first call our API still checks the person is active and the firm not locked, applies the one-session rule and writes the sign-in audit line (`identity/service.ts` `authenticate`).
* What it gives up (review I2, break M2, m1): `USER_AUTH` itself offers a password first factor (and SRP) with the pool's first factors PASSWORD and WEB_AUTHN (Unconfirmed: AWS's pages not reachable here), so a sign-in made at Cognito directly skips our door's **limits** (25 per address, 10 wrong codes per person, 5 per attempt: `session/sign-in.ts:19-21`), its **refusal audit line** (`platform.staff.sign_in_refused`, so guesses there leave no trace in our audit), and its **same-answer refusals** (Cognito answers a right password with the app-code challenge, a wrong one with NotAuthorized; Cognito's own lockout applies). The Passkey client's secret no longer keeps a direct Cognito passkey sign-in out; it still binds our passkey door's tokens to our server. A guesser still needs a person's real password plus their app code, or their passkey. Unconfirmed: no counsel.
* Production (break m2): its template gets the same two changes, so production's next `cdk deploy` carries this too.

### Step 3: the synth diff (what `cdk diff` should show)
Staging's template with its deploy context (`xr:domain=lab.expatready.com`, `xr:serviceTasks=1`), main 607c0038 against this branch (the reviewer's own synth diff agrees; production's shows the same two): exactly two resources change, both `AWS::Cognito::UserPoolClient`, both only `ExplicitAuthFlows` gaining `ALLOW_USER_AUTH`: `AppPoolstaffApp1A6E888E` and `AppPoolownstaffApp718240B9`. No other line differs.

## The deploy (founder, CloudShell ca-central-1, from `deploy/cdk`)
`deploy.yml` changes the image only ("A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy`", RUNBOOK-deploy.md), so after merge (and after the tech lead's acceptance, Question 1). **First, the cause (review I3):** quote here, before the deploy (pool id `ca-central-1_VKHZMwBsB`, xr-staging-staff, as the brief of 10 Dec 15:53 IST gives it; if it differs, use the staging service's `PLATFORM_COGNITO_USER_POOL_ID`), the staff App client's flows and the pool's passkey settings as AWS has them now:
```
aws cognito-idp describe-user-pool-client --user-pool-id ca-central-1_VKHZMwBsB --client-id <PLATFORM_COGNITO_CLIENT_ID of the staging service> --region ca-central-1 --query 'UserPoolClient.ExplicitAuthFlows'
```
```
aws cognito-idp describe-user-pool --user-pool-id ca-central-1_VKHZMwBsB --region ca-central-1 --query 'UserPool.{tier:UserPoolTier,first:Policies.SignInPolicy.AllowedFirstAuthFactors,rp:WebAuthnRelyingPartyID,uv:WebAuthnUserVerification,factor:WebAuthnFactorConfiguration}'
```
Expected: flows `ALLOW_ADMIN_USER_PASSWORD_AUTH`, `ALLOW_REFRESH_TOKEN_AUTH` only; ESSENTIALS, PASSWORD and WEB_AUTHN, `staging.lab.expatready.com`, required, MULTI_FACTOR_WITH_USER_VERIFICATION. If the pool shows passkeys off, stop: the cause is the pool, not the client, and this PR is not the fix. Then:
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
* "the cause is named from the log line and the describe-user-pool output (quoted)" (the row's spec; review I3): the log line is quoted above; the describe outputs are the founder's step before the deploy (above). Not done yet: no AWS access in this lane.
* "the tech lead accepts the security change in writing" (review r2 N2): **done**, Lead 98 on this PR, 10 Dec 16:5x IST (above), with three conditions.
* "synth checks pass": `npm test` in `deploy/cdk`: **274 passed, 0 failed, exit 0**.
* "a CDK synth test fails without the fix": see Mutation.
* "the Lead has read the diff": the Lead's `Lead read the diff: <head>` line.
* "after merge, the staging stack carries the change": the founder's `cdk diff` (pasted here) then `cdk deploy` UPDATE_COMPLETE.
* "the desk's walk shows the browser's passkey prompt on Add a passkey": the desk's staging walk after the deploy.

Mutation: `...(passkeys(staff) ? { user: true } : {})` removed from the App client in `lib/service.ts`: 11 tests fail (263 passed, 11 failed), among them `R1.5 PF-4bp-stg fail: a staff App client without USER_AUTH ... is caught`, `PF-4bp part 2 pass`, `QA-643 pass` and the `PF-4bs pass` cases; restored: 274/0.

Duplicate check: read origin/main 607c0038010b6167c7aab0f03cab825387172359 at 15:53 IST (the brief); searched BACKLOG*.md, open PRs and main's code (`ALLOW_USER_AUTH`, `WebAuthnNotEnabledException`, `PF-4bp-stg`) and qa/BUGS.md; none.
Docs read: none (no new library API; aws-cdk-lib 2.278.0 `UserPoolClient` `authFlows.user` already used on main by the Passkey client). AWS Cognito docs: not reachable from this lane (above).

## Questions for the tech lead
1. **Acceptance of a security change (review I1, break M1).** This reverses PF-4bs (Lead 23, 24 Nov: "the public client id goes around nothing") and P-934 (Lead 39 on #5293: passkey sign-in only through the secret client), on staging and production, for what is listed under "What (a) keeps and what it gives up". Recommendation: accept it for Release 1 with a DECISIONS row, because (b) rewrites the sign-in and refresh doors; a later row can move password sign-in to the Passkey client (b) and take USER_AUTH off the App client again.
2. The cause is not confirmed from AWS's own pages (not reachable here; the saved cloud environment that allows docs.aws.amazon.com cannot be switched to from a session). Recommendation: the describe outputs before the deploy plus the staging walk after it are the confirmation; if `StartWebAuthnRegistration` still answers `WebAuthnNotEnabledException`, revert this and take (b).
3. Found while reading (outside this row): the API's Cognito verifier accepts only the App client's tokens (`cognito.ts` `CognitoJwtVerifier.create({ clientId })`), while a passkey sign-in's tokens come from the Passkey client (`passkey-door.ts` returns Cognito's token). If that holds live, a passkey sign-in on staging would be refused on its first call ("This sign-in token is for another application"). Recommendation: qa checks it on the same walk; if it fails, a runtime row lets the verifier take both client ids.

## Tech lead's answers (Lead 98 on this PR, 10 Dec 16:5x IST; Lead read the diff: 83f7b37d42)
* Question 1: **accepted as (a)**, on stacks with a domain only, with three conditions: (1) the staging walk after the deploy is the proof of the cause; if `StartWebAuthnRegistration` still answers `WebAuthnNotEnabledException`, revert this and take (b); (2) diff first with `-c xr:domain=lab.expatready.com -c xr:serviceTasks=1`, and deploy only if it shows exactly the two `AWS::Cognito::UserPoolClient` `ExplicitAuthFlows` changes with no replacement; (3) the follow-up row below is settled before any production deploy (P-938).
* Question 3 (the verifier takes only the App client's tokens): accepted as recommended: qa checks a passkey sign-in's first API call on the same walk; refused as "for another application" → a runtime row lets the verifier take both client ids.

### Follow-up row (for BACKLOG.md; the tech lead adds it, builders never edit the records)
| PF-4bp-lim | runtime (identity) | **R1.5 follow-up before production: our sign-in limits hold for a sign-in made at Cognito directly.** Since R1.5 PF-4bp-stg (this PR) the staff App client allows `USER_AUTH` on stacks with a domain, so a person can sign in at Cognito with the public client id and skip our door's limits (25 per address, 10 wrong codes per person, 5 per attempt: `session/sign-in.ts:19-21`), its refusal audit line (`platform.staff.sign_in_refused`) and its same-answer refusals. One of: **(b) a USER_AUTH-free path**: password sign-in moves to the Passkey client (secret; `AdminInitiateAuth` `USER_AUTH` + `PREFERRED_CHALLENGE PASSWORD` + `SECRET_HASH`, then the app-code step), registration uses that client's token, and `ALLOW_USER_AUTH` comes off the App client again (`passkeyFindings` back to the admin password flow and refresh only); or **our limits on the token's first call**: `authenticate` (`identity/service.ts`) refuses a Cognito token whose sign-in did not pass our door (no door record for that `sub` and `auth_time`), with an audit line, so a direct sign-in gives nothing our API takes. Pick by the smaller safe change, with the reason. **Touch:** (b): `deploy/cdk/lib/service.ts`, `lib/service-checks.ts` and their tests, plus `api/src/platform/identity/session/sign-in.ts`, `refresh.ts`, `cognito-sign-in.ts`, and `identity/cognito.ts` (the verifier must take the Passkey client's tokens: Question 3's issue, a dependency); first-call limits: `api/src/platform/identity/service.ts` and the sign-in door's record | a sign-in made at Cognito directly with the public client id (recorded Cognito fake) either cannot start (synth: no `ALLOW_USER_AUTH` on the App client) or its token is refused by our API on the first call with an audit line; our door's 25 / 10 / 5 limits hold for every path that yields a token our API takes; Add a passkey still works on staging (walk) | **Source:** this PR's review I2 and break M2; Lead 98's condition 3 on this PR (10 Dec); PF-4bs (Lead 23), P-934, P-938 · **Duplicate check:** none on main or in open PRs for direct-Cognito sign-in limits (searched `USER_AUTH`, `sign_in_refused`, "around our door") · **waits on:** this PR merged and the staging walk passed · **blocks:** any production `cdk deploy` carrying this PR · Unconfirmed: no counsel · **size:** (b) 2 PRs (verifier, then sign-in move); first-call limits 1 PR |

## Review
Round 1 (screen-reviewer, 0e9e2be675): **Changes**, 3 Important, 1 Nit, 1 Pre-existing; no journey score (no screen). Breaker (same head): 0 Blocker, 2 Major, 2 Minor; every refusable template planted was caught (`product/screens/R1.5-PF-4bp-stg/break-report.md`). Answers, all in the round 2 commit:
* I1 / M1 (rulings reversed without a record): Question 1 asks for acceptance; the stale comments at `lib/service.ts` (PF-4bs and the Passkey client's) and `api/src/platform/config/settings.ts:233` now say it; production named.
* I2 / M2 / m1 (claims incomplete): "What (a) keeps and what it gives up" rewritten: USER_AUTH's own password and SRP first factor, the limits, the refusal audit, the same-answer refusals, the secret.
* I3 (cause unproven; the spec's describe-user-pool line dropped): the line restored under Done when, with the founder's two describe commands before the deploy and a stop rule.
* m2 (production): named under the synth diff and in Question 1.
* N1 (narrow the hash exclusion to pools with a relying party): not taken; `passkeyFindings` already catches USER_AUTH on a no-domain pool (the breaker's plant), and the exclusion is test-only.
Round 2 (diff 0e9e2be675..b617c44faf): **Approve b617c44faf**, 0 Important, 2 Nits: N2 (acceptance as a Done-when line) and N3 (the pool id's source) taken in the next, records-only commit.
Fresh reviewer (whole head 2b0e61a495, REVIEW.md §6): **Approve 2b0e61a495**, 0 Important, 2 Nits. N5 (the follow-up row scoped too small) taken in the next, records-only commit. N4 (two code comments still say the acceptance "is asked on the PR"): not taken here, as it is code and would need a new review; recorded for PF-4bp-lim, which rewrites those lines. Its question (a hand `cdk deploy xr-production` would ship this before PF-4bp-lim): for the tech lead's records (RUNBOOK-deploy or the STATE hand-over); builders do not edit them.
* P1 (pre-existing: the verifier takes only the App client's tokens): Question 3.
Checks on the round 2 commit: `npm test` in deploy/cdk 274/0; `check_pf4bp_passkey_port.ts` 51/0 (it reads the settings message changed here); `graph.mjs --check` exit 0; `count-any.mjs` 413 = base. `run-suites.sh --changed` picked 272 suites (the sign-in risk class): left to the PR's CI (/next §4).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo7aGzDzKEoggDLEVK
