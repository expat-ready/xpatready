#!/usr/bin/env bash
# STAGING-SEED part 2 (Lead 6 on #6466, (a)-(d)): staging's wall user (deploy-smoke.sh check 8's second firm's staff
# member) made and stored by a job, with no email and no hand step. Run by .github/workflows/staging-wall-user.yml under
# the staging deploy role (OIDC, main only); staging only. Steps:
#   1. reads xr/staging/SMOKE_STAFF_TOTP; when its "wall" user already signs in (password, then authenticator code),
#      it says so and stops: nothing is written (idempotent);
#   2. finds staging's cluster, the service's task definition and the staff user pool in the stack xr-staging (its own
#      resources, never this script's settings), registers a copy of the service's task definition under the family
#      xr-staging-wall-owner and runs tools/first-owner.ts --accept-in-task in it (--expect-pool: the stack's staff
#      pool; --dry-run when WALL_DRY_RUN is 1): the app's own first-Owner invitation, accepted in that task, no email;
#      the copy is deregistered afterwards. The task's exit says: 0 made (dry: would make), 2 refused, 3 no such firm
#      (stop and ask the tech lead, Lead 6 (e)), 4 already on the firm's staff;
#   3. (not dry) a new password through Cognito's AdminSetUserPassword (Permanent) on the stack's staff pool;
#   4. (not dry) through our own sign-in doors: the password, then the authenticator set-up with the key our door shows
#      and a code made from it; the person's pending terms accepted through our own me/terms routes (the 428 gate
#      would otherwise answer check 8's probes); signed out; then a fresh sign-in (password, then a code of a later
#      30-second step) proves it, and signs out;
#   5. (not dry) merges {"wall": {email, password, totpKey}} into the secret (the runbook's own jq guard: the smoke
#      user's fields stay, the wall user is never the smoke user).
# Settings (environment): STAGING_URL (required), SMOKE_INSECURE=1 (no-domain staging's self-signed certificate),
# WALL_DRY_RUN (1, the default, or 0), WALL_FIRM (default sample-solo), WALL_EMAIL (default
# wall-owner@sample-solo.example.com: a Sample address; Cognito's own email is suppressed, so no mail goes to it),
# WALL_POLL_SECONDS (default 10). Prints no password, key, code, token or value of the secret (generated values are
# masked in GitHub's log first). Exit 0 done or nothing to do, 1 a failure, 3 the firm is not on staging (ask).
# bash 3.2 compatible. Needs aws, curl, jq, openssl. Never calls a model; US$0.
set -uo pipefail
BASE="${STAGING_URL:-}"; BASE="${BASE%/}"
[ -n "$BASE" ] || { echo "STAGING_URL is required" >&2; exit 2; }
DRY="${WALL_DRY_RUN:-1}"; case "$DRY" in 0|1) ;; *) echo "WALL_DRY_RUN must be 1 or 0" >&2; exit 2;; esac
FIRM="${WALL_FIRM:-sample-solo}"; EMAIL="${WALL_EMAIL:-wall-owner@sample-solo.example.com}"; POLL="${WALL_POLL_SECONDS:-10}"
printf '%s' "$FIRM" | grep -qE '^[a-z0-9-]{1,40}$' || { echo "WALL_FIRM must be a firm key (a-z, 0-9, -)" >&2; exit 2; }
printf '%s' "$EMAIL" | grep -qE '^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9.-]{1,120}$' || { echo "WALL_EMAIL must be a plain email address" >&2; exit 2; }
STACK="xr-staging"; FAMILY="xr-staging-wall-owner"   # deploy/cdk/lib/deploy-access.ts WALL_OWNER_FAMILY (the run grant)
SECRET_ID="xr/staging/SMOKE_STAFF_TOTP"              # deploy-access.ts SMOKE_STAFF_SECRET_ID (the read and write grants)
INSECURE=(); [ "${SMOKE_INSECURE:-}" = 1 ] && INSECURE=(-k)
umask 077; TMP="$(mktemp -d)"; COPY=""
cleanup() { [ -z "$COPY" ] || aws ecs deregister-task-definition --task-definition "$COPY" >/dev/null 2>&1 || echo "WARN  wall: could not deregister the task definition copy (deregister family $FAMILY by hand)"; rm -rf "$TMP"; }
trap cleanup EXIT
pass() { echo "PASS  wall: $*"; }
info() { echo "INFO  wall: $*"; }
die() { echo "FAIL  wall: $*"; exit "${2:-1}"; }
mask() { [ "${GITHUB_ACTIONS:-}" = true ] && echo "::add-mask::$1"; return 0; }
get() { curl -sS ${INSECURE[@]+"${INSECURE[@]}"} -o "$2" -w '%{http_code}' --max-time 20 "${@:3}" "$1" 2>"$TMP/curl.err" || true; }
field() { jq -r --arg k "$1" '.[$k] // empty | strings' "$2" 2>/dev/null; }

# the same RFC 6238 helpers as deploy-smoke.sh check 6 (tests/check_staging_wall_user_job.ts checks them against the door's totp())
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
# code_file <hex key> <attempt> <out>: {"attempt","code"} with a code of a 30-second step later than the last one used
# (Cognito takes a code once) and at least 3 seconds left in it. The last step is kept in a file: sign_in runs in $( ).
code_file() {
  local now last; now=$(date +%s); last=$(cat "$TMP/last.step" 2>/dev/null || echo -1)
  while [ $((now / 30)) -le "$last" ] || [ $((now % 30)) -ge 27 ]; do sleep 1; now=$(date +%s); done
  echo $((now / 30)) >"$TMP/last.step"
  printf '{"attempt":"%s","code":"%s"}' "$2" "$(totp "$1" $((now / 30)))" >"$3"
}
# sign_in <signin.json> <hex key or ""> <out bearer file>: both doors; prints the step the password door asked for
# (code | set-up | refused:<status>); with step set-up and no key given, the door's key is written to $TMP/setup.key
sign_in() {
  local code step attempt key="$2"
  code=$(get "$BASE/api/platform/session/sign-in" "$TMP/d1.json" -X POST -H 'content-type: application/json' --data-binary @"$1")
  step=$(field step "$TMP/d1.json"); attempt=$(field attempt "$TMP/d1.json")
  if [ "$code" != 200 ] || [ -z "$attempt" ]; then rm -f "$TMP/d1.json"; echo "refused:$code"; return; fi
  if [ "$step" = set-up ] && [ -z "$key" ]; then
    field key "$TMP/d1.json" >"$TMP/setup.key"; key=$(b32hex "$(cat "$TMP/setup.key")") || key=""
  fi
  rm -f "$TMP/d1.json"
  [ -n "$key" ] || { echo "$step:nokey"; return; }
  code_file "$key" "$attempt" "$TMP/d2.in"; key=""
  code=$(get "$BASE/api/platform/session/sign-in/code" "$TMP/d2.json" -X POST -H 'content-type: application/json' --data-binary @"$TMP/d2.in")
  rm -f "$TMP/d2.in"
  if [ "$code" != 200 ] || [ -z "$(field token "$TMP/d2.json")" ]; then rm -f "$TMP/d2.json"; echo "$step:code-refused:$code"; return; fi
  printf 'authorization: Bearer %s\n' "$(field token "$TMP/d2.json")" >"$3"; rm -f "$TMP/d2.json"
  echo "$step"
}
sign_out() { get "$BASE/api/platform/session/sign-out" "$TMP/out.json" -X POST -H @"$1" >/dev/null; rm -f "$1" "$TMP/out.json"; }

# 1. the secret, and the wall user already there
secret=$(aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --query SecretString --output text 2>"$TMP/aws.err") \
  || die "$SECRET_ID could not be read ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1)); nothing was changed"
printf '%s' "$secret" | jq -e '(.email | type) == "string" and (.totpKey | type) == "string"' >/dev/null 2>&1 || { secret=""; die "$SECRET_ID is not the smoke user's object {email, password, totpKey}; nothing was changed"; }
printf '%s' "$secret" | jq -e --arg e "$EMAIL" '(.email | ascii_downcase) != ($e | ascii_downcase)' >/dev/null || { secret=""; die "WALL_EMAIL is the smoke user's own email: the wall user must be another firm's staff member"; }
if printf '%s' "$secret" | jq -e 'has("wall")' >/dev/null 2>&1; then
  printf '%s' "$secret" | jq -ce '.wall | {email, password} | select((.email | type) == "string" and (.password | type) == "string")' >"$TMP/w-signin.json" 2>/dev/null || { secret=""; die "the secret's \"wall\" field is not {email, password, totpKey}; nothing was changed (the tech lead decides)"; }
  wkey=$(b32hex "$(printf '%s' "$secret" | jq -r '.wall.totpKey // empty')") && [ -n "$wkey" ] || { secret=""; die "the secret's wall totpKey is not a base32 key; nothing was changed"; }
  secret=""
  got=$(sign_in "$TMP/w-signin.json" "$wkey" "$TMP/w.h"); wkey=""; rm -f "$TMP/w-signin.json"
  if [ "$got" = code ]; then sign_out "$TMP/w.h"; pass "the wall user in $SECRET_ID already signs in (password, then authenticator code); nothing changed"; exit 0; fi
  die "the secret holds a wall user, but it does not sign in (the password door: $got); nothing was changed: the tech lead decides (never overwritten by this job)"
fi
secret=""
info "$SECRET_ID holds no wall user yet"

# 2. the stack's own resources, then the first-Owner task
res=$(aws cloudformation list-stack-resources --stack-name "$STACK" --output text \
  --query "StackResourceSummaries[?ResourceType=='AWS::ECS::Cluster' || ResourceType=='AWS::ECS::TaskDefinition' || ResourceType=='AWS::Cognito::UserPool'].[ResourceType,LogicalResourceId,PhysicalResourceId]") || die "the stack $STACK could not be read"
cluster=$(printf '%s\n' "$res" | awk '$1=="AWS::ECS::Cluster"{print $3}')
td=$(printf '%s\n' "$res" | awk '$1=="AWS::ECS::TaskDefinition" && $2 ~ /^AppTask[0-9A-F]{8}$/ {print $3}')
pool=$(printf '%s\n' "$res" | awk '$1=="AWS::Cognito::UserPool" && $2 ~ /^AppPoolstaff[0-9A-F]{8}$/ {print $3}')
[ "$(printf '%s' "$cluster" | grep -c .)" = 1 ] || die "$STACK: expected one cluster"
[ "$(printf '%s' "$td" | grep -c .)" = 1 ] || die "$STACK: expected one service task definition (AppTask…)"
[ "$(printf '%s' "$pool" | grep -c .)" = 1 ] && printf '%s' "$pool" | grep -qE '^ca-central-1_[A-Za-z0-9]{1,40}$' || die "$STACK: expected one staff user pool (AppPoolstaff…) in ca-central-1"
out() { aws cloudformation describe-stacks --stack-name "$STACK" --output text --query "Stacks[0].Outputs[?starts_with(OutputKey,'$1')].OutputValue"; }
sg=$(out AppMigrateSecurityGroup); subnets=$(out AppAppSubnets)
[ -n "$sg" ] && [ -n "$subnets" ] || die "$STACK: no migration security group or app subnets in its outputs"
aws ecs describe-task-definition --task-definition "$td" --query taskDefinition >"$TMP/td.json" || die "the service's task definition could not be read"
jq --arg f "$FAMILY" '{family: $f, containerDefinitions, taskRoleArn, executionRoleArn, networkMode, requiresCompatibilities, cpu, memory, runtimePlatform} | with_entries(select(.value != null))' "$TMP/td.json" >"$TMP/copy.json"
name=$(jq -r '.containerDefinitions | if length == 1 then .[0].name else empty end' "$TMP/copy.json")
[ -n "$name" ] || die "the service's task definition does not hold exactly one container"
COPY=$(aws ecs register-task-definition --cli-input-json "file://$TMP/copy.json" --query taskDefinition.taskDefinitionArn --output text) && [ -n "$COPY" ] || { COPY=""; die "could not register the task definition copy under $FAMILY"; }
cmd=$(jq -nc --arg f "$FIRM" --arg e "$EMAIL" --arg p "$pool" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/first-owner.ts","--accept-in-task","--firm",$f,"--email",$e,"--name","Sample Wall Owner","--expect-pool",$p] + (if $dry == 1 then ["--dry-run"] else [] end)')
jq -nc --arg n "$name" --argjson c "$cmd" '{containerOverrides: [{name: $n, command: $c}]}' >"$TMP/overrides.json"
task=$(aws ecs run-task --cluster "$cluster" --task-definition "$COPY" --launch-type FARGATE --count 1 --started-by "wall-${GITHUB_RUN_ID:-local}" \
  --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$sg],assignPublicIp=DISABLED}" --overrides "file://$TMP/overrides.json" --query 'tasks[0].taskArn' --output text)
[ "$task" != None ] || task=""
[ -n "$task" ] || die "the first-Owner task did not start"
status=""; fails=0
for _ in $(seq 1 90); do
  if status=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0].lastStatus' --output text); then fails=0
  else fails=$((fails + 1)); status=""; [ "$fails" -lt 3 ] || die "cannot read the first-Owner task (3 failed polls in a row)"; fi
  [ "$status" = STOPPED ] && break
  sleep "$POLL"
done
[ "$status" = STOPPED ] || die "the first-Owner task still runs after 15 minutes; watch it in the ECS console"
code=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --output text --query 'tasks[0].containers[0].exitCode')
logs="CloudWatch /xr/staging/app, stream studio/$name/${task##*/}"
case "$code" in
  0) [ "$DRY" = 1 ] && { pass "DRY RUN: $FIRM is on staging and may take its first Owner. A real run (dry_run false) would: invite and accept it in the task (no email), set its password (Cognito admin, the staff pool), set up its authenticator and accept its pending terms (our own routes), prove a fresh sign-in, and write the \"wall\" field. Nothing was written."; exit 0; }
     pass "$FIRM's first Owner was invited and accepted in the task (no email)";;
  4) [ "$DRY" = 1 ] && { pass "DRY RUN: $FIRM is on staging and the wall user is already on its staff (made earlier). A real run would set its password, set up its authenticator and write the \"wall\" field. Nothing was written."; exit 0; }
     info "the wall user is already on $FIRM's staff (made earlier): going on with its password and authenticator";;
  3) die "$FIRM is not on staging, so no wall user can be made: stop and ask the tech lead (Lead 6 on #6466, (e)). Nothing was written." 3;;
  2) die "the first-Owner task refused (exit 2; its words: $logs). Nothing was written$( [ "$DRY" = 1 ] && printf ' (dry run)')";;
  *) die "the first-Owner task failed (exit ${code:-none}; $logs)";;
esac
aws ecs deregister-task-definition --task-definition "$COPY" >/dev/null 2>&1 && COPY=""

# 3. a new password, through Cognito's admin API on the staff pool (the file keeps it off every command line)
password="Wall-$(openssl rand -base64 18 | tr '+/' '-_' | tr -d '=\n')-a1A"; mask "$password"
printf '{"UserPoolId":"%s","Username":"%s","Password":"%s","Permanent":true}' "$pool" "$EMAIL" "$password" >"$TMP/setpw.json"
aws cognito-idp admin-set-user-password --region ca-central-1 --cli-input-json "file://$TMP/setpw.json" >/dev/null 2>"$TMP/aws.err" \
  || { rm -f "$TMP/setpw.json"; die "AdminSetUserPassword was refused ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1))"; }
rm -f "$TMP/setpw.json"
pass "a new password was set through Cognito's admin API on the staff pool"
printf '{"email":"%s","password":"%s"}' "$EMAIL" "$password" >"$TMP/signin.json"

# 4. the authenticator through our own doors, the pending terms, then a fresh sign-in
got=$(sign_in "$TMP/signin.json" "" "$TMP/b.h")
[ "$got" = set-up ] || { rm -f "$TMP/setup.key"; die "our sign-in door answered '$got', not the authenticator set-up (an authenticator already set up has a key this job cannot know: the tech lead resets its two-step)"; }
key32=$(cat "$TMP/setup.key"); rm -f "$TMP/setup.key"; mask "$key32"
pass "the authenticator app was set up through our own sign-in doors (password, then a code from the key our door showed)"
tc=$(get "$BASE/api/platform/me/terms" "$TMP/terms.json" -H @"$TMP/b.h")
ids=$(jq -c '[.pending[]?.id | strings]' "$TMP/terms.json" 2>/dev/null)
[ "$tc" = 200 ] && [ -n "$ids" ] || die "GET /api/platform/me/terms answered $tc"
if [ "$ids" != "[]" ]; then
  jq -nc --argjson v "$ids" '{versionIds: $v}' >"$TMP/accept.json"
  ac=$(get "$BASE/api/platform/me/terms/accept" "$TMP/accepted.json" -X POST -H 'content-type: application/json' -H @"$TMP/b.h" --data-binary @"$TMP/accept.json")
  [ "$ac" = 200 ] && [ "$(jq -r '.pending | length' "$TMP/accepted.json" 2>/dev/null)" = 0 ] || die "POST /api/platform/me/terms/accept answered $ac (pending terms left)"
  pass "its pending terms were accepted through our own me/terms routes ($(printf '%s' "$ids" | jq length) version(s))"
else info "no pending terms"; fi
sign_out "$TMP/b.h"
hex=$(b32hex "$key32")
got=$(sign_in "$TMP/signin.json" "$hex" "$TMP/b2.h")
[ "$got" = code ] || die "the fresh sign-in did not pass (the password door: $got); nothing was written to the secret"
mc=$(get "$BASE/api/platform/me" "$TMP/me.json" -H @"$TMP/b2.h"); sign_out "$TMP/b2.h"
[ "$mc" = 200 ] || die "signed in again, but GET /api/platform/me answered $mc; nothing was written to the secret"
pass "a fresh sign-in (password, then a code of a later step) passed and Home's read answered 200"

# 5. the secret: the smoke user's fields kept, the wall user added (the runbook's own guard)
printf '{"email":"%s","password":"%s","totpKey":"%s"}' "$EMAIL" "$password" "$key32" >"$TMP/wall.json"; password=""; key32=""; hex=""
aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --query SecretString --output text 2>/dev/null \
  | jq -ce --slurpfile w "$TMP/wall.json" '. + {wall: $w[0]} | select((.email|type)=="string" and (.wall.totpKey|type)=="string" and ((.wall.email|ascii_downcase) != (.email|ascii_downcase)))' >"$TMP/merged.json" \
  || die "the merged secret did not pass its guard; nothing was written to the secret"
rm -f "$TMP/wall.json" "$TMP/signin.json"
aws secretsmanager put-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --secret-string "file://$TMP/merged.json" >/dev/null 2>"$TMP/aws.err" \
  || { rm -f "$TMP/merged.json"; die "PutSecretValue was refused ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1))"; }
rm -f "$TMP/merged.json"
pass "the \"wall\" field was written to $SECRET_ID (the smoke user's fields kept); the next staging deploy's check 8 runs the walls"
