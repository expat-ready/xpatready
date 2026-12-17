#!/usr/bin/env bash
# STAGING-PRODUCTION-READY (R1.1; founder D1 and D3, 17 Dec: "My address + role", "Film 1's fictional names"; P-1045:
# staging looks like the real product; P-1051: staging firms and people are made through the product's own screens, by
# hand, "like a human"; the tech lead, Lead 8 on #7522: this job is promote-only). The founder's hand walk makes Film 1's
# people through our own screens (invite, first sign-in, password, authenticator, terms) on plus-aliases of the address
# the staging Owner's secret already uses, and stages each one in xr/staging/SMOKE_STAFF_TOTP as
# {"people": {"<suffix>": {"email", "password", "totpKey"}}}. This job only checks and moves them; it replaces the job's
# earlier kinds "wall" and "leaver" (SE-4b #6939, closed, is not reused: no task, no admin password, no attach). Run by
# .github/workflows/staging-wall-user.yml (kind "people") under the staging deploy role (OIDC, main only); staging only.
# The people, in this order (tests/check_staging_wall_user_job.ts holds them; the names are samples/firms.json's):
#   owner        Elena Marchetti, the Film 1 Owner (holds agent/staff:manage)  → the secret's top level (the smoke user)
#   caseofficer  Jordan Reyes, the Film 1 Case officer, on the Owner's firm     → the secret's "leaver" (the walk's step)
#   firm2        Hannah Lindqvist, the Owner of a second firm                   → the secret's "wall" (deploy-smoke check 8)
# The base address is read from the secret's top-level email inside the run (its +tag dropped; masked in GitHub's log at
# once with every alias; never written in git, a PR or a log line). An example.com base is refused.
# For each person:
#   1. done already: the field holds the alias; it signs in (password, then authenticator code) and GET me is checked;
#   2. staged: people.<suffix> signs in afresh through our own doors, GET me names the alias, the Film 1 name, the right
#      firm (the Owner's for the Case officer, another for the second firm) and, for the Owner, agent/staff:manage, and no
#      terms are pending (the hand walk accepts them; this job accepts nothing); then, on a real run, the field is replaced
#      in one checked write (put_checked; a write that lands meanwhile is put back or left, never undone) and the person
#      it replaces leaves the secret. Nobody is deactivated here: that waits for STAGING-DISABLE-GRANT (a WARN says so);
#   3. neither: a WARN (the hand walk has not staged this person yet); the field is left as it is.
# A field is replaced only by a person who has just signed in, so a run that stops leaves every field the walks read
# signing in; a rerun finishes what is left. Agents never type a password: this job sets none and makes no one.
# Settings (environment): STAGING_URL (required), SMOKE_INSECURE=1 (no-domain staging's self-signed certificate),
# WALL_DRY_RUN (1, the default, or 0), WALL_KIND (people, the default and only kind). WALL_FIRM and WALL_EMAIL are refused.
# Prints no password, key, code, token, address or value of the secret. Exit 0 done or nothing to do, 1 a failure,
# 2 a usage error. bash 3.2 compatible. Needs aws, curl, jq, openssl. Never calls a model; US$0.
set -uo pipefail
BASE="${STAGING_URL:-}"; BASE="${BASE%/}"
[ -n "$BASE" ] || { echo "STAGING_URL is required" >&2; exit 2; }
DRY="${WALL_DRY_RUN:-1}"; case "$DRY" in 0|1) ;; *) echo "WALL_DRY_RUN must be 1 or 0" >&2; exit 2;; esac
KIND="${WALL_KIND:-people}"
[ "$KIND" = people ] || { echo "WALL_KIND must be people (the wall and leaver kinds are retired: STAGING-PRODUCTION-READY)" >&2; exit 2; }
[ -z "${WALL_FIRM:-}" ] && [ -z "${WALL_EMAIL:-}" ] || { echo "WALL_FIRM and WALL_EMAIL are not taken: the people are Film 1's, made by the founder's hand walk (P-1051), each on a plus-alias of the Owner's address" >&2; exit 2; }
# suffix|field ("-" = the top level)|Film 1 name (samples/firms.json; tests/check_staging_wall_user_job.ts holds them)
PEOPLE="owner|-|Elena_Marchetti caseofficer|leaver|Jordan_Reyes firm2|wall|Hannah_Lindqvist"   # "_" is a space
SECRET_ID="xr/staging/SMOKE_STAFF_TOTP"              # deploy-access.ts SMOKE_STAFF_SECRET_ID (the read and write grants)
FIELD="people"; WHO="job"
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
# me_and_terms <bearer file>: GET /api/platform/me (open under the terms gate) must answer 200 for the person $A named
# $NAME (the Film 1 name); writes "<firm id> <staff id> <1 if it holds agent/staff:manage, else 0>" to $TMP/who; then
# GET me/terms must answer 200 with nothing pending (this job accepts no terms: the hand walk does, P-1051).
# Signs out. Prints "ok" or "fail:<what>".
me_and_terms() {
  local mc tc n
  mc=$(get "$BASE/api/platform/me" "$TMP/me.json" -H @"$1")
  local em dn ids
  em=$(jq -r --arg a "$A" 'if (.email | strings | ascii_downcase) == $a then "ok" else "no" end' "$TMP/me.json" 2>/dev/null)
  dn=$(jq -r --arg n "$NAME" 'if .displayName == $n then "ok" else "no" end' "$TMP/me.json" 2>/dev/null)
  # break S2: a firm id and a staff id each one plain token, or nothing is written (no field can shift into another)
  ids=$(jq -r '[.firmId, .staffId] | map(strings | select(test("^[A-Za-z0-9-]{1,64}$"))) | if length == 2 then join(" ") else empty end' "$TMP/me.json" 2>/dev/null)
  if [ -n "$ids" ]; then printf '%s %s\n' "$ids" "$(jq -r 'if ((.keys | arrays) // [] | index("agent/staff:manage")) then 1 else 0 end' "$TMP/me.json" 2>/dev/null)" >"$TMP/who"; else : >"$TMP/who"; fi
  rm -f "$TMP/me.json"
  [ "$mc" = 200 ] || { sign_out "$1"; echo "fail:GET me answered $mc"; return; }
  [ "$em" = ok ] || { sign_out "$1"; echo "fail:GET me names another address than the +$SFX alias"; return; }
  [ "$dn" = ok ] || { sign_out "$1"; echo "fail:GET me names another person than $NAME (the hand walk sets the Film 1 name)"; return; }
  tc=$(get "$BASE/api/platform/me/terms" "$TMP/terms.json" -H @"$1")
  n=$(jq '[.pending[]?] | length' "$TMP/terms.json" 2>/dev/null); rm -f "$TMP/terms.json"; sign_out "$1"
  [ "$tc" = 200 ] && [ -n "$n" ] || { echo "fail:GET me/terms answered $tc"; return; }
  [ "$n" = 0 ] || { echo "fail:$n terms version(s) are pending (the hand walk accepts them at the first sign-in; this job accepts none)"; return; }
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
# 0. the secret and the base address
read_secret >/dev/null || die "$SECRET_ID could not be read ($(grep -oE '\(([A-Za-z]+Exception)\)' "$TMP/aws.err" | head -1)); nothing was changed"
mv "$TMP/cur.json" "$TMP/s.json"
jq -e '(.email | type) == "string" and (.password | type) == "string" and (.totpKey | type) == "string"' "$TMP/s.json" >/dev/null 2>&1 || die "$SECRET_ID is not the smoke user's object {email, password, totpKey}; nothing was changed"
top=$(jq -r '.email | ascii_downcase' "$TMP/s.json")
# break S1: one line of address characters only, checked before anything is masked (a mask prints its value's lines)
case "$top" in *[!a-z0-9._%+@-]*|"") die "the Owner's email in $SECRET_ID is not one plain address; nothing was changed";; esac
local_part=${top%%@*}; local_part=${local_part%%+*}; domain=${top#*@}
mask "$top"   # the address and each alias are masked; never a part alone (a short part would blank the log)
printf '%s' "$local_part" | grep -qE '^[a-z0-9._%-]{1,64}$' && printf '%s' "$domain" | grep -qE '^[a-z0-9-]+(\.[a-z0-9-]+)+$' || die "the Owner's email in $SECRET_ID is not one plain address; nothing was changed"
case "$domain" in example.com|*.example.com) die "the Owner's email in $SECRET_ID is a Sample example.com address: D1 needs the founder's own work address there (the tech lead); nothing was changed";; esac
alias_of() { printf '%s+%s@%s' "$local_part" "$1" "$domain"; }
for p in $PEOPLE; do mask "$(alias_of "${p%%|*}")"; done
info "the base address was read from $SECRET_ID (masked); each person signs in on its plus-alias"

OWNER_FIRM=""; failed=0
# check <jq path>: signs the entry in afresh and checks GET me for this person; 0 when it is $NAME in the right place
check() {
  local got tm firm sid mgr
  got=$(signs_in "$1" "$TMP/b.h")
  [ "$got" = code ] || { echo "FAIL  $SFX: it does not sign in through our doors (the password door: $got)"; return 1; }
  tm=$(me_and_terms "$TMP/b.h")
  [ "$tm" = ok ] || { echo "FAIL  $SFX: ${tm#fail:}"; return 1; }
  read -r firm sid mgr <"$TMP/who"; rm -f "$TMP/who"
  [ -n "$firm" ] && [ -n "$sid" ] || { echo "FAIL  $SFX: GET me names no firm or staff id"; return 1; }
  case "$SFX" in
    owner) [ "$mgr" = 1 ] || { echo "FAIL  $SFX: $NAME does not hold agent/staff:manage (the Owner's role)"; return 1; }; OWNER_FIRM="$firm";;
    caseofficer) [ "$firm" = "$OWNER_FIRM" ] || { echo "FAIL  $SFX: $NAME is not on the Owner's firm (the walk's deactivation step needs one firm)"; return 1; }
      # review nit 2: the walk deactivates the leaver and refuses one who manages staff (check_r15c4_deactivation_walk.ts)
      [ "$mgr" = 0 ] || { echo "FAIL  $SFX: $NAME holds agent/staff:manage; the Case officer the walk deactivates must not (the hand walk invites a Case officer)"; return 1; };;
    firm2) [ "$firm" != "$OWNER_FIRM" ] || { echo "FAIL  $SFX: $NAME is on the Owner's firm, not a second firm"; return 1; };;
  esac
  return 0
}
for p in $PEOPLE; do
  IFS='|' read -r SFX F NAME <<<"$(printf '%s' "$p" | tr '_' ' ')"
  FIELD="$SFX"; WHO="$SFX"; A=$(alias_of "$SFX")
  [ "$F" = - ] && path="" && where="top level" || { path=".$F"; where="\"$F\""; }
  read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" || die "$SECRET_ID could not be read again"
  if [ "$SFX" != owner ] && [ -z "$OWNER_FIRM" ]; then echo "FAIL  $SFX: the Owner was not checked, so its firm is not known; nothing changed for $NAME"; failed=1; continue; fi
  # 1. done already
  if [ "$(jq -r "${path:-.} | .email // empty | strings | ascii_downcase" "$TMP/s.json")" = "$A" ]; then
    check "$path" || { failed=1; [ "$SFX" = owner ] && die "the secret's top level holds the +owner alias, but it does not pass (above); nothing changed: the tech lead decides"; continue; }
    pass "$NAME is already the secret's $where person, signs in and is in the right place"; continue
  fi
  # 3. not staged
  if ! jq -e --arg s "$SFX" '.people[$s] | objects' "$TMP/s.json" >/dev/null 2>&1; then
    warn "$NAME is not staged yet (people.$SFX: the founder's hand walk stages it); the secret's $where is left as it is"
    [ "$SFX" = owner ] && die "the Owner comes first: nothing more is done until the hand walk stages people.owner" 1
    continue
  fi
  # 2. staged: checked, then promoted
  [ "$(jq -r --arg s "$SFX" '.people[$s].email // empty | strings | ascii_downcase' "$TMP/s.json")" = "$A" ] \
    || { echo "FAIL  $SFX: people.$SFX is not on the +$SFX alias of the Owner's address; nothing changed"; failed=1; [ "$SFX" = owner ] && exit 1; continue; }
  check ".people.$SFX" || { failed=1; [ "$SFX" = owner ] && die "the staged Owner does not pass (above); the fields the walks read are unchanged"; continue; }
  pass "the staged $NAME signs in afresh (password, then a code of a later step); GET me names the +$SFX alias, the Film 1 name and the right firm; no terms pending"
  if [ "$DRY" = 1 ]; then pass "DRY RUN: a real run would make $NAME the secret's $where person (the person there now leaves the secret). Nothing was written."; continue; fi
  # breaks B1, B2: exactly the entry just checked ({email, password, totpKey}, nothing else) is promoted, and only while
  # people.<suffix> still holds it; a re-staged or removed entry refuses the write (a rerun checks the new one)
  jq -c --arg s "$SFX" '.people[$s] | {email, password, totpKey}' "$TMP/s.json" >"$TMP/new.json" || die "people.$SFX could not be read again"
  if [ "$F" = - ]; then prog='. as $o | ($o | del(.people[$s])) + $n[0]'
  else prog='. as $o | ($o | del(.people[$s])) + {($f): $n[0]}'; fi
  had=$(jq -r "${path:-.} | objects | .email // empty | strings" "$TMP/s.json" 2>/dev/null); case "$had" in *[!A-Za-z0-9._%+@-]*) had="?";; esac; mask "$had"
  write_secret "select((.people[\$s] | objects | {email, password, totpKey}) == \$n[0]) | $prog | if (.people // {}) == {} then del(.people) else . end" --arg s "$SFX" --arg f "$F" --slurpfile n "$TMP/new.json" \
    || { read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" && jq -e --slurpfile n "$TMP/new.json" "${path:-.} | {email, password, totpKey} == \$n[0]" "$TMP/s.json" >/dev/null 2>&1 \
         || { rm -f "$TMP/new.json"; die "the secret's $where could not be replaced (3 tries, or people.$SFX changed since it was checked); the person there stays in place: run again"; }
         info "a write was not confirmed, but the secret's $where holds $NAME (the write landed; review nit 1)"; }
  read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" || die "$SECRET_ID could not be read again"
  jq -e --slurpfile n "$TMP/new.json" "${path:-.} | {email, password, totpKey} == \$n[0]" "$TMP/s.json" >/dev/null 2>&1 \
    || { rm -f "$TMP/new.json"; die "the write was made, but the secret's $where does not hold $NAME now (another write landed): the tech lead decides"; }
  rm -f "$TMP/new.json"
  pass "the secret's $where is now $NAME on the +$SFX alias"
  [ -z "$had" ] || warn "the person it replaced left the secret but stays active: deactivating staging people waits for STAGING-DISABLE-GRANT (the tech lead)"
done
FIELD="people"
read_secret >/dev/null && mv "$TMP/cur.json" "$TMP/s.json" || die "$SECRET_ID could not be read again"
other=$(jq -r '(.people // {}) | objects | keys[] | select(IN("owner", "caseofficer", "firm2") | not)' "$TMP/s.json" 2>/dev/null | grep -cE '.')
[ "$other" = 0 ] || warn "$other people entry(ies) for no known person (not owner, caseofficer or firm2) are left as they are"
# break S3: the end line says what is true now: how many of the three fields hold their Film 1 alias
n=0; for p in $PEOPLE; do IFS='|' read -r SFX F _ <<<"$p"; [ "$F" = - ] && path="" || path=".$F"
  [ "$(jq -r "${path:-.} | objects | .email // empty | strings | ascii_downcase" "$TMP/s.json" 2>/dev/null)" = "$(alias_of "$SFX")" ] && n=$((n + 1)); done
rm -f "$TMP/s.json"
[ "$failed" = 0 ] || die "one or more people did not finish (their lines above); a rerun finishes what is left"
if [ "$DRY" = 1 ]; then pass "DRY RUN done: nothing was written ($n of 3 fields already hold their Film 1 person)"
elif [ "$n" = 3 ]; then pass "the secret's three fields hold Film 1's people as the hand walk made them; the next staging deploy and staging walk use them"
else pass "$n of 3 fields hold their Film 1 person; the rest wait for the hand walk (the WARN lines above)"; fi
