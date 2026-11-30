# Runbook: deploy, roll back, a failed migration

PF-8c · checklist C20 · NFR5-04; RFP "Runbooks" (line 378) and "Availability" · P-875 (the founder approves production deploys), P-583 (GitHub-owned actions only) · workflow `.github/workflows/deploy.yml` · scripts `tools/rollback.sh`, `tools/deploy-smoke.sh` · role `deploy/cdk/lib/deploy-access.ts`

For the engineer and the founder. No AWS key is stored in GitHub: the workflow gets one-hour credentials by OpenID Connect. Nothing below is a secret: the role ARN and the URLs are plain repository variables.

**Unconfirmed** (no AWS account in the build lane, P-821; the AWS documentation site is unreachable from it): that AWS accepts GitHub's provider without a thumbprint; that CloudFormation runs an update of a CDK-deployed stack with the stack's own execution role, so the deploy role needs no `iam:PassRole` for it; that pushing to a KMS-encrypted ECR repository needs no KMS grant on the pusher; that ECR keeps one digest when the same build is pushed to two repositories in one `buildx --push`. The first deploy proves each one; a refusal names the missing permission.

## 1. Once: the founder's AWS step (after this PR merges; the Lead runs it with the founder, P-875)

Prerequisites: the estate stacks `xr-staging` and `xr-production` are deployed by `cdk deploy` from CloudShell (PF-8a, PF-8b; `deploy/cdk/README.md`), so each stack runs updates with the CDK bootstrap's execution role.

1. **The role.** In CloudShell (ca-central-1), in a clone of `main`, folder `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk`:
   ```bash
   npm ci --ignore-scripts && npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access
   ```
   If the account already has GitHub's provider (`aws iam list-open-id-connect-providers`), add `-c xr:oidcProviderArn=<its ARN>`. The stack prints `RoleArn`.
2. **The repository variables** (GitHub → Settings → Secrets and variables → Actions → **Variables**, not Secrets): `AWS_DEPLOY_ROLE_ARN` = the `RoleArn`; `STAGING_URL`; `STAGING_SELF_SIGNED=1` while staging runs the self-signed certificate (no-domain mode); `PRODUCTION_URL`; `PRODUCTION_FIRM_URL` (a firm that exists in production); `STAGING_FIRM_URL` once staging has its domain.
3. **The production environment** (Settings → Environments → New environment `production`): required reviewer **the founder** (P-875; the on-call person too, if the founder names one, P-551), "Prevent self-review" on, deployment branches and tags: **selected**, `main` and the tag pattern `v*`.
4. **Release tags** (Settings → Rules → New tag ruleset): target `v*`, restrict creation, update and deletion to the founder and the Lead. A tag can point at any commit, and the role trusts tags; the gate job refuses a tag whose commit is not on `main`, but the workflow at that commit is the one that runs, so this ruleset is what keeps tags to reviewed code.
5. **No keys:** check that Settings → Secrets holds no `AWS_*` secret.

## 2. Deploy

1. Actions → **deploy** → Run workflow (branch `main`), or push a tag `vYYYY.MM.DD` on a `main` commit.
2. The workflow builds the image once, pushes it to `xr-staging-studio` and `xr-production-studio`, and names it by digest from then on (the run's summary shows the digest).
3. **Staging:** the migration task (`prisma migrate deploy`) runs from the new image; then the service is pointed at the digest (`tools/rollback.sh <digest> --stage staging`); then the smoke test.
4. **Production** waits for the founder's approval (GitHub e-mails the reviewer). Approve only after staging's smoke test is green. Then the same three steps on production.
5. The deploy is done when the production smoke test prints `every check passed`.

What the smoke test checks (`tools/deploy-smoke.sh <url>`): HTTPS only, plain HTTP redirected; `/api/health/ready` 200 naming the expected environment (`production`; staging `test`), never `local`; the local stand-in sign-in issues no token and a stand-in-shaped token answers 401; the first page loads; a firm address answers as that firm and serves its booking page. Run it by hand at any time:
```bash
SMOKE_FIRM_URL=https://<firm>.<domain> bash tools/deploy-smoke.sh https://<production host>
```
```bash
SMOKE_EXPECT_ENVIRONMENT=test SMOKE_INSECURE=1 bash tools/deploy-smoke.sh https://<staging LoadBalancerHost>
```

**Known gap (open question to the tech lead on the PR):** `/api/health/ready` does not name the environment today, so the environment check fails on every stage until the app adds it. No production deploy passes its smoke test before that change.

## 3. Roll back

**By itself:** a digest whose tasks fail their health check trips the ECS deployment circuit breaker; ECS returns to the earlier task definition and the stack update rolls back. The earlier digest keeps serving (the service never drops below two healthy tasks). The workflow run fails at the deploy step and production is not touched when staging fails.

**By hand** (production misbehaves after a green deploy), from CloudShell or a machine with the founder's credentials, in a clone of `main`, folder `…/prototype/studio`:
```bash
bash tools/rollback.sh <earlier sha256:digest>
```
The digest to return to: the deploy run's log line `xr-production runs sha256:… now`, or `aws ecr describe-images --repository-name xr-production-studio --region ca-central-1 --query 'sort_by(imageDetails,&imagePushedAt)[].[imagePushedAt,imageDigest]' --output text`. `--stage staging` for staging; `--dry-run` prints the AWS calls only. Then the smoke test (§2). Target: production back on the earlier digest in under 10 minutes (Sample, to be measured at the first drill).

No migration runs on a rollback. **Migrations are additive** (new tables, new nullable columns, new indexes), so the earlier image runs on the newer schema. A migration that is not additive (a drop, a rename, a NOT NULL on existing rows) must say so in its PR title and carry its own back-out step (the repository's `rollback.sql` beside the migration); roll back the image first, then run that back-out only if the earlier image cannot run on the newer schema.

## 4. A failed migration

The workflow stops at the migration step: **nothing is deployed** and the service keeps running the earlier digest (the migration runs from a copy of the task definition before the stack changes).

1. Read the migration's lines: the run's log shows the last 40; all of them are in CloudWatch, log group `/xr/<stage>/app`, stream `migrate/migrate/<task id>`.
2. Prisma runs each migration in a transaction where PostgreSQL allows it: a failed one is rolled back and recorded as failed in `_prisma_migrations`; the next `migrate deploy` refuses to run until it is resolved.
3. Fix forward: correct the migration in a new PR (never edit a merged migration), then mark the failed one rolled back so the next deploy applies the fix. From a one-off task with the owner's address (the migration task definition, command overridden):
   `prisma migrate resolve --rolled-back <migration name>`.
4. If a migration half-applied outside a transaction (a `CREATE INDEX CONCURRENTLY`, for example), apply its `rollback.sql` first, then step 3.
5. Deploy again (§2).

## 5. Limits stated plainly
* The role may update the two estate stacks through CloudFormation, which acts with the stack's own (administrator) execution role: a token taken from a trusted run could change those stacks, not only their image. What keeps that to reviewed code: the trust (main, `v*` tags, the production environment after approval), the tag ruleset (§1.4), and one-hour credentials.
* The deploy changes the image only (the stack's previous template). A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy` (README), which keeps the running digest (CDK reuses a parameter's previous value).
* The circuit-breaker rollback and the 10-minute hand rollback are proven only in the founder's account (PF-8c's Done when, shown once).
