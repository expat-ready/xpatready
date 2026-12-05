#!/usr/bin/env bash
# R1.57 (P-920): walks-stripe.yml's j_57 job, its own self-check (the job runs this first; run it anywhere too).
#   1. The account check (the block between "# account-check:begin" and "# account-check:end" in the job, run as the
#      job runs it, under bash) passes a connected account id and fails, in words and before anything else, on an
#      empty value and on each value that is not acct_ then 1 to 64 letters or digits.
#   2. The job's shape: main only, the environment stripe-test, the account from vars.J57_STRIPE_ACCOUNT (never a
#      secret), this self-check before the account check, a skip with a reason while j_57.ts is not on main.
# US$0, no network, no key.   bash product/tools/check-walks-stripe.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
ROOT="$(git rev-parse --show-toplevel)"; cd "$ROOT" || exit 2
WF=.github/workflows/walks-stripe.yml
[ -f "$WF" ] || { echo "no $WF: nothing was checked"; exit 2; }

block=$(awk '/# account-check:begin/{on=1;next} /# account-check:end/{on=0} on' "$WF" | sed 's/^          //')
ok "the account check is in the workflow, between its markers" "$([ -n "$block" ] && echo 1 || echo 0)" "no block between the markers"

# acct <want: pass|fail> <value> <name> [the words the error must hold]
acct() { local o r want="${4:-}"; o=$(J57_STRIPE_ACCOUNT="$2" bash -c "$block"$'\necho CHECKED' 2>&1); r=$?
  if [ "$1" = pass ]; then ok "passes: $3" "$([ $r = 0 ] && [ "$o" = CHECKED ] && echo 1 || echo 0)" "rc $r: $o"
  else ok "fails: $3" "$([ $r = 1 ] && printf '%s' "$o" | grep -q '^::error title=j_57::' && printf '%s' "$o" | grep -qF -- "$want" && ! printf '%s' "$o" | grep -q CHECKED && echo 1 || echo 0)" "rc $r: $o"; fi; }

acct pass "acct_1Q2w3E4r5T6y7U8i" "a test connected account id"
acct pass "acct_$(printf 'a%.0s' $(seq 64))" "64 letters after acct_"
acct fail "" "empty (the variable not set), in its own words" "is empty or not set"
acct fail "acct_" "acct_ and nothing after it" "is not a Stripe connected account id"
acct fail "acct_$(printf 'a%.0s' $(seq 65))" "65 letters after acct_"
acct fail "sk_test_abcdefgh12345678" "a secret key in the account's place"
acct fail "ACCT_1Q2w3E4r" "capital ACCT_"
acct fail " acct_1Q2w3E4r" "a leading space"
acct fail "acct_1Q2w-3E4r" "a hyphen"
acct fail $'acct_1Q2w3E4r\necho injected' "a second line"
acct fail 'acct_1Q2w$(id)' "a shell expansion, never run"

job=$(awk '/^  j_57:/{on=1} on&&/^  [a-z_0-9]+:/&&!/^  j_57:/{on=0} on' "$WF")
has() { printf '%s\n' "$job" | grep -qF -- "$1" && echo 1 || echo 0; }
ok "j_57 runs on main only" "$(has "if: \${{ github.ref == 'refs/heads/main' }}")"
ok "j_57 uses the environment stripe-test" "$(has "environment: stripe-test")"
ok "the account comes from the repository variable" "$(has 'J57_STRIPE_ACCOUNT: ${{ vars.J57_STRIPE_ACCOUNT }}')"
ok "the account is never read from a secret" "$(printf '%s\n' "$job" | grep -q 'secrets\.J57' && echo 0 || echo 1)"
ok "the key check is the same as j_91's (sk_test_ only)" "$(has '=~ ^sk_test_[A-Za-z0-9]{8,255}$ ]]')"
ok "the self-check runs before the account check" "$(printf '%s\n' "$job" | awk '/check-walks-stripe\.sh/{s=NR} /account-check:begin/{a=NR} END{print (s && a && s<a) ? 1 : 0}')"
ok "skips with a reason while j_57.ts is not on main" "$(has '::notice title=j_57::skipped: tests/journeys/j_57.ts is not on main yet')"
ok "the walk steps wait on that answer" "$([ "$(printf '%s\n' "$job" | grep -c "steps.has.outputs.walk == '1'")" -ge 7 ] && echo 1 || echo 0)"
finish
