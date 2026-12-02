#!/usr/bin/env bash
# E1 (Lead 18, 29 Nov): the real stop for a Lead copy that is not on origin/main. A SessionStart hook cannot end a
# session (the hooks reference lists SessionStart as context only), so lead-sync.sh start writes .git/lead-sync-refused
# when it refuses, and this UserPromptSubmit hook blocks every prompt in that copy while the file exists, with its reason
# and the way out. A later `lead-sync.sh start` that succeeds (a new session, or the command in a terminal) removes it.
# Any copy without the file (every builder, qa and cloud copy) is never blocked. Test: check-lead-sync.sh.
input=$(cat 2>/dev/null); cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
gd=$(git -C "${cwd:-.}" rev-parse --absolute-git-dir 2>/dev/null) || exit 0
[ -s "$gd/lead-sync-refused" ] || exit 0
why=$(head -c 600 "$gd/lead-sync-refused")
jq -n --arg w "$why" '{decision:"block", reason:("Rule E1: this Lead copy is not on origin/main, so this session may not work (" + $w + "). Fix: do what it names, then run `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` in a terminal (it lifts this block when the copy is on main), or start a new session.")}'
exit 0
