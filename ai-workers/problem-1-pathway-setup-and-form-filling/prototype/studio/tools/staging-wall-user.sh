#!/usr/bin/env bash
# STAGING-SEED part 2 (Lead 6 on #6466, (a)-(d)): staging's wall user (deploy-smoke.sh check 8's second firm's staff
# member) made and stored by a job, with no email and no hand step. Run by .github/workflows/staging-wall-user.yml (proposed in
# product/screens/STAGING-SEED-2/staging-wall-user.yml.proposed) under
# the staging deploy role (OIDC, main only); staging only. Steps:
#   1. reads xr/staging/SMOKE_STAFF_TOTP; when its "wall" user (only WALL_EMAIL) already signs in (password, then
#      authenticator code), it lists any pending terms (a WARN: accepting them is a separate, named run, Lead 7 on
#      #6561), checks Home's read and stops: a rerun changes nothing (idempotent). A real run then proves it may write
#      the secret (the same value written back) before it changes anything;
#   2. finds staging's cluster, the service's task definition and the staff user pool in the stack xr-staging (its own
#      resources, never this script's settings), registers a copy of the service's task definition under the family
#      xr-staging-wall-owner and runs tools/first-owner.ts --accept-in-task in it (--expect-pool: the stack's staff
#      pool; --dry-run when WALL_DRY_RUN is 1): the app's own first-Owner invitation, accepted in that task, no email;
#      The task's exit says: 0 made (dry: would make), 2 refused, 3 no such firm
#      (stop and ask the tech lead, Lead 6 (e)), 4 already on the firm's staff, 5 (dry run only) the Sample firm
#      sample-demo is not here yet and a real run adds it first through seedDemoFirm (STAGING-DEMO-FIRM). The copy stays registered (review I2: AWS
#      lets only a grant on every task definition deregister one, which would reach production's; the copy runs only
#      through the staging role's WallOwnerRun, in staging's cluster);
#   3. (not dry) a new password through Cognito's AdminSetUserPassword (Permanent) on the stack's staff pool;
#   4. (not dry) through our own sign-in doors: the password, then the authenticator set-up with the key our door shows
#      and a code made from it; signed out;
#   5. (not dry) at once (the key exists only now: break B1) merges {"wall": {email, password, totpKey}} into the secret
#      (the runbook's own jq guard: the smoke user's fields stay, the wall user is never the smoke user; refused when a
#      wall arrived meanwhile); then a fresh sign-in (a code of a later 30-second step), the pending terms accepted
#      through our own me/terms routes (the 428 gate would otherwise answer check 8's probes) and Home's read; a
#      failure there leaves the wall saved (its key kept), and a rerun reports what is left (step 1).
# Settings (environment): STAGING_URL (required), SMOKE_INSECURE=1 (no-domain staging's self-signed certificate),
# WALL_DRY_RUN (1, the default, or 0), WALL_FIRM (default sample-demo: the seed's Demo firm (Sample), Internal (Sample)
# plan, 20 seats, no staff; Lead 11, 12 Dec: sample-solo's one Solo seat is taken), WALL_EMAIL (default
# wall-owner@sample-demo.example.com: a Sample address; Cognito's own email is suppressed, so no mail goes to it),
# WALL_POLL_SECONDS (default 10). Prints no password, key, code, token or value of the secret (generated values are
# masked in GitHub's log first). Exit 0 done or nothing to do, 1 a failure, 3 the firm is not on staging (ask).
# R15-C4 (QA-1090; Lead 4 on #6509): WALL_KIND=leaver (default wall) makes, the same way and into the same secret, the
# staging walk's leaver instead: a Case officer of the smoke user's OWN firm, {"leaver": {email, password, totpKey}}, that
# tests/check_r15c4_deactivation_walk.ts deactivates and reactivates. Its firm is not a setting (WALL_FIRM is refused):
# before step 1's rerun check the job signs the smoke user in once through our doors, reads GET /api/platform/me for its
# firm and staff id, and stops (exit 1, nothing changed) unless it holds agent/staff:manage; then signs it out. Step 2's
# task runs tools/staging-member.ts --accept-in-task (the app's own invite as the smoke user, Case officer only, and its
# accept; exits 0 made, 2 refused, 3 no such firm, 4 already its active Case officer) in the same task family; steps 3-5
# as for the wall. WALL_EMAIL defaults to leaver-r15c4@staging-walk.example.com (a Sample address; no mail goes to it).
# B3 STAGING-FIRM-BY-HAND (Lead 9, 17 Dec 19:4x IST, option (b)): WALL_KIND=film1 makes, the same way and into the same
# secret, only the Film 1 firm's Owner login, {"film1": {email, password, totpKey}}: the agents' own staging sign-in
# for tests/staging/firm_by_hand.ts, which does everything after that first sign-in through the product's screens.
# WALL_FIRM (the Film 1 firm's key) and WALL_EMAIL (its Owner's email) are required, have no default and are given by the
# desk at dispatch. P-1019 is out of this job's scope (Lead 10 on #7614): this kind never creates or names a firm; the
# desk checks the Film 1 firm's name against the company register before any dispatch, and the result is recorded where
# the firm is set up on staging (row STAGING-FIRM-BY-HAND, P-1019). This job never prints either value (every line
# says "the Film 1 firm"). The Owner's name is set later on screen, by the walk. The
# firm must already be on staging with no staff member signed in (first-owner.ts's own refusals stand); this kind never
# adds a firm: sample-demo is refused (its seedDemoFirm path is the wall's only), and a firm that is not there ends 3
# (nothing written). Steps 3-5 as for the wall.
# bash 3.2 compatible. Needs aws, curl, jq, openssl. Never calls a model; US$0.
set -uo pipefail
BASE="${STAGING_URL:-}"; BASE="${BASE%/}"
[ -n "$BASE" ] || { echo "STAGING_URL is required" >&2; exit 2; }
DRY="${WALL_DRY_RUN:-1}"; case "$DRY" in 0|1) ;; *) echo "WALL_DRY_RUN must be 1 or 0" >&2; exit 2;; esac
KIND="${WALL_KIND:-wall}"; case "$KIND" in wall|leaver|film1) ;; *) echo "WALL_KIND must be wall, leaver or film1" >&2; exit 2;; esac
FIELD="$KIND"   # the secret's field this job writes: "wall" (check 8's second firm), "leaver" (R15-C4) or "film1" (B3)
if [ "$KIND" = film1 ]; then
  [ -n "${WALL_FIRM:-}" ] || { echo "WALL_FIRM is required with WALL_KIND=film1: the Film 1 firm's key (no default)" >&2; exit 2; }
  [ "$WALL_FIRM" != sample-demo ] || { echo "WALL_FIRM sample-demo is refused with WALL_KIND=film1: the Film 1 firm is never the Sample firm, and this kind adds no firm" >&2; exit 2; }
  [ -n "${WALL_EMAIL:-}" ] || { echo "WALL_EMAIL is required with WALL_KIND=film1: the Film 1 Owner's email (no default)" >&2; exit 2; }
  [ -z "${WALL_NAME:-}" ] || { echo "WALL_NAME is not taken with WALL_KIND=film1: the walk sets the Owner's name on screen" >&2; exit 2; }
  FIRM="$WALL_FIRM"; EMAIL="$WALL_EMAIL"
elif [ "$KIND" = leaver ]; then
  [ -z "${WALL_FIRM:-}" ] || { echo "WALL_FIRM is not taken with WALL_KIND=leaver: the leaver's firm is the smoke user's own, read from GET /api/platform/me" >&2; exit 2; }
  FIRM="smoke-firm-unread"; EMAIL="${WALL_EMAIL:-leaver-r15c4@staging-walk.example.com}"
else
  FIRM="${WALL_FIRM:-sample-demo}"; EMAIL="${WALL_EMAIL:-wall-owner@sample-demo.example.com}"
fi
POLL="${WALL_POLL_SECONDS:-10}"
SHOWN="$FIRM"; [ "$KIND" = film1 ] && SHOWN="the Film 1 firm"   # film1: the firm key is never printed
# STAGING-WALL-USER-ONE-LINE (Lead 11 on #7614): one line each, matched as a whole string ([[ =~ ]]; grep passes a value
# when any one of its lines matches); the errors print neither value
case "$FIRM$EMAIL" in *$'\n'*|*$'\r'*) echo "WALL_FIRM and WALL_EMAIL must be one line" >&2; exit 2;; esac
[[ "$FIRM" =~ ^[a-z0-9-]{1,40}$ ]] || { echo "WALL_FIRM must be a firm key (a-z, 0-9, -)" >&2; exit 2; }
[[ "$EMAIL" =~ ^[A-Za-z0-9._+-]{1,64}@[A-Za-z0-9.-]{1,120}$ ]] || { echo "WALL_EMAIL must be a plain email address" >&2; exit 2; }
STACK="xr-staging"; FAMILY="xr-staging-wall-owner"   # deploy/cdk/lib/deploy-access.ts WALL_OWNER_FAMILY (the run grant)
SECRET_ID="xr/staging/SMOKE_STAFF_TOTP"              # deploy-access.ts SMOKE_STAFF_SECRET_ID (the read and write grants)
INSECURE=(); [ "${SMOKE_INSECURE:-}" = 1 ] && INSECURE=(-k)
umask 077; TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass() { echo "PASS  $FIELD: $*"; }
info() { echo "INFO  $FIELD: $*"; }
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
# terms_and_me <bearer file> <accept|list>: the pending terms accepted (accept: the making run only) or only counted
# (list: every rerun and every dry run; the tech lead, Lead 7 on #6561: a rerun changes nothing it did not create, and
# accepting terms later is a separate, named run). First GET /api/platform/me (open under the terms gate) must answer 200
# naming WALL_FIRM (Copilot on #6561: the secret binds no firm, so nothing is accepted for another firm's credentials);
# prints "ok", "pending:<n>" or "fail:<what>"
terms_and_me() {
  local tc ids ac mc n fk
  mc=$(get "$BASE/api/platform/me" "$TMP/me.json" -H @"$1")
  fk=$(field firmKey "$TMP/me.json"); rm -f "$TMP/me.json"
  [ "$mc" = 200 ] || { echo "fail:GET me answered $mc"; return; }
  [ "$fk" = "$FIRM" ] || { echo "fail:the signed-in person is not on $SHOWN (GET me names $( [ "$KIND" = film1 ] && echo "another firm" || echo "${fk:-no firm}")); nothing was accepted"; return; }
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

# 1. the secret, and the wall user already there
ver=$(read_secret) && [ -n "$ver" ] || die "$SECRET_ID could not be read ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1)); nothing was changed"
secret=$(cat "$TMP/cur.json"); rm -f "$TMP/cur.json"
printf '%s' "$secret" | jq -e '(.email | type) == "string" and (.password | type) == "string" and (.totpKey | type) == "string"' >/dev/null 2>&1 || { secret=""; die "$SECRET_ID is not the smoke user's object {email, password, totpKey}; nothing was changed"; }
printf '%s' "$secret" | jq -e --arg e "$EMAIL" '(.email | ascii_downcase) != ($e | ascii_downcase)' >/dev/null || { secret=""; die "WALL_EMAIL is the smoke user's own email: the $FIELD user must be another staff member"; }
for other in wall leaver film1; do
  [ "$other" = "$KIND" ] && continue
  printf '%s' "$secret" | jq -e --arg e "$EMAIL" --arg o "$other" '((.[$o].email? // "") | ascii_downcase) != ($e | ascii_downcase)' >/dev/null 2>&1 || { secret=""; die "WALL_EMAIL is the secret's $other user: the wall user, the leaver and the Film 1 Owner are three people"; }
done
# R15-C4: the leaver's firm is the smoke user's own; the smoke user must hold agent/staff:manage (it invites here and
# deactivates in the walk). One sign-in through our doors, GET me, then signed out (no deploy runs: the workflow checks).
INVITER=""
if [ "$KIND" = leaver ]; then
  printf '%s' "$secret" | jq -c '{email, password}' >"$TMP/s-signin.json"
  skey=$(b32hex "$(printf '%s' "$secret" | jq -r '.totpKey')") || skey=""
  [ -n "$skey" ] || { secret=""; rm -f "$TMP/s-signin.json"; die "the smoke user's totpKey is not a base32 key; nothing was changed"; }
  got=$(sign_in "$TMP/s-signin.json" "$skey" "$TMP/s.h"); skey=""; rm -f "$TMP/s-signin.json"
  [ "$got" = code ] || { secret=""; die "the smoke user does not sign in through our doors (the password door: $got); nothing was changed"; }
  mc=$(get "$BASE/api/platform/me" "$TMP/sme.json" -H @"$TMP/s.h"); sign_out "$TMP/s.h"
  FIRM=$(field firmKey "$TMP/sme.json"); INVITER=$(field staffId "$TMP/sme.json")
  manage=$(jq -r '(.keys // []) | index("agent/staff:manage") != null' "$TMP/sme.json" 2>/dev/null); rm -f "$TMP/sme.json"
  [ "$mc" = 200 ] && printf '%s' "$FIRM" | grep -qE '^[a-z0-9-]{1,40}$' && printf '%s' "$INVITER" | grep -qE '^[0-9a-f-]{36}$' || { secret=""; die "the smoke user's GET /api/platform/me answered $mc without its firm and staff id; nothing was changed"; }
  [ "$manage" = true ] || { secret=""; die "the smoke user does not hold agent/staff:manage on its firm, so it can neither invite the leaver nor deactivate it in the walk: the tech lead decides who manages there (R15-C4); nothing was changed"; }
  info "the smoke user signs in, is on its firm with agent/staff:manage, and was signed out again (the leaver goes on that firm)"
fi
if printf '%s' "$secret" | jq -e --arg f "$FIELD" 'has($f)' >/dev/null 2>&1; then
  printf '%s' "$secret" | jq -ce --arg f "$FIELD" '.[$f] | {email, password} | select((.email | type) == "string" and (.password | type) == "string")' >"$TMP/w-signin.json" 2>/dev/null || { secret=""; die "the secret's \"$FIELD\" field is not {email, password, totpKey}; nothing was changed (the tech lead decides)"; }
  wkey=$(b32hex "$(printf '%s' "$secret" | jq -r --arg f "$FIELD" '.[$f].totpKey // empty')") && [ -n "$wkey" ] || { secret=""; die "the secret's $FIELD totpKey is not a base32 key; nothing was changed"; }
  # Break R2-1: only this job's own wall user is signed in and has its terms accepted; any other is the tech lead's
  printf '%s' "$secret" | jq -e --arg e "$EMAIL" --arg f "$FIELD" '(.[$f].email | ascii_downcase) == ($e | ascii_downcase)' >/dev/null || { secret=""; wkey=""; rm -f "$TMP/w-signin.json"; die "the secret's $FIELD user is not WALL_EMAIL (another wall, made by hand or for another firm); nothing was changed: the tech lead decides"; }
  secret=""
  got=$(sign_in "$TMP/w-signin.json" "$wkey" "$TMP/w.h"); wkey=""; rm -f "$TMP/w-signin.json"
  [ "$got" = code ] || die "the secret holds a $FIELD user, but it does not sign in (the password door: $got); nothing was changed. If a run just stopped, wait 30 seconds (a code is taken once per step) and run again; otherwise the tech lead decides (never overwritten by this job)"
  # Every rerun, dry or real, only lists the wall user's pending terms (Lead 7 on #6561); it accepts nothing
  tm=$(terms_and_me "$TMP/w.h" list); sign_out "$TMP/w.h"
  case "$tm" in
    ok) pass "the $FIELD user in $SECRET_ID signs in (password, then authenticator code), has no pending terms and Home's read answers 200; nothing changed"; exit 0;;
    pending:*) echo "WARN  $FIELD: the $FIELD user in $SECRET_ID signs in, but has ${tm#pending:} pending terms version(s): check 8 meets the terms gate until they are accepted, which is a separate, named run (the tech lead); nothing changed"; exit 0;;
    *) die "the $FIELD user in $SECRET_ID signs in, but ${tm#fail:}; nothing changed: the tech lead looks";;
  esac
fi
# Break B1: a real run proves it may write the secret before it changes anything (the same value written back: a new
# version, the content unchanged), so a missing SmokeStaffWrite stops here, never after the authenticator is set up.
# A write that landed since step 1 read it is put back at once (put_checked; break R2-3, Copilot on #6561).
if [ "$DRY" = 0 ]; then
  printf '%s' "$secret" >"$TMP/same.json"
  put_checked "$TMP/same.json" "$ver"; pc=$?; rm -f "$TMP/same.json"
  [ "$pc" = 1 ] && { secret=""; die "PutSecretValue was refused before any change ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1)); is the SmokeStaffWrite grant deployed?"; }
  [ "$pc" = 2 ] && { secret=""; die "another write reached $SECRET_ID during this run's check, and its value was put back; nothing else changed: run again"; }
  [ "$pc" = 3 ] && { secret=""; die "another write reached $SECRET_ID just after this run's check and was left as it is; nothing else changed: run again"; }
fi
secret=""
info "$SECRET_ID holds no $FIELD user yet"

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
COPY=$(aws ecs register-task-definition --cli-input-json "file://$TMP/copy.json" --query taskDefinition.taskDefinitionArn --output text) && [ -n "$COPY" ] || die "could not register the task definition copy under $FAMILY"
info "task definition copy ${COPY##*/} registered (it stays registered: no grant narrower than every task definition may deregister it)"
if [ "$KIND" = leaver ]; then
  cmd=$(jq -nc --arg f "$FIRM" --arg e "$EMAIL" --arg i "$INVITER" --arg p "$pool" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/staging-member.ts","--accept-in-task","--firm",$f,"--email",$e,"--inviter",$i,"--expect-pool",$p] + (if $dry == 1 then ["--dry-run"] else [] end)')
elif [ "$KIND" = film1 ]; then
  cmd=$(jq -nc --arg f "$FIRM" --arg e "$EMAIL" --arg p "$pool" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/first-owner.ts","--accept-in-task","--firm",$f,"--email",$e,"--expect-pool",$p] + (if $dry == 1 then ["--dry-run"] else [] end)')
else
  cmd=$(jq -nc --arg f "$FIRM" --arg e "$EMAIL" --arg p "$pool" --argjson dry "$DRY" '["./node_modules/.bin/tsx","--tsconfig","api/tsconfig.json","tools/first-owner.ts","--accept-in-task","--firm",$f,"--email",$e,"--name","Sample Wall Owner","--expect-pool",$p] + (if $dry == 1 then ["--dry-run"] else [] end)')
fi
jq -nc --arg n "$name" --argjson c "$cmd" '{containerOverrides: [{name: $n, command: $c}]}' >"$TMP/overrides.json"
task=$(aws ecs run-task --cluster "$cluster" --task-definition "$COPY" --launch-type FARGATE --count 1 --started-by "$FIELD-${GITHUB_RUN_ID:-local}" \
  --network-configuration "awsvpcConfiguration={subnets=[$subnets],securityGroups=[$sg],assignPublicIp=DISABLED}" --overrides "file://$TMP/overrides.json" --query 'tasks[0].taskArn' --output text)
[ "$task" != None ] || task=""
[ -n "$task" ] || die "the $( [ "$KIND" = leaver ] && echo staging-member || echo first-Owner) task did not start"
status=""; fails=0
for _ in $(seq 1 90); do
  if status=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --query 'tasks[0].lastStatus' --output text); then fails=0
  else fails=$((fails + 1)); status=""; [ "$fails" -lt 3 ] || die "cannot read the task (3 failed polls in a row)"; fi
  [ "$status" = STOPPED ] && break
  sleep "$POLL"
done
[ "$status" = STOPPED ] || die "the task still runs after 15 minutes; watch it in the ECS console"
code=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$task" --output text --query 'tasks[0].containers[0].exitCode')
logs="CloudWatch /xr/staging/app, stream studio/$name/${task##*/}"
if [ "$KIND" = leaver ]; then case "$code" in
  0) [ "$DRY" = 1 ] && { pass "DRY RUN: the smoke user's firm is on staging and the smoke user may invite there. A real run (dry_run false) would: invite one Case officer as the smoke user and accept it in the task (no email), set its password (Cognito admin, the staff pool), set up its authenticator and accept its pending terms (our own routes), prove a fresh sign-in, and write the \"leaver\" field. No app data and no secret were written (only the task definition copy and its one task)."; exit 0; }
     pass "the leaver was invited as the smoke user and accepted in the task (Case officer, no email)";;
  4) [ "$DRY" = 1 ] && { pass "DRY RUN: the leaver is already the smoke firm's active Case officer (made earlier). A real run would set its password, set up its authenticator and write the \"leaver\" field. No app data and no secret were written."; exit 0; }
     info "the leaver is already the smoke firm's active Case officer (made earlier): going on with its password and authenticator";;
  3) die "the smoke user's firm is not found by the task, so no leaver can be made: ask the tech lead. No app data was written, and the secret's value is unchanged." 3;;
  2) die "the staging-member task refused (exit 2; its words: $logs). No app data was written, and the secret's value is unchanged$( [ "$DRY" = 1 ] && printf ' (dry run)')";;
  *) die "the staging-member task failed (exit ${code:-none}; $logs)";;
esac; elif [ "$KIND" = film1 ]; then case "$code" in
  0) [ "$DRY" = 1 ] && { pass "DRY RUN: the Film 1 firm is on staging and may take its first Owner. A real run (dry_run false) would: invite and accept it in the task (no email), set its password (Cognito admin, the staff pool), set up its authenticator and accept its pending terms (our own routes), prove a fresh sign-in, and write the \"film1\" field. No app data and no secret were written (only the task definition copy and its one task)."; exit 0; }
     pass "the Film 1 firm's first Owner was invited and accepted in the task (no email)";;
  4) [ "$DRY" = 1 ] && { pass "DRY RUN: the Film 1 firm is on staging and the Film 1 Owner is already its active Owner (made earlier). A real run would set its password, set up its authenticator and write the \"film1\" field. No app data and no secret were written."; exit 0; }
     info "the Film 1 Owner is already the Film 1 firm's active Owner (made earlier): going on with its password and authenticator";;
  3) die "the Film 1 firm is not on staging, and the film1 kind adds no firm (P-1051: never seeded): ask the tech lead how the Film 1 firm comes to staging. No app data was written, and the secret's value is unchanged." 3;;
  2) die "the first-Owner task refused (exit 2; its words: $logs; a firm whose staff have signed in is refused). No app data was written, and the secret's value is unchanged$( [ "$DRY" = 1 ] && printf ' (dry run)')";;
  *) die "the first-Owner task failed (exit ${code:-none}; $logs)";;
esac; else
case "$code" in
  0) [ "$DRY" = 1 ] && { pass "DRY RUN: $FIRM is on staging and may take its first Owner. A real run (dry_run false) would: invite and accept it in the task (no email), set its password (Cognito admin, the staff pool), set up its authenticator and accept its pending terms (our own routes), prove a fresh sign-in, and write the \"wall\" field. No app data and no secret were written (only the task definition copy and its one task)."; exit 0; }
     pass "$FIRM's first Owner was invited and accepted in the task (no email)";;
  4) [ "$DRY" = 1 ] && { pass "DRY RUN: $FIRM is on staging and the wall user is already on its staff (made earlier). A real run would set its password, set up its authenticator and write the \"wall\" field. No app data and no secret were written."; exit 0; }
     info "the wall user is already on $FIRM's staff (made earlier): going on with its password and authenticator";;
  5) [ "$DRY" = 1 ] && { pass "DRY RUN: $FIRM is not on staging yet; a real run (dry_run false) first adds it through seedDemoFirm (the Sample firm, internal plan, no staff), then invites and accepts its first Owner in the task (no email), sets its password, sets up its authenticator, accepts its pending terms, proves a fresh sign-in and writes the \"wall\" field. No app data and no secret were written (only the task definition copy and its one task)."; exit 0; }
     die "the first-Owner task answered exit 5 (dry run only) on a real run ($logs). The secret's value is unchanged";;
  3) die "$FIRM is not on staging, so no wall user can be made: stop and ask the tech lead (Lead 6 on #6466, (e)). No app data was written, and the secret's value is unchanged." 3;;
  2) die "the first-Owner task refused (exit 2; its words: $logs). No app data was written, and the secret's value is unchanged$( [ "$DRY" = 1 ] && printf ' (dry run)')";;
  *) die "the first-Owner task failed (exit ${code:-none}; $logs)";;
esac
fi

# 3. a new password, through Cognito's admin API on the staff pool (the file keeps it off every command line)
password="Wall-$(openssl rand -base64 18 | tr '+/' '-_' | tr -d '=\n')-a1A"; mask "$password"
printf '{"UserPoolId":"%s","Username":"%s","Password":"%s","Permanent":true}' "$pool" "$EMAIL" "$password" >"$TMP/setpw.json"
aws cognito-idp admin-set-user-password --region ca-central-1 --cli-input-json "file://$TMP/setpw.json" >/dev/null 2>"$TMP/aws.err" \
  || { rm -f "$TMP/setpw.json"; die "AdminSetUserPassword was refused ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1))"; }
rm -f "$TMP/setpw.json"
pass "a new password was set through Cognito's admin API on the staff pool"
printf '{"email":"%s","password":"%s"}' "$EMAIL" "$password" >"$TMP/signin.json"

# 4. the authenticator through our own doors; the wall saved at once (break B1: the key exists only now), then the
#    pending terms and a fresh sign-in, which a rerun finishes (step 1) if they fail here
got=$(sign_in "$TMP/signin.json" "" "$TMP/b.h")
[ "$got" = set-up ] || { rm -f "$TMP/setup.key"; die "our sign-in door answered '$got', not the authenticator set-up (an authenticator already set up has a key this job cannot know: the tech lead resets its two-step)"; }
key32=$(cat "$TMP/setup.key"); rm -f "$TMP/setup.key"; mask "$key32"
pass "the authenticator app was set up through our own sign-in doors (password, then a code from the key our door showed)"
sign_out "$TMP/b.h"

# 5. the secret: the smoke user's fields kept, the wall user added (the runbook's own guard), only if no wall arrived
#    meanwhile (break B6); tried three times (its write was proven in step 1)
printf '{"email":"%s","password":"%s","totpKey":"%s"}' "$EMAIL" "$password" "$key32" >"$TMP/wall.json"; password=""   # (wall.json: this run's object, either kind)
written=no
for try in 1 2 3; do
  # (a concurrent write found by put_checked is put back, then the next try reads it and merges again; a later write
  #  is left as it is, and if it kept this run's wall the wall counts as written, review R4-I1)
  if [ "$try" != 1 ] && read_secret >/dev/null && jq -e --arg f "$FIELD" --slurpfile w "$TMP/wall.json" '.[$f] == $w[0]' "$TMP/cur.json" >/dev/null 2>&1; then written=yes; rm -f "$TMP/cur.json"; break; fi
  rm -f "$TMP/cur.json"
  if v=$(read_secret) && jq -ce --arg f "$FIELD" --slurpfile w "$TMP/wall.json" 'select(has($f) | not) | . + {($f): $w[0]} | select((.email|type)=="string" and (.password|type)=="string" and (.[$f].totpKey|type)=="string" and ((.[$f].email|ascii_downcase) != (.email|ascii_downcase)))' "$TMP/cur.json" >"$TMP/merged.json" \
    && put_checked "$TMP/merged.json" "$v"; then written=yes; rm -f "$TMP/cur.json"; break; fi
  rm -f "$TMP/cur.json"
  [ "$try" = 3 ] || sleep 5
done
rm -f "$TMP/wall.json" "$TMP/merged.json"
[ "$written" = yes ] || { key32=""; die "the $FIELD could not be merged into $SECRET_ID (a $FIELD written there meanwhile, or the write refused 3 times); its authenticator key is lost with this run: the tech lead resets its two-step"; }
pass "the \"$FIELD\" field was written to $SECRET_ID (the smoke user's fields kept)"
hex=$(b32hex "$key32"); key32=""
got=$(sign_in "$TMP/signin.json" "$hex" "$TMP/b2.h"); hex=""; rm -f "$TMP/signin.json"
[ "$got" = code ] || die "the fresh sign-in did not pass (the password door: $got); the $FIELD is saved: a rerun reports its state, the tech lead decides the rest"
tm=$(terms_and_me "$TMP/b2.h" accept); sign_out "$TMP/b2.h"
[ "$tm" = ok ] || die "signed in again, but ${tm#fail:}; the $FIELD is saved: a rerun reports its state (pending terms are a separate, named run)"
pass "a fresh sign-in (password, then a code of a later step) passed, no terms are pending and Home's read answered 200; $(case "$KIND" in leaver) echo "the next staging-walk run's deactivation step (R15-C4) uses it";; film1) echo "the B3 walk (tests/staging/firm_by_hand.ts) signs in with it";; *) echo "the next staging deploy's check 8 runs the walls";; esac)"
