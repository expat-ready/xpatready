## What and why
R1.97 (a tamper-evident audit chain), R1.105 (keep periods; a leaving firm is closed, not deleted) and R1.22 wait on one thing in the cloud: **the archive bucket AUD-2's adapter writes to**, which must be write-once and locked (SA-11-5: the chain head anchored off-site to an immutable WORM store; SA-11-14: the whole activity log kept 7 years; NFR5-08: S3 Object Lock; P-571 (3): S3 Object Lock, `ca-central-1`, compliance mode, the lock period = the longest keep period). This PR adds it as code, **synth only: nothing is deployed, no AWS call was made**, plus the one live proof the founder runs on the Mac.

**The bucket** (`deploy/cdk/lib/audit-archive.ts`, construct `AuditArchive`, in both home stacks):
* created with **Object Lock on** and default retention **COMPLIANCE**: production **7 years** (written as `Years: 7`, calendar years, from `config/audit-archive.json`), staging **1 day** (Lead 61's ruling, comment 6900882697 on #1875);
* versioned, its **own KMS key** (rotating, retained; its key policy denies `kms:ScheduleKeyDeletion` and `kms:DisableKey` to every principal but the account root, the break-glass path), public access blocked on all four settings, plain HTTP refused, requests logged to the stack's access-log bucket under `archive/`, **retained** on stack deletion;
* the bucket policy denies `s3:PutBucketObjectLockConfiguration` to every principal (defence in depth, not the lock: the account root can still remove a bucket policy; compliance mode itself is what no one can shorten), and, once a writer is granted, denies `s3:PutObject` and `s3:PutObjectRetention` to every principal but the task role (the row: "only the app's task role may `PutObject`");
* the lifecycle rule expires current and old versions only **one day after the longest lock** (a year counted as 366 days: 2563 days in production, 2 days in staging), so it never shortens anything (S3 also refuses an earlier removal of a locked version).

**The task role** (`grantArchiveWrite`, production): `s3:GetObject`, `s3:GetObjectRetention`, `s3:PutObject`, `s3:PutObjectRetention` on the archive's objects, `s3:ListBucket` on the bucket, `kms:Encrypt`, `kms:Decrypt`, `kms:GenerateDataKey` on the archive key through S3 only, and an explicit **deny** of `s3:DeleteObject`, `s3:DeleteObjectVersion`, `s3:DeleteObjectTagging`, `s3:DeleteObjectVersionTagging`, `s3:BypassGovernanceRetention`, `s3:PutObjectLegalHold`, `s3:PutBucketObjectLockConfiguration`. `PLATFORM_AUDIT_ARCHIVE_BUCKET` (the bucket's name, not a secret) and `PLATFORM_AUDIT_ARCHIVE_REGION=ca-central-1` go to the service's container.

**The estate's shared guards** take the archive in, narrowly: `lib/checks.ts` holds an Object-Lock bucket to `archiveFindings` instead of the 35-day old-version rule and the two put-encryption denies, leaves it out of the backup selection, accepts `<archive ARN>/*` (only for an Object-Lock bucket of the stack) and adds `s3:PutObjectRetention`, `s3:GetObjectRetention`, `kms:Encrypt` to the task role's allow list; `lib/service-checks.ts` `filesTaskFindings` leaves statements naming only the archive bucket or key to `archiveTaskFindings`. Existing tests: counts +1 bucket where they count buckets; PF-8cf's pinned template hashes re-stamped (against main 44ad507fb the home stacks gain only the archive's key, alias, bucket and policy, the access-log policy's delivery line, and in production the task role's grants and the two settings; the copies are unchanged).

**With PF-F3g (#4883, merged first):** main's GuardDuty row added a guard (`service-checks.ts` `malwareScanFindings`) that lets only the documents bucket's two put denies name a principal condition; the archive's `OnlyTheTaskRoleWrites` also exempts one role, so the merge lets that one statement through only exactly as `audit-archive.ts` writes it (that Sid, on an Object-Lock bucket of the stack, `s3:PutObject` and `s3:PutObjectRetention`, `ArnNotEquals aws:PrincipalArn` the service's task role); any other role, Sid, action or an unlocked bucket is still caught (a pass and a fail test in `test/audit-archive.test.ts`). The four conflicting files keep both rows' lines; the pinned hashes did not move.

**The live proof (part 2's scripts, run by the founder once; never by CI or a lane):** `proof/audit-archive-proof.ts` (the same construct at 1 day, a 2-day lifecycle, alone in `xr-proof-audit-archive`, `LegacyStackSynthesizer` so the CLI deploys it with the founder's own credentials and no CDK bootstrap: it has no assets), `proof/prove-object-lock.sh` (puts one object; shows `DeleteObject` on its version, `PutObjectRetention` with an earlier date and a lock change to governance each refused with `AccessDenied`, and the retention S3 reports; exit 0 only on 3 of 3), `proof/cleanup-proof.sh` (after day 2: every version and delete marker first, then `cdk destroy`, the bucket, then the key's deletion at the 7-day minimum, which the key policy allows only to the account root; lists what is left and exits 0 on nothing). Both print the date and region, never the account number, and refuse when `CI` is set.

Duplicate check: searched BACKLOG.md and history/BACKLOG-done-*.md (AUD-2c, AUD-2, "Object Lock", "archive bucket"), PRs (search "AUD-2c": only #1875, the shaping batch that wrote the brief, and #4587, AUD-2's adapter; the Lead's API read, 4 Dec ~06:00 IST: no AUD-2c PR open or closed), main's code (`ObjectLock` in `deploy/cdk/`: none) and qa/BUGS.md; none.

## Plan
1. `deploy/cdk/config/audit-archive.json` (7 years, 1 day, 1 day) and `deploy/cdk/lib/audit-archive.ts` (construct, `grantArchiveWrite`, `archiveFindings`, `archiveTaskFindings`).
2. `lib/estate.ts`: the construct in both stacks; `lib/service.ts`: the setting and the grant when an archive is passed (production).
3. `lib/checks.ts`, `lib/service-checks.ts`: the narrow exemptions above.
4. `test/audit-archive.test.ts`: DW1-DW5 and the proof, each a pass and a fail; existing tests' bucket counts and pinned hashes.
5. `proof/`: the stack and the two scripts; `package.json` `synth:proof`; README paragraph.
6. `tests/check_aud2c_retention_parity.ts` (app side, ruled by Lead 61): the JSON's 7 equals `KEEP_PERIODS.activity_log` and PF-11c's `ARCHIVE_YEARS`.

## Done when
* `npm run synth` succeeds from a clean clone with no AWS keys (exit 0), and `npm test` in `deploy/cdk` passes: 198 tests, 0 failed, exit 0, PF-8a's `region.test`-equivalent guards unchanged and passing (`regionFindings` in `test/estate.test.ts`, `test/audit-archive.test.ts` DW2).
* AUD-2c DW1 (Object Lock on, COMPLIANCE, 7 years = the constant shared with AUD-5), DW2 (`ca-central-1`; a us-east-1 copy fails), DW3 (the task role cannot delete; only it may write), DW4, DW5: each a pass and a fail in `test/audit-archive.test.ts`.
* `tsx studio/tests/check_aud2c_retention_parity.ts`: 7/7, exit 0.
* `deploy-synth` green with every other CI part on the ready head.
* Live (part 2, the founder's Mac, once): `prove-object-lock.sh` exits 0 having seen 3 of 3 refusals; `cleanup-proof.sh` exits 0 listing nothing left; output pasted here by the Founder desk (date and region only).
* Mutation: the default retention's mode COMPLIANCE -> GOVERNANCE -> test/audit-archive.test.ts fails (3 FAIL)
* Mutation: the bucket's deny on PutBucketObjectLockConfiguration removed -> test/audit-archive.test.ts fails (4 FAIL)
* Mutation: the bucket's deny on writers other than the task role removed -> test/audit-archive.test.ts fails (1 FAIL)
* Mutation: the task role's delete deny removed -> test/audit-archive.test.ts fails (2 FAIL)
* Mutation: the lifecycle expiry set to 30 days -> test/audit-archive.test.ts fails (3 FAIL)
* Mutation: the key's destroy deny without its root exception -> test/audit-archive.test.ts fails (3 FAIL)
* Mutation: the archive key not retained -> test/audit-archive.test.ts fails (3 FAIL)
* Stop after 3 tries on any step and ask the tech lead.

## Checks and results
* `npm test` (deploy/cdk): 198 passed, 0 failed (exit 0); `npm run synth` exit 0; `npm run synth:proof` exit 0; `npm audit --omit=dev --audit-level=high` exit 0.
* `npx tsx tests/check_aud2c_retention_parity.ts`: 7/7 (exit 0).
* `run-suites.sh --changed origin/main..HEAD` selected ALL (the CDK `package.json` counts as shared); per `/next` §4 the touched files' suites ran here (the two above) and CI runs the rest.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 at base, 413 now (exit 0).
* No screen: no walk at 1440 px applies (deploy row, synth only).
* `npm test` at 5fc6019 (after round 1's fixes): 198 passed, 0 failed (exit 0); both synths exit 0; parity 7/7.
* Review (Opus reviewer, P-303; root REVIEW.md) and breaker, two rounds, reports in `product/screens/AUD-2c/review.md` and `break-report.md`:
  * Round 1 at e2e53c0: reviewer **Changes**, 2 Important: (I1) the task role lacked `s3:GetObjectRetention`, without which S3 leaves the lock out of GET/HEAD, AUD-2's `get()` refuses the object as `NotLocked` and PF-11c could close no firm: fixed in 5fc6019 (in `ARCHIVE_ALLOW_OBJECTS` and `ECS_TASK_ACTIONS`, pinned as a literal list in DW3, with a fail case); (I2) only the task role may write: fixed in 16d0a6e (`OnlyTheTaskRoleWrites`). 3 Nits fixed in 5fc6019. Breaker: 2 Major (F1 a second bucket policy would replace the construct's; F2 `cleanup-proof.sh --key-only` would schedule any key's deletion), 7 Minor: all fixed in 5fc6019.
  * Round 2 (diff only, e2e53c0..5fc6019): reviewer **Approve**, 0 Important; breaker re-check 0 Blocker, 0 Major, 1 Minor still open (below).
* Mutation: `s3:GetObjectRetention` dropped from the construct's grant -> test/audit-archive.test.ts fails (2 FAIL)

## Known, left open (no round 3 without the Lead's line)
* Breaker Minor (re-check): the "one bucket policy" check matches the archive bucket by its CloudFormation id; a fixed bucket name plus a second policy naming that literal name would not be caught (two deliberate changes needed). Recommendation: a later deploy row adds the name match.
* README wording: its proof line says the clean-up destroys the stack and then removes the versions; the script now empties the bucket first (so an early run can be repeated). The script's header is right.
* The proof's 23-25 hour window for the lock's end assumes S3 counts the 1-day default from the put exactly; if S3 rounds it, the proof prints the date and fails safely (no false PASS); widen the window then.

## On the demo
Nothing changes on :4400 (deploy code only; the app is untouched).

## Cost
US$0 here (live AI off; no AWS call). Part 2 in the founder's account: one KMS key for about 9 days (2 live + 7 pending deletion) and a few S3 requests; Sample estimate under US$0.10.

## Questions for the tech lead (each with my recommendation)
1. **Staging is not wired yet.** PF-11c's close puts every archive copy with a keep-until date of `now + ARCHIVE_YEARS` (7 years, `closure.ts:93`), and S3 honours a put's own date over the bucket default, so a wired staging bucket would lock test lines for 7 years despite the 1-day default. The brief expected AUD-2 part 1 to cap that date outside production (`archiveRetainUntil`, `ARCHIVE_RETENTION_CAP_DAYS`); neither is on main. Recommendation: keep staging unwired (as built) and add the cap as an AUD-2 row; then staging's two lines are added and the parity test also checks the cap.
2. **The archive bucket has no put-encryption denies** (the estate's other data buckets refuse a put not naming `aws:kms`): AUD-2's adapter sends no encryption header, so those denies would refuse every archive write; the bucket's default (its own key) applies. Recommendation: accept; a later AUD-2 change names `aws:kms` and the archive key, then the denies are added here.
3. **The task role cannot delete** (the row), so AUD-2's `remove()` after the 7-year period will be refused by IAM. Recommendation: accept; deletion after the period is the lifecycle rule's job, and no caller of `remove()` exists in production code.
4. **The archive is not in the backup plan** (the 35-day AWS Backup copies add nothing to a 7-year compliance lock and would be deleted after 35 days). Recommendation: accept.
5. **Named, not built:** PF-23c's alarm on `kms:ScheduleKeyDeletion` / `kms:DisableKey` for the archive key (not in its row); the platform contract §1.3 names no archive bucket (AUD-2's contract gap).

Docs read: aws-cdk-lib@2.275.0 aws-s3 `BucketProps.objectLockEnabled`, `objectLockDefaultRetention`, `ObjectLockRetention.compliance` and `parseObjectLockConfig` (renders Days only) (node_modules/aws-cdk-lib/aws-s3/lib/bucket.d.ts and bucket.js, the pinned version; Context7 not reachable from the lane)
Docs read: aws-cdk-lib@2.275.0 `BootstraplessSynthesizer` ("it does still require bootstrapping": not used), `CliCredentialsStackSynthesizer` (needs the staging bucket) and `LegacyStackSynthesizer` (CLI credentials, a bucket only for assets: used) (node_modules/aws-cdk-lib/core/lib/stack-synthesizers/*.d.ts, the pinned version)
Unconfirmed (the AWS documentation site is unreachable from the lane; the live proof settles it): that S3 answers `AccessDenied` to a delete of a compliance-locked version and to a shorter compliance retention, and that `aws:PrincipalArn` of a task's session is its role's ARN.

Model: Opus 5.5, effort medium (P-788). Context share: about 45%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrAisqpPuMVyjkoj1a
