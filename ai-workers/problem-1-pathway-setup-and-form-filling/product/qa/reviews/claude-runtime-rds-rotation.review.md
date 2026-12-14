<!-- RDS-ROTATION-INSIGHTS reviewer agent, rounds 1 and 2, copied word for word from product/screens/RDS-ROTATION-INSIGHTS/review.md (round 1 is also committed there; round 2 was written after it and is kept here, P-557). Verdicts: round 1 Changes a3b81d3904d1faf2ea4c83ec25b0cde053a3af8d; round 2 Approve fbb9f178727ea789ebc778352c0f4f055986b572. I1 answered (b), RDS-OWNER-LOGIN-ROLE (the Answers Lead for Lead 9, 14 Dec). -->

# Review: RDS-ROTATION-INSIGHTS (round 1)

Branch `claude/runtime-rds-rotation`, head `a3b81d3904d1faf2ea4c83ec25b0cde053a3af8d`, against `origin/main` (merge base `b98370b0e5`). Infrastructure only (AWS CDK), so there was no browser walk and no journey test: there is no screen. Rules followed: root `REVIEW.md` (round 1, full diff) and `product/rules/review-judgement-rules.md`.

**3 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `cd prototype/studio/deploy/cdk && node --test test/*.test.ts`: 281 pass, 0 fail, exit 0.
* `cd prototype/studio && npx eslint deploy/cdk/`: exit 0.
* Synth probe (scratch test, no repo change): this branch's and main's `xr-staging` `AWS::RDS::DBInstance` properties compared. The logical id `DatabaseB269D8BB` is the same, and `MasterUsername` is the literal `"xr_admin"` on both, so the username does not change and there is no replacement. The only changes are `MasterUserPassword` removed and `ManageMasterUserPassword`, `MasterUserSecret.KmsKeyId`, `EnablePerformanceInsights`, `PerformanceInsightsKMSKeyId` and `PerformanceInsightsRetentionPeriod` added. CloudFormation updates all of these without replacing the instance. The old `Secret` and `SecretTargetAttachment` are removed. So the CloudFormation change is **in place**, and it matches the PR body's diff and runbook §8 step 2.
* Probe of the checks: the service task definition was given a secret pointing at the RDS-managed admin secret, and its execution role was allowed to read it (finding 2). The same probe was run on an `origin/main` worktree, with a `Ref` to the CDK-generated admin secret instead.
* `.github/workflows/deploy.yml` and `tools/rollback.sh:62` were read. The automatic staging deploy on merge uses `update-stack --use-previous-template`, so merging this PR does **not** change the database by itself. Only a founder's hand `cdk deploy` does.

## Region-guard exemption and the new checks (what the caller asked)
* **`withoutOnCallEmail` (`lib/checks.ts:86-103`) cannot be used to let a parameter or region through.** The parameter test (String, no Default, the email-only pattern) still runs first (`:88`). On a budget it removes only an `Address` that is exactly `{"Ref":"OnCallEmail"}` on a subscriber whose `SubscriptionType` is `EMAIL`. Any other parameter, any other field (for example `BudgetName`, `CostFilters`) and an SNS subscriber all stay in the copy that `opaque()` reads. `regionsIn()` still reads the unstripped resource. Tests cover the SNS subscriber and the address used in the name (`test/observability.test.ts`). A second budget would also be exempted, but `budgetFindings` refuses a second budget (`:597`).
* **`databaseFindings` (`:197-207`) is sound** for what it claims. Each removal is named, and Performance Insights missing its retention gives a false positive (safe), not a false pass.
* **`budgetFindings` (`:595-611`)** refuses a removed budget, a second budget, a yearly budget, a zero amount, a missing alert, a forecast alert, a wrong address or an extra subscriber. It does **not** refuse a budget narrowed so that it watches almost nothing (Nit 4).

## Findings

### 1. Important: the stack, once deployed, likely breaks the job runner and the migrations (unproven premise, app breakage)
`deploy/RUNBOOK-secrets.md:98` says "Nothing in the app reads the admin password". The repository's own evidence says the app's owner address signs in as `xr_admin`:
* `prisma/migrations/20261122030000_pf8b_f5_grant_loop/migration.sql:3` quotes the error **from staging's RDS 18.3**: `role xr_wall_reader is a member of role xr_admin`, from `GRANT <migration role> TO xr_wall_reader`. So the migration role on staging is `xr_admin`.
* `product/screens/PF-8b-f5/review.md:10` gives the same message.
* `tools/rds-shape-check.sh:27`, `tests/check_pf8b_f6_pg18_nobypass.ts` and `tests/check_pf8b_f8_seeds_nobypass.ts` model the RDS migration role as `xr_admin`.
* The migration task's `DATABASE_URL` and the service's `DATABASE_URL` (used by pg-boss) are both `xr/<stage>/DATABASE_OWNER_URL` (`deploy/cdk/README.md:78`, `service-checks.ts:172-176`).

So on the founder's `cdk deploy xr-staging`, the migration task and the job runner stop signing in. This happens no later than the first rotation, and possibly at the deploy itself: whether turning management on for an existing instance sets a new password at once is Unconfirmed, as the PR body says. Runbook step 1's text ("the first rotation stops them") should say "the deploy or the first rotation". Runbook §8 step 1 stops before any damage, so merging cannot break staging. Still, the row's own "Done when" ("one rotation run, then the app's health check still passes (the app reads the new password)") cannot be met on the evidence above. Main would also carry an estate change that no hand `cdk deploy xr-staging` can apply safely. Every later estate deploy would show this diff, including the `#6349` deploy lines in STATE, which require "exactly the two UserPoolClient changes".

This is a fix to the claim, not new scope. My judgement on whether this blocks or is a question for the tech lead: it **blocks**. The PR asks it as an open question, but the repository already answers it, and the change breaks the app if the answer holds. **Fix (either):** (a) the founder runs §8 step 1 now (read-only, no deploy) and the PR records that it printed a role other than `xr_admin`; or (b) the owner login role of its own (the PR's suggested `xr_owner` row) lands first, and this PR waits on it. In both cases, correct `RUNBOOK-secrets.md:98` to state the dependency instead of asserting it. This is a permissions and credentials PR, so it is risky (REVIEW.md §5). A one-line resolution from the tech lead naming (a) or (b) is acceptable.

### 2. Important: the "service holds the database admin's secret" guard is now dead (weakened check)
`lib/service-checks.ts:179` (`roleFindings`) finds the admin secret only as an unnamed `AWS::SecretsManager::Secret` in the template, which `secretName` (`:21`) reports as `(generated …)`. After this PR the admin secret is RDS-managed, and a task reaches it only as `{"Fn::GetAtt":[<DBInstance>,"MasterUserSecret.SecretArn"]}`. `secretName` resolves that to `undefined`, so the guard can never fire.

Probe: on this head, I added `PLATFORM_ADMIN_PW` to the service container's `Secrets` with that `GetAtt`, plus `secretsmanager:GetSecretValue` on the same reference in its execution role's policy. These all returned `[]`: `secretReadFindings`, `roleFindings`, `taskSettingFindings`, `imageFindings`, `databaseFindings`, `bypassFindings`, `regionFindings` and `typeFindings`. The same probe on `origin/main` with a `Ref` to the generated secret gives `service's PLATFORM_ADMIN_PW holds the database admin's secret`. The diff did not touch `service-checks.ts`, but the change caused this regression.

**Fix:** in `roleFindings`, name any container secret in **either** task definition whose `ValueFrom` is a `Fn::GetAtt` on an `AWS::RDS::DBInstance`. A sturdier form: refuse any `ValueFrom` or policy `Resource` that is a `GetAtt` of `MasterUserSecret.SecretArn` anywhere in the template. Add a fail test with the mutation above. Then the runbook's "it must stay that way" is held by a check, not by prose.

### 3. Important: runbook §8 step 1 can print the whole owner secret (secret in terminal output)
`deploy/RUNBOOK-secrets.md:103` promises "This prints the user name only; the value stays in memory". If the value is not a URL that `new URL` accepts, Node throws `ERR_INVALID_URL`, and the uncaught error prints `input: '<the whole value>'`. That happens, for example, with the console's Key/value JSON, a mistake this same runbook warns about for another secret. Reproduced with a fake value:

```
echo '{"url":"postgresql://xr_admin:S3cretPW@h/db"}' | node -e '…console.log(new URL(s.trim()).username)…'
→ TypeError: Invalid URL … { code: 'ERR_INVALID_URL', input: '{"url":"postgresql://xr_admin:S3cretPW@h/db"}' }
```

Step 7 then asks for each command's output in an evidence file or the PR, which breaks RUNBOOK-secrets.md:5 ("No real value is ever written into git, a ticket, a chat, a log"). **Fix:** `…on("end",()=>{try{console.log(new URL(s.trim()).username)}catch{console.log("not a URL (value not shown)");process.exitCode=1}})`.

### 4. Nit: `budgetFindings` passes a budget narrowed to almost nothing (check gap)
`lib/checks.ts:595-611` never reads `CostFilters`, `FilterExpression`, `CostTypes` or `PlannedBudgetLimits`. A budget filtered to one service or tag, or with per-month planned limits that override `BudgetLimit`, passes as "one budget per account". The construct emits none of these today. **Fix:** refuse any of those keys in `Budget` (allow-list the `Budget` keys the construct emits), with one fail case.

### 5. Nit: "a key this stack defines" is weaker than "the stage key" (check precision)
`lib/checks.ts:201-206` uses `ownKey`, which accepts any `AWS::KMS::Key` in the template (for example the backup vault's key), not the stage data key the row names. This is the same pattern as the existing `StorageEncrypted` line, so it is consistent. **Fix if wanted:** compare `MasterUserSecret.KmsKeyId` and `PerformanceInsightsKMSKeyId` with the instance's own `KmsKeyId`.

## Checked and fine
* Runbook steps 2 to 6 print no secret value: `describe-db-instances` returns only the ARN, `describe-secret` only the key, rotation flag and rules, `list-secret-version-ids` only ids, stages and dates, and `rotate-secret` echoes no value. The step 2 context (`-c xr:domain=lab.expatready.com -c xr:serviceTasks=1`) matches the staging deploy lines in STATE. The JMESPath tag filter in step 4 is valid.
* `eslint-suppressions.json`: one entry removed, matching the removed unused destructure in `checks.ts`. `ESTATE_TYPES` gains only `AWS::Budgets::Budget`. The copy-stack hashes in `edge.test.ts` are unchanged, and the home-stack hashes are moved on purpose and say so.
* Rule 80 (no purchase): the budget and the 7-day Performance Insights retention are labelled Sample/Unconfirmed as free tier. No new account or key.

## Questions (left-out work, for the tech lead)
* The owner login role of its own (finding 1, option b) is a separate row if the tech lead chooses it.
* Unconfirmed, not checked from here: AWS has announced moving Performance Insights to CloudWatch Database Insights. Whether `EnablePerformanceInsights` with 7-day retention remains the supported, free setting in Dec 2026 should be confirmed against AWS's page during the staging step.
* Production: the same §8 steps are on hold (STATE). The budget's account-wide scope (staging and production in one account) is stated in the README and needs no fix here.

Reviewer: Changes a3b81d3904d1faf2ea4c83ec25b0cde053a3af8d

# Round 2 (diff only, REVIEW.md §6)

`git diff a3b81d3904d1faf2ea4c83ec25b0cde053a3af8d..fbb9f178727ea789ebc778352c0f4f055986b572`, head `fbb9f178727ea789ebc778352c0f4f055986b572`. Only that diff was read. Infrastructure only: there is no screen, so there is no browser walk and no journey score (the same as round 1).

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `cd prototype/studio/deploy/cdk && node --test test/*.test.ts`: 282 pass, 0 fail, exit 0 (281 + the new I2 test).
* `cd prototype/studio && npx eslint deploy/cdk/`: exit 0.
* The runbook §8 step 1 one-liner, run on fake values: a postgres URL printed `xr_admin`, exit 0. Console JSON, a bare password, an empty value and a failed `aws` call (no stdin) each printed `not a URL (value not shown)`, exit 1. `abc:S3cret@host` printed `(no user name)`. A percent-encoded user printed encoded. No input printed the password or the whole value.
* A scratch probe of `adminSecretUseFindings` (no repo change): `Fn::Join` around the `GetAtt` is caught, but `Fn::Sub "${Db.MasterUserSecret.SecretArn}"` is not (Nit 7).

## Round-1 findings
* **I1 (owner address likely `xr_admin`): resolved for merging the code; the reason is accepted.** The builder cannot run AWS here. The fix is in `RUNBOOK-secrets.md:98-104`. The runbook no longer says nothing reads the admin password; it says nothing may. It says "the deploy or the first rotation" and names the repository evidence. Step 1 stops on `xr_admin`, and the stop cannot leak a value (I3). The merge itself changes nothing in AWS: the staging deploy reuses the previous template (round 1, `tools/rollback.sh:62`). The PR leaves two things open:
  * The staging proof ("one rotation, then health passes") is the founder's and tech lead's step. Until (a) or (b) is settled, the row is not done.
  * Once this merges, **any** hand `cdk deploy xr-staging` carries the rotation change, not only §8's, for example RUNBOOK-deploy.md:99's "stack first" deploy for a new required setting. That deploy has no exact-diff stop. STATE's #6349 deploy does have one: it deploys only on "exactly the two UserPoolClient changes", so it would stop. The tech lead's (a)/(b) line should therefore also say: no hand `cdk deploy xr-staging` for any row until §8 step 1 has printed a role other than `xr_admin`, or until (b) has landed. I raise this under Questions only, not as a finding: the runbook line it concerns is outside this diff.
* **I2 (admin-secret guard dead): fixed, root cause.** `service-checks.ts:187-200` (`adminSecretUseFindings`, called from `roleFindings` at `:180`) walks every resource and the Outputs for a `Fn::GetAtt` on an `AWS::RDS::DBInstance` whose attribute starts with `MasterUserSecret`. It handles both the array form and the dotted-string form (the `split(/\.(.*)/)` gives `[db, "MasterUserSecret.SecretArn", ""]`, which is correct). It also reaches inside `Fn::Join`.
  * No false positives on the real stacks: the new test asserts `[]` for every domain and no-domain stack, and `edge.test.ts:50` / `service.test.ts:38` still pass `roleFindings` on all stacks.
  * Failing test: `rotation-insights.test.ts:89-110` covers the task secret, the policy in dotted form and an output. The task case goes through `roleFindings`, so the PR body's mutation (drop the call) fails it.
* **I3 (step 1 could print the secret): fixed, root cause** (probe above). It uses `process.exit(1)` rather than the suggested `exitCode`. That is fine: stdout is written synchronously to a terminal or pipe before the exit.
* **Nit 4 (narrowed budget): fixed.** `checks.ts:610-612` refuses `CostFilters`, `FilterExpression`, `CostTypes`, `PlannedBudgetLimits` and `AutoAdjustData`. The real budget emits none (the pass tests stay green). Two fail cases were added (`rotation-insights.test.ts:78-79`). `TimePeriod` is not on the list (Nit 8).
* **Nit 5 (any key passed): fixed.** `dataKey` (`checks.ts:105-112`) requires the reference to be a key that an `alias/xr-(staging|production)-data` alias targets, by `Ref` or `GetAtt Arn`. The new test points both properties at the stack's other key and fails under the old `ownKey`. The alias pattern accepts either stage's name in either stack. Only one data alias exists per stack, so this is not a finding.

## New findings (in the diff only)

### 7. Nit: `adminSecretUseFindings` misses the `Fn::Sub` form (check gap)
`lib/service-checks.ts:193`. This line reads only `Fn::GetAtt`. A hand-written `{"Fn::Sub":"${<db>.MasterUserSecret.SecretArn}"}` in a policy `Resource` or a task `ValueFrom` passes (probe above). The docstring at `:184-186` says "nothing" may point at it. This house already guards the same class for client secrets (`service-checks.ts:310-313`, PF-4bp break M1). CDK's own tokens render as `GetAtt`, so this is a Nit, not a regression. **Fix:** in the walk, also match `/\$\{(\w+)\.MasterUserSecret[^}]*\}/i` against a `Fn::Sub` string (either form), with one fail case.

### 8. Nit: a budget's `TimePeriod` can still narrow it (check gap)
`lib/checks.ts:611`. The list leaves out `TimePeriod`, so a `Start` in the future or an `End` in the past would make the budget watch nothing while it passes. The construct does not emit it. **Fix:** add `"TimePeriod"` to the list.

## Questions (for the tech lead)
* I1 (a) or (b), with the hold on every hand `cdk deploy xr-staging` described above.

Reviewer: Approve fbb9f178727ea789ebc778352c0f4f055986b572
# Round 3 (diff only)

A push after the round 2 Approve of `fbb9f178727ea789ebc778352c0f4f055986b572` (P-293 counts it as a round; REVIEW.md §6). Read only `git diff fbb9f178..a5467025 -- …/prototype/studio/deploy/`: `deploy/RUNBOOK-secrets.md` §8, 3 lines added and 1 removed. The merge of origin/main and the records commits are not reviewed. HEAD's `deploy/` matches `a5467025`.

**0 Important, 1 Nit, 0 Pre-existing**

### 6. Nit: "§3a" does not exist in this file until #7039 merges (cross-reference, ordering)
`deploy/RUNBOOK-secrets.md:102` and `:106` say "§3a" and "Run §3a first". On this branch the file goes from §3 to §4, so if this PR merges first, a reader finds no §3a. Line 102 names "RDS-OWNER-LOGIN-ROLE's §3a … PR #7039", so the reader can still find it, and the hold keeps it safe: nothing is deployed until that section has been run. **Fix if wanted:** on line 106, write "Run RDS-OWNER-LOGIN-ROLE's §3a (PR #7039) first" as well, or merge #7039 first.

## Checked and fine
* **Consistent with #7039's §3a:** its step 1 expects §8 step 1 to print `xr_admin`. Its step 7 runs "the same command as RDS-ROTATION-INSIGHTS's §8 step 1" and must print `xr_owner_a`. Its next turn moves to `xr_owner_b`. The new step 1 expects `xr_owner_a` or `xr_owner_b`, which matches both. The step 1 command is byte-identical on both branches.
* **No duplication of #7039:** step 1 points to §3a and does not repeat its SQL, passwords or secret steps. #7039's diff has no §8, so the two PRs edit different sections.
* **The hold is correct:** `tools/rollback.sh:2-3,9,62` is the deploy step of `deploy.yml`, and it runs `update-stack --use-previous-template`. So a merge-triggered staging deploy cannot carry this row's CDK change, and only a hand `cdk deploy xr-staging` can. `RUNBOOK-deploy.md:97,99` agrees, and its "stack first" deploy is the example named in the hold.
* **No value printed:** the step 1 command is unchanged from round 2 (finding 3's fix kept). The new text prints nothing.
* The `xr_admin` stop branch still gives its evidence, the PF-12 loop error in the migration file. Dropping the `tools/rds-shape-check.sh` mention there is fine, because #7039's §3a now holds that proof. "Any other role: stop and tell the tech lead" closes the remaining case.
* `cd deploy/cdk && node --test test/*.test.ts`: 282 pass, 0 fail.

Reviewer: Approve a5467025a496e31b1127eb3947606a6a474e73fe
