#!/usr/bin/env bash
# STAGING-SYSTEM-POOL (Lead 2's ruling on #6529, option A): staging's three content staff (IJ-4's author, reviewer
# and approver; STAGING-PRODUCTION-READY, founder D1 "My address + role", 17 Dec, the tech lead, Lead 8 on #7522: each
# on a plus-alias +author, +reviewer, +approver of the address in the staging Owner's secret, xr/staging/SMOKE_STAFF_TOTP,
# read inside the run and masked at once; an example.com address is refused; their names are their role words), made by a job in tools/staging-wall-user.sh's pattern, with no email and no hand step. Run by
# .github/workflows/staging-content-staff.yml (proposed in product/screens/STAGING-SYSTEM-POOL/, a gate file the founder
# merges) under the staging deploy role (OIDC, main only); staging only. Steps:
#   1. reads the Owner's address (SmokeStaffRead) and xr/staging/CONTENT_STAFF (made by hand as {}: the founder's step):
#      {"<alias>": {"password", "totpKey"}} for each person made so far (earlier Sample example.com entries are left as
#      they are, unread). The stack's own-staff pool and its App client come from the stack and the service's task
#      definition (never from this script's settings), which must sign our staff in with that pool
#      (PLATFORM_SYSTEM_IDENTITY=cognito: the stack deployed). When all three are in the secret, sign in (password, then
#      authenticator code) and GET /api/system/me answers 200 with their content role, it stops: a rerun changes nothing.
#      A real run then proves it may write the secret (the same value written back) before it changes anything;
#   2. (not dry) each person not in the secret: their user in the OWN-STAFF pool (AdminCreateUser, email suppressed; or
#      the user an earlier run left with no authenticator), a new password (AdminSetUserPassword, Permanent), the
#      authenticator set up on Cognito's own MFA_SETUP challenge (AssociateSoftwareToken, VerifySoftwareToken with a code
#      made from the key Cognito gave), and that person written into the secret at once (the key exists only now; as
#      the wall job's break B1). A user with an authenticator this job does not know is refused (the tech lead resets it);
#   3. runs tools/staging-content-staff.ts --in-task in one task of the service's own task definition (ResetRun, as the
#      staging reset): their plat_system_staff rows, linked to their pool users by `sub`, and their content-role grants
#      (--dry-run when CONTENT_DRY_RUN is 1: it reads only), and prints that task's log (emails and counts only);
#   4. (not dry) a fresh sign-in each (a code of a later 30-second step) and GET /api/system/me: 200, their content role.
# Settings (environment): STAGING_URL (required), SMOKE_INSECURE=1 (no-domain staging's self-signed certificate),
# CONTENT_DRY_RUN (1, the default, or 0), CONTENT_POLL_SECONDS (default 10). Prints no password, key, code, session,
# token, sub or address (generated values and the aliases are masked in GitHub's log first; lines name +author,
# +reviewer, +approver; the AWS CLI reads them from files, never the command
# line). Exit 0 done or nothing to do, 1 a failure, 2 a usage error, 3 this job could not start or read the task.
# Grants (deploy/cdk/lib/deploy-access.ts): SmokeStaffRead, StackRead, TaskDefinitionRead, ResetRun, MigrationRoles, MigrationRun,
# ResetLogRead, ContentStaffPool (staging's own-staff pool only, by its tags), ContentStaffSecret. Needs aws, curl, jq,
# openssl; bash 3.2 compatible. Never calls a model; US$0.
set -uo pipefail
BASE="${STAGING_URL:-}"; BASE="${BASE%/}"
[ -n "$BASE" ] || { echo "STAGING_URL is required" >&2; exit 2; }
DRY="${CONTENT_DRY_RUN:-1}"; case "$DRY" in 0|1) ;; *) echo "CONTENT_DRY_RUN must be 1 or 0" >&2; exit 2;; esac
POLL="${CONTENT_POLL_SECONDS:-10}"
STACK="xr-staging"
FAMILY="xrstagingAppTask7031B6E4"            # deploy-access.ts STAGING_SERVICE_FAMILY (ResetRun)
SECRET_ID="xr/staging/CONTENT_STAFF"         # deploy-access.ts CONTENT_STAFF_SECRET_ID (ContentStaffSecret)
LOGS="/xr/staging/app"
OWNER_SECRET_ID="xr/staging/SMOKE_STAFF_TOTP"   # deploy-access.ts SMOKE_STAFF_SECRET_ID (SmokeStaffRead): the base address
# suffix=role; tools/staging-content-staff.ts CONTENT_STAFF (tests/check_staging_content_staff_job.ts holds the two equal)
PEOPLE="author=platform-content-author reviewer=platform-content-reviewer approver=platform-content-approver"
export AWS_REGION=ca-central-1 AWS_DEFAULT_REGION=ca-central-1 AWS_PAGER=""
INSECURE=(); [ "${SMOKE_INSECURE:-}" = 1 ] && INSECURE=(-k)
umask 077; TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass() { echo "PASS  content staff: $*"; }
info() { echo "INFO  content staff: $*"; }
die() { echo "FAIL  content staff: $*"; exit "${2:-1}"; }
mask() { [ "${GITHUB_ACTIONS:-}" = true ] && echo "::add-mask::$1"; return 0; }
awserr() { grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" 2>/dev/null | head -1; }
get() { curl -sS ${INSECURE[@]+"${INSECURE[@]}"} -o "$2" -w '%{http_code}' --max-time 20 "${@:3}" "$1" 2>"$TMP/curl.err" || true; }
command -v jq >/dev/null && command -v aws >/dev/null && command -v openssl >/dev/null || die "aws, jq and openssl are needed" 3

# the same RFC 6238 helpers as tools/staging-wall-user.sh (tests/check_staging_content_staff_job.ts checks them against
# the app's own totp())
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
# a code of a 30-second step later than the last one this job used (Cognito takes a code once), with 3 seconds left in it
code_of() {
  local now last; now=$(date +%s); last=$(cat "$TMP/last.step" 2>/dev/null || echo -1)
  while [ $((now / 30)) -le "$last" ] || [ $((now % 30)) -ge 27 ]; do sleep 1; now=$(date +%s); done
  echo $((now / 30)) >"$TMP/last.step"
  totp "$1" $((now / 30))
}
# Secret values (password, temporary password, code, key) reach jq through its environment ($ENV.XR_*), never as an
# argument: a command line is readable by every process on the runner (ps, /proc), an environment only by its owner.
cog() { aws cognito-idp "$1" --region ca-central-1 --cli-input-json "file://$2" --output json 2>"$TMP/aws.err"; }

# sign_in <email> <password> <base32 key> <out bearer file>: Cognito's own two steps (AdminInitiateAuth, then the
# authenticator code); prints ok, or what stopped it. Cognito takes each code once: a code of a step an earlier run
# used a moment ago is refused, so a refused code is tried once more on the next step (a fresh password step first).
sign_in() {
  local r; r=$(sign_in_once "$@")
  case "$r" in "authenticator code refused (CodeMismatchException)"|"authenticator code refused (ExpiredCodeException)") r=$(sign_in_once "$@") ;; esac
  echo "$r"
}
sign_in_once() {
  local hex code
  XR_W="$2" jq -nc --arg p "$POOL" --arg c "$CLIENT" --arg u "$1" '{UserPoolId: $p, ClientId: $c, AuthFlow: "ADMIN_USER_PASSWORD_AUTH", AuthParameters: {USERNAME: $u, PASSWORD: $ENV.XR_W}}' >"$TMP/ia.json"
  cog admin-initiate-auth "$TMP/ia.json" >"$TMP/ia.out"; local rc=$?; rm -f "$TMP/ia.json"
  [ "$rc" = 0 ] || { rm -f "$TMP/ia.out"; echo "password refused $(awserr)"; return; }
  [ "$(jq -r '.ChallengeName // empty' "$TMP/ia.out")" = SOFTWARE_TOKEN_MFA ] || { echo "Cognito asked for $(jq -r '.ChallengeName // "no second step"' "$TMP/ia.out"), not the authenticator code"; rm -f "$TMP/ia.out"; return; }
  hex=$(b32hex "$3") && [ -n "$hex" ] || { rm -f "$TMP/ia.out"; echo "its totpKey is not a base32 key"; return; }
  code=$(code_of "$hex"); hex=""
  XR_K="$code" jq -c --arg p "$POOL" --arg c "$CLIENT" --arg u "$1" '{UserPoolId: $p, ClientId: $c, ChallengeName: "SOFTWARE_TOKEN_MFA", Session: .Session, ChallengeResponses: {USERNAME: $u, SOFTWARE_TOKEN_MFA_CODE: $ENV.XR_K}}' "$TMP/ia.out" >"$TMP/rc.json"; rm -f "$TMP/ia.out"; code=""
  cog admin-respond-to-auth-challenge "$TMP/rc.json" >"$TMP/rc.out"; rc=$?; rm -f "$TMP/rc.json"
  [ "$rc" = 0 ] && [ -n "$(jq -r '.AuthenticationResult.AccessToken // empty' "$TMP/rc.out")" ] || { rm -f "$TMP/rc.out"; echo "authenticator code refused $(awserr)"; return; }
  printf 'authorization: Bearer %s\n' "$(jq -r '.AuthenticationResult.AccessToken' "$TMP/rc.out")" >"$4"; rm -f "$TMP/rc.out"
  echo ok
}
# me <bearer file> <role>: GET /api/system/me with the pool's token: "ok" when it holds exactly that one role (break M1),
# or what it answered
me() {
  local c; c=$(get "$BASE/api/system/me" "$TMP/me.json" -H @"$1"); rm -f "$1"
  if [ "$c" = 200 ] && jq -e --arg r "$2" '[.roles[]? | if type == "object" then .code else . end] == [$r]' "$TMP/me.json" >/dev/null 2>&1; then rm -f "$TMP/me.json"; echo ok; return; fi
  echo "GET /api/system/me answered $c$(jq -r '(.code // empty) | " " + .' "$TMP/me.json" 2>/dev/null)"; rm -f "$TMP/me.json"
}
# The secret read with its version ($TMP/cur.json), and put_checked as the wall job's (a later write is never undone; an
# overwritten concurrent one is put back): 0 written, 1 refused, 2 put back, 3 a later write landed
read_secret() {
  aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --output json 2>"$TMP/aws.err" >"$TMP/sv.json" || { rm -f "$TMP/sv.json"; return 1; }
  jq -j '.SecretString' "$TMP/sv.json" >"$TMP/cur.json"; jq -r '.VersionId' "$TMP/sv.json"; rm -f "$TMP/sv.json"
}
put_checked() {
  local mine cur prev
  mine=$(aws secretsmanager put-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --secret-string "file://$1" --query VersionId --output text 2>"$TMP/aws.err") || return 1
  cur=$(aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --query VersionId --output text 2>/dev/null)
  [ -n "$mine" ] && [ "$cur" = "$mine" ] || return 3
  prev=$(aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --version-stage AWSPREVIOUS --output json 2>/dev/null | tee "$TMP/prev.json" | jq -r '.VersionId // empty')
  [ "$prev" = "$mine" ] && { rm -f "$TMP/prev.json"; return 3; }
  if [ -n "$prev" ] && [ "$prev" != "$2" ]; then
    jq -j '.SecretString' "$TMP/prev.json" >"$TMP/back.json"; rm -f "$TMP/prev.json"
    aws secretsmanager put-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --secret-string "file://$TMP/back.json" >/dev/null 2>&1; rm -f "$TMP/back.json"
    return 2
  fi
  rm -f "$TMP/prev.json"; return 0
}
# save <email> <object file>: that person merged into the secret (never over one already there), tried three times
save() {
  local try v
  for try in 1 2 3; do
    if v=$(read_secret) && jq -ce --arg e "$1" --slurpfile w "$2" 'select(type == "object" and (has($e) | not)) | . + {($e): $w[0]}' "$TMP/cur.json" >"$TMP/merged.json" \
      && put_checked "$TMP/merged.json" "$v"; then rm -f "$TMP/cur.json" "$TMP/merged.json"; return 0; fi
    rm -f "$TMP/cur.json" "$TMP/merged.json"
    [ "$try" = 3 ] || sleep 5
  done
  return 1
}

# 0. the base address: the staging Owner's, its +tag dropped (masked at once, with every alias; never printed)
aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$OWNER_SECRET_ID" --query SecretString --output text >"$TMP/owner.json" 2>"$TMP/aws.err" \
  || die "$OWNER_SECRET_ID could not be read ($(awserr)); the content staff's aliases come from its address. Nothing was changed"
top=$(jq -r '.email // empty | strings | ascii_downcase' "$TMP/owner.json" 2>/dev/null); rm -f "$TMP/owner.json"
# one line of address characters only, checked before anything is masked (a mask prints its value's lines; the wall
# job's break S1)
case "$top" in *[!a-z0-9._%+@-]*|"") die "the Owner's email in $OWNER_SECRET_ID is not one plain address; nothing was changed";; esac
local_part=${top%%@*}; local_part=${local_part%%+*}; domain=${top#*@}
mask "$top"   # the address and each alias are masked; never a part alone (a short part would blank the log)
printf '%s' "$local_part" | grep -qE '^[a-z0-9._%-]{1,64}$' && printf '%s' "$domain" | grep -qE '^[a-z0-9-]+(\.[a-z0-9-]+)+$' || die "the Owner's email in $OWNER_SECRET_ID is not one plain address; nothing was changed"
case "$domain" in example.com|*.example.com) die "the Owner's email in $OWNER_SECRET_ID is a Sample example.com address: D1 needs the founder's own address there (the tech lead); nothing was changed";; esac
alias_of() { printf '%s+%s@%s' "$local_part" "$1" "$domain"; }
who() { local l=${1%%@*}; printf '+%s' "${l##*+}"; }   # +author, +reviewer, +approver: the only name a line gives
for p in $PEOPLE; do mask "$(alias_of "${p%%=*}")"; done

# 1. the secret, the stack's own-staff pool and client, and who already signs in
ver=$(read_secret) && [ -n "$ver" ] || die "$SECRET_ID could not be read ($(awserr)); is it made (the founder's step) and ContentStaffSecret deployed? Nothing was changed"
secret=$(cat "$TMP/cur.json"); rm -f "$TMP/cur.json"
emails=""; for p in $PEOPLE; do emails="$emails $(alias_of "${p%%=*}")"; done
# an entry is one of the aliases, or an earlier run's Sample example.com person (left as it is, unread)
printf '%s' "$secret" | jq -e --arg es "$emails" '($es | split(" ") | map(select(. != ""))) as $ok | type == "object" and all(to_entries[]; ((.key | IN($ok[])) or (.key | test("@expatready\\.example\\.com$"))) and (.value | type == "object" and (.password | type) == "string" and (.totpKey | type) == "string"))' >/dev/null 2>&1 \
  || { secret=""; die "$SECRET_ID is not {} or {\"<+author, +reviewer or +approver alias>\": {password, totpKey}}; nothing was changed (the tech lead decides)"; }
res=$(aws cloudformation list-stack-resources --stack-name "$STACK" --output text \
  --query "StackResourceSummaries[?ResourceType=='AWS::ECS::Cluster' || ResourceType=='AWS::ECS::TaskDefinition' || ResourceType=='AWS::Cognito::UserPool'].[ResourceType,LogicalResourceId,PhysicalResourceId]") || die "the stack $STACK could not be read" 3
cluster=$(printf '%s\n' "$res" | awk '$1=="AWS::ECS::Cluster"{print $3}')
td=$(printf '%s\n' "$res" | awk '$1=="AWS::ECS::TaskDefinition" && $2 ~ /^AppTask[0-9A-F]{8}$/ {print $3}')
POOL=$(printf '%s\n' "$res" | awk '$1=="AWS::Cognito::UserPool" && $2 ~ /^AppPoolownstaff[0-9A-F]{8}$/ {print $3}')
[ "$(printf '%s' "$cluster" | grep -c .)" = 1 ] || die "$STACK: expected one cluster" 3
[ "$(printf '%s' "$td" | grep -c .)" = 1 ] || die "$STACK: expected one service task definition (AppTask…)" 3
[ "$(printf '%s' "$POOL" | grep -c .)" = 1 ] && printf '%s' "$POOL" | grep -qE '^ca-central-1_[A-Za-z0-9]{1,40}$' || die "$STACK: expected one own-staff user pool (AppPoolownstaff…) in ca-central-1" 3
aws ecs describe-task-definition --task-definition "$td" --query taskDefinition >"$TMP/td.json" || die "the service's task definition could not be read" 3
[ "$(jq -r .family "$TMP/td.json")" = "$FAMILY" ] || die "the service's family is not $FAMILY (ResetRun names $FAMILY only)" 3
name=$(jq -r '.containerDefinitions | if length == 1 then .[0].name else empty end' "$TMP/td.json")
[ -n "$name" ] || die "the service's task definition does not hold exactly one container" 3
envv() { jq -r --arg n "$1" '.containerDefinitions[0].environment[]? | select(.name == $n) | .value' "$TMP/td.json"; }
[ "$(envv PLATFORM_SYSTEM_IDENTITY)" = cognito ] && [ "$(envv PLATFORM_SYSTEM_COGNITO_USER_POOL_ID)" = "$POOL" ] \
  || die "the service does not sign our own staff in with the stack's own-staff pool (PLATFORM_SYSTEM_IDENTITY=cognito and its pool): deploy the stack with STAGING-SYSTEM-POOL first; nothing was changed"
CLIENT=$(envv PLATFORM_SYSTEM_COGNITO_CLIENT_ID)
printf '%s' "$CLIENT" | grep -qE '^[A-Za-z0-9]{1,128}$' || die "the service's PLATFORM_SYSTEM_COGNITO_CLIENT_ID is not a client id" 3
info "the stack's own-staff pool and its App client are the service's (PLATFORM_SYSTEM_IDENTITY=cognito)$( [ "$DRY" = 1 ] && printf '; dry run')"

ready=0; todo=""
for p in $PEOPLE; do
  e=$(alias_of "${p%%=*}"); role=${p#*=}; w=$(who "$e")
  if printf '%s' "$secret" | jq -e --arg e "$e" 'has($e)' >/dev/null; then
    pw=$(printf '%s' "$secret" | jq -r --arg e "$e" '.[$e].password'); k=$(printf '%s' "$secret" | jq -r --arg e "$e" '.[$e].totpKey')
    got=$(sign_in "$e" "$pw" "$k" "$TMP/b.h"); pw=""; k=""
    [ "$got" = ok ] || { secret=""; die "$w is in $SECRET_ID but does not sign in ($got); nothing was changed. If a run just stopped, wait 30 seconds and run again; otherwise the tech lead decides (never overwritten by this job)"; }
    m=$(me "$TMP/b.h" "$role")
    if [ "$m" = ok ]; then ready=$((ready + 1)); else info "$w signs in at Cognito, but $m"; fi
  else todo="$todo $e"
  fi
done
if [ "$ready" = 3 ]; then secret=""; pass "all three in $SECRET_ID sign in (password, then authenticator code) and GET /api/system/me answers 200 with their content role; nothing changed"; exit 0; fi
for e in $todo; do
  w=$(who "$e")
  jq -nc --arg p "$POOL" --arg u "$e" '{UserPoolId: $p, Username: $u}' >"$TMP/gu.json"
  if cog admin-get-user "$TMP/gu.json" >"$TMP/gu.out"; then
    [ "$(jq '[.UserMFASettingList[]?] | length' "$TMP/gu.out")" = 0 ] || { secret=""; die "$w is in the own-staff pool with an authenticator this job does not know, and not in $SECRET_ID; nothing was changed (the tech lead resets its two-step or removes the user)"; }
    info "$w is in the own-staff pool with no authenticator yet (an earlier run stopped): it is finished, not made again"
  else
    grep -q UserNotFoundException "$TMP/aws.err" || { secret=""; die "AdminGetUser was refused for $w ($(awserr)); is ContentStaffPool deployed? Nothing was changed"; }
    info "$w is not in the own-staff pool yet"
  fi
  rm -f "$TMP/gu.json" "$TMP/gu.out"
done
# a real run proves it may write the secret before it changes anything (the wall job's break B1)
if [ "$DRY" = 0 ]; then
  printf '%s' "$secret" >"$TMP/same.json"; put_checked "$TMP/same.json" "$ver"; pc=$?; rm -f "$TMP/same.json"
  [ "$pc" = 1 ] && { secret=""; die "PutSecretValue was refused before any change ($(awserr)); is ContentStaffSecret deployed?"; }
  [ "$pc" = 0 ] || { secret=""; die "another write reached $SECRET_ID during this run's check; nothing else changed: run again"; }
fi
secret=""

# 2. each person not in the secret: pool user, password, authenticator; saved at once
if [ "$DRY" = 0 ]; then for e in $todo; do
  w=$(who "$e")
  jq -nc --arg p "$POOL" --arg u "$e" '{UserPoolId: $p, Username: $u}' >"$TMP/gu.json"
  if ! cog admin-get-user "$TMP/gu.json" >/dev/null; then
    tmp="T-$(openssl rand -base64 18 | tr '+/' '-_' | tr -d '=\n')-a1A"
    XR_T="$tmp" jq -nc --arg p "$POOL" --arg u "$e" '{UserPoolId: $p, Username: $u, TemporaryPassword: $ENV.XR_T, MessageAction: "SUPPRESS", UserAttributes: [{Name: "email", Value: $u}, {Name: "email_verified", Value: "true"}]}' >"$TMP/cu.json"; tmp=""
    cog admin-create-user "$TMP/cu.json" >/dev/null || { rm -f "$TMP/cu.json" "$TMP/gu.json"; die "AdminCreateUser was refused for $w ($(awserr))"; }
    rm -f "$TMP/cu.json"; pass "$w was added to the own-staff pool (no email: suppressed)"
  fi
  rm -f "$TMP/gu.json"
  password="Content-$(openssl rand -base64 18 | tr '+/' '-_' | tr -d '=\n')-a1A"; mask "$password"
  XR_W="$password" jq -nc --arg p "$POOL" --arg u "$e" '{UserPoolId: $p, Username: $u, Password: $ENV.XR_W, Permanent: true}' >"$TMP/sp.json"
  cog admin-set-user-password "$TMP/sp.json" >/dev/null || { rm -f "$TMP/sp.json"; die "AdminSetUserPassword was refused for $w ($(awserr))"; }
  rm -f "$TMP/sp.json"
  XR_W="$password" jq -nc --arg p "$POOL" --arg c "$CLIENT" --arg u "$e" '{UserPoolId: $p, ClientId: $c, AuthFlow: "ADMIN_USER_PASSWORD_AUTH", AuthParameters: {USERNAME: $u, PASSWORD: $ENV.XR_W}}' >"$TMP/ia.json"
  cog admin-initiate-auth "$TMP/ia.json" >"$TMP/ia.out" || { rm -f "$TMP/ia.json" "$TMP/ia.out"; die "AdminInitiateAuth was refused for $w ($(awserr)); it has a password and no authenticator: a rerun finishes it"; }
  rm -f "$TMP/ia.json"
  [ "$(jq -r '.ChallengeName // empty' "$TMP/ia.out")" = MFA_SETUP ] || { rm -f "$TMP/ia.out"; die "Cognito did not ask $w to set up its authenticator (MFA_SETUP); is two-step required on the own-staff pool?"; }
  jq -c '{Session: .Session}' "$TMP/ia.out" >"$TMP/as.json"
  aws cognito-idp associate-software-token --region ca-central-1 --cli-input-json "file://$TMP/as.json" --output json >"$TMP/as.out" 2>"$TMP/aws.err" || { rm -f "$TMP/as.json" "$TMP/as.out" "$TMP/ia.out"; die "AssociateSoftwareToken failed for $w ($(awserr)); a rerun finishes it"; }
  rm -f "$TMP/as.json"
  key32=$(jq -r '.SecretCode // empty' "$TMP/as.out"); mask "$key32"
  hex=$(b32hex "$key32") && [ -n "$hex" ] || { rm -f "$TMP/as.out" "$TMP/ia.out"; die "Cognito's authenticator key for $w is not base32"; }
  code=$(code_of "$hex"); hex=""
  XR_K="$code" jq -c '{Session: .Session, UserCode: $ENV.XR_K, FriendlyDeviceName: "staging-content-staff job"}' "$TMP/as.out" >"$TMP/vs.json"; rm -f "$TMP/as.out"; code=""
  aws cognito-idp verify-software-token --region ca-central-1 --cli-input-json "file://$TMP/vs.json" --output json >"$TMP/vs.out" 2>"$TMP/aws.err"; rc=$?; rm -f "$TMP/vs.json"
  [ "$rc" = 0 ] && [ "$(jq -r '.Status // empty' "$TMP/vs.out")" = SUCCESS ] || { rm -f "$TMP/vs.out" "$TMP/ia.out"; die "VerifySoftwareToken did not accept the code for $w ($(awserr)); a rerun finishes it"; }
  jq -c --arg p "$POOL" --arg c "$CLIENT" --arg u "$e" '{UserPoolId: $p, ClientId: $c, ChallengeName: "MFA_SETUP", Session: .Session, ChallengeResponses: {USERNAME: $u}}' "$TMP/vs.out" >"$TMP/rc.json"; rm -f "$TMP/vs.out" "$TMP/ia.out"
  cog admin-respond-to-auth-challenge "$TMP/rc.json" >"$TMP/rc.out"; rc=$?; rm -f "$TMP/rc.json"
  [ "$rc" = 0 ] && [ -n "$(jq -r '.AuthenticationResult.AccessToken // empty' "$TMP/rc.out")" ] || { rm -f "$TMP/rc.out"; key32=""; password=""; die "Cognito did not finish $w's authenticator set-up ($(awserr)): the tech lead resets its two-step"; }
  rm -f "$TMP/rc.out"
  XR_W="$password" XR_K="$key32" jq -nc '{password: $ENV.XR_W, totpKey: $ENV.XR_K}' >"$TMP/person.json"; password=""; key32=""
  save "$e" "$TMP/person.json" || { rm -f "$TMP/person.json"; die "$w could not be written into $SECRET_ID (written there meanwhile, or refused 3 times); its authenticator key is lost with this run: the tech lead resets its two-step"; }
  rm -f "$TMP/person.json"
  pass "$w: a password and its authenticator were set up on Cognito's own challenge, and written into $SECRET_ID"
done; fi

# 3. their rows, in one task of the service's own task definition
staff=""
for p in $PEOPLE; do
  e=$(alias_of "${p%%=*}"); w=$(who "$e"); jq -nc --arg p "$POOL" --arg u "$e" '{UserPoolId: $p, Username: $u}' >"$TMP/gu.json"
  sub=""; if cog admin-get-user "$TMP/gu.json" >"$TMP/gu.out"; then sub=$(jq -r '.UserAttributes[]? | select(.Name == "sub") | .Value' "$TMP/gu.out"); fi
  rm -f "$TMP/gu.json" "$TMP/gu.out"
  [ -n "$sub" ] || [ "$DRY" = 1 ] || die "$w has no user in the own-staff pool after step 2"
  mask "$sub"; staff="$staff${staff:+,}$e=$sub"
done
sg=$(aws cloudformation describe-stacks --stack-name "$STACK" --output text --query "Stacks[0].Outputs[?starts_with(OutputKey,'AppMigrateSecurityGroup')].OutputValue")
subnets=$(aws cloudformation describe-stacks --stack-name "$STACK" --output text --query "Stacks[0].Outputs[?starts_with(OutputKey,'AppAppSubnets')].OutputValue")
[ -n "$sg" ] && [ -n "$subnets" ] || die "$STACK: no migration security group or app subnets in its outputs" 3
cmd=$(jq -nc --arg p "$POOL" --arg s "$staff" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/staging-content-staff.ts","--in-task","--expect-pool",$p,"--staff",$s] + (if $dry == 1 then ["--dry-run"] else [] end)')
staff=""
jq -nc --arg n "$name" --argjson c "$cmd" '{containerOverrides: [{name: $n, command: $c}]}' >"$TMP/overrides.json"
task=$(aws ecs run-task --cluster "$cluster" --task-definition "$td" --launch-type FARGATE --count 1 --started-by "content-staff-${GITHUB_RUN_ID:-local}" \
  --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$sg],assignPublicIp=DISABLED}" --overrides "file://$TMP/overrides.json" --query 'tasks[0].taskArn' --output text)
rm -f "$TMP/overrides.json"
[ -n "$task" ] && [ "$task" != None ] || die "the content-staff task did not start" 3
status=""; fails=0
for _ in $(seq 1 90); do
  if status=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0].lastStatus' --output text); then fails=0
  else fails=$((fails + 1)); status=""; [ "$fails" -lt 3 ] || die "cannot read the task (3 failed polls in a row)" 3; fi
  [ "$status" = STOPPED ] && break
  sleep "$POLL"
done
[ "$status" = STOPPED ] || die "the task still runs after 15 minutes; watch it in the ECS console" 3
code=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --output text --query 'tasks[0].containers[0].exitCode')
stream="studio/$name/${task##*/}"
echo "----- the task's log ($LOGS, $stream) -----"
got=0
for attempt in 1 2 3 4 5 6; do
  aws logs get-log-events --log-group-name "$LOGS" --log-stream-name "$stream" --start-from-head >"$TMP/ev.json" 2>"$TMP/err" || { sleep 10; continue; }
  [ "$(jq '.events | length' "$TMP/ev.json")" -gt 0 ] && { jq -r '.events[].message' "$TMP/ev.json"; got=1; break; }
  sleep 10
done
[ "$got" = 1 ] || echo "(no log lines could be read from $LOGS $stream)"
echo "----- end of the task's log -----"
case "$code" in
  0) [ "$DRY" = 1 ] && { pass "DRY RUN: nothing refused. A real run (dry_run false) would: make each missing person's user in the own-staff pool (no email), set its password and authenticator on Cognito's own challenge, write it into $SECRET_ID, link their rows and content roles in this task, and prove each signs in and reads GET /api/system/me. Nothing was written."; exit 0; }
     pass "their rows are linked to their pool users and hold their content roles";;
  2) die "the content-staff task refused (exit 2; its words above). $( [ "$DRY" = 1 ] && echo 'Nothing was written (dry run).' || echo 'No row was written; the secret keeps the people made.')";;
  *) die "the content-staff task failed (exit ${code:-none}; its log above)";;
esac

# 4. a fresh sign-in each, and our staff's own read
ok=0
for p in $PEOPLE; do
  e=$(alias_of "${p%%=*}"); role=${p#*=}; w=$(who "$e")
  read_secret >/dev/null || die "$SECRET_ID could not be read again ($(awserr))"
  pw=$(jq -r --arg e "$e" '.[$e].password // empty' "$TMP/cur.json"); k=$(jq -r --arg e "$e" '.[$e].totpKey // empty' "$TMP/cur.json"); rm -f "$TMP/cur.json"
  got=$(sign_in "$e" "$pw" "$k" "$TMP/b.h"); pw=""; k=""
  [ "$got" = ok ] || die "$w: the fresh sign-in did not pass ($got); it is saved: a rerun reports its state"
  m=$(me "$TMP/b.h" "$role")
  [ "$m" = ok ] || die "$w signs in at Cognito, but $m: the guard refuses the session (EMAIL_DOMAIN_NOT_APPROVED: the aliases' domain is not on staff.approved_email_domains, a Platform Owner's setting; the tech lead decides)"
  ok=$((ok + 1))
done
pass "all $ok signed in afresh (password, then a code of a later step) and GET /api/system/me answered 200 with their content role"
