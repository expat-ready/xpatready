#!/usr/bin/env bash
# XFA feature census of the 18 Paper editions (B170j-0, AG-7-109). Read-only: nothing in the engine or the app changes.
# Usage: bash run.sh [--check | --write] [work dir]
#   (no flag) prints the tables; --check exits 1 when the doc's generated block differs from this run;
#   --write puts this run's tables into the doc (design/xfa-feature-census-2026-12-14.md).
# Needs: node 22+, python3 with pypdf and lxml. Builds packages/xfa-engine from its own lockfile if dist/ is missing
# (as the AG7109-0 spike's run.sh does); the build output is git-ignored. No network beyond that npm ci, US$0.
set -u
MODE=print; case "${1:-}" in --check) MODE=check; shift;; --write) MODE=write; shift;; esac
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/../../../../.." && pwd)"
FORMS="$ROOT/ai-workers/problem-1-pathway-setup-and-form-filling/official-sources/ircc/forms"
ENGINE="$ROOT/packages/xfa-engine"; DOC="$HERE/../xfa-feature-census-2026-12-14.md"
W="${1:-$(mktemp -d)}"; mkdir -p "$W"; W="$(cd "$W" && pwd)"; echo "work dir $W"
EDITIONS="imm5257e imm1295e imm5645e irm0002e imm0008e imm0008depe imm1294e imm1344e imm5257_1e imm5409e imm5475e imm5476e imm5532e imm5562e imm5604e imm5646e imm5707e imm5710e"
BUILT=0; if [ ! -f "$ENGINE/dist/index.js" ]; then (cd "$ENGINE" && npm ci --legacy-peer-deps --no-audit --no-fund >/dev/null && npm run build >/dev/null); BUILT=$?; fi
echo "step 0 engine built (unchanged, $(git -C "$ROOT" log -1 --format=%h -- packages/xfa-engine)): exit $BUILT"; [ "$BUILT" = 0 ] || exit 1
python3 -I "$HERE/census.py" extract "$FORMS" "$W"; R=$?; echo "step 1 XFA packets extracted (pypdf): exit $R"; [ "$R" = 0 ] || exit 1
# shellcheck disable=SC2086
node "$HERE/probe.mjs" "$ENGINE" "$W" $EDITIONS; R=$?; echo "step 2 engine probe (its own gate, pictures, ES3 parser): exit $R"; [ "$R" = 0 ] || exit 1
python3 -I "$HERE/census.py" report "$W" "$W/census.json" "$W/census-tables.md"; R=$?; echo "step 3 census and tables: exit $R"; [ "$R" = 0 ] || exit 1
N=$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))))' "$W/census.json"); echo "editions censused: $N of 18"; [ "$N" = 18 ] || exit 1
case "$MODE" in
  check) python3 -I "$HERE/census.py" check "$W/census-tables.md" "$DOC"; R=$?; echo "step 4 doc matches: exit $R"; exit $R;;
  write) python3 -I "$HERE/census.py" write "$W/census-tables.md" "$DOC"; exit $?;;
  *) cat "$W/census-tables.md";;
esac
