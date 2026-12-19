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
#   * STAGING-RESET-PROVINCIAL (R1.1): the streams load through the app's own Studio routes, where a simulated person
#     (x-actor) is refused off a local copy (core.ts refuseActorHeader, ACTOR_HEADER_REFUSED; run 49305975887). So this
#     job signs staging's three Sample content staff in (xr/staging/CONTENT_STAFF, made by tools/staging-content-staff.sh;
#     the stack's own-staff pool and the service's App client, as that job reads them; ContentStaffPool and
#     ContentStaffSecret) with Cognito's own two steps, and a real run hands their access tokens to the task in its
#     environment (STAGING_RESET_CONTENT_SESSIONS; never its command line). The task acts as them and ends their sessions
#     when the streams are done. A dry run signs them in too (proving the secret and the pool) and passes nothing.
#   * TRIAL-START staging part (Lead 21 on #7890): RESET_STRIPE_SETUP=1 (the workflow's stripe_setup, default off) runs
#     the task with --stripe-setup: the same refusals inside the task, then api/src/platform/billing/stripe-setup.ts
#     instead of the reset (a dry run unless RESET_DRY_RUN=0). It signs no content staff in and hands the task no session.
# Exit: the task's own exit code (0 done or dry run done, 1 a step failed, e.g. no Provincial nominees program, 2
# refused); 3 this job could not start or read the task (its line says why).
set -uo pipefail
STACK=xr-staging
FAMILY=xrstagingAppTask7031B6E4   # deploy/cdk/lib/deploy-access.ts STAGING_SERVICE_FAMILY (its test holds the two equal)
LOGS=/xr/staging/app
DRY=${RESET_DRY_RUN:-1}
STRIPE=${RESET_STRIPE_SETUP:-0}
export AWS_REGION=ca-central-1 AWS_DEFAULT_REGION=ca-central-1 AWS_PAGER=""
die() { echo "::error::$*"; exit 3; }
info() { echo "INFO  $*"; }
case "$DRY" in 0|1) ;; *) die "RESET_DRY_RUN must be 0 or 1";; esac
case "$STRIPE" in 0|1) ;; *) die "RESET_STRIPE_SETUP must be 0 or 1";; esac
command -v jq >/dev/null && command -v aws >/dev/null && command -v openssl >/dev/null || die "aws, jq and openssl are needed"
umask 077; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
SECRET_ID="xr/staging/CONTENT_STAFF"   # deploy-access.ts CONTENT_STAFF_SECRET_ID
# tools/staging-reset.ts CONTENT_EMAIL_OF (tests/check_staging_reset_actor.ts holds the two equal)
PEOPLE="author=content.author.sample@expatready.example.com reviewer=content.reviewer.sample@expatready.example.com approver=content.approver.sample@expatready.example.com"
mask() { [ "${GITHUB_ACTIONS:-}" = true ] && echo "::add-mask::$1"; return 0; }
awserr() { grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" 2>/dev/null | head -1; }
# the RFC 6238 helpers of tools/staging-content-staff.sh (its test checks them against the app's own totp())
hexbin() { printf "$(printf '%s' "$1" | sed 's/../\\x&/g')"; }
hexof() { od -An -v -tx1 | tr -d ' \n'; }
b32hex() {
  local s A=ABCDEFGHIJKLMNOPQRSTUVWXYZ234567 bits=0 v=0 out="" i c pre
  s=$(printf '%s' "$1" | tr -d ' =' | tr 'abcdefghijklmnopqrstuvwxyz' 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  for ((i = 0; i < ${#s}; i++)); do
    c=${s:i:1}; pre=${A%%"$c"*}; [ ${#pre} -lt 32 ] || return 1
    v=$(( ((v << 5) | ${#pre}) & 65535 )); bits=$((bits + 5))
    if [ "$bits" -ge 8 ]; then bits=$((bits - 8)); out="$out$(printf '%02x' $(( (v >> bits) & 255 )))"; fi
  done
  printf '%s' "$out"
}
hmac_sha1() {
  local k="$1" ip="" op="" i b inner
  while [ ${#k} -lt 128 ]; do k="${k}00"; done
  for ((i = 0; i < 128; i += 2)); do b=$((16#${k:i:2})); ip="$ip$(printf '%02x' $((b ^ 54)))"; op="$op$(printf '%02x' $((b ^ 92)))"; done
  inner=$( { hexbin "$ip"; hexbin "$2"; } | openssl dgst -sha1 -binary | hexof)
  { hexbin "$op"; hexbin "$inner"; } | openssl dgst -sha1 -binary | hexof
}
totp() {
  local d o
  d=$(hmac_sha1 "$1" "$(printf '%016x' "$2")"); o=$((16#${d:38:2} & 15))
  printf '%06d' $(( (16#${d:o*2:8} & 2147483647) % 1000000 ))
}
# a code of a 30-second step later than the last one this job used for this key (Cognito takes a person's code once),
# with 3 seconds left in it; each person's key keeps its own last step (review N2 on #7521: no wait between people)
code_of() {
  local now last f; f="$TMP/last.$(printf '%s' "$1" | openssl dgst -sha256 | awk '{print $NF}' | cut -c1-16)"
  now=$(date +%s); last=$(cat "$f" 2>/dev/null || echo -1)
  while [ $((now / 30)) -le "$last" ] || [ $((now % 30)) -ge 27 ]; do sleep 1; now=$(date +%s); done
  echo $((now / 30)) >"$f"
  totp "$1" $((now / 30))
}
cog() { aws cognito-idp "$1" --region ca-central-1 --cli-input-json "file://$2" --output json 2>"$TMP/aws.err"; }
# sign_in <email> <password> <base32 key> <out token file>: AdminInitiateAuth, then the authenticator code; prints ok or
# what stopped it; the access token goes to the file only (secret values reach jq through its environment, never argv)
sign_in() {
  local r; r=$(sign_in_once "$@")
  case "$r" in "authenticator code refused (CodeMismatchException)"|"authenticator code refused (ExpiredCodeException)") r=$(sign_in_once "$@") ;; esac
  echo "$r"
}
sign_in_once() {
  local hex code rc
  XR_W="$2" jq -nc --arg p "$POOL" --arg c "$CLIENT" --arg u "$1" '{UserPoolId: $p, ClientId: $c, AuthFlow: "ADMIN_USER_PASSWORD_AUTH", AuthParameters: {USERNAME: $u, PASSWORD: $ENV.XR_W}}' >"$TMP/ia.json"
  cog admin-initiate-auth "$TMP/ia.json" >"$TMP/ia.out"; rc=$?; rm -f "$TMP/ia.json"
  [ "$rc" = 0 ] || { rm -f "$TMP/ia.out"; echo "password refused $(awserr)"; return; }
  [ "$(jq -r '.ChallengeName // empty' "$TMP/ia.out")" = SOFTWARE_TOKEN_MFA ] || { echo "Cognito asked for $(jq -r '.ChallengeName // "no second step"' "$TMP/ia.out"), not the authenticator code"; rm -f "$TMP/ia.out"; return; }
  hex=$(b32hex "$3") && [ -n "$hex" ] || { rm -f "$TMP/ia.out"; echo "its totpKey is not a base32 key"; return; }
  code=$(code_of "$hex"); hex=""
  XR_K="$code" jq -c --arg p "$POOL" --arg c "$CLIENT" --arg u "$1" '{UserPoolId: $p, ClientId: $c, ChallengeName: "SOFTWARE_TOKEN_MFA", Session: .Session, ChallengeResponses: {USERNAME: $u, SOFTWARE_TOKEN_MFA_CODE: $ENV.XR_K}}' "$TMP/ia.out" >"$TMP/rc.json"; rm -f "$TMP/ia.out"; code=""
  cog admin-respond-to-auth-challenge "$TMP/rc.json" >"$TMP/rc.out"; rc=$?; rm -f "$TMP/rc.json"
  [ "$rc" = 0 ] && [ -n "$(jq -r '.AuthenticationResult.AccessToken // empty' "$TMP/rc.out")" ] || { rm -f "$TMP/rc.out"; echo "authenticator code refused $(awserr)"; return; }
  jq -j '.AuthenticationResult.AccessToken' "$TMP/rc.out" >"$4"; rm -f "$TMP/rc.out"
  echo ok
}

# 1. the account this role is in (masked), and the stack's own resources
acct=$(aws sts get-caller-identity --query Account --output text) || die "sts get-caller-identity failed"
printf '%s' "$acct" | grep -qE '^[0-9]{12}$' || die "the role's account could not be read"
echo "::add-mask::$acct"
res=$(aws cloudformation list-stack-resources --stack-name "$STACK" --output text \
  --query "StackResourceSummaries[?ResourceType=='AWS::ECS::Cluster' || ResourceType=='AWS::ECS::TaskDefinition' || ResourceType=='AWS::Cognito::UserPool'].[ResourceType,LogicalResourceId,PhysicalResourceId]") || die "the stack $STACK could not be read"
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
jq -n '{}' >"$TMP/sessions.json"
if [ "$STRIPE" = 0 ]; then   # TRIAL-START staging part: a Stripe set-up signs nobody in
# 2b. STAGING-RESET-PROVINCIAL: the three Sample content staff signed in (the stack's own-staff pool, the service's client)
POOL=$(printf '%s\n' "$res" | awk '$1=="AWS::Cognito::UserPool" && $2 ~ /^AppPoolownstaff[0-9A-F]{8}$/ {print $3}')
[ "$(printf '%s' "$POOL" | grep -c .)" = 1 ] && printf '%s' "$POOL" | grep -qE '^ca-central-1_[A-Za-z0-9]{1,40}$' || die "$STACK: expected one own-staff user pool (AppPoolownstaff…) in ca-central-1"
envv() { jq -r --arg n "$1" '.containerDefinitions[0].environment[]? | select(.name == $n) | .value' "$TMP/td.json"; }
[ "$(envv PLATFORM_SYSTEM_IDENTITY)" = cognito ] && [ "$(envv PLATFORM_SYSTEM_COGNITO_USER_POOL_ID)" = "$POOL" ] \
  || die "the service does not sign our own staff in with the stack's own-staff pool (PLATFORM_SYSTEM_IDENTITY=cognito): the streams cannot load as the content staff"
CLIENT=$(envv PLATFORM_SYSTEM_COGNITO_CLIENT_ID)
printf '%s' "$CLIENT" | grep -qE '^[A-Za-z0-9]{1,128}$' || die "the service's PLATFORM_SYSTEM_COGNITO_CLIENT_ID is not a client id"
aws secretsmanager get-secret-value --secret-id "$SECRET_ID" --query SecretString --output text >"$TMP/staff.json" 2>"$TMP/aws.err" \
  || die "$SECRET_ID could not be read ($(awserr)): run staging-content-staff (dry_run unticked) first"
for p in $PEOPLE; do
  who=${p%%=*}; email=${p#*=}   # never `role`: that is the task role --expect-role names (review I1 on #7521)
  jq -e --arg e "$email" '.[$e] | type == "object" and (.password | type) == "string" and (.totpKey | type) == "string"' "$TMP/staff.json" >/dev/null 2>&1 \
    || die "$email is not in $SECRET_ID: run staging-content-staff (dry_run unticked) first"
  r=$(sign_in "$email" "$(jq -r --arg e "$email" '.[$e].password' "$TMP/staff.json")" "$(jq -r --arg e "$email" '.[$e].totpKey' "$TMP/staff.json")" "$TMP/tok")
  [ "$r" = ok ] || die "$email could not sign in: $r"
  mask "$(cat "$TMP/tok")"
  jq --arg k "$who" --rawfile t "$TMP/tok" '.[$k] = $t' "$TMP/sessions.json" >"$TMP/s2.json" && mv "$TMP/s2.json" "$TMP/sessions.json"; rm -f "$TMP/tok"
  info "$email signed in (password, then authenticator code)"
done
rm -f "$TMP/staff.json"
fi
info "staging-reset expects account ****${acct: -4} and role $role (task definition ${td##*/}, container $name)$( [ "$DRY" = 1 ] && printf ', dry run')$( [ "$STRIPE" = 1 ] && printf ', the Stripe set-up instead of the reset')"

# 3. one task, the reset as its command
cmd=$(jq -nc --arg a "$acct" --arg r "$role" --argjson dry "$DRY" --argjson stripe "$STRIPE" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/staging-reset.ts","--expect-account",$a,"--expect-role",$r] + (if $dry == 1 then ["--dry-run"] else [] end) + (if $stripe == 1 then ["--stripe-setup"] else [] end)')
# a real run only: the three sessions in the task's environment (the task ends them when the streams are done)
jq -nc --arg n "$name" --argjson c "$cmd" --argjson dry "$DRY" --argjson stripe "$STRIPE" --rawfile s "$TMP/sessions.json" \
  '{containerOverrides: [{name: $n, command: $c} + (if $dry == 1 or $stripe == 1 then {} else {environment: [{name: "STAGING_RESET_CONTENT_SESSIONS", value: ($s | fromjson | tojson)}]} end)]}' >"$TMP/overrides.json"
rm -f "$TMP/sessions.json"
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
