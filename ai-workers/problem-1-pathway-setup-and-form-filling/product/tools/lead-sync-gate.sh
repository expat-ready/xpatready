#!/usr/bin/env bash
# E1 (Lead 18, 29 Nov): the real stop for a Lead copy that is not on origin/main. A SessionStart hook cannot end a
# session (the hooks reference lists SessionStart as context only), so lead-sync.sh start writes .git/lead-sync-refused
# when it refuses, and this UserPromptSubmit hook blocks every prompt in that copy while the file exists, with its reason
# and the way out. A later `lead-sync.sh start` that succeeds (a new session, or the command in a terminal) removes it.
# Any copy without the file (every builder, qa and cloud copy) is never blocked. Test: check-lead-sync.sh.
# SB-1 (founder order 7 Dec, P-214): also a PreToolUse (Bash) hook. In the main copy (lane.sh whoami: lead), a
# sandboxed Bash may not run git merge (any, --abort included), git pull, git reset --hard/--merge/--keep, or a git
# checkout/switch other than of named paths outside .claude: the sandbox cannot write .claude/skills, so they stop
# half-way and freeze the copy (7 Dec 12:1x IST). lead-sync.sh does merges there; outside the sandbox they pass.
input=$(cat 2>/dev/null); cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
if [ "$(printf '%s' "$input" | jq -r '.hook_event_name // empty' 2>/dev/null)" = PreToolUse ]; then
  [ "$(printf '%s' "$input" | jq -r '.tool_name // empty')" = Bash ] || exit 0
  [ "$(printf '%s' "$input" | jq -r '.tool_input.dangerouslyDisableSandbox // false')" = true ] && exit 0
  cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
  hit=$(printf '%s\n' "$cmd" | awk '{ gsub(/&&|\|\||[;|&()`]|\$\(/, "\n"); print }' | awk '
    { sub(/^[[:space:]]+/, ""); n = split($0, w, /[[:space:]]+/); i = 1
      while (i <= n && (w[i] ~ /=/ || w[i] == "command" || w[i] == "env" || w[i] == "sudo")) i++
      if (w[i] != "git") next; i++
      while (i <= n && w[i] ~ /^-/) { if (w[i] == "-C" || w[i] == "-c") i++; i++ }
      v = w[i]; rest = ""; for (j = i + 1; j <= n; j++) rest = rest " " w[j]
      if (v == "merge" || v == "pull" || v == "rebase" || v == "cherry-pick") { print; next }
      if (v == "stash" && rest ~ /^ (pop|apply)( |$)/) { print; next }
      if (v == "reset" && rest ~ /(^| )--(hard|merge|keep)( |$)/) { print; next }
      if (v == "checkout" || v == "switch") {
        p = index(rest " ", " -- "); if (!p) { print; next }
        m = split(substr(rest, p + 4), ps, /[[:space:]]+/)
        for (k = 1; k <= m; k++) if (ps[k] ~ /^(\.|\.\/|:\/|\*)$/ || ps[k] ~ /^(\.\/)?\.claude/) { print; next } } }' | head -1)
  [ -n "$hit" ] || exit 0
  ROOT=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || exit 0
  LANE=$(cd "$ROOT" && bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lane.sh whoami 2>/dev/null)
  case "$LANE" in lead|lead-stale) ;; *) exit 0;; esac
  jq -n --arg h "$hit" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Rule SB-1: no git merge, merge --abort, pull, reset --hard/--merge or checkout that can touch .claude/skills from a sandboxed Bash in the main copy (the sandbox cannot write there; the command stops half-way and freezes the copy). Refused: `" + $h + "`. Fix: run `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` (it merges safely and prints any command a terminal must run), or run the command yourself in a terminal.")}}'
  exit 0
fi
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
