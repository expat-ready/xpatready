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
#   SMOKE_STAFF_FIRM, SMOKE_STAFF_EMAIL  the stand-in sign-in's body (defaults: the Sample firm and its representative)
# bash 3.2 compatible (the Mac). Needs curl and openssl. Never calls a model; never sends a real credential; US$0.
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
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
fails=0
pass() { echo "PASS  $*"; }
fail() { echo "FAIL  $*"; fails=$((fails + 1)); }
skip() { echo "SKIP  $*"; }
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

if [ "$fails" -gt 0 ]; then echo "deploy-smoke: $fails check(s) failed against $BASE (expected environment $EXPECT)"; exit 1; fi
echo "deploy-smoke: every check passed against $BASE (environment $EXPECT)"
