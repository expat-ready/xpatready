#!/usr/bin/env bash
# PF-8c: point a stage's service at an image digest in one step — a rollback to an earlier digest, and the deploy step
# of .github/workflows/deploy.yml (the same command, so the way back is the way forward).
#   bash studio/tools/rollback.sh <sha256:digest> [--stage production|staging] [--migrate-digest <sha256:digest>] [--dry-run]
#   bash studio/tools/rollback.sh --current [--stage production|staging]     prints the digest the stage runs now
# What it does (stage default: production; region ca-central-1, the estate's):
#   1. refuses anything but sha256:<64 hex>, and a digest that is not in the stage's repository xr-<stage>-studio;
#   2. reads the digest the stack runs now (its ImageDigest parameter, CDK key AppImageDigest<hash>) and says it, so the way back from this step is known;
#   3. updates the stack xr-<stage> with its previous template, ImageDigest changed and every other parameter kept;
#      CloudFormation registers the task definitions and ECS replaces the tasks (minimum 100 % healthy, so two keep
#      serving); the deployment circuit breaker rolls back a digest whose tasks fail their health check, and the stack
#      update then fails and rolls back too;
#      DD-3: a stack with a MigrateImageDigest parameter (the migration task definition runs the Dockerfile's migrate
#      target) gets it moved in the same update, so the pair always comes from one build: to --migrate-digest when given,
#      else to the digest of the serving image's own "<tag>-migrate" image in the same repository (deploy.yml pushes both);
#      a serving image with no -migrate image (built before DD-3; ECR answers ImageNotFoundException) keeps the migrate
#      digest as it is, and says so; any other ECR error (throttling, access, network) refuses, exit 1, nothing updated;
#   4. waits for the update and prints the elapsed time; on failure, the stack's failure reasons, and exits 1.
# No migration runs: migrations are additive, so an earlier image runs on the newer schema (a migration that is not
# additive says so in its PR and carries its own back-out step: deploy/RUNBOOK-deploy.md).
# Needs the AWS CLI with credentials that may update the stack (the deploy role, or the founder's CloudShell).
# --dry-run prints the AWS calls it would make and calls nothing. bash 3.2 compatible. US$0 beyond the running estate.
set -uo pipefail
REGION="ca-central-1"; STAGE="production"; DRY=""; DIGEST=""; CURRENT=""; MDIGEST=""
while [ $# -gt 0 ]; do
  case "$1" in
    --stage) [ $# -ge 2 ] || { echo "--stage needs a value (production or staging)" >&2; exit 2; }; STAGE="$2"; shift 2;;
    --dry-run) DRY=1; shift;;
    --migrate-digest) [ $# -ge 2 ] || { echo "--migrate-digest needs a value (sha256:<64 hex>)" >&2; exit 2; }; MDIGEST="$2"; shift 2;;
    --current) CURRENT=1; shift;;
    -*) echo "unknown option: $1" >&2; exit 2;;
    *) [ -z "$DIGEST" ] || { echo "one digest only" >&2; exit 2; }; DIGEST="$1"; shift;;
  esac
done
[ -z "$CURRENT" ] || [ -z "$DIGEST$DRY" ] || { echo "--current takes no digest and no --dry-run" >&2; exit 2; }
[ -n "$DIGEST" ] || [ -n "$CURRENT" ] || { echo "usage: rollback.sh <sha256:digest> [--stage production|staging] [--migrate-digest <sha256:digest>] [--dry-run]" >&2; exit 2; }
[ -z "$MDIGEST" ] || printf '%s' "$MDIGEST" | grep -qE '^sha256:[a-f0-9]{64}$' || { echo "refused: --migrate-digest '$MDIGEST' is not a digest (sha256: and 64 lower-case hex)" >&2; exit 2; }
[ -z "$CURRENT" ] || [ -z "$MDIGEST" ] || { echo "--current takes no --migrate-digest" >&2; exit 2; }
[ -n "$CURRENT" ] || printf '%s' "$DIGEST" | grep -qE '^sha256:[a-f0-9]{64}$' || { echo "refused: '$DIGEST' is not a digest (sha256: and 64 lower-case hex); a tag is never deployed" >&2; exit 2; }
case "$STAGE" in production|staging) ;; *) echo "refused: --stage must be production or staging, not '$STAGE'" >&2; exit 2;; esac
STACK="xr-$STAGE"; REPO="xr-$STAGE-studio"
aws_() { if [ -n "$DRY" ]; then echo "would run: aws --region $REGION $*" >&2; else aws --region "$REGION" "$@"; fi; }
# An ECR call: its output on success; exit 3 when ECR answers ImageNotFoundException; any other failure prints the CLI's
# error and exits 1 (review round 5: an error is never taken for "no image").
ecr_() {
  local err out code
  err=$(mktemp); out=$(aws_ ecr "$@" 2>"$err"); code=$?
  if [ "$code" != 0 ]; then
    if grep -q 'ImageNotFoundException' "$err"; then rm -f "$err"; return 3; fi
    cat "$err" >&2; rm -f "$err"; return 1
  fi
  rm -f "$err"; printf '%s' "$out"
}
[ -n "$DRY" ] || command -v aws >/dev/null || { echo "the AWS CLI is not installed (CloudShell has it)" >&2; exit 2; }

# 1. the digest is in the stage's repository
if [ -z "$DRY" ] && [ -z "$CURRENT" ] && ! aws_ ecr describe-images --repository-name "$REPO" --image-ids "imageDigest=$DIGEST" --query 'imageDetails[0].imageDigest' --output text >/dev/null 2>&1; then
  echo "refused: $DIGEST is not in $REPO (list them: aws ecr describe-images --repository-name $REPO --region $REGION)" >&2; exit 1
fi
[ -z "$DRY" ] || [ -n "$CURRENT" ] || aws_ ecr describe-images --repository-name "$REPO" --image-ids "imageDigest=$DIGEST"

# 2. what runs now, and the other parameters' names (each kept as it is)
# The digest parameter's key is CDK's (`AppImageDigest<hash>`, service.ts's ImageDigest): exactly one key may name it.
if [ -n "$DRY" ]; then KEYS="OnCallEmail AppImageDigestAD604B5A AppMigrateImageDigest BootstrapVersion"
  aws_ cloudformation describe-stacks --stack-name "$STACK"
else
  KEYS=$(aws_ cloudformation describe-stacks --stack-name "$STACK" --query 'Stacks[0].Parameters[].ParameterKey' --output text) || { echo "could not read $STACK" >&2; exit 1; }
fi
DKEY=$(printf '%s' "$KEYS" | tr -s '[:blank:]' '\n' | grep -E '^(App)?ImageDigest[A-F0-9]*$' || true)
[ "$(printf '%s' "$DKEY" | grep -c .)" = 1 ] || { echo "refused: $STACK has $(printf '%s' "$DKEY" | grep -c .) image-digest parameters (${DKEY:-none}), not exactly one" >&2; exit 1; }
if [ -n "$DRY" ]; then NOW="sha256:<what $STACK runs now>"
else NOW=$(aws_ cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Parameters[?ParameterKey=='$DKEY'].ParameterValue" --output text) || exit 1; fi
if [ -n "$CURRENT" ]; then printf '%s' "$NOW" | grep -qE '^sha256:[a-f0-9]{64}$' || { echo "$STACK's digest parameter reads '$NOW', not a digest" >&2; exit 1; }; echo "$NOW"; exit 0; fi
echo "$STACK runs $NOW now (to return to it: bash tools/rollback.sh $NOW --stage $STAGE)"
# 2b. DD-3: the migrate digest that goes with it (only on a stack that has the parameter, CDK key AppMigrateImageDigest<hash>)
MKEY=$(printf '%s' "$KEYS" | tr -s '[:blank:]' '\n' | grep -E '^(App)?MigrateImageDigest[A-F0-9]*$' || true)
[ "$(printf '%s' "$MKEY" | grep -c .)" -le 1 ] || { echo "refused: $STACK has more than one migrate-digest parameter ($MKEY)" >&2; exit 1; }
MNOW=""
if [ -n "$MKEY" ]; then
  if [ -n "$DRY" ]; then MNOW="sha256:<the migrate digest $STACK has now>"
  else MNOW=$(aws_ cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Parameters[?ParameterKey=='$MKEY'].ParameterValue" --output text) || exit 1; fi
  if [ -n "$MDIGEST" ]; then
    if [ -z "$DRY" ] && ! aws_ ecr describe-images --repository-name "$REPO" --image-ids "imageDigest=$MDIGEST" --query 'imageDetails[0].imageDigest' --output text >/dev/null 2>&1; then
      echo "refused: the migrate digest $MDIGEST is not in $REPO" >&2; exit 1
    fi
  elif [ -n "$DRY" ]; then
    aws_ ecr describe-images --repository-name "$REPO" --image-ids "imageDigest=$DIGEST" --query 'imageDetails[0].imageTags' --output text
    echo "would look up <tag>-migrate for each of $DIGEST's tags (aws ecr describe-images --image-ids imageTag=<tag>-migrate)" >&2
    MDIGEST="sha256:<the digest of $DIGEST's <tag>-migrate image>"
  else
    # Review round 5 (Important 9): only ImageNotFoundException means "no such image"; any other error is never read as absence.
    tags=$(ecr_ describe-images --repository-name "$REPO" --image-ids "imageDigest=$DIGEST" --query 'imageDetails[0].imageTags' --output text) \
      || { echo "refused: could not read the tags of $DIGEST in $REPO (above); the migrate digest is never guessed: re-run, or name it with --migrate-digest. Nothing was updated" >&2; exit 1; }
    for t in $tags; do
      case "$t" in *-migrate|None) continue;; esac
      m=$(ecr_ describe-images --repository-name "$REPO" --image-ids "imageTag=$t-migrate" --query 'imageDetails[0].imageDigest' --output text); rc=$?
      [ "$rc" = 3 ] && continue
      [ "$rc" = 0 ] || { echo "refused: could not look up $t-migrate in $REPO (above); re-run, or name the migrate digest with --migrate-digest. Nothing was updated" >&2; exit 1; }
      printf '%s' "$m" | grep -qE '^sha256:[a-f0-9]{64}$' || { echo "refused: $t-migrate in $REPO reads '$m', not a digest. Nothing was updated" >&2; exit 1; }
      MDIGEST="$m"; break
    done
    [ -n "$MDIGEST" ] || echo "note: $DIGEST has no -migrate image in $REPO (built before DD-3): the migrate digest stays $MNOW; name one with --migrate-digest"
  fi
  [ -z "$MDIGEST" ] || echo "$STACK's migration task runs $MNOW now; with this update: $MDIGEST"
fi
if [ "$NOW" = "$DIGEST" ] && { [ -z "$MDIGEST" ] || [ "$MNOW" = "$MDIGEST" ]; }; then echo "$STACK already runs $DIGEST: nothing to do"; exit 0; fi

# 3. the update: the previous template, ImageDigest (and DD-3's MigrateImageDigest) changed, every other parameter kept
params=("ParameterKey=$DKEY,ParameterValue=$DIGEST")
[ -z "$MKEY" ] || [ -z "$MDIGEST" ] || params+=("ParameterKey=$MKEY,ParameterValue=$MDIGEST")
for k in $KEYS; do [ "$k" = "$DKEY" ] || { [ "$k" = "$MKEY" ] && [ -n "$MDIGEST" ]; } || params+=("ParameterKey=$k,UsePreviousValue=true"); done
start=$(date +%s)
aws_ cloudformation update-stack --stack-name "$STACK" --use-previous-template --parameters "${params[@]}" \
  --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM CAPABILITY_AUTO_EXPAND >/dev/null || { echo "the update was refused (see above)" >&2; exit 1; }
echo "updating $STACK to $DIGEST …"

# 4. wait (CloudFormation waits for the ECS deployment to finish or its circuit breaker to roll it back)
if ! aws_ cloudformation wait stack-update-complete --stack-name "$STACK"; then
  echo "FAILED: $STACK did not reach $DIGEST; the reasons CloudFormation gives:" >&2
  aws_ cloudformation describe-stack-events --stack-name "$STACK" --max-items 30 \
    --query "StackEvents[?contains(ResourceStatus,'FAILED')].[Timestamp,LogicalResourceId,ResourceStatusReason]" --output text >&2 || true
  echo "the stack rolls back to $NOW by itself; check: aws cloudformation describe-stacks --stack-name $STACK --region $REGION" >&2
  exit 1
fi
echo "$STACK runs $DIGEST (took $(( $(date +%s) - start ))s). Next: the smoke test (deploy/RUNBOOK-deploy.md)."
