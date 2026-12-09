#!/bin/bash
# Lanes (P-64, product/LANES.md): which lane this copy is, binding it, making it runnable, and the Lead's two reads. LAB-AUT-6 L2 (9 Dec): sync, status, table, state and branch had no caller and were cut.
#   lane.sh whoami            -> lead | lead-stale (LR-156: a lead/* copy over 24 h or 200 commits behind main) | screens | forms | evidence | runtime | m3 | qa | scout | unbound
#   lane.sh bind <lane>       bind this lane copy (git worktree, or a cloud clone: checks out the lane's newest branch, or
#                             stays on origin/main when that branch is merged, unrelated or older than 24 h: QA-181) once
#   lane.sh setup             make this copy runnable: link .tools when present, npm ci when node_modules is missing
#   lane.sh leads             Lead commits on main in the last 30 minutes and on other claude/* branches not yet in main (one Lead at a time, P-87)
#   lane.sh inbox             findings dropped for the Lead: files in product/inbox/ on main and unmerged devin/* branches (inbox/README.md)
LANES="screens forms runtime m3 evidence qa"  # scout retired 29 Oct (P-146)
P="ai-workers/problem-1-pathway-setup-and-form-filling"
HERE="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "not in the repository"; exit 2; }
MAIN="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)"
# Private split (PS-1b): lanes/, inbox/ and STATE.md are read where the records are (records-dir.sh), else in main.
RECS=$(bash "$MAIN/$P/product/tools/records-dir.sh" 2>/dev/null) || RECS="$MAIN/$P/product"
whoami_() {
  # lead on branch main or lead/* (P-82, P-87: the Mac's main copy, or a cloud clone checked out on main); a lane branch prefix (screens/, forms/, evidence/,
  # runtime/, qa/, or the existing claude/<lane>-* branches and <lane>-* worktree names) maps to that lane;
  # anything else is unbound, never lead.
  # P-188: the tech lead is the Mac's main copy only. A cloud machine (CLAUDE_CODE_REMOTE, or not macOS) is never lead,
  # whatever its branch or .claude/lane says; it falls through to its lane, or unbound.
  local br cloud=""; br=$(git -C "$HERE" branch --show-current 2>/dev/null)
  { [ "${CLAUDE_CODE_REMOTE:-}" = true ] || [ "$(uname)" != Darwin ]; } && cloud=1
  if [ -z "$cloud" ]; then
    [ "$br" = main ] && { echo lead; return; }
    # LR-156 (founder A433/A434): a lead/* copy whose base is over 24 h old or over 200 commits behind origin/main is
    # lead-stale; callers that act for the Lead read it as lead, the lead skill's first step stops with the recut command.
    case "$br" in lead/*) if (cd "$HERE" && bash "$HERE/$P/product/tools/lead-age.sh" stale 2>/dev/null); then echo lead-stale; else echo lead; fi; return;; esac
  fi
  if [ -f "$HERE/.claude/lane" ]; then
    local ln; ln=$(cat "$HERE/.claude/lane")
    [ -n "$cloud" ] && [ "$ln" = lead ] && { echo unbound; return; }
    echo "$ln"; return
  fi
  case "$br" in
    screens/*|claude/screens-*) echo screens;;
    forms/*|claude/forms-*) echo forms;;
    evidence/*|claude/evidence-*) echo evidence;;
    runtime/*|claude/runtime-*) echo runtime;;
    qa/*|claude/qa-*) echo qa;;
    scout/*) echo scout;;
    *) case "$(basename "$HERE")" in
         screens-*) echo screens;; forms-*) echo forms;; evidence-*) echo evidence;;
         runtime-*) echo runtime;; qa-*) echo qa;; *) echo unbound;; esac;;
  esac
}
lane_branch() {  # the lane's newest origin branch with work not yet in main (else its newest), short name
  local rb first=""; for rb in $(git -C "$HERE" for-each-ref --sort=-committerdate --format='%(refname:short)' "refs/remotes/origin/$1/" "refs/remotes/origin/claude/$1-*"); do
    [ -n "$first" ] || first="$rb"
    git -C "$HERE" merge-base --is-ancestor "$rb" origin/main 2>/dev/null && continue
    echo "${rb#origin/}"; return; done
  [ -n "$first" ] && echo "${first#origin/}"
}
# Why bind should not continue the lane's branch origin/$1 (QA-181), or nothing: its last commit is older than
# LANE_STALE_HOURS (24; an abandoned copy such as the qa lane's claude/qa-l10-e3c849 of 30 Oct, which a fresh cloud clone
# checked out on 3 Nov and built 4-day-old screens from), it is already in main, or it shares no history with main.
# Staleness comes first, from the tip's time alone, so an old branch never costs a fetch. A shallow clone (cloud sessions
# fetch 50 commits) is then only ever deepened, 250 commits at a time up to 1000 (--deepen adds history; --shallow-since
# could also cut it, #727 review M1), so an old fork point is not mistaken for no common history.
stale_() {
  local r="origin/$1" t h i; t=$(git -C "$HERE" log -1 --format=%ct "$r" 2>/dev/null) || { echo "not on origin"; return; }
  h="${LANE_STALE_HOURS:-24}"; case "$h" in ''|*[!0-9]*) h=24;; esac
  [ $(($(date +%s) - t)) -gt $((h * 3600)) ] && { echo "older than $h h (last commit $(git -C "$HERE" log -1 --format=%cd --date=format:'%d %b %H:%M' "$r"))"; return; }
  if [ "$(git -C "$HERE" rev-parse --is-shallow-repository 2>/dev/null)" = true ]; then
    for i in 1 2 3 4; do
      git -C "$HERE" merge-base origin/main "$r" >/dev/null 2>&1 && break
      git -C "$HERE" fetch -q --deepen=250 origin main "$1" 2>/dev/null || break
    done
  fi
  git -C "$HERE" merge-base --is-ancestor "$r" origin/main 2>/dev/null && { echo "already in main"; return; }
  git -C "$HERE" merge-base origin/main "$r" >/dev/null 2>&1 || { echo "unrelated to main (no common history$([ "$(git -C "$HERE" rev-parse --is-shallow-repository)" = true ] && echo " in main's last 1000+ commits"))"; return; }
  return 0
}
case "$1" in
  whoami) whoami_ ;;
  bind)
    case "$(whoami_)" in lead|lead-stale) echo "This is the Lead's main copy; lanes run in their own copies."; exit 2;; esac
    echo " $LANES " | grep -q " $2 " || { echo "Lane must be one of: $LANES"; exit 2; }
    cur=$(whoami_); [ "$cur" != unbound ] && [ "$cur" != "$2" ] && { echo "This copy is already the $cur lane. Type: /next $cur"; exit 3; }
    # A cloud clone on a session branch (P-82): continue on the lane's own branch so its pushes reach the Lead.
    if [ "$HERE" = "$MAIN" ] && [ "$cur" = unbound ]; then
      git -C "$HERE" fetch -q origin 2>/dev/null; lb=$(lane_branch "$2")
      # QA-181: a merged, unrelated or stale lane branch is not continued: the lane starts from origin/main on this
      # copy's own branch (its old branch stays on origin; continue it by hand if it holds work you need).
      why=""; [ -n "$lb" ] && why=$(stale_ "$lb")
      if [ -n "$why" ]; then
        git -C "$HERE" diff --quiet && git -C "$HERE" diff --cached --quiet || { echo "Commit or discard local changes before binding."; exit 3; }
        cb=$(git -C "$HERE" branch --show-current); [ -n "$cb" ] || cb="$2/from-main-$(date -u +%Y%m%d-%H%M)"
        if git -C "$HERE" merge-base --is-ancestor HEAD origin/main 2>/dev/null; then
          git -C "$HERE" checkout -q -B "$cb" origin/main && echo "the $2 lane's newest branch $lb is $why: this branch $cb starts from origin/main ($(git -C "$HERE" rev-parse --short origin/main)) and becomes the lane's branch"
        else
          # This copy has its own commits: never moved. A detached HEAD gets a name so the work is not anonymous (#727 m1).
          [ -n "$(git -C "$HERE" branch --show-current)" ] || git -C "$HERE" checkout -q -b "$cb"
          echo "the $2 lane's newest branch $lb is $why; this branch $cb has commits not in main, so it stays as it is (merge origin/main into it)"
        fi
      elif [ -n "$lb" ]; then
        git -C "$HERE" diff --quiet && git -C "$HERE" diff --cached --quiet || { echo "Commit or discard local changes before binding."; exit 3; }
        git -C "$HERE" checkout -q -B "$lb" "origin/$lb" && git -C "$HERE" branch -q -u "origin/$lb" && echo "on the $2 lane's branch $lb"
      else echo "no $2 branch on origin yet: this branch becomes the lane's branch ($(git -C "$HERE" branch --show-current))"; fi
    fi
    mkdir -p "$HERE/.claude" && echo "$2" > "$HERE/.claude/lane" && echo "bound to $2" ;;
  setup)
    case "$(whoami_)" in lead|lead-stale) echo "main copy: nothing to link"; exit 0;; esac
    # A cloud clone (Linux, not a Mac lane worktree): run the cloud setup every time. It is idempotent (seconds when
    # done) and finishes what an interrupted run left, or restarts a database a container restart stopped (P-82).
    if [ "$HERE" = "$MAIN" ] && [ "$(uname -s)" = Linux ]; then bash "$HERE/$P/product/tools/cloud-setup.sh" || exit 5; fi
    # .tools stays optional (P-82): link it when the primary copy has one (Mac node runtime, venv, PDFs, pg data).
    [ -e "$HERE/.tools" ] || { [ -e "$MAIN/.tools" ] && ln -s "$MAIN/.tools" "$HERE/.tools" && echo "linked .tools"; }
    # Packages: every copy installs its own from the committed lockfile (P-82); a prisma generate here can
    # never touch another copy's client, so the copy-on-write clone step is gone.
    SN="$P/prototype/studio"
    [ -d "$HERE/$SN/node_modules" ] || { echo "installing studio packages (npm ci)"; (cd "$HERE/$SN" && npm ci); }
    git config core.hooksPath .githooks && echo "hooks: core.hooksPath=.githooks" ;;
  leads)
    git -C "$HERE" fetch -q origin 2>/dev/null; me=$(git -C "$HERE" branch --show-current)
    git -C "$HERE" log origin/main --since=30.minutes --format='main %h %cr %s' | grep ' lead:'
    # Lead branches too, this copy's own included: at the start of a chat any unmerged Lead commit of the last day is
    # another chat's (24 h, not 30 min: a paused Lead still counts; older unmerged ones are parked branches).
    for b in $(git -C "$HERE" for-each-ref --format='%(refname:short)' refs/remotes/origin/lead/); do
      git -C "$HERE" log "origin/main..$b" --since=24.hours --no-merges --format="$b %h %cr %s" | grep -m1 ' lead:'
    done
    for b in $(git -C "$HERE" for-each-ref --format='%(refname:short)' refs/remotes/origin/claude/); do
      [ "$b" = "origin/$me" ] || git -C "$HERE" log "origin/main..$b" --no-merges --format="$b %h %cr %s" | grep -m1 ' lead:'
    done; true ;;
  inbox)  # findings dropped for the Lead (inbox/README.md): files on main, then unmerged devin/* branches.
    # Acknowledged = merged: the Lead merges each checker branch into its own PR, so a handled branch drops out here.
    git -C "$HERE" fetch -q origin || { echo "Cannot refresh the inbox from GitHub: retry before treating it as empty." >&2; exit 3; }
    git -C "$HERE" ls-tree --name-only origin/main "$P/product/inbox/" | grep -v -e '/README.md$' -e '/DEVIN-PROMPTS.md$' | sed 's|^|main |'
    [ "$RECS" = "$MAIN/$P/product" ] || { ls "$RECS/inbox" 2>/dev/null | grep -v -e '^README.md$' -e '^DEVIN-PROMPTS.md$' | sed 's|^|private inbox/|'; }
    for b in $(git -C "$HERE" for-each-ref --format='%(refname:short)' refs/remotes/origin/devin/); do
      git -C "$HERE" merge-base --is-ancestor "$b" origin/main 2>/dev/null && continue
      echo "$b $(git -C "$HERE" log -1 --format='%h %cr' "$b") · $(git -C "$HERE" diff --name-only "origin/main...$b" | tr '\n' ' ')"
    done; true ;;
  *) sed -n 2,8p "$0"; exit 2 ;;
esac
