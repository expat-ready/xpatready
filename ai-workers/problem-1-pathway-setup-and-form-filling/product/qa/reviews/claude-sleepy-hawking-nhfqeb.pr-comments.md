# PR comments for expat-ready/xpatready#5277 (qa capability R1.5 R1.91 R1.97, branch claude/sleepy-hawking-nhfqeb, 6 Dec)

Comment 1: **for the desk. R1.97 c3: the staging archive-bucket read, in the founder's CloudShell session TODAY with the R1.15 rerun (Lead 32, 6 Dec)**

Every command below only **reads** (list, get, head, describe). None writes, deletes or changes a lock or a policy. The proof-bucket clean-up (`proof/cleanup-proof.sh`) is **not** part of this; it stays on 7 Dec. Run them in AWS CloudShell, ca-central-1, from the founder's console session. Paste the whole output back to the desk. No secret is printed; the anchor files hold only a chain name, a sequence number, a hash and a time.

```bash
export AWS_REGION=ca-central-1
```

1. Find the staging archive bucket. It is in stack `xr-staging`, construct `AuditArchive/Bucket`, with a name CDK made.
```bash
BUCKET=$(aws cloudformation list-stack-resources --stack-name xr-staging --query "StackResourceSummaries[?ResourceType=='AWS::S3::Bucket' && contains(LogicalResourceId,'AuditArchiveBucket')].PhysicalResourceId" --output text); echo "bucket: $BUCKET"
```
Expected: exactly one name. If it is empty or shows two names, stop and paste the output.

2. The bucket's lock, as S3 reports it:
```bash
aws s3api get-object-lock-configuration --bucket "$BUCKET"
```
Expected: `"ObjectLockEnabled": "Enabled"` with `"Mode": "COMPLIANCE"`, `"Days": 1` (staging).

3. The anchors the job wrote (it runs at :15 and :45 UTC; staging has run #5054 since deploy 47580764097, 23:08 UTC 5 Dec):
```bash
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix audit-chain/ --query 'Contents[].[Key,LastModified,Size]' --output table
```
```bash
aws s3api list-objects-v2 --bucket "$BUCKET" --prefix audit-chain-index/ --query 'Contents[].[Key,LastModified]' --output table
```
Expected: one or more keys like `audit-chain/<chain>/head-0000000000000000123.json` (`<chain>` is `platform` or a firm id), and one index key per chain. If both lists are empty, step 3 fails, and the desk also runs 3b.

3b. Only if 3 is empty (read-only: the job's own log lines in the staging app's log groups, last 12 hours):
```bash
LG=$(aws logs describe-log-groups --query "logGroups[?contains(logGroupName,'xr-staging')].logGroupName" --output text); echo "$LG"; for g in $LG; do aws logs filter-log-events --log-group-name "$g" --start-time $(( ($(date +%s) - 43200) * 1000 )) --filter-pattern '"chain_anchor"' --query 'events[-5:].message' --output text; done
```

4. The newest anchor: its lock and its contents. The platform chain is used if it has one, otherwise the newest key of any chain.
```bash
KEY=$(aws s3api list-objects-v2 --bucket "$BUCKET" --prefix audit-chain/platform/ --query 'sort_by(Contents,&Key)[-1].Key' --output text); [ "$KEY" = "None" ] && KEY=$(aws s3api list-objects-v2 --bucket "$BUCKET" --prefix audit-chain/ --query 'sort_by(Contents,&LastModified)[-1].Key' --output text); echo "key: $KEY"
```
```bash
aws s3api get-object-retention --bucket "$BUCKET" --key "$KEY"
```
```bash
aws s3api head-object --bucket "$BUCKET" --key "$KEY" --query '{lock:ObjectLockMode,until:ObjectLockRetainUntilDate,version:VersionId,kms:SSEKMSKeyId,meta:Metadata}'
```
```bash
aws s3 cp "s3://$BUCKET/$KEY" -
```
Expected: retention `"Mode": "COMPLIANCE"` with a `RetainUntilDate` in the future; head-object shows the same mode and date, a version id, the archive's own KMS key and a `sha256` in the metadata; the file is `{"v":1,"chainKey":"…","seq":"…","entryHash":"…","anchoredAt":"…"}`, with `seq` equal to the number in the key.

**PASS for R1.97 c3:** steps 1-4 as expected. qa then confirms clause 3 and scores R1.97, citing the pasted output. **FAIL:** an empty list in 3, or a retention that is not COMPLIANCE. qa then logs it with the output.

Comment 2: **Question for the tech lead (R1.97, seen while writing step 4; not blocking the read)**

The anchor job puts each head with an explicit retain-until of `ARCHIVE_YEARS` (`api/src/platform/audit/chain/anchor.ts:29,53`; the longest FLOOR keep period, `firm-closure/closure.ts:46`). It does this on staging too. A per-object retain-until overrides the bucket's 1-day staging default (`deploy/cdk/config/audit-archive.json` `stagingRetentionDays: 1`). So every staging anchor stays undeletable under COMPLIANCE for years: even the root user cannot remove it, and the staging bucket can never be emptied or dropped. The cost is tiny (a few hundred bytes every 30 minutes per chain), but it is permanent. Was this intended? Step 4 shows the actual `RetainUntilDate`. If it was not intended, my recommendation is a runtime fix: staging and proof take the bucket's own retention. qa would log it as a Bug against #5054's code once the read confirms the date.

Comment 3: **Question for the tech lead (R1.91)**

Does c2 (card, invoices and cancel through Stripe's hosted portal) need the keyed Owner walk, R1.91-4? My recommendation is yes, as a runtime row now (QA-878). If you rule that the recorded portal answers are enough, qa will cite your ruling and set Works on walks-stripe 47580787287.
