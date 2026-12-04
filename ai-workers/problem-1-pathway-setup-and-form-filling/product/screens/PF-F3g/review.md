# PF-F3g review: GuardDuty malware plan in CDK, documents put denies exempt its role only

Reviewer, round 1, 4 Dec 2026. Commit 135a4fd7d23b8261381a2ddfd1f8be912a0e821b (branch claude/peaceful-brown-bszodg; head dd8a99ec adds only the PR body file, CDK tree identical).
Infrastructure code, not a screen: REVIEW.md applies; no journey test (there is no screen or journey to walk; journey score: not applicable).
**Risky PR** (permissions: an IAM role and a bucket-policy exemption), so REVIEW.md §5 applies: each Important is fixed, or resolved with a one-line reason, before Approve.

**2 Important, 2 Nit, 0 Pre-existing** (the pre-existing guard gaps B1-B4 are already in `break-report.md`; not repeated here)

## What was run
* `npm test` in deploy/cdk: 199 pass, 0 fail. `npm run synth`: exit 0.
* Synthesized `xr-staging` read by hand: the role, its one policy (8 statements, Sids, actions, resources and both conditions equal to GuardDuty's template as given in the brief), the trust (`malware-protection-plan.guardduty.amazonaws.com`, `sts:AssumeRole`, nothing else), the plan (`Tagging: ENABLED`, `S3Bucket.BucketName: {Ref: DocumentsBucket}`, no prefixes, `DependsOn` the role, its DefaultPolicy and the documents bucket policy), and the two documents denies, each `{header test} + ArnNotEquals {aws:PrincipalArn: GetAtt MalwareScanRole.Arn}`. Exports and imports denies are unchanged. The data key's policy allows the account root (IAM delegation), so the role's `kms:GenerateDataKey`/`kms:Decrypt` via s3 takes effect.
* Mutation run in a scratch worktree (12 one-line mutations of the new guard code, whole suite each time) and 4 planted templates. The results are below.

## IAM semantics: correct
* For GuardDuty's assumed-role session, `aws:PrincipalArn` is the role ARN (`arn:aws:iam::<acct>:role/<path><name>`), not the session ARN. `Fn::GetAtt Role.Arn` gives that same ARN, path included, so `ArnNotEquals` matches the plan's role and only it.
* The conditions in one Deny are ANDed. The deny applies when the header test is true **and** the caller is not the role. Everyone else keeps both denies exactly as before. For a caller with no `aws:PrincipalArn` (anonymous, a service), the negated operator without IfExists evaluates true, so the deny still applies.
* The role's own policy allows `s3:PutObject` only on `<documents>/malware-protection-resource-validation-object`, so the exemption opens nothing else. Default KMS encryption (the data key, `GenerateDataKey` via s3 granted) still encrypts that object.

## Findings

### 1. Important: the line that refuses an added grant on the role is not proven by any test (test proves nothing)
`lib/service-checks.ts:722` (`for (const st of got) if (!want.includes(st)) …`). Delete that line and all 199 tests still pass (mutation M9).
* The row's Done-when says "the role can `PutObject` only the validation object". Its fail case `test/malware-scan.test.ts:86` ("put on every object") *edits* the template's own statement, so it is caught by the "lacks GuardDuty's AllowPutValidationObject" loop (line 723), not by line 722.
* A planted **extra** statement `{s3:PutObject, Allow, <documents>/*}` in the role's DefaultPolicy is caught only by line 722: 1 finding with the line, **0 findings** across malwareScanFindings, bucketFindings, bypassFindings, resourcePolicyFindings and typeFindings without it.
* That edit is exactly the case the exemption depends on: with it, the exempt role could put any header-less object.
* **Fix:** add a fail case that pushes a new `s3:PutObject` statement on `<documents>/*` (keeping the template's statements intact) and asserts `malwareScanFindings` reports it. Check that the case fails with line 722 removed.

### 2. Important: the bypass guard now accepts any GuardDuty-trusted role on any bucket, not only the plan's role (weakened check)
`lib/checks.ts:513-520` (`scanOwn`) and `lib/checks.ts:451` (`SERVICE_ACTIONS[MALWARE_SCAN_SERVICE]`).
* `scanOwn` keys on "this role's allowed actions are MALWARE_SCAN_ACTIONS", which holds for **every** role trusted by `malware-protection-plan.guardduty.amazonaws.com`. For any such role it accepts `<any bucket of this stack>/*`.
* `malwareScanFindings` (`lib/service-checks.ts:697-722`) holds only the role the plan names to the template. A role the plan does not name is checked by nothing.
* Planted on xr-staging: a second role with the same GuardDuty trust and a policy `{s3:GetObject, s3:PutObject} on <exports>/*`. Result: **0 findings** from all five guards.
* Before this PR, such a role was refused outright, because the malware service was not in `TRUSTED_SERVICES`.
* The PR body claims "accepts `<bucket>/*` and the managed EventBridge rule ARN for that role only". The test title at `test/malware-scan.test.ts:128` says "for the plan's role only". The test only proves "not for a task role". The row asks that the plan's role be the only extra principal.
* Exploitability is low: only GuardDuty can assume such a role, and only when a plan names it. A hand-made plan outside the stack could do that. But the guard no longer holds what it claims.
* **Fix (either one):**
  * in `malwareScanFindings`, require that every `AWS::IAM::Role` trusted by `MALWARE_SCAN_SERVICE` is the plan's role (exactly one in the stack); or
  * make `scanOwn` accept only the role `scanRolesOf(t, <documents>)` returns, and only the documents bucket's ARN.

  Either way, add the planted second role as a fail case.

### 3. Nit: a comment moved to the wrong field (comment drift)
`lib/estate.ts:30` now reads `readonly malwareScan: MalwareScan; // PF-F3g: … // PF-23c: the app's log group …`. The PF-23c comment belongs to `observability` on line 29, where it was before. **Fix:** put it back on line 29.

### 4. Nit: the edge hash mask is wider than this row's addition (test weaker than claimed)
`test/edge.test.ts:192` deletes `ArnNotEquals` from every `DenyPut*` statement on **every** bucket policy, whatever its value. So the "nothing else moved" hash would no longer notice an exemption added to the exports or imports bucket. Today `bucketFindings` and `malwareScanFindings` still catch that, so it is not blind overall, and the hashes do still equal main's unchanged `BEFORE` values (verified: the constants are not edited, and the suite passes). **Fix:** strip only on the documents bucket's policy, and only when the value equals `{"aws:PrincipalArn": {"Fn::GetAtt": [<MalwareScanRole id>, "Arn"]}}`.

## What held (no finding)
* **Exemption on another bucket:**
  * on exports: caught by both guards (test cases, and my lowercase `aws:principalarn` variant is caught by the case-insensitive `principalKey`);
  * the plan moved to exports: caught.
* **A second plan:** on exports with its own role, or on documents: caught by `plans.length !== 1`.
* **Wildcard, ArnNotLike, a literal ARN, a second ARN in the list, IfExists or ForAnyValue, an extra key:** caught by both guards.
* **The role reused:** as the task role, or with its trust widened: caught by the trust match in `scanRolesOf`, and by bypass.
* **Mutations:**
  * M1 (principalKey), M3 (scanOwn for any role), M5 (inline check), M10 (trust check), M11 (exempt on all buckets) and M12 (bucket-policy DependsOn) each fail tests.
  * M2 and M7 (the >1-plan handling in bucketFindings) and M6 and M8 (the two condition checks in malwareScanFindings) survive, but only because another guard covers each one. That redundancy is fine.
* **Template fidelity:** the policy matches the brief's 8 statements. `kms:ViaService` uses StringLike `s3.ca-central-1.amazonaws.com`. The EventBridge rule is scoped to this account and region.

## Questions (left-out work, P-582)
* The trust has no `aws:SourceAccount` or `aws:SourceArn` confused-deputy condition. It matches GuardDuty's template as given, so this is not a finding. Whether to harden it is for the Lead (break report S9).
* Plan status Active and the EICAR tag THREATS_FOUND are deploy steps after the founder's yes. The PR names them as not provable from the lane.
* The pre-existing gaps B1-B4 (a resource-level Condition on the bucket policy, a second bucket policy on the same bucket) need their follow-up row (break report).

Verdict: Changes 135a4fd7d23b8261381a2ddfd1f8be912a0e821b

## Round 2 (diff only, P-277)

Reviewer, 4 Dec 2026. I read only `git diff 135a4fd..7cdba8c7c4002f936bacf6b76001b702ddd158c7 -- …/deploy/cdk`. The commits in between (dd8a99ec, the PR body; 7e8a3e67, the breaker report) are records.

**0 Important, 0 Nit, 0 Pre-existing**

### What was run
* `npm test` in deploy/cdk: 199 pass, 0 fail. The new checks are assertions inside existing tests, so the count does not change.
* `npm run synth`: exit 0.
* Mutations, each run on the whole suite in a scratch worktree at 7cdba8c:
  * removing `lib/service-checks.ts`'s added-grant line (round-1 M9): 1 test fails;
  * removing the second-role check (`lib/service-checks.ts:702`): 1 test fails;
  * removing the bucket gate in `scanOwn` (`lib/checks.ts:520`): 1 test fails;
  * removing the plan-role gate in `scanOwn` (`lib/checks.ts:518`): all tests still pass. This is redundant, not blind. The bucket gate still refuses a non-plan role's `<bucket>/*`, and `malwareScanFindings` refuses any second GuardDuty-trusted role. The only thing the plan-role gate adds alone is the GuardDuty managed-rule ARN for such a role. No finding.

### Round-1 findings
1. **Finding 1 (Important): fixed.** `test/malware-scan.test.ts:99-104` adds an extra `s3:PutObject` on `<documents>/*` beside the template's statements. It asserts the "is not in GuardDuty's template" finding and no "lacks" finding. With the added-grant line removed, the suite now fails. This fixes the root cause (the guard line is now proven).
2. **Finding 2 (Important): fixed.**
   * `lib/checks.ts:513-520` (`scanOwn`) now applies only when every holder is a plan's role, and accepts `<bucket>/*` only on a bucket that role's plan protects.
   * `lib/service-checks.ts:701-702` refuses any second role that GuardDuty's malware service may assume.
   * New fail cases in `test/malware-scan.test.ts:143-152`: my planted second role on `<exports>/*` (refused by both guards), and the plan's own role on `<exports>/*` (refused by the bypass guard).

   This fixes the root cause.
3. **Finding 3 (Nit): fixed.** `lib/estate.ts:29-30`: each comment is back on its own field.
4. **Finding 4 (Nit): fixed.** `test/edge.test.ts:192-196` now strips only the documents bucket's `ArnNotEquals`, and only when it equals the plan role's GetAtt. Any other exemption now changes the hash. The `BEFORE` hashes are unchanged and still pass.

Nothing new in the diff.

Verdict: Approve 7cdba8c7c4002f936bacf6b76001b702ddd158c7

## Round 3 (merge of origin/main only, P-277)

Reviewer, 4 Dec 2026. Head `8f1077f89401e2854261504d464b3eef56926f17` merges origin/main (`8bfbfcf94d`, the current origin/main) into `9b5f02fd6b`. Diff only: nothing outside the merge was reviewed.

**0 Important, 0 Nit, 0 Pre-existing**

### What changed since the approved code
* `git diff 7cdba8c..9b5f02fd6b`: records only (the PR body, the PR-comment lines, this review). No code.
* `git diff 9b5f02fd6b HEAD` on the PR's 11 files (`deploy/cdk/lib/{checks,estate,malware-scan,service-checks}.ts`, `deploy/cdk/test/{backup,edge,malware-scan}.test.ts`, the PR body, the comment lines, the break report, this review): empty. The merge changed none of the PR's files.
* Main's incoming changes (211 files) include nothing under `deploy/cdk/`. Under `deploy/`, only `RUNBOOK-secrets.md` changed: prose about PF-8s and the sealed-store report, plus backlog-style rows that name PF-F3g. These do not conflict with the PR's code. The new `.github/workflows/walks-stripe.yml` is limited to journey and Stripe paths, so it does not touch the CDK.
* One new link: main's `tests/check_pf8s_sealed_stores.ts` (PF-8s, the sealed-store tripwire) reads `deploy/cdk/lib/service.ts` as text. The PR does not change `service.ts`, so the PR's CDK changes cannot affect that check. The suite selector still picks it up through the import graph.

### What was run (isolated worktree at the head)
* `npm test` in deploy/cdk: 199 pass, 0 fail (same as round 2).
* `npm run synth`: exit 0.
* `run-suites.sh --changed origin/main..HEAD`: I could not re-run it. The scratch worktree has no demo database, and start.sh would bring up :4400, which a reviewer must not use. So the script stopped with exit 2 before any suite ran ("the demo database is not running"). That is an environment limit, not a finding. It chose the same 7 suites as the lane's run. The lane's log for commit 8f1077f894 shows:
  * `check_pf8s_sealed_stores.ts` 39 passed, 0 failed;
  * check_engine, check_w1_start_setup, check_w1_structure, check_dv_backbone_browser and check_case_engine PASS;
  * check_screen01_api quarantined (P-205).

  CI's run on the PR is the authority for this check.

### Earlier findings
Round-2 Approve stands. The round-1 findings 1-4 stay fixed: none of their lines changed.

Verdict: Approve 8f1077f89401e2854261504d464b3eef56926f17
