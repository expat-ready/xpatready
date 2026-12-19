# Runbook: deploy, roll back, a failed migration

PF-8c · checklist C20 · NFR5-04; RFP "Runbooks" (line 378) and "Availability" · P-875 (the founder approves production deploys), P-583 (GitHub-owned actions only) · workflow `.github/workflows/deploy.yml` · scripts `tools/rollback.sh`, `tools/deploy-smoke.sh` · roles `deploy/cdk/lib/deploy-access.ts`

For the engineer and the founder. No AWS key is stored in GitHub: the workflow gets one-hour credentials by OpenID Connect. Nothing below is a secret: the role ARNs and the URLs are plain repository variables. Two roles: staging's (trusted for `main` only) and production's (trusted only for a job in the `production` environment, which GitHub starts only after the founder approves), so the approval is enforced by AWS too.

**Unconfirmed** (no AWS account in the build lane, P-821; the AWS documentation site is unreachable from it): that AWS accepts GitHub's provider without a thumbprint; that CloudFormation runs an update of a CDK-deployed stack with the stack's own execution role (the roles may pass it to CloudFormation in case AWS asks); that pushing to a KMS-encrypted ECR repository needs no KMS grant on the pusher; that ECR keeps one digest when the same build is pushed to two repositories in one `buildx --push`. The first deploy proves each one; a refusal names the missing permission.

## 1. Once: the founder's AWS step (after this PR merges; the Lead runs it with the founder, P-875)

Prerequisites: the estate stack `xr-staging` is deployed by `cdk deploy` from CloudShell (PF-8a, PF-8b; `deploy/cdk/README.md`), so the stack runs updates with the CDK bootstrap's execution role. `xr-production` too, once production is switched on.

**Production is optional (3 Dec 2026, founder: staging alone first).** While the variable `AWS_PRODUCTION_DEPLOY_ROLE_ARN` is not set, a deploy needs nothing of production: the build pushes to `xr-staging-studio` only and the production job is skipped (shown as skipped, not failed; no approval is asked). To switch production on later, in this order: deploy the production stacks (`xr-production-copy`, then `xr-production`, which makes `xr-production-studio`); create the `production` environment with its reviewer (step 3); set `PRODUCTION_URL` and `PRODUCTION_FIRM_URL`; set `AWS_PRODUCTION_DEPLOY_ROLE_ARN` last. From the next run the workflow behaves as §2 describes.

1. **The roles.** In CloudShell (ca-central-1), in a clone of `main`, folder `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk`:
   ```bash
   npm ci --ignore-scripts && npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access
   ```
   If the account already has GitHub's provider (`aws iam list-open-id-connect-providers`), add `-c xr:oidcProviderArn=<its ARN>`. The stack prints `StagingRoleArn` and `ProductionRoleArn`.
2. **The repository variables** (GitHub → Settings → Secrets and variables → Actions → **Variables**, not Secrets): `AWS_STAGING_DEPLOY_ROLE_ARN` = `StagingRoleArn`; `AWS_PRODUCTION_DEPLOY_ROLE_ARN` = `ProductionRoleArn` (leave it unset while staging deploys alone); `STAGING_URL`; `STAGING_SELF_SIGNED=1` while staging runs the self-signed certificate (no-domain mode); `PRODUCTION_URL`; `PRODUCTION_FIRM_URL` (a firm that exists in production); `STAGING_FIRM_URL` once staging has its domain.
3. **The production environment** (Settings → Environments → New environment `production`): required reviewer **the founder** (P-875; the on-call person too, if the founder names one, P-551), "Prevent self-review" on, deployment branches and tags: **selected**, `main` only.
4. **No deploy by tag (Lead 6 on #4426).** The workflow starts only on `main` (a push, or by hand), and no role trusts a tag: a tag can point at an unmerged commit whose own copy of the workflow would run. Deploy by tag is a later row (a tag ruleset, plus a check run by `main`'s copy that the tag's commit is on `main`).
5. **No keys:** check that Settings → Secrets holds no `AWS_*` secret.

## 2. Deploy

1. **Staging deploys itself** on each push to `main` that changes the studio folder or `deploy.yml` (L-PIPE10, 8 Dec 2026); a records-only or qa-only merge starts no run. A newer merge replaces a run still waiting, never the one building or deploying. A failed deploy is a red `deploy` run on `main`. **Production never deploys on a push**: its job shows skipped.
   **By hand** (the only way production deploys, and a way to redeploy staging): Actions → **deploy** → Run workflow, branch `main` (any other branch is refused).
2. The workflow builds the image once, pushes it to `xr-staging-studio` and `xr-production-studio` (staging's only while production is off, §1), and names it by digest from then on (the run's summary shows the digest).
3. **Staging:** the digest it runs now is noted; the migration task (`prisma migrate deploy`) runs from the new image (up to 45 minutes); then the service is pointed at the digest (`tools/rollback.sh <digest> --stage staging`); then the smoke test. **A failed smoke test puts the noted digest back** by itself and stops the run.
4. **Production** waits for the founder's approval (GitHub e-mails the reviewer). Approve only after staging's smoke test is green. The job refuses a digest that staging no longer runs (a late re-run of an older deploy). Then the same steps on production, a failed smoke test again putting the noted digest back.

One staging deploy and one production deploy run at a time. A newer run replaces one that is still waiting in the queue (GitHub keeps one waiting run per group), never one that is deploying.
5. The deploy is done when the production smoke test prints `every check passed` (staging's, while production is off) and, after a stack deploy on a stage with a domain, step 6 reads `RSA_2048_BIT` twice.
6. **After a stack deploy on a stage with a domain: prove the DKIM key is 2048-bit (PL-4, STAGING-DKIM-UNBLOCK).** The template sets no DKIM key length (no `DkimSigningAttributes`): SES's Easy DKIM default is 2048 bits, and SES refuses a "change" to the length already set (400 "The requested key length preference was already set", which rolled back every staging deploy on 15 Dec after PL-4 pinned it). So synth only refuses a length other than 2048, and the live key is proven here, read-only, from CloudShell (`<domain>` is the identity's name: `staging.<xr:domain>` on staging, e.g. `staging.lab.expatready.com`; `<xr:domain>` on production):
   ```bash
   aws sesv2 get-email-identity --email-identity <domain> --region ca-central-1 --query 'DkimAttributes.[CurrentSigningKeyLength,NextSigningKeyLength]'
   ```
   It must read `RSA_2048_BIT` **twice** (current key and next key). Anything else (`RSA_1024_BIT`, or a value missing) is a finding for the tech lead: keep the output, change nothing by hand.

What the smoke test checks (`tools/deploy-smoke.sh <url>`): HTTPS only, plain HTTP redirected; `/api/health/ready` 200 naming the expected environment (`production`; staging `test`), never `local`; the local stand-in sign-in issues no token and a stand-in-shaped token answers 401; the first page loads; a firm address answers as that firm and serves its booking page; on staging (PF-8cs), the smoke staff user signs in through our own sign-in page (password, then authenticator code), `GET /api/platform/me` answers 200, and sign-out ends the session (the token then answers 401). Then, still signed in (check 6b, STAGING-SEED, report only), when the smoke firm's case list is empty the smoke user opens **one** Sample case through the app's own `POST /api/runtime/cases` (client login Client A (simulated), principal "Sample Seedcase") on the first released combination ready for cases, with the idempotency key `staging-seed-1-<combination>`: a second deploy opens nothing. With no released combination it prints `WARN  seed: staging holds no released combination` and never fails the deploy (the follow-up then carries one Sample combination through the app's own release path, Lead 4 on #6466). load-sec3 and checks 7 and 8 read that case. That step is a SKIP naming its reason when the secret below cannot be read (absent, no grant, no credentials, no `aws`), and on production; a wrong code FAILS with the page's own words. Run it by hand at any time:
```bash
SMOKE_FIRM_URL=https://<firm>.<domain> bash tools/deploy-smoke.sh https://<production host>
```
```bash
SMOKE_EXPECT_ENVIRONMENT=test SMOKE_INSECURE=1 bash tools/deploy-smoke.sh https://<staging LoadBalancerHost>
```

**The smoke staff user (PF-8cs; the founder, once, staging only):** a staff member of a Sample firm on staging, signed in once through our own page so the authenticator app is set up (keep the key Cognito shows at set-up), then held in one secret in ca-central-1 that only the staging deploy role may read (`SmokeStaffRead`, after `xr-deploy-access` is deployed again: §1):
```bash
aws secretsmanager create-secret --region ca-central-1 --name xr/staging/SMOKE_STAFF_TOTP --secret-string file://smoke-staff.json
```
`smoke-staff.json` (delete it afterwards) is `{"email": "…", "password": "…", "totpKey": "<the base32 key>"}`. The script makes the code itself and prints no value. Cognito takes a code once: a second run within the same 30 seconds is refused. With `SMOKE_INSECURE=1` (the self-signed certificate) the password and code go over a certificate that is not checked: keep the smoke user a Sample staging user with no other access. Until the secret exists the step is a SKIP, so a deploy never fails for its absence. Its secrets live check (PF-8s, S8) lists this secret as not one of the stack's: an exception for the tech lead to record.

**The wall user (SEC-1, P-999; staging only):** check 8 of the smoke test shows the walls between firms live. It needs a staff member of a **second** Sample firm (never the smoke user's firm), made the way the smoke user was: `node tools/first-owner.js --firm <the other Sample firm's key> --email <an address that receives mail>` as a one-off task on the service's own task definition (the image is compiled and has no tsx, DD-3), the invitation accepted, a password set and the authenticator app set up through our own page (keep the key Cognito shows). It lives in the **same** secret, as its `"wall"` field, so the staging role's one read grant (`SmokeStaffRead`) covers it and no access change is needed: `{"email": "…", "password": "…", "totpKey": "…", "wall": {"email": "…", "password": "…", "totpKey": "<the base32 key>"}}`. Add it without printing the secret (CloudShell; `wall.json` is `{"email","password","totpKey"}` of the wall user, deleted afterwards):
```bash
aws secretsmanager get-secret-value --region ca-central-1 --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text | jq -ce --slurpfile w wall.json '. + {wall: $w[0]} | select((.email|type)=="string" and (.wall.totpKey|type)=="string" and ((.wall.email|ascii_downcase) != (.email|ascii_downcase)))' > merged.json && aws secretsmanager put-secret-value --region ca-central-1 --secret-id xr/staging/SMOKE_STAFF_TOTP --secret-string file://merged.json; rm -f merged.json wall.json
```
**The wall user by job (STAGING-SEED part 2, Lead 6 on #6466; replaces the hand steps above once its grants are deployed and its workflow is added from `product/screens/STAGING-SEED-2/staging-wall-user.yml.proposed`):** Actions → `staging-wall-user` → Run workflow, from `main`, after the staging deploy of the merge that brought it (the task needs `--accept-in-task` in staging's image). The first dispatch keeps **dry_run** ticked: it runs `tools/first-owner.ts --accept-in-task --dry-run` in a one-off copy of the service's task (family `xr-staging-wall-owner`; the copy stays registered, since AWS allows no deregister grant narrower than every task definition) and says whether `sample-demo` (the seed's Demo firm (Sample), 20 seats; Lead 11: `sample-solo`'s one seat is taken) is on staging and may take its first Owner, writing no app data and no secret. If it says the firm is not on staging (exit 3), or refuses it (its seat taken, staff signed in), stop and ask the tech lead on #6466. With dry_run unticked, `tools/staging-wall-user.sh` invites and accepts the firm's first Owner inside the task (no email; the task refuses unless its own `PLATFORM_ENVIRONMENT` is `test` and its pool is the stack's staff pool), sets a new password (Cognito `AdminSetUserPassword` on staging's staff pool only, `WallUserPassword`), sets up the authenticator and accepts the pending terms through our own sign-in and me/terms routes, proves a fresh sign-in, then merges the `"wall"` field with the guard above (`SmokeStaffWrite`). It prints no secret. Run again, it sees the wall user sign in, lists any pending terms as a WARN (accepting them later is a separate, named run) and changes nothing; a wall user in the secret that does not sign in, is not `WALL_EMAIL` or is not on the firm is a FAIL that changes nothing (the tech lead decides). Grants: `deploy/cdk/lib/deploy-access.ts`, staging only, one `cdk deploy` of `xr-deploy-access` by the founder.

**The staging Sample-data reset by job (L-PIPE11 route A2, Lead 9, 14 Dec; once its workflow is added from `product/screens/L-PIPE11-A2/staging-reset.yml.proposed`):** Actions → `staging-reset` → Run workflow, from `main`, `dry_run` true first (the reset's refusals, then which Sample firms and streams are there), then false (the Sample firms, their front office and settings, the five provincial streams). It runs `tools/staging-reset.ts` as one task of the service's own task definition in staging's cluster (`tools/staging-reset-task.sh`), prints the task's log and exits with its code (0 done, 1 a step failed, 2 refused, 3 the job could not run the task). Needs the grants `ResetRun` and `ResetLogRead`: redeploy `xr-deploy-access` as in step 1 once their PR is on `main`. Never with a staging deploy or staging walk queued or running, and never in the same minutes as `load-sec3` (shared group `staging-security-scans`; dispatch only when that group is idle: GitHub keeps one pending run per group, so a newer pending run drops an older one).

No hand edits of the staging wall-user secret while a dispatch runs (Secrets Manager has no compare-and-set; the job's known limit).

The command refuses a wall user with the smoke user's own email (its sign-out would end the smoke user's session). The wall user must be its firm's Owner (it needs the lead keys, so a refusal is the wall and not a missing permission). Then every staging deploy's smoke test prints one line per wall (`PASS  walls: firm B …: refused (404) …`) and `walls: N of N walls held`; a 403 is "not shown", never held. Check 8 is **report only** (like check 7): a breach prints `WARN  walls: BREACH …` and never rolls staging back. It writes nothing to firm A's cases; on a broken wall, firm B's take, close or note may land on the Sample probe lead (that is the breach it reports). Firm A's one Sample probe lead ("Sample Wallprobe") is added at the first run and re-read at every later one (a fixed request id). Until the field exists the step is a SKIP.

**Edge mode (PF-8cf, `deploy/cdk/README.md` "Edge mode"):** the stage's URL is `https://<EdgeAddress>` (CloudFront's own certificate, so no `SMOKE_INSECURE`). Before the first edge deploy, in this order: read CloudFront's origin-facing prefix list id and check its name is `com.amazonaws.global.cloudfront.origin-facing` (synth checks only the id's shape); deploy staging with `-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<the SES-verified address>`; smoke-test staging at its `EdgeAddress`; production only after the founder's OK on A556's cost. Production on its edge address has no firm address, so the smoke test's firm check (required for production) cannot pass there until a later row decides it (PF-8cf part 2 notes). **Once production runs on CloudFront, every production deploy carries the same four values** (`-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<the SES-verified address>`; without `xr:sesSender` synth stops, SES-SENDER): without `xr:edge` the command line builds production in domain mode and the distribution is replaced, its address lost for good (a refusing guard is a later row).

**AWS WAF in edge mode (AWS-WAF, `deploy/cdk/README.md` "AWS WAF"):** from this row on, an edge-mode `cdk deploy xr-<stage>` needs `-c xr:wafMode:<stage>=<count|block>` (the stage's current mode: once it is `block`, every deploy carries `block`) and `-c xr:webAclArn:<stage>=<the WebAclArn output of xr-<stage>-waf>` as well as the values above. Without either the app builds no home stack in edge mode, and the deploy stops with "no stack matches" (safe: no distribution goes out without its web ACL, and no blocking ACL goes back to count). The first time: `cdk deploy xr-<stage>-waf` with the same values and `-c xr:wafMode:<stage>=count` (it deploys `xr-<stage>-waf-logs` first), read its `WebAclArn` output, then `cdk deploy xr-<stage>` with it. `block` comes after the count week. Production waits for the founder's cost yes and STATE's production hold.

**Staging WAF, step by step (tech lead on #7026; the founder or the desk, from a clone of `main` in `deploy/cdk`, with the founder's credentials; staging only).** Staging must already run in edge mode (PF-8cf, above); if it does not, step 1's second diff shows a whole new distribution: stop there. First install the pinned tools and set staging's usual edge values once, as an array (works in zsh and bash):
```bash
npm ci
```
```bash
EDGE=(-c xr:domain=none -c xr:edge=cloudfront -c xr:cfPrefixList=<pl-id> -c xr:sesSender=<the SES-verified address>)
```

1. Diff first. The diffs must show only the new `xr-staging-waf-logs` and `xr-staging-waf` stacks and the one `[+] Added: .WebACLId` on `EdgeDistribution`; anything else stops the step and goes to the tech lead.
```bash
npx cdk diff xr-staging-waf "${EDGE[@]}" -c xr:wafMode:staging=count
```
```bash
npx cdk diff xr-staging "${EDGE[@]}" -c xr:wafMode:staging=count -c xr:webAclArn:staging=arn:aws:wafv2:us-east-1:<your 12-digit account number>:global/webacl/xr-staging-edge/00000000-0000-0000-0000-000000000000
```
(Before the web ACL exists, the second diff takes this placeholder ARN, a uuid of zeros; synth checks only the ARN's shape, not the account or the ACL.)

2. Deploy the web ACL in count mode (it deploys `xr-staging-waf-logs` first), read its `WebAclArn` output, then deploy staging with it:
```bash
npx cdk deploy xr-staging-waf "${EDGE[@]}" -c xr:wafMode:staging=count
```
```bash
npx cdk deploy xr-staging "${EDGE[@]}" -c xr:wafMode:staging=count -c xr:webAclArn:staging=<the WebAclArn output>
```

3. A week in count mode, then read the WAF log in `aws-waf-logs-xr-staging-<account>`. Some counted matches are there by design and are ignored: `xr-hooks-rate` (it always counts) and `SizeRestrictions_BODY` (it always counts, uploads are large bodies). Any other counted match on normal use (an upload, a form save, a sign-in), or an office address near 100 sign-in requests in 5 minutes, stops the step and goes to the tech lead; a rule or limit change is a PR merged before block. Otherwise deploy both stacks with `block`:
```bash
npx cdk deploy xr-staging-waf "${EDGE[@]}" -c xr:wafMode:staging=block
```
```bash
npx cdk deploy xr-staging "${EDGE[@]}" -c xr:wafMode:staging=block -c xr:webAclArn:staging=<the WebAclArn output>
```
From then on every deploy of either stack carries `block`. Then the row's two proofs:
* **Sign-in burst:** from an address no one else signs in from (a shared office would be locked out of every sign-in door for up to 5 minutes), send about 150 `POST /api/platform/session/sign-in` requests within a minute with an email that is not a user (so no real or smoke account is locked). The first requests get the app's own refusal; once AWS applies the rate rule (it takes effect after a short delay, so a few requests past 100 may still pass), the rest get **403** from CloudFront. Keep the status codes as the evidence.
* **Stripe:** a signed test webhook sent from the Stripe dashboard (test mode) to staging's hook address still shows **2xx** in its delivery log (the hooks rate rule only counts; blocking with Stripe's list is AWS-WAF-STRIPE-ALLOW).

4. Production stays held (STATE's production hold and the founder's cost yes). Teaching `deploy.yml` the WAF values is a later pipeline row.

**Known gap until PF-8d (Lead 5 on #4426):** `/api/health/ready` does not name the environment today, so the smoke test's environment check is **expected to fail** on every stage, and every deploy puts the earlier digest back, until PF-8d adds `environment` to the ready answer. PF-8d merges before the first deploy.

## 3. Roll back

**By itself:** a failed smoke test puts the digest noted before the deploy back (§2). A digest whose tasks fail their health check trips the ECS deployment circuit breaker; ECS returns to the earlier task definition and the stack update rolls back. The earlier digest keeps serving (the service never drops below two healthy tasks). The workflow run fails at the deploy step and production is not touched when staging fails.

**By hand** (production misbehaves after a green deploy), from CloudShell or a machine with the founder's credentials, in a clone of `main`, folder `…/prototype/studio`:
```bash
bash tools/rollback.sh <earlier sha256:digest>
```
The digest to return to: the deploy run's log line `xr-production runs sha256:… now`, `bash tools/rollback.sh --current` (what runs now), or `aws ecr describe-images --repository-name xr-production-studio --region ca-central-1 --query 'sort_by(imageDetails,&imagePushedAt)[].[imagePushedAt,imageDigest]' --output text`. `--stage staging` for staging; `--dry-run` prints the AWS calls only. Then the smoke test (§2). Target: production back on the earlier digest in under 10 minutes (Sample, to be measured at the first drill).

**Edge mode (PF-8cf):** a failed edge deploy rolls back by CloudFormation. After a green one: staging returns to F3 by deploying without `xr:edge` and `xr:cfPrefixList`, with `xr:certArn` again; production, which has no users before go-live, returns by deploying the previous commit. The distribution is then disabled and deleted (it takes minutes); its address is lost, and a new distribution gets a new one. An image rollback (`tools/rollback.sh`) is the same in edge mode: CloudFront keeps sending to the load balancer.

No migration runs on a rollback. **Migrations are additive** (new tables, new nullable columns, new indexes), so the earlier image runs on the newer schema. A migration that is not additive (a drop, a rename, a NOT NULL on existing rows) must say so in its PR title and carry its own back-out step (the repository's `rollback.sql` beside the migration); roll back the image first, then run that back-out only if the earlier image cannot run on the newer schema.

## 4. A failed migration

The workflow stops at the migration step: **nothing is deployed** and the service keeps running the earlier digest (the migration runs from a copy of the task definition before the stack changes).

1. Read the migration's lines in CloudWatch, log group `/xr/<stage>/app`, stream `migrate/migrate/<task id>` (the run's error names it). The public Actions log shows only the exit code and ECS's reason: Prisma's lines can name the database host.
   If the run says the task **still runs after 45 minutes**, nothing was deployed: let it finish (ECS console, cluster `xr-<stage>-…`), then deploy again; `migrate deploy` skips what is applied.
2. Prisma runs each migration in a transaction where PostgreSQL allows it: a failed one is rolled back and recorded as failed in `_prisma_migrations`; the next `migrate deploy` refuses to run until it is resolved.
   A deregister refused with a warning in the run leaves a revision of `xr-<stage>-migrate-deploy` behind: deregister it by hand (`aws ecs deregister-task-definition`).
3. Fix forward: correct the migration in a new PR (never edit a merged migration), then mark the failed one rolled back so the next deploy applies the fix. From a one-off task with the owner's address (the migration task definition, command overridden):
   `prisma migrate resolve --rolled-back <migration name>`.
4. If a migration half-applied outside a transaction (a `CREATE INDEX CONCURRENTLY`, for example), apply its `rollback.sql` first, then step 3.
5. Deploy again (§2).

## 5. Limits stated plainly
* **Accepted risk, Stage 1 only: a staging token is account administrator.** Both stacks are deployed with one CDK bootstrap, so every CloudFormation update runs as the same execution role (AdministratorAccess by default). Staging's role may call `UpdateStack` on `xr-staging`, and nothing forces the previous template, so a staging token can send any template and act as the account's administrator, **production included, without the founder's approval**. Who can get a staging token: any workflow that runs on `main` (GitHub's subject names the ref, not the workflow), and a workflow change merges on the reviewer's approval. Production's own role is reached only after the founder approves. The fixes, from strongest: separate AWS accounts for staging and production; a staging deploy that does not go through CloudFormation (ECS task definition and service update only); pinning both roles to `deploy.yml` with a custom subject claim (`job_workflow_ref`, a repository setting). **The founder's decision**, as recorded by the tech lead on #4426 (comment 7275869254, 30 Nov 2026):
  > the founder decided at 16:1x IST, 30 Nov, choosing "Accept for Stage 1". He accepts the risk that the staging deploy token can act as account administrator, for Stage 1 only, while production holds no real client data. A new row (separate AWS accounts for staging and production, AWS Organizations, US$0) must be done before any real client data.

  So: no real client data in production until staging and production are in separate AWS accounts (that row's Done when).
* A deploy that runs past an hour after its last credential fetch (a slow migration plus a slow service rollout) cannot run the smoke test's way back: run `tools/rollback.sh` by hand (§3).
* The deploy changes the image only (the stack's previous template). A change to the estate itself (`deploy/cdk/`) is deployed by hand with `cdk deploy` (README), which keeps the running digest (CDK reuses a parameter's previous value).
* **Two digests (DD-3):** the service runs `ImageDigest` (the compiled image) and the stack's migration task definition runs `MigrateImageDigest` (the Dockerfile's `migrate` target, which keeps the prisma CLI and tsx). `tools/rollback.sh` moves both in one update: the migrate digest becomes the serving image's own `<tag>-migrate` image, or `--migrate-digest <sha256:…>`; an image built before DD-3 has none, so the migrate digest stays and the script says so. The first hand `cdk deploy` that adds the parameter passes it: `--parameters MigrateImageDigest=<digest of <tag>-migrate>` beside `ImageDigest` (later hand deploys reuse it).
* **Sign-in and invitation links (PF-8pu):** the stack sets the studio task's `STUDIO_PUBLIC_URL` (domain: `https://app.<domain>`, staging `https://app.staging.lab.expatready.com`; edge: `https://<distribution name>`; no domain: `https://<load balancer name>`); after a `cdk deploy` carrying it, `node tools/first-owner.js --resend` (a one-off task on the service's own task definition) sends a link with no override.
* **A change that adds a required setting goes stack first, image second.** SES-SENDER (R1.1) added `PLATFORM_SES_SENDER`: an image from that commit on refuses to start where the task definition does not set it ("Missing required setting: PLATFORM_SES_SENDER."), and the circuit breaker rolls the deploy back, so every image deploy fails until the stack is updated. After such a merge: first `cdk deploy xr-staging` by hand with the stage's usual values plus `-c xr:sesSender=<the address verified in SES ca-central-1, PF-4bv>` (no domain; README "What `-c xr:domain=none` builds"), which the image running now ignores; then the image deploy. A domain stack sets its sender itself (`no-reply@<domain>`), but still needs the hand `cdk deploy` before the image.
* The circuit-breaker rollback and the 10-minute hand rollback are proven only in the founder's account (PF-8c's Done when, shown once).
