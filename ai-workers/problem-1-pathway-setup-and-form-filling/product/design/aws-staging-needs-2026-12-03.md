# What a first staging deploy from CI needs (facts from the worktree)

Read-only. Worktree `.claude/worktrees/pipeline-second-change-5a5a86`, HEAD `35dbe525e1` (workflow and deploy files identical to `origin/main` at merge-base `6cee989eea`).

Paths: `W` = `.github/workflows/`, `S` = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`, `D` = `S/deploy`, `C` = `S/deploy/cdk`.

Sources read: `D/RUNBOOK-deploy.md`, `D/RUNBOOK-secrets.md`, `D/RUNBOOK-restore.md` (listed, not needed for a deploy), `C/README.md`, `C/bin/*`, `C/lib/{app,estate,service,backup,edge,observability,deploy-access}.ts`, `W/deploy.yml`, `W/deploy-synth.yml`, `W/demo-update.yml`, `S/tools/rollback.sh`, `S/tools/deploy-smoke.sh`, `.claude/approvals.yml`. Also, for what already exists in AWS: `product/reports/aws-staging-proof-2026-11-22.md` on the branch `origin/aws/2026-11-22-staging-proof` (commit `bcc9a66650`, 24 Nov; **not on main**), read with `git show`.

No AWS call and no GitHub settings read was made. Prices are from memory and from that report's own list-price lines: **every price is "to confirm on aws.amazon.com"**.

---

## The five findings that matter most

1. **`deploy.yml` has never run** (GitHub API: `total_count: 0` for the workflow, read 3 Dec 2026).
2. **A staging deploy through `deploy.yml` needs production's estate too.** The build job pushes the image to `xr-staging-studio` **and** `xr-production-studio` and fails if either is missing (`W/deploy.yml:107-112`); the gate refuses to start without a valid `AWS_PRODUCTION_DEPLOY_ROLE_ARN` (`:56`). The ECR repository `xr-production-studio` is created only by the stack `xr-production` (`C/lib/service.ts:110-117`). The proof report shows only `xr-staging` and `xr-staging-copy` in the account on 24 Nov (its Step 20, "R1.1 all regions").
3. **The smoke test is expected to fail today, so the first deploy would put the earlier image back.** `deploy-smoke.sh` fails when `/api/health/ready` names no environment (`S/tools/deploy-smoke.sh:56-64`); `S/api/src/platform/observability/health.ts` has no "environment" in it (0 matches; last changed 15 Nov). The runbook says so: "PF-8d merges before the first deploy" (`D/RUNBOOK-deploy.md:43`). No row or file named PF-8d was found in `BACKLOG.md`, `STATE.md` or `qa/CAPABILITIES.md`.
4. **Much of staging already existed on 24 Nov** (proof report): the account, the CDK bootstrap in ca-central-1 and ca-west-1, `xr-staging` in domain mode at `staging.lab.expatready.com`, `xr-staging-copy`, filled secrets, a confirmed on-call address, the service left at 0 tasks, about US$0.18 an hour idle. Whether it still exists must be read in AWS. `C/README.md:3` ("There is no AWS account yet") and the header comments of `estate.ts:4-5` and `service.ts:2` are stale.
5. **Not yet there on 24 Nov, by that report and by the files:** the stack `xr-deploy-access` (GitHub's OIDC provider and the two deploy roles), the seven repository variables, the GitHub environment `production`, and `xr-production`.

---

## 1. What `deploy.yml` does, step by step

Trigger: `workflow_dispatch` only (`:25-26`). `permissions: {}` at the top (`:27`); region fixed to ca-central-1 (`:29-30`). No `environment:` on build or staging; `environment: production` on the production job (`:227`).

**Job `gate`** (`:33-72`, 5 minutes, `contents: read`)
1. Checkout (`:40-42`).
2. Refuses unless the repository is `expat-ready/xpatready` (`:53`) and the start is `workflow_dispatch` on `refs/heads/main` (`:54`).
3. Refuses unless `vars.AWS_STAGING_DEPLOY_ROLE_ARN` matches `arn:aws:iam::<12 digits>:role/xr-github-deploy-staging` (`:55`) and `vars.AWS_PRODUCTION_DEPLOY_ROLE_ARN` matches `…:role/xr-github-deploy-production` (`:56`). **Both** are needed even for staging.
4. Reads its own file with PyYAML and fails if the five shared steps of `staging` and `production` differ (`:59-70`).
5. Outputs the commit (`:71`).

**Job `build`** (`:74-115`, 30 minutes, `id-token: write`)
1. Checkout of that commit (`:84-87`).
2. AWS credentials by OpenID Connect, by hand with curl and `aws sts assume-role-with-web-identity`, audience `sts.amazonaws.com`, one hour, with the **staging** role (`:80, 88-98`). No third-party action.
3. `docker buildx build --pull --platform linux/amd64 -f S/Dockerfile`, tagged `git-<sha12>-r<run>-<attempt>`, pushed to both repositories (`:104-108`); reads the digest from each and fails if they differ (`:109-112`); writes the digest to the summary (`:115`).

**Job `staging`** (`:117-219`, 120 minutes, `id-token: write`, group `deploy-staging`, never cancelled, `:124`)
1. Checkout; credentials (`:134-144`).
2. Notes the digest running now: `rollback.sh --current --stage staging` reads the stack's `ImageDigest` parameter (`:145-151`; `S/tools/rollback.sh:44-54`).
3. Migration (`:152-193`): finds the one ECS cluster and the one `AppMigrate…` task definition of stack `xr-staging`; reads the stack outputs `AppMigrateSecurityGroup…` and `AppAppSubnets…`; copies the task definition with only the image digest changed, family `xr-staging-migrate-deploy`; `ecs run-task` on Fargate, no public address; polls every 10 s for up to 45 minutes; deregisters the copy; fails unless the container's exit code is 0. Prisma's own lines stay in CloudWatch `/xr/staging/app`.
4. Credentials again (`:194-204`), because a session lasts one hour.
5. `rollback.sh <digest> --stage staging` (`:205-206`): a CloudFormation `update-stack --use-previous-template` with only the digest parameter changed, then `wait stack-update-complete` (`S/tools/rollback.sh:58-72`). ECS replaces the tasks; the circuit breaker rolls back a digest whose tasks fail `/api/health/live`.
6. Smoke test (`:207-219`): `deploy-smoke.sh "$STAGING_URL"` with `SMOKE_EXPECT_ENVIRONMENT=test`, `SMOKE_INSECURE=$STAGING_SELF_SIGNED`, `SMOKE_FIRM_URL=$STAGING_FIRM_URL`. On failure it puts the earlier digest back with `rollback.sh` and ends red; if the earlier digest equals the new one it stops and says choose one by hand.

**Job `production`** (`:221-328`): `needs: staging`; waits for the environment's reviewer; production's role; refuses a digest staging does not run now (`:250-254`); then the same five steps and the smoke test with `PRODUCTION_URL` and `PRODUCTION_FIRM_URL`.

The deploy changes the image only. A change to the estate (`C/`) is deployed by hand with `cdk deploy` from CloudShell (`D/RUNBOOK-deploy.md:78`).

`deploy-synth.yml` is separate and needs no AWS: on a PR that changes `C/**` and on every push to main it runs `npm ci`, `npm audit --omit=dev --audit-level=high`, `npm run synth`, `npm test` (`W/deploy-synth.yml:52-59`). `demo-update.yml` moves the demo on the founder's Mac after every merge (`W/demo-update.yml:16, 23-51`); it has nothing to do with AWS, but it is the model of a push-to-main deploy with a health check and a smoke walk.

---

## 2. Every prerequisite before a first staging deploy

"Repo" = can be verified from the repository. "AWS" / "GitHub" = must be read in the AWS account or in GitHub's settings.

### 2.1 AWS account and bootstrap

| # | Prerequisite | Where it is defined | Verify in | State on 24 Nov (proof report; not re-read) |
|---|---|---|---|---|
| 1 | An AWS account, with the founder's sign-in; CloudShell in ca-central-1 | `D/RUNBOOK-deploy.md:11-13` | AWS | Exists (report line 30) |
| 2 | CDK bootstrap (`CDKToolkit`) in **ca-central-1** (the estate) and in **ca-west-1** (the backup copy stack) | Implied by `cdk deploy`; the roles pass `cdk-*-cfn-exec-role-<account>-ca-central-1` (`C/lib/deploy-access.ts`, grant `StackRole`) and read `/cdk-bootstrap/*/version` (grant `BootstrapVersion`) | AWS: `aws cloudformation describe-stacks --stack-name CDKToolkit` in both regions | Both `CREATE_COMPLETE` (report line 31-32) |
| 3 | Stack `xr-staging-copy` (ca-west-1), deployed before `xr-staging` | `C/lib/app.ts:13-16` | AWS | `CREATE_COMPLETE` |
| 4 | Stack `xr-staging` (ca-central-1), deployed by hand with `cdk deploy` and two CloudFormation parameters: `OnCallEmail` (no default, `C/lib/observability.ts:73-78`) and `ImageDigest` (no default, `C/lib/service.ts:118-122`) | `C/README.md:92-98`; `D/RUNBOOK-deploy.md:11` | AWS | `UPDATE_COMPLETE`, domain mode, service desired 0 |
| 5 | The stack must run a **real** image digest already, or the first deploy has no way back: on a failed smoke test the workflow calls `rollback.sh <previous>`, and `rollback.sh` refuses a digest that is not in the repository (`S/tools/rollback.sh:36-38`) | code | AWS: `bash tools/rollback.sh --current --stage staging` | A real digest of main `cc349dcfe` (report Step 20) |
| 6 | The service's task count at 2 in the **template**: `deploy.yml` reuses the previous template, so a stack last deployed with `-c xr:serviceTasks=0` stays at 0 tasks and the smoke test finds nothing | `C/lib/service.ts:101-103, 259`; `S/tools/rollback.sh:58-61` | AWS: the ECS service's desired count in the stack | The template was deployed with 0 (`cdk deploy 0`, Step 20); 2 tasks were set only by `update-service`. **A `cdk deploy` with `xr:serviceTasks=2` is needed first.** |
| 7 | Stack `xr-production` (at least its ECR repository `xr-production-studio`), or a change to `deploy.yml`'s build job | `W/deploy.yml:107-112`; `C/lib/service.ts:110-117` | AWS | **Not there** (only `xr-staging` stacks listed) |

### 2.2 The OIDC provider and roles (the one new AWS step)

| # | Prerequisite | Where | Verify in |
|---|---|---|---|
| 8 | Stack `xr-deploy-access`: `npm ci --ignore-scripts && npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access` in CloudShell, folder `C` | `D/RUNBOOK-deploy.md:13-17`; `C/bin/deploy-access.ts` | AWS |
| 9 | If the account already has GitHub's provider (`aws iam list-open-id-connect-providers`), add `-c xr:oidcProviderArn=<arn>`; an account holds one provider per issuer | `D/RUNBOOK-deploy.md:17`; `C/lib/deploy-access.ts:86-90` | AWS |
| 10 | Role `xr-github-deploy-staging`: trusts only `repo:expat-ready/xpatready:ref:refs/heads/main`, audience `sts.amazonaws.com`, one-hour sessions | `C/lib/deploy-access.ts:37-40, 95-100` | Repo (the template, `npm run synth:access`); AWS (that it is deployed) |
| 11 | Role `xr-github-deploy-production`: trusts only `repo:expat-ready/xpatready:environment:production` | same | same |
| 12 | The stack's outputs `StagingRoleArn` and `ProductionRoleArn` | `C/lib/deploy-access.ts:105` | AWS |

The stack creates both roles in one deploy; there is no staging-only form.

### 2.3 GitHub settings

**Repository variables** (Settings → Secrets and variables → Actions → **Variables**; none is a secret; `W/deploy.yml:17-21`, `D/RUNBOOK-deploy.md:18`):

| Variable | Used at | Needed for staging? |
|---|---|---|
| `AWS_STAGING_DEPLOY_ROLE_ARN` | `deploy.yml:50, 80, 128` | Yes |
| `AWS_PRODUCTION_DEPLOY_ROLE_ARN` | `:51, 233` | Yes: the gate refuses without it (`:56`) |
| `STAGING_URL` | `:209` | Yes: unset is an error and a rollback (`:214-215`) |
| `STAGING_SELF_SIGNED` | `:211` | `1` only in no-domain mode (self-signed certificate); empty in domain or edge mode |
| `STAGING_FIRM_URL` | `:212` | Optional: without it check 5 is a SKIP (`S/tools/deploy-smoke.sh` header) |
| `PRODUCTION_URL` | `:319` | Only for production |
| `PRODUCTION_FIRM_URL` | `:321` | Only for production (required there) |

**Repository secrets:** none for the deploy. The runbook's check: Settings → Secrets holds no `AWS_*` secret (`D/RUNBOOK-deploy.md:21`).

**Environments:** exactly one name in `deploy.yml`: `production` (`:227`), with required reviewer the founder, "Prevent self-review" on, deployment branches: selected, `main` only (`D/RUNBOOK-deploy.md:19`). Staging uses no environment. (`qa-pr-opener` is another workflow's environment.)

**Why the environment matters before the first run, even for staging only:** the production job starts as soon as staging is green. GitHub creates an environment that a job names if it does not exist yet, with no protection rule (GitHub's documented behaviour; not something the repo can show). Production's role trusts exactly that subject. So `production` must exist with its reviewer **before** the first run. If `xr-production` does not exist, an approved production job fails at `rollback.sh --current --stage production`; an unapproved one stays waiting and the run stays open.

All of 2.3 is verifiable only in GitHub's settings (or with `gh variable list`, `gh api repos/…/environments`), not from the repo.

### 2.4 Domain, DNS, certificates (three modes; pick one)

| Mode | How | DNS and certificate | Smoke URL |
|---|---|---|---|
| Domain (default; what ran on 22-24 Nov) | `-c xr:domain=<base>`; staging's zone is `staging.<base>` (`C/lib/service.ts:104-105`; the proof report's finding D1) | The stack makes a public hosted zone, a wildcard record `*.staging.<base>`, a DNS-validated ACM certificate `*.staging.<base>`, an SES identity with DKIM, MAIL FROM and DMARC (`service.ts:229-238, 270-272, 312-314`). By hand: add the stack's `NameServers` output as NS records at the parent zone (`C/README.md:77`). The certificate validates only after that. | `https://<name>.staging.<base>` (the proof used `www.staging.lab.expatready.com`) |
| No-domain (F3, staging only) | `bash bin/self-signed-cert.sh` then `-c xr:domain=none -c xr:certArn=<arn>` (`C/README.md:84-99`) | None. Self-signed certificate imported into ACM, valid 90 days (`C/bin/self-signed-cert.sh:12`). No mail, no firm addresses. | `https://<LoadBalancerHost>`, with `STAGING_SELF_SIGNED=1` |
| Edge (CloudFront) | `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id>`; read the prefix list id first (`C/README.md:101-112`; `D/RUNBOOK-deploy.md:41`) | None. CloudFront's own certificate. No mail, no firm addresses, no passkeys. | `https://<EdgeAddress>` |

Switching modes on a live stack replaced the load balancer and failed on 22 Nov (proof report, Step 2b-2c); staying in the mode the stack is in avoids that.

Repo: the three modes and their guards. AWS / the registrar: which mode the stack is in, the NS records, the certificate's state.

### 2.5 Database

Created by the stack: RDS PostgreSQL 18.3, `db.t4g.medium` on staging, single zone, 50 GB growing to 500 GB, encrypted, 35-day backups, TLS forced, in isolated subnets (`C/lib/estate.ts:56-79`). The admin password is generated into Secrets Manager (`:76`).

By hand, once (in no runbook as a list; the proof session did it):
* Two database addresses as secrets: `xr/staging/DATABASE_OWNER_URL` (the table owner; migrations and the job runner) and `xr/staging/APP_DATABASE_URL` (the app role `xr_app`) (`C/README.md:76`; `C/lib/service.ts:31-40, 133`).
* The first `prisma migrate deploy` ran on 24 Nov ("All migrations have been successfully applied", Step 20). A migration left failed in `_prisma_migrations` blocks every later deploy until `prisma migrate resolve` (`D/RUNBOOK-deploy.md:65-68`).

### 2.6 Secrets in AWS Secrets Manager (names exact; `xr/staging/<NAME>`)

Created by the stack with a placeholder the app refuses; a value must be supplied before any task starts (`C/lib/service.ts:126-144`; `D/RUNBOOK-secrets.md:7-26`):

`DATABASE_OWNER_URL`, `APP_DATABASE_URL`, `PLATFORM_STRIPE_SECRET_KEY`, `PLATFORM_STRIPE_WEBHOOK_SECRET`, `PLATFORM_BOLDSIGN_API_KEY`, `PLATFORM_ZOOM_CLIENT_ID`, `PLATFORM_ZOOM_CLIENT_SECRET`, `PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN`, `PLATFORM_SECRET_BOX_KEYS`, `PLATFORM_SECRET_BOX_KEY_VERSION`.

Made by AWS, nobody supplies them: `PLATFORM_FILES_LINK_KEY` (`service.ts:137-143`) and the database admin secret.

Staging runs as `PLATFORM_ENVIRONMENT=test` (`service.ts:107`), where **every** setting is required and a live Stripe key is refused (`D/RUNBOOK-secrets.md:16, 26`). So staging needs Stripe test keys, a BoldSign key and Zoom app values that the loader accepts. Two tasks ran healthy on 23 and 24 Nov, so accepted values were in place then; whether they are real vendor test keys is not in the repo.

Repo: the names. AWS: that each holds a value (never print it).

### 2.7 Manual first-time steps, in one list

1. CDK bootstrap in both regions (done on 21-22 Nov by the report).
2. `cdk deploy xr-staging-copy`, then `cdk deploy xr-staging … -c xr:serviceTasks=0` with `OnCallEmail` and an `ImageDigest` (`C/README.md:93-98`).
3. NS records at the parent (domain mode), or the self-signed certificate (no-domain), or the prefix list id (edge).
4. Supply the ten secrets.
5. Confirm AWS's e-mail link for the on-call address (`C/README.md:63`).
6. A first image in `xr-staging-studio` and a first migration. On 21-24 Nov the image was built by a temporary CodeBuild project the founder approved each time, then deleted (report lines 38-42, Step 20); `deploy.yml` replaces that with a build on GitHub's runner.
7. `cdk deploy xr-staging … -c xr:serviceTasks=2`.
8. `cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access`.
9. The seven variables and the `production` environment in GitHub.
10. For `deploy.yml` as written: `xr-production-copy` and `xr-production` too.

---

## 3. What the CDK stacks create, per stage

One estate stack per stage plus one copy stack (`C/lib/app.ts:10-18`). Resource names carry the stage.

| Group | Staging | Production | Code |
|---|---|---|---|
| KMS | Data key `alias/xr-<stage>-data`; a key for the home backup vault; a key for the copy vault (ca-west-1). 3 keys. | same | `estate.ts:39-44`; `backup.ts:35-54` |
| Network | VPC over 2 zones; public, app (egress) and data (isolated) subnets; **1 NAT gateway** | **2 NAT gateways** | `estate.ts:46-54` |
| Database | RDS PostgreSQL 18.3, **`db.t4g.medium`, single zone**, 50 GB (max 500), 35-day backups, deletion protection | **`db.m7g.large`, Multi-AZ** | `estate.ts:56-79` |
| Files | Buckets `documents`, `exports`, `imports` (KMS, versioned, old versions 35 days) + an access-log bucket (90 days) | same | `estate.ts:87-118` |
| Logs and alarms | Log group `/xr/<stage>/app` (90 days, retained), 11 metric filters, 9 alarms, SNS topic `xr-<stage>-on-call` with one e-mail subscription | same | `observability.ts:36-49, 67-80` |
| Image | ECR repository `xr-<stage>-studio` (immutable tags, scan on push, KMS). **No lifecycle rule**: images are never expired. | same | `service.ts:110-117` |
| Secrets | 10 placeholder secrets + link key + database admin secret = 12 by the code (the report counted 13 on 22 Nov) | same | `service.ts:126-144`; `estate.ts:76` |
| Sign-in | 3 Cognito pools (`staff`, `own-staff`, `clients`), Essentials plan, one app client each | same | `service.ts:159-183` |
| Service | ECS cluster with Container Insights; Fargate service, **2 tasks of 1 vCPU and 2 GB** (staging may be 0), x86-64; a migration task definition of 0.5 vCPU and 1 GB (runs only during a deploy) | 2 tasks, never 0 | `service.ts:187-266` |
| Load balancer | Internet-facing ALB in 2 public subnets; HTTPS 443 and a redirect on 80 (or, in edge mode, 80 from CloudFront only) | same | `service.ts:241-304` |
| Domain mode only | Route 53 zone, wildcard record, ACM certificate, SES identity, DMARC record | same | `service.ts:229-238, 270-272, 312-314` |
| Edge mode only | CloudFront distribution (`PriceClass_100`), 3 policies, a log bucket (90 days) | same | `edge.ts:57-116` |
| Backups | Home vault, daily plan at 07:00 UTC over the database and 3 buckets, kept 35 days, each copied to the ca-west-1 vault and kept 35 days | same | `backup.ts:67-79` |
| Copy stack (ca-west-1) | KMS key + locked vault only | same | `backup.ts:57-65` |
| `xr-deploy-access` (once, not per stage) | OIDC provider (or the existing one), 2 roles, 2 policies | | `deploy-access.ts:83-108` |

All sizes are marked Sample in the code ("no load measured").

---

## 4. Rough monthly cost of a staging stage (ESTIMATE)

**An estimate, not a bill.** 730 hours a month. Unit prices are approximate list prices for ca-central-1 from memory and from the proof report's lines; **each one: to confirm on aws.amazon.com**. Cost Explorer was never read (the report says so).

| Item | Arithmetic | About, US$ a month |
|---|---|---|
| RDS `db.t4g.medium`, single zone | 730 h × about 0.07 to 0.09 (to confirm) | 51 to 66 |
| RDS storage, 50 GB general purpose | 50 × about 0.13 (to confirm) | 6 to 7 |
| NAT gateway × 1 | 730 × about 0.05 (to confirm) + per-GB processing | 37 to 45 |
| Load balancer | 730 × about 0.025 (to confirm) + capacity units | 18 to 22 |
| Public IPv4 × 3 (2 on the load balancer, 1 on the NAT) | 3 × 730 × about 0.005 (to confirm) | 11 |
| Fargate, 2 tasks × (1 vCPU + 2 GB), all month | 730 × about 0.11 for both (to confirm) | 80 |
| KMS keys × 3 | 3 × about 1.00 (to confirm) | 3 |
| Secrets Manager × 12 or 13 | × about 0.40 (to confirm) | 5 |
| CloudWatch: log ingestion, 9 alarms, 11 custom metrics, Container Insights | volume not measured | 5 to 25 |
| S3, ECR (about 1 GB an image), AWS Backup storage in 2 regions, Route 53 zone (about 0.50), SES | small on Sample data | 2 to 10 |
| Cognito, 3 pools, Essentials | per monthly active user; a free allowance is believed to cover a test stage (to confirm) | about 0 |
| **Total, 2 tasks all month** | low 51+6+37+18+11+80+3+5+5+2; high 66+7+45+22+11+80+3+5+25+10 | **about 220 to 275** |
| **Total, 0 tasks (idle)** | the same without Fargate | **about 140 to 195** |

Cross-check with the proof report's own estimate: idle about US$0.18 an hour (RDS about 0.09, NAT about 0.05, load balancer about 0.025, three IPv4 about 0.015) = about US$131 a month for those four items; two tasks add about US$0.11 an hour = about US$80; together about US$0.29 an hour = **about US$212 a month** before the small items. Same range.

Edge mode adds CloudFront: per request and per GB, small for a test stage (to confirm).

**If `deploy.yml` stays as written, production's estate must exist too.** Rough, less certain, to confirm: `db.m7g.large` Multi-AZ about 0.35 to 0.40 an hour (about 255 to 290), storage 50 GB Multi-AZ (about 13), 2 NAT (about 73), load balancer (about 18), 4 public IPv4 (about 15), 2 tasks always (about 80), small items (about 20 to 40): **about US$475 to 530 a month more**, with no users on it.

With an automatic deploy on every merge, ECR storage grows: no lifecycle rule (`service.ts:110-117`), about 1 GB an image (report: 1,059,784,911 bytes unpacked), pushed to two repositories; layers shared between images are stored once per repository. About 0.10 per GB-month (to confirm).

---

## 5. Risks for a first run

1. **Smoke test fails on the environment check** until the ready answer names the environment (finding 3). Every run would deploy, fail, roll back, end red.
2. **The build job fails** if `xr-production-studio` does not exist (finding 2).
3. **No approval on production** if the `production` environment is created by the workflow instead of by hand (2.3).
4. **`xr-production` cannot start at 0 tasks.** `xr:serviceTasks=0` is refused for production (`service.ts:103`; `estate.ts:133`), and the README's own reason for 0 on a first deploy is that tasks started on placeholder secrets crash, trip the circuit breaker, and the rollback leaves retained names (`C/README.md:92`). The image repository is also made by the same stack, so no image digest can be in it at the first create. How production's first create is meant to pass is not written in the README or the runbooks. **Open question.**
5. **Four AWS behaviours are "Unconfirmed"** in the runbook, each first proven by the first deploy: GitHub's provider without a thumbprint; CloudFormation updating with the stack's own execution role; a push to a KMS-encrypted ECR repository without a KMS grant on the pusher; one digest for one build pushed to two repositories (`D/RUNBOOK-deploy.md:7`). The role's grants are exact (`deploy-access.ts`, `grantsFor`), so one missing permission stops the run with AWS's refusal naming it; the fix is a code change to `C/` plus a hand `cdk deploy` of `xr-deploy-access`.
6. **A staging token is an account administrator** (accepted by the founder for Stage 1 only, 30 Nov; `D/RUNBOOK-deploy.md:73-76`): staging's role may call `UpdateStack`, and any workflow that runs on main can get that token. No real client data in production until staging and production are in separate accounts.
7. **Template at 0 tasks** (2.1 row 6): the image update succeeds and the smoke test finds no app.
8. **The one-hour session:** a rollout plus a smoke-test rollback that runs past an hour after the last credential fetch cannot put the earlier digest back by itself (`D/RUNBOOK-deploy.md:77`).
9. **A failed or half-applied migration** stops this and every later deploy until resolved by hand from a one-off task (`D/RUNBOOK-deploy.md:59-70`). Migrations are assumed additive; nothing blocks a non-additive one (`W/safety.yml` is report-only).
10. **Mode switch:** changing the domain mode replaces the load balancer and failed once (2.4).
11. **Standing cost** runs whether or not anyone deploys (section 4); the stack keeps its database, buckets, keys, secrets and log group when deleted (`RemovalPolicy.RETAIN` / `SNAPSHOT`), and a re-create then collides with the fixed names (`C/README.md:64`).
12. **Sign-in on staging:** the proof's signed-in smoke step was skipped because the Cognito sign-in chain was not built on 23 Nov (report, R1.5 table). `deploy-smoke.sh` does not sign in (it checks the stand-in is off), so this does not block the deploy, but a person could not use staging without it. Current state of that chain not read here.

---

## 6. What a `push`-to-main trigger for staging would change in `deploy.yml`

No AWS change is needed for the trust: a push run on main has the subject `repo:expat-ready/xpatready:ref:refs/heads/main`, the one staging's role already trusts (`C/lib/deploy-access.ts:38`).

| # | Change | Lines | Why |
|---|---|---|---|
| 1 | Add `push: { branches: [main] }` to `on:` (optionally with `paths:` for `S/**`, as `skeleton.yml:22-42` lists what goes into the image) | `W/deploy.yml:25-26` | the trigger |
| 2 | The gate's test: accept `push:refs/heads/main` beside `workflow_dispatch:refs/heads/main` | `:54` (and the message) | today it refuses every other event |
| 3 | Production only by hand: `if: github.event_name == 'workflow_dispatch'` on job `production` | `:221-227` | otherwise every merge leaves a run waiting for the founder's approval and e-mails the reviewer. A job-level `if` does not touch the shared-steps check (`:65-69`, it compares steps) |
| 4 | Decide what the build pushes on a push run. Today every run pushes to both repositories (`:107-112`) with staging's role | `:99-115` | on a push run production's copy is only storage; skipping it needs a branch in that step, and production's "same digest in both" check (`:112`) then applies to hand runs only |
| 5 | A concurrency group for the build, or for the whole workflow | add near `:27` or `:74-79` | `build` is in no group; only `staging` is (`:124`: one running, one waiting, a newer run replaces the waiting one). Each merge would build and push an image even when its staging job is then replaced. The newest 20 pushes to main span 02:42 to 04:52 UTC on 3 Dec: about 9 merges an hour |
| 6 | Header and runbook words | `:1-6`; `D/RUNBOOK-deploy.md:20, 25`; the comment in `deploy-access.ts:7-8` | they say "by hand from main only" |
| 7 | Nothing in `deploy-access.ts`'s trust, grants or tests | none | subjects unchanged |

Effects to weigh, from the files:
* Every merged migration reaches staging's database with no person in between; a failed one blocks all later deploys (risk 9).
* Until the ready answer names the environment, every push run is red (risk 1).
* The exposure of risk 6 is unchanged (any workflow on main could already get the token), but the deploy then runs unattended.
* The run is on main's head only; a red run is a red check on main, as `deploy-synth.yml:11-13` describes for itself.
* `deploy.yml` is under `.github/**`: Claude Approvals blocks it with no override, so the founder merges this change by hand (`.claude/approvals.yml:155-163`). No test in `S/tests`, `C/test` or `product/tools` was found that pins the trigger.

---

## 7. To get to a first staging deploy, in order

**F** = needs the founder (AWS sign-in, payment, or a decision). **L** = the Lead or a lane can do it from the repo.

1. **F (decision): staging alone, or staging and production together?** `deploy.yml` as written needs production's repository and role (finding 2), at about US$475 to 530 a month more (estimate), and production's first create has an open question (risk 4). The alternative is a small change to `deploy.yml` (build pushes to staging only on a staging-only run; production by hand later).
2. **F (AWS sign-in, read-only):** read what exists now: `CDKToolkit` in both regions, `xr-staging`, `xr-staging-copy`, the service's desired count, `rollback.sh --current --stage staging`, the mode (the stack's outputs: `NameServers`, `LoadBalancerHost` or `EdgeAddress`), that each secret holds a value, the month's bill so far.
3. **F (decision): the mode and address for staging** (keep `staging.lab.expatready.com`, no-domain, or edge) and so the value of `STAGING_URL`.
4. **L:** merge the row that makes `/api/health/ready` name the environment (the runbook's "PF-8d"; no such row found: it may need writing). Without it step 11 ends red.
5. **L:** if step 1 chose staging alone, the `deploy.yml` change; if the push trigger is wanted, section 6 in the same PR. **F: merges it by hand** (`.github/**`).
6. **F (AWS sign-in, CloudShell; starts or keeps standing cost, about US$220 to 275 a month with 2 tasks, estimate):** if staging is missing or at 0 tasks in its template: `cdk deploy xr-staging-copy` then `xr-staging` with the chosen mode, `OnCallEmail`, the current digest and `-c xr:serviceTasks=2`; secrets first if they are placeholders (`D/RUNBOOK-secrets.md`).
7. **F (AWS sign-in; only if step 1 chose both):** `xr-production-copy` and `xr-production`, after risk 4 is answered.
8. **F (AWS sign-in, CloudShell):** `npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access` (with `-c xr:oidcProviderArn=` if the provider exists); note the two role ARNs.
9. **F or the Lead in GitHub's settings:** the variables `AWS_STAGING_DEPLOY_ROLE_ARN`, `AWS_PRODUCTION_DEPLOY_ROLE_ARN`, `STAGING_URL`, and `STAGING_SELF_SIGNED=1` only in no-domain mode; check no `AWS_*` secret exists.
10. **F (he is the reviewer):** create the environment `production` with the founder as required reviewer, self-review prevented, `main` only, **before** the first run.
11. **F or the Lead:** Actions → deploy → Run workflow on `main`. Watch: gate, build (the first proof of the ECR and KMS "Unconfirmed" points), migration, service, smoke.
12. **L:** record the run, the digest and the smoke output in the repository (P-557); fix any refused permission in `C/lib/deploy-access.ts` and have step 8 re-run.
13. **F (decision, later):** separate AWS accounts for staging and production before any real client data (`D/RUNBOOK-deploy.md:74-76`); an ECR lifecycle rule if deploys become automatic.

---

## What can be verified where

| From the repo | Only in AWS | Only in GitHub settings |
|---|---|---|
| The workflow's steps and refusals; the roles' trust and grants (templates by `npm run synth:access`, tests in `C/test`); every resource the stacks create; secret and variable **names**; the three modes | That the account, bootstrap and stacks exist now; the stack's mode, digest and task count; that secrets hold values; the provider; the role ARNs; DNS delegation and certificate state; the bill | That the seven variables are set; that no `AWS_*` secret exists; that `production` exists with its reviewer and branch rule; the ruleset on main |

## Open questions

1. Does `xr-staging` still exist as the proof left it on 24 Nov, and in which mode?
2. Staging alone or with production (step 1)? And how is `xr-production`'s first create meant to pass with 2 tasks and no image (risk 4)?
3. Where is the row for the ready answer's environment field ("PF-8d")?
4. Are the Stripe, BoldSign and Zoom values on staging real test keys?
5. Is the push-to-main trigger wanted for every merge, or only for merges that change what goes into the image?
