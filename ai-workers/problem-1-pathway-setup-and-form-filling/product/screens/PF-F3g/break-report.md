# PF-F3g break report: documents-bucket put denies exempt the GuardDuty malware plan role

Breaker, 4 Dec 2026. Commit 135a4fd7d23b8261381a2ddfd1f8be912a0e821b (CDK tree identical at branch head dd8a99ec).
Synth only, no AWS call. `npm test` in deploy/cdk: 199 pass, 0 fail. Planted edits: a node script
(scratchpad, not committed) that clones the xr-staging template and runs malwareScanFindings, bucketFindings,
bypassFindings, resourcePolicyFindings, typeFindings and regionFindings (baseline: 0 findings each).

## Question: a header-less put into the documents bucket by anyone but the plan's role?
No, not with the committed template. Each item below is about how the policy behaves in real AWS, based on the IAM and S3
documentation. Nothing was run against AWS. Items marked Unconfirmed could not be proven without an account.

| # | Path tried | Result | Sev |
|---|---|---|---|
| S1 | Assumed-role session of another role | aws:PrincipalArn is the role ARN (not the session), which differs, so the deny applies. Held | - |
| S2 | Service principal, anonymous, presigned by a non-role signer | Here aws:PrincipalArn is either absent or a different ARN. ArnNotEquals is a negated operator without IfExists, so a missing key still evaluates true and the deny applies. Held | - |
| S3 | Cross-account principal with the same role path and name | The account number in the ARN differs, so the deny applies. Held | - |
| S4 | Account root | `arn:aws:iam::<acct>:root` does not match, so it is denied. Root can rewrite the bucket policy, which is outside this row | - |
| S5 | CopyObject, Batch Operations copy, CreateMultipartUpload | All are authorized as s3:PutObject under the caller's or job role's ARN, so the deny applies. Held | - |
| S6 | UploadPart / CompleteMultipartUpload | The encryption header is set on CreateMultipartUpload. Whether a part request is evaluated as Null=true (and so denied) is Unconfirmed, and it is the same as before (PF-F1c). Neither request creates an object with different encryption. Not a bypass | - |
| S7 | Presigned URL signed with the role's credentials | Only GuardDuty holds a session: the trust allows `malware-protection-plan.guardduty.amazonaws.com` alone. Held | - |
| S8 | iam:PassRole of the role to another service | The trust names GuardDuty's malware service only, so no other service can assume the role. Passing it to a second plan (on any bucket) lets GuardDuty put only the validation object here. Held | - |
| S9 | Another account's GuardDuty plan naming this role (confused deputy) | Cross-account PassRole is impossible. The trust has no aws:SourceAccount/SourceArn condition (it matches AWS's template). Hardening only, Unconfirmed | Minor |
| S10 | Role deleted and re-created with the same name | The exemption compares the ARN string, not the RoleId, so a re-created role is exempt again. Doing this needs IAM admin rights, which can already edit the bucket policy | Minor |
| S11 | The role itself | It is exempt from both denies, so it may put the validation object with AES256 or dsse, not only header-less. Its policy allows the validation key only (CopyObject onto that key needs PutObject on it). Inherent to the design: the NotKms deny alone already refuses a missing header | Minor |
| S12 | s3:ReplicateObject into the bucket (not s3:PutObject) | The denies don't cover it, and they didn't before this commit either. In the template, replication targets are checked by regionFindings, and grants by bypassFindings and resourcePolicyFindings | Minor (pre-existing) |
| S13 | PutObject with aws:kms and *another* KMS key id | The header is present, so this is outside the question. The denies don't pin the key id (pre-existing since PF-F1c) | Minor (pre-existing) |

## Planted template edits (a later PR)
Caught (the guard that fires is in brackets):
- A1 ArnNotEqualsIfExists [malware, bucket]. A2 ForAnyValue:ArnNotEquals [malware, bucket].
  A3 StringNotEqualsIgnoreCase on the header [malware, bucket].
- A4 aws:PrincipalTag added inside the StringNotEquals block [malware, bucket]. A5 aws:SourceVpce added inside the Null block [malware, bucket].
- A6 Fn::If around the exemption value [malware, bucket]. A7 Fn::Sub `role/*` [malware, bucket].
  A8 Fn::If around the whole Condition [malware, bucket].
- A9 NotPrincipal instead of the exemption [malware, bucket, resourcePolicy].
  A10 Sid renamed, plus a task-role exemption [malware, bucket]. A26 deny Action `s3:Put*` [bucket].
- A11 Allow statement (cross-account put) in the documents bucket policy [resourcePolicy].
- A15 ManagedPolicy on the role [malware, type]. A20 IAM::Policy attached by a literal RoleName [bypass].
  A22 a second PutObject `/*` statement [malware]. A23 NotResource [malware, bypass].
- A16 the role used as the ECS task role [bypass]. A17 the trust widened to ecs-tasks [malware, bucket, bypass].
- A18 a second plan on the documents bucket [malware, bucket]. A19 a second plan, with its own role, on exports, and exports exempting it [malware].
- A21 the task role given iam:PassRole and guardduty:CreateMalwareProtectionPlan [bypass]. The cases in the PR's own tests also pass.

Missed:
| # | Edit | What deploys | Sev |
|---|---|---|---|
| B1 | A13: CloudFormation resource-level `"Condition": "Never"` (`Fn::Equals ["a","b"]`) on DocumentsBucketPolicy | The policy is never created, so there are no put denies on the bucket. Any role with s3:PutObject (the task role) can then put AES256 or dsse objects. All six guards read `Properties` only: bucketFindings statementsFor (lib/checks.ts:228), malwareScanFindings (lib/service-checks.ts:728). regionFindings accepts the Conditions section | Major (pre-existing, PF-F1c) |
| B2 | A12: a second AWS::S3::BucketPolicy on `{Ref: DocumentsBucket}` holding only the TLS deny | S3 keeps one policy per bucket. Whichever resource CloudFormation applies last replaces the other, and deleting either one removes the whole policy. bucketFindings merges statements across policies (checks.ts:228), so the denies still look present. malwareScanFindings doesn't count policies per bucket | Major (pre-existing) |
| B3 | A14: B1 and B2 combined | Same as B1 and B2 | Major (pre-existing) |
| B4 | A27: a second BucketPolicy naming the documents bucket by a literal name | Same as B2, once the generated name is known. statementsFor matches only `"<logicalId>"` (checks.ts:228) | Minor (pre-existing) |
| B5 | A24: resource-level Condition on the plan | No plan, but the exemption stays. Only GuardDuty can assume the role, so this is not a bypass, but the "exemption only with its plan" rule isn't held | Minor |
| - | A25: role Path changed | The exemption is a GetAtt, so it follows the path. Not a finding | - |

## What held
- The exemption is exact on both denies, on the documents bucket only, and only for the plan's role (malwareScanFindings
  service-checks.ts:689-739, bucketFindings checks.ts:265-272). Any other operator, key, intrinsic, NotPrincipal,
  second exemption, or exemption on another bucket was caught.
- The role is trusted by GuardDuty's malware service alone, with exactly one policy, and that policy is the template
  checked statement by statement. Its only put is the validation object. No managed policy, inline policy or boundary.
- The new allowances in bypassFindings (scanOwn, MALWARE_SCAN_ACTIONS) apply only to a role whose actions are exactly
  the template's. A task role reusing those resources is refused.
- The new type admits AWS::GuardDuty::MalwareProtectionPlan only. A Detector, RolePolicy or ManagedPolicy is still refused.

## Recommendation (no new scope; for the Lead)
B1–B4 are older than this commit. They come from bucketFindings reading `Properties` and merging bucket policies, and
they weaken the claim that "the bucket itself refuses" a put without aws:kms on every bucket. Suggested follow-up row:
refuse a resource-level `Condition` on any estate resource, and allow at most one BucketPolicy per bucket, by Ref.

Breaker verdict: Approve 135a4fd7d23b8261381a2ddfd1f8be912a0e821b
Answer: No. As committed, only GuardDuty's malware plan role (and only for the validation-object key, by its own policy) can put without the aws:kms header. Anyone else, including other roles' sessions, service principals, anonymous callers, other accounts, root, copy and batch jobs, and presigned URLs, is denied. The guards do miss two older later-PR edits that would remove the denies entirely: a resource-level CloudFormation Condition on the bucket policy, and a second bucket policy (B1–B2, Major, pre-existing).
