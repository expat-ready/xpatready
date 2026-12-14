Title: pipeline: L-PIPE11 A2 — staging-reset workflow (main only, dry run default) and its two staging grants (R1.80; the founder merges)

This is a pipeline PR (Lead 9, route A2 for SEC-3). It proposes `.github/workflows/staging-reset.yml` as `product/screens/L-PIPE11-A2/staging-reset.yml.proposed` (P-314: a qa copy may not write `.github/workflows/`; Lead 9 moves it into place in one commit on this branch) and adds `prototype/studio/tools/staging-reset-task.sh`, two statements on the staging deploy role in `deploy/cdk/lib/deploy-access.ts` (with their tests), and one line each in `deploy/RUNBOOK-deploy.md` and `deploy/cdk/README.md`. It also carries the qa SEC-3 report rounds 1-4 (`product/qa/reports/2026-12-14-capability-SEC-3.md`): records only. Pipeline and policy files: **the founder merges; Lead 9's commit puts the `.proposed` file at `.github/workflows/staging-reset.yml` before that.**

Duplicate check: origin/main at the merge in this head; no workflow runs `tools/staging-reset.ts` (`grep -l staging-reset .github/workflows/*` empty on main), and no open PR touches `deploy-access.ts`'s reset.

**What it does.** Actions › staging-reset › Run workflow, from `main`, `dry_run` (boolean, default **true**):
1. Refuses any ref but `main`, an empty or non-staging `AWS_STAGING_DEPLOY_ROLE_ARN`, and a queued or running staging deploy.
2. OIDC into `xr-github-deploy-staging` (one hour; masked), as `staging-wall-user.yml` does.
3. `tools/staging-reset-task.sh`: reads stack `xr-staging` (its cluster, the service task definition `AppTask…`, outputs `AppAppSubnets`, `AppMigrateSecurityGroup`); refuses a family other than `xrstagingAppTask7031B6E4`; `--expect-account` = the role's own account (masked; only `****` and its last four digits are printed), `--expect-role` = the task definition's own task role name (must be `xr-staging-AppTaskTaskRole…`); runs one Fargate task with the command override `./node_modules/.bin/tsx --tsconfig api/tsconfig.json tools/staging-reset.ts --expect-account … --expect-role …` (+ `--dry-run`); waits (≤ 35 min); prints the task's log from `/xr/staging/app` stream `studio/studio/<task id>`; exits with the task's code (0 done, 1 a step failed, 2 refused; 3 the job could not run the task).
4. The reset re-checks environment `test`, account and role inside the task, from the task's own facts, before it opens the database (`tools/staging-reset.ts`, unchanged).
Concurrency group `staging-security-scans` (shared with `load-sec3.yml`), no cancel.

**The grant (staging role only; production's unchanged; `permissionFindings` compares exactly):**
* `ResetRun`: `ecs:RunTask` on `task-definition/xrstagingAppTask7031B6E4:*` only, `ArnLike ecs:cluster` = `cluster/xr-staging-*`.
* `ResetLogRead`: `logs:GetLogEvents` on `log-group:/xr/staging/app:log-stream:studio/studio/*` only (so the job can print the task's log; Lead's ask "prints its log").
* Already held and reused: `StackRead`, `TaskDefinitionRead`, `MigrationRun` (DescribeTasks on `task/xr-staging-*/*`), `MigrationRoles` (PassRole `xr-staging-*` to `ecs-tasks.amazonaws.com`).

**Deviations from the ask (never silently; reviewer judged them):**
1. **No `environment: staging` on the job.** A job that names an environment presents the OIDC subject `…:environment:staging`; the staging role trusts only `…:ref:refs/heads/main` (`DEPLOY_SUBJECTS`; `deploy-access.test.ts` fails a planted `environment:staging`). With it, AWS refuses the job. Main-only stays enforced by AWS.
2. **No second PassRole.** `MigrationRoles` already passes every `xr-staging-*` role to ECS tasks; the AppTask roles are `xr-staging-AppTaskTaskRole…` and `xr-staging-AppTaskExecutionRole…` (CloudFormation's stack-logicalId-suffix names; the new test checks the logical ids). IAM grants are a union, so a narrower PassRole would change nothing. Narrowing `MigrationRoles` itself is a separate change (it would need the migration roles listed too).
3. **One extra read grant**, `ResetLogRead` (above): without it the job can only name the log stream.

**How the grant reaches AWS.** No workflow deploys `xr-deploy-access`: the founder deploys it by hand from CloudShell, `RUNBOOK-deploy.md` §1, step 1: `npm ci --ignore-scripts && npx cdk deploy --app "node bin/deploy-access.ts" xr-deploy-access` in `deploy/cdk` on a clone of `main` after this merges. `cdk deploy` shows the IAM changes and asks before it applies them; until then the workflow's RunTask is refused by AWS and the job exits 3 (nothing is written). The deploy workflow (`deploy.yml`) changes the estate's image only and never this stack.

**cdk diff** (this head against main's template, both synthesised by the CDK CLI with `cdk.json`'s context; `npx cdk diff --app "node bin/deploy-access.ts" --template <main's xr-deploy-access.template.json> xr-deploy-access`; no AWS call: the diff against the *deployed* stack needs the founder's sign-in and is what `cdk deploy` shows before it applies):
```
Stack xr-deploy-access
IAM Statement Changes
┌───┬────────────────────────────────────────────────────────────────────────────────────────────────────────────────┬────────┬───────────────────┬────────────────┬──────────────────────────────────────────────────────────────────────────────────────────────────┐
│   │ Resource                                                                                                       │ Effect │ Action            │ Principal      │ Condition                                                                                        │
├───┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────┼───────────────────┼────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ + │ arn:${AWS::Partition}:ecs:ca-central-1:${AWS::AccountId}:task-definition/xrstagingAppTask7031B6E4:*            │ Allow  │ ecs:RunTask       │ AWS:${Staging} │ "ArnLike": {                                                                                     │
│   │                                                                                                                │        │                   │                │   "ecs:cluster": "arn:${AWS::Partition}:ecs:ca-central-1:${AWS::AccountId}:cluster/xr-staging-*" │
│   │                                                                                                                │        │                   │                │ }                                                                                                │
├───┼────────────────────────────────────────────────────────────────────────────────────────────────────────────────┼────────┼───────────────────┼────────────────┼──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ + │ arn:${AWS::Partition}:logs:ca-central-1:${AWS::AccountId}:log-group:/xr/staging/app:log-stream:studio/studio/* │ Allow  │ logs:GetLogEvents │ AWS:${Staging} │                                                                                                  │
└───┴────────────────────────────────────────────────────────────────────────────────────────────────────────────────┴────────┴───────────────────┴────────────────┴──────────────────────────────────────────────────────────────────────────────────────────────────┘
(NOTE: There may be security-related changes not in this list. See https://github.com/aws/aws-cdk/issues/1299)

Resources
[~] AWS::IAM::Policy Staging/DefaultPolicy StagingDefaultPolicyF6C2AB65
 └─ [~] PolicyDocument
     └─ [~] .Statement:
         └─ @@ -385,5 +385,67 @@
            [ ]       ]
            [ ]     },
            [ ]     "Sid": "SmokeStaffWrite"
            [+]   },
            [+]   {
            [+]     "Action": "ecs:RunTask",
            [+]     "Condition": {
            [+]       "ArnLike": {
            [+]         "ecs:cluster": {
            [+]           "Fn::Join": [
            [+]             "",
            [+]             [
            [+]               "arn:",
            [+]               {
            [+]                 "Ref": "AWS::Partition"
            [+]               },
            [+]               ":ecs:ca-central-1:",
            [+]               {
            [+]                 "Ref": "AWS::AccountId"
            [+]               },
            [+]               ":cluster/xr-staging-*"
            [+]             ]
            [+]           ]
            [+]         }
            [+]       }
            [+]     },
            [+]     "Effect": "Allow",
            [+]     "Resource": {
            [+]       "Fn::Join": [
            [+]         "",
            [+]         [
            [+]           "arn:",
            [+]           {
            [+]             "Ref": "AWS::Partition"
            [+]           },
            [+]           ":ecs:ca-central-1:",
            [+]           {
            [+]             "Ref": "AWS::AccountId"
            [+]           },
            [+]           ":task-definition/xrstagingAppTask7031B6E4:*"
            [+]         ]
            [+]       ]
            [+]     },
            [+]     "Sid": "ResetRun"
            [+]   },
            [+]   {
            [+]     "Action": "logs:GetLogEvents",
            [+]     "Effect": "Allow",
            [+]     "Resource": {
            [+]       "Fn::Join": [
            [+]         "",
            [+]         [
            [+]           "arn:",
            [+]           {
            [+]             "Ref": "AWS::Partition"
            [+]           },
            [+]           ":logs:ca-central-1:",
            [+]           {
            [+]             "Ref": "AWS::AccountId"
            [+]           },
            [+]           ":log-group:/xr/staging/app:log-stream:studio/studio/*"
            [+]         ]
            [+]       ]
            [+]     },
            [+]     "Sid": "ResetLogRead"
            [ ]   }
            [ ] ]



✨  Number of stacks with differences: 1
```
Two statements added to the staging role's policy; nothing else changes (no trust, role, provider or production change).

**Checks and results** (US$0, live AI off, no AWS or staging call):
* `deploy/cdk`: `npm test` **276 pass, 0 fail**, including the new test that synthesises the estate and holds `xrstagingAppTask7031B6E4` equal to `xr-staging`'s `AppTask…` family (one container `studio`, stream prefix `studio`, roles `AppTaskTaskRole…` / `AppTaskExecutionRole…`), and 8 planted widenings of the new grants (any family, the migration family too, any cluster, StopTask, every log group, FilterLogEvents, a second PassRole, production holding ResetRun), each caught.
* `actionlint` v1.7.7: clean. `product/tools/check-workflow-security.sh`: 24 passed, 0 failed.
* `bash -n` clean; the script on a fake `aws` (dry run): prints `expects account ****3333 and role xr-staging-AppTaskTaskRole…`, the task's log lines, exit 0; the override is the reset command with `--dry-run`.

**Done when (Lead 9):** after the founder merges and deploys `xr-deploy-access`: a dispatch with `dry_run=true` prints the expected account (last four) and role and exits 0; then `dry_run=false` prints `<stream>: … released`; then the next staging deploy's smoke shows `PASS  seed: …`. If the reset exits 1 on a missing Provincial nominees program: stop, route B. Stop after 3 tries per step.

**Lead 9's answers on the three points (14 Dec):** (1) keep `environment` off the job; no trust change. (2) keep `MigrationRoles` as is; narrowing it is a later row, X-MIGRATION-PASSROLE-NARROW. (3) keep `ResetLogRead`. **Placement:** this lane pushes nothing after the PR opens. Lead 9 adds one commit moving `product/screens/L-PIPE11-A2/staging-reset.yml.proposed` to `.github/workflows/staging-reset.yml` byte for byte, and posts the Lead read on that head. After the founder merges, deploying `xr-deploy-access` is the founder's step; then qa runs the dry run.

**Review:** one fresh reviewer round; its verdict line follows as a comment (staged, not posted). **Question for the tech lead** (IAM path): answered by Lead 9 (above).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKot2H7gzkEeBh7VsCvk
