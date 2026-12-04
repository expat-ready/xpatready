#!/usr/bin/env bash
# AUD-2c part 2: removes the Object Lock proof once its 1-day lock has ended (run after day 2), by the founder on the Mac.
# The construct keeps its bucket and key on stack deletion (RemovalPolicy.RETAIN), so this script:
#   1. deletes every object version and delete marker of the proof bucket (S3 allows it once the lock has ended),
#   2. destroys the proof stack (`cdk destroy`), then deletes the bucket,
#   3. schedules the proof key's deletion with the 7-day minimum wait. The key policy denies that to every principal but
#      the account root (break-glass): if the founder's session is not the root, the script stops at this step and names
#      the one command to run as the root (CloudShell signed in as the root user), `cleanup-proof.sh --key-only <key id>`,
# then lists what is left (nothing) and exits 0. Prints the region and names, never the account number.
#   bash proof/cleanup-proof.sh               (in deploy/cdk; destroys the proof stack, then the bucket and the key)
#   bash proof/cleanup-proof.sh --key-only <key id>
set -uo pipefail
REGION=ca-central-1
STACK=xr-proof-audit-archive
PROOF_KEY_DESCRIPTION="Expat Ready proof: the audit archive (Object Lock, compliance mode)"
redact() { sed -E 's/[0-9]{12}/<account>/g'; }
say() { printf '%s\n' "$*" | redact; }

if [ -n "${CI:-}" ]; then say "cleanup-proof: refused: CI is set. Run on the founder's Mac with the founder's AWS session."; exit 2; fi
command -v aws >/dev/null 2>&1 || { say "cleanup-proof: the aws CLI is not installed"; exit 2; }
aws sts get-caller-identity --region "$REGION" >/dev/null 2>&1 || { say "cleanup-proof: no AWS session answers; sign in first"; exit 2; }

schedule_key() { # $1 = key id
  local out; out=$(aws kms schedule-key-deletion --region "$REGION" --key-id "$1" --pending-window-in-days 7 --output text --query KeyState 2>&1)
  if [ $? -ne 0 ]; then
    say "the key's deletion was refused (expected unless this is the account root: the key policy's break-glass deny): $(printf '%s' "$out" | tr '\n' ' ')"
    say "run, as the account root:  bash proof/cleanup-proof.sh --key-only $1"; return 1
  fi
  say "key $1: $out (deleted after 7 days)"
}
key_state() { aws kms describe-key --region "$REGION" --key-id "$1" --query KeyMetadata.KeyState --output text 2>&1; }

if [ "${1:-}" = "--key-only" ]; then
  [ -n "${2:-}" ] || { say "usage: cleanup-proof.sh --key-only <key id>"; exit 2; }
  # only the proof's own key, never an estate key pasted by mistake (break F2): its description is the proof's (the alias
  # is gone with the stack; lib/audit-archive.ts writes "Expat Ready <stage>: the audit archive ...", so staging's and
  # production's keys never match)
  DESC=$(aws kms describe-key --region "$REGION" --key-id "$2" --query KeyMetadata.Description --output text 2>&1)
  [ "$DESC" = "$PROOF_KEY_DESCRIPTION" ] || { say "cleanup-proof: refused: key $2 is not the proof key (description: $DESC)"; exit 2; }
  schedule_key "$2" || exit 1
  [ "$(key_state "$2")" = "PendingDeletion" ] && { say "left: nothing (the key is pending deletion)"; exit 0; }
  say "FAIL: key $2 is $(key_state "$2")"; exit 1
fi

say "AUD-2c proof clean-up · $(date -u +%Y-%m-%dT%H:%M:%SZ) · region $REGION"
out() { aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text 2>/dev/null; }
BUCKET=$(out BucketName); KEY_ID=$(out KeyId)
[ -n "$BUCKET" ] && [ "$BUCKET" != "None" ] && [ -n "$KEY_ID" ] && [ "$KEY_ID" != "None" ] || { say "cleanup-proof: stack $STACK not found in $REGION (already destroyed? then delete the bucket and key by name)"; exit 2; }
say "bucket: $BUCKET · key: $KEY_ID"

# every version and delete marker, by version id (a plain delete would only add a marker)
while :; do
  page=$(aws s3api list-object-versions --region "$REGION" --bucket "$BUCKET" --max-items 500 --output json --query '{o: [Versions[].{Key:Key,VersionId:VersionId}, DeleteMarkers[].{Key:Key,VersionId:VersionId}][] }' 2>&1) || { say "FAIL: list-object-versions: $page"; exit 1; }
  n=$(printf '%s' "$page" | python3 -c 'import json,sys; print(len(json.load(sys.stdin)["o"] or []))')
  [ "$n" -eq 0 ] && break
  batch=$(printf '%s' "$page" | python3 -c 'import json,sys; print(json.dumps({"Objects": json.load(sys.stdin)["o"], "Quiet": False}))')
  res=$(aws s3api delete-objects --region "$REGION" --bucket "$BUCKET" --delete "$batch" --output json 2>&1) || { say "FAIL: delete-objects: $res"; exit 1; }
  if printf '%s' "$res" | grep -q '"Errors"'; then say "FAIL: some versions were refused (is the 1-day lock over?): $(printf '%s' "$res" | tr -d '\n ')"; exit 1; fi
  say "deleted $n versions and markers"
done
# the stack goes only once the bucket is empty, so a run before the lock has ended stops above with the stack (and its
# outputs) still there to run again (review round 1, nit 2); bucket and key are retained by the stack, removed below
npx cdk destroy --app "node proof/audit-archive-proof.ts" --force "$STACK" 2>&1 | redact | tail -3
aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" >/dev/null 2>&1 && { say "FAIL: stack $STACK still exists"; exit 1; }
say "stack $STACK destroyed"
aws s3api delete-bucket --region "$REGION" --bucket "$BUCKET" 2>&1 | redact
[ "$(aws kms describe-key --region "$REGION" --key-id "$KEY_ID" --query KeyMetadata.Description --output text 2>&1)" = "$PROOF_KEY_DESCRIPTION" ] || { say "FAIL: key $KEY_ID is not the proof key"; exit 1; }
schedule_key "$KEY_ID"; KEY_OK=$?

left=0
aws s3api head-bucket --region "$REGION" --bucket "$BUCKET" >/dev/null 2>&1 && { say "left: bucket $BUCKET"; left=1; }
[ "$(key_state "$KEY_ID")" = "PendingDeletion" ] || { say "left: key $KEY_ID ($(key_state "$KEY_ID"))"; left=1; }
if [ "$left" -eq 0 ] && [ "$KEY_OK" -eq 0 ]; then say "left: nothing"; exit 0; fi
exit 1
