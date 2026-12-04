# AUD-2c review, round 1: the audit archive bucket, S3 Object Lock in compliance mode (synth only)

**Reviewed commit:** `e2e53c0959c68846238e09e2d868899f0047c8ed` (branch `claude/zen-allen-nofeke`). I worked in a separate detached worktree at that SHA. The branch moved while I was reviewing (`16d0a6e060`, then `bcd6404f9f`). Those commits are **not** reviewed here; they get the round-2 diff-only review (`git diff e2e53c0959..HEAD`, REVIEW.md §6).
**Reviewer:** an independent reviewer that did not build the row (Opus 5.5). This PR is **risky** under REVIEW.md §5 because it grants IAM permissions to a task role, so every Important must be fixed, or resolved with a one-line reason, before Approve.
**Journey score: n/a.** There is no screen. AUD-2c is a deploy row (AWS CDK, synth only) with no UI, so the journey-test skill has nothing to walk.

## Summary

**2 Important, 3 Nit, 0 Pre-existing**

The construct, the five DW checks and the proof stack are careful work. Each of DW1 to DW5 has a passing test on the real stacks and a real failing test on a broken copy. The `edge.test.ts` re-stamp is honest: against the merge base `44ad507fb`, the only changes are the archive's resources, the access-log policy's log-delivery line, and production's four archive grants and two settings. The two copy stacks are unchanged.

The two Important findings are both about who can do what on the bucket:

1. **The app cannot read back what it writes.** The task role lacks one read permission (`s3:GetObjectRetention`), so in production PF-11c's firm close blocks on every firm.
2. **Only the template is checked, not the bucket.** The row says only the app's task role may write. At this SHA that holds only inside the synthesized template; the bucket itself does not refuse anyone else.

## Commands run (at e2e53c0, no AWS call, no `npx cdk`)

| Command | Result |
|---|---|
| `npm test` in `deploy/cdk` | `# tests 198`, `# pass 198`, `# fail 0` |
| `npm run synth` | exit 0, four templates written |
| `npm run synth:proof` | exit 0, `cdk.out.proof/xr-proof-audit-archive.template.json` (1 day, COMPLIANCE, lifecycle 2 days) |
| `npx tsx tests/check_aud2c_retention_parity.ts` (studio) | `PASS check_aud2c_retention_parity: 7/7`, exit 0 |
| Merge-base templates vs e2e53c0 templates, compared field by field | staging: 5 changes (key, alias, bucket, bucket policy, one log-delivery line); production: those plus 4 task-role statements and 2 settings; both copy stacks: 0 changes. No statement removed. |
| Guard probes (a throwaway script on cloned templates, deleted afterwards) | see "Guard changes" below |

## Findings

### 1. Important: the task role cannot read the lock it must verify (bug class: missing IAM permission)

* **Where:** `deploy/cdk/lib/audit-archive.ts:37` (`ARCHIVE_ALLOW_OBJECTS = ["s3:GetObject", "s3:PutObject", "s3:PutObjectRetention"]`), with `lib/checks.ts:443` (`ECS_TASK_ACTIONS`) and the DW3 test, which pins exactly this set.
* **What breaks:**
  * AUD-2's adapter `get()` refuses any object that does not report a COMPLIANCE lock and a keep-until date (`api/src/platform/audit/write-once/s3.ts:102`, it throws `NotLocked`).
  * S3 sends `x-amz-object-lock-mode` and `x-amz-object-lock-retain-until-date` only to a caller that holds `s3:GetObjectRetention`. Otherwise the GET or HEAD still succeeds but the lock fields are missing.
    * The installed SDK states this for HEAD: `node_modules/@aws-sdk/client-s3/dist-types/models/models_0.d.ts:11482` and `:11492`, "This header is only returned if the requester has the `s3:GetObjectRetention` permission".
    * The repository's own fixture records it for both GET and HEAD: `tests/fixtures/pff1-s3/README.md:27`.
    * The S3 user guide, "Viewing the lock information for an object", says the same for GET.
  * The production task role gets `s3:GetObject` but not `s3:GetObjectRetention`. So every `archive.get()` throws `NotLocked`.
  * PF-11c's close calls `archive.get()` twice: on the full export (`closure.ts:89`, giving `PF-11c.no_full_export`) and on the read-back of its own copy (`closure.ts:101`, giving `PF-11c.archive_unreadable`). **In production no firm can ever be closed.** Each daily sweep raises `firm_closure_blocked` for every firm whose day 90 has come.
* **Why the tests miss it:** the brief's permission list omitted this action, and DW3 holds the role to exactly that list. The tests therefore prove the brief, not the adapter's calls.
* **Fix:**
  * Add `s3:GetObjectRetention` to `ARCHIVE_ALLOW_OBJECTS` and to `ECS_TASK_ACTIONS`.
  * Add a DW3 failing case: a role without `s3:GetObjectRetention` fails.
  * Re-stamp the production hashes in `edge.test.ts`.
  * Say in the PR body that the brief's list was short by this one read action. Evidence: the adapter's `get()` and `remove()` both need the lock fields.
  * `s3:GetObjectLegalHold` is not needed; the adapter never reads the hold status.

### 2. Important: "only the app's task role may PutObject" is not enforced by the bucket (bug class: missing resource-policy restriction)

* **Where:** `deploy/cdk/lib/audit-archive.ts:85-90`. The bucket policy at this SHA has two statements, the TLS deny and the `NoLockChange` deny. Neither restricts who may write.
* **The gap:**
  * The row says: "only the app's task role may `PutObject`".
  * At e2e53c0 that holds only inside the synthesized template, through `archiveTaskFindings`: no other role *in this stack* reaches the archive.
  * Any other principal in the account can still `PutObject` or `PutObjectRetention` into the archive: an administrator, a deploy role, or a future role with `s3:*` on `*`.
  * Under compliance mode a forged or mistaken object then cannot be removed for 7 years. For an audit WORM store (SA-11-5) that is an integrity hole, not a style point.
* **Fix:** add a bucket-policy Deny of `s3:PutObject` and `s3:PutObjectRetention` on `<archive ARN>/*` for every principal whose `aws:PrincipalArn` is not the granted task role. Assert it in DW3 with a pass and a fail.
  * Commit `16d0a6e060`, pushed during this review, appears to add exactly this (`OnlyTheTaskRoleWrites`). Round 2 checks it.
  * Round 2 should also confirm that staging (no grant, so no such deny) and the proof stack (the founder's own put) still behave as intended.

### 3. Nit: the proof counts any `AccessDenied` as the lock's refusal (bug class: test proves too little)

* **Where:** `deploy/cdk/proof/prove-object-lock.sh:45`, `grep -q "AccessDenied"`.
* **Problem:** an IAM denial, such as a founder session without `s3:DeleteObjectVersion`, also prints `AccessDenied`. So "3 of 3 refused" could be shown without the lock being tested.
* **Fix:** for the delete and the shorter retention, also require S3's Object Lock wording (for the delete, "object protected by object lock"). Or first show that the same session *can* delete an unlocked object version, which proves it holds the permission.

### 4. Nit: cleanup destroys the stack before it knows the versions can go (bug class: non-resumable script)

* **Where:** `deploy/cdk/proof/cleanup-proof.sh:45`.
* **Problem:** if the founder runs it before the lock has ended, the stack (and with it the outputs that name the bucket and key) is gone before `delete-objects` fails. A rerun then stops at "stack not found" with no way to resume.
* **Fix:** check `get-object-retention` on the remaining versions, or delete the versions, before `cdk destroy`. Or accept `--bucket` and `--key` arguments for a rerun.

### 5. Nit: a misplaced comment (bug class: wrong comment)

* **Where:** `deploy/cdk/lib/estate.ts:29-30`.
* **Problem:** the PF-23c comment that described `observability` has moved onto the `archive` line. It now reads "…compliance mode // PF-23c: the app's log group…".
* **Fix:** put it back on line 29.

## Guard changes (question 2): no hole found

Probes on cloned production templates at e2e53c0:

* **`bucketFindings` and `backupFindings` exempt every bucket with `ObjectLockEnabled: true`** from the put-encryption denies, the 35-day expiry of old versions and the backup selection.
  * Probe: turn Object Lock on for `DocumentsBucket9EC9DEB9` and drop its 35-day rule. Both guards stay silent (`[]`, 0).
  * But `archiveFindings` reports `2 archive buckets (Object Lock on), not 1`, and the DW1 pass test runs it on both home stacks. CI is therefore red.
  * Swapping the archive for a locked documents bucket also fails DW1, because the shared key, the retention and the lifecycle are all checked.
  * Copy stacks have no buckets, and `bucketFindings` runs only on the home stacks, so the exemption reaches nothing unchecked.
  * The coupling is real but lives in a different test file. Making `lockedBuckets` exempt only when exactly one locked bucket exists would make each guard stand alone. That is optional, and I raise no finding for it.
* **`bypassFindings` `own()` accepting `<ARN>/*`:** it accepts this only when the ARN belongs to a locked bucket of the same template, which is the one archive under the rule above. No new wildcard.
* **`filesTaskFindings` skipping statements that name only archive resources:**
  * Probe: a statement naming `arn:aws:s3:::someone-else/*` plus the archive ARN. The files check skips it, because a literal ARN is not a Ref or GetAtt.
  * `archiveTaskFindings` then catches it: "is not one of the archive grants".
  * A statement naming the archive together with the documents bucket is not archive-only, so the files check still judges it.
  * A wildcard string resource such as `arn:aws:s3:::*` is not archive-only either, and is caught by the files check and by `own()`.
  * In staging, `archiveTaskFindings` still runs with only the "lacks" lines filtered out, so any role reaching the unwired staging archive is caught.
* **`ECS_TASK_ACTIONS` widened by `s3:PutObjectRetention` and `kms:Encrypt`:** this only widens the bypass allow-list. Those actions on the documents bucket or the estate key are still refused by `filesTaskFindings`' exact statements.

## The builder's deliberate choices (question 3)

| Choice | Judgement | Evidence |
|---|---|---|
| Wired into production only; the staging bucket exists but is unwired | **Accepted** | PF-11c puts `until = addYears(now, ARCHIVE_YEARS)`, 7 years (`closure.ts` line 99 area). The cap the brief expected (`archiveRetainUntil`, `ARCHIVE_RETENTION_CAP_DAYS`) does not exist in `api/src` (grep: no match). Wiring staging would lock test data for 7 years in compliance mode, which Lead 61 ruled out. As a result the parity test pins staging to the literal `1`, not to an AUD-2 constant (see Questions). |
| No put-encryption denies on the archive | **Accepted** | The adapter's `PutObjectCommand` sends no `ServerSideEncryption` header (`s3.ts` put). A `Null … "true"` deny would refuse every put. A `StringNotEquals` deny would too, because a negated condition matches when the key is absent. The bucket default (its own key, bucket key on) applies, and DW4 checks it. |
| Archive left out of the backup plan | **Accepted** | Under compliance mode every version is immutable for 7 years. A backup copy would be a second store outside the lock, with the 35-day backup retention. |
| Task role denied `s3:DeleteObject` and `s3:DeleteObjectVersion` although the adapter's `remove()` deletes after the keep period | **Accepted** | The row requires "the task role cannot delete objects". The lifecycle removes versions after the lock. `remove()` has no caller in `api/src` (grep). It would now answer `ArchiveRetained` on S3's 403 even after the date; named under Questions. |
| Production default retention written in Years through the L1 override | **Accepted** | `AWS::S3::Bucket DefaultRetention.Years` is a valid CloudFormation property, and the template shows `{"Mode":"COMPLIANCE","Years":7}`. Every app put carries its own date in any case. The comment's claim that S3 counts calendar years is not verified here, but nothing depends on it, because of the next row. |
| Lifecycle at 7*366+1 = 2563 days | **Accepted** | 2563 is at least the longest 7-calendar-year span (2557 days), so nothing is removed inside a lock. DW5 fails 30, 35 and 2555 days, a date and a transition. See Questions for the ~14-year total. |

## Proof stack and scripts (question 4)

* **`BootstraplessSynthesizer`:** fine. The proof template holds only the key, the alias, the bucket and the bucket policy (tested), so it has no assets and needs no bootstrap.
* **Account number never printed:** every line goes through `redact`, which replaces any 12 digits, including `cdk destroy` and `delete-bucket` output. Key IDs are UUIDs, and bucket names are generated from the stack name.
* **AWS CLI calls:** `put-object --checksum-algorithm SHA256`, `get-object-retention`, `delete-object --version-id`, `put-object-retention` with an earlier date, `put-object-lock-configuration`, `list-object-versions` → `delete-objects`, `delete-bucket`, and `schedule-key-deletion --pending-window-in-days 7`. All are correct for this flow.
* **Root break-glass path:** handled with a clear message and `--key-only`.
* **CI refusal:** both scripts exit 2 before any AWS call. Tested, passing.
* Findings 3 and 4 above are the only remarks.

## Questions (left-out work for the Lead, P-582)

* **The AUD-2 staging cap does not exist** (`archiveRetainUntil` / `ARCHIVE_RETENTION_CAP_DAYS`). Until it does, staging has no archive and PF-11c closes no firm there. It needs an X-row or an AUD-2 follow-up. After that, the staging wiring and a parity check against the cap.
* **The lifecycle keeps current versions about 14 years in total.** On a versioned bucket, `ExpirationInDays: 2563` only adds a delete marker; the version then waits another 2563 days as noncurrent. This matches the brief's wording but probably not its intent ("removes a version only after its lock ends"). Use `NoncurrentDays: 1` if the Lead wants removal at about 7 years.
* **The key policy does not deny `kms:PutKeyPolicy`.** An administrator can rewrite the policy, then disable or delete the key. This is defence in depth beyond the brief, so it is named, not raised. PF-23c's alarm on `kms:ScheduleKeyDeletion` for this key (from the brief) is still unbuilt.
* **AUD-2's `remove()` cannot succeed in production** under the delete deny. Either retire it from the port or record that it is lifecycle-only.
* **Contract gap from the brief:** no contract names the archive bucket.

## Verdict

Reviewer: Changes e2e53c0959c68846238e09e2d868899f0047c8ed

**Verdict: Block.** Fix before Approve: (1) add `s3:GetObjectRetention` to the task role's archive grants, with a DW3 fail case; (2) the bucket refuses `PutObject` and `PutObjectRetention` by anyone but the task role (possibly done in `16d0a6e060`, round 2 checks). Round 2 is diff-only from `e2e53c0959`.

---

# Round 2 (diff only, REVIEW.md §6; P-277)

**Reviewed:** `git diff e2e53c0959c68846238e09e2d868899f0047c8ed..5fc60194b0d672907ab49211b0450cd0711c8b53`. The commits are `16d0a6e060`, `4df9991e30`, `bcd6404f9f` (records) and `5fc60194b0`. I checked only this diff, so nothing outside it is raised.

## Summary

**0 Important, 0 Nit, 0 Pre-existing.** Both round-1 Important findings and all three Nits are fixed. The breaker's fixes F1-F9 in the same diff open nothing new.

## Commands run (at 5fc6019, no AWS call, no `npx cdk`)

| Command | Result |
|---|---|
| `npm test` in `deploy/cdk` | `# tests 198`, `# pass 198`, `# fail 0` |
| `npm run synth` | exit 0 |
| `npm run synth:proof` | exit 0. The proof template's keys are `Description`, `Outputs` and `Resources`: there is no `Parameters` or `Rules` section, so no BootstrapVersion. It holds 4 resources and is 2.9 KB, well under the 51 KB inline-template limit. |
| `npx tsx tests/check_aud2c_retention_parity.ts` | `7/7` |

## Round-1 findings

| # | Round 1 | Status at 5fc6019 | Evidence |
|---|---|---|---|
| 1 | Important: the task role lacked `s3:GetObjectRetention` (missing IAM permission) | **Fixed, root cause** | `lib/audit-archive.ts` `ARCHIVE_ALLOW_OBJECTS` now includes it, and so does `lib/checks.ts` `ECS_TASK_ACTIONS`. In the synthesized production task policy, the archive object statement is `[s3:GetObject, s3:GetObjectRetention, s3:PutObject, s3:PutObjectRetention]`. DW3 pass asserts the literal list (not the constant). DW3 fail drops the action and is caught. |
| 2 | Important: the bucket did not refuse writers other than the task role (missing resource-policy restriction) | **Fixed** | Production's bucket policy has `OnlyTheTaskRoleWrites`: a Deny of `s3:PutObject` and `s3:PutObjectRetention` on `<archive>/*` for every principal, with `ArnNotEquals aws:PrincipalArn = AppTaskTaskRole.Arn` (an assumed-role session is matched by its role ARN). `archiveTaskFindings` checks for it, and DW3 fail catches it removed or naming another role. Staging has no grant and so no such deny, and its pass test filters exactly that line; this matches the accepted production-only wiring. The proof stack is not granted, so the founder's put in the proof is not refused. |
| 3 | Nit: any `AccessDenied` counted as the lock | Fixed | `prove-object-lock.sh` now fails a "lock" refusal whose text says `is not authorized to perform` (an IAM or policy denial). The exact S3 wording is marked Unconfirmed, and the output is printed for the founder to read. |
| 4 | Nit: cleanup destroyed the stack before the versions were deleted | Fixed | `cleanup-proof.sh` now empties the bucket first. `cdk destroy` runs only after that, so a run before the lock ends stops with the stack and its outputs still there. |
| 5 | Nit: misplaced PF-23c comment | Fixed | `lib/estate.ts:29-30` |

## The breaker's fixes in the same diff: nothing new opened

* **F1, one bucket policy:** `archiveFindings` counts the policies on the bucket (S3 keeps one, so a second would replace the first) and fails a second policy. That fail case is tested.
* **F2, key clean-up limited to the proof key:** both the normal path and `--key-only` schedule deletion only when the key's `Description` is exactly `Expat Ready proof: the audit archive (Object Lock, compliance mode)`.
  * The test reads that string from the script and checks three things: it equals the proof key's description, and it differs from both staging's and production's.
  * A failed `describe-key` puts the error text into the comparison, so the script refuses (fails closed).
* **F3:** `NoncurrentVersionTransition` is now refused, with a fail case.
* **F4:** intelligent tiering and inventory are refused, with a fail case.
* **F5:** `UpdateReplacePolicy: Retain` is now required on the bucket and the key. Both are `Retain` in the template, and there are fail cases.
* **The key's `Enabled: false` is refused**, with a fail case.
* **F7:** the proof checks that the lock ends 23 to 25 hours after the put.
* **F8:** wording in the README and the header comment: any principal allowed `PutBucketPolicy` or `PutKeyPolicy` can replace the policies.
* **F9:** the deny now covers every `s3:DeleteObject*`, including the two tagging actions. These are Deny-only additions and widen no Allow.
* **Proof synthesizer:** `LegacyStackSynthesizer` replaces `BootstraplessSynthesizer` (`4df9991e30`). With no assets and a template this small, the CLI deploys it inline with its own credentials, and the test asserts that no BootstrapVersion parameter or rule is written.
* **`edge.test.ts` re-stamp:** only production's hashes change. That matches the diff, which changes only production's task policy and archive bucket policy; staging and the copy stacks keep their hashes.

## Note (not a finding; outside what synth can prove)

* F7's 23-25 hour window assumes S3 computes a 1-day default retention from the put time. If S3 rounds that date, the one-off proof fails closed: it prints the date and refuses PASS, and nothing is weakened. If that happens, widen the window from the printed date.

Reviewer: Approve 5fc60194b0d672907ab49211b0450cd0711c8b53

**Verdict: Approve.** No open Important. Both round-1 Important findings are fixed with tests that fail without the fix (this PR is risky under §5 because it grants IAM permissions).
