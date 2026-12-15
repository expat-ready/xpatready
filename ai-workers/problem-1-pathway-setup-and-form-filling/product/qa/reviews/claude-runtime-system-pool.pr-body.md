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
Filled in once the build is green.

Docs read: none yet.

Mutation: to come.

Explainer: not applicable (no screen change).

## Checks
To come.

## Questions
To come.
