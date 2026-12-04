# Break report: AUD-2c part 1 + proof scripts (the audit archive bucket, S3 Object Lock in compliance mode)

Breaker, 4 Dec 2026. Target: commit `e2e53c0959` (branch `claude/zen-allen-nofeke`). No screen and no app: I attacked the synthesized
CloudFormation and the guard functions. **Isolation:** while I worked, the branch moved to `16d0a6e060` and the shared working tree
was being edited (one `service.test.ts` run failed mid-edit and passed on a re-run). So every result below comes from a clean
`git archive` of `e2e53c0959` in the scratchpad (node_modules symlinked). There, `node --test test/*.test.ts` gives 197 pass and
1 fail. The failure is PF-8a's CI-workflow test, which reads `.github/`; that folder was not in the archive, so the failure
has nothing to do with this row. `npm run synth` and `npm run synth:proof` succeed. Nothing was deployed and AWS was never called.

**Method:** a scratchpad script synthesizes `buildApp()`, clones `xr-production`, plants one change per attack, and runs
`archiveFindings`, `archiveTaskFindings`, `bucketFindings`, `backupFindings`, `bypassFindings`, `resourcePolicyFindings`,
`filesTaskFindings`, `regionFindings` and `typeFindings` over it. The baseline gives no finding from any guard.

## Findings (0 Blocker, 2 Major, 7 Minor)

| # | Attack | Expected | Actual | Sev. | Where |
|---|---|---|---|---|---|
| F1 | A second `AWS::S3::BucketPolicy` on the archive bucket, holding the plain-HTTP deny but no `NoLockChange` (S3 keeps one policy per bucket, so on deploy the later policy replaces the construct's) | Caught: the lock-configuration deny would be gone | **Not caught by any guard.** `archiveFindings` merges the statements of *every* policy on the bucket (`flatMap`), so the old policy's deny still counts. A one-statement harmless second policy is also not caught (attacks 4f, 9e) | **Major** | `lib/audit-archive.ts:138` (same pattern for the TLS check, `:140`) |
| F2 | `cleanup-proof.sh --key-only <key id>`, run as the account root | Schedules only the proof key for deletion | Schedules **any** key id given, with no check of alias `alias/xr-proof-audit-archive`, description or tag. This is the one root break-glass path, so a pasted production archive-key id is scheduled for deletion (7-day window), the very thing the key deny exists to stop | **Major** | `proof/cleanup-proof.sh:32-37`, `:22-29` |
| F3 | Lifecycle rule with `NoncurrentVersionTransition` (singular, still a valid CloudFormation property) to `DEEP_ARCHIVE` after 1 day | Caught, like `Transitions` / `NoncurrentVersionTransitions` | Not caught. The list checks `Transitions`, `Transition` and `NoncurrentVersionTransitions` only. Nothing is shortened, but old versions become unreadable until restored | Minor | `lib/audit-archive.ts:135` |
| F4 | `IntelligentTieringConfigurations` with `DEEP_ARCHIVE_ACCESS` on the archive | Caught (same effect as a transition) | Not caught by any guard | Minor | `lib/audit-archive.ts:132-136` |
| F5 | `UpdateReplacePolicy: Delete` on the archive bucket and key | Caught (only `DeletionPolicy` is checked) | Not caught. On a replacing change, CloudFormation would try to delete the old bucket and key. The lock and the key deny make that fail, so the harm is a failed or messy update, not data loss | Minor | `lib/audit-archive.ts:128`, `:145` |
| F6 | Archive key `Enabled: false` (CloudFormation calls DisableKey) | Caught at synth | Not caught at synth. The key-policy deny refuses it at deploy, so the stack update fails rather than the key being disabled | Minor | `lib/audit-archive.ts:143-147` |
| F7 | Proof passes on an IAM refusal: `expect_denied` counts any non-zero exit whose text contains `AccessDenied` | A pass only when the *lock* refused | If the founder's session lacks `s3:DeleteObjectVersion` or `s3:PutObjectRetention`, an IAM `AccessDenied` counts as a lock refusal (S3's lock text, "protected by object lock", is not required). The "version is still there" line is printed but never asserted, and `RetainUntilDate` is not checked to be about 1 day ahead | Minor | `proof/prove-object-lock.sh:45`, `:53`, `:39` |
| F8 | Who can remove the two "denied to all but root" protections | As the comments say | Any IAM admin, not only the root, can rewrite the bucket policy (`s3:PutBucketPolicy` / `DeleteBucketPolicy`, which nothing denies) or the key policy (`kms:PutKeyPolicy`, reachable through the root `kms:*` delegation), then lock-configure or schedule deletion. The comments and README understate this. It is defence in depth, as the brief says, but the "root only" claim is wrong | Minor | `lib/audit-archive.ts:11`, `:14-15`, `:60-63` |
| F9 | The brief says "explicit deny on `s3:DeleteObject*`" | Every object-delete action denied | `ARCHIVE_DENY` lists `DeleteObject` and `DeleteObjectVersion` only (`DeleteObjectTagging` and `DeleteObjectVersionTagging` are absent). Harmless today, because the role is never allowed them, but it differs from the brief | Minor | `lib/audit-archive.ts:40` |

## What held (attack → guard that caught it)
* **Retention:** GOVERNANCE, Years 1, Years 7 + Days 1, and no `ObjectLockConfiguration` were caught by `archiveFindings` (exact default-retention compare). Its own tests cover 6 years, 2555 days, a swapped stage number and an 8-year want.
* **`ObjectLockEnabled: "true"` as a string:** the bucket is not counted as locked, so the usual bucket, backup and files rules all apply. There is no escape route.
* **Roles:**
  * Task role `s3:*`, `s3:Get*`, `s3:DeleteObjectVersion`, `kms:*` on the archive key, `s3:PutLifecycleConfiguration` or `s3:PutBucketPolicy` on the archive: `archiveTaskFindings` and `bypassFindings`.
  * The deny list narrowed: `archiveTaskFindings`.
  * The Backup role, the execution role or a new ECS role reaching the archive (`s3:*`, `GetObject`, Resource `"*"`): `archiveTaskFindings` ("only the service's task role may") and `bypassFindings`.
  * `arn:aws:s3:::*/*`, `NotAction`, `NotResource`: `bypassFindings` (unreadable or not on the list) and `filesTaskFindings`.
  * A user-attached policy: `bypassFindings`. `AWS::IAM::RolePolicy`, `AWS::S3::AccessPoint` and `AWS::KMS::Grant`: `typeFindings`.
* **Broad grants hidden next to archive statements:** the archive statement plus the files bucket, `"*"` or `arn:aws:s3:::*`; a `Ref`-built prefix wildcard; the archive-key statement plus the DataKey; archive and files objects in one statement. All were caught by `archiveTaskFindings` and `filesTaskFindings` (the `archiveOnly` skip does not hide them) or by `bypassFindings`.
* **The global allow-list widening** (`s3:PutObjectRetention`, `kms:Encrypt`) used on the files bucket or the DataKey: `filesTaskFindings`.
* **Bucket policy:** `NoLockChange` removed, given a condition, or turned into `NotAction`, and the whole policy removed: `archiveFindings` / `bucketFindings` / `resourcePolicyFindings`. Any Allow in it: `resourcePolicyFindings`.
* **Replication to us-east-1:** `archiveFindings` ("replicated elsewhere") and `regionFindings`. An inventory export to a foreign bucket: `regionFindings`.
* **Lifecycle:** caught by `archiveFindings`:
  * expiry at 30 days;
  * old versions at 1 day with `NewerNoncurrentVersions`;
  * `NoncurrentVersionExpirationInDays`;
  * an expiry given as a string;
  * a Prefix-filtered or tag-filtered rule at 1 day;
  * `ExpirationDate`;
  * `Transitions`.
* **A second bucket with Object Lock on**, to escape the put-encryption denies, the 35-day old-version rule and the backup selection: tried with governance mode, with no default retention, and with Object Lock switched on for the documents bucket itself. `archiveFindings` caught each ("2 archive buckets (Object Lock on), not 1"), as did `archiveTaskFindings` and `filesTaskFindings`. Limit: `archiveFindings` and `bucketFindings` run on the two home stacks only (an earlier limit of PF-8a/PF-8rc, not new here).
* **Key:**
  * The archive key also encrypting the documents bucket: "also encrypts another bucket".
  * `DisableKey` dropped from the deny, or an `ArnNotLike *` condition: "does not deny".
  * A key-policy Allow to another account or to the task role: `resourcePolicyFindings`.
  * A multi-region key, or AWS's own `alias/aws/s3` key: caught.
* **Region:** `regionFindings` passes on all stacks and on the proof stack. Its own DW2 test catches a us-east-1 copy.
* **Proof scripts:** both refuse when `CI` is set. Every line goes through `redact` (12-digit runs become `<account>`), including the `cdk destroy` and `delete-bucket` output. `cdk.out.proof/` is in `.gitignore`. The synthesized proof template holds no account number (`BootstraplessSynthesizer`). The PASS needs exactly 3 refusals plus `COMPLIANCE` mode. The normal clean-up path takes the bucket and key only from the proof stack's outputs, and deletes versions by id.
* **Not verified:** how the clean-up's JMESPath query treats null `Versions` / `DeleteMarkers` (no `aws` CLI or `jmespath` here). By the spec, null projections are dropped, so it should be safe.

## Re-check (fixes at `5fc60194b0`, 4 Dec 2026)
I re-ran both attack scripts against the checked-out tree, on its guards, and added five new attacks (N1-N5) aimed at the
fix diff. `npm run synth` and `npm run synth:proof` succeed. `node --test test/*.test.ts` gives 198 pass, 0 fail. Of the
earlier attacks, 57 are now caught (52 before), and none that was caught regressed. The 3 still marked "MISSED" are harmless
by design: `PendingWindowInDays`, an `ExpiredObjectDeleteMarker`-only rule, and an empty placeholder.

| # | Now | Evidence |
|---|---|---|
| F1 | **Caught now.** | A second policy, with `{Ref}` or `Fn::Join` naming the bucket (attacks 4f, 9e, N5), gives "2 bucket policies, not 1" (`lib/audit-archive.ts:151-153`). |
| F2 | **Caught now.** | `--key-only` refuses (exit 2) any key whose description is not exactly `Expat Ready proof: the audit archive (Object Lock, compliance mode)`. The construct writes `Expat Ready <stage>: …`, so the staging and production keys never match. The normal path checks the same description before scheduling deletion. A `describe-key` error never matches, so it also refuses (`proof/cleanup-proof.sh:35-39`, `:67`). |
| F3 | **Caught now.** | `NoncurrentVersionTransition` gives "has a date or a transition". |
| F4 | **Caught now.** | `IntelligentTieringConfigurations` and `InventoryConfigurations` give "tiering or inventory configured". |
| F5 | **Caught now.** | `UpdateReplacePolicy: Delete` gives "not retained (UpdateReplacePolicy …)" on the bucket, and "not retained on stack deletion or replacement" on the key. |
| F6 | **Caught now.** | The key's `Enabled: false` gives "the archive key is disabled". |
| F7 | **Caught now** (partly unconfirmed; see note). | Both lock tries now fail on S3's IAM-denial text ("is not authorized to perform"). The keep-until date must fall 23-25 h ahead. The version must still be there and under `COMPLIANCE` (`proof/prove-object-lock.sh:40-41`, `:48-61`). |
| F8 | **Caught now.** | The README and the bucket comment now say that any principal allowed `s3:PutBucketPolicy` or `kms:PutKeyPolicy` can replace those policies. |
| F9 | **Caught now.** | `ARCHIVE_DENY` adds `DeleteObjectTagging` and `DeleteObjectVersionTagging`, which is every `s3:DeleteObject*` action. |

**F7 note:** a plain "Access Denied" with no detail text would still count as a lock refusal. The builder marks the
message texts Unconfirmed, and the output shows them, so this is not counted.

**Opened by the fixes (within the diff):**
* **N1 (Minor): the one-policy count matches by logical id only.** If the archive is given a literal `BucketName` and a
  second `AWS::S3::BucketPolicy` names that literal string, no guard catches it. The second policy would still replace
  the construct's on deploy. The match is `json(Bucket).includes('"<id>"')` at `lib/audit-archive.ts:152`, and no check
  stops a literal `BucketName` on the archive. Planting this takes two changes, hence Minor.
* **Held:**
  * The new `OnlyTheTaskRoleWrites` bucket-policy deny: removing it (N3) or loosening it to `ArnNotLike *` (N4) is caught
    by `archiveTaskFindings`. It is a Deny, so `resourcePolicyFindings` passes it.
  * `s3:GetObjectRetention` on the files bucket (N2): caught by `filesTaskFindings`; the wider allow list does not open
    the files bucket.
  * The proof stack, after the switch to `LegacyStackSynthesizer`: still exactly four resource types, no bootstrap
    parameter, and `archiveFindings` passes.
  * Proof clean-up: it now empties the bucket before `cdk destroy`, so a run before the lock ends keeps the stack and its
    outputs.
* **Nit (not counted):** the README's proof line still lists "destroys the stack" before "removes every version". The
  script now does it the other way round.

**Still open: 0 Blocker, 0 Major, 1 Minor (N1).**
