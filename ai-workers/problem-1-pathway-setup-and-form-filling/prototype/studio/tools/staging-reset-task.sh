#!/usr/bin/env bash
# L-PIPE11 route A2 (Lead 9, 14 Dec): runs tools/staging-reset.ts on STAGING as one ECS task of the service's own task
# definition, waits for it, prints its log and exits with its exit code. Run by .github/workflows/staging-reset.yml
# (workflow_dispatch from main only) with the staging deploy role's credentials in the environment (OIDC, one hour).
#   * The stack xr-staging only: its cluster, its service task definition (AppTask…, family STAGING_SERVICE_FAMILY in
#     deploy/cdk/lib/deploy-access.ts), its outputs AppAppSubnets and AppMigrateSecurityGroup (the migration's network).
#   * --expect-account is this role's own account (sts get-caller-identity); --expect-role is the task definition's own
#     task role name. The reset re-checks both inside the task against the task's own facts, plus PLATFORM_ENVIRONMENT
#     = test, before it opens the database (tools/staging-reset.ts, stagingResetRefusal).
#   * RESET_DRY_RUN=1 (the default) adds --dry-run: the refusals, then reads only.
#   * Grants it uses (deploy-access.ts): StackRead, TaskDefinitionRead, ResetRun (RunTask on the service family in
#     staging's cluster only), MigrationRoles (PassRole xr-staging-* to ECS tasks), MigrationRun (DescribeTasks),
#     ResetLogRead (GetLogEvents on /xr/staging/app studio/studio/* only).
#   * The account id is masked; only its last four digits are printed. No key, token or secret is printed.
# Exit: the task's own exit code (0 done or dry run done, 1 a step failed, e.g. no Provincial nominees program, 2
# refused); 3 this job could not start or read the task (its line says why).
set -uo pipefail
STACK=xr-staging
FAMILY=xrstagingAppTask7031B6E4   # deploy/cdk/lib/deploy-access.ts STAGING_SERVICE_FAMILY (its test holds the two equal)
LOGS=/xr/staging/app
DRY=${RESET_DRY_RUN:-1}
export AWS_REGION=ca-central-1 AWS_DEFAULT_REGION=ca-central-1 AWS_PAGER=""
die() { echo "::error::$*"; exit 3; }
info() { echo "INFO  $*"; }
case "$DRY" in 0|1) ;; *) die "RESET_DRY_RUN must be 0 or 1";; esac
command -v jq >/dev/null && command -v aws >/dev/null || die "aws and jq are needed"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

# 1. the account this role is in (masked), and the stack's own resources
acct=$(aws sts get-caller-identity --query Account --output text) || die "sts get-caller-identity failed"
printf '%s' "$acct" | grep -qE '^[0-9]{12}$' || die "the role's account could not be read"
echo "::add-mask::$acct"
res=$(aws cloudformation list-stack-resources --stack-name "$STACK" --output text \
  --query "StackResourceSummaries[?ResourceType=='AWS::ECS::Cluster' || ResourceType=='AWS::ECS::TaskDefinition'].[ResourceType,LogicalResourceId,PhysicalResourceId]") || die "the stack $STACK could not be read"
cluster=$(printf '%s\n' "$res" | awk '$1=="AWS::ECS::Cluster"{print $3}')
td=$(printf '%s\n' "$res" | awk '$1=="AWS::ECS::TaskDefinition" && $2 ~ /^AppTask[0-9A-F]{8}$/ {print $3}')
[ "$(printf '%s' "$cluster" | grep -c .)" = 1 ] || die "$STACK: expected one cluster"
[ "$(printf '%s' "$td" | grep -c .)" = 1 ] || die "$STACK: expected one service task definition (AppTask…)"
out() { aws cloudformation describe-stacks --stack-name "$STACK" --output text --query "Stacks[0].Outputs[?starts_with(OutputKey,'$1')].OutputValue"; }
sg=$(out AppMigrateSecurityGroup); subnets=$(out AppAppSubnets)
[ -n "$sg" ] && [ -n "$subnets" ] || die "$STACK: no migration security group or app subnets in its outputs"

# 2. the task definition's family, container and task role (the role the reset expects)
aws ecs describe-task-definition --task-definition "$td" --query taskDefinition >"$TMP/td.json" || die "the service's task definition could not be read"
fam=$(jq -r .family "$TMP/td.json")
[ "$fam" = "$FAMILY" ] || die "the service's family is $fam, not $FAMILY (the grant ResetRun names $FAMILY only: update deploy-access.ts first)"
name=$(jq -r '.containerDefinitions | if length == 1 then .[0].name else empty end' "$TMP/td.json")
[ -n "$name" ] || die "the service's task definition does not hold exactly one container"
role=$(jq -r '.taskRoleArn // empty' "$TMP/td.json"); role=${role##*/}
printf '%s' "$role" | grep -qE '^xr-staging-AppTaskTaskRole[A-Za-z0-9-]+$' || die "the service's task role is not an xr-staging-AppTaskTaskRole… role"
info "staging-reset expects account ****${acct: -4} and role $role (task definition ${td##*/}, container $name)$( [ "$DRY" = 1 ] && printf ', dry run')"

# 3. one task, the reset as its command
cmd=$(jq -nc --arg a "$acct" --arg r "$role" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/staging-reset.ts","--expect-account",$a,"--expect-role",$r] + (if $dry == 1 then ["--dry-run"] else [] end)')
jq -nc --arg n "$name" --argjson c "$cmd" '{containerOverrides: [{name: $n, command: $c}]}' >"$TMP/overrides.json"
task=$(aws ecs run-task --cluster "$cluster" --task-definition "$td" --launch-type FARGATE --count 1 --started-by "staging-reset-${GITHUB_RUN_ID:-local}" \
  --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$sg],assignPublicIp=DISABLED}" --overrides "file://$TMP/overrides.json" --query 'tasks[0].taskArn' --output text)
[ -n "$task" ] && [ "$task" != None ] || die "the reset task did not start"
info "task ${task##*/} started"

# 4. wait (at most 35 minutes; the reset starts the service's own server inside the task for the streams)
status=""; fails=0
for _ in $(seq 1 210); do
  if status=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0].lastStatus' --output text); then fails=0
  else fails=$((fails + 1)); [ "$fails" -lt 5 ] || die "the task could not be read 5 times in a row (task ${task##*/})"; fi
  [ "$status" = STOPPED ] && break
  sleep 10
done
[ "$status" = STOPPED ] || die "the reset task did not stop within 35 minutes (task ${task##*/}; it keeps running: stop it in the console if needed)"
aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0]' >"$TMP/task.json" || die "the stopped task could not be read"
code=$(jq -r '.containers[0].exitCode // empty' "$TMP/task.json")

# 5. its log, from the start (CloudWatch can lag a few seconds behind the stop)
stream="studio/$name/${task##*/}"
echo "----- the reset task's log ($LOGS, $stream) -----"
got=0
for attempt in 1 2 3 4 5 6; do
  token=""; prev=""
  while :; do
    if [ -n "$token" ]; then
      aws logs get-log-events --log-group-name "$LOGS" --log-stream-name "$stream" --start-from-head --next-token "$token" >"$TMP/ev.json" 2>"$TMP/err" || break
    else
      aws logs get-log-events --log-group-name "$LOGS" --log-stream-name "$stream" --start-from-head >"$TMP/ev.json" 2>"$TMP/err" || break
    fi
    n=$(jq '.events | length' "$TMP/ev.json"); [ "$n" -gt 0 ] && { jq -r '.events[].message' "$TMP/ev.json"; got=1; }
    prev=$token; token=$(jq -r '.nextForwardToken // empty' "$TMP/ev.json")
    [ -z "$token" ] || [ "$token" = "$prev" ] && break
  done
  # review N2: once lines came, read once more after a pause (CloudWatch may still be delivering the tail)
  if [ "$got" = 1 ]; then
    sleep 10
    while [ -n "$token" ] && aws logs get-log-events --log-group-name "$LOGS" --log-stream-name "$stream" --start-from-head --next-token "$token" >"$TMP/ev.json" 2>"$TMP/err"; do
      jq -r '.events[].message' "$TMP/ev.json"
      prev=$token; token=$(jq -r '.nextForwardToken // empty' "$TMP/ev.json"); [ "$token" = "$prev" ] && break
    done
    break
  fi
  sleep 10
done
# review N1: say why no line could be read (e.g. AccessDenied before xr-deploy-access is redeployed with ResetLogRead)
[ "$got" = 1 ] || echo "(no log lines could be read from $LOGS $stream$( [ -s "$TMP/err" ] && printf ': %s' "$(head -1 "$TMP/err" | sed -E 's/[0-9]{12}/************/g')"))"
echo "----- end of the task's log -----"

reason=$(jq -r '.stoppedReason // empty' "$TMP/task.json")
[ -n "$code" ] || die "the reset task stopped without an exit code (${reason:-no reason given})"
info "the reset task exited $code ($( case "$code" in 0) echo "done";; 1) echo "a step failed: its FAIL line above names it";; 2) echo "refused: nothing was written";; *) echo "unexpected";; esac))"
exit "$code"
