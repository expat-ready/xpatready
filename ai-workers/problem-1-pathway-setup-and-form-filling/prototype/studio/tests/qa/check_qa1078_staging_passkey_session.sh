#!/usr/bin/env bash
# QA-1078 (qa capability R1.5, 12 Dec): on staging, the session a passkey sign-in gives is not usable after a full page
# load: the staging walk's step 6 (Profile › Remove, in the passkey-signed-in session, after a typed address) stops on a
# 30-second wait, and only the clean-up's fresh password sign-in removes the passkey. Reads the newest successful
# staging-walk run on main whose walk ran (GitHub API, read only; US$0; no staging access needed) and
#   fails while its log says "walk: stopped:" or the passkey was removed only "after a new password sign-in";
#   passes when step 4 (passkey sign-in) passed and the passkey was removed in the walk's own session.
# Usage: bash studio/tests/qa/check_qa1078_staging_passkey_session.sh [run id]
set -euo pipefail
REPO=expat-ready/xpatready
# The newest green run whose walk job succeeded and printed walk lines (a run can be green with the walk job skipped, or
# the walk can skip itself while a deploy is open: Copilot on #6509). A given run id must have walk lines too.
walk_lines() { gh api "repos/$REPO/actions/jobs/$1/logs" | grep -E '(PASS|WARN|FAIL)  walk: ' | sed -E 's/^[0-9TZ:.-]+ //' || true; }
pick() {
  local r j l
  for r in "$@"; do
    j=$(gh api "repos/$REPO/actions/runs/$r/jobs" --jq '.jobs[] | select(.name=="walk" and .conclusion=="success") | .id')
    [ -n "$j" ] || continue
    l=$(walk_lines "$j"); [ -n "$l" ] || continue
    run=$r; job=$j; log=$l; return 0
  done
  return 1
}
if [ $# -ge 1 ]; then cands=("$1"); else cands=($(gh api "repos/$REPO/actions/workflows/staging-walk.yml/runs?branch=main&status=success&per_page=10" --jq '.workflow_runs[].id')); fi
{ [ ${#cands[@]} -gt 0 ] && pick "${cands[@]}"; } || { echo "FAIL  QA-1078: no staging-walk run (${cands[*]:-none}) has a walk job that ran and printed walk lines"; exit 2; }
fail=0
ok()  { echo "PASS  QA-1078: $1"; }
bad() { echo "FAIL  QA-1078: $1"; fail=1; }
echo "staging-walk run $run (job $job)"
# a broken passkey sign-in is another failure, not QA-1078 (review on #6509): exit 2 with its own line
grep -q 'PASS  walk: email, then Sign in with a passkey: signed in' <<<"$log" || { echo "FAIL  step 4 (passkey sign-in) did not pass in run $run: not QA-1078, the sign-in itself (R1.5 c3)"; exit 2; }
ok "a passkey signs in on staging (step 4)"
if grep -q 'WARN  walk: stopped:' <<<"$log"; then bad "the walk stopped after the passkey sign-in: $(grep -m1 'WARN  walk: stopped:' <<<"$log" | cut -c1-160)"; else ok "the walk did not stop"; fi
if grep -qE 'PASS  walk: removed the passkey this walk added \(Profile › Remove: "Passkey removed\."\): the list' <<<"$log"; then
  ok "the passkey-signed-in session removed its passkey after a page load"
elif grep -q 'after a new password sign-in' <<<"$log"; then bad "the passkey was removed only after a new password sign-in (the passkey session could not do it)"
else bad "no removal line in the walk"; fi
exit $fail
