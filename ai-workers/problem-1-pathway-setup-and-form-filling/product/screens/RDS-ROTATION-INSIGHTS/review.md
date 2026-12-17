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

# Fresh reviewer, whole head 1474c8531ca4c2a70bf850779d33c0d22ff054a1

A fresh reviewer (REVIEW.md §6: the rounds limit was reached, and this reviewer had no earlier round on this PR). Scope: the whole head, `git diff origin/main...HEAD` over `prototype/studio/deploy/` (cdk `lib/estate.ts`, `observability.ts`, `checks.ts`, `service-checks.ts`, the three tests, README, RUNBOOK-secrets.md §8) and `eslint-suppressions.json`. I read it against the root REVIEW.md, `rules/review-judgement-rules.md` and the PR body. The PR is infrastructure only, so there is no screen, no browser walk and no journey test: journey score n/a (no screen).

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran (no `cdk deploy` and no AWS command)
* `cd deploy/cdk && node --test test/*.test.ts`: 308 pass, 0 fail, exit 0.
* `npm run synth`: exit 0. In `cdk.out/manifest.json`, `xr-staging` (ca-central-1) depends on `xr-staging-copy` (ca-west-1).
* `npx eslint deploy/cdk/`: exit 0.
* `npx cdk deploy --help` (offline), plus a read of the CLI code in `node_modules/aws-cdk` 2.1147.0 (`lib/cli/cli.js:863-890`, `lib/index.js:112875-112885, 113060-113110`). I also read the CLI's bundled resource spec, `db.json.gz`: `AWS::RDS::DBInstance.PerformanceInsightsKMSKeyId` is `"causesReplacement": "maybe"`.

## The new change-set check (RUNBOOK-secrets.md:107, the caller's question)
* **It executes nothing.** In 2.1147.0, `--no-execute` is marked deprecated but still works. With no `--method`, the CLI builds `{method:'change-set', execute: args.execute ?? true}` (`cli.js:883-889`), so `--no-execute` gives `execute:false`, the same as `--method=prepare-change-set`. The toolkit then treats the prepared change set as final and never calls ExecuteChangeSet (`isNonExecutingChangeSetDeployment`, `index.js:315544`). It logs "created and waiting in review for manual execution (--no-execute)". `canSkipDeploy` forces a change set to be created on `--no-execute` (`index.js:112882`). The only AWS writes are the asset upload to the bootstrap bucket and the change set itself. No stack resource changes.
* **The commands are correct for AWS CLI v2.** `--change-set-name` is a valid deploy option. `describe-change-set --stack-name … --change-set-name …` and `delete-change-set` with the same pair are valid. The JMESPath `Changes[?ResourceChange.LogicalResourceId=='DatabaseB269D8BB'].ResourceChange.{action:Action,replacement:Replacement}` is valid, and with the default JSON output it prints `"replacement": "False|True|Conditional"`, the form the runbook tells the reader to look for. `DatabaseB269D8BB` is the logical id in the synthesized `xr-staging` and in the PR body's diff. The `-c` values match step 2's `cdk diff` and STATE's staging lines. The existing `OnCallEmail` parameter keeps its value, because the CLI's `usePreviousParameters` defaults to true.
* **The stop rule is safe.** Only `False` goes on. `True` or `Conditional` stops. Since the spec says "maybe", CloudFormation may well answer `Conditional`, and then the staging proof stops at step 2 for the tech lead. That is the safe outcome (see Nit 10).

## Code and checks (whole head)
* `lib/estate.ts:80-89`: `fromUsername("xr_admin", { encryptionKey })`, `manageMasterUserPassword: true` and Performance Insights on the stage key for 7 days. The synthesized `MasterUsername` is unchanged, and `MasterUserPassword` is gone (asserted in `test/rotation-insights.test.ts`).
* `lib/checks.ts`:
  * `withoutOnCallEmail` still checks the parameter first, and strips only an `EMAIL` subscriber's `Address` that equals `{"Ref":"OnCallEmail"}`. The SNS-subscriber and budget-name cases fail (`test/observability.test.ts`).
  * `dataKey` binds both keys to the key that `alias/xr-<stage>-data` targets, and the audit-archive key is refused.
  * `budgetFindings` refuses a missing budget, a second budget, a non-monthly budget, a zero amount, a missing alert, a forecast-only alert, a different address, an extra subscriber and every narrowing key.
  * `ESTATE_TYPES` gains only `AWS::Budgets::Budget`.
* `lib/service-checks.ts:184-200` `adminSecretUseFindings`: reaches every resource and output, and both `Fn::GetAtt` forms. The `Fn::Sub` form is already a later row (RDS-ROTATION-CHECK-GAPS in the PR body), so it is not raised again.
* Every "Done when" line that can be checked offline holds: synth, the guards fail on each removal, and the two mutations recorded. The staging-rotation line is honestly marked not met, because it needs the founder's AWS session. `eslint-suppressions.json` drops exactly the entry for the removed unused destructure.
* Judgement rules: no secret value is printed (step 1's parse is guarded, and steps 4-5 print ARNs, ids and stages only). No purchase: free-tier claims are labelled Sample/Unconfirmed. No personal names. Infrastructure, so the founder merges (the PR body's first line says so).

## Findings

### 9. Nit: step 2's change set also lands on `xr-staging-copy` and is not removed (leftover resource, runbook command scope)
`deploy/RUNBOOK-secrets.md:107`: `npx cdk deploy xr-staging … --no-execute --change-set-name xr-rds-rotation-check` has no `--exclusively`, so the CLI also selects the dependency `xr-staging-copy` in ca-west-1 (manifest above). On `--no-execute` the CLI always creates a change set (`index.js:112882`) and deletes an empty one only when it executes (`index.js:113068`). So an empty, FAILED change set `xr-rds-rotation-check` stays on `xr-staging-copy`, and the runbook's `delete-change-set` (ca-central-1, `xr-staging`) does not remove it. It is harmless, because an empty change set cannot be executed, but it contradicts the claim that the change set is removed "either way". **Fix:** add `--exclusively`, and use `--method=prepare-change-set` in place of the deprecated `--no-execute` (they behave the same in 2.1147.0).

### 10. Nit: on `Conditional` the query gives the tech lead no reason (diagnostic gap)
`deploy/RUNBOOK-secrets.md:107`: the bundled spec marks `PerformanceInsightsKMSKeyId` `causesReplacement: "maybe"`, so `Conditional` is a likely answer, and the step then stops with nothing to decide on. **Fix if wanted:** add `,details:ResourceChange.Details[].{p:Target.Name,r:Target.RequiresRecreation,by:ChangeSource}` to the `--query`, so the stop report names the property that causes it.

## Questions (left-out work, for the tech lead)
* If step 2 answers `Conditional`, the staging proof (the third "Done when" line) is blocked until someone decides. One way is to drop `PerformanceInsightsKMSKeyId` (RDS then uses the account's default `aws/rds` key) and accept that, against the row's "stage key". Another is a planned window. That decision belongs to the tech lead or the founder, not to this PR.

Fresh reviewer: Approve 1474c8531ca4c2a70bf850779d33c0d22ff054a1

# Fresh reviewer, round 2 (diff only), head b3c257d7309719a6bb67cb6e9efa0706d1838896

Diff-only round (REVIEW.md §6). It is the fresh reviewer's second round, so no Lead line is needed. I read only `git diff 1474c853..b3c257d7`: `deploy/RUNBOOK-secrets.md` §8 step 2 (one line), the PR body, and this file (my earlier section, committed by the builder). I ran no AWS command and no `cdk deploy`.

**0 Important, 0 Nit, 0 Pre-existing**

* **Nit 9 is fixed.** Step 2 now runs `npx cdk deploy xr-staging --exclusively … --method=prepare-change-set --change-set-name xr-rds-rotation-check`. In aws-cdk 2.1147.0:
  * `--method=prepare-change-set` takes `--change-set-name`. `cli.js:872-879` maps it to `{method:'change-set', execute:false, changeSetName: args.changeSetName}`, and the deploy help says `--change-set-name` applies when the method is not `direct`.
  * The step no longer passes `--no-execute`, so the CLI's `ConflictingExecuteAndMethod` guard (`cli.js:442`) does not fire.
  * `--exclusively` selects only `xr-staging` (`selectExact`, `cdk-toolkit.js:1270`), so the copy stack gets no change set. The delete step therefore removes the only change set the step makes.
* **Nit 10 is fixed.** I checked the new `--query` with the `jmespath` npm package (0.16.0, the same grammar the AWS CLI uses) against a made-up describe-change-set result:
  * The query is `Changes[?ResourceChange.LogicalResourceId=='DatabaseB269D8BB'].ResourceChange.{action:Action,replacement:Replacement,why:Details[].{p:Target.Name,r:Target.RequiresRecreation,by:ChangeSource}}`.
  * It parses, and it returns `[{"action":"Modify","replacement":"Conditional","why":[{"p":"PerformanceInsightsKMSKeyId","r":"Conditionally","by":"DirectModification"},…]}]`.
  * `Target.Name`, `Target.RequiresRecreation` and `ChangeSource` are fields of CloudFormation's `ResourceChangeDetail`.
  * The output still prints `"replacement": "False|True|Conditional"`, the form the stop rule reads.
* **The PR body matches the runbook.** It names the new flags and records both Nits as fixed. The tech-lead question (options (a) and (b) on `Conditional`) is a decision, not new scope here.

Fresh reviewer: Approve b3c257d7309719a6bb67cb6e9efa0706d1838896
