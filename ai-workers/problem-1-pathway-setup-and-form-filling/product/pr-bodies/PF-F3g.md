<!-- PR body for branch claude/peaceful-brown-bszodg → main, draft. Title: runtime: R1.66 — PF-F3g GuardDuty malware plan in CDK; documents put denies exempt its role only. The cloud lane's PR create call was refused (4 Dec); the Founder desk opens it from this file. -->
Infrastructure code only (deploy/cdk); no migration, no shared contract changed.

## What and why
**PF-F3g (R1.66, virus scan):** GuardDuty Malware Protection for S3 on the documents bucket, now defined in `deploy/cdk/`, with the bucket policy letting GuardDuty's validation object in.

Staging's hand-made plan shows **Warning, INSUFFICIENT_TEST_OBJECT_PERMISSIONS** (Founder desk, read in the console 4 Dec). The bucket policy's two header denies, `DenyPutNotKms` and `DenyPutNoEncryption`, refuse every `s3:PutObject` that does not send the `aws:kms` header. GuardDuty writes its validation object without that header, and default KMS encryption then applies to it. Lead 12's ruling (4 Dec): keep both denies for everyone else, and exempt only the plan's own role.

## The change
* `lib/malware-scan.ts` (new):
  * the role, trusted by `malware-protection-plan.guardduty.amazonaws.com` only;
  * its one policy, which is **GuardDuty's own template, statement by statement with its Sids kept**, scoped to the documents bucket and the data key (`kms:ViaService` s3.ca-central-1);
  * `AWS::GuardDuty::MalwareProtectionPlan` on every object of the documents bucket (no prefixes), with tagging `ENABLED`;
  * the plan `DependsOn` the role, its policy and the bucket policy, because GuardDuty validates when the plan is created.
* `lib/estate.ts`: the role is made before the buckets. On the **documents bucket only**, `DenyPutNotKms` and `DenyPutNoEncryption` each gain `ArnNotEquals {"aws:PrincipalArn": <that role's ARN>}`. Nothing else changes. Exports and imports keep their denies exactly as before.
* Guards:
  * `lib/service-checks.ts` gains `malwareScanFindings`:
    * exactly 1 plan, on every object of the documents bucket, with tagging ENABLED;
    * its role is trusted by GuardDuty alone, with no inline, managed or boundary policy, and with exactly 1 attached policy that equals the template (so the role's **only put is `malware-protection-resource-validation-object`**);
    * both documents denies carry exactly that exemption on top of the header test;
    * **no other bucket-policy deny names a principal condition** (`aws:Principal*`, `aws:userid`, `aws:SourceArn`, …), so the role is the only extra principal.
  * `lib/checks.ts`: these guards are spread across both files.
    * `bucketFindings` accepts the exemption only when it names the role of a GuardDuty plan of this stack that protects that same bucket.
    * `bypassFindings` allows a role trusted by GuardDuty exactly the template's actions, and accepts `<bucket>/*` and the managed EventBridge rule ARN for that role only.
    * `ESTATE_TYPES` gains the plan type. I changed this file as well as `service-checks.ts` because `bucketFindings` and `bypassFindings` live there, and they would otherwise refuse the new role and the changed denies.
* Tests:
  * `test/backup.test.ts`: the role count is now 6 (1 for GuardDuty).
  * `test/edge.test.ts`: the "nothing else moves" hashes now hash each template **with PF-F3g's additions taken out**. They still equal the old hashes exactly, which proves nothing else moved. Without the additions removed, every template in both modes hashes as on main 44ad507fb.

**Source of the role policy:** GuardDuty User Guide, "Create or update IAM role policy", docs.aws.amazon.com/guardduty/latest/ug/malware-protection-s3-iam-policy-prerequisite.html (read 4 Dec 2026), "IAM role policy template" and "Adding Trust relationship policy". Quote: "Allow KMS key actions to access the object before scanning and putting a test object on buckets with the supported DSSE-KMS and SSE-KMS encryption."

## Deploy order (for the founder; the lane deploys nothing, makes no AWS call)
GuardDuty allows **one plan per bucket**, so this order replaces the row's "delete the hand-made plan after the CDK one shows Active":
1. In the staging console, GuardDuty › Malware Protection for S3: **delete the hand-made plan** on the staging documents bucket. Its hand-made IAM role can be deleted afterwards; nothing in the stack refers to it.
2. Deploy staging's stack (the deploy job, from main). CloudFormation creates the role, its policy and the new bucket policy, then the plan.
3. Check that the plan's status is **Active**, not Warning.
4. Put an EICAR test object and check that it is tagged `GuardDutyMalwareScanStatus=THREATS_FOUND`. This proves the row's last Done-when line; it is the founder's step, after his yes.

Between steps 1 and 3 the bucket is not scanned. Nothing reads the scan result yet (R1.66's gate is a later PF-F3 part).

## Done when (row PF-F3g) and the test for each
* The plan exists on the documents bucket with tagging: `test/malware-scan.test.ts` "PF-F3g pass (… 4 templates)" and "fail: no plan, a second plan, another bucket, prefixes, tagging off/unset, the task role, a literal role ARN".
* Both header denies carry the role exemption and no other: "PF-F3g pass … both put denies … exempt that role and no other", and "fail: an exemption for any other principal, a wildcard, a pattern, a literal ARN, on one deny only, or none at all". Each of these 10 cases is caught by **both** `malwareScanFindings` and `bucketFindings`.
* The role can `PutObject` only the validation object: "pass … the role may put only the validation object", and "fail: put on every object / firm keys, delete, s3:*, another bucket, key without ViaService, every rule, a grant gone, inline or second policy, wider trust".
* Plan status Active after deploy, and an EICAR object tagged THREATS_FOUND: **not provable from the lane** (no AWS call). These are deploy steps 3 and 4 above, after the founder's yes.
* The bypass guard is not widened for anyone else: "fail (bypass guard): … for the plan's role only, never for a task role".

Stop after 3 tries on any step.

## Checks and results
* `npm test` in deploy/cdk: **199 pass, 0 fail**. That is 13 new tests: 8 pass tests on 4 templates (staging and production, domain and no-domain modes), 1 pass test on the whole app, and 4 fail tests with 33 planted breaks.
* Synth: `npm run synth` exit 0 (run below).
* CI: `deploy-synth.yml` runs `npm audit`, synth and `npm test` once this PR is ready.

Mutation: every rule has a planted-break test that must fail (33 breaks across 4 fail tests); the 10 exemption breaks are caught by both guards independently.
Duplicate check: searched BACKLOG*.md (row PF-F3g, written 4 Dec by Lead 12; B195 is the outside confirm, done by this), open PRs ("PF-F3g", "GuardDuty", deploy/cdk files: #4858 touches no deploy/cdk file), main's code (no GuardDuty resource), qa/BUGS.md (none); none.
Docs read: aws-cdk-lib@2.275.0 aws-guardduty CfnMalwareProtectionPlan (the package's own guardduty.generated.d.ts)
Docs read: AWS::GuardDuty::MalwareProtectionPlan, CFNActions, CFNTagging, CFNProtectedResource, S3Bucket (https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-guardduty-malwareprotectionplan.html, read 4 Dec 2026)
Docs read: GuardDuty Malware Protection for S3 IAM role policy and trust templates (https://docs.aws.amazon.com/guardduty/latest/ug/malware-protection-s3-iam-policy-prerequisite.html, read 4 Dec 2026)

On the demo: nothing changes at :4400 (infrastructure code only).
Cost: US$0 (no deploy, live AI off). Once it is deployed: GuardDuty Malware Protection for S3 is priced, about US$9-18 a month at 50-100 firms (design/accounts-sitting-2026-11-25.md, R1.66). Staging already runs the hand-made plan.
Context share: about 25% of one session.
Reviewer and breaker: both, because this is a bucket policy (P-303).

## Questions
* Question for the tech lead: this PR touches `lib/checks.ts` as well as `service-checks.ts`, because `bucketFindings` (the put-deny exactness) and `bypassFindings` (the role allow list) live there and would refuse the change otherwise. Recommendation: accept; the edits are confined to the GuardDuty role and the documents bucket.
* Question for the tech lead: the deploy order above corrects the row's "delete after Active" to "delete first", because GuardDuty allows one plan per bucket (per your brief). Recommendation: use the order above in the founder's deploy card.
* Not in this PR: the documents bucket does not set `EventBridgeConfiguration`. GuardDuty turns that on itself through the role (`s3:PutBucketNotification`). CloudFormation leaves an unset `NotificationConfiguration` alone, so a later stack update does not undo it. Recommendation: no change now.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqsq88io3kfJsixD9b
