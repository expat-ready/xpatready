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

1. Create the new key at the provider while the old one still works (Stripe: roll the key with an expiry on the old one; Stripe webhooks: add the new endpoint secret, the old stays valid for the overlap; Zoom and BoldSign: add a second credential). **Database:** two login roles take turns (`app_a`, `app_b`, both members of the one role that owns the grants): set a new password on the role **not** in use, put that role's address in `DATABASE_URL`, and deploy (the owner's address: `xr_owner_a` and `xr_owner_b`, §3a); the old tasks keep the old role until they stop. Never `ALTER ROLE … PASSWORD` on the role in use: the running tasks' new connections would fail, or the new tasks would, whichever side of the deploy it falls.
2. Put the new value in its Secrets Manager secret (a new version of the same secret; the task definition points at the secret, so it does not change).
3. Start a new deployment (ECS rolling update, minimum healthy 100%): new tasks start with the new value and pass `/api/health` before the old tasks stop. A task that fails to start leaves the old ones serving; the deployment's log names the bad setting.
4. When every task runs the new deployment, revoke the old key at the provider (database: set a random password on the role no longer in use, so it is ready for the next turn and no old copy can sign in).
5. Record the rotation (date, which setting, who) in the engineering log. Never the value.

## 3a. The owner's own login role (RDS-OWNER-LOGIN-ROLE; staging first, production on hold)

`xr/<stage>/DATABASE_OWNER_URL` (the migration task, and the service's job runner as `DATABASE_URL`) signs in as the RDS admin `xr_admin` today (staging's own error in `prisma/migrations/20261122030000_pf8b_f5_grant_loop/migration.sql`), so a change of the admin's password stops both. These steps move it to an owner role of its own, with §3's two-role turns, and no downtime. `xr_admin` is then used only by a person, in an emergency (it keeps `xr_owner`'s rights for that).

* `xr_owner` (NOLOGIN) owns the database, its tables and functions, and runs every migration after `20261118090000_csw1_firm_id`. It has no CREATEROLE, BYPASSRLS, CREATEDB, SUPERUSER or REPLICATION, and ADMIN on no role. Every migration after CS-W1 applies without them (`tools/rds-shape-check.sh`). Only two migrations make roles, and so need CREATEROLE and BYPASSRLS: `20261116013000_pf12_firm_walls` and `20261118090000_csw1_firm_id`. The admin applies those (staging: done long ago). On PostgreSQL 16+ a role's maker keeps ADMIN on it, and nobody on RDS can take that back. An owner that made the wall roles could make `xr_app` a member of the BYPASSRLS reader.
* **Not narrower than the admin's address on data:** `xr_owner` is a member of `xr_wall_reader` (SET), as the admin is, because migrations hand the wall functions to the reader. So a session on the owner's address can still `SET ROLE xr_wall_reader`, a BYPASSRLS role, and read every firm's rows. The admin's address could do the same before; this row narrows role-making and the admin password, not data access. The owner's address stays as secret as the admin's.
* `xr_owner_a` and `xr_owner_b` (LOGIN) take turns in the owner's address. Each starts every session as `xr_owner` (`ALTER ROLE … SET role`), so every object a migration or the job runner makes is `xr_owner`'s and the PF-12 checks that name `current_user` name `xr_owner`; on its own a login role holds no right.
* The SQL is `deploy/owner-role.sql`. It is one transaction: on an error nothing is done, and run again it changes nothing new. It stops with a `stopped:` line, changing nothing, when:
  * CS-W1 is not applied yet;
  * the reader is a member of the admin (PF-12's loop; the line names the chain);
  * a role made outside the script holds something extra (another member of `xr_owner`, a login role in another role, `xr_owner` in a role outside the app's, a database-level start role).
  It clears an expiry (`VALID UNTIL`) on a login role.
* **Locks:** the hand-over takes every table's lock until it commits. It waits at most 10 s for each lock (`lock_timeout`). Meanwhile, and until it commits, app queries on the tables it already holds wait too. Run it at a quiet minute; after a lock time-out nothing has changed, so run it again.

Under the founder's own AWS session, from a place that reaches the database privately with `psql` 16 or newer. **Not known from the repository:** how a person reached staging's database as the admin before (the way `xr_app`'s password was set); that path is used here too. Never a password or an address in a command line, a file or a log: `psql` asks for the admin's password (from the RDS-managed or CDK-made admin secret, read in the console by the founder), and `\password` takes each new one typed and sends it hashed. **Staging only** (STATE's production hold).

0. Take the SQL file into the place you run `psql` from: the same sparse checkout as §7 (`git sparse-checkout set ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/deploy`), then `cd` into `…/prototype/studio`, so `deploy/owner-role.sql` is found.
1. Before: §8 step 1's command (below, the same) prints `xr_admin`. `echo "exit $?"` 0.
2. As the admin: `psql -v ON_ERROR_STOP=1 -f deploy/owner-role.sql "host=<the instance's endpoint> dbname=<the database> user=xr_admin sslmode=require"; echo "exit $?"`. Expect `owner-role.sql: xr_owner owns database …` and exit 0. Any `stopped:` line: nothing changed; send the line to the tech lead.
3. A new `psql` session as the admin (the same address as step 2, no `-f`): `\password xr_owner_a`, a new random password (`openssl rand -hex 32 | pbcopy` on the Mac, or into CloudShell's clipboard, pasted, never saved: hex needs no URL-encoding in step 4); then `\password xr_owner_b` with another, which nobody keeps (the role waits for the next turn). Check: `select rolname, rolcanlogin, rolcreaterole, rolbypassrls from pg_roles where rolname like 'xr\_owner%';` gives `xr_owner f f f`, `xr_owner_a t f f`, `xr_owner_b t f f`. Also `select roleid::regrole, member::regrole, admin_option from pg_auth_members where member = 'xr_owner'::regrole;` shows no `t` in `admin_option`.
4. Put `xr_owner_a`'s address (`postgresql://xr_owner_a:<password>@<endpoint>:5432/<database>?sslmode=require`, the same host, port, database and options as the current value) as a new version of `xr/staging/DATABASE_OWNER_URL` (§3 step 2: the console's Plaintext tab, never Key/value). The task definitions point at the secret, so they do not change.
5. §3 step 3: a new deployment of the service (`aws ecs update-service --cluster <staging cluster> --service <staging service> --force-new-deployment; echo "exit $?"`), then the next migration task reads the new address. `curl -fsS https://app.staging.lab.expatready.com/api/health/ready; echo "exit $?"` answers 200 with `"status":"ok"` once every task runs the new deployment.
6. The migration task as the new role: run it once (the deploy's own one-off migration step, `RUNBOOK-deploy.md`) and note its exit code; `prisma migrate deploy` ends `No pending migrations to apply.` or applies the pending ones as `xr_owner`.
7. **Last: §8 step 1 prints the new role's name.** The same command as RDS-ROTATION-INSIGHTS's §8 step 1 (it prints the user name only; the value stays in memory):
   `aws secretsmanager get-secret-value --region ca-central-1 --secret-id xr/staging/DATABASE_OWNER_URL --query SecretString --output text | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let u;try{u=new URL(s.trim()).username}catch{console.log("not a URL (value not shown)");process.exit(1)}console.log(u||"(no user name)")})'; echo "exit $?"`
   It must print `xr_owner_a` with exit 0. Then §8 (the admin password's rotation) may go ahead.
8. Write `deploy/evidence/rds-owner-role-staging-<UTC date>.md`: each step with its exit code and the lines it printed. Never a value.

**The next turn** (§3 step 1 with these roles): set a new password on the role not in use (`\password xr_owner_b`), put `xr_owner_b`'s address in the secret, deploy; when every task runs it, `\password xr_owner_a` with a random value nobody keeps.

**Rollback:** before step 4, nothing uses the new roles: leave them. After it, put the previous version of the secret back (`aws secretsmanager update-secret-version-stage … --move-to-version-id <previous>`) and deploy; `xr_admin` keeps `xr_owner`'s rights, so the old address still reaches every table.

**Production:** the same steps, only after the hold in STATE is lifted and on the founder's word. On its empty database the first migration task runs as the admin, as staging's did (it applies every migration then on main, the two that make roles among them), and only then come these steps. That way the admin, not `xr_owner`, makes the wall roles. `tools/rds-shape-check.sh` proves both orders: admin up to CS-W1 only, and admin up to all but the last 3.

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
