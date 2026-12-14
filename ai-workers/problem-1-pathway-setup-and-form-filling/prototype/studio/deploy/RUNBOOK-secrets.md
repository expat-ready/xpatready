# Runbook: secrets — supplying them at deploy and rotating them without downtime

PF-24 · SA-8-1, SA-8-3, SA-8-4, BR-4, SA8-D1 (SA-08 §3.1) · code: `api/src/platform/config/settings.ts`, `api/src/platform/secret-box/` · test: `tests/check_pf24_secrets.ts`

For the engineer only. Nobody enters, views or changes a key in the console (SA8-D1). No real value is ever written into git, a ticket, a chat, a log or this file: every value below is a placeholder.

## 1. What the app reads, and where it comes from

The app reads every setting once, at start, from its environment. In the cloud, the ECS task definition (PF-8) injects each one from **AWS Secrets Manager** (ca-central-1) with a `secrets` entry (`valueFrom` = the secret's ARN), never as a plain `environment` value and never in the image (the Dockerfile and `docker history` hold none, PF-7).

| Setting | Secret? | What it is |
|---|---|---|
| `PLATFORM_ENVIRONMENT` | no | required, no default: `test` or `production` in the cloud; `local` on the Mac and in lane copies (`start.sh` and `tools/isolated.sh` set it). Unset or blank: the app does not start |
| `DATABASE_URL` | yes | the PostgreSQL address with its password |
| `PLATFORM_COGNITO_USER_POOL_ID`, `PLATFORM_COGNITO_CLIENT_ID` | no | the staff user pool and its app client (PF-4) |
| `PLATFORM_COGNITO_PASSKEY_CLIENT_ID` | no | PF-4bp part 2: the staff pool's second app client, `Passkey` (passkey sign-in, USER_AUTH and refresh only), set by CDK where the stack has a domain. Optional: unset, passkey sign-in is off on that server |
| `PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET` | yes | that client's secret, `xr/<stage>/PLATFORM_COGNITO_PASSKEY_CLIENT_SECRET`, created by CDK holding the placeholder. **Deploy step (after the stack update that adds the client):** in the Cognito console open the staff pool › App clients › `xr-<stage>-staff-passkey` and copy its client secret into that secret as plain text (never the console's Key/value JSON), then redeploy the service so the tasks read it. Until then the loader reads the placeholder as unset, the app starts, and only the passkey door answers 503 (concept PF-4bp m4). Rotate: the installed SDK (3.1161.0) has `AddUserPoolClientSecret` (up to two active secrets per client, Unconfirmed until the staging proof): add the second secret, put it in this secret, redeploy, then delete the old one; a founder's AWS step, never a lane's |
| `PLATFORM_STRIPE_SECRET_KEY` | yes | `sk_…`/`rk_…`; a live key is refused unless `PLATFORM_ENVIRONMENT=production` |
| `PLATFORM_STRIPE_WEBHOOK_SECRET` | yes | `whsec_…` |
| `PLATFORM_SES_REGION` | no | SES signs with the task's IAM role: there is no SES key |
| `PLATFORM_SES_SENDER` | no | SES-SENDER (R1.1): the address SES sends every email from, an identity verified in SES in that region. Required in test and production (unset: the app refuses to start, naming it). Set by CDK (`cdk/lib/service.ts`): a domain stack sends as `no-reply@<domain>`; with no domain (staging today) the deploy names the address verified by hand (PF-4bv) as `-c xr:sesSender=<address>`, and the task may send only as it. Not a secret, but the founder's own address is never written in the repository. **Order:** deploy the stack with it first (an earlier image ignores it), then the new image |
| `PLATFORM_BOLDSIGN_API_KEY` | yes | the e-signature provider's key |
| `PLATFORM_BOLDSIGN_WEBHOOK_SECRET` | yes | FO-6v part 2: the secret BoldSign signs its webhook calls with (BoldSign's webhook settings). Optional for now: with the API key but without it, BoldSign is not bound and e-signature stays on the stand-in, and the start-up says so by name; both set, BoldSign is bound in any environment. Not yet supplied by CDK (`cdk/lib/service.ts`, a pipeline file the founder merges): staging and production stay on the stand-in until it is. Never the API key's value (refused) |
| `PLATFORM_WHATSAPP_APP_SECRET`, `PLATFORM_WHATSAPP_VERIFY_TOKEN` | yes | FO-11 part (d): the Meta app's secret (Meta signs every WhatsApp webhook call with it) and the verify token typed in Meta's webhook settings. Optional: unset, the WhatsApp webhook answers 503 and Meta's subscription check is refused. Not yet supplied by CDK (`cdk/lib/service.ts`, a pipeline file the founder merges) |
| `PLATFORM_ZOOM_CLIENT_ID` | no | the Zoom app |
| `PLATFORM_ZOOM_CLIENT_SECRET`, `PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN` | yes | the Zoom app's secret and webhook token |
| `PLATFORM_GOOGLE_CLIENT_ID` | no | R1.43 part 0: the Google OAuth web client's id (public: Google shows it on every consent page). Optional, as a pair with the secret: both unset, connecting a Google calendar is off on that server. Staging: set by CDK (`GOOGLE_CLIENT_ID` in `cdk/lib/service.ts`); production: none yet |
| `PLATFORM_GOOGLE_CLIENT_SECRET` | yes | that client's secret. Staging: `xr/staging/PLATFORM_GOOGLE_CLIENT_SECRET`, made by hand on 25 Nov before the stack named it, so CDK **imports it by name** (`STAGE_SECRETS`) and never creates or replaces it; rotate it in Google's console (add a secret, put its value as a new version here, redeploy, then disable the old one in Google). Made by hand, it must be encrypted with the stack's key (`alias/xr-<stage>-data`), the estate's one-key rule (a secret left on the AWS-managed `aws/secretsmanager` key is still readable by the task, so nothing stops: it quietly sits outside the stack's key; only this check finds it), and its value is the plain text Google shows, never the console's Key/value JSON (the loader refuses it). Check both without reading the value: `aws secretsmanager describe-secret --secret-id <the staging Google client secret's name> --query KmsKeyId` gives the key (compare it with the alias's target in `aws kms list-aliases`). Production: none yet |
| `PLATFORM_SECRET_BOX_KEYS` | yes | the key ring for firms' own connection credentials: `version:key` pairs, comma-separated, each key 32 random bytes in base64 |
| `PLATFORM_SECRET_BOX_KEY_VERSION` | no | the version new values are sealed with; must be in the ring |
| `PLATFORM_FILES_LINK_KEY` | yes | PF-F1c: the S3 download links' signing key; made random by Secrets Manager at the first deploy (48 letters and digits), so nobody supplies it. Rotating it ends the links already handed out (they last 5 minutes) |

With `PLATFORM_ENVIRONMENT` `test` or `production`, **every** setting is required: one missing or malformed and the app does not start. The task's log then says, for example, `The app cannot start (PLATFORM_ENVIRONMENT=production). Missing required setting: PLATFORM_ZOOM_CLIENT_SECRET.` It names settings, never values. The fix is always in Secrets Manager or the task definition, never in code.

Secret values never reach a screen, a response, a log line or an audit record (SA-8-3): the app holds each as a `Secret` that prints as `[secret NAME]`; only the adapter that calls the provider reads the value. PF-23's log redaction drops these names (`SECRET_SETTING_NAMES`). Once loaded, the provider keys and the key ring are removed from the process's environment, so a child process (PDF reader, form filler) never inherits them; `DATABASE_URL` stays until `api/src/core.ts` reads it through the loader (a later row).

**Known limit (open, for PF-8):** removing a value from the running process's environment does not erase the environment block the process started with: a child running as the same user can still read it from `/proc/<parent pid>/environ`. Today's container image runs no PDF reader or form filler (Dockerfile: no Python, poppler or qpdf), so no child there handles untrusted files. Before one does, PF-8 chooses one of: the app fetches its secrets from Secrets Manager at start with the task's role (nothing in the task's environment), or untrusted-file readers run as another user or in their own task. A tripwire holds this (PF-8s): `environTripwire` in `api/src/platform/secret-box/stores.ts`, run by `tests/check_pf8s_sealed_stores.ts`, fails while the Dockerfile installs python3, poppler-utils, qpdf, ghostscript or libreoffice and the task definition still injects secrets as environment values (`ecs.Secret.fromSecretsManager` in `deploy/cdk/lib/service.ts`), naming these two ways out.

## 2. Making a secret-box key

A key is 32 random bytes in base64, made on the engineer's machine and pasted straight into Secrets Manager:

```bash
openssl rand -base64 32
```

The ring's value is `<version>:<key>`, newest first by convention, e.g. `2:<new key>,1:<old key>`. Versions are whole numbers that only go up; a version number is never reused for another key.

## 3. Rotating a provider key (Stripe, BoldSign, Zoom, database password) without downtime (SA-8-4, BR-4)

1. Create the new key at the provider while the old one still works (Stripe: roll the key with an expiry on the old one; Stripe webhooks: add the new endpoint secret, the old stays valid for the overlap; Zoom and BoldSign: add a second credential). **Database:** two login roles take turns (`app_a`, `app_b`, both members of the one role that owns the grants): set a new password on the role **not** in use, put that role's address in `DATABASE_URL`, and deploy; the old tasks keep the old role until they stop. Never `ALTER ROLE … PASSWORD` on the role in use: the running tasks' new connections would fail, or the new tasks would, whichever side of the deploy it falls.
2. Put the new value in its Secrets Manager secret (a new version of the same secret; the task definition points at the secret, so it does not change).
3. Start a new deployment (ECS rolling update, minimum healthy 100%): new tasks start with the new value and pass `/api/health` before the old tasks stop. A task that fails to start leaves the old ones serving; the deployment's log names the bad setting.
4. When every task runs the new deployment, revoke the old key at the provider (database: set a random password on the role no longer in use, so it is ready for the next turn and no old copy can sign in).
5. Record the rotation (date, which setting, who) in the engineering log. Never the value.

## 4. Rotating the secret-box key (firms' own credentials: Zoom tokens, calendar tokens, mailbox passwords)

Each stored credential names the key version that sealed it (`sb1.v<version>.…`), so old and new keys can be held side by side while values move.

1. **Add** the new key to the ring, keep the current version: `PLATFORM_SECRET_BOX_KEYS=2:<new>,1:<old>`, `PLATFORM_SECRET_BOX_KEY_VERSION=1`. Deploy (§3 step 3). Every task can now read both; nothing changes yet. (This step matters: if one task sealed with version 2 while another still lacked key 2, that task could not read the value.)
2. **Switch**: `PLATFORM_SECRET_BOX_KEY_VERSION=2`. Deploy. New values are sealed with version 2; old ones still open with key 1.
3. **Re-encrypt** once every task runs the step-2 deployment (an old task still draining could seal a value with version 1 after the job passed): enqueue the re-encrypt job (`enqueueReencrypt` in `api/src/platform/secret-box/reencrypt.ts`; one job per firm on JobPort, keyed by firm, version and round, so enqueuing the same round twice queues nothing new). Each job re-seals that firm's values on the old version, compare-and-set, so a credential the firm changes meanwhile is never overwritten; it walks the firm again, up to 3 passes, for a value changed while it ran. *The command that enqueues it is added with the first store that needs a move; the stores are listed in `api/src/platform/secret-box/stores.ts` (`STORES`; today `msg_mailbox.credential`, PF-19m). Before and after, count the values per key version, read-only, never a value: `DATABASE_URL=<the owner's address, xr/<stage>/DATABASE_OWNER_URL> node_modules/.bin/tsx --tsconfig api/tsconfig.json tools/sealed-store-report.ts` (in the image; on AWS as a one-off task on the migration task definition, whose `DATABASE_URL` is that address) prints one JSON line, per store `sb1` by version, `fake1`, `other` (row ids only) and `empty`. Run it as the owner: the stores are walled (row-level security forced) and the owner on Amazon RDS is neither superuser nor BYPASSRLS, so it counts every firm's rows through `platform_sealed_store_counts` (a narrow read-only count owned by `xr_wall_reader`, EXECUTE for the migration role only; PF-8s part 3b). Run as xr_app it answers `blind` for each store, never 0; `xr_staff_bypass` is never used for it. PF-8s part 2's S7 runs it this way.*
4. **Check**: every re-encrypt job has finished without failure, and `versionCounts` (or the sealed-store report of step 3) reports no value on version 1 in any store. Two kinds of failure, both naming store, row id and reason, never a value:
   * **still on an old version after 3 passes** (a writer kept sealing with the old key, e.g. a rollback and roll-forward, or a task that had not drained): make sure every task runs the current deployment, then enqueue **round 2** (`enqueueReencrypt(…, { round: 2 })`, then 3, …): a new job key, so it queues;
   * **refused** (tampered, or sealed for another owner): investigate those rows before going on (the firm reconnects that service; the row is never silently dropped).
5. **Retire**: remove the old key: `PLATFORM_SECRET_BOX_KEYS=2:<new>`. Deploy. From now on the old key reads nothing; a value still on version 1 would be refused (`KEY_RETIRED`), which step 4 rules out.
6. Destroy the old key's Secrets Manager version once the retention you keep for rollbacks has passed. Record the rotation.

**Rollback:** before step 5, set `PLATFORM_SECRET_BOX_KEY_VERSION` back to the old version and deploy; values already moved stay readable while both keys are in the ring.

**Not yet:** per-firm and per-person KMS keys (NFR5-05) come with X-27, before any Restricted field is stored. Until then this versioned key ring covers connection credentials only.

## 5. If a secret leaks

Rotate it at once by §3 (provider key) or §4 (secret-box key), revoking the old value at step 4 or 5 without waiting for the usual overlap; open a security incident (PF-21c's breach register once built). Check the logs for the value only on the engineer's machine, never by pasting it into a shared tool.

## 6. On the Mac and in lane copies

`PLATFORM_ENVIRONMENT` is required; `local` on the Mac and in lane copies (`start.sh` and `tools/isolated.sh` set it): every setting is optional, and a service whose setting is unset is simply off on that server. A local secret-box key, if a row needs one, is made by §2 and set in the shell that starts the copy; it never goes into a file in the repository. Tests generate their own keys each run (`tests/check_pf24_secrets.ts`).

## 7. Proving it on AWS (PF-8s part 2, R1.15)

On the Mac or in AWS CloudShell (below), under the founder's own AWS session (it refuses when `CI` is set): in `deploy/cdk`, `npm ci`, then `node bin/secrets-live-check.ts --stage staging`. It reads the running service, its secrets (names, keys, rotation; each value once, into memory only, to compare), both roles' policies, the running image by digest (config, history, every layer), `/xr/staging/app` over 14 days (cap 200 MB), and runs two one-off tasks on the migration task definition: the image's start command (the loader must stop it, naming missing settings) and `tools/sealed-store-report.ts`. Rules S1-S8 (`lib/secrets-proof.ts`) judge them; the evidence goes to `deploy/evidence/secrets-live-check-staging-<UTC date>.md`, checked to hold no value. Exit 0 all pass, 1 a rule fails, 2 a reading failed (the call and AWS's error code). Cost: two Fargate tasks of about a minute, about 30 Secrets Manager reads, log reads and one image download (Sample, Unconfirmed: a few cents at most). Production the same way (`--stage production`), only on the founder's word.

**From AWS CloudShell instead of the Mac (part 3, 5 Dec):** CloudShell has 3.8 GB of memory and 2 vCPU; the check streams each image layer and each log page, keeping only their verdicts, and prints one `secrets-live-check: …` line per reading to stderr (time and memory used), so a run that is stopped names the stage it reached. CloudShell needs Node 22.18 or newer (`node --version`; the package's `engines`); if it is older, install a newer Node for the session first. Take only the three folders the check reads, by sparse checkout:

```bash
git clone --filter=blob:none --sparse https://github.com/expat-ready/xpatready.git && cd xpatready
git sparse-checkout set ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/secret-box ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/config
cd ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy/cdk && npm ci && node bin/secrets-live-check.ts --stage staging
```

The evidence file is written under `deploy/evidence/` of that copy: commit it from there or copy its text to the Mac (it holds no value). Exit 137 with no output means the kernel stopped it for memory: the last stderr line names the stage; send it to the tech lead.

## 8. The database admin password: RDS rotates it (RDS-ROTATION-INSIGHTS; staging first, production on hold)

RDS manages `xr_admin`'s password in Secrets Manager. The secret is named `rds!db-…` by RDS and encrypted with the stage key, and RDS rotates it on its own schedule. CDK no longer makes the admin secret (`fromGeneratedSecret`); **the deploy deletes the old CDK-made secret** (`…DatabaseSecret…`, DeletionPolicy Delete), and RDS then holds the only copy. Nothing in the app may read the admin password: a rotation changes it with no overlap, and the deploy itself may already set a new one (Unconfirmed: AWS's page was not reachable from the lane; the CloudFormation property docs in aws-cdk-lib 2.278.0 say only "Specifies whether to manage the master user password with AWS Secrets Manager" and "Can't manage the master user password with AWS Secrets Manager if `MasterUserPassword` is specified"). Performance Insights (stage key, 7 days) and the monthly budget (80 % and 100 % to the on-call address) come with the same deploy.

Under the founder's own AWS session (Mac or CloudShell), in `deploy/cdk` with `npm ci` done. **Staging only** (STATE's production hold).

**Hold on every hand `cdk deploy xr-staging`:** once this section's CDK change is on main, any hand deploy of `xr-staging`, for any row (for example RUNBOOK-deploy.md's "stack first" deploy), carries the rotation. So no hand `cdk deploy xr-staging` runs until step 1 below has printed `xr_owner_a` (or `xr_owner_b`), that is, until RDS-OWNER-LOGIN-ROLE's §3a (its own login role for the owner's address, PR #7039) has been run on staging. The merge-triggered staging deploy reuses the previous template and is not held (`tools/rollback.sh`).

1. **Before anything: which role the app's owner address signs in as.** This prints the user name only; the value stays in memory:
   `aws secretsmanager get-secret-value --region ca-central-1 --secret-id xr/staging/DATABASE_OWNER_URL --query SecretString --output text | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let u;try{u=new URL(s.trim()).username}catch{console.log("not a URL (value not shown)");process.exit(1)}console.log(u||"(no user name)")})'; echo "exit $?"`
   It prints the role name only, never the value (a value that is not an address prints `not a URL (value not shown)`, exit 1). **Expect `xr_owner_a` or `xr_owner_b`** (the owner's login roles from RDS-OWNER-LOGIN-ROLE, §3a, whose last step runs this same command). If it prints **`xr_admin`**, stop: the job runner and the migration task still sign in with the admin password, and the deploy or the first rotation stops them (staging's own error in `prisma/migrations/20261122030000_pf8b_f5_grant_loop/migration.sql`, "role xr_wall_reader is a member of role xr_admin"). Run §3a first, then start here again. Any other role: stop and tell the tech lead.
2. `npx cdk diff xr-staging -c xr:domain=lab.expatready.com -c xr:serviceTasks=1` (the stage's usual values). Expect exactly this and nothing else: the old admin secret and its attachment removed; the database changed in place, with `MasterUserPassword` removed and `ManageMasterUserPassword`, `MasterUserSecret` (stage key), `EnablePerformanceInsights`, `PerformanceInsightsKMSKeyId` (stage key) and `PerformanceInsightsRetentionPeriod` 7 added; one `AWS::Budgets::Budget` added. A replacement of the database means stop.
3. `npx cdk deploy xr-staging` with the same values. The on-call address parameter keeps its value.
4. Read the managed secret and check it: `arn=$(aws rds describe-db-instances --region ca-central-1 --query "DBInstances[?TagList[?Key=='xr:stage' && Value=='staging']].MasterUserSecret.SecretArn" --output text)`, then `aws secretsmanager describe-secret --region ca-central-1 --secret-id "$arn" --query '{key:KmsKeyId,on:RotationEnabled,rules:RotationRules}'`. Expect the stage key (`alias/xr-staging-data`'s target in `aws kms list-aliases`) and rotation on.
5. **One forced rotation:** `aws secretsmanager rotate-secret --region ca-central-1 --secret-id "$arn"; echo "exit $?"`. Then, until the newest version is `AWSCURRENT` (a minute or two): `aws secretsmanager list-secret-version-ids --region ca-central-1 --secret-id "$arn" --query 'Versions[].[VersionId,VersionStages,CreatedDate]'`.
6. **The app's health check after it:** `curl -fsS https://app.staging.lab.expatready.com/api/health/ready; echo "exit $?"` must answer 200 with `"status":"ok"`, both right away and again 5 minutes later (pooled connections have been renewed by then). Then run `bash tools/deploy-smoke.sh https://app.staging.lab.expatready.com` (from the studio folder) and note its exit code.
7. Write `deploy/evidence/rds-rotation-staging-<UTC date>.md`: each command above with its exit code and the version ids and stages. Never a value. Commit it on the row's branch, or paste it in the PR.

Production: the same steps, only after the hold in STATE is lifted and on the founder's word.
