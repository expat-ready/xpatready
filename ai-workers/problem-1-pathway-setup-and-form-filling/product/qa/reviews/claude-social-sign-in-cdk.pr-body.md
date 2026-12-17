Title: deploy: SOCIAL-SIGN-IN part a — staff pool domain, Google provider and Social client (Cognito built-ins, staging edge mode, the founder's staging Google client id in code)

Changed shared contract: none. Gate path (`deploy/cdk`): the founder merges.

## Explainer
What changed: the staff sign-in pool on staging can now be given Cognito's own Google sign-in: a Cognito sign-in address for the pool, Google as a provider, and one new server-only client that only our API can use. It is built on staging with the founder's Google client "Expat Ready staging sign-in" (its public id is now in code); production builds nothing. Nothing reaches AWS at merge: the estate stack is deployed by hand (RUNBOOK-deploy), so the founder's `cdk diff` and `cdk deploy` below are the infrastructure change.
Why: the founder's ask (17 Dec 15:3x IST) and follow-up (15:4x IST, "use Amazon Cognito's own built-in federation"); design `product/screens/social-sign-in/concept.md` (branch `claude/social-sign-in-design`).
What could break: nothing at merge (no deploy runs; `deploy.yml` only pushes images). At the founder's deploy of `xr-staging`: the task definition gets a new revision (one rolling restart), and the deploy fails if the founder has not yet stored `xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET` (CloudFormation resolves it), so the order matters (below).

## What and why
Part a of three (b: api, c: web). Built only in edge mode (staging on CloudFront) and only with `GOOGLE_SIGNIN_CLIENT_ID[stage]` (staging: `944392513043-3a5v8lobet22bgq76alb0mlqvafup2vl.apps.googleusercontent.com`, public; production `null`) or `-c xr:googleSignIn:<stage>=<id>`; `-c xr:googleSignIn:<stage>=off` builds none (the rollback):
* `AWS::Cognito::UserPoolDomain` prefix `expatready-staging-staff` on the staff pool (AWS OIDC page, read 17 Dec 2026: a user pool domain is a prerequisite for federation).
* `AWS::Cognito::UserPoolIdentityProvider` Google, scopes `openid email profile` (non-sensitive), email, email_verified and names mapped; its secret by dynamic reference to `xr/<stage>/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET`, never in the repository.
* `AWS::Cognito::UserPoolClient` `xr-staging-staff-social`: a secret, the code grant only, scopes openid/email/profile, `ALLOW_REFRESH_TOKEN_AUTH` only (written out: CDK leaves it blank and Cognito then turns on SRP and custom sign-in), no existence errors, the 28-day refresh life, one callback `https://<distribution>/api/platform/session/social/callback`, one sign-out URL `https://<distribution>/sign-in`, Google only (never COGNITO, so no password through it).
* The service: `PLATFORM_COGNITO_SOCIAL_CLIENT_ID`, `PLATFORM_COGNITO_DOMAIN`, `PLATFORM_SOCIAL_PROVIDERS`, secret `PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET` (placeholder, supplied at deploy, as the Passkey client's); one more task-role statement, exactly `cognito-idp:AdminDeleteUser` + `cognito-idp:AdminLinkProviderForUser` on the staff pool.
* Microsoft (off): `-c xr:entraTenant:<stage>` + `-c xr:entraClientId:<stage>` add one single-tenant OIDC provider `Microsoft`, `xms_edov` → email_verified.

## Guards widened (reviewed here, as the README asks)
* `poolFindings` break m3 ("no OAuth flows") becomes `socialFindings`: OAuth only on that one Social client, every property above exact; a domain or provider with no Social client is still a finding; an OAuth flag on any other client keeps the old words.
* `ESTATE_TYPES` + `AWS::Cognito::UserPoolDomain`, `AWS::Cognito::UserPoolIdentityProvider`; `ECS_TASK_ACTIONS` + the two actions, held by `signInTaskFindings` to the staff pool, once, and only beside the Social client.
* Region guard and the task-setting guard allow one dynamic reference outside RDS, **only at one path**: an `AWS::Cognito::UserPoolIdentityProvider`'s `ProviderDetails.client_secret` naming, by bare name, **this template's own stage's** `xr/<stage>/PLATFORM_(GOOGLE|MICROSOFT)_SIGNIN_CLIENT_SECRET` (`checks.ts` `withoutSignInSecret`, `service-checks.ts` `withoutProviderSecret`). `opaque()` is as on main. The same reference in Outputs, a Parameter default, a log group, the provider's mapping, another resource's `client_secret`, or another stage's name, and an ARN, another region or `ssm`, are refused (tested; review Important 1).
* `test/sign-in-task.test.ts`: its example of a forbidden action was `AdminDeleteUser`, now allowed in its own grant; the example is `AdminDisableUser`.
Known limit: IAM cannot narrow `AdminDeleteUser` to provider users; part b deletes only a username with its provider's prefix, and tests it.

## Checks and results (head after merging origin/main `1df4b53f`)
* `npm test` in `deploy/cdk`: **312 / 312 pass** (main + this PR; `test/social-sign-in.test.ts` 11 tests).
* **Review fixes (`Reviewer: Changes 20784500`):**
  * Important 1: the exemption is the one path above. New test plants the staging and the production sign-in reference in Outputs, a Parameter default, a log group's name and the provider's mapping, another stage's name as the provider's secret, and the reference on another resource's `client_secret`: each refused. **Blind check:** putting back the old whole-template regex fails 2 named tests (9 / 11), restored.
  * Nit 1: README and RUNBOOK-secrets rollback now say five resources (six with Microsoft), that the two stack-made secrets are retained, and how to re-enable (delete or import them first).
  * Nit 2: `socialFindings` pins `PLATFORM_SOCIAL_CODE_KEY` to `PasswordLength: 48` and `ExcludePunctuation: true` (planted 8 and no flag: both caught).
  * Nit 3: the stale offline diff block is removed; the list below is what the live diff must show.
* **Staging's client id in code:** a test holds `GOOGLE_SIGNIN_CLIENT_ID` to the founder's id for staging and `null` for production, and the code's id builds byte for byte what `-c xr:googleSignIn:staging=<id>` builds, with every guard passing.
* **Live state and `cdk diff`: not run, blocked.** This session's AWS keys answer `InvalidClientTokenId` (`aws sts get-caller-identity`, read-only, 17 Dec); not retried. The founder's live `cdk diff` (step 4 below) is the proof against the real stack.
* **Review fixes (`Reviewer: Changes fb122c45`):** Important 1: the three current-tree lines the push guard reads as possible secrets are rewritten (none was a secret): the secret-name constant is `SOCIAL_SECRET_NAME`; the Microsoft provider's reference is taken into `entraRef` first; the test's made-up plain value is built from parts (as `check_pf24_secrets.ts`). `cdk synth` of all four stacks is **byte-identical** before and after; `npm test` 312 / 312. Nits: title; step 2 checks the key; a redirect check (step 3); a failed-deploy step (step 6).
* **Review fixes (verdict on `9ebf2456`, comment 7815458191, Changes in words):** Important: a sixth guard hit was still in the tree (the guard's output stops at 5): the test's made-up ARN now has its resource kind apart, and the section above lists all six history-only lines (uncapped scan: the net diff has none). Nit 1: step 2 no longer says the task reads the Google secret, and compares the key id inside the `KmsKeyId` (an ARN or an id). Nit 2: step 2 checks plain text with a query that prints only `true`/`false`. Nit 3: `socialFindings` also pins the code key's `IncludeSpace: false` and its KMS key to one the stack defines (four new plants, each caught; the check without them fails its test). Templates byte-identical; `npm test` 312 / 312.
* Studio suites: `run-suites.sh --changed` picks 303 suites by file **name** (`service.ts`, `checks.ts`); see the PR comment for the run. None imports `deploy/cdk` (its own package).

## Push guard (CI `guard`): history-only hits, the founder decides (P-892)
The guard scans every commit in the range and prints at most 5 hits (`push-guard.sh`, `head -5`); history is never rewritten (AGENTS.md 1). Scanned **uncapped** with the guard's own pattern and masks: the branch's **net diff carries no hit** (and so the head tree adds none), and `guard` stays red on **six** lines that earlier commits added and later commits changed. None is a secret:
1–2. an old PR-body diff line, twice, naming the secret `xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET` by **name** (an ARN ending `-??????`);
3. the constant holding the name `PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET` (now `SOCIAL_SECRET_NAME`);
4. the Microsoft provider's `SecretValue.secretsManager(…)` reference (now taken into `entraRef` first);
5. the test's made-up value `GOCSPX-plain-secret-value` (now built from parts);
6. a test's made-up ARN in account `123456789012` for `xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET` (now with its resource kind apart).

**Founder, one choice:** (a) merge with `guard` red on these six history lines (recommended: nothing secret, nothing in the tree), or (b) say "allow those 6 lines" and a lane adds them to the guard's S3 list (a pipeline file the founder merges). Nothing goes around the guard. (The 5-hit cap itself is a pipeline file: a lane can raise it in its own PR if the founder wants.)

## What the founder's live `cdk diff xr-staging` must show, and nothing more (from the fresh review)
* `[+]` exactly: `AWS::Cognito::UserPoolDomain` (prefix `expatready-staging-staff`), `AWS::Cognito::UserPoolClient` `xr-staging-staff-social`, `AWS::Cognito::UserPoolIdentityProvider` Google, `AWS::SecretsManager::Secret` `xr/staging/PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET`, `AWS::SecretsManager::Secret` `xr/staging/PLATFORM_SOCIAL_CODE_KEY`.
* `[~]` task role policy: only `+cognito-idp:AdminDeleteUser` and `+cognito-idp:AdminLinkProviderForUser`, on `${App/Pool-staff.Arn}` only.
* `[~]` execution role policy: only `+` reads of the two new secrets.
* `[~]` `AWS::ECS::TaskDefinition` (replace = a new revision, one rolling restart): only `+PLATFORM_COGNITO_SOCIAL_CLIENT_ID`, `+PLATFORM_COGNITO_DOMAIN`, `+PLATFORM_SOCIAL_PROVIDERS` and the secrets `+PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET`, `+PLATFORM_SOCIAL_CODE_KEY`.
* **No** `[-]`, **no** replacement or change of any `AWS::Cognito::UserPool` or its App or Passkey clients, no change to `EdgeDistribution`, the database, keys, buckets or Outputs. **Any of those: stop, do not deploy** (10 Dec incident: never a `-c` value that replaces an existing resource).

## Founder steps (in order; secrets never in chat or a log)
Done (tech lead, #7585 comments 7813455786, 7813646880): the Google client "Expat Ready staging sign-in" in project `expatready-staging` with Cognito's `/oauth2/idpresponse` redirect; its secret stored as `xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET` (ca-central-1); the client id is in this PR.

**To merge part a:**
1. Read this PR's reviewer Approve (it names the head) and click **Merge** (gate path: the founder merges). Merging deploys nothing.

**To deploy part a on staging (AWS console, ca-central-1, CloudShell, in a clone of `main` after the merge, folder `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk`, `npm ci --ignore-scripts`):**
2. `aws secretsmanager describe-secret --secret-id xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET --query '[Name,KmsKeyId]'` (shows no value): the secret must exist (only CloudFormation reads it, at deploy). Its `KmsKeyId` should be the stack's key, as every `xr/` secret (RUNBOOK-secrets): run `aws kms list-aliases --query "Aliases[?AliasName=='alias/xr-staging-data'].TargetKeyId" --output text` and check that this key id **appears inside** the `KmsKeyId` shown (it may be a full ARN). Then `aws secretsmanager get-secret-value --secret-id xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET --query 'starts_with(SecretString, `{`)'` prints only `true` or `false`, never the value: it must print **`false`** (stored as plain text; the console's default key/value JSON would deploy but break Google sign-in later). Anything else: fix the secret first. `cdk diff` does not resolve the secret, so a clean diff does not prove it.
3. Google Cloud console › project `expatready-staging` › APIs & Services › Credentials › "Expat Ready staging sign-in": its **Authorised redirect URI** is exactly `https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com/oauth2/idpresponse` (the domain this PR makes). Different: fix it there first.
4. `npx cdk diff xr-staging` with **exactly the edge values the last staging deploy used** (RUNBOOK-deploy; no `xr:googleSignIn`: the id is in code; never a new `-c` value). Compare with the list above; anything else: stop.
5. `npx cdk deploy xr-staging` with the same values.
6. If the deploy fails and rolls back: run `aws secretsmanager describe-secret --secret-id <name> --query Name` for `xr/staging/PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET` and `xr/staging/PLATFORM_SOCIAL_CODE_KEY`. If either exists (they are retained), follow README › Social sign-in › "Re-enabling after a rollback" before trying again; report the error to the Lead. Do not retry with other `-c` values.
7. Cognito console › user pool `xr-staging-staff` › App clients › `xr-staging-staff-social` › Show client secret → Secrets Manager › `xr/staging/PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET` › Retrieve › Edit › paste as plain text (replacing the placeholder) › Save. Then ECS › cluster › service `xr-staging` › Update › **Force new deployment**.
8. Optional, Microsoft: an Entra app registration for one firm's tenant (RUNBOOK-secrets row); not needed for Google.

**To prove "Continue with Google" on staging** (after parts b #7588 and c #7591 are merged and `deploy.yml` has put that image on staging):
9. Staging, signed in as the firm's Owner or Admin with email, password and code: **Settings › Security › "Sign-in with Google or Microsoft"** › tick **Staff may sign in with Google** › (optional) the firm's email domain › **Save** (if "Confirm it's you" opens, sign in again; it saves after).
10. Signed in as an **invited, accepted** staff member (password and code): **Profile › "Sign in with Google" › Link Google** › at Google, choose that person's Google account (its email must be their staff email; if the consent screen is in Testing, that account must be a test user of `expatready-staging`) › Allow.
11. Back on `/sign-in/social`: add the key shown as a new entry "ExpatReady (Google sign-in)" in an authenticator app › type its 6-digit code › **Finish set-up**: Home opens.
12. Sign out. On `/sign-in` click **Continue with Google** › the same Google account: only the code step shows › type the code › **Verify**: Home opens. This is the proof.
13. Refusal check: in a private window, **Continue with Google** with a Google account that is **not** an invited staff member's: the card shows "We couldn't find an invitation for this account…", and no session opens.

Rollback: turn the firm's setting off (no stack change); if the stack must go back, `cdk deploy xr-staging … -c xr:googleSignIn:staging=off` removes the domain, provider, Social client, settings and grant. The two stack-made secrets are retained (DeletionPolicy Retain): delete or import them before re-enabling (README › Social sign-in › Rollback). Password and passkey sign-in never depend on any of it.

## Cost
US$0. Cognito pricing page (aws.amazon.com/cognito/pricing, read through search 17 Dec 2026; the page itself is outside this session's network): sign-in through social providers is inside the 10,000-MAU free tier on Lite and Essentials; SAML/OIDC users (our Microsoft provider) have 50 free MAU, then US$0.015. The prefix domain: no price on AWS's domain page (Unconfirmed).

## Questions
1. **Founder (never blocking; no answer = keep the code):** after a Google sign-in, keep our 6-digit code (recommended, part b builds it), or skip it for Microsoft work accounts whose `amr` says `mfa` (needs a pool attribute change, so not a built-in).
2. **Lead:** accept the `AdminDeleteUser` grant on the staff pool (needed by AWS's own link rule), held in code to provider usernames.

Docs read: aws-cdk-lib 2.278.0 `aws-cognito/lib/user-pool-idps/google.d.ts` (`clientSecretValue`), `oidc.d.ts` (`clientSecret: string`), `user-pool-domain.d.ts` (`baseUrl`); AWS Cognito developer guide pages named in the design.
Duplicate check: searched BACKLOG.md, DECISIONS.md, open PRs, main's code, qa/BUGS.md; none.
Card unchanged: `deploy/cdk` has no module card; README section "Social sign-in" added.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnpy95PGCuzs6YFWGM
