#!/usr/bin/env bash
# E2 (P-772, B203; enforcement plan 21 Nov): plans the report-only workflow pr-suites.yml for one pull request.
#   bash product/tools/pr-suites-plan.sh <base>..<head>
# Used by .github/workflows/pr-suites.yml. Prints GITHUB_OUTPUT lines: direct=true|false, full=true|false, units=<n>, n=<parts>, shards=[1,...,n].
#   * the pick is run-suites.sh --changed --modules (SPD-2, P-802: module-suites.py, the module cards' suites plus the
#     always-run set; select-suites.mjs --direct for files outside every card): the whole set is the merge queue's
#     job (P-651), and a PR must not spend 18 machines on it; direct=true says the change would have picked every suite;
#   * parts = ceil(units / PER_PART), between 1 and MAX_PARTS (env PR_SUITES_PER_PART, default 25; PR_SUITES_MAX, default
#     24; was 12 until 4 Dec, when parts of large PRs (#4932, #4572, #4768, #4895) passed 50 min); no unit: shards=[] and the job runs nothing.
# L-PIPE8 P4: PR_SUITES_FULL=true (pr-suites.yml, from full-suites-when.py: the risky class, or main gained a migration
#   since the PR's base) picks the whole set (run-suites.sh --skip-quarantined --list, as the merge queue runs it) and
#   prints full=true; every other PR full=false and the pick above.
# Reads files only (git, node); exit 2 when the pick cannot be read (the job then runs nothing: report only, never red on
# a PR). Test: check-pr-suites-job.sh. US$0.
set -uo pipefail
TOOLS="${PR_SUITES_TOOLS:-$(cd "$(dirname "$0")" && pwd)}"   # PR_SUITES_TOOLS: a folder of fakes (tests only)
R="${1:-}"; [[ "$R" == *..* ]] || { echo "usage: pr-suites-plan.sh <base>..<head>" >&2; exit 2; }
PER="${PR_SUITES_PER_PART:-25}"; MAX="${PR_SUITES_MAX:-24}"
[[ "$PER" =~ ^[1-9][0-9]*$ ]] || PER=25; [[ "$MAX" =~ ^[1-9][0-9]*$ ]] || MAX=24
# The file list as run-suites.sh reads it (E2 review m2: with renames off, a renamed file shows both paths).
files=$(git -c core.quotePath=false diff --no-renames --name-only "${R%%..*}...${R##*..}") || { echo "pr-suites-plan: git diff $R failed" >&2; exit 2; }
direct=false
if [ -n "$files" ]; then
  sel=$(printf '%s\n' "$files" | node "$TOOLS/select-suites.mjs") || { echo "pr-suites-plan: select-suites.mjs failed" >&2; exit 2; }
  case "$sel" in ALL$'\t'*) direct=true;; esac
fi
# SPD-2 item 2 (P-802): the PR runs the suites of the modules it touches (module-suites.py: the module cards' suites,
# select-suites.mjs --direct for files outside every card) plus the always-run set; "direct" stays as information.
full=false
if [ "${PR_SUITES_FULL:-false}" = true ]; then
  full=true; list=$(bash "$TOOLS/run-suites.sh" --skip-quarantined --list) || { echo "pr-suites-plan: run-suites.sh --skip-quarantined --list failed" >&2; exit 2; }
else
  list=$(bash "$TOOLS/run-suites.sh" --changed "$R" --modules --list) || { echo "pr-suites-plan: run-suites.sh --list failed" >&2; exit 2; }
fi
units=$(printf '%s\n' "$list" | grep -c '^check_' || true)
n=$(( (units + PER - 1) / PER )); [ "$n" -gt "$MAX" ] && n=$MAX
shards="[]"; [ "$n" -gt 0 ] && shards="[$(seq -s, 1 "$n")]"
printf 'direct=%s\nfull=%s\nunits=%s\nn=%s\nshards=%s\n' "$direct" "$full" "$units" "$n" "$shards"
