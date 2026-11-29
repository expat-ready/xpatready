#!/usr/bin/env bash
# LR-123 health-watch part (L-3, "watches off the Mac"; the qa-after-merge part is Proven by #3902): the queue and CI
# health watch runs with the Mac off. The watches are pipeline-heartbeat.yml (CK-2: no-merge, queue-stuck, stalled lane,
# nightly missing, conformance, GitHub unreadable) and lead-gap.yml (LR-168: the Lead's check stamp too old). This check
# fails when either could stop with the Mac: a job on a self-hosted or macOS runner, no schedule (only a push would start
# it, and a push needs someone working), a Mac-local path or command in the workflow or the tools it runs, a write
# permission beyond lead-gap's one commit status, or the heartbeat losing its queue or CI alarms.
# Each rule is proved by a fixture below (a copy changed one way must fail). Mutation rows: guards.d/OS-0lr123.sh.
#   bash product/tools/check-health-watch.sh [ROOT]      US$0, no network
set -u
ROOT="${1:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
P=ai-workers/problem-1-pathway-setup-and-form-filling/product
WATCHES="pipeline-heartbeat.yml lead-gap.yml"
ALARMS="no-merge queue-stuck nightly read-error"          # queue health (first two) and CI health (last two)
MAC='/Users/|~/Library|\$HOME/Library|launchctl|osascript|\.config/expat-ready|runner-group|macos'   # Mac-only places and commands

judge() {   # judge ROOT: prints one FAIL line per broken rule; exit status = number of them (0 = the watch runs Mac-free)
  local r="$1" n=0 w f runs tools t
  for w in $WATCHES; do
    f="$r/.github/workflows/$w"
    [ -f "$f" ] || { echo "FAIL  $w: missing, so nothing watches it"; n=$((n + 1)); continue; }
    grep -qE '^  schedule:' "$f" && grep -qE '^ *- cron: *"[^"]+"' "$f" \
      || { echo "FAIL  $w: no schedule: only an event someone causes would start it"; n=$((n + 1)); }
    runs=$(grep -E '^ *runs-on:' "$f" | sed 's/^ *runs-on: *//; s/ *#.*//')
    [ -n "$runs" ] || { echo "FAIL  $w: no runs-on line"; n=$((n + 1)); }
    while IFS= read -r t; do
      [ -n "$t" ] || continue
      [[ "$t" =~ ^ubuntu-[a-z0-9.]+$ ]] || { echo "FAIL  $w: runs-on '$t' is not a GitHub-hosted ubuntu runner (the Mac runner stops with the Mac)"; n=$((n + 1)); }
    done <<< "$runs"
    grep -nE ': *write\b' "$f" | grep -vE 'statuses: write' | grep -q . \
      && { echo "FAIL  $w: a write permission beyond one commit status (a watch reads)"; n=$((n + 1)); }
    [ "$w" = pipeline-heartbeat.yml ] && grep -qE 'statuses: write' "$f" \
      && { echo "FAIL  $w: statuses: write (the heartbeat reads only)"; n=$((n + 1)); }
    tools=$(grep -v '^ *#' "$f" | grep -oE '\$P/tools/[A-Za-z0-9_.-]+\.(py|sh)' | sed 's#^\$P/tools/##' | sort -u)
    [ -n "$tools" ] || { echo "FAIL  $w: runs no product tool (the watch's logic is not where this check reads)"; n=$((n + 1)); }
    for t in $f $(for x in $tools; do echo "$r/$P/tools/$x"; done); do
      [ -f "$t" ] || { echo "FAIL  $w: runs ${t#"$r"/}, which is missing"; n=$((n + 1)); continue; }
      grep -v '^ *#' "$t" | grep -qiE "$MAC" && { echo "FAIL  $w: ${t#"$r"/} names a Mac-only place or command ($(grep -v '^ *#' "$t" | grep -oiE -m1 "$MAC" | head -1))"; n=$((n + 1)); }
    done
  done
  f="$r/$P/tools/pipeline-heartbeat.py"
  for a in $ALARMS; do
    grep -qE "(alarms\.append\(\{|\"alarms\": \[\{)\"id\": \"$a\"" "$f" 2>/dev/null || { echo "FAIL  pipeline-heartbeat.py: no '$a' alarm (queue or CI health unwatched)"; n=$((n + 1)); }
  done
  return "$n"
}

fails=0
out=$(judge "$ROOT"); k=$?
if [ "$k" = 0 ]; then echo "PASS  main: $WATCHES run on GitHub-hosted ubuntu on a schedule, read-only, no Mac path; heartbeat alarms: $ALARMS"
else printf '%s\n' "$out"; fails=$((fails + 1)); fi

# Fixtures: a copy of the watches and their tools, changed one way each, must fail.
TMP=$(mktemp -d "${TMPDIR:-/tmp}/health-watch.XXXXXXXX") || { echo "FAIL  no temp dir: fixtures not run"; exit 2; }
trap 'rm -rf "$TMP"' EXIT
fixture() {   # fixture NAME FILE(relative to root) SED-EDIT
  local d="$TMP/$1" x
  mkdir -p "$d/.github/workflows" "$d/$P/tools"
  for x in $WATCHES; do cp "$ROOT/.github/workflows/$x" "$d/.github/workflows/"; done
  cp "$ROOT/$P/tools/"*.py "$ROOT/$P/tools/"*.sh "$d/$P/tools/" 2>/dev/null
  sed -i.bak "$3" "$d/$2" && rm -f "$d/$2.bak"
  if cmp -s "$d/$2" "$ROOT/$2"; then echo "FAIL  fixture $1: the edit changed nothing"; fails=$((fails + 1)); return; fi
  if o=$(judge "$d"); then echo "FAIL  fixture $1: still passes"; fails=$((fails + 1))
  else echo "PASS  fixture $1 refused ($(head -1 <<< "$o" | cut -c7-110))"; fi
}
d="$TMP/unchanged"; mkdir -p "$d/.github/workflows" "$d/$P/tools"; for x in $WATCHES; do cp "$ROOT/.github/workflows/$x" "$d/.github/workflows/"; done
cp "$ROOT/$P/tools/"*.py "$ROOT/$P/tools/"*.sh "$d/$P/tools/" 2>/dev/null
if o=$(judge "$d"); then echo "PASS  fixture unchanged copy passes (so each refusal below is its one edit)"; else echo "FAIL  fixture unchanged copy fails: $(head -1 <<< "$o")"; fails=$((fails + 1)); fi
HB=.github/workflows/pipeline-heartbeat.yml; LG=.github/workflows/lead-gap.yml; PY=$P/tools/pipeline-heartbeat.py
fixture self-hosted   "$HB" 's/runs-on: ubuntu-latest/runs-on: [self-hosted, mac-mini]/'
fixture macos-runner  "$LG" 's/runs-on: ubuntu-latest/runs-on: macos-latest/'
fixture no-cron-hb    "$HB" '/^ *- cron:/d'
fixture no-cron-lg    "$LG" '/^ *- cron:/d'
fixture write-hb      "$HB" 's/^  contents: read$/  contents: write/'
fixture status-hb     "$HB" 's/^  checks: read$/  statuses: write/'
fixture mac-path      "$PY" 's#^API = #HOME_KEY = "/Users/me/key"\nAPI = #'
fixture mac-command   "$LG" 's#^          set +e$#          set +e; launchctl list >/dev/null#'
fixture no-queue      "$PY" 's/"id": "queue-stuck"/"id": "queue-slow"/'
fixture no-nightly    "$PY" 's/"id": "nightly", "keys"/"id": "night", "keys"/'
fixture no-readerr    "$PY" 's/"alarms": \[{"id": "read-error"/"alarms": [{"id": "read-fail"/'
fixture tool-gone     "$HB" 's#\$P/tools/pipeline-heartbeat.py#$P/tools/heartbeat-gone.py#'

echo "check-health-watch: $fails failed"
[ "$fails" = 0 ]
