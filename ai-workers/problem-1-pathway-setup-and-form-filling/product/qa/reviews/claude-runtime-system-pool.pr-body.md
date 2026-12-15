Title: runtime: STAGING-SYSTEM-POOL — our own staff sign in on staging's own-staff pool, and a job makes the three Sample content staff

Permissions and infrastructure path (deploy/cdk: the service's task settings, the staging deploy role's grants). Runtime lane. No migration, no shared contract. Live AI off, US$0. Nothing is deployed or run against AWS from here: the founder's steps are listed below.

**STAGING-SYSTEM-POOL** (new row, Lead 2's ruling on https://github.com/expat-ready/xpatready/pull/6529#issuecomment-7719618905, option A). STAGING-RESET-STREAMS waits on it. Focus: SEC-3.

Item: none (no Release 1 row; the row is not in `BACKLOG.md` yet: the tech lead records it in the records PR)

## What and why
Staging cannot sign our own staff in: `deploy/cdk/lib/service.ts` set `PLATFORM_IDENTITY=cognito` for firm staff and nothing for us, and the loader refuses `PLATFORM_SYSTEM_IDENTITY=local` outside a local copy. So STAGING-RESET-STREAMS cannot sign in IJ-4's three Sample content staff.

1. **Our staff's pool and client** already exist in the stack: PF-8b made `xr-<stage>-own-staff` with two-step sign-in required (P-567, `MfaConfiguration: ON`, authenticator app only) and its one App client (no secret; admin password flow only). This PR wires them; it adds no pool.
2. **The service task** (staging only) now sets `PLATFORM_SYSTEM_IDENTITY=cognito`, `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` (Ref to the own-staff pool) and `PLATFORM_SYSTEM_COGNITO_CLIENT_ID` (Ref to its App client). The staging reset runs this same task definition (`tools/staging-reset-task.sh`, family `xrstagingAppTask7031B6E4`), so it carries them too. Production: unchanged (no `PLATFORM_SYSTEM_*`), under the production hold.
3. **A job** (`tools/staging-content-staff.sh`, in `tools/staging-wall-user.sh`'s pattern) makes the three Sample content staff: their users in the own-staff pool (email suppressed), a password and the authenticator set up on Cognito's own `MFA_SETUP` challenge, each written at once into `xr/staging/CONTENT_STAFF`, then their `plat_system_staff` rows linked to their pool users by `sub` and their content-role grants, in one task of the service's own task definition (`tools/staging-content-staff.ts --in-task`), then a fresh sign-in each and `GET /api/system/me`. Dry run by default; a rerun changes nothing.
4. **The staging deploy role** gains two statements: `ContentStaffPool` (five Cognito admin actions on staging's own-staff pool only, by its tags `xr:stage=staging`, `xr:pool=own-staff`) and `ContentStaffSecret` (read and write `xr/staging/CONTENT_STAFF` only). The task runs through `ResetRun` (no new run grant).
5. **Template checks**: `service-checks.ts systemIdentityFindings` holds the three settings to the own-staff pool and its App client on staging, none on production, and never the stand-in.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (only PF-8b's done row, which made the pool), open PRs (titles and branches: none for the own-staff pool, PLATFORM_SYSTEM_COGNITO or content staff), `main`'s code (`PLATFORM_SYSTEM_COGNITO` set nowhere in deploy/, no `CONTENT_STAFF` secret), `qa/BUGS.md` (none); none.

## Plan
1. `service.ts`: the three settings on staging's service container; `SYSTEM_IDENTITY_STAGES`.
2. `service-checks.ts`: `systemIdentityFindings`; `test/service.test.ts` pass on both real stacks and fail on broken copies.
3. `deploy-access.ts`: `ContentStaffPool`, `ContentStaffSecret`; `test/deploy-access.test.ts`.
4. `tools/staging-content-staff.ts` (in-task rows) and `tools/staging-content-staff.sh` (the job); `tests/check_staging_content_staff_job.ts` runs the job against a Cognito double (a fake `aws` that issues RS256 tokens with a test key) and a stand-in staging server whose `/api/system/me` verifies the token with the app's own `CognitoIdentity`; the in-task tool against a scratch database, then the app's own `SystemIdentity.authenticate` on a double-issued token.
5. The workflow, proposed (a gate file the founder merges): `product/screens/STAGING-SYSTEM-POOL/staging-content-staff.yml.proposed`.

## Done when
Done when: `npm run synth` and `npx cdk diff` (synth-only, no account) for xr-staging pass and show only the three settings, and `npm test` in deploy/cdk (service-checks `systemIdentityFindings`, deploy-access grants) passes; `tests/check_staging_content_staff_job.ts` passes: the loader accepts the new variables, the job makes the three people against a Cognito double, and a double-issued token is checked and resolved to the right person; and this PR lists the founder's steps. Stop after 3 tries (0 used).

## The founder's steps (never run from this lane)
In this order, after this PR merges and its image is deployed to staging by `deploy.yml` (the image needs `tools/staging-content-staff.ts`). Region ca-central-1, from CloudShell in the staging account, in `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk` of `main`.

1. **Make the secret, empty** (the job fills it; it refuses anything but `{}` or the three people):
   ```bash
   aws secretsmanager create-secret --region ca-central-1 --name xr/staging/CONTENT_STAFF --secret-string '{}'
   ```
2. **Deploy the staging role's grants** (`ContentStaffPool`, `ContentStaffSecret`; RUNBOOK-deploy.md §1):
   ```bash
   npm ci --ignore-scripts && npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access
   ```
3. **Look at staging's diff, then deploy it**, with the stage's usual `-c` values (RUNBOOK-deploy.md, the edge-mode and WAF values included). The diff must show only `AppTask786C7957` (a new task definition revision) gaining `PLATFORM_SYSTEM_IDENTITY`, `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID`, `PLATFORM_SYSTEM_COGNITO_CLIENT_ID`; anything else, stop and ask the tech lead:
   ```bash
   npx cdk diff xr-staging <the stage's usual -c values>
   ```
   ```bash
   npx cdk deploy xr-staging <the stage's usual -c values>
   ```
   Production: nothing (production hold; its template has no difference).
4. **Add the workflow**: copy `product/screens/STAGING-SYSTEM-POOL/staging-content-staff.yml.proposed` to `.github/workflows/staging-content-staff.yml` (a pipeline file: the founder's merge).
5. **Approve the Sample domain or decide otherwise** (Question 1 below): until `expatready.example.com` is on `staff.approved_email_domains`, the job makes the three people but its last check fails with `EMAIL_DOMAIN_NOT_APPROVED`.
6. **Run the job**: Actions → `staging-content-staff` → Run workflow, from `main`, `dry_run` ticked first (it reads the secret and the stack, runs the task with `--dry-run`, writes nothing); then `dry_run` unticked. Until step 5 is settled, the real run is red by design: it makes the three people, then its last check fails with `EMAIL_DOMAIN_NOT_APPROVED`; once the domain is approved, run it again for the green proof. Once all three pass, a rerun changes nothing (before that, a rerun writes the secret back as a new version, its write probe, and runs the task again, which changes no row). Never with a staging deploy, reset, walk, wall-user job or security scan queued or running.

Docs read: botocore@1.45.0 cognito-idp 2016-04-18 API model (AWS's own, from PyPI: `AdminGetUserResponse.UserMFASettingList` "possible values … SMS_MFA, EMAIL_OTP, and SOFTWARE_TOKEN_MFA"; `AdminCreateUserRequest.MessageAction` "Set to SUPPRESS to suppress sending the message"; `AssociateSoftwareToken`, `VerifySoftwareToken` authtype none) (https://pypi.org/project/botocore/1.45.0/)
Docs read: none for aws-cdk-lib (no new construct API: PF-8b's pool and client, `userPoolId`, `userPoolClientId`); docs.aws.amazon.com is not reachable from this cloud lane, so whether every one of the five Cognito admin actions honours `aws:ResourceTag` conditions stays Unconfirmed (Question 4).

Mutation: round 1 fixes: (3) the "holds another role" refusal switched off → `check_staging_content_staff_job.ts` 37/38 (FAIL "2 fail: a person holding another role (platform-owner) is refused"); (4) the other-task-definition check switched off → `test/service.test.ts` 58 pass, 1 fail; (5) the job before the `$ENV` change → 36/37 (FAIL "4 jq got no password … on its command line"). Round 0: (1) `service.ts` pointing `PLATFORM_SYSTEM_COGNITO_USER_POOL_ID` at the firm staff pool → `test/service.test.ts` 58 pass, 1 fail (STAGING-SYSTEM-POOL pass); (2) `tools/staging-content-staff.ts` creating rows without `identitySubject` → `check_staging_content_staff_job.ts` 30/35 (five FAILs: rows not linked, rerun not idempotent, sign-in check). Both restored.

Explainer: not applicable (no screen change).

## Checks
* `npm run synth` exit 0; `npm run synth:access` exit 0.
* `npx cdk diff --exclusively --app cdk.out --template <main's template>`: xr-staging exit 0, one change (`AppTask786C7957` replace: the three settings, Refs to `AppPoolownstaff0D412439` and `AppPoolownstaffApp718240B9`); xr-production, xr-staging-copy, xr-production-copy exit 0, no differences; xr-deploy-access exit 0, only `ContentStaffPool` and `ContentStaffSecret` added.
* `npm test` in deploy/cdk: 296 tests, 295 pass, 1 fail: "AWS-WAF: every credential header … is redacted" (x-system-session), which fails on `main` too (not this PR; Question 5).
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_staging_content_staff_job.ts`: 38/38, exit 0 (start-up check; in-task tool; token check against the Cognito double through the app's own `CognitoIdentity` and `SystemIdentity`; the job end to end against a fake `aws`; nothing printed holds a password, key, session, token or sub).
* `run-suites.sh --changed origin/main..HEAD` selects all 475 suites (a shared path), so per the skill only this PR's own suites ran here; the PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` exit 0 (413 = base); `npm run typecheck` exit 0 (15 known, 0 new); eslint on the changed files exit 0.
* `module-cards.py pr`: 0 modules touched; it fails on `api/src/MODULE.cases.md` at 41 lines, which is 41 on `main` too (not this PR).

## Review round 1 (d4e21feabf79e75e2bc6dddd297ac6f5f04fecc3): reviewer Changes, breaker one Major
* **Reviewer Important: secret values on `jq`'s command line** (`--arg` with the password, temporary password, code, key). Fixed: they reach `jq` only through its environment (`$ENV.XR_*`); the TOTP helpers already used pipes and builtins. Test: a `jq` stand-in records its command lines, and no password, temporary password or key appears (fails on the old job).
* **Breaker M1: a row holding another role (platform-owner) was adopted.** Fixed: the in-task tool refuses a row holding any open role but its one content role (nothing written), and step 4 of the job requires `/api/system/me`'s roles to be exactly that one role. Test: "2 fail: a person holding another role (platform-owner) is refused …".
* **Breaker m3: read outside the transaction.** Fixed: reads and writes are one serializable transaction, so a row deactivated or granted meanwhile fails the run. No audit line: `plat_system_audit` needs an acting staff member and a job has none; the record is the task's CloudWatch log and the run's log (Question 6).
* **Breaker m4: the template check saw only the service's task definition.** Fixed: any `PLATFORM_SYSTEM_*` on another task definition is a finding; two new fail cases (the migration task, staging and production).
* **Breaker m6: the busy check skipped `staging-wall-user` and `load-sec3`.** Fixed in the proposed workflow; it still checks once, at the start (said in its header).
* **Breaker m1: a refusal by the task comes after the pool users and secret are made.** Kept, and said so (workflow header, the founder's step 6): the rows are what is refused; the pool users and the secret stay and the next run uses them. Moving the task first would need the subs before the users exist.
* **Reviewer nit: resume path untested.** Added "4 resume: a pool user left with a password and no authenticator is finished, not made again …".
* **Reviewer nits: comment placement; step 5/6 wording.** Fixed (constants above the PF-4br comment; step 6 says the red run is expected until Question 1).
* **Breaker m2 (subs on the run-task command), m5, m7:** Questions 7 to 9.

## Review round 2 (7ffd208a14a581d6d803867d007e585cd4608bf0): reviewer Approve, 0 Important
* Every round-1 finding fixed or answered; the breaker's M1 confirmed fixed (the reviewer's own race and owner-row tests, on scratch databases).
* **Nit 5 (wording):** `tools/staging-content-staff.ts:65-66` and the m3 bullet above overclaim: a row *deactivated* meanwhile fails the task (serialization conflict, nothing written), but a role *granted* meanwhile lets the task finish; the job's step 4 (exactly one role) then fails the run and the next run refuses. No protection lost; the comment's reword waits for the next code change to this file, so the approved head is not moved for a comment.

## Questions
1. **The approved staff domain (blocks the last step).** The guard refuses a Cognito session whose email is not on `staff.approved_email_domains` (`["expatready.com"]` at go-live), and the three Sample people are `@expatready.example.com`. No one on staging can sign in as a Platform Owner to add it, and a seed may write only version 1. Options: (a) a small follow-up row: the in-task tool, on `PLATFORM_ENVIRONMENT=test` only, writes a new version adding `expatready.example.com` as a named job change, audited; (b) the founder adds it through the platform-settings screen once a Platform Owner exists on staging; (c) real `@expatready.com` addresses (no: those may be real people's). **Recommendation: (a)**, as part of STAGING-RESET-STREAMS or its own row, so the reset and this job meet on one Sample domain.
2. **"Read inside the task".** The secret is read and written by the job on the runner (deploy role, values masked, never printed), not by the Fargate task: the image has no Secrets Manager client (adding one is a new package, STANDARDS §1), and the template checks allow only execution roles to read secrets (task roles: `ECS_TASK_ACTIONS`). The task does only the database part (rows and grants), with no secret. **Recommendation: keep it so**; say if the task itself must read it.
3. **STAGING-RESET-STREAMS** will need these three to sign in: it can read `xr/staging/CONTENT_STAFF` the same way (`ContentStaffSecret` is staging only). **Recommendation:** it reuses the job's `sign_in` rather than a second copy.
4. **Unconfirmed:** that `aws:ResourceTag/xr:stage` and `/xr:pool` conditions are honoured by all five Cognito admin actions (docs not reachable here). If one is not, step 6 fails with AccessDenied and changes nothing. **Recommendation:** the founder's dry run, then the real run, prove it; if one fails, the tech lead narrows by pool ARN after deploy.
5. The pre-existing AWS-WAF test failure on `main` (x-system-session not redacted) is outside this row. **Recommendation:** a separate row for the runtime lane.
6. **No audit row for the job's writes** (breaker m3): `plat_system_audit` is our staff's route audit and needs an acting staff id. **Recommendation:** accept for Sample staging rows (the task's log names every row it adds or links); if wanted, a later row gives jobs an audit actor.
7. **The Cognito `sub`s are on the run-task command override** (breaker m2; kept in ECS DescribeTasks and CloudTrail). A sub is an identifier, not a credential: it signs no one in. The job never prints it. **Recommendation:** accept; the alternative is a Cognito client in the image (new package, STANDARDS §1).
8. **Unconfirmed: a lost authenticator key on a partial run** (breaker m5): if Cognito turns two-step on at `VerifySoftwareToken` and the last step then fails, the key is lost and the rerun refuses ("an authenticator this job does not know"). **Recommendation:** the tech lead resets that person's two-step (`AdminSetUserMFAPreference`, not in the job's grants) and reruns.
9. **Accepted risk** (breaker m7): `ContentStaffPool` covers every user in staging's own-staff pool, so a main-branch workflow holding the staging role can reset any own-staff password there. Staging only, Sample people only today, and the role's `ResetRun` and stack update already reach further. **Recommendation:** accept for staging; never on production.
