#!/usr/bin/env bash
# E1 + E2 (Lead 18, 29 Nov; founder 13:04 IST: "Can't my Mac copy and main always be in sync? Nothing should be hooked to
# my local."): the Lead's copy starts every session on origin/main, or the session does not start.
#   lead-sync.sh start [dir]   session-start.sh, Lead copies only. Steps, each refusing with its reason (exit 1):
#     1. fetch origin main only (bounded: SYNC_FETCH_S, 60 s); after a failed or timed-out fetch the half-written
#        .git/objects/pack/tmp_pack_* files are deleted, then it refuses
#     2. tracked files changed: `git stash push -m "lead-sync <date time IST> <branch>"` (a named stash, never lost; git
#        stash list shows it), then go on
#     3. onto origin/main (nothing to do when already 0 behind): a copy with no commit of its own (every commit already on main) is recut as
#        `git switch -C lead/<today IST> origin/main` (upstream origin/lead/<today>), unless a local lead/<today> holds a
#        commit not on main: then that branch is checked out and main merged in. A copy with commits of its own keeps
#        them: origin/main is merged in (never a rebase or reset: pushed history is never rewritten, P-82); a conflict is
#        aborted and refused. On branch main: a fast-forward.
#     4. it checks the copy is 0 behind origin/main, else refuses
#     Prints one line; exit 0 in sync, 1 refused (the line says why and what to run). A refusal also writes
#     .git/lead-sync-refused, and lead-sync-gate.sh (UserPromptSubmit) blocks every prompt while it exists: a SessionStart
#     hook cannot stop a session (hooks reference: "Context only"), so the block is on the first prompt. A later success
#     (a new session, or this command in a terminal) removes it. session-start passes SYNC_FETCH_S=12 (its hook has 30 s).
#   lead-sync.sh behind [dir]  lead-watch.sh, after its fetch: "ACT   Mac copy <n> behind origin/main ..." when behind
#                              (exit 1), else "copy   in sync with origin/main" (exit 0); origin/main unreadable is an ACT.
# Env: SYNC_FETCH_S, NOW (epoch, tests). Test: check-lead-sync.sh.
set -u
mode=${1:-}; D=${2:-.}; M=origin/main; now=${NOW:-$(date +%s)}
g() { git -C "$D" "$@"; }
today() { TZ=Asia/Kolkata date -d "@$now" "+${1:-%Y-%m-%d}" 2>/dev/null || TZ=Asia/Kolkata date -r "$now" "+${1:-%Y-%m-%d}"; }
MARK=""   # .git/lead-sync-refused: while it exists, lead-sync-gate.sh blocks every prompt in this copy (the real stop)
refuse() { local m="REFUSED (E1, Lead copy not on main): $1"; [ -n "$MARK" ] && printf '%s\n' "$m" > "$MARK" 2>/dev/null; echo "$m"; exit 1; }
case "$mode" in
  behind)
    g rev-parse -q --verify "$M^{commit}" >/dev/null || { echo "ACT   Mac copy: $M is not readable here (E2): git fetch origin main"; exit 1; }
    n=$(g rev-list --count "HEAD..$M")
    [ "$n" = 0 ] && { echo "copy   in sync with $M (E2)"; exit 0; }
    echo "ACT   Mac copy $n behind $M (E2): bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start, or start a new session (it syncs at start)"
    exit 1;;
  auto)
    # A572 (founder, 2 Dec: "why can't my lead always by default keep syncing to the main?"): lead-watch.sh, after its
    # fetch: a lead/* branch behind origin/main with no changed tracked files gets origin/main merged in (never a rebase,
    # reset, stash or recut mid-session); a conflict is aborted. Anything it will not do is the same ACT as behind, and
    # never writes the refusal mark (a mid-session refusal must not lock the founder's prompts).
    g rev-parse -q --verify "$M^{commit}" >/dev/null || { echo "ACT   Mac copy: $M is not readable here (E2): git fetch origin main"; exit 1; }
    n=$(g rev-list --count "HEAD..$M")
    [ "$n" = 0 ] && { echo "copy   in sync with $M (E2)"; exit 0; }
    br=$(g branch --show-current 2>/dev/null)
    case "$br" in lead/*) ;; *) echo "ACT   Mac copy $n behind $M on ${br:-a detached HEAD}, not a lead/* branch: not merged automatically (A572); bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start"; exit 1;; esac
    g rev-parse -q --verify MERGE_HEAD >/dev/null 2>&1 && { echo "ACT   Mac copy $n behind $M with a merge in progress: finish or abort it; the next check merges main in (A572)"; exit 1; }
    [ -n "$(g status --porcelain --untracked-files=no 2>/dev/null)" ] && { echo "ACT   Mac copy $n behind $M with changed tracked files: commit them; the next check merges main in (A572)"; exit 1; }
    if g merge -q --no-edit "$M" >/dev/null 2>&1; then echo "copy   merged $M ($n commit(s)) into $br automatically (A572); push it with the next records commit"; exit 0; fi
    g merge --abort >/dev/null 2>&1
    echo "ACT   Mac copy $n behind $M: merging it into $br conflicts (aborted, nothing changed; A572): merge by hand"; exit 1;;
  start) ;;
  *) echo "usage: lead-sync.sh start|behind|auto [dir]" >&2; exit 2;;
esac
gd=$(g rev-parse --absolute-git-dir 2>/dev/null) || refuse "$D is not a git copy"
MARK="$gd/lead-sync-refused"
# GNU timeout is gtimeout on the Mac (Homebrew; ENVIRONMENT.md); with neither, the fetch runs bounded by its low-speed limit only.
TO=$(command -v timeout || command -v gtimeout || true)
# 1. main only, bounded; a killed fetch leaves tmp_pack files behind (seen on the Mac: GBs of them), so they go.
if ! ${TO:+"$TO" "${SYNC_FETCH_S:-60}"} git -C "$D" -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=20 fetch -q origin main 2>/dev/null; then
  n=$(find "$gd/objects/pack" -maxdepth 1 -name 'tmp_pack_*' 2>/dev/null | wc -l | tr -d ' ')
  find "$gd/objects/pack" -maxdepth 1 -name 'tmp_pack_*' -delete 2>/dev/null
  refuse "origin main could not be fetched (GitHub unreachable or over ${SYNC_FETCH_S:-60} s); ${n} tmp_pack file(s) deleted. Check the network, then start again."
fi
g rev-parse -q --verify "$M^{commit}" >/dev/null || refuse "$M is not readable after the fetch"
br=$(g branch --show-current 2>/dev/null); did=""
# 2. a named stash for changed tracked files (untracked files stay where they are; a switch never touches them)
if [ -n "$(g status --porcelain --untracked-files=no 2>/dev/null)" ]; then
  name="lead-sync $(today '%Y-%m-%d %H:%M') IST ${br:-detached}"
  g stash push -q -m "$name" >/dev/null 2>&1 || refuse "tracked files are changed and could not be stashed: commit or stash them (git stash push -m \"$name\")"
  did="changed files stashed as \"$name\" (git stash list); "
fi
# 3. onto origin/main
own=$(g rev-list --count "$M..HEAD")
new="lead/$(today)"
if [ "$(g rev-list --count "HEAD..$M")" = 0 ]; then
  how="already on $M (${br:-detached})"
elif [ "$br" = main ]; then
  g merge -q --ff-only "$M" >/dev/null 2>&1 || refuse "${did}local main has commits not on origin/main and cannot fast-forward: push them on a lead/<date> branch, then start again"
  how="main fast-forwarded"
elif [ "$own" = 0 ]; then
  extra=0; [ "$br" != "$new" ] && g rev-parse -q --verify "refs/heads/$new" >/dev/null && extra=$(g rev-list --count "$new" --not "$M")
  if [ "$extra" != 0 ]; then
    g switch -q "$new" 2>/dev/null || refuse "${did}could not switch to $new (it holds $extra commit(s) not on main)"
    g merge -q --no-edit "$M" >/dev/null 2>&1 || { g merge --abort >/dev/null 2>&1; refuse "${did}merging $M into $new conflicts: merge it by hand, then start again"; }
    how="switched to $new (its $extra commit(s) kept) and merged $M"
  else
    g switch -q -C "$new" "$M" 2>/dev/null || refuse "${did}the recut to $new failed: git switch -C $new $M"
    g config "branch.$new.remote" origin; g config "branch.$new.merge" "refs/heads/$new"
    how="recut ${br:-detached} → $new"
  fi
else
  [ -n "$br" ] || refuse "${did}a detached HEAD with $own commit(s) not on main: put them on a branch (git switch -c lead/$(today)-kept), then start again"
  g merge -q --no-edit "$M" >/dev/null 2>&1 || { g merge --abort >/dev/null 2>&1; refuse "${did}merging $M into $br ($own commit(s) of its own) conflicts or a commit hook refused it: merge it by hand, then start again"; }
  how="merged $M into $br (its $own commit(s) kept)"
fi
# 4. proof
left=$(g rev-list --count "HEAD..$M")
[ "$left" = 0 ] || refuse "${did}still $left behind $M after: $how"
rm -f "$MARK"
echo "Lead copy on $M (E1): ${did}${how} at $(g rev-parse --short=9 HEAD). Skills and hooks that changed take effect in the next session."
exit 0
