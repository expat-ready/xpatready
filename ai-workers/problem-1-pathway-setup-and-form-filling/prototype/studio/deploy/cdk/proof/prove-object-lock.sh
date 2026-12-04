#!/usr/bin/env bash
# AUD-2c part 2 (map row 97): the live proof that the archive's lock holds, run once by the founder on the Mac with the
# founder's own AWS session, after `npx cdk deploy --app "node proof/audit-archive-proof.ts" xr-proof-audit-archive`.
# Puts one test object into the 1-day proof bucket, then tries three things the lock must refuse and prints each refusal:
#   1. DeleteObject on that exact version            -> AccessDenied (a locked version, compliance mode)
#   2. PutObjectRetention with an earlier date       -> AccessDenied (compliance retention is never shortened)
#   3. PutBucketObjectLockConfiguration (governance) -> AccessDenied (the bucket policy's deny for every principal)
# and the object's retention as S3 reports it. Exit 0 only when all three were refused. Prints the date and the region,
# never the account number (every line passes through `redact`). Never in CI or a cloud lane (no AWS key exists there).
# Cost: one KMS key for about 9 days (2 live + 7 pending deletion) and a few requests: Sample estimate under US$0.10.
#   bash proof/prove-object-lock.sh          (in deploy/cdk; AWS_PROFILE as the founder uses it)
set -uo pipefail
REGION=ca-central-1
STACK=xr-proof-audit-archive
redact() { sed -E 's/[0-9]{12}/<account>/g'; }
say() { printf '%s\n' "$*" | redact; }

if [ -n "${CI:-}" ]; then say "prove-object-lock: refused: CI is set. This proof runs once, on the founder's Mac, with the founder's AWS session."; exit 2; fi
command -v aws >/dev/null 2>&1 || { say "prove-object-lock: the aws CLI is not installed"; exit 2; }
aws sts get-caller-identity --region "$REGION" >/dev/null 2>&1 || { say "prove-object-lock: no AWS session answers (aws sts get-caller-identity failed); sign in first"; exit 2; }

say "AUD-2c Object Lock proof · $(date -u +%Y-%m-%dT%H:%M:%SZ) · region $REGION"
BUCKET=$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='BucketName'].OutputValue" --output text 2>/dev/null)
[ -n "$BUCKET" ] && [ "$BUCKET" != "None" ] || { say "prove-object-lock: stack $STACK not found in $REGION: deploy the proof stack first"; exit 2; }
say "bucket: $BUCKET"
say "bucket lock: $(aws s3api get-object-lock-configuration --region "$REGION" --bucket "$BUCKET" --output json 2>&1 | tr -d '\n ' )"

KEY="proof/$(date -u +%Y%m%dT%H%M%SZ).txt"
BODY=$(mktemp); trap 'rm -f "$BODY"' EXIT
printf 'AUD-2c Object Lock proof object\n' > "$BODY"
# an Object Lock put must carry an integrity checksum; the bucket's default retention (1 day, COMPLIANCE) applies
VERSION=$(aws s3api put-object --region "$REGION" --bucket "$BUCKET" --key "$KEY" --body "$BODY" --checksum-algorithm SHA256 --query VersionId --output text 2>&1) \
  || { say "put-object failed: $VERSION"; exit 1; }
say "put: $KEY version $VERSION"
RET=$(aws s3api get-object-retention --region "$REGION" --bucket "$BUCKET" --key "$KEY" --version-id "$VERSION" --output json 2>&1)
say "retention as S3 reports it: $(printf '%s' "$RET" | tr -d '\n ')"
MODE=$(printf '%s' "$RET" | python3 -c 'import json,sys; print(json.load(sys.stdin)["Retention"]["Mode"])' 2>/dev/null)
UNTIL=$(printf '%s' "$RET" | python3 -c 'import json,sys; print(json.load(sys.stdin)["Retention"]["RetainUntilDate"])' 2>/dev/null)
[ "$MODE" = "COMPLIANCE" ] && [ -n "$UNTIL" ] || { say "FAIL: the object is not under a COMPLIANCE lock"; exit 1; }

refused=0
expect_denied() { # $1 = what was tried; the rest = the command
  local what=$1; shift
  local out; out=$("$@" 2>&1); local rc=$?
  if [ $rc -ne 0 ] && printf '%s' "$out" | grep -q "AccessDenied"; then say "REFUSED ($what): $(printf '%s' "$out" | tr '\n' ' ')"; refused=$((refused + 1))
  else say "FAIL ($what was not refused with AccessDenied; exit $rc): $(printf '%s' "$out" | tr '\n' ' ')"; fi
}
expect_denied "delete the locked version" aws s3api delete-object --region "$REGION" --bucket "$BUCKET" --key "$KEY" --version-id "$VERSION"
EARLIER=$(python3 -c 'import datetime as d; print((d.datetime.now(d.timezone.utc) + d.timedelta(minutes=5)).strftime("%Y-%m-%dT%H:%M:%SZ"))')
expect_denied "shorten the retention to $EARLIER" aws s3api put-object-retention --region "$REGION" --bucket "$BUCKET" --key "$KEY" --version-id "$VERSION" --retention "Mode=COMPLIANCE,RetainUntilDate=$EARLIER"
expect_denied "change the bucket's lock to governance" aws s3api put-object-lock-configuration --region "$REGION" --bucket "$BUCKET" --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"GOVERNANCE","Days":1}}}'

say "the version is still there: $(aws s3api head-object --region "$REGION" --bucket "$BUCKET" --key "$KEY" --version-id "$VERSION" --query '[VersionId,ObjectLockMode,ObjectLockRetainUntilDate]' --output text 2>&1)"
if [ "$refused" -eq 3 ]; then say "PASS: 3 of 3 refused; the lock holds until $UNTIL. Clean up after day 2: bash proof/cleanup-proof.sh"; exit 0; fi
say "FAIL: $refused of 3 refused"; exit 1
