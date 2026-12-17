#!/usr/bin/env bash
# Test of ui-brief-check.py (UI-BAR-ENFORCE item 4, R1.80): a screens or UI brief that does not cite EXPERIENCE.md,
# design/TEAM-PATTERNS.md, design/production-look-patterns-2026-12.md, P-993 and P-1052 is refused with the reason;
# one that cites them all, a runtime brief that changes no screen, and a qa or Lead start pass; and lane-preflight.sh
# --hook (the path focus-check.py uses) denies the refused brief with that reason. The other hook checks are stubbed to
# pass in a temp copy, so only the new line is judged. No network, no model call (US$0).
#   bash product/tools/check-ui-brief.sh       exit 0 when every case holds
set -u
DIR="$(cd "$(dirname "$0")" && pwd)"; CHECK="$DIR/ui-brief-check.py"
T=$(mktemp -d "${TMPDIR:-/tmp}/ui-brief.XXXXXX"); trap 'rm -rf "$T"' EXIT
pass=0; fail=0
ok() { if [ "$2" = 0 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1${3:+ — $3}"; fi; }
printf '| Row | Area | What |\n|---|---|---|\n| B901 | screens | a screen |\n| RT-9 | runtime | an engine row |\n| UI-FAST-LANE | pipeline (CI) | narrow checks |\n| UI-SHELL-POLISH | screens | the side menu |\n' > "$T/BACKLOG.md"
export UI_BRIEF_BACKLOG_DIR="$T"
BAR="Read EXPERIENCE.md, design/TEAM-PATTERNS.md and design/production-look-patterns-2026-12.md; links per P-993; look-OK per P-1052."
run() { printf '%s\n' "$1" | python3 -I "$CHECK"; }
expect() { local want=$1 name=$2 brief=$3 out code; out=$(run "$brief"); code=$?; [ "$code" = "$want" ]; ok "$name" $? "exit $code: $out"; }

# Fail cases: each trigger with no bar, and each one citation missing.
expect 1 "fail: /next screens with no citation is refused" "/next screens B901
Done when: the page shows. Duplicate check: none."
expect 1 "fail: a row with the screens area in BACKLOG is refused" "/next runtime B901
Done when: x"
expect 1 "fail: a UI- screens row is refused" "/next screens UI-SHELL-POLISH
Done when: x"
expect 1 "fail: a brief changing a web/src .tsx file is refused" "/next runtime RT-9
Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/runtime/cases.tsx"
expect 1 "fail: a brief changing the token file is refused" "/next forms RT-9
Touches: studio/web/src/styles/tokens.tokens.json"
for gone in "EXPERIENCE.md" "design/TEAM-PATTERNS.md" "design/production-look-patterns-2026-12.md" "P-993" "P-1052"; do
  b=$(printf '%s' "$BAR" | sed "s#$gone#(left out)#")
  expect 1 "fail: a screens brief citing all but $gone is refused" "/next screens B901
$b"
done
out=$(run "/next screens B901"); case "$out" in "UI BRIEF REFUSED: this brief is for a screens or UI row (it starts /next screens)"*P-1052*look-OK*) r=0;; *) r=1;; esac
ok "fail: the refusal names the reason, the missing citations and the look-OK requirement" $r "$out"
# Pass cases.
expect 0 "pass: a screens brief that cites the whole bar" "/next screens B901
$BAR"
expect 0 "pass: a runtime brief that changes no screen" "/next runtime RT-9
Touches: studio/api/src/engine.ts, studio/tools/x.mjs"
expect 0 "pass: a UI- pipeline row (UI-FAST-LANE) is not a screens row" "/next runtime UI-FAST-LANE
Touches: .github/workflows/ci.yml"
expect 0 "pass: a qa start is not a builder brief" "/qa capability C1.2 on web/src/pages/a.tsx"
expect 0 "pass: a Lead start is not a builder brief" "You are the tech lead. /next screens later."
# The two NOT_BUILDER patterns are the same (focus-check.py and this check never disagree on what a builder brief is).
pat() { python3 -I - "$1" <<'EOF'
import re, sys
s = open(sys.argv[1], encoding="utf-8").read()
m = re.search(r'NOT_BUILDER = re\.compile\((.*?), re\.M\)', s, re.S)
print(re.sub(r"\s+", " ", m.group(1)) if m else "none")
EOF
}
[ "$(pat "$DIR/focus-check.py")" = "$(pat "$CHECK")" ] && [ "$(pat "$CHECK")" != none ]; ok "pass: NOT_BUILDER is the same in focus-check.py and ui-brief-check.py" $?

# The hook path: lane-preflight.sh --hook, the other checks stubbed to pass.
mkdir -p "$T/tools"; cp "$DIR/lane-preflight.sh" "$CHECK" "$T/tools/"
for s in brief-check.sh switch.sh; do printf '#!/usr/bin/env bash\ncat >/dev/null; exit 0\n' > "$T/tools/$s"; done
for s in focus-check.py lab-cap.py touch-overlap.py; do printf 'import sys\nsys.stdin.read()\n' > "$T/tools/$s"; done
hook() { jq -n --arg p "$1" '{tool_name:"mcp__claude-code-remote__create_session",tool_input:{prompt:$p}}' | bash "$T/tools/lane-preflight.sh" --hook; }
out=$(hook "/next screens B901
Done when: x"); echo "$out" | jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | test("UI BRIEF REFUSED.*P-1052"))' >/dev/null
ok "fail: lane-preflight.sh --hook denies a screens brief without the bar, with the reason" $? "$out"
out=$(hook "/next screens B901
$BAR"); [ -z "$out" ]; ok "pass: lane-preflight.sh --hook lets a screens brief with the bar start" $? "$out"

echo; echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
