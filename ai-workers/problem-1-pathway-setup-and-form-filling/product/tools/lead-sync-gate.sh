#!/usr/bin/env bash
[ "${GITHUB_ACTIONS:-}" = true ] && [ "${XR_BUILDER_RUNNER:-}" = 1 ] && exit 0  # LAB-AUT-6: Mac-only hook, off on the claude-builder.yml runner
# E1 (Lead 18, 29 Nov): the real stop for a Lead copy that is not on origin/main. A SessionStart hook cannot end a
# session (the hooks reference lists SessionStart as context only), so lead-sync.sh start writes .git/lead-sync-refused
# when it refuses, and this UserPromptSubmit hook blocks every prompt in that copy while the file exists, with its reason
# and the way out. A later `lead-sync.sh start` that succeeds (a new session, or the command in a terminal) removes it.
# Any copy without the file (every builder, qa and cloud copy) is never blocked. Test: check-lead-sync.sh.
# SB-1 (founder order 7 Dec, P-214): also a PreToolUse (Bash) hook. In the main copy (lane.sh whoami: lead), a
# sandboxed Bash may not run git merge (any, --abort included), git pull, git reset --hard/--merge/--keep, or a git
# checkout/switch other than of named paths outside .claude: the sandbox cannot write .claude/skills, so they stop
# half-way and freeze the copy (7 Dec 12:1x IST). lead-sync.sh does merges there; outside the sandbox they pass.
# LS-H (Lead 55's ruling, 8 Dec; 02:24 IST a half-done recut froze the founder's typed turn): the gate never blocks a
# prompt any more. (c) With the marker on, it first runs one `lead-sync.sh start`, bounded to GATE_SYNC_S (20) s and at
# most once per GATE_RETRY_S (120) s; a success lifts the marker and the prompt passes. (d) If the copy is still off
# main, the prompt passes with a visible warning, and the stop moves to what would spread an off-main copy: in the main
# copy (lane lead) a Bash `git commit`, `git push`, `gh pr create` (gh.sh too) or lead-pr.sh is denied while the marker
# stands and the copy is behind origin/main (sandboxed or not). A copy 0 behind its origin/main self-heals as before.
TOOLS_D=$(cd "$(dirname "$0")" && pwd)
input=$(cat 2>/dev/null); cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
offmain() {  # $1 git dir: 0 when the marker stands and the copy is behind (or cannot read) origin/main; a 0-behind copy loses its marker
  [ -s "$1/lead-sync-refused" ] || return 1
  if [ ! -e "$1/MERGE_HEAD" ] && git -C "${cwd:-.}" rev-parse -q --verify origin/main >/dev/null 2>&1 \
     && [ "$(git -C "${cwd:-.}" rev-list --count HEAD..origin/main 2>/dev/null)" = 0 ]; then rm -f "$1/lead-sync-refused"; return 1; fi
  return 0; }
if [ "$(printf '%s' "$input" | jq -r '.hook_event_name // empty' 2>/dev/null)" = PreToolUse ]; then
  [ "$(printf '%s' "$input" | jq -r '.tool_name // empty')" = Bash ] || exit 0
  cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
  # LS-H (d): the commit/push/PR stop, sandboxed or not
  pub=$(printf '%s\n' "$cmd" | awk '{ gsub(/&&|\|\||[;|&()`]|\$\(/, "\n"); print }' | awk '
    { sub(/^[[:space:]]+/, ""); n = split($0, w, /[[:space:]]+/); i = 1
      while (i <= n && (w[i] ~ /=/ || w[i] == "command" || w[i] == "env" || w[i] == "sudo" || w[i] == "bash" || w[i] == "sh")) i++
      if (w[i] ~ /(^|\/)lead-pr\.sh$/) { print; next }
      if (w[i] == "gh" || w[i] ~ /(^|\/)gh\.sh$/) { for (j = i + 1; j < n; j++) if (w[j] == "pr" && w[j + 1] == "create") { print; next } next }
      if (w[i] != "git") next; i++
      while (i <= n && w[i] ~ /^-/) { if (w[i] == "-C" || w[i] == "-c") i++; i++ }
      if (w[i] == "commit" || w[i] == "push") print }' | head -1)
  if [ -n "$pub" ] && gdp=$(git -C "${cwd:-.}" rev-parse --absolute-git-dir 2>/dev/null) && offmain "$gdp"; then
    ROOT=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null)
    LANE=$(cd "$ROOT" && bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lane.sh whoami 2>/dev/null)
    case "$LANE" in lead|lead-stale)
      why=$(head -c 400 "$gdp/lead-sync-refused" | tr '\n' ' ')
      jq -n --arg h "$pub" --arg w "$why" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Rule E1 (LS-H d): this Lead copy is not on origin/main, so nothing may be committed, pushed or opened as a PR from it until it is. Refused: `" + $h + "`. Last sync: " + $w + " Fix: run `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` (in a terminal if it names one); this lifts by itself once the copy is on main.")}}'
      exit 0;; esac
  fi
  [ "$(printf '%s' "$input" | jq -r '.tool_input.dangerouslyDisableSandbox // false')" = true ] && exit 0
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
offmain "$gd" || exit 0
# LS-H (c): one bounded start (its own lock makes an overlapping one wait or step aside), at most once per GATE_RETRY_S
TO=$(command -v timeout || command -v gtimeout || true); st="$gd/lead-sync-gate-retry"; tnow=$(date +%s); synced=""
last=$(cat "$st" 2>/dev/null); case "$last" in ''|*[!0-9]*) last=0;; esac
if [ $(( tnow - last )) -ge "${GATE_RETRY_S:-120}" ]; then
  echo "$tnow" > "$st" 2>/dev/null
  ROOT=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null)
  # output to a file, never a pipe: a child the timeout leaves behind cannot hold the gate open
  of=$(mktemp "${TMPDIR:-/tmp}/lead-sync-gate.XXXXXX" 2>/dev/null || echo "$gd/lead-sync-gate.out")
  SYNC_FETCH_S=$(( ${GATE_SYNC_S:-20} * 3 / 5 )) LOCK_WAIT_S=$(( ${GATE_SYNC_S:-20} / 4 )) ${TO:+"$TO" -k 2 "${GATE_SYNC_S:-20}"} bash "$TOOLS_D/lead-sync.sh" start "$ROOT" > "$of" 2>&1 < /dev/null
  synced=$(grep . "$of" | tail -1); rm -f "$of"
  [ -n "$synced" ] || synced="lead-sync.sh start did not finish within ${GATE_SYNC_S:-20} s"
fi
if ! offmain "$gd"; then
  jq -n --arg s "$synced" '{systemMessage:("E1: the Lead copy was off origin/main; the gate re-synced it before this prompt. " + $s), hookSpecificOutput:{hookEventName:"UserPromptSubmit", additionalContext:("E1 (LS-H c): the gate re-synced this Lead copy before this prompt: " + $s)}}'
  exit 0; fi
why=$(head -c 600 "$gd/lead-sync-refused")
jq -n --arg w "$why" --arg s "${synced:-not retried (last try under ${GATE_RETRY_S:-120} s ago)}" '{systemMessage:("⚠ E1: this Lead copy is NOT on origin/main. Your prompt goes through, but commits, pushes and PR creation are refused here until it is (" + $w + "). Fix: bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start in a terminal, or type unstick."), hookSpecificOutput:{hookEventName:"UserPromptSubmit", additionalContext:("Rule E1 (LS-H d): this Lead copy is not on origin/main (" + $w + "). The gate retried one sync: " + $s + ". Work may go on, but git commit, git push, gh pr create and lead-pr.sh are refused in this copy until `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` succeeds; do what the refusal names first, and tell the founder in one line.")}}'
exit 0
