#!/usr/bin/env bash
# LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2, rows 24, 60, 85: built but not running): the hooks
# queued-push-guard.sh (B193, P-619) and ist-time-guard.py (P-302; wired after its plan-word fix, #4309) run from
# .claude/settings.json. wip-guard.py (P-622) was left unwired (review of #4285: qa/built/ is never emptied, so it would
# refuse almost every build start) and retired by LR-155 (rules/retired-2026-11-29.md, "Hooks retired").
# Break-it test through the wiring, not the guard file: each case reads the commands settings.json runs for that tool
# (matcher as a regex; entries with an `if:` filter are skipped), runs them as Claude Code does (bash -c, with
# CLAUDE_PROJECT_DIR = this repository), does the wrong thing and expects a deny naming the rule; the right thing passes.
# Unwire one line and this test fails (guards.d/OS-0lr155wire.sh). gh is a fake on PATH. US$0, no network.
#   bash product/tools/check-hooks-wired.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
ROOT="$(cd "$TOOLS/../../../.." && pwd)"; SET="${HOOKS_SETTINGS:-$ROOT/.claude/settings.json}"
T=$(mktemp -d "${TMPDIR:-/tmp}/hw.XXXXXXXX"); trap 'rm -rf "${T:?}"' EXIT
cmds() {  # $1 event, $2 tool name → each command settings.json runs for it, one per line
  python3 -I - "$SET" "$1" "$2" <<'P'
import json, re, sys
d = json.load(open(sys.argv[1]))
for m in d.get("hooks", {}).get(sys.argv[2], []):
    if m.get("matcher") and not re.search(m["matcher"], sys.argv[3]): continue
    for h in m.get("hooks", []):
        if h.get("type") == "command" and "if" not in h: print(h["command"].replace("\n", " "))
P
}
reasons() {  # $1 event, $2 tool name, $3 hook input JSON → every deny reason the wired hooks give (env passes through)
  local c out
  while IFS= read -r c; do [ -n "$c" ] || continue
    out=$(printf '%s' "$3" | CLAUDE_PROJECT_DIR="$ROOT" PATH="$T/bin:$PATH" timeout 30 bash -c "$c" 2>/dev/null)
    printf '%s' "$out" | jq -r 'select(.hookSpecificOutput.permissionDecision == "deny") | .hookSpecificOutput.permissionDecisionReason' 2>/dev/null
  done <<< "$(cmds "$1" "$2")"
}
says() { grep -q "^Rule $1:" <<< "$2" && echo deny || echo allow; }   # $1 rule id, $2 reasons

# P-302 ist-time-guard: an edit of STATE.md that writes a stamp ahead of now is refused; a past time, a plan on a later
# day and a quote kept word for word pass (#4309).
NOW=$(TZ=Asia/Kolkata date -d '2026-11-29 10:00' +%s); export NOW
ed() {  # $1 tool, $2 path, $3 new text → the input Claude Code sends for that tool (review of #4328, Nit 1)
  case "$1" in
    Write) jq -n --arg p "$2" --arg n "$3" '{hook_event_name:"PreToolUse", tool_name:"Write", tool_input:{file_path:$p, content:$n}, cwd:"/"}';;
    MultiEdit) jq -n --arg p "$2" --arg n "$3" '{hook_event_name:"PreToolUse", tool_name:"MultiEdit", tool_input:{file_path:$p, edits:[{old_string:"x", new_string:$n}]}, cwd:"/"}';;
    *) jq -n --arg t "$1" --arg p "$2" --arg n "$3" '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:{file_path:$p, old_string:"x", new_string:$n}, cwd:"/"}';;
  esac; }
S="$T/c/$PRODREL/STATE.md"
for t in Edit Write MultiEdit; do
  r=$(says P-302 "$(reasons PreToolUse $t "$(ed $t "$S" 'updated: 29 Nov 12:30 IST by Lead 18')")")
  ok "$t of STATE.md writing a stamp 2.5 h ahead is refused through settings.json (Rule P-302)" "$([ "$r" = deny ] && echo 1)" "got $r"; done
for n in 'updated: 29 Nov 09:40 IST by Lead 18' 'PRODUCT RESTARTS 04:00 IST 30 Nov' 'founder, word for word: "Yes, add 29 Nov 23:59"'; do
  r=$(says P-302 "$(reasons PreToolUse Edit "$(ed Edit "$S" "$n")")")
  ok "... passes through settings.json: $n" "$([ "$r" = allow ] && echo 1)" "got $r"; done
r=$(says P-302 "$(reasons PreToolUse Edit "$(ed Edit "$T/c/notes.md" 'updated: 29 Nov 12:30 IST')")")
ok "... and other files are not judged" "$([ "$r" = allow ] && echo 1)" "got $r"

# P-619 queued-push-guard: a push to a PR labelled queued is refused (Bash and the GitHub MCP writes); others pass.
mkdir -p "$T/bin" "$T/f/lane"; git init -q -b lane/x "$T/push"
cat > "$T/bin/gh" <<'G'
#!/bin/bash
if [ "$1" = api ]; then [ -n "${FAKE_FAIL:-}" ] && { echo "HTTP 502" >&2; exit 1; }; e=$2   # REST, as the guard reads (GraphQL is refused in cloud sessions)
  case "$e" in *pulls\?head=*) [ -n "${FAKE_ALL:-}" ] && { echo '[{"number":99,"head":{"ref":"other"},"labels":[{"name":"queued"}]}]'; exit; }   # GitHub ignoring a bad filter
    case "$e" in *head=*%3A*) ;; *) exit 1;; esac; b=${e#*%3A}; b=$(printf '%s' "${b%%&*}" | python3 -I -c 'import sys,urllib.parse; print(urllib.parse.unquote(sys.stdin.read()))')
    jq --arg b "$b" 'map(. + {head: {ref: $b}})' "$FAKE/$b.json" 2>/dev/null || echo '[]';; */pulls/*) cat "$FAKE/view-${e##*/}.json";; *) exit 1;; esac; exit; fi
[ "$1" = pr ] && { echo "HTTP 403: GitHub GraphQL is not available from Claude Code sessions" >&2; exit 1; }   # gh pr view / list use GraphQL
[ "$2" = view ] && { cat "$FAKE/view-$3.json"; exit; }
for a; do [ "$p" = --head ] && b=$a; p=$a; done; cat "$FAKE/$b.json" 2>/dev/null || echo '[]'
G
chmod +x "$T/bin/gh"; export FAKE="$T/f"
echo '[{"number":12,"labels":[{"name":"queued"}]}]' > "$T/f/lane/x.json"; echo '[{"number":13,"labels":[]}]' > "$T/f/free.json"
echo '{"number":12,"labels":[{"name":"queued"}]}' > "$T/f/view-12.json"; echo '{"number":13,"labels":[]}' > "$T/f/view-13.json"
pb() { jq -n --arg c "$1" --arg d "$T/push" '{hook_event_name:"PreToolUse", tool_name:"Bash", tool_input:{command:$c}, cwd:$d}'; }
pm() { jq -n --arg t "$1" --argjson i "$2" --arg d "$T/push" '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:$i, cwd:$d}'; }
r=$(says B193 "$(reasons PreToolUse Bash "$(pb 'git push -u origin lane/x')")")
ok "git push to the queued PR's branch is refused through settings.json (Rule B193, P-619)" "$([ "$r" = deny ] && echo 1)" "got $r"
r=$(says B193 "$(reasons PreToolUse Bash "$(pb 'git push -u origin free')")")
ok "... a push to a branch not queued passes" "$([ "$r" = allow ] && echo 1)" "got $r"
for tn in mcp__github__push_files mcp__github__create_or_update_file mcp__github__delete_file; do
  r=$(says B193 "$(reasons PreToolUse $tn "$(pm $tn '{"owner":"o","repo":"r","branch":"lane/x"}')")")
  ok "$tn to the queued branch is refused through settings.json (Rule B193, P-619)" "$([ "$r" = deny ] && echo 1)" "got $r"; done
r=$(says B193 "$(reasons PreToolUse mcp__github__update_pull_request_branch "$(pm mcp__github__update_pull_request_branch '{"owner":"o","repo":"r","pullNumber":12}')")")
ok "mcp__github__update_pull_request_branch of the queued PR is refused through settings.json (Rule B193, P-619)" "$([ "$r" = deny ] && echo 1)" "got $r"
r=$(says B193 "$(reasons PreToolUse mcp__github__push_files "$(pm mcp__github__push_files '{"owner":"o","repo":"r","branch":"free"}')")")
ok "... a GitHub MCP write to a branch not queued passes" "$([ "$r" = allow ] && echo 1)" "got $r"

# A copy without the guard file (an older branch) is never blocked: the wiring skips a missing file.
for g in ist-time-guard.py queued-push-guard.sh; do
  ok "settings.json runs $g only when the file exists ([ -f ] || exit 0)" "$(jq -e --arg g "$g" '[.hooks.PreToolUse[].hooks[] | select(.command | contains($g)) | .command | test("\\[ -f \"\\$f\" \\] \\|\\| exit 0")] | length > 0 and all' "$SET" >/dev/null && echo 1)"; done
finish
