#!/usr/bin/env bash
# PF-8c: the deploy's smoke test against a deployed stage (deploy.yml runs it after staging and after production; the
# runbook runs it after a rollback). Exit 0 only when every check passes; each check prints PASS, FAIL or SKIP with a
# plain reason, and the last line says how many failed.
#   bash studio/tools/deploy-smoke.sh <url>
#     1. the URL is HTTPS, and plain HTTP to the same host answers only a redirect to HTTPS;
#     2. GET /api/health/ready answers 200 and names the expected environment (`production`; staging runs `test`,
#        Lead 13 ruling 3), never `local` (rev 16.5): a task started with PLATFORM_ENVIRONMENT=local fails here;
#     3. the local stand-in's sign-in issues no token, and a token shaped like the stand-in's answers 401 (rev 16.5);
#     4. GET / loads the web app's first page over HTTPS;
#     5. a firm address resolves to its booking page: GET <firm url>/api/public/site names the address its host
#        starts with, and GET <firm url>/book loads the web app.
# Settings (environment variables; none is a secret):
#   SMOKE_EXPECT_ENVIRONMENT  production (default) or test (staging)
#   SMOKE_FIRM_URL            https://<firm>.<domain> of a firm that exists there; required for production; on staging
#                             without it check 5 is a SKIP (no-domain staging has no firm addresses, R1.24)
#   SMOKE_INSECURE=1          staging's no-domain mode only (self-signed certificate, PF-8b F3); refused for production
#     6. (PF-8cs, staging only) signed in: the smoke staff user signs in through our own sign-in page's two doors
#        (POST /api/platform/session/sign-in with the email and password, then .../sign-in/code with the authenticator
#        code), GET /api/platform/me answers 200 (Home's read), and POST .../session/sign-out ends the session (the
#        same token then answers 401). The user is read from Secrets Manager, `xr/staging/SMOKE_STAFF_TOTP` in
#        ca-central-1, a JSON object {"email", "password", "totpKey"} (totpKey: the authenticator key, base32, as Cognito
#        showed it at set-up), with the AWS credentials of the caller (the deploy's staging role holds the read grant,
#        deploy/cdk/lib/deploy-access.ts SmokeStaffRead). The code is made here (RFC 6238: SHA-1, 6 digits, 30 seconds),
#        the key never leaves a pipe (no command line, no file); no value of the secret, the code or the token is printed.
#        A SKIP names its reason when the secret cannot be had (no aws command, no credentials, the secret absent or
#        not readable) and on production (no smoke staff user there); never a silent PASS. Cognito takes a code once:
#        run it again more than 30 seconds later. With SMOKE_INSECURE=1 (no-domain staging) the password and the code go
#        over a certificate that is not checked (curl -k): the smoke user is a Sample staging user, nothing else.
#    6b. (STAGING-SEED, staging only, REPORT-ONLY: WARN, never FAIL, like check 7) one Sample case on the smoke firm, while
#        check 6's session is live and before check 7: when GET /api/runtime/cases answers an empty list, the smoke user
#        opens ONE Sample case through the app's own door (POST /api/runtime/cases, the Open a case dialog's call: client
#        login Client A (simulated), principal "Sample Seedcase") on the first released combination GET /api/runtime/openable
#        names as ready for cases, with the idempotency key staging-seed-1-<combination>, so the app's own replay makes a
#        second run change nothing (and a list that holds a case opens nothing). With no released combination it prints
#        "WARN  seed: staging holds no released combination" (the tech lead's A2 then carries one, by the app's release
#        path). No id is printed. load-sec3 and checks 7 and 8 need this case (Lead 4 on #6466). Needs check 6's sign-in.
#     7. (QA-1075, staging only, REPORT-ONLY: WARN, never FAIL, so it can never roll staging back) a case read, while
#        check 6's session is live: GET /api/runtime/cases picks the first case, then the case page's own read
#        (GET /api/runtime/cases/<case>/questionnaire?mode=agent; the list itself when there is no case) is sent twice:
#        as after an in-app click (x-actor and x-staff-session, web/src/lib/api.ts) and as a fresh page load or new tab
#        sends it before its session restore has answered (x-actor alone: the access token lives in page memory only,
#        web/src/modules/platform/session.ts). It prints both status codes (and the refusal's code); PASS only when both
#        answer 200. No case id, token or other value is printed. Needs check 6's sign-in; a SKIP says so.
#     8. (SEC-1, P-999, staging only, REPORT-ONLY: WARN, never FAIL, like check 7) the walls between firms, live: a staff
#        user of a second firm ("wall", the object {"email", "password", "totpKey"} inside the same secret, so the staging
#        role's one read grant covers it) signs in through the same two doors while check 6's session (firm A) is live.
#        Firm A adds its one Sample probe lead once (a fixed request id, so every later run re-reads the same lead) and
#        reads its first case, if it has one. Firm B (which must hold the keys the probes need, so a refusal is the wall)
#        then reads and writes the lead and reads the case, by the API each screen calls (the lead page, its timeline, the
#        person's activity, take, close, a note; its own open and closed lead lists; the case page and its questionnaire;
#        nothing is written to the case). Held = the app's 404 with no marker of A's record in it; a 2xx, 409 or 422, or a
#        marker, is "WARN  walls: BREACH ..."; a 403 or anything else is "not shown", never held. A's lead and timeline
#        must read the same afterwards. A's page addresses are INFO lines (the bare web app), not counted. The last line
#        counts the walls held. No id, token or value of the secret is printed.
#     9. (R1.5-PROOF, staging only) a passkey: tools/passkey-smoke.mjs (Node only, no packages) acts as the device: as the
#        smoke staff user it signs in with the password and a code, adds a new passkey through our own passkey routes, signs
#        out, signs in with that passkey through our passkey door and reads Home 200, then removes that passkey so the
#        account ends as it started (also when a step failed). It runs only after check 6 signed in, reads the same secret
#        again and hands it to the script on stdin (never a command line), and waits for a 30-second step later than check
#        6's code (Cognito takes a code once). PASSKEY_GATE below: "warn" prints a refusal as WARN (report only, it never
#        fails the deploy) on its first runs; "fail" once the tech lead says so after two green deploys. A SKIP names its
#        reason (production, check 6 not signed in, no-domain staging (SMOKE_INSECURE=1: passkeys off by design), no node
#        command, the secret not readable again). On a stage with a domain, 503 PASSKEYS_NOT_SET_UP is a refusal (passkeys broke).
#   SMOKE_PASSKEY=off   check 9 is a SKIP (for tests of other checks only; deploy.yml never sets it)
#   SMOKE_STAFF_FIRM, SMOKE_STAFF_EMAIL  the stand-in sign-in's body (defaults: the Sample firm and its representative)
# bash 3.2 compatible (the Mac). Needs curl and openssl (and aws and jq for check 6, and node for check 9). Never calls a model; US$0. Check 6
# sends the staging smoke user's own password to staging only, over the URL given.
set -uo pipefail
BASE="${1:-}"
[ -n "$BASE" ] && [ $# -eq 1 ] || { echo "usage: deploy-smoke.sh <url>   (settings: see the header of this file)" >&2; exit 2; }
BASE="${BASE%/}"
EXPECT="${SMOKE_EXPECT_ENVIRONMENT:-production}"
case "$EXPECT" in production|test) ;; *) echo "SMOKE_EXPECT_ENVIRONMENT must be production or test, not '$EXPECT'" >&2; exit 2;; esac
INSECURE=()
if [ "${SMOKE_INSECURE:-}" = 1 ]; then
  [ "$EXPECT" = production ] && { echo "SMOKE_INSECURE=1 is for no-domain staging only: production must present a real certificate" >&2; exit 2; }
  INSECURE=(-k)
fi
umask 077; TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
fails=0
pass() { echo "PASS  $*"; }
fail() { echo "FAIL  $*"; fails=$((fails + 1)); }
skip() { echo "SKIP  $*"; }
# QA-1075 (check 7), SEC-1 (check 8) and R1.5-PROOF (check 9): a report-only line (counts as no failure)
warn() { echo "WARN  $*"; }
# get <url> <out-file> [curl args]: prints the HTTP status ("000" when nothing answered); headers in <out-file>.h.
get() { curl -sS ${INSECURE[@]+"${INSECURE[@]}"} -o "$2" -D "$2.h" -w '%{http_code}' --max-time 20 "${@:3}" "$1" 2>"$TMP/curl.err" || true; }
why0() { [ "$1" = 000 ] && printf ' (nothing answered: %s)' "$(head -c 160 "$TMP/curl.err" | tr '\n' ' ')"; }
field() { grep -oE "\"$1\":\"[^\"]*\"" "$2" 2>/dev/null | head -1 | sed -E 's/^"[^"]+":"//; s/"$//'; }
b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

# 1. HTTPS only
case "$BASE" in
  https://*)
    pass "https: $BASE is HTTPS"
    plain="http://${BASE#https://}"
    code=$(curl -sS -o /dev/null -D "$TMP/plain.h" -w '%{http_code}' --max-time 20 "$plain/" 2>"$TMP/curl.err" || true)
    loc=$(grep -i '^location:' "$TMP/plain.h" 2>/dev/null | tail -1 | tr -d '\r' | sed 's/^[^:]*: *//')
    case "$code:$loc" in 301:https://*|308:https://*) pass "https: plain HTTP answers $code to $loc";;
      *) fail "https: plain HTTP to the same host answered $code${loc:+ to $loc}, not a redirect to HTTPS$(why0 "$code")";; esac;;
  *) fail "https: $BASE is not HTTPS: a deployed stage is served over HTTPS only";;
esac

# 2. readiness and the environment
code=$(get "$BASE/api/health/ready" "$TMP/ready.json")
env=$(field environment "$TMP/ready.json")
if [ "$code" != 200 ]; then
  fail "ready: GET /api/health/ready answered $code, not 200$(why0 "$code")$(grep -q '"failing"' "$TMP/ready.json" 2>/dev/null && printf ' — failing: %s' "$(grep -oE '"failing":\[[^]]*\]' "$TMP/ready.json")")"
else pass "ready: GET /api/health/ready 200"; fi
if [ "$code" = 000 ]; then fail "environment: not read (nothing answered)"
elif [ -z "$env" ]; then fail "environment: the ready answer names no environment, so this cannot be shown not to be a local stand-in"
elif [ "$env" = local ]; then fail "environment: local — a stand-in configuration (PLATFORM_ENVIRONMENT=local) is never a deployed stage"
elif [ "$env" != "$EXPECT" ]; then fail "environment: $env, expected $EXPECT"
else pass "environment: $env"; fi

# 3. the local stand-in is off
firm="${SMOKE_STAFF_FIRM:-sample-firm}"; email="${SMOKE_STAFF_EMAIL:-representative@sample-firm.example.com}"
code=$(get "$BASE/api/platform/session/local" "$TMP/session.json" -X POST -H 'content-type: application/json' --data "{\"firmKey\":\"$firm\",\"email\":\"$email\",\"secondStep\":true}")
issued=$(field token "$TMP/session.json"); [ -n "$issued" ] || issued=$(field accessToken "$TMP/session.json")
if [ -n "$issued" ]; then fail "stand-in: POST /api/platform/session/local issued a token (answered $code): the local stand-in sign-in is on"
elif [ "$code" = 000 ]; then fail "stand-in: POST /api/platform/session/local: nothing answered$(why0 "$code")"
else pass "stand-in: POST /api/platform/session/local issued no token (answered $code)"; fi
if [ -z "$issued" ]; then
  # A token shaped exactly like the stand-in's (its header, issuer and claims), signed with a random key nobody holds
  now=$(date +%s)
  head='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9' # base64url of {"alg":"HS256","typ":"JWT"}, the stand-in's own header
  body=$(printf '{"iss":"expatready-local-standin","token_use":"access","sub":"smoke","iat":%s,"exp":%s,"auth_time":%s,"amr":["pwd","otp"]}' "$now" $((now + 600)) "$now" | b64url)
  sig=$(openssl rand 32 | b64url)
  issued="$head.$body.$sig"; what="a stand-in-shaped token"
else what="the token the stand-in issued"; fi
code=$(get "$BASE/api/platform/me" "$TMP/me.json" -H "authorization: Bearer $issued")
if [ "$code" = 401 ]; then pass "stand-in: GET /api/platform/me with $what answers 401"
else fail "stand-in: GET /api/platform/me with $what answered $code, not 401$(why0 "$code")"; fi

# 4. the first page, over HTTPS
code=$(get "$BASE/" "$TMP/page.html")
if [ "$code" = 200 ] && grep -q '<div id="root">' "$TMP/page.html"; then
  case "$BASE" in https://*) pass "first page: GET / 200 with the web app's root, over HTTPS";;
    *) fail "first page: GET / 200, but not over HTTPS";; esac
else fail "first page: GET / answered $code$(grep -q '<div id="root">' "$TMP/page.html" 2>/dev/null || echo ' without the web app root')$(why0 "$code")"; fi

# 5. a firm address resolves to its booking page
FIRM="${SMOKE_FIRM_URL:-}"; FIRM="${FIRM%/}"
if [ -z "$FIRM" ]; then
  if [ "$EXPECT" = production ]; then fail "firm address: SMOKE_FIRM_URL is not set (required for production: https://<firm>.<domain>)"
  else skip "firm address: SMOKE_FIRM_URL not set (no-domain staging has no firm addresses, R1.24)"; fi
else
  label=$(printf '%s' "$FIRM" | sed -E 's#^https?://##; s#[.:/].*$##')
  case "$FIRM" in https://*) ;; *) fail "firm address: $FIRM is not HTTPS";; esac
  code=$(get "$FIRM/api/public/site" "$TMP/site.json")
  got=$(field webAddress "$TMP/site.json")
  if [ "$code" = 200 ] && [ "$got" = "$label" ]; then pass "firm address: $FIRM is firm address '$got'"
  else fail "firm address: GET $FIRM/api/public/site answered $code${got:+ naming "$got"}, not firm address '$label'$(why0 "$code")"; fi
  code=$(get "$FIRM/book" "$TMP/book.html")
  if [ "$code" = 200 ] && grep -q '<div id="root">' "$TMP/book.html"; then pass "firm address: GET $FIRM/book loads the booking page"
  else fail "firm address: GET $FIRM/book answered $code$(why0 "$code")"; fi
fi

# 6. signed in (PF-8cs): the smoke staff user, through our own sign-in page, then signed out
SMOKE_TOTP_SECRET_ID="xr/staging/SMOKE_STAFF_TOTP"   # deploy/cdk/lib/deploy-access.ts SMOKE_STAFF_SECRET_ID (the read grant)
# hexbin <hex>: the bytes (printf is a shell builtin: nothing reaches a command line)
hexbin() { printf "$(printf '%s' "$1" | sed 's/../\\x&/g')"; }
hexof() { od -An -v -tx1 | tr -d ' \n'; }
# b32hex <base32>: the key's bytes as hex (RFC 4648 alphabet; spaces, padding and case ignored); 1 on a bad character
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
# hmac_sha1 <hex key, at most 64 bytes> <hex message>: RFC 2104 over `openssl dgst -sha1 -binary` on stdin only
hmac_sha1() {
  local k="$1" ip="" op="" i b inner
  while [ ${#k} -lt 128 ]; do k="${k}00"; done
  for ((i = 0; i < 128; i += 2)); do b=$((16#${k:i:2})); ip="$ip$(printf '%02x' $((b ^ 54)))"; op="$op$(printf '%02x' $((b ^ 92)))"; done
  inner=$( { hexbin "$ip"; hexbin "$2"; } | openssl dgst -sha1 -binary | hexof)
  { hexbin "$op"; hexbin "$inner"; } | openssl dgst -sha1 -binary | hexof
}
# totp <hex key> <step>: the 6-digit code (RFC 6238 over RFC 4226's dynamic truncation)
totp() {
  local d o
  d=$(hmac_sha1 "$1" "$(printf '%016x' "$2")"); o=$((16#${d:38:2} & 15))
  printf '%06d' $(( (16#${d:o*2:8} & 2147483647) % 1000000 ))
}
signed6=no; step6=-1   # check 9 runs only after check 6 signed in, with a code of a later step than check 6's
signed_in() {
  if [ "$EXPECT" = production ]; then skip "signed-in: production has no smoke staff user (PF-8cs signs in on staging only)"; return; fi
  command -v aws >/dev/null 2>&1 || { skip "signed-in: the aws command is not installed here, so $SMOKE_TOTP_SECRET_ID cannot be read"; return; }
  local secret err code step attempt token key hex now detail
  secret=$(aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SMOKE_TOTP_SECRET_ID" --query SecretString --output text 2>"$TMP/aws.err") || {
    err=$(grep -oE 'ResourceNotFoundException|AccessDeniedException|Unable to locate credentials|ExpiredToken[A-Za-z]*|InvalidClientTokenId|[A-Z][A-Za-z]+Exception' "$TMP/aws.err" | head -1)
    case "$err" in
      ResourceNotFoundException) skip "signed-in: the secret $SMOKE_TOTP_SECRET_ID does not exist (make the smoke staff user: RUNBOOK-deploy.md §2)";;
      AccessDeniedException) skip "signed-in: these AWS credentials may not read $SMOKE_TOTP_SECRET_ID (it is absent, or the staging role's read grant SmokeStaffRead is not deployed yet)";;
      "Unable to locate credentials") skip "signed-in: no AWS credentials here, so $SMOKE_TOTP_SECRET_ID cannot be read";;
      ExpiredToken*|InvalidClientTokenId) skip "signed-in: the AWS credentials here are expired or not valid ($err), so $SMOKE_TOTP_SECRET_ID cannot be read";;
      *) fail "signed-in: reading $SMOKE_TOTP_SECRET_ID failed (${err:-no error code in the aws answer})";;
    esac; return; }
  command -v jq >/dev/null 2>&1 || { secret=""; fail "signed-in: jq is not installed here, so the smoke staff user cannot be read from $SMOKE_TOTP_SECRET_ID"; return; }
  printf '%s' "$secret" | jq -ce '{email, password} | select((.email | type) == "string" and (.password | type) == "string")' >"$TMP/signin.json" 2>/dev/null \
    && key=$(printf '%s' "$secret" | jq -re '.totpKey | strings' 2>/dev/null) \
    || { rm -f "$TMP/signin.json"; fail "signed-in: $SMOKE_TOTP_SECRET_ID is not a JSON object with the text fields email, password and totpKey"; return; }
  # SEC-1 (check 8): the second firm's staff user, when the secret holds one; the key stays in a variable, never a file
  wall_key=""
  if printf '%s' "$secret" | jq -e 'has("wall")' >/dev/null 2>&1; then
    printf '%s' "$secret" | jq -ce '.wall | {email, password} | select((.email | type) == "string" and (.password | type) == "string")' >"$TMP/wall-signin.json" 2>/dev/null \
      && wall_key=$(printf '%s' "$secret" | jq -re '.wall.totpKey | strings | select(length > 0)' 2>/dev/null) || { rm -f "$TMP/wall-signin.json"; wall_key=-; }
    # the same person as the smoke user: refused before any sign-in (break F4)
    [ "$wall_key" != - ] && printf '%s' "$secret" | jq -e '(.wall.email | ascii_downcase) == (.email | ascii_downcase)' >/dev/null 2>&1 && wall_key="="
  fi
  secret=""
  hex=$(b32hex "$key") && [ -n "$hex" ] && [ ${#hex} -le 128 ] || { rm -f "$TMP/signin.json"; fail "signed-in: the totpKey in $SMOKE_TOTP_SECRET_ID is not a base32 key of 1 to 64 bytes"; return; }
  key=""
  # door 1: email and password (the body from a file, so the password is on no command line)
  code=$(get "$BASE/api/platform/session/sign-in" "$TMP/door1.json" -X POST -H 'content-type: application/json' --data-binary @"$TMP/signin.json")
  rm -f "$TMP/signin.json"
  step=$(field step "$TMP/door1.json"); attempt=$(field attempt "$TMP/door1.json")
  if [ "$code" != 200 ] || [ -z "$attempt" ]; then
    detail=$(field detail "$TMP/door1.json")
    fail "signed-in: the password door (POST /api/platform/session/sign-in) answered $code${detail:+: $detail}$(why0 "$code")"; return
  fi
  if [ "$step" != code ]; then fail "signed-in: the password door asked for step '${step:-none}', not 'code': the smoke staff user has not finished setting up the authenticator app"; return; fi
  # door 2: the authenticator code, made from a 30-second step with at least 3 seconds left
  now=$(date +%s); if [ $((now % 30)) -ge 27 ]; then sleep $((30 - now % 30)); now=$(date +%s); fi
  step6=$((now / 30))
  printf '{"attempt":"%s","code":"%s"}' "$attempt" "$(totp "$hex" $((now / 30)))" >"$TMP/door2.in"
  hex=""
  code=$(get "$BASE/api/platform/session/sign-in/code" "$TMP/door2.json" -X POST -H 'content-type: application/json' --data-binary @"$TMP/door2.in")
  rm -f "$TMP/door2.in"
  token=$(field token "$TMP/door2.json")
  if [ "$code" != 200 ] || [ -z "$token" ]; then
    detail=$(field detail "$TMP/door2.json")
    fail "signed-in: the authenticator code was refused (POST /api/platform/session/sign-in/code answered $code${detail:+: $detail})$(why0 "$code")"; return
  fi
  printf 'authorization: Bearer %s\n' "$token" >"$TMP/bearer.h"; printf 'x-staff-session: %s\n' "$token" >"$TMP/staff.h"; token=""
  code=$(get "$BASE/api/platform/me" "$TMP/me6.json" -H @"$TMP/bearer.h")
  if [ "$code" = 200 ]; then signed6=yes; pass "signed-in: the smoke staff user signed in through our own sign-in page (password, then authenticator code) and GET /api/platform/me answers 200 (Home)"
  else fail "signed-in: signed in, but GET /api/platform/me answered $code, not 200$(why0 "$code")"; fi
  # checks 6b, 7 and 8 only on a session Home accepted (Copilot on #6516): a failed GET me opens no case, and their SKIPs stay
  if [ "$signed6" = yes ]; then
    case_seed   # check 6b (STAGING-SEED): one Sample case when the list is empty, before checks 7 and 8 read one
    case_read   # check 7, while the session is live (before the sign-out below)
    walls       # check 8, the same
  fi
  rm -f "$TMP/staff.h"
  code=$(get "$BASE/api/platform/session/sign-out" "$TMP/out6.json" -X POST -H @"$TMP/bearer.h")
  if [ "$code" != 200 ]; then fail "signed-in: POST /api/platform/session/sign-out answered $code, not 200$(why0 "$code")"; rm -f "$TMP/bearer.h"; return; fi
  code=$(get "$BASE/api/platform/me" "$TMP/me6b.json" -H @"$TMP/bearer.h")
  rm -f "$TMP/bearer.h"
  if [ "$code" = 401 ]; then pass "signed-in: signed out: POST /api/platform/session/sign-out 200, and the same token then answers 401"
  else fail "signed-in: after sign-out the same token answered $code on GET /api/platform/me, not 401$(why0 "$code")"; fi
}
# 6b. one Sample case on the smoke firm (STAGING-SEED, Lead 4 on #6466 option A1; REPORT-ONLY: warn, never fail)
seed6=no
SEED_KEY="staging-seed-1-"   # + the combination id: the app's own idempotency replay, so a second run opens nothing
SEED_PRINCIPAL="Sample Seedcase"
# cases_on <file>: how many cases a case list holds on its first page, or nothing when it is not a case list
cases_on() { jq -re '(.cases | arrays | length) // empty' "$1" 2>/dev/null; }
case_seed() {
  seed6=yes
  local list n code all ready cid
  list=$(get "$BASE/api/runtime/cases" "$TMP/seed-list.json" -H 'x-actor: user-A' -H @"$TMP/staff.h")
  n=$(cases_on "$TMP/seed-list.json")
  if [ "$list" != 200 ] || [ -z "$n" ]; then warn "seed: GET /api/runtime/cases answered $list$( [ "$list" = 200 ] && printf ' with no case list')$(problem_code "$TMP/seed-list.json" | sed 's/^./ &/'), so no Sample case was opened (report only, STAGING-SEED)"; return; fi
  if [ "$n" -gt 0 ]; then pass "seed: the smoke firm holds a case (GET /api/runtime/cases: $n on its first page), so none was opened"; return; fi
  code=$(get "$BASE/api/runtime/openable" "$TMP/seed-open.json" -H 'x-actor: user-A' -H @"$TMP/staff.h")
  all=$(jq -re 'arrays | length' "$TMP/seed-open.json" 2>/dev/null)
  if [ "$code" != 200 ] || [ -z "$all" ]; then warn "seed: the smoke firm has no case, and GET /api/runtime/openable answered $code$(problem_code "$TMP/seed-open.json" | sed 's/^./ &/'), so no Sample case was opened (report only, STAGING-SEED)"; return; fi
  ready=$(jq -r '[.[] | select(.startable == true)] | length' "$TMP/seed-open.json" 2>/dev/null)
  cid=$(jq -r '[.[] | select(.startable == true) | .combination_id | strings | select(test("^[0-9a-fA-F-]{36}$"))][0] // empty' "$TMP/seed-open.json" 2>/dev/null)
  if [ "$all" = 0 ]; then warn "seed: staging holds no released combination, so the smoke firm's case list stays empty (a case opens only on a released configuration; A2 on #6466 carries one) (report only, STAGING-SEED)"; return; fi
  if [ -z "$cid" ]; then warn "seed: staging holds $all released combination(s), none ready for cases (${ready:-0} startable), so no Sample case was opened (report only, STAGING-SEED)"; return; fi
  jq -nc --arg c "$cid" --arg k "$SEED_KEY" --arg p "$SEED_PRINCIPAL" '{combinationId: $c, clientActor: "user-P", principal: {displayName: $p}, idempotencyKey: ($k + $c)}' >"$TMP/seed-case.json"
  cid=""
  code=$(get "$BASE/api/runtime/cases" "$TMP/seed-made.json" -X POST -H 'content-type: application/json' -H 'x-actor: user-A' -H @"$TMP/staff.h" --data-binary @"$TMP/seed-case.json")
  rm -f "$TMP/seed-case.json"
  case "$code" in
    200|201) ;;
    *) warn "seed: POST /api/runtime/cases answered $code$(problem_code "$TMP/seed-made.json" | sed 's/^./ &/')$(f=$(field detail "$TMP/seed-made.json"); [ -n "$f" ] || f=$(field message "$TMP/seed-made.json"); [ -n "$f" ] && printf ': %s' "$f"), so no Sample case was opened (report only, STAGING-SEED)"; return;;
  esac
  list=$(get "$BASE/api/runtime/cases" "$TMP/seed-list.json" -H 'x-actor: user-A' -H @"$TMP/staff.h")
  n=$(cases_on "$TMP/seed-list.json")
  if [ "$list" = 200 ] && [ -n "$n" ] && [ "$n" -gt 0 ]; then pass "seed: one Sample case opened on the smoke firm through POST /api/runtime/cases ($code), and the case list now holds $n"
  else warn "seed: POST /api/runtime/cases answered $code, but the case list then answered $list with ${n:-no} case(s) (report only, STAGING-SEED)"; fi
}
# 7. a case read after a click and as a fresh page load (QA-1075; REPORT-ONLY: warn, never fail)
case7=no
# problem_code <file>: the refusal's code (letters and _ only), or nothing
problem_code() { field code "$1" | tr -cd 'A-Z_' | head -c 60; }
case_read() {
  case7=yes
  local list id path what click fresh fcode
  list=$(get "$BASE/api/runtime/cases" "$TMP/cases7.json" -H 'x-actor: user-A' -H @"$TMP/staff.h")
  id=$(grep -oE '"id":"[A-Za-z0-9_-]{1,80}"' "$TMP/cases7.json" 2>/dev/null | head -1 | sed -E 's/^"id":"//; s/"$//')
  if [ "$list" = 200 ] && [ -n "$id" ]; then
    path="/api/runtime/cases/$id/questionnaire?mode=agent"; what="one case (the case page's read, GET /api/runtime/cases/<case>/questionnaire?mode=agent)"
    click=$(get "$BASE$path" "$TMP/click7.json" -H 'x-actor: user-A' -H @"$TMP/staff.h")
  else
    path="/api/runtime/cases"; what="the case list (GET /api/runtime/cases answered $list, so no case was opened)"
    click=$list
  fi
  id=""
  # a fresh page load or new tab: x-actor alone (its staff session is not restored yet; the refresh cookie is not sent here)
  fresh=$(get "$BASE$path" "$TMP/fresh7.json" -H 'x-actor: user-A')
  fcode=$(problem_code "$TMP/fresh7.json")
  if [ "$click" = 200 ] && [ "$fresh" = 200 ]; then pass "case-read: $what: after a click 200; as a fresh page load or new tab 200"
  else warn "case-read: $what: after a click $click; as a fresh page load or new tab (no staff session header yet) $fresh${fcode:+ $fcode} (report only, QA-1075: never fails the deploy)"; fi
}
# 8. the walls between firms, live (SEC-1, P-999; REPORT-ONLY: warn, never fail)
walls8=no
WALL_PROBE_REQUEST="5ec1a11d-0000-4000-8000-000000000001"   # the probe lead's fixed request id: every run reuses one lead
WALL_PROBE_NAME="Wallprobe"                                   # the probe lead's family name
WALL_REASON="5ec1a11d-0000-4000-8000-0000000000c1"            # a uuid-shaped close reason no firm has (a reached close is a 4xx other than 404)
held=0; probes=0; same_staff=no
# wall_probe <label> <status> <file>: held only when the wall answered: the app's 404 (not a route the app lacks: Nest's
# "Cannot GET ...") holding no marker of firm A's record (the lead's name and email, A's lead, person and case ids:
# $TMP/markers, case-insensitive, read from a file so no id is on a command line). 2xx, 409 or 422 (the app found A's
# record: take's "X already has this lead", close's reason check) or a marker in the answer → BREACH. 403 (a missing
# permission or licence: PF-4's guard, so the wall was never reached), 401 and the rest → "not shown", never held.
wall_probe() {
  probes=$((probes + 1))
  local seen=no code; grep -qiF -f "$TMP/markers" "$3" 2>/dev/null && seen=yes
  code=$(problem_code "$3")
  if [ "$2" = 404 ] && grep -Eq 'Cannot (GET|POST)' "$3" 2>/dev/null; then
    warn "walls: firm B $1: not shown: the app has no such route (404 Cannot ...) (report only, SEC-1)"; return
  fi
  case "$2:$seen" in
    404:no) held=$((held + 1)); pass "walls: firm B $1: refused (404${code:+ $code}), nothing of firm A's record";;
    2??:*|409:*|422:*|*:yes) warn "walls: BREACH firm B $1: answered $2${code:+ $code}$( [ "$seen" = yes ] && printf ', and the answer holds firm A'"'"'s record'), so firm B reached firm A's record (report only, SEC-1)";;
    *) warn "walls: firm B $1: not shown: answered $2${code:+ $code}, not the wall's 404 (a 403 is a missing permission: the wall was not reached)$(why0 "$2") (report only, SEC-1)";;
  esac
}
# a_state <out>: firm A's own view of its probe lead (the lead and its timeline, where notes, takes and closes show), hashed
a_state() {
  local c1 c2
  c1=$(get "$BASE/api/front-office/leads/$lead" "$TMP/a1.json" -H @"$TMP/bearer.h"); c2=$(get "$BASE/api/front-office/leads/$lead/timeline" "$TMP/a2.json" -H @"$TMP/bearer.h")
  if [ "$c1" = 200 ] && [ "$c2" = 200 ]; then { jq -S -c . "$TMP/a1.json"; jq -S -c . "$TMP/a2.json"; } 2>/dev/null | openssl dgst -sha256 | sed 's/^.* //' >"$1"
  else echo "unread $c1 $c2" >"$1"; fi
}
walls() {
  walls8=yes
  if [ -z "$wall_key" ]; then skip "walls: $SMOKE_TOTP_SECRET_ID holds no second firm's staff user (its \"wall\" field: RUNBOOK-deploy.md §2, SEC-1)"; return; fi
  if [ "$wall_key" = - ]; then wall_key=""; warn "walls: the \"wall\" field of $SMOKE_TOTP_SECRET_ID is not an object with the text fields email, password and totpKey (report only, SEC-1)"; return; fi
  if [ "$wall_key" = = ]; then wall_key=""; rm -f "$TMP/wall-signin.json"; warn "walls: the \"wall\" user is the smoke user (the same email): it must be a staff member of another firm (report only, SEC-1)"; return; fi
  local hex code step attempt now detail meA meB fA fB sA sB lead person case_id list path k missing
  hex=$(b32hex "$wall_key") && [ -n "$hex" ] && [ ${#hex} -le 128 ] || { wall_key=""; rm -f "$TMP/wall-signin.json"; warn "walls: the wall user's totpKey is not a base32 key of 1 to 64 bytes (report only, SEC-1)"; return; }
  wall_key=""
  code=$(get "$BASE/api/platform/session/sign-in" "$TMP/wdoor1.json" -X POST -H 'content-type: application/json' --data-binary @"$TMP/wall-signin.json")
  rm -f "$TMP/wall-signin.json"
  step=$(field step "$TMP/wdoor1.json"); attempt=$(field attempt "$TMP/wdoor1.json")
  if [ "$code" != 200 ] || [ "$step" != code ] || [ -z "$attempt" ]; then
    detail=$(field detail "$TMP/wdoor1.json")
    warn "walls: the wall user's password door answered $code${step:+ (step $step)}${detail:+: $detail}$(why0 "$code") (report only, SEC-1)"; return
  fi
  now=$(date +%s); if [ $((now % 30)) -ge 27 ]; then sleep $((30 - now % 30)); now=$(date +%s); fi
  printf '{"attempt":"%s","code":"%s"}' "$attempt" "$(totp "$hex" $((now / 30)))" >"$TMP/wdoor2.in"
  hex=""
  code=$(get "$BASE/api/platform/session/sign-in/code" "$TMP/wdoor2.json" -X POST -H 'content-type: application/json' --data-binary @"$TMP/wdoor2.in")
  rm -f "$TMP/wdoor2.in"
  if [ "$code" != 200 ] || [ -z "$(field token "$TMP/wdoor2.json")" ]; then
    detail=$(field detail "$TMP/wdoor2.json"); rm -f "$TMP/wdoor2.json"
    warn "walls: the wall user's authenticator code was refused ($code${detail:+: $detail})$(why0 "$code") (report only, SEC-1)"; return
  fi
  printf 'authorization: Bearer %s\n' "$(field token "$TMP/wdoor2.json")" >"$TMP/bearerB.h"
  printf 'x-staff-session: %s\n' "$(field token "$TMP/wdoor2.json")" >"$TMP/staffB.h"
  rm -f "$TMP/wdoor2.json"
  # two firms and two people, or nothing to show (and never sign the smoke user out through the wall user: break F4)
  meA=$(get "$BASE/api/platform/me" "$TMP/meA8.json" -H @"$TMP/bearer.h"); meB=$(get "$BASE/api/platform/me" "$TMP/meB8.json" -H @"$TMP/bearerB.h")
  fA=$(field firmId "$TMP/meA8.json"); fB=$(field firmId "$TMP/meB8.json")
  sA=$(jq -r '.staffId // empty | tostring' "$TMP/meA8.json" 2>/dev/null); sB=$(jq -r '.staffId // empty | tostring' "$TMP/meB8.json" 2>/dev/null)
  if [ -z "$sA" ] || [ "$sA" = "$sB" ]; then same_staff=yes; fi
  if [ "$meA" != 200 ] || [ "$meB" != 200 ] || [ -z "$fA" ] || [ -z "$fB" ]; then warn "walls: GET /api/platform/me answered $meA (firm A) and $meB (firm B) (report only, SEC-1)"; walls_out; return; fi
  if [ "$fA" = "$fB" ]; then warn "walls: the smoke user and the wall user are staff of the same firm, so no wall can be shown: the wall user must be another firm's (report only, SEC-1)"; walls_out; return; fi
  pass "walls: two firms signed in: the smoke user (firm A) and the wall user (firm B), each through our own sign-in page"
  # firm B holds the keys the probes need, so its refusals are the wall and not a missing permission (review r1 Important 1)
  missing=""
  for k in agent/prospect:show agent/prospect:create agent/prospect:edit agent/client:show; do
    jq -e --arg k "$k" '.keys | index($k)' "$TMP/meB8.json" >/dev/null 2>&1 || missing="$missing $k"
  done
  if [ -n "$missing" ]; then warn "walls: the wall user lacks the permission key(s)$missing, so its refusals would not show the wall: make it its firm's Owner (report only, SEC-1)"; walls_out; return; fi
  # firm A's probe lead: added once, re-read on every later run (the same request id and the same details)
  code=$(get "$BASE/api/front-office/leads" "$TMP/leadA.json" -X POST -H 'content-type: application/json' -H @"$TMP/bearer.h" \
    --data '{"requestId":"'"$WALL_PROBE_REQUEST"'","givenNames":"Sample","familyName":"'"$WALL_PROBE_NAME"'","email":"wallprobe@sample-firm.example.com","source":"Referral","note":null,"confirmedNew":true}')
  lead=$(jq -r '.id // empty | strings' "$TMP/leadA.json" 2>/dev/null | tr -cd 'A-Za-z0-9-' | head -c 80)
  person=$(jq -r '.person.id // empty | strings' "$TMP/leadA.json" 2>/dev/null | tr -cd 'A-Za-z0-9-' | head -c 80)
  case "$code" in 200|201) ;; *) lead="";; esac
  if [ -z "$lead" ]; then warn "walls: firm A's probe lead could not be added or re-read (POST /api/front-office/leads answered $code $(problem_code "$TMP/leadA.json")) (report only, SEC-1)"; walls_out; return; fi
  list=$(get "$BASE/api/runtime/cases" "$TMP/casesA8.json" -H 'x-actor: user-A' -H @"$TMP/staff.h")
  case_id=$(grep -oE '"id":"[A-Za-z0-9_-]{1,80}"' "$TMP/casesA8.json" 2>/dev/null | head -1 | sed -E 's/^"id":"//; s/"$//')
  # the markers of firm A's record, in a file (case-insensitive, fixed strings): name, email, ids
  printf '%s\n' "$WALL_PROBE_NAME" "wallprobe@sample-firm.example.com" "$lead" ${person:+"$person"} ${case_id:+"$case_id"} >"$TMP/markers"
  a_state "$TMP/before.sum"
  if grep -q '^unread' "$TMP/before.sum" || ! grep -qi "$WALL_PROBE_NAME" "$TMP/a1.json"; then warn "walls: control: firm A could not read its own probe lead and its timeline ($(cat "$TMP/before.sum")) (report only, SEC-1)"; walls_out; return; fi
  pass "walls: control: firm A reads its own probe lead and its timeline (200)"
  # firm B, by the API each screen calls (the leads routes declare permission keys: Bearer, as the browser sends them)
  wall_probe "reads firm A's lead (the lead page, GET /api/front-office/leads/<A's lead>)" "$(get "$BASE/api/front-office/leads/$lead" "$TMP/p1.json" -H @"$TMP/bearerB.h")" "$TMP/p1.json"
  wall_probe "reads firm A's lead timeline (GET /api/front-office/leads/<A's lead>/timeline)" "$(get "$BASE/api/front-office/leads/$lead/timeline" "$TMP/p2.json" -H @"$TMP/bearerB.h")" "$TMP/p2.json"
  if [ -n "$person" ]; then wall_probe "reads firm A's person's activity (GET /api/front-office/people/<A's person>/engagement)" "$(get "$BASE/api/front-office/people/$person/engagement" "$TMP/p3.json" -H @"$TMP/bearerB.h")" "$TMP/p3.json"
  else warn "walls: firm A's probe lead answered no person id, so the person's activity wall was not shown (report only, SEC-1)"; fi
  wall_probe "takes firm A's lead (POST /api/front-office/leads/<A's lead>/take)" "$(get "$BASE/api/front-office/leads/$lead/take" "$TMP/p4.json" -X POST -H 'content-type: application/json' -H @"$TMP/bearerB.h" --data '{}')" "$TMP/p4.json"
  wall_probe "closes firm A's lead (POST /api/front-office/leads/<A's lead>/close)" "$(get "$BASE/api/front-office/leads/$lead/close" "$TMP/p5.json" -X POST -H 'content-type: application/json' -H @"$TMP/bearerB.h" --data '{"reasonId":"'"$WALL_REASON"'","note":"SEC-1: must not land"}')" "$TMP/p5.json"
  wall_probe "adds a note to firm A's lead (POST /api/front-office/leads/<A's lead>/notes)" "$(get "$BASE/api/front-office/leads/$lead/notes" "$TMP/p6.json" -X POST -H 'content-type: application/json' -H @"$TMP/bearerB.h" --data '{"text":"SEC-1: must not land"}')" "$TMP/p6.json"
  # firm B's own lead lists (the Leads screen: open and closed) never name A's lead
  for path in all closed; do
    probes=$((probes + 1)); code=$(get "$BASE/api/front-office/leads?view=$path" "$TMP/p7.json" -H @"$TMP/bearerB.h")
    if [ "$code" = 200 ] && ! grep -qiF -f "$TMP/markers" "$TMP/p7.json"; then held=$((held + 1)); pass "walls: firm B's lead list (GET /api/front-office/leads?view=$path, 200) does not hold firm A's lead"
    elif [ "$code" = 200 ]; then warn "walls: BREACH firm B's lead list (view=$path) holds firm A's lead (report only, SEC-1)"
    else warn "walls: firm B's lead list (view=$path) answered $code, so it could not be read (report only, SEC-1)"; fi
  done
  # A's case: reads only (a real case of firm A, so nothing is written to it: break F2)
  if [ "$list" = 200 ] && [ -n "$case_id" ]; then
    wall_probe "reads firm A's case (the case page, GET /api/runtime/cases/<A's case> with its own staff session, as the browser sends it)" "$(get "$BASE/api/runtime/cases/$case_id" "$TMP/p8.json" -H 'x-actor: user-A' -H @"$TMP/staffB.h")" "$TMP/p8.json"
    wall_probe "reads firm A's case questionnaire (GET /api/runtime/cases/<A's case>/questionnaire?mode=agent)" "$(get "$BASE/api/runtime/cases/$case_id/questionnaire?mode=agent" "$TMP/p9.json" -H 'x-actor: user-A' -H @"$TMP/staffB.h")" "$TMP/p9.json"
  else
    warn "walls: firm A has no case on staging (GET /api/runtime/cases answered $list), so the case wall was not shown live (report only, SEC-1)"
  fi
  case_id=""
  # by URL (information, not counted: every address serves the same bare web app; the record only ever comes from the
  # API calls above, which are the walls)
  for path in "/front-office/leads/$lead" "/front-office/prospects/$lead"; do
    code=$(get "$BASE$path" "$TMP/u.html" -H @"$TMP/bearerB.h")
    if grep -qi "$WALL_PROBE_NAME" "$TMP/u.html" 2>/dev/null; then probes=$((probes + 1)); warn "walls: BREACH firm B on firm A's ${path%/*}/<A's lead> address: the page holds firm A's record (report only, SEC-1)"
    else echo "INFO  walls: firm B types firm A's ${path%/*}/<A's lead> address: answered $code, the bare web app, nothing of firm A's record (the screen's data is the API read above)"; fi
  done
  # firm A's lead and its timeline read the same after firm B's writes (a landed note, take or close shows there: break F1)
  probes=$((probes + 1)); a_state "$TMP/after.sum"
  if ! grep -q '^unread' "$TMP/after.sum" && cmp -s "$TMP/before.sum" "$TMP/after.sum" && ! grep -qi "must not land" "$TMP/a1.json" "$TMP/a2.json"; then held=$((held + 1)); pass "walls: firm A's probe lead and its timeline read the same after firm B's writes"
  else warn "walls: BREACH? firm A's probe lead or its timeline changed while firm B wrote to it ($(head -c 20 "$TMP/after.sum")) (report only, SEC-1)"; fi
  lead=""; person=""; rm -f "$TMP/markers"
  walls_out
}
# walls_out: firm B signs out (not when it is the smoke user's own staff member: a sign-out ends every session of that
# person, check 6's too, break F4); the count
walls_out() {
  local code
  if [ "$same_staff" = no ]; then
    code=$(get "$BASE/api/platform/session/sign-out" "$TMP/outB.json" -X POST -H @"$TMP/bearerB.h")
    [ "$code" = 200 ] || warn "walls: the wall user's sign-out answered $code (report only, SEC-1)"
  else warn "walls: the wall user signed in as the smoke user's own staff member: not signed out here (that would end check 6's session too) (report only, SEC-1)"; fi
  rm -f "$TMP/bearerB.h" "$TMP/staffB.h"
  if [ "$probes" -gt 0 ]; then
    if [ "$held" = "$probes" ]; then pass "walls: $held of $probes walls held between firm A and firm B on $BASE"
    else warn "walls: $held of $probes walls held between firm A and firm B on $BASE (report only, SEC-1)"; fi
  fi
}
signed_in
[ "$seed6" = yes ] || skip "seed: needs check 6's signed-in session (STAGING-SEED, report only)"
[ "$case7" = yes ] || skip "case-read: needs check 6's signed-in session (QA-1075, report only)"
[ "$walls8" = yes ] || skip "walls: needs check 6's signed-in session (SEC-1, report only)"

# 9. a passkey (R1.5-PROOF): added, signed in with, removed, by tools/passkey-smoke.mjs acting as the device
PASSKEY_GATE=warn   # R1.5-PROOF: report only on its first runs; becomes fail after two green deploys (the tech lead says when)
gate() { if [ "$PASSKEY_GATE" = fail ]; then fail "$*"; else warn "$* (report only, R1.5-PROOF: never fails the deploy yet)"; fi; }
passkey_proof() {
  if [ "$EXPECT" = production ]; then skip "passkey: production has no smoke staff user (R1.5-PROOF runs on staging only)"; return; fi
  [ "$signed6" = yes ] || { skip "passkey: needs check 6's password sign-in to have passed first (R1.5-PROOF)"; return; }
  # review r1 nit 3: a stage with no domain has passkeys off by design (deploy/cdk/lib/service.ts: no relying party)
  # SMOKE_PASSKEY=off: a test of another check (check_sec1_walls_smoke.ts) runs this file with node on PATH against a fake
  # with no passkey routes; deploy.yml never sets it
  if [ "${SMOKE_PASSKEY:-on}" = off ]; then skip "passkey: turned off for this run (SMOKE_PASSKEY=off; R1.5-PROOF)"; return; fi
  if [ "${SMOKE_INSECURE:-}" = 1 ]; then skip "passkey: no-domain staging (SMOKE_INSECURE=1) has passkeys off by design (R1.5-PROOF)"; return; fi
  command -v node >/dev/null 2>&1 || { skip "passkey: the node command is not installed here (R1.5-PROOF)"; return; }
  local secret rc line said=no
  secret=$(aws secretsmanager get-secret-value --region ca-central-1 --secret-id "$SMOKE_TOTP_SECRET_ID" --query SecretString --output text 2>/dev/null) \
    || { skip "passkey: $SMOKE_TOTP_SECRET_ID could not be read a second time (R1.5-PROOF)"; return; }
  # the secret goes to the script on stdin (printf is a builtin: no command line holds it)
  printf '%s' "$secret" | SMOKE_TOTP_USED_STEP="$step6" node "$(cd "$(dirname "$0")" && pwd)/passkey-smoke.mjs" "$BASE" >"$TMP/passkey.out" 2>"$TMP/passkey.err"; rc=$?
  secret=""
  while IFS= read -r line; do
    case "$line" in
      "ok "*) pass "passkey: ${line#ok }";;
      "no "*) said=yes; gate "passkey: ${line#no }";;
    esac
  done <"$TMP/passkey.out"
  if [ "$rc" -ne 0 ] && [ "$said" = no ]; then gate "passkey: tools/passkey-smoke.mjs ended with exit $rc ($(head -1 "$TMP/passkey.err" | head -c 160))"; fi
  rm -f "$TMP/passkey.out" "$TMP/passkey.err"
}
passkey_proof

if [ "$fails" -gt 0 ]; then echo "deploy-smoke: $fails check(s) failed against $BASE (expected environment $EXPECT)"; exit 1; fi
echo "deploy-smoke: every check passed against $BASE (environment $EXPECT)"
