#!/usr/bin/env bash
# E1 (Lead 18, 29 Nov): the real stop for a Lead copy that is not on origin/main. A SessionStart hook cannot end a
# session (the hooks reference lists SessionStart as context only), so lead-sync.sh start writes .git/lead-sync-refused
# when it refuses, and this UserPromptSubmit hook blocks every prompt in that copy while the file exists, with its reason
# and the way out. A later `lead-sync.sh start` that succeeds (a new session, or the command in a terminal) removes it.
# Any copy without the file (every builder, qa and cloud copy) is never blocked. Test: check-lead-sync.sh.
# A530 / P-882 item 2 (1 Dec; 30 Nov 21:13-23:40 IST two Leads were blocked and nobody knew):
#   * a prompt starting "unstick" always gets through, carrying the refusal and the steps to clear it;
#   * the first prompt after a trip (a scheduled check usually comes within minutes) gets through once, only to push the
#     founder (Claude Code's PushNotification; no script can reach the phone) and try the sync; .git/lead-sync-pushed
#     marks it done (a sync that refuses again never re-arms it; only a successful sync deletes it), so every later prompt is blocked until the sync succeeds. Backup when no prompt comes at all:
#     the Enforcer stamp alarm (design/github-ruleset-2026-12-01.md).
input=$(cat 2>/dev/null); cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
gd=$(git -C "${cwd:-.}" rev-parse --absolute-git-dir 2>/dev/null) || exit 0
[ -s "$gd/lead-sync-refused" ] || exit 0
why=$(head -c 600 "$gd/lead-sync-refused")
prompt=$(printf '%s' "$input" | jq -r '.prompt // empty' 2>/dev/null)
SYNC='bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start'
pass() { jq -n --arg c "$1" '{hookSpecificOutput:{hookEventName:"UserPromptSubmit", additionalContext:$c}}'; exit 0; }
if printf '%s\n' "$prompt" | head -n1 | grep -qiE '^[[:space:]]*unstick([^[:alnum:]_]|$)'; then
  pass "Rule E1 gate (A530): this Lead copy is not on origin/main ($why). Unstick only: do what the reason names (commit, stash or move aside the files it lists; a settings.json conflict takes main's copy), then run \`$SYNC\`; when it prints \"Lead copy on origin/main\" the gate is lifted. Do no other work until then."
fi
if ! [ -e "$gd/lead-sync-pushed" ]; then
  touch "$gd/lead-sync-pushed" 2>/dev/null
  pass "Rule E1 gate tripped (A530): this Lead copy is not on origin/main ($why). Do NOT do the task in this prompt. This turn only: (1) send the founder a PushNotification now: \"Lead copy blocked by the sync gate: <the reason in a few words>. Type unstick to clear it.\"; (2) run \`$SYNC\` once; (3) stop. Every later prompt is blocked until the sync succeeds, except one starting \"unstick\"."
fi
jq -n --arg w "$why" '{decision:"block", reason:("Rule E1: this Lead copy is not on origin/main, so this session may not work (" + $w + "). Fix: type `unstick` (it always gets through), or do what it names and run `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` in a terminal (it lifts this block when the copy is on main), or start a new session.")}'
exit 0
