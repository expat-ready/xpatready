# Review: STAGING-SEED part 2 (staging's wall user by a dispatched job), round 1

Branch `claude/runtime-staging-wall`. **Head reviewed: 23b73086158585a489c784c10f455d432812c800.** I started on 05fa9b6f0b5c5e5e31bfb5d91feefb11cb7bfafe. Commit 23b7308 changes only records: it renames `.github/workflows/staging-wall-user.yml` to `product/screens/STAGING-SEED-2/staging-wall-user.yml.proposed` with the same bytes (git reports 100 % similarity) and edits the PR body and one RUNBOOK line. I reviewed the `.proposed` file as the workflow. The code and tests are byte-identical between the two heads. This is not a screen, so the screen-review sections (D1–D20, the BIC table, walks) do not apply. **Journey score: not applicable.** No page or step that a person sees changes, so there is no journey to walk or score.

**Summary: 3 Important, 3 Nit, 1 Pre-existing.** This is a risky PR (permissions, a pipeline file). REVIEW.md §5 applies: each Important must be fixed, or resolved with a one-line reason, before Approve.

## Tests run (this copy, live AI off, US$0)
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_wall_owner.ts`: **17/17, exit 0** (local PostgreSQL 18 on 127.0.0.1:54329 was up).
* `npx tsx --tsconfig api/tsconfig.json tests/check_staging_wall_user_job.ts`: **22/22, exit 0**.
* `deploy/cdk`, `node --test test/deploy-access.test.ts test/estate.test.ts`: **29/29 pass, exit 0**. This includes the new pool-tag test.

## The tech lead's four conditions (Lead 6, #6466 comment 7644711279)
1. **The guard reads the environment: met.** `tools/first-owner.ts` `inTaskSettingsRefusal` (lines 64-69) refuses unless the process's own `identityConfig()` has environment `test`, identity `cognito`, and a pool equal to `--expect-pool`. It runs before any read. In the job, the pool comes from the stack's `AppPoolstaff…` resource and is never read from the task. The existing refusals stay: production, a firm whose staff have signed in (which covers the smoke user's firm), and no seat. Each refusal has its own test (check_staging_wall_owner.ts, sections 1-2), and the right pool does not open the guard in production. The token test is weaker than asked: see I3.
2. **Rights exactly as (d): not met** (I1, I2). From the service authorization reference, read today:
   * `ecs:RunTask` takes `task-definition*` and `ecs:cluster`: correct.
   * `secretsmanager:PutSecretValue` takes `Secret*`: correct. Note: `list_awssecretsmanager.html` now redirects (301) to `list_secretsmanager.html`.
   * `cognito-idp:AdminSetUserPassword` and `cognito-idp:AdminGetUser` take `userpool*` and `aws:ResourceTag/${TagKey}`: correct.
   * The estate tags every pool `xr:stage` (`estate.ts:41`, `Tags.of(this)`), and the new estate test proves it for all six pools.
   * **`ecs:DeregisterTaskDefinition` has no resource type** (I2).
3. **Idempotent, with a dry run that is on by default: met for (c) as written.**
   * When the secret's wall user signs in, the job exits 0 before any task or write (tested).
   * The dry-run input defaults to true, and the dry run reports whether the firm exists or is refused (exit 3 → "ask the tech lead").
   * The wording "writes nothing" overstates it (N3).
   * Recovery after a part-way failure has a gap (N2).
4. **No secret is printed, and none is put on a command line: met.**
   * Password: generated, masked, and sent only through `file://` (`--cli-input-json`).
   * Bearer: in a file, sent with `-H @file`.
   * TOTP key and code: in files or shell variables, handled only by shell builtins and openssl reading stdin.
   * Secret value: piped, then put with `--secret-string file://`.
   * curl's stderr goes to a file, and AWS errors are cut down to the exception name.
   * The job test checks that no password, key, token or smoke secret appears in its output.

**Runner against the real app and stack (checked; no finding):**
* Doors: `POST session/sign-in` returns `{step, attempt, key?}` (sign-in.ts:5, 257). `POST session/sign-in/code` returns `{token}`. `POST session/sign-out` is `@AnyStaff`. `GET me/terms` returns `{pending[]}`. `POST me/terms/accept {versionIds}` takes 1-10 uuids and returns `pending` (terms/service.ts:50, 110).
* The task-copy steps follow deploy.yml lines 175-227 almost line for line (same outputs, `AppMigrateSecurityGroup` with all outbound open, `assignPublicIp=DISABLED`, the 3-failed-polls rule).
* The copy is `AppTask…`, not `AppMigrate…`, so the task role holds the staff pool's `AdminCreateUser` (service.ts:102, 327), and `STUDIO_PUBLIC_URL` and the sealing key come along.
* The container is `studio` (service.ts:289). The log stream `studio/studio/<task id>` in `/xr/staging/app` matches `streamPrefix: "studio"` (service.ts:314) and `observability.ts:68`.
* The image holds `tools/`, `ports/` and tsx (Dockerfile: the whole `prototype/` is copied, dev packages are kept, WORKDIR is studio).
* PassRole: the copied roles are `xr-staging-*`, which the existing `MigrationRoles` grant covers.

## Findings
**I1 — Important — the Cognito grant is wider than (d) (bug class: over-broad IAM grant).**
* Where: `deploy/cdk/lib/deploy-access.ts:97`.
* (d) says `AdminSetUserPassword`/`AdminGetUser` "on the staging staff pool only", and the Lead's condition 2 says "nothing wider". The grant is `userpool/*` with `xr:stage=staging`. That covers all three staging pools (`staff`, `own-staff`, `clients`; service.ts:282) and any future staging pool. So the staging deploy role could set any staging client's password.
* RUNBOOK §2 says "on staging's pools only", but the PR body presents this as "(d)" without naming the widening (never deviate silently).
* Fix, either of:
  * Add a pool tag (for example `xr:pool=staff` on the staff pool in service.ts `pool()`) and a second `StringEquals` on it, plus a mutation case in deploy-access.test.ts and the estate test.
  * Or resolve it in one line with the tech lead's OK on #6466.

**I2 — Important — `WallOwnerDeregister` scopes an action that has no resource type (bug class: IAM grant AWS cannot match; claim not proved).**
* Where: `deploy/cdk/lib/deploy-access.ts:96`.
* The ECS reference lists `DeregisterTaskDefinition` with an empty resource column (only `*` matches). A statement on `task-definition/xr-staging-wall-owner:*` therefore never allows the call.
* Effect: every run leaves an ACTIVE `xr-staging-wall-owner` revision and prints the WARN at `tools/staging-wall-user.sh:37/158`.
* The PR body's "Docs read … DeregisterTaskDefinition" and "then deregisters the copy" claim the opposite. The job test's fake `aws` cannot show this.
* Fix: drop the statement and say the copies stay (no cost; the WARN goes), or keep it marked "Unconfirmed, the job warns", as main's `TaskDefinitionDeregister` is. Correct the PR body either way. Do **not** widen it to `*`: that would let the staging role deregister production's task definitions.

**I3 — Important — the "token never printed or logged" test does not cover the real path (bug class: test proves nothing).**
* Where: `tests/check_staging_wall_owner.ts:121-126`.
* The spawned process runs only the refused path (`PLATFORM_ENVIRONMENT=local`, exit 2), so no token ever exists in it.
* The in-process check after the real run looks only for the token's **hash** and the `invitation#t=` link. A plain `console.log(token)` in `acceptInTask` or main would pass.
* The tech lead asked for the task's stdout/stderr to be grepped for the token.
* Fix: after the real run, sha256 every `[A-Za-z0-9_-]{43}` string in `printed` (and in audit lines) and assert none equals `token_hash`. Then prove the test fails with a planted `console.log(token)` (a mutation line in the PR).

**N1 — Nit — `AdminGetUser` is granted but the job never calls it.** `deploy-access.ts:97`; the job's only Cognito call is `admin-set-user-password` (staging-wall-user.sh:163). It was listed in (d), so it is not a breach. Dropping it is narrower.

**N2 — Nit — a part-way failure is not resumable (bug class: partial failure).** `tools/first-owner.ts:89-96`. `firstOwner` commits the invitation before `session.accept` runs. If the accept throws (Cognito error, lock timeout), a rerun gets "already has an open first-Owner invitation; use --resend" (exit 2) until the invitation expires 72 h later. The "tell the tech lead" words appear only in the token-not-read branch (line 92). Name it in the exit-2 words or in the runbook.

**N3 — Nit — the dry run's words say "writes nothing".** `staging-wall-user.sh:150`. The dry run still registers, runs and (tries to) deregister a task definition. When a wall user exists, it also signs in and out, which writes sessions and audit lines. "Writes no app data and no secret" is accurate.

**P1 — Pre-existing — main's `TaskDefinitionDeregister` has the same no-resource problem as I2.** `deploy-access.ts:79`. It is already marked "Unconfirmed". It belongs in a later row, not this PR.

## Questions (left out, for the Lead)
* The workflow is now only proposed (`.yml.proposed`). The four live "Done when" steps cannot start until the founder or the Lead adds it. The PR already asks who does.
* A narrower path: the task role already holds `AdminSetUserPassword` on the staff pool. If the task set the password itself, `WallUserPassword` would not be needed at all. That is the tech lead's choice, not a finding.

**Verdict: Changes.** Fix or resolve I1, I2 and I3; N1–N3 are optional.

Reviewer: Changes 23b73086158585a489c784c10f455d432812c800
