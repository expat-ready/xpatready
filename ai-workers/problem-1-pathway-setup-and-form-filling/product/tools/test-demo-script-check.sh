#!/usr/bin/env bash
# DEMO-SCRIPT (CR-837) self-tests for demo-script-check.py: the script on disk passes, and each mutation fails it.
#   bash product/tools/test-demo-script-check.sh [ref]     exit 0 when every case passes. US$0, no network, no database.
# Cases: 1 the script passes on <ref> (origin/main by default); 2 a scene naming a Partial capability (R1.5) fails;
#   3 a journey file that does not exist fails; 4 a second concept scene fails; 5 a concept scene without
#   "Concept: not built" fails; 6 a capability id that is no row fails.
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; REF="${1:-origin/main}"
CHK="$TOOLS/demo-script-check.py"; SRC="$TOOLS/../design/demo-script-2026-12.md"
T=$(mktemp -d "${TMPDIR:-/tmp}/demoscript.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
pass=0; fail=0
run() { python3 -I "$CHK" --ref "$REF" --script "$1" > "$T/out" 2>&1; echo $?; }
ok() { if [ "$2" = "$3" ] && { [ -z "${4:-}" ] || grep -q -- "$4" "$T/out"; }; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 (exit $2, wanted $3)"; cat "$T/out"; fi; }
mut() { sed "$1" "$SRC" > "$T/m.md"; grep -q -- "$2" "$T/m.md" || { echo "FAIL  mutation did not apply: $1"; fail=$((fail + 1)); return 1; }; }

ok "1 the script passes on $REF" "$(run "$SRC")" 0 "0 failing"
mut 's/| R1.72 | tests\/journeys\/j_72.ts |/| R1.72, R1.5 | tests\/journeys\/j_72.ts |/' "R1.72, R1.5" \
  && ok "2 a Partial capability (R1.5) fails, naming the scene" "$(run "$T/m.md")" 1 "scene 6 (The case opens itself): R1.5 is Partial"
mut 's/tests\/journeys\/j_53.ts |$/tests\/journeys\/j_9999.ts |/' "j_9999" \
  && ok "3 a journey file that does not exist fails" "$(run "$T/m.md")" 1 "j_9999.ts does not exist"
mut 's/| R1.97, R1.3 | tests\/journeys\/j_97.ts, tests\/journeys\/j_3.ts, tests\/check_ir8_trust_browser.ts |/| Concept | none |/' "| 11 |.*| Concept | none |" \
  && ok "4 a second concept scene fails" "$(run "$T/m.md")" 1 "more than one concept scene"
mut 's/Next: AI workers (Concept: not built)/Next: AI workers/' "| Next: AI workers |" \
  && ok "5 a concept scene without the label fails" "$(run "$T/m.md")" 1 "must say \"Concept: not built\""
mut 's/| R1.53 | tests\/journeys\/j_53.ts |/| R1.9999 | tests\/journeys\/j_53.ts |/' "R1.9999" \
  && ok "6 a capability id that is no row fails" "$(run "$T/m.md")" 1 "R1.9999 is not a capability row"

echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
