#!/usr/bin/env bash
# STAGING-PRODUCTION-READY (R1.1; founder D1 and D3 in the desk's question widget, 17 Dec: "My address + role",
# "Film 1's fictional names"; P-1045: staging looks like the real product). Staging's firm people are Film 1's own people
# (the Film 1 copy's firm file, samples/firms.json, the seed's rows), each signing in on a plus-alias of the address the
# staging Owner's secret already uses. It replaces this job's earlier kinds "wall" (STAGING-SEED part 2, Lead 6 on #6466)
# and "leaver" (R15-C4, Lead 4 on #6509) and SE-4b's "estate" (#6939, closed by Lead 8, 17 Dec: its shared steps and review
# findings are reused here). Run by .github/workflows/staging-wall-user.yml (kind "people") under the staging deploy role
# (OIDC, main only); staging only. The people, in this order (tools/staging-member.ts STAGING_PEOPLE; the test holds the
# two equal):
#   owner        user-R of sample-firm (the Film 1 Owner)          → the secret's top level (the smoke user's own keys)
#   caseofficer  user-O of sample-firm (the Film 1 Case officer)   → the secret's "leaver" (the walk's deactivation step)
#   firm2        user-S of sample-solo (the Film 1 second firm)    → the secret's "wall" (deploy-smoke check 8)
# The base address is read from xr/staging/SMOKE_STAFF_TOTP's top-level email inside the run (its +tag dropped; masked
# in GitHub's log at once with every alias; never written in git, a PR or a log line). An example.com base is refused.
# For each person:
#   1. done already: the field holds the alias and signs in (password, then authenticator code), GET me names the
#      person's firm and Film 1 actor: nothing is made (its pending terms only counted, Lead 7 on #6561);
#   2. staged earlier ({"people": {"<suffix>": {...}}}, a run that stopped after the authenticator): signed in and checked,
#      then promoted (step 5);
#   3. made: one task in a copy of the service's task definition (family xr-staging-wall-owner, the WallOwnerRun grant):
#      tools/staging-member.ts --attach-in-task --firm <key> --actor <id> --email <alias> (exit 0 bound, 4 bound earlier,
#      2 refused, 3 missing on staging; --dry-run on a dry run, which then goes on to the next person and writes nothing);
#      a new password (AdminSetUserPassword, Permanent, from a file); the authenticator set up through our own doors with
#      the key our door shows; staged into the secret at once (break B1: the key exists only now); a fresh sign-in, its
#      pending terms accepted through our own me/terms routes (Sample acceptances, "Unconfirmed: no counsel") and GET me
#      checked (firm and Film 1 actor);
#   5. promoted: the field replaced by the new person in one checked write (put_checked; a write that lands meanwhile is
#      put back or left, never undone), the person it replaces kept under {"retired": {"<suffix>": {...}}} until step 6;
#   6. the person replaced deactivated (owner, caseofficer): both signed in through our doors for their staff ids, then
#      tools/staging-member.ts --retire-in-task --by <the Film 1 Owner> (the app's own deactivation: sessions end, one
#      audit line); exit 0 or 4 removes "retired".<suffix>. The old wall (sample-demo's only Owner: the app refuses to
#      deactivate an only Owner, and this role holds no AdminDisableUser) is dropped from the secret with a WARN.
# A run that stops leaves every field the walks read signing in: a field is replaced only by a person who has just signed
# in. A rerun finishes what is left. Settings (environment): STAGING_URL (required), SMOKE_INSECURE=1 (no-domain staging's
# self-signed certificate), WALL_DRY_RUN (1, the default, or 0), WALL_KIND (people, the default and only kind),
# WALL_POLL_SECONDS (default 10). WALL_FIRM and WALL_EMAIL are refused. Prints no password, key, code, token, address or
# value of the secret. Exit 0 done or nothing to do, 1 a failure, 2 a usage error, 3 a Film 1 person is missing on staging.
# bash 3.2 compatible. Needs aws, curl, jq, openssl. Never calls a model; US$0.
set -uo pipefail
BASE="${STAGING_URL:-}"; BASE="${BASE%/}"
[ -n "$BASE" ] || { echo "STAGING_URL is required" >&2; exit 2; }
DRY="${WALL_DRY_RUN:-1}"; case "$DRY" in 0|1) ;; *) echo "WALL_DRY_RUN must be 1 or 0" >&2; exit 2;; esac
KIND="${WALL_KIND:-people}"
[ "$KIND" = people ] || { echo "WALL_KIND must be people (the wall and leaver kinds are retired: STAGING-PRODUCTION-READY)" >&2; exit 2; }
[ -z "${WALL_FIRM:-}" ] && [ -z "${WALL_EMAIL:-}" ] || { echo "WALL_FIRM and WALL_EMAIL are not taken: the firms and people are Film 1's (tools/staging-member.ts STAGING_PEOPLE) and each address is a plus-alias of the Owner's" >&2; exit 2; }
POLL="${WALL_POLL_SECONDS:-10}"
# suffix firm actor field ("-" = the top level); tools/staging-member.ts STAGING_PEOPLE (tests/check_staging_wall_user_job.ts)
PEOPLE="owner:sample-firm:user-R:- caseofficer:sample-firm:user-O:leaver firm2:sample-solo:user-S:wall"
STACK="xr-staging"; FAMILY="xr-staging-wall-owner"   # deploy/cdk/lib/deploy-access.ts WALL_OWNER_FAMILY (the run grant)
SECRET_ID="xr/staging/SMOKE_STAFF_TOTP"              # deploy-access.ts SMOKE_STAFF_SECRET_ID (the read and write grants)
FIELD="people"; WHO="job"; FIRM=""; ACTOR=""
INSECURE=(); [ "${SMOKE_INSECURE:-}" = 1 ] && INSECURE=(-k)
umask 077; TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass() { echo "PASS  $FIELD: $*"; }
info() { echo "INFO  $FIELD: $*"; }
warn() { echo "WARN  $FIELD: $*"; }
die() { echo "FAIL  $FIELD: $*"; exit "${2:-1}"; }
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
# (Cognito takes a code once, per user: one step file per person, $WHO) and at least 3 seconds left in it. The last step is
# kept in a file: sign_in runs in $( ).
code_file() {
  local now last; now=$(date +%s); last=$(cat "$TMP/last.$WHO.step" 2>/dev/null || echo -1)
  while [ $((now / 30)) -le "$last" ] || [ $((now % 30)) -ge 27 ]; do sleep 1; now=$(date +%s); done
  echo $((now / 30)) >"$TMP/last.$WHO.step"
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
# terms_and_me <bearer file> <accept|list>: the pending terms accepted (accept: the making run only) or only counted
# (list: every rerun and every dry run; the tech lead, Lead 7 on #6561: a rerun changes nothing it did not create, and
# accepting terms later is a separate, named run). First GET /api/platform/me (open under the terms gate) must answer 200
# naming the person's firm $FIRM and, when $ACTOR is set, the Film 1 person $ACTOR (Copilot on #6561: the secret binds no
# firm, so nothing is accepted for another firm's credentials);
# prints "ok", "pending:<n>" or "fail:<what>"
terms_and_me() {
  local tc ids ac mc n fk ak
  mc=$(get "$BASE/api/platform/me" "$TMP/me.json" -H @"$1")
  fk=$(field firmKey "$TMP/me.json"); ak=$(field actorId "$TMP/me.json"); rm -f "$TMP/me.json"
  [ "$mc" = 200 ] || { echo "fail:GET me answered $mc"; return; }
  [ "$fk" = "$FIRM" ] || { echo "fail:the signed-in person is not on $FIRM (GET me names ${fk:-no firm}); nothing was accepted"; return; }
  [ -z "${ACTOR:-}" ] || [ "$ak" = "$ACTOR" ] || { echo "fail:the signed-in person is not the Film 1 person $ACTOR; nothing was accepted"; return; }
  tc=$(get "$BASE/api/platform/me/terms" "$TMP/terms.json" -H @"$1")
  ids=$(jq -c '[.pending[]?.id | strings]' "$TMP/terms.json" 2>/dev/null)
  [ "$tc" = 200 ] && [ -n "$ids" ] || { echo "fail:GET me/terms answered $tc"; return; }
  n=$(printf '%s' "$ids" | jq length)
  if [ "$n" != 0 ]; then
    [ "$2" = accept ] && [ "$DRY" = 0 ] || { echo "pending:$n"; return; }
    jq -nc --argjson v "$ids" '{versionIds: $v}' >"$TMP/accept.json"
    ac=$(get "$BASE/api/platform/me/terms/accept" "$TMP/accepted.json" -X POST -H 'content-type: application/json' -H @"$1" --data-binary @"$TMP/accept.json")
    [ "$ac" = 200 ] && [ "$(jq -r '.pending | length' "$TMP/accepted.json" 2>/dev/null)" = 0 ] || { echo "fail:POST me/terms/accept answered $ac"; return; }
    echo "INFO  $FIELD: its pending terms were accepted through our own me/terms routes ($n version(s))" >&2
  fi
  echo ok
}
# The secret read with its version: $TMP/cur.json (the value) and the echoed VersionId; put_checked <file> <version read>
# writes the file and keeps the version it made. If the current version is no longer that one, a later write replaced it:
# that write is left as it is (answers 3; review R4-I1: a later write is never undone). Else it reads AWSPREVIOUS: if
# that is not the version read, another write landed in between and was replaced by this one, so its value is put back at
# once (answers 2; Copilot on #6561: no stale write-back may delete a concurrent update). 0 written, 1 refused.
# Known limit: Secrets Manager has no compare-and-set, so two other writes inside the same second (one before the
# previous-version read, one before the put-back) could still be mistaken; a person editing by hand is the only other writer.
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
  [ "$prev" = "$mine" ] && { rm -f "$TMP/prev.json"; return 3; }   # ours is already the previous one: a later write landed (review round 5)
  if [ -n "$prev" ] && [ "$prev" != "$2" ]; then
    jq -j '.SecretString' "$TMP/prev.json" >"$TMP/back.json"; rm -f "$TMP/prev.json"
    aws secretsmanager put-secret-value --region ca-central-1 --secret-id "$SECRET_ID" --secret-string "file://$TMP/back.json" >/dev/null 2>&1; rm -f "$TMP/back.json"
    return 2
  fi
  rm -f "$TMP/prev.json"; return 0
}


# write_secret <jq program> [args...]: reads the secret, applies the program to it, refuses a result without the top-level
# {email, password, totpKey}, writes it with put_checked; three tries. 0 written, 1 not.
write_secret() {
  local try v prog="$1"; shift
  for try in 1 2 3; do
    if v=$(read_secret) && jq -ce "$@" "$prog | select((.email|type)==\"string\" and (.password|type)==\"string\" and (.totpKey|type)==\"string\")" "$TMP/cur.json" >"$TMP/next.json" 2>/dev/null \
      && put_checked "$TMP/next.json" "$v"; then rm -f "$TMP/cur.json" "$TMP/next.json"; return 0; fi
    rm -f "$TMP/cur.json" "$TMP/next.json"
    [ "$try" = 3 ] || sleep 5
  done
  return 1
}
# creds <jq path>: the {email, password} sign-in file and the hex key of the person at that path of $TMP/s.json
# (prints the hex key; empty when the entry is not {email, password, totpKey})
creds() {
  jq -ce "${1:-.} | select((.email|type)==\"string\" and (.password|type)==\"string\" and (.totpKey|type)==\"string\") | {email, password}" "$TMP/s.json" >"$TMP/c.json" 2>/dev/null || { rm -f "$TMP/c.json"; return 1; }
  b32hex "$(jq -r "$1.totpKey" "$TMP/s.json")"
}
# signs_in <jq path> <bearer out>: "code" when that entry signs in through both doors
signs_in() { local k; k=$(creds "$1") && [ -n "$k" ] || { echo "not-an-entry"; return; }; sign_in "$TMP/c.json" "$k" "$2"; rm -f "$TMP/c.json"; }
# staff_of <bearer file>: "<firm key> <staff id>" from GET me (then signed out)
staff_of() {
  local mc; mc=$(get "$BASE/api/platform/me" "$TMP/me2.json" -H @"$1"); sign_out "$1"
  [ "$mc" = 200 ] && printf '%s %s' "$(field firmKey "$TMP/me2.json")" "$(field staffId "$TMP/me2.json")"; rm -f "$TMP/me2.json"
}
TASK_READY=""
# Break B1: before its first task a real run proves it may write the secret (the same value written back: a new
# version, the content unchanged), so a missing SmokeStaffWrite stops it before anything changes; a rerun with nothing
# to do writes nothing at all.
prove_write() {
  local v pc
  v=$(read_secret) || die "$SECRET_ID could not be read again"
  put_checked "$TMP/cur.json" "$v"; pc=$?; rm -f "$TMP/cur.json"
  [ "$pc" = 1 ] && die "PutSecretValue was refused before any change ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1)); is the SmokeStaffWrite grant deployed?"
  [ "$pc" = 0 ] || die "another write reached $SECRET_ID during this run's check; nothing else changed: run again"
}
prepare_task() {
  [ -z "$TASK_READY" ] || return 0
  [ "$DRY" = 1 ] || prove_write
  local res td out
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
  COPY=$(aws ecs register-task-definition --cli-input-json "file://$TMP/copy.json" --query taskDefinition.taskDefinitionArn --output text) && [ -n "$COPY" ] || die "could not register the task definition copy under $FAMILY"
  info "task definition copy ${COPY##*/} registered (it stays registered: no grant narrower than every task definition may deregister it)"
  TASK_READY=yes
}
# run_task <tools/staging-member.ts arguments as a JSON array>: one task; sets $code (its exit) and $logs
run_task() {
  local cmd task status="" fails=0
  cmd=$(jq -nc --argjson a "$1" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/staging-member.ts"] + $a + (if $dry == 1 then ["--dry-run"] else [] end)')
  jq -nc --arg n "$name" --argjson c "$cmd" '{containerOverrides: [{name: $n, command: $c}]}' >"$TMP/overrides.json"
  task=$(aws ecs run-task --cluster "$cluster" --task-definition "$COPY" --launch-type FARGATE --count 1 --started-by "people-${GITHUB_RUN_ID:-local}" \
    --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$sg],assignPublicIp=DISABLED}" --overrides "file://$TMP/overrides.json" --query 'tasks[0].taskArn' --output text)
  rm -f "$TMP/overrides.json"
  [ "$task" != None ] || task=""
  [ -n "$task" ] || die "the staging-member task did not start"
  for _ in $(seq 1 90); do
    if status=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0].lastStatus' --output text); then fails=0
    else fails=$((fails + 1)); status=""; [ "$fails" -lt 3 ] || die "cannot read the task (3 failed polls in a row)"; fi
    [ "$status" = STOPPED ] && break
    sleep "$POLL"
  done
  [ "$status" = STOPPED ] || die "the task still runs after 15 minutes; watch it in the ECS console"
  code=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --output text --query 'tasks[0].containers[0].exitCode')
  logs="CloudWatch /xr/staging/app, stream studio/$name/${task##*/}"
}

# 0. the secret and the base address
read_secret >/dev/null || die "$SECRET_ID could not be read ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1)); nothing was changed"
mv "$TMP/cur.json" "$TMP/s.json"
jq -e '(.email | type) == "string" and (.password | type) == "string" and (.totpKey | type) == "string"' "$TMP/s.json" >/dev/null 2>&1 || die "$SECRET_ID is not the smoke user's object {email, password, totpKey}; nothing was changed"
top=$(jq -r '.email | ascii_downcase' "$TMP/s.json")
local_part=${top%%@*}; local_part=${local_part%%+*}; domain=${top#*@}
mask "$top"; mask "$local_part"
printf '%s' "$local_part" | grep -qE '^[a-z0-9._%-]{1,64}$' && printf '%s' "$domain" | grep -qE '^[a-z0-9-]+(\.[a-z0-9-]+)+$' || die "the Owner's email in $SECRET_ID is not one plain address; nothing was changed"
case "$domain" in example.com|*.example.com) die "the Owner's email in $SECRET_ID is a Sample example.com address: D1 needs the founder's own work address there (the tech lead); nothing was changed";; esac
alias_of() { printf '%s+%s@%s' "$local_part" "$1" "$domain"; }
for p in $PEOPLE; do mask "$(alias_of "${p%%:*}")"; done
info "the base address was read from $SECRET_ID (masked); each person signs in on its plus-alias"

OWNER_ID=""; failed=0
for p in $PEOPLE; do
  IFS=: read -r SFX FIRM ACTOR F <<<"$p"
  FIELD="$SFX"; WHO="$SFX"; A=$(alias_of "$SFX")
  [ "$F" = - ] && path="" || path=".$F"   # "" = the top level
  read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" || die "$SECRET_ID could not be read again"
  # 1. done already?
  if [ "$(jq -r "$path.email // empty | ascii_downcase" "$TMP/s.json")" = "$A" ]; then
    got=$(signs_in "$path" "$TMP/b.h")
    [ "$got" = code ] || { echo "FAIL  $SFX: the secret's ${F/-/top level} holds the Film 1 person, but it does not sign in (the password door: $got); nothing changed: the tech lead decides"; failed=1; [ "$SFX" = owner ] && exit 1; continue; }
    tm=$(terms_and_me "$TMP/b.h" list)
    if [ "$SFX" = owner ]; then OWNER_ID=$(staff_of "$TMP/b.h"); OWNER_ID=${OWNER_ID#* }; else sign_out "$TMP/b.h"; fi
    case "$tm" in ok) pass "$ACTOR of $FIRM is already this field's person and signs in";; pending:*) warn "$ACTOR of $FIRM signs in but has ${tm#pending:} pending terms version(s) (a separate, named run accepts them)";; *) echo "FAIL  $SFX: ${tm#fail:}"; failed=1; continue;; esac
  else
    # 2. staged earlier, or 3. made now
    if ! jq -e --arg s "$SFX" '.people[$s] | objects' "$TMP/s.json" >/dev/null 2>&1; then
      prepare_task
      run_task "$(jq -nc --arg f "$FIRM" --arg a "$ACTOR" --arg e "$A" --arg p "$pool" '["--attach-in-task","--firm",$f,"--actor",$a,"--email",$e,"--expect-pool",$p]')"
      case "$code" in
        0) [ "$DRY" = 1 ] && { pass "DRY RUN: $ACTOR of $FIRM (the Film 1 person) is on staging, active and holds the file's roles. A real run would sign them in on the +$SFX alias (staff pool, message suppressed), set the password and the authenticator, accept their pending terms, prove a fresh sign-in, then put them in the secret's ${F/-/top level} and deactivate the person it replaces. Nothing was written."; continue; }
           pass "$ACTOR of $FIRM was given a staff-pool sign-in on the +$SFX alias (bound in the task)";;
        4) [ "$DRY" = 1 ] && { pass "DRY RUN: $ACTOR of $FIRM already signs in on the +$SFX alias (bound earlier); a real run would set its password and authenticator."; continue; }
           info "$ACTOR of $FIRM was bound earlier: going on with its password and authenticator";;
        3) die "$ACTOR of $FIRM is missing on staging (the staging reset's seed adds the Film 1 people, never a hand insert): ask the tech lead. Nothing more was written." 3;;
        2) echo "FAIL  $SFX: the staging-member task refused (exit 2; its words: $logs); nothing written for this person"; failed=1; [ "$SFX" = owner ] && exit 1; continue;;
        *) die "the staging-member task failed (exit ${code:-none}; $logs)";;
      esac
      password="Film-$(openssl rand -base64 18 | tr '+/' '-_' | tr -d '=\n')-a1A"; mask "$password"
      printf '{"UserPoolId":"%s","Username":"%s","Password":"%s","Permanent":true}' "$pool" "$A" "$password" >"$TMP/setpw.json"
      aws cognito-idp admin-set-user-password --region ca-central-1 --cli-input-json "file://$TMP/setpw.json" >/dev/null 2>"$TMP/aws.err" \
        || { rm -f "$TMP/setpw.json"; die "AdminSetUserPassword was refused ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1))"; }
      rm -f "$TMP/setpw.json"
      printf '{"email":"%s","password":"%s"}' "$A" "$password" >"$TMP/signin.json"
      got=$(sign_in "$TMP/signin.json" "" "$TMP/b.h"); rm -f "$TMP/signin.json"
      [ "$got" = set-up ] || { rm -f "$TMP/setup.key"; die "our sign-in door answered '$got' for $ACTOR, not the authenticator set-up (an authenticator already set up has a key this job cannot know: the tech lead resets its two-step)"; }
      key32=$(cat "$TMP/setup.key"); rm -f "$TMP/setup.key"; mask "$key32"; sign_out "$TMP/b.h"
      pass "a password was set (Cognito admin, the staff pool) and the authenticator set up through our own doors"
      jq -nc --arg e "$A" --arg p "$password" --arg k "$key32" '{email: $e, password: $p, totpKey: $k}' >"$TMP/new.json"; password=""; key32=""
      write_secret '.people = ((.people // {}) + {($s): $n[0]})' --arg s "$SFX" --slurpfile n "$TMP/new.json" \
        || { rm -f "$TMP/new.json"; die "the new person could not be staged in $SECRET_ID (3 tries); its authenticator key is lost with this run: the tech lead resets its two-step"; }
      rm -f "$TMP/new.json"
      read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" || die "$SECRET_ID could not be read again"
      pass "staged in $SECRET_ID under people.$SFX (the fields the walks read are unchanged)"
    elif [ "$DRY" = 1 ]; then pass "DRY RUN: $ACTOR is staged in the secret (people.$SFX) by a run that stopped; a real run checks its sign-in and promotes it"; continue
    fi
    # the staged person signs in afresh, accepts its terms, and is the Film 1 person on its firm
    got=$(signs_in ".people.$SFX" "$TMP/b.h")
    [ "$got" = code ] || die "the staged $ACTOR does not sign in (the password door: $got); the fields the walks read are unchanged: a rerun tries again, the tech lead decides the rest"
    tm=$(terms_and_me "$TMP/b.h" accept)
    if [ "$SFX" = owner ]; then OWNER_ID=$(staff_of "$TMP/b.h"); OWNER_ID=${OWNER_ID#* }; else sign_out "$TMP/b.h"; fi
    [ "$tm" = ok ] || die "the staged $ACTOR signed in, but ${tm#fail:}; the fields the walks read are unchanged"
    pass "a fresh sign-in (password, then a code of a later step) passed; GET me names $FIRM and $ACTOR; no terms are pending"
    # 5. promote: the field replaced, the person it replaces kept under retired (not the old wall: see the header)
    if [ "$F" = - ]; then prog='. as $o | ($o | del(.people[$s])) + ($o.people[$s]) + {retired: (($o.retired // {}) + {($s): ($o | {email, password, totpKey})})}'
    elif [ "$SFX" = firm2 ]; then prog='. as $o | ($o | del(.people[$s])) + {($f): $o.people[$s]}'
    else prog='. as $o | ($o | del(.people[$s])) + {($f): $o.people[$s]} + (if ($o[$f] | objects) then {retired: (($o.retired // {}) + {($s): $o[$f]})} else {} end)'; fi
    write_secret "$prog | if (.people // {}) == {} then del(.people) else . end" --arg s "$SFX" --arg f "$F" || die "the secret's ${F/-/top level} could not be replaced (3 tries); the new person stays staged and the old one in place: run again"
    pass "the secret's ${F/-/top level} is now $ACTOR (the Film 1 person) on the +$SFX alias$( [ "$SFX" = firm2 ] && printf '; the old wall user left the secret')"
    [ "$SFX" = firm2 ] && warn "the old wall user (sample-demo's only Owner) is not deactivated: the app refuses to deactivate an only Owner and this role holds no AdminDisableUser; nobody holds its password now (the tech lead decides the rest)"
    read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" || die "$SECRET_ID could not be read again"
  fi
  # 6. the person replaced, deactivated as the Film 1 Owner
  jq -e --arg s "$SFX" '.retired[$s] | objects' "$TMP/s.json" >/dev/null 2>&1 || continue
  [ -n "$OWNER_ID" ] || { echo "FAIL  $SFX: the Film 1 Owner's staff id is not known, so the person replaced cannot be deactivated; a rerun tries again"; failed=1; continue; }
  WHO="$SFX-replaced"; got=$(signs_in ".retired.$SFX" "$TMP/r.h"); WHO="$SFX"
  [ "$got" = code ] || { echo "FAIL  $SFX: the person replaced does not sign in (the password door: $got), so their staff id cannot be read; they stay under retired.$SFX for the tech lead"; failed=1; continue; }
  old=$(staff_of "$TMP/r.h")
  [ "${old% *}" = "$FIRM" ] && printf '%s' "${old#* }" | grep -qE '^[0-9a-f-]{36}$' || { echo "FAIL  $SFX: the person replaced is not on $FIRM; nothing deactivated (the tech lead decides)"; failed=1; continue; }
  prepare_task
  run_task "$(jq -nc --arg f "$FIRM" --arg s "${old#* }" --arg b "$OWNER_ID" --arg p "$pool" '["--retire-in-task","--firm",$f,"--staff",$s,"--by",$b,"--expect-pool",$p]')"
  case "$code" in
    0|4) if [ "$DRY" = 1 ]; then pass "DRY RUN: the person $ACTOR replaced would be deactivated as the Film 1 Owner"
         else write_secret '. as $o | $o | .retired |= del(.[$s]) | if .retired == {} then del(.retired) else . end' --arg s "$SFX" || warn "the person replaced was deactivated, but retired.$SFX could not be removed from the secret (a rerun removes it)"
           pass "the person $ACTOR replaced was deactivated as the Film 1 Owner (their sessions ended; one audit line) and left the secret"; fi;;
    *) echo "FAIL  $SFX: the retire task answered ${code:-none} ($logs); the person replaced stays active and under retired.$SFX"; failed=1;;
  esac
done
rm -f "$TMP/s.json"
FIELD="people"
[ "$failed" = 0 ] || die "one or more people did not finish (their lines above); a rerun finishes what is left"
pass "$( [ "$DRY" = 1 ] && echo "DRY RUN done: nothing was written" || echo "staging's firm people are Film 1's (the Owner, the Case officer, the second firm's Owner); the next staging deploy and staging walk use them")"
