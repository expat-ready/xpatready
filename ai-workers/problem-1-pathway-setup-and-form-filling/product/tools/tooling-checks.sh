#!/usr/bin/env bash
# The checks of the "tooling" route (change-route.sh; fast route, lab lane, 27 Nov): for a change whose every path is
# pipeline or tooling (or a record), ci.yml's job "fast" runs this beside the tools' read-only list, instead of the
# app set-up (database, build) and the type check (review of #3908: the list's checks read tool and workflow files). For each changed file that still exists:
#   lint   .sh: bash -n · .py: parses (ast) · .mjs/.js/.cjs: node --check · .yml/.yaml: YAML loads · .json: JSON loads
#   tests  the tests that cover it, by the folder's naming: product/tools/X.sh is covered by check-X.sh, test-X.sh and
#          test_X.py beside it (when they exist); a changed check-*, test-* or test_* file runs itself; a changed script
#          that handles --self-test runs it; .mergify.yml runs product/screens/B119/check-queue-rules.py. One exception:
#          check-guards.sh is linted but not run here; guards.yml's 8 part jobs run it (Lead 19, 29 Nov, #4285: it
#          outran TOOLING_TEST_TIMEOUT=600 here).
# The guard tests by path (guards.yml, lead-tools-tests.yml) still run beside it as before; the nightly runs everything
# on main. Exit 0: every lint and test passed (or none applied). Exit 1: one failed (each failure is named).
# Usage: tooling-checks.sh <base>..<head> | --files (paths on stdin) | --self-test
set -uo pipefail
ROOT="$(git rev-parse --show-toplevel)"; cd "$ROOT" || exit 2
P=ai-workers/problem-1-pathway-setup-and-form-filling
TOOLS="$P/product/tools"
TIMEOUT="${TOOLING_TEST_TIMEOUT:-600}"

lint() {   # one file → 0 clean, 1 not
  case "$1" in
    *.sh) bash -n "$1";;
    *.py) python3 -I -c 'import ast,sys; ast.parse(open(sys.argv[1], encoding="utf-8").read(), sys.argv[1])' "$1";;
    *.mjs|*.js|*.cjs) node --check "$1";;
    *.yml|*.yaml) python3 -I -c 'import sys,yaml; yaml.safe_load(open(sys.argv[1], encoding="utf-8"))' "$1";;
    *.json) python3 -I -c 'import json,sys; json.load(open(sys.argv[1], encoding="utf-8"))' "$1";;
    *) return 0;;
  esac
}

self_tests() {   # a script that handles --self-test itself (a case arm or an argument test), not one that only calls another's
  grep -qE -- '(^|[[:space:]|"'"'"'(])--self-test\)|== *"--self-test"|"--self-test" *==|includes\("--self-test"\)|"--self-test" in sys\.argv' "$1"
}

plan() {   # stdin: changed paths → "<lint|test|selftest> <file>" lines, each once
  local f b s d
  while IFS= read -r f; do
    [ -n "$f" ] && [ -f "$f" ] || continue
    case "$f" in *.sh|*.py|*.mjs|*.js|*.cjs|*.yml|*.yaml|*.json) echo "lint $f";; esac
    [ "$f" = .mergify.yml ] && echo "test $P/product/screens/B119/check-queue-rules.py"
    case "$f" in "$TOOLS"/*) ;; *) continue;; esac
    d=$(dirname "$f"); b=$(basename "$f"); s="${b%.*}"
    case "$b" in
      check-*.sh|test-*.sh|test_*.py) echo "test $f"; continue;;
    esac
    for c in "$d/check-$s.sh" "$d/test-$s.sh" "$d/test_${s//-/_}.py"; do [ -f "$c" ] && echo "test $c"; done
    case "$b" in *.sh|*.py|*.mjs) self_tests "$f" && echo "selftest $f";; esac
  done | awk -v g="test $TOOLS/check-guards.sh" '$0 != g && !seen[$0]++'   # check-guards.sh: guards.yml's 8 parts run it; here it outran TOOLING_TEST_TIMEOUT (Lead 19, #4285)
}

run() {   # "<kind> <file>" → runs it; prints PASS or FAIL
  local k="$1" f="$2" out st
  case "$k" in
    lint) out=$(lint "$f" 2>&1); st=$?;;
    test) case "$f" in *.py) out=$(timeout "$TIMEOUT" python3 -I "$f" 2>&1);; *) out=$(timeout "$TIMEOUT" bash "$f" 2>&1);; esac; st=$?;;
    selftest) case "$f" in *.py) out=$(timeout "$TIMEOUT" python3 -I "$f" --self-test 2>&1);; *.mjs) out=$(timeout "$TIMEOUT" node "$f" --self-test 2>&1);; *) out=$(timeout "$TIMEOUT" bash "$f" --self-test 2>&1);; esac; st=$?;;
  esac
  if [ "$st" = 0 ]; then echo "PASS  $k $f"; return 0; fi
  echo "FAIL  $k $f (exit $st)"
  # Every FAIL line of the output first, then its last 20 lines (lab lane, 27 Nov, Lead 7 on #3918): a test that runs
  # other tests (check-guards.sh runs ~80) printed its failing line early, and tail -20 alone hid it on four PRs.
  failing "$out" | sed 's/^/      /'
  printf '%s\n' "$out" | tail -20 | sed 's/^/      /'; return 1
}

failing() {   # the FAIL lines of one output, at most 40, each once
  printf '%s\n' "$1" | grep -E '(^|[[:space:]])FAIL([[:space:]:]|$)' | awk '!seen[$0]++' | head -40 | sed 's/^ *//; s/^/failing: /'
}

main() {   # stdin: changed paths
  local lines bad=0 n=0 k f
  lines=$(plan)
  if [ -z "$lines" ]; then echo "tooling checks: nothing to lint or test for these files"; return 0; fi
  while read -r k f; do n=$((n+1)); run "$k" "$f" || bad=$((bad+1)); done <<< "$lines"
  echo "tooling checks: $n run, $bad failed"
  [ -n "${GITHUB_STEP_SUMMARY:-}" ] && echo "**Tooling route:** $n lint and test runs for the changed tool files, $bad failed (tooling-checks.sh)." >> "$GITHUB_STEP_SUMMARY"
  [ "$bad" = 0 ]
}

self_test() {
  local bad=0 d got
  ok() { if [ -n "$2" ]; then echo "PASS  $1"; else echo "FAIL  $1: $3"; bad=1; fi; }
  got=$(printf '%s\n' "$TOOLS/merge-guard.sh" | plan)
  ok "a tool: lint and its check-<name>.sh" "$(grep -qx "lint $TOOLS/merge-guard.sh" <<< "$got" && grep -qx "test $TOOLS/check-merge-guard.sh" <<< "$got" && echo 1)" "$got"
  got=$(printf '%s\n' "$TOOLS/records-only.sh" | plan)
  ok "a tool with --self-test: runs it" "$(grep -qx "selftest $TOOLS/records-only.sh" <<< "$got" && echo 1)" "$got"
  got=$(printf '%s\n' "$TOOLS/check-merge-guard.sh" | plan)
  ok "a changed test runs itself, never as a --self-test" "$(grep -qx "test $TOOLS/check-merge-guard.sh" <<< "$got" && ! grep -q '^selftest' <<< "$got" && echo 1)" "$got"
  got=$(printf '%s\n' .mergify.yml | plan)
  ok ".mergify.yml: YAML loads and check-queue-rules.py" "$(grep -qx "lint .mergify.yml" <<< "$got" && grep -qx "test $P/product/screens/B119/check-queue-rules.py" <<< "$got" && echo 1)" "$got"
  got=$(printf '%s\n' "$P/product/STATE.md" "$TOOLS/no-such-file.sh" | plan)
  ok "a record and a deleted file: nothing to run" "$([ -z "$got" ] && echo 1)" "$got"
  got=$(printf '%s\n' "$TOOLS/check-guards.sh" | plan)
  ok "a changed check-guards.sh is linted, not run here (guards.yml's parts run it; Lead 19, #4285)" "$(grep -qx "lint $TOOLS/check-guards.sh" <<< "$got" && ! grep -q "^test $TOOLS/check-guards.sh" <<< "$got" && echo 1)" "$got"
  got=$(python3 -I - "$TOOLS/check-guards.sh" .github/workflows/guards.yml <<'PY'
import fnmatch, re, sys, yaml
f, w = sys.argv[1], yaml.safe_load(open(sys.argv[2], encoding="utf-8"))
on = w.get("on", w.get(True, {}))
paths = on["pull_request"]["paths"]
covered = any(fnmatch.fnmatchcase(f, g.replace("**", "*")) for g in paths)
runs = any(re.search(r"check-guards\.sh --mutate .*--part", s.get("run") or "") for j in w["jobs"].values() for s in j.get("steps", []))   # F2: --changed between
print("ok" if covered and runs else f"covered={covered} runs={runs}")
PY
)
  ok "a change to check-guards.sh still triggers guards.yml, whose parts run check-guards.sh --mutate --part" "$([ "$got" = ok ] && echo 1)" "$got"
  got=$(printf '%s\n' "$TOOLS/merge-guard.sh" "$TOOLS/merge-guard.sh" | plan | grep -c "check-merge-guard")
  ok "each run once" "$([ "$got" = 1 ] && echo 1)" "$got"
  # Lint fails on a broken file of each kind, and main() fails when one run fails.
  d=$(mktemp -d)
  printf 'if then\n' > "$d/x.sh"; printf 'def (:\n' > "$d/x.py"; printf 'const = ;\n' > "$d/x.mjs"; printf 'a: [\n' > "$d/x.yml"; printf '{\n' > "$d/x.json"
  for x in sh py mjs yml json; do ok "lint refuses a broken .$x" "$(lint "$d/x.$x" >/dev/null 2>&1 || echo 1)" "passed"; done
  printf 'echo fine\n' > "$d/y.sh"; ok "lint passes a sound .sh" "$(lint "$d/y.sh" && echo 1)" "failed"
  ok "a failing run is FAIL and non-zero" "$(run lint "$d/x.sh" >/dev/null 2>&1 || echo 1)" "passed"
  # A test whose FAIL line comes before its last 20 lines is still named (Lead 7 on #3918: tail -20 hid it).
  { echo 'echo "PASS  first"; echo "FAIL  early-case.sh (zsh is missing; nothing was checked)"'; echo 'for i in $(seq 30); do echo "PASS  later-$i"; done; exit 1'; } > "$d/check-z.sh"
  got=$(run test "$d/check-z.sh" 2>&1)
  ok "an early FAIL line is printed although 30 PASS lines follow it" "$(grep -q 'failing: FAIL  early-case.sh (zsh is missing' <<< "$got" && grep -q 'PASS  later-30' <<< "$got" && echo 1)" "$got"
  rm -rf "$d"
  [ "$bad" = 0 ] && echo "all passed"; return $bad
}

case "${1:-}" in
  --files) main;;
  --self-test) self_test;;
  *..*) git -c core.quotePath=false diff --no-renames --diff-filter=d --name-only "${1%%..*}...${1##*..}" | main;;
  *) echo "usage: tooling-checks.sh <base>..<head> | --files | --self-test" >&2; exit 2;;
esac
