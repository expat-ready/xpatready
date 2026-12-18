#!/usr/bin/env bash
# Test of the build-lane start cap (P-1093, P-1090) where lanes start: lane-preflight.sh --hook on a create_session call
# refuses a 6th build start (5 build lanes in sessions-live.json), and "refresh first" on a stale or missing file; it
# lets a 5th build start, a P-214 fix and a qa or review start through this rule. Then build-lane-cap.py --self-test.
# Throwaway files, no network, US$0.   bash product/tools/check-build-lane-cap.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/buildcap.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }
trap 'rm -rf "$T"' EXIT
live() { python3 -I -c 'import json,sys,time; json.dump({"fetched_at": int(time.time()) - int(sys.argv[2]), "sessions": [{"title": t, "status": "running"} for t in sys.argv[3:]]}, open(sys.argv[1], "w"))' "$@"; }
live "$T/five.json" 60 "screens a" "forms b" "runtime c" "GJ7 d" "Film e" "Lead 14" "qa x"
live "$T/four.json" 60 "screens a" "forms b" "runtime c" "GJ7 d" "Lead 14"
live "$T/old.json" 1500 "screens a"
brief() { printf '%s\nModel: Opus 5.5, effort: medium\nDone when: check-x.sh exits 0; stop after 3 tries.\nDuplicate check: searched BACKLOG; none.\nDo it yourself: git, gh, Read/Edit.\n' "$1"; }
hook() {  # $1 sessions-live file, $2 brief first line -> $out (the hook's JSON or nothing)
  out=$(jq -n --arg p "$(brief "$2")" '{tool_name:"mcp__claude-code-remote__create_session",tool_input:{prompt:$p}}' \
    | BUILD_LIVE="$1" bash "$TOOLS/lane-preflight.sh" --hook 2>&1); code=$?; }
denied() { jq -e '.hookSpecificOutput.permissionDecision == "deny"' >/dev/null 2>&1 <<<"$out" && grep -q "$1" <<<"$out"; }
hook "$T/five.json" "/next screens PL-11b"
ok "5 build lanes: a 6th build start is refused (P-1093)" "$([ $code = 0 ] && denied "5 build lanes are running (cap 5" && echo 1)" "$out"
hook "$T/four.json" "/next screens PL-11b"
ok "4 build lanes: the 5th build start passes this rule" "$(! grep -q "P-1093" <<<"$out" && echo 1)" "$out"
hook "$T/old.json" "/next forms F2"
ok "a 25-minute-old sessions-live.json: refused, refresh first" "$(denied "refresh first" && echo 1)" "$out"
hook "$T/missing.json" "/next runtime R9"
ok "no sessions-live.json: refused, refresh first (never 0 lanes)" "$(denied "refresh first" && echo 1)" "$out"
hook "$T/five.json" "/next runtime main red fix
Tag: P-214"
ok "5 build lanes: a fix tagged P-214 passes this rule" "$(! grep -q "P-1093" <<<"$out" && echo 1)" "$out"
hook "$T/five.json" "/next runtime PF-9: its route registers in its own feature file (P-214)"
ok "5 build lanes: P-214 cited in passing does not exempt a build start (review I1)" "$(denied "5 build lanes are running" && echo 1)" "$out"
out=$(jq -n --arg p "$(brief "Resume as Lead 15")" '{tool_name:"mcp__claude-code-remote__create_session",tool_input:{prompt:$p}}' \
  | BUILD_CAP=abc BUILD_LIVE="$T/four.json" bash "$TOOLS/lane-preflight.sh" --hook 2>&1)
ok "the cap's script crashes (BUILD_CAP=abc): the start is denied, fail closed, even a non-build one (review N2)" "$(denied "ValueError" && echo 1)" "$out"
hook "$T/five.json" "/qa after-merge"
ok "5 build lanes: a qa start passes this rule" "$(! grep -q "P-1093" <<<"$out" && echo 1)" "$out"
hook "$T/old.json" "Kind: review
Review PR 7012"
ok "a stale file: a review start passes this rule" "$(! grep -q "P-1093" <<<"$out" && echo 1)" "$out"
st=$(python3 -I "$TOOLS/build-lane-cap.py" --self-test 2>&1); ok "build-lane-cap.py --self-test" "$([ $? = 0 ] && echo 1)" "$st"
finish
