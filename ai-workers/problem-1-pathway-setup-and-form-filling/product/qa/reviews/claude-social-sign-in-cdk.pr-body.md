Title: deploy: SOCIAL-SIGN-IN part a — staff pool domain, Google provider and Social client (Cognito built-ins, staging edge mode, off until the founder's Google client)

Changed shared contract: none. Gate path (`deploy/cdk`): the founder merges.

## Explainer
What changed: the staff sign-in pool on staging can now be given Cognito's own Google sign-in: a Cognito sign-in address for the pool, Google as a provider, and one new server-only client that only our API can use. Nothing is built until a Google sign-in client id is named (none is in code), so main's templates are unchanged byte for byte.
Why: the founder's ask (17 Dec 15:3x IST) and follow-up (15:4x IST, "use Amazon Cognito's own built-in federation"); design `product/screens/social-sign-in/concept.md` (branch `claude/social-sign-in-design`).
What could break: nothing at merge (no template changes). At the first deploy with the client id: the task definition gets a new revision (one rolling restart), and the deploy fails if the founder has not yet stored `xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET` (CloudFormation resolves it), so the order matters (below).

## What and why
Part a of three (b: api, c: web). Built only in edge mode (staging on CloudFront) and only with `GOOGLE_SIGNIN_CLIENT_ID[stage]` or `-c xr:googleSignIn:<stage>=<id>`:
* `AWS::Cognito::UserPoolDomain` prefix `expatready-staging-staff` on the staff pool (AWS OIDC page, read 17 Dec 2026: a user pool domain is a prerequisite for federation).
* `AWS::Cognito::UserPoolIdentityProvider` Google, scopes `openid email profile` (non-sensitive), email, email_verified and names mapped; its secret by dynamic reference to `xr/<stage>/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET`, never in the repository.
* `AWS::Cognito::UserPoolClient` `xr-staging-staff-social`: a secret, the code grant only, scopes openid/email/profile, `ALLOW_REFRESH_TOKEN_AUTH` only (written out: CDK leaves it blank and Cognito then turns on SRP and custom sign-in), no existence errors, the 28-day refresh life, one callback `https://<distribution>/api/platform/session/social/callback`, one sign-out URL `https://<distribution>/sign-in`, Google only (never COGNITO, so no password through it).
* The service: `PLATFORM_COGNITO_SOCIAL_CLIENT_ID`, `PLATFORM_COGNITO_DOMAIN`, `PLATFORM_SOCIAL_PROVIDERS`, secret `PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET` (placeholder, supplied at deploy, as the Passkey client's); one more task-role statement, exactly `cognito-idp:AdminDeleteUser` + `cognito-idp:AdminLinkProviderForUser` on the staff pool.
* Microsoft (off): `-c xr:entraTenant:<stage>` + `-c xr:entraClientId:<stage>` add one single-tenant OIDC provider `Microsoft`, `xms_edov` → email_verified.

## Guards widened (reviewed here, as the README asks)
* `poolFindings` break m3 ("no OAuth flows") becomes `socialFindings`: OAuth only on that one Social client, every property above exact; a domain or provider with no Social client is still a finding; an OAuth flag on any other client keeps the old words.
* `ESTATE_TYPES` + `AWS::Cognito::UserPoolDomain`, `AWS::Cognito::UserPoolIdentityProvider`; `ECS_TASK_ACTIONS` + the two actions, held by `signInTaskFindings` to the staff pool, once, and only beside the Social client.
* Region guard and the task-setting guard allow one dynamic reference outside RDS: a provider's `client_secret` read by **bare name** `xr/<stage>/PLATFORM_(GOOGLE|MICROSOFT)_SIGNIN_CLIENT_SECRET` (`SIGNIN_SECRET_REF`); an ARN, another region, another name or `ssm` is still refused (tested).
* `test/sign-in-task.test.ts`: its example of a forbidden action was `AdminDeleteUser`, now allowed in its own grant; the example is `AdminDisableUser`.
Known limit: IAM cannot narrow `AdminDeleteUser` to provider users; part b deletes only a username with its provider's prefix, and tests it.

## Checks and results
* `npm test` in `deploy/cdk`: 311 / 311 pass (was 301; `test/social-sign-in.test.ts` adds 10: off builds nothing, passes on Google and on Google + Microsoft with every estate guard, refused contexts, and a planted break for each rule).
* **Added after the diff below (17 Dec, 16:2x IST): `PLATFORM_SOCIAL_CODE_KEY`**, one more `AWS::SecretsManager::Secret` (random, 48 letters and digits, made by Secrets Manager like `PLATFORM_FILES_LINK_KEY`) and one more task secret, both only when social sign-in is on. Cognito asks federated users for no second factor (AWS, user-pool-settings-mfa: "In the case of federated users, Amazon Cognito delegates all authentication processes to the IdP and doesn't offer them additional authentication factors"), so the API keeps our authenticator code itself; each person's code secret is derived from this key (part b). Two more planted breaks (no key, a placeholder key): still 311 / 311 (the cases sit in an existing test).
* Byte-for-byte: with no Google id, `cdk synth xr-staging` in edge mode and every stack in domain mode equal origin/main's (`cmp`).
* **cdk diff (live): refused.** Reading staging with this session's AWS variables answered, word for word: "InvalidClientTokenId: The security token included in the request is invalid." Not retried (a credential refusal). The diff below is `cdk diff xr-staging --exclusively --template <main's own synth>` with a sample Google id, on the same edge context; the founder's live `cdk diff` before deploy is the proof against the real stack.
* Studio suites: `select-suites.mjs` picks 302 suites by file name (`service.ts`, `checks.ts` named in `tests/lib/walls-classes.ts`); none imports `deploy/cdk` (its own package), so they were not run here; CI runs them when the PR is marked ready.

```
Stack xr-staging
IAM Statement Changes
┌───┬────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┬────────┬─────────────────────────────────────────┬───────────────────────────────┬───────────┐
│   │ Resource                                                                                                                   │ Effect │ Action                                  │ Principal                     │ Condition │
├───┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────┼─────────────────────────────────────────┼───────────────────────────────┼───────────┤
│ + │ ${App/Pool-staff.Arn}                                                                                                      │ Allow  │ cognito-idp:AdminCreateUser             │ AWS:${App/Task/TaskRole}      │           │
│   │                                                                                                                            │        │ cognito-idp:AdminDeleteUser             │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminGetUser                │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminGetUserAuthFactors     │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminInitiateAuth           │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminLinkProviderForUser    │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminRespondToAuthChallenge │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminSetUserMFAPreference   │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminSetUserPassword        │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminUserGlobalSignOut      │                               │           │
│ - │ ${App/Pool-staff.Arn}                                                                                                      │ Allow  │ cognito-idp:AdminCreateUser             │ AWS:${App/Task/TaskRole}      │           │
│   │                                                                                                                            │        │ cognito-idp:AdminGetUser                │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminGetUserAuthFactors     │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminInitiateAuth           │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminRespondToAuthChallenge │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminSetUserMFAPreference   │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminSetUserPassword        │                               │           │
│   │                                                                                                                            │        │ cognito-idp:AdminUserGlobalSignOut      │                               │           │
├───┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────┼─────────────────────────────────────────┼───────────────────────────────┼───────────┤
│ + │ ${App/SecretAPP_DATABASE_URL}                                                                                              │ Allow  │ secretsmanager:DescribeSecret           │ AWS:${App/Task/ExecutionRole} │           │
│   │ ${AppSecretDATABASEOWNERURLCCACAF26}                                                                                       │        │ secretsmanager:GetSecretValue           │                               │           │
│   │ ${App/SecretPLATFORM_BOLDSIGN_API_KEY}                                                                                     │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMCOGNITOSOCIALCLIENTSECRET38CA1BD0}                                                                      │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_FILES_LINK_KEY}                                                                                       │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMSECRETBOXKEYSDF8555A8}                                                                                  │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_SECRET_BOX_KEY_VERSION}                                                                               │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMSTRIPESECRETKEY8106D54A}                                                                                │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_STRIPE_WEBHOOK_SECRET}                                                                                │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMZOOMCLIENTID729E7347}                                                                                   │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_ZOOM_CLIENT_SECRET}                                                                                   │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMZOOMWEBHOOKSECRETTOKENB59E7F76}                                                                         │        │                                         │                               │           │
│   │ arn:${AWS::Partition}:secretsmanager:ca-central-1:${AWS::AccountId}:secret:xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET-?????? │        │                                         │                               │           │
├───┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────┼─────────────────────────────────────────┼───────────────────────────────┼───────────┤
│ - │ ${App/SecretAPP_DATABASE_URL}                                                                                              │ Allow  │ secretsmanager:DescribeSecret           │ AWS:${App/Task/ExecutionRole} │           │
│   │ ${AppSecretDATABASEOWNERURLCCACAF26}                                                                                       │        │ secretsmanager:GetSecretValue           │                               │           │
│   │ ${App/SecretPLATFORM_BOLDSIGN_API_KEY}                                                                                     │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMFILESLINKKEYA4C7F501}                                                                                   │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_SECRET_BOX_KEYS}                                                                                      │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMSECRETBOXKEYVERSION0E005334}                                                                            │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_STRIPE_SECRET_KEY}                                                                                    │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMSTRIPEWEBHOOKSECRET7DC1FF95}                                                                            │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_ZOOM_CLIENT_ID}                                                                                       │        │                                         │                               │           │
│   │ ${AppSecretPLATFORMZOOMCLIENTSECRETFD8B9309}                                                                               │        │                                         │                               │           │
│   │ ${App/SecretPLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN}                                                                            │        │                                         │                               │           │
│   │ arn:${AWS::Partition}:secretsmanager:ca-central-1:${AWS::AccountId}:secret:xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET-?????? │        │                                         │                               │           │
└───┴────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┴────────┴─────────────────────────────────────────┴───────────────────────────────┴───────────┘
(NOTE: There may be security-related changes not in this list. See https://github.com/aws/aws-cdk/issues/1299)
Resources
[+] AWS::Cognito::UserPoolDomain App/Pool-staff/SignInDomain AppPoolstaffSignInDomain360AFF86
[+] AWS::Cognito::UserPoolClient App/Pool-staff/Social AppPoolstaffSocialA8FBC24B
[+] AWS::Cognito::UserPoolIdentityProvider App/GoogleSignIn AppGoogleSignIn0FA00525
[+] AWS::SecretsManager::Secret App/SecretPLATFORM_COGNITO_SOCIAL_CLIENT_SECRET AppSecretPLATFORMCOGNITOSOCIALCLIENTSECRET38CA1BD0
[~] AWS::IAM::Policy App/Task/TaskRole/DefaultPolicy AppTaskTaskRoleDefaultPolicy7B7ECC25
 └─ [~] PolicyDocument
     └─ [~] .Statement:
         └─ @@ -60,9 +60,11 @@
            [ ] {
            [ ]   "Action": [
            [ ]     "cognito-idp:AdminCreateUser",
            [+]     "cognito-idp:AdminDeleteUser",
            [ ]     "cognito-idp:AdminGetUser",
            [ ]     "cognito-idp:AdminGetUserAuthFactors",
            [ ]     "cognito-idp:AdminInitiateAuth",
            [+]     "cognito-idp:AdminLinkProviderForUser",
            [ ]     "cognito-idp:AdminRespondToAuthChallenge",
            [ ]     "cognito-idp:AdminSetUserMFAPreference",
            [ ]     "cognito-idp:AdminSetUserPassword",
[~] AWS::ECS::TaskDefinition App/Task AppTask786C7957 replace
 └─ [~] ContainerDefinitions (requires replacement)
     └─ @@ -115,6 +115,31 @@
        [ ]   {
        [ ]     "Name": "PLATFORM_EDGE",
        [ ]     "Value": "cloudfront"
        [+]   },
        [+]   {
        [+]     "Name": "PLATFORM_COGNITO_SOCIAL_CLIENT_ID",
        [+]     "Value": {
        [+]       "Ref": "AppPoolstaffSocialA8FBC24B"
        [+]     }
        [+]   },
        [+]   {
        [+]     "Name": "PLATFORM_COGNITO_DOMAIN",
        [+]     "Value": {
        [+]       "Fn::Join": [
        [+]         "",
        [+]         [
        [+]           "https://",
        [+]           {
        [+]             "Ref": "AppPoolstaffSignInDomain360AFF86"
        [+]           },
        [+]           ".auth.ca-central-1.amazoncognito.com"
        [+]         ]
        [+]       ]
        [+]     }
        [+]   },
        [+]   {
        [+]     "Name": "PLATFORM_SOCIAL_PROVIDERS",
        [+]     "Value": "google"
        [ ]   }
        [ ] ],
        [ ] "Essential": true,
        @@ -273,6 +298,12 @@
        [ ]       "ValueFrom": {
        [ ]         "Ref": "AppSecretPLATFORMFILESLINKKEYA4C7F501"
        [ ]       }
        [+]     },
        [+]     {
        [+]       "Name": "PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET",
        [+]       "ValueFrom": {
        [+]         "Ref": "AppSecretPLATFORMCOGNITOSOCIALCLIENTSECRET38CA1BD0"
        [+]       }
        [ ]     }
        [ ]   ]
        [ ] }
[~] AWS::IAM::Policy App/Task/ExecutionRole/DefaultPolicy AppTaskExecutionRoleDefaultPolicy18E0EADE
 └─ [~] PolicyDocument
     └─ [~] .Statement:
         └─ @@ -45,6 +45,9 @@
            [ ]   "Ref": "AppSecretPLATFORMBOLDSIGNAPIKEY04238A6D"
            [ ] },
            [ ] {
            [+]   "Ref": "AppSecretPLATFORMCOGNITOSOCIALCLIENTSECRET38CA1BD0"
            [+] },
            [+] {
            [ ]   "Ref": "AppSecretPLATFORMFILESLINKKEYA4C7F501"
            [ ] },
            [ ] {
✨  Number of stacks with differences: 1
```

## Founder steps (in order; the desk fills the browser, the founder clicks Save; secrets never in chat)
1. Google Cloud console, staging project: Clients › Create client › **Web application**, name "Expat Ready staging sign-in", authorized redirect URI exactly `https://expatready-staging-staff.auth.ca-central-1.amazoncognito.com/oauth2/idpresponse`; Data Access: openid, userinfo.email, userinfo.profile only. Save.
2. AWS console (ca-central-1) › Secrets Manager › Store a new secret › Other › Plaintext: the client secret; name `xr/staging/PLATFORM_GOOGLE_SIGNIN_CLIENT_SECRET`.
3. The client id (public) goes into `GOOGLE_SIGNIN_CLIENT_ID.staging` by a one-line PR (or `-c xr:googleSignIn:staging=<id>` on the deploy).
4. `cdk diff` then `cdk deploy xr-staging` with the usual edge values (RUNBOOK-deploy).
5. Cognito console › staff pool › App clients › `xr-staging-staff-social` › Show client secret → Secrets Manager `xr/staging/PLATFORM_COGNITO_SOCIAL_CLIENT_SECRET`; restart the service.
6. Optional, Microsoft: an Entra app registration for one firm's tenant (RUNBOOK-secrets row).
Rollback: deploy without the client id (removes all four resources; password and passkey sign-in never depend on them).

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
