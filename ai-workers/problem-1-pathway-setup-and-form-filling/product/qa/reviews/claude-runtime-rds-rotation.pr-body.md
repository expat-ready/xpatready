Title: runtime: RDS-ROTATION-INSIGHTS — RDS rotates the admin password, Performance Insights on, a monthly AWS Budgets alert

**Infrastructure files (deploy/cdk, RUNBOOK-secrets.md): this PR stays a draft and the founder merges it.** No `cdk deploy` and no AWS write ran in any lane (P-1003).

Infrastructure as code only (deploy/cdk); no app code, no migration, no shared contract. Changed shared file: `eslint-suppressions.json` loses one entry (a lint problem in `checks.ts` this row removed).

## Explainer
What changed: the database's admin password is now looked after by AWS itself: RDS keeps it in Secrets Manager under our own encryption key and changes it on a schedule, so no one ever holds a password that never changes. Performance Insights (AWS's view of which queries load the database) is switched on, and AWS Budgets emails the on-call address when the month's spend passes 80 % and 100 % of a Sample amount.
Why: the founder's ask (14 Dec 07:0x IST: "fix those real gaps … switch on those features, and test it"), vendor-audit item 4. Before this the admin password was made once by CDK and never rotated, Performance Insights was off, and nothing warned before spend ran away.
What could break: (1) the deploy deletes the old CDK-made admin secret, and each rotation changes `xr_admin`'s password with no overlap: anything that signs in as `xr_admin` stops. If the app's owner address (`xr/<stage>/DATABASE_OWNER_URL`, used by the job runner and migrations) signs in as `xr_admin`, the first rotation stops jobs and migrations. Runbook §8 step 1 checks this before the deploy (it prints the role name only), and stops there if it is `xr_admin` (see Questions). (2) Performance Insights must be supported on staging's `db.t4g.medium` (Unconfirmed until the staging deploy). (3) A budget covers the whole AWS account: if staging and production share one, each budget sees both.

## What and why
Row **RDS-ROTATION-INSIGHTS** (vendor-audit section of `BACKLOG.md`, on main since #6995), word for word: "The database admin password rotates by itself, Performance Insights is on, and AWS Budgets warns before spend runs away."
* `lib/estate.ts`: `credentials: Credentials.fromUsername("xr_admin", { encryptionKey: key })` with `manageMasterUserPassword: true` (was `fromGeneratedSecret`). This is **RDS-managed** rotation, not the hosted rotation Lambda: the Lambda would need a route from the isolated data subnets to Secrets Manager (a VPC endpoint, paid), and aws-cdk-lib 2.278.0 refuses `addRotationSingleUser` once RDS manages the password ("RDS automatically rotates the master password when it manages the secret"). The managed secret is on the stage KMS key (`MasterUserSecret.KmsKeyId`), which answers the row's "which one fits a KMS-keyed secret". Performance Insights is on with the stage key and 7 days (`PI_DAYS`, CloudFormation's default and the free retention).
* `lib/observability.ts`: one `AWS::Budgets::Budget` per home stack, `xr-<stage>-monthly`, monthly cost, Sample US$300 for staging and US$1,500 for production, with alerts on **actual** spend over **80 %** and **100 %** (`BUDGET_ALERT_PCTS`), each emailing exactly the on-call address parameter (`OnCallEmail`, PF-23c's).
* `lib/checks.ts`: `databaseFindings` now also fails a database whose admin password is not RDS-managed, a template that sets the password, a managed secret or Performance Insights on a key the stack does not define, Performance Insights off, or retention other than 7 days. The new `budgetFindings` requires exactly one budget, monthly cost, a positive US$ amount, the 80 % and 100 % actual-spend alerts, and the on-call address only. The region guard admits `OnCallEmail` as an EMAIL subscriber's `Address` and nowhere else on the budget. `AWS::Budgets::Budget` is added to `ESTATE_TYPES`.
* `test/rotation-insights.test.ts` (new): passes on the four real home stacks (domain and no-domain), and names each broken copy (7 database breaks, 8 budget breaks). `test/observability.test.ts`: the region-guard cases cover the budget (an SNS subscriber, the address in its name). `test/edge.test.ts`: PF-8cf's "nothing else moves" hashes for the two home stacks are this row's; the copy stacks are unchanged.
* `deploy/RUNBOOK-secrets.md` §8: the staging steps (owner-role pre-check, `cdk diff`, deploy, the forced rotation, the health check after it, the evidence file). Built on RDS-OWNER-LOGIN-ROLE (https://github.com/expat-ready/xpatready/pull/7039), not duplicating it: step 1 now expects `xr_owner_a` or `xr_owner_b` (that PR's §3a ends with this same command), and on `xr_admin` it sends the reader to §3a first. A new hold (review round 2's I1 note): no hand `cdk deploy xr-staging`, for any row, until step 1 prints an owner login role; the merge-triggered staging deploy reuses the previous template and is not held. `deploy/cdk/README.md`: the database and checks lines.

## Plan
1. CDK: rotation, Performance Insights and the budget (done). 2. Guards and tests, pass and fail, with one mutation (done). 3. Runbook steps for staging (done). 4. Reviewer agent on the exact head. 5. **Staging proof**, after RDS-OWNER-LOGIN-ROLE's §3a has run on staging (https://github.com/expat-ready/xpatready/pull/7039), under the founder's AWS session (this lane's AWS keys are refused: `aws sts get-caller-identity` → `InvalidClientTokenId`): runbook §8 steps 1–7. Production stays on hold (STATE).

## Done when (stop after 3 tries)
* `cdk synth` shows rotation on the admin secret, Performance Insights on with the stage key, and the budget with two alerts. **Met:** `npm run synth` exit 0; the template diff of `xr-staging` against main is below.
* `checks.ts` tests fail if any of them is removed. **Met:** `node --test test/rotation-insights.test.ts` exit 0 (6 pass); each removal named; the mutation below.
* On staging: one rotation run, then the app's health check still passes (the app reads the new password). **Not met yet: needs the founder's AWS session** (RUNBOOK-secrets.md §8; see Questions).
* Full suites green; `Reviewer: Approve <head>`.

Mutation: service-checks.ts roleFindings without adminSecretUseFindings (review I2) -> `test/rotation-insights.test.ts` "a task or a policy that does is named" fails, exit 1; restored, exit 0
Mutation: estate.ts admin credentials back to main's `fromGeneratedSecret("xr_admin")` (no `manageMasterUserPassword`) -> `test/rotation-insights.test.ts` fails 4 of 6 ("the admin password is not managed (and rotated) by RDS"), exit 1; restored, exit 0

## Checks and results
* `cd deploy/cdk && node --test test/*.test.ts` → 308 pass, 0 fail, exit 0 (17 Dec, head after merging main)
* `npx eslint deploy/cdk/` → exit 0
* `npm run synth` → exit 0 (17 Dec)
* `cdk diff`, offline, re-run 17 Dec on the head after merging main (`npx cdk diff <stack> --exclusively --app cdk.out --template <main's synthesized template>`, exit 0 for all four stacks; `xr-staging-copy` and `xr-production-copy`: no differences; `xr-production`: the same 19 lines as staging). `xr-staging`:
```
Stack xr-staging
Resources
[-] AWS::SecretsManager::Secret xrstagingDatabaseSecretD71037D03fdaad7efa858a3daf9490cf0a702aeb destroy
[-] AWS::SecretsManager::SecretTargetAttachment DatabaseSecretAttachmentE5D1B020 destroy
[+] AWS::Budgets::Budget Observability/MonthlyBudget ObservabilityMonthlyBudgetE2545274
[~] AWS::RDS::DBInstance Database DatabaseB269D8BB may be replaced
 ├─ [+] EnablePerformanceInsights
 │   └─ true
 ├─ [+] ManageMasterUserPassword
 │   └─ true
 ├─ [-] MasterUserPassword
 │   └─ {"Fn::Join":["",["{{resolve:secretsmanager:",{"Ref":"xrstagingDatabaseSecretD71037D03fdaad7efa858a3daf9490cf0a702aeb"},":SecretString:password::}}"]]}
 ├─ [+] MasterUserSecret
 │   └─ {"KmsKeyId":{"Fn::GetAtt":["DataKey17AFBB84","Arn"]}}
 ├─ [+] PerformanceInsightsKMSKeyId (may cause replacement)
 │   └─ {"Fn::GetAtt":["DataKey17AFBB84","Arn"]}
 └─ [+] PerformanceInsightsRetentionPeriod
     └─ 7
✨  Number of stacks with differences: 1
```
  **New on this head: the CDK tool marks the database "may be replaced"** (`PerformanceInsightsKMSKeyId (may cause replacement)`); the earlier hand diff did not show the flag. Whether AWS replaces the instance for it is Unconfirmed (AWS's pages are not reachable from this lane). Runbook §8 step 2 now settles it before any deploy with a change set that executes nothing (`cdk deploy xr-staging --exclusively --method=prepare-change-set`, `describe-change-set` on `DatabaseB269D8BB` with the property behind any replacement): go on only on `Replacement: False`, else stop and tell the tech lead; the change set is deleted either way. The database keeps `DeletionProtection: true` and `UpdateReplacePolicy: Snapshot`.
  The live `npx cdk diff xr-staging -c xr:domain=lab.expatready.com -c xr:serviceTasks=1` needs AWS credentials: runbook §8 step 2 expects exactly this.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (the `eslint-suppressions.json` line maps to every suite), so per `/next` §4 only the touched files' suites ran here (the CDK suite above, eslint); the PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check` → exit 0
* `node tools/count-any.mjs --against origin/main` → 413 at base, 413 now, exit 0

## Review round 1 (reviewer agent on a3b81d3904d1faf2ea4c83ec25b0cde053a3af8d: Changes, 3 Important, 2 Nits; `product/screens/RDS-ROTATION-INSIGHTS/review.md`; full text in `product/qa/reviews/claude-runtime-rds-rotation.review.md`)
* **I1** (the owner address likely signs in as `xr_admin`; the reviewer found staging's own error in `prisma/migrations/20261122030000_pf8b_f5_grant_loop/migration.sql`, "role xr_wall_reader is a member of role xr_admin"): not fixable in this lane (no AWS session). The runbook no longer says nothing reads the admin password; it says nothing may, names the evidence and stops at step 1 on `xr_admin` (fixed in the round-2 commit). Resolved: (b), RDS-OWNER-LOGIN-ROLE (see Questions). Nothing is deployed by the merge itself: the merge-triggered staging deploy reuses the previous template (reviewer, `tools/rollback.sh:62`); only a hand `cdk deploy` applies this.
* **I2** (the "service holds the admin's secret" check could no longer fire): fixed: `adminSecretUseFindings` (in `roleFindings`) names any resource or output that points at the database's `MasterUserSecret` (both GetAtt forms); test and mutation above.
* **I3** (runbook step 1 could print the whole secret on a value that is not an address): fixed: the parse is wrapped and prints `not a URL (value not shown)`, exit 1 (tried with a fake address, exit 0 and the role name, and with fake console JSON, exit 1 and no value).
* **Nit 4** (a narrowed budget passed): fixed: `CostFilters`, `FilterExpression`, `CostTypes`, `PlannedBudgetLimits`, `AutoAdjustData` are refused; two fail cases.
* **Nit 5** (any key of the stack passed): fixed: the admin secret and Performance Insights must be on the key `alias/xr-<stage>-data` targets; the audit archive's key is refused (test).
* Performance Insights moving to CloudWatch Database Insights (reviewer, Unconfirmed): checked at the staging step (§8 step 2's diff shows `PerformanceInsightsRetentionPeriod` 7 and no `DatabaseInsightsMode`).

## Later row (for the records branch; from review round 2, Nits 7 and 8)
| RDS-ROTATION-CHECK-GAPS | runtime (deploy checks; Size S) | **Two check gaps the round-2 review found close.** (1) `adminSecretUseFindings` (`lib/service-checks.ts`) also names a `Fn::Sub` string that reads `${<db>.MasterUserSecret…}` (today only `Fn::GetAtt`, both forms, is seen; the client-secret check already guards `Fn::Sub`, break M1). (2) `budgetFindings` (`lib/checks.ts`) also refuses a budget `TimePeriod` (a future start or a past end makes it watch nothing). | Each planted in a copy of the real template fails its check (one fail case each in `test/rotation-insights.test.ts`); the real stacks still pass; the mutation (the check without the new line) fails. Stop after 3 tries. | Review round 2 of RDS-ROTATION-INSIGHTS, Nits 7 and 8 · Dup: none · Touch: `deploy/cdk/lib/service-checks.ts`, `lib/checks.ts`, `test/rotation-insights.test.ts` · Waits on: RDS-ROTATION-INSIGHTS merged · Size S |

## Vendor facts (P-170)
* aws-cdk-lib 2.278.0 (`node_modules/aws-cdk-lib/aws-rds/lib/rds.generated.d.ts`, CloudFormation's own property docs, read 14 Dec): `ManageMasterUserPassword` "Specifies whether to manage the master user password with AWS Secrets Manager" and "Can't manage the master user password with AWS Secrets Manager if `MasterUserPassword` is specified"; `PerformanceInsightsRetentionPeriod` "Valid Values: `7`, month * 31 …, `731`. Default: `7` days"; `PerformanceInsightsKMSKeyId` "If you do not specify a value … Amazon RDS uses your default KMS key".
* aws-cdk-lib 2.278.0 (`aws-rds/lib/instance.js`): "Cannot add rotation when `manageMasterUserPassword` is enabled. RDS automatically rotates the master password when it manages the secret."
* **Unconfirmed** (docs.aws.amazon.com and aws.amazon.com are not reachable from this lane's network): RDS's default rotation period (7 days); whether turning management on for an existing instance sets a new password at once; that 7-day Performance Insights retention is free; how many AWS Budgets are free.

## Cost
Sample, Unconfirmed: Performance Insights at 7 days is AWS's free tier; AWS Budgets' first budgets are free (two budgets here, one per stack). The managed secret replaces the CDK one (one secret either way). No paid run in this PR (synth and tests only).

## On the demo
Nothing changes at :4400 (infrastructure only).

Docs read: aws-cdk-lib@2.278.0 aws-rds DatabaseInstanceProps manageMasterUserPassword, performanceInsight*, CfnDBInstance MasterUserSecret (the package's own .d.ts and instance.js in node_modules; no Context7 in this lane)
Docs read: aws-cdk-lib@2.278.0 aws-budgets CfnBudget (the package's own budgets.generated.d.ts)

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (rotation, Performance Insights, Budgets, manageMasterUserPassword), open PRs, main's deploy/cdk and qa/BUGS.md; none (PF-8s rotates the app's own secrets, not the RDS admin password; no Budgets row), as the row says.

## Questions
* **Answered: (b), RDS-OWNER-LOGIN-ROLE** (the Answers Lead for Lead 9, 14 Dec). Its PR is open: https://github.com/expat-ready/xpatready/pull/7039 (branch `claude/runtime-owner-login`, §3a in RUNBOOK-secrets.md). This branch only points at it (§8 step 1 expects its role; the deploy hold); its SQL, runbook §3a and checks are not repeated here. The two PRs touch the same runbook file in different sections; `git merge-tree` of both heads is clean. The owner gets a login role of its own (RUNBOOK-secrets §3's two-role turns, `DATABASE_OWNER_URL` moved to it, `xr_admin` for a person in an emergency only), row RDS-OWNER-LOGIN-ROLE on the records branch `claude/answers-records-1214-next`. The founder is not asked to run §8 step 1 now. This PR does not wait on it (the merge deploys nothing); only the §8 staging deploy waits, and step 1 stays in the runbook as its guard.
* **For the founder (AWS session), after #7039's §3a has run on staging:** runbook §8 steps 1–7 on staging: the pre-check, `cdk diff`, `cdk deploy xr-staging`, one forced rotation, the health check after it. This lane's AWS keys are refused (`InvalidClientTokenId`), so it cannot run them.

Context share: about 45 % of this session.

## Review round 3 (reviewer agent, diff only, on a5467025a496e31b1127eb3947606a6a474e73fe: Approve, 0 Important, 1 Nit)
* Nit 6 (§8 says "§3a", which is on #7039's branch, not on this one, if this PR merges first): not changed. Step 1's first mention names "RDS-OWNER-LOGIN-ROLE's §3a … PR #7039", and the hold keeps any deploy from running before §3a has run; a text-only change would reset the Approve for no safety gain.
* Consistent with #7039's §3a (step 1 expects `xr_admin` before, `xr_owner_a` after, `xr_owner_b` at the next turn); step 1's command byte-identical on both branches; no duplication; the hold matches `tools/rollback.sh` (`--use-previous-template`). CDK suite 282 pass, 0 fail.

## Fresh reviewer (REVIEW.md §6; round limit reached), whole head 1474c8531ca4c2a70bf850779d33c0d22ff054a1: Approve, 0 Important, 2 Nits (`product/screens/RDS-ROTATION-INSIGHTS/review.md`)
* Nit 9 (`--no-execute` without `--exclusively` also left an empty change set on `xr-staging-copy`, which the delete step does not remove): fixed in the next commit: `--exclusively` and `--method=prepare-change-set` (the non-deprecated form of `--no-execute`).
* Nit 10 (on `Conditional` the query gave no reason): fixed in the same commit: the query also prints each change's property, `RequiresRecreation` and source.
* Its question, carried to Questions below: if step 2 answers `Conditional`, the staging proof waits on a decision.

## Question for the tech lead (17 Dec)
* If runbook §8 step 2's change set answers `Replacement: Conditional` (the CDK CLI's resource spec marks `PerformanceInsightsKMSKeyId` "maybe" replacing), the staging proof stops. Options: (a) Performance Insights on RDS's own `aws/rds` key, which needs `databaseFindings`' stage-key rule relaxed for Performance Insights only; (b) keep the stage key and plan a window with a snapshot restore. Recommendation: decide only if the change set says so; nothing to change before.

* Fresh reviewer, round 2 (diff only, 1474c853 → b3c257d7309719a6bb67cb6e9efa0706d1838896): Approve, 0 findings; Nits 9 and 10 confirmed fixed (`--method=prepare-change-set` takes `--change-set-name` in aws-cdk 2.1147.0; the query checked with jmespath 0.16.0). The commit after it adds only this record and the review text (no code, no runbook).
