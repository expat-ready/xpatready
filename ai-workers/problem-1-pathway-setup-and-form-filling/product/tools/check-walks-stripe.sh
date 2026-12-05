#!/usr/bin/env bash
# R1.57 (P-920): walks-stripe.yml's j_57 job, its own self-check (the job runs this first; run it anywhere too).
# Each marked block of the job is cut from the workflow and run as the job runs it, under bash:
#   1. account-check passes a connected account id and fails, in words, on an empty value (its own words) and on each
#      value that is not acct_ then 1 to 64 letters or digits;
#   2. key-check is j_91's key check word for word (title aside), passes an sk_test_ key and fails on any other;
#   3. j57-on-main says walk=1 when tests/journeys/j_57.ts is there, and skips with a notice and a summary line when not.
# Then the job's shape: main only, after j_91 whatever its verdict, the environment stripe-test, the account from
# vars.J57_STRIPE_ACCOUNT in exactly its two steps (never a secret), the connected-accounts webhook secret made, masked
# and exported, this self-check first, the skip before the account check, every later step waiting on the skip.
# US$0, no network, no key.   bash product/tools/check-walks-stripe.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
ROOT="$(git rev-parse --show-toplevel)"; cd "$ROOT" || exit 2
WF=.github/workflows/walks-stripe.yml
[ -f "$WF" ] || { echo "no $WF: nothing was checked"; exit 2; }
W=$(mktemp -d "${TMPDIR:-/tmp}/wstripe.XXXXXXXX") && [ -d "$W" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$W"' EXIT

job57=$(awk '/^  j_57:/{on=1;print;next} on&&/^  [a-z_0-9]+:/{on=0} on' "$WF")
job91=$(awk '/^  j_91:/{on=1;print;next} on&&/^  [a-z_0-9]+:/{on=0} on' "$WF")
# block <name> <job text>: the lines between "# <name>:begin" and "# <name>:end", step indent removed
block() { printf '%s\n' "$2" | awk -v b="# $1:begin" -v e="# $1:end" 'index($0,b){on=1;next} index($0,e){on=0} on' | sed 's/^          //'; }
acct_b=$(block account-check "$job57"); key_b=$(block key-check "$job57"); has_b=$(block j57-on-main "$job57")
for n in acct_b key_b has_b; do ok "the job holds its marked block ($n)" "$([ -n "${!n}" ] && echo 1 || echo 0)" "no lines between the markers"; done

# run <block> <want: pass|fail> <name> <words a fail must hold> -- VAR=value ...
run() { local b="$1" want="$2" name="$3" words="$4"; shift 5; local o r
  o=$(env "$@" bash -c "$b"$'\necho CHECKED' 2>&1); r=$?
  if [ "$want" = pass ]; then ok "passes: $name" "$([ $r = 0 ] && [ "$o" = CHECKED ] && echo 1 || echo 0)" "rc $r: $o"
  else ok "fails: $name" "$([ $r = 1 ] && printf '%s' "$o" | grep -q '^::error title=j_57::' && printf '%s' "$o" | grep -qF -- "$words" && ! printf '%s' "$o" | grep -q CHECKED && echo 1 || echo 0)" "rc $r: $o"; fi; }
A=J57_STRIPE_ACCOUNT; BAD="is not a Stripe connected account id"
run "$acct_b" pass "a test connected account id" "" -- $A=acct_1Q2w3E4r5T6y7U8i
run "$acct_b" pass "64 letters after acct_" "" -- $A="acct_$(printf 'a%.0s' $(seq 64))"
run "$acct_b" fail "empty (the variable not set), in its own words" "is empty or not set" -- $A=
run "$acct_b" fail "acct_ and nothing after it" "$BAD" -- $A=acct_
run "$acct_b" fail "65 letters after acct_" "$BAD" -- $A="acct_$(printf 'a%.0s' $(seq 65))"
run "$acct_b" fail "a secret key in the account's place" "$BAD" -- $A=sk_test_abcdefgh12345678
run "$acct_b" fail "capital ACCT_" "$BAD" -- $A=ACCT_1Q2w3E4r
run "$acct_b" fail "a leading space" "$BAD" -- "$A= acct_1Q2w3E4r"
run "$acct_b" fail "a hyphen" "$BAD" -- $A=acct_1Q2w-3E4r
run "$acct_b" fail "a second line" "$BAD" -- "$A=acct_1Q2w3E4r"$'\n'"echo injected"
run "$acct_b" fail 'a shell expansion, never run' "$BAD" -- "$A=acct_1Q2w\$(id)"

K=PLATFORM_STRIPE_SECRET_KEY
key91=$(printf '%s\n' "$job91" | awk '/run: \|/{f=0} /if \[ -z "\$PLATFORM_STRIPE_SECRET_KEY" \]/{f=1} f' | awk '/PLATFORM_STRIPE_WEBHOOK_SECRET=/{exit} {print}' | sed 's/^          //')
ok "the key check is j_91's word for word (title aside)" "$([ -n "$key91" ] && [ "$(printf '%s' "$key91" | sed 's/j_91/j_57/g')" = "$key_b" ] && echo 1 || echo 0)" "j_57's key block differs from j_91's"
run "$key_b" pass "an sk_test_ key" "" -- $K=sk_test_abcdefgh12345678
run "$key_b" fail "no key" "no Stripe test key" -- $K=
run "$key_b" fail "a live key" "not a Stripe test-mode secret key" -- $K=sk_live_abcdefgh12345678
run "$key_b" fail "a restricted key" "not a Stripe test-mode secret key" -- $K=rk_test_abcdefgh12345678

# skip <with|without> j_57.ts: walk=1 and no notice, or no walk=1 with the notice and the summary line
for c in with without; do d="$W/$c"; mkdir -p "$d/tests/journeys"; : > "$d/out"; : > "$d/sum"; [ $c = with ] && : > "$d/tests/journeys/j_57.ts"
  o=$(S="$d" GITHUB_OUTPUT="$d/out" GITHUB_STEP_SUMMARY="$d/sum" bash -c "$has_b" 2>&1); r=$?
  if [ $c = with ]; then ok "walks when j_57.ts is on main" "$([ $r = 0 ] && grep -qx 'walk=1' "$d/out" && [ -z "$o" ] && echo 1 || echo 0)" "rc $r: $o / $(cat "$d/out")"
  else ok "skips with a reason when j_57.ts is not on main" "$([ $r = 0 ] && ! grep -q walk=1 "$d/out" && printf '%s' "$o" | grep -q '^::notice title=j_57::skipped: tests/journeys/j_57.ts is not on main yet' && grep -q '^### j_57 skipped' "$d/sum" && echo 1 || echo 0)" "rc $r: $o / $(cat "$d/out")"; fi
done

has() { printf '%s\n' "$job57" | grep -qF -- "$1" && echo 1 || echo 0; }
line() { printf '%s\n' "$job57" | grep -nF -- "$1" | head -1 | cut -d: -f1; }
ok "j_57 runs on main only, after j_91 whatever its verdict" "$([ "$(has 'needs: j_91')" = 1 ] && [ "$(has "if: \${{ always() && github.ref == 'refs/heads/main' }}")" = 1 ] && echo 1 || echo 0)"
ok "j_57 uses the environment stripe-test" "$(has "environment: stripe-test")"
ok "the account comes from the repository variable, in its two steps only" "$([ "$(printf '%s\n' "$job57" | grep -cF 'J57_STRIPE_ACCOUNT: ${{ vars.J57_STRIPE_ACCOUNT }}')" = 2 ] && echo 1 || echo 0)"
ok "the account is never read from a secret" "$(printf '%s\n' "$job57" | grep -q 'secrets\.J57' && echo 0 || echo 1)"
ok "the card rail's webhook secret is made, masked and exported" "$([ "$(has 'PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET="whsec_$(openssl rand -hex 24)"; echo "::add-mask::$PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET"')" = 1 ] && printf '%s\n' "$job57" | grep -q '^ *export .*PLATFORM_STRIPE_CONNECT_WEBHOOK_SECRET' && echo 1 || echo 0)"
s=$(line check-walks-stripe.sh); h=$(line '# j57-on-main:begin'); a=$(line '# account-check:begin'); k=$(line '# key-check:begin')
ok "order: self-check, skip, account check, key check" "$([ -n "$s" ] && [ -n "$h" ] && [ -n "$a" ] && [ -n "$k" ] && [ "$s" -lt "$h" ] && [ "$h" -lt "$a" ] && [ "$a" -lt "$k" ] && echo 1 || echo 0)" "lines $s $h $a $k"
# Each step after the skip (id: has), one by one, has an if: that names steps.has.outputs.walk == '1' (Copilot on #5086:
# a count would pass a new step with no guard). Prints the steps that lack it; none and at least 8 steps checked passes.
gate=$(printf '%s\n' "$job57" | awk '
  function done_step() { if (after && cur != "") { n++; if (!g) bad = bad " [" cur "]" } }
  /^      - / { done_step(); cur = $0; sub(/^ *- */, "", cur); g = 0; if (seen) after = 1 }
  /^        id: has$/ { seen = 1 }
  /^ *(- )?if: .*steps\.has\.outputs\.walk == .1./ { g = 1 }
  END { done_step(); print n "|" bad }')
ok "every step after the skip has its own if: on it (${gate%%|*} steps)" "$([ "${gate%%|*}" -ge 8 ] && [ -z "${gate#*|}" ] && echo 1 || echo 0)" "no guard on:${gate#*|}"
finish
