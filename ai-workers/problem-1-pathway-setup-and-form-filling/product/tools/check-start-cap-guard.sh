#!/usr/bin/env bash
# LR-155 slice (audit 27 Nov row 53, LR-104): start-cap-guard.py refuses the 6th session start in one turn and lets the
# first five, and starts after a new typed message, through. Each case runs the guard directly and through the command
# .claude/settings.json runs for the tool (so unwiring it fails this test). Transcripts are written by hand in Claude
# Code's JSONL shape. US$0, no network.
#   bash product/tools/check-start-cap-guard.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
G="$TOOLS/start-cap-guard.py"; ROOT="$(cd "$TOOLS/../../../.." && pwd)"; SET="${HOOKS_SETTINGS:-$ROOT/.claude/settings.json}"
T=$(mktemp -d "${TMPDIR:-/tmp}/sc.XXXXXXXX"); trap 'rm -rf "${T:?}"' EXIT
human() { jq -cn --arg t "$1" '{type:"user", message:{role:"user", content:$t}}'; }
result() { jq -cn '{type:"user", message:{role:"user", content:[{type:"tool_result", tool_use_id:"x", content:"ok"}]}}'; }
start() { jq -cn --arg n "${1:-mcp__claude-code-remote__create_session}" --argjson s "${2:-false}" '{type:"assistant", isSidechain:$s, message:{role:"assistant", content:[{type:"tool_use", id:"t", name:$n, input:{prompt:"/next screens X-1"}}]}}'; }
other() { jq -cn '{type:"assistant", message:{role:"assistant", content:[{type:"tool_use", id:"t", name:"Bash", input:{command:"ls"}}]}}'; }
mk() { local f="$T/$1.jsonl"; shift; : > "$f"; for l in "$@"; do printf '%s\n' "$l" >> "$f"; done; echo "$f"; }
hin() { jq -n --arg p "$1" --arg t "${2:-mcp__claude-code-remote__create_session}" '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:{prompt:"/next screens X-2"}, transcript_path:$p, cwd:"/"}'; }
direct() { local o; o=$(printf '%s' "$1" | python3 -I "$G"); jq -e '.hookSpecificOutput.permissionDecisionReason | startswith("Rule LR-104:")' <<<"$o" >/dev/null 2>&1 && echo deny || echo allow; }
wired() {  # $1 tool name, $2 input → deny when a command settings.json runs for that tool refuses with Rule LR-104
  local c o r=allow
  while IFS= read -r c; do [ -n "$c" ] || continue
    o=$(printf '%s' "$2" | CLAUDE_PROJECT_DIR="$ROOT" timeout 30 bash -c "$c" 2>/dev/null)
    jq -e '.hookSpecificOutput.permissionDecisionReason | startswith("Rule LR-104:")' <<<"$o" >/dev/null 2>&1 && r=deny
  done <<< "$(python3 -I - "$SET" "$1" <<'P'
import json, re, sys
for m in json.load(open(sys.argv[1])).get("hooks", {}).get("PreToolUse", []):
    if m.get("matcher") and not re.search(m["matcher"], sys.argv[2]): continue
    for h in m.get("hooks", []):
        if h.get("type") == "command" and "if" not in h and "start-cap-guard" in h.get("command", ""): print(h["command"])
P
)"; echo "$r"; }
both() { local a b; a=$(direct "$4"); b=$(wired "$3" "$4"); ok "$2" "$([ "$a" = "$1" ] && [ "$b" = "$1" ] && echo 1)" "direct $a, through settings.json $b"; }

S=$(start); R=$(result)
f=$(mk five "$(human 'start the lanes')" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R")
both deny "the 6th start in one turn is refused (5 already started)" mcp__claude-code-remote__create_session "$(hin "$f")"
both deny "... also for start_session" start_session "$(hin "$f" start_session)"
f=$(mk four "$(human 'start the lanes')" "$S" "$R" "$S" "$R" "$(other)" "$R" "$S" "$R" "$S" "$R")
both allow "the 5th start passes (4 already; other tools do not count)" mcp__claude-code-remote__create_session "$(hin "$f")"
f=$(mk newturn "$(human 'go')" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R" "$(human 'now the next batch')" "$S" "$R")
both allow "a new typed message starts a new count" mcp__claude-code-remote__create_session "$(hin "$f")"
f=$(mk side "$(human 'go')" "$(start x true)" "$(start mcp__claude-code-remote__create_session true)" "$(start mcp__claude-code-remote__create_session true)" "$(start mcp__claude-code-remote__create_session true)" "$(start mcp__claude-code-remote__create_session true)" "$(start mcp__claude-code-remote__create_session true)" "$S" "$R")
both allow "a subagent's starts (sidechain) are not this turn's" mcp__claude-code-remote__create_session "$(hin "$f")"
f=$(mk results "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R")
both deny "tool results are not a typed message: with no person's message the whole transcript is the turn" mcp__claude-code-remote__create_session "$(hin "$f")"
note() { jq -cn '{type:"user", origin:{kind:"task-notification"}, message:{role:"user", content:"<task-notification>CI done</task-notification>"}}'; }
typedh() { jq -cn '{type:"user", origin:{kind:"human"}, message:{role:"user", content:"next batch"}}'; }
f=$(mk notes "$(typedh)" "$S" "$R" "$S" "$R" "$(note)" "$S" "$R" "$S" "$R" "$(note)" "$S" "$R")
both deny "a task notification (origin.kind) is not a typed message: the count goes on across it" mcp__claude-code-remote__create_session "$(hin "$f")"
f=$(mk human2 "$(typedh)" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R" "$S" "$R" "$(typedh)" "$S" "$R")
both allow "... while a message with origin.kind human starts a new count" mcp__claude-code-remote__create_session "$(hin "$f")"
rt() { jq -cn '{type:"user", message:{role:"user", content:[{type:"tool_result", tool_use_id:"x", content:"ok"}, {type:"text", text:"note"}]}}'; }
f=$(mk restext "$(human 'go')" "$S" "$(rt)" "$S" "$(rt)" "$S" "$(rt)" "$S" "$(rt)" "$S" "$(rt)")
both deny "a tool result that also carries text is not a typed message" mcp__claude-code-remote__create_session "$(hin "$f")"
both allow "no transcript: fails open" mcp__claude-code-remote__create_session "$(hin "$T/none.jsonl")"
out=$(printf 'not json' | python3 -I "$G"); r=$?
ok "input that is not a hook event: no output, exit 0" "$([ $r = 0 ] && [ -z "$out" ] && echo 1)" "exit $r: $out"
f=$(mk three "$(human 'go')" "$S" "$R" "$S" "$R" "$S" "$R")
o=$(hin "$f" | START_CAP=3 python3 -I "$G")
ok "START_CAP sets the cap; the refusal has the rule id, the count and the fix (LR-051)" "$(jq -e '.hookSpecificOutput.permissionDecisionReason | test("^Rule LR-104: this turn has already started 3 sessions.*Fix: start the rest as cards")' <<<"$o" >/dev/null && echo 1)" "$o"
ok "settings.json runs it only when the file exists ([ -f ] || exit 0)" "$(jq -e '[.hooks.PreToolUse[].hooks[] | select(.command | contains("start-cap-guard.py")) | .command | test("\\[ -f \"\\$f\" \\] \\|\\| exit 0")] | length == 1 and all' "$SET" >/dev/null && echo 1)"
finish
