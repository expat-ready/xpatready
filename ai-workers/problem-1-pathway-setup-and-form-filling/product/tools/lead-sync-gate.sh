#!/usr/bin/env bash
# E1 (Lead 18, 29 Nov): the real stop for a Lead copy that is not on origin/main. A SessionStart hook cannot end a
# session (the hooks reference lists SessionStart as context only), so lead-sync.sh start writes .git/lead-sync-refused
# when it refuses, and this UserPromptSubmit hook blocks every prompt in that copy while the file exists, with its reason
# and the way out. A later `lead-sync.sh start` that succeeds (a new session, or the command in a terminal) removes it.
# Any copy without the file (every builder, qa and cloud copy) is never blocked. Test: check-lead-sync.sh.
input=$(cat 2>/dev/null); cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
gd=$(git -C "${cwd:-.}" rev-parse --absolute-git-dir 2>/dev/null) || exit 0
# A540 (5): a prompt of "unstick" always passes, and lifts the marker, so a chat can never be frozen by this gate.
p=$(printf '%s' "$input" | jq -r '.prompt // empty' 2>/dev/null | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]./!')
# A540 (6): standbys share this copy; their 10-min "run lead-watch gap" must run, since it is what pushes the founder.
[ "$p" = runlead-watchgap ] && exit 0
if [ "$p" = unstick ]; then
  [ -e "$gd/lead-sync-refused" ] && mv -f "$gd/lead-sync-refused" "$gd/lead-sync-refused.lifted" 2>/dev/null
  echo "unstick (A540): the E1 prompt gate is lifted for this copy. Bring it onto main now: bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start (its last refusal, if any, is in .git/lead-sync-refused.lifted)."
  exit 0
fi
[ -s "$gd/lead-sync-refused" ] || exit 0
# Self-heal (1 Dec): a copy merged by hand (or by a later sync) that is now 0 behind its local origin/main, with no merge
# in progress, is on main: the stale marker goes and the prompt passes. Before this, a marker outlived its cause.
if [ ! -e "$gd/MERGE_HEAD" ] && git -C "${cwd:-.}" rev-parse -q --verify origin/main >/dev/null 2>&1 \
   && [ "$(git -C "${cwd:-.}" rev-list --count HEAD..origin/main 2>/dev/null)" = 0 ]; then rm -f "$gd/lead-sync-refused"; exit 0; fi
why=$(head -c 600 "$gd/lead-sync-refused")
jq -n --arg w "$why" '{decision:"block", reason:("Rule E1: this Lead copy is not on origin/main, so this session may not work (" + $w + "). Fix: do what it names, then run `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` in a terminal (it lifts this block when the copy is on main), or start a new session.")}'
exit 0
