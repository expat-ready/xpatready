#!/usr/bin/env bash
# QA-1090 (qa capability R1.5, 13 Dec): R1.5 clause 4 "a removed or deactivated member is signed out of every device at
# the next request" counts only when walked on staging (Lead 98 on #6427), and Lead 4 on #6509 ruled that the staging
# walk deactivates a second staff member, expects 401 at the next request, then reactivates them (row R15-C4). No staging
# run does it. Reads the newest successful staging-walk run on main and the newest successful deploy's staging job (GitHub
# API, read only; US$0; no staging access needed) and
#   fails while neither log has a PASS line for a deactivated member's live token refused at the next request;
#   passes when one does (a "PASS" line naming "deactivat" and "401"), and its case read is refused too (401 or 403).
# Usage: bash studio/tests/qa/check_qa1090_staging_deactivation.sh [staging-walk run id] [deploy run id]
set -euo pipefail
REPO=expat-ready/xpatready
lines() { gh api "repos/$REPO/actions/jobs/$1/logs" | grep -E '^[0-9TZ:.-]* *(PASS|WARN|FAIL|SKIP)  ' | sed -E 's/^[0-9TZ:.-]+ //' || true; }
job_of() { gh api "repos/$REPO/actions/runs/$1/jobs" --jq ".jobs[] | select(.name==\"$2\" and .conclusion==\"success\") | .id" | head -1; }
walk_run=${1:-$(gh api "repos/$REPO/actions/workflows/staging-walk.yml/runs?branch=main&status=success&per_page=1" --jq '.workflow_runs[0].id')}
deploy_run=${2:-$(gh api "repos/$REPO/actions/workflows/deploy.yml/runs?branch=main&status=success&per_page=1" --jq '.workflow_runs[0].id')}
wj=$(job_of "$walk_run" walk); dj=$(job_of "$deploy_run" staging)
[ -n "$wj" ] && [ -n "$dj" ] || { echo "FAIL  QA-1090: run $walk_run (walk) or $deploy_run (staging) has no successful job to read"; exit 2; }
log="$(lines "$wj")
$(lines "$dj")"
echo "staging-walk run $walk_run (job $wj); deploy run $deploy_run (staging job $dj)"
fail=0
ok()  { echo "PASS  QA-1090: $1"; }
bad() { echo "FAIL  QA-1090: $1"; fail=1; }
# context that already holds on staging (not the clause): a signed-out token answers 401; no session on a case read is refused
grep -q 'PASS  signed-in: signed out: .* the same token then answers 401' <<<"$log" && ok "context: a signed-out token answers 401 at the next request (check 6)" || echo "INFO  QA-1090: check 6's sign-out line is not in this deploy"
d=$(grep -iE '^PASS .*deactivat.*401' <<<"$log" || true)
if [ -n "$d" ]; then ok "a deactivated member's live token is refused at the next request: $(head -1 <<<"$d" | cut -c1-200)"; else bad "no staging run deactivates a staff member and checks their live token at the next request (R15-C4 not built)"; fi
c=$(grep -iE '^PASS .*deactivat.*(case|runtime).*(401|403)' <<<"$log" || true)
if [ -n "$c" ]; then ok "their case read is refused too: $(head -1 <<<"$c" | cut -c1-200)"; else bad "no staging line shows a deactivated member's case read refused"; fi
exit $fail
