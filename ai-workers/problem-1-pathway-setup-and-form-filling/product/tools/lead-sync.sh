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
  start) ;;
  *) echo "usage: lead-sync.sh start|behind [dir]" >&2; exit 2;;
esac
gd=$(g rev-parse --absolute-git-dir 2>/dev/null) || refuse "$D is not a git copy"
MARK="$gd/lead-sync-refused"
# GNU timeout is gtimeout on the Mac (Homebrew; ENVIRONMENT.md); with neither, the fetch runs bounded by its low-speed limit only.
TO=$(command -v timeout || command -v gtimeout || true)
# 1. main only, bounded; a killed fetch leaves tmp_pack files behind (seen on the Mac: GBs of them), so they go.
if ! ${TO:+"$TO" "${SYNC_FETCH_S:-60}"} git -C "$D" -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=20 fetch -q origin main 2>/dev/null; then
  n=$(find "$gd/objects/pack" -maxdepth 1 -name 'tmp_pack_*' 2>/dev/null | wc -l | tr -d ' ')
  find "$gd/objects/pack" -maxdepth 1 -name 'tmp_pack_*' -delete 2>/dev/null
  # E1-safe (1 Dec, founder: "it gets stuck"): a slow or unreachable GitHub says nothing about whether the copy is off
  # main, so it no longer blocks every prompt. It warns; lead-watch's E2 line (lead-sync.sh behind) still ACTs if behind.
  echo "WARN (E1): origin main could not be fetched (GitHub unreachable or over ${SYNC_FETCH_S:-60} s); ${n} tmp_pack file(s) deleted. Working on the local copy, which may be behind: run lead-sync.sh start when the network is back."
  exit 0
fi
g rev-parse -q --verify "$M^{commit}" >/dev/null || refuse "$M is not readable after the fetch"
br=$(g branch --show-current 2>/dev/null); did=""
# 2. a named stash for changed tracked files (untracked files stay where they are; a switch never touches them)
if [ -n "$(g status --porcelain --untracked-files=no 2>/dev/null)" ]; then
  name="lead-sync $(today '%Y-%m-%d %H:%M') IST ${br:-detached}"
  g stash push -q -m "$name" >/dev/null 2>&1 || refuse "tracked files are changed and could not be stashed: commit or stash them (git stash push -m \"$name\")"
  did="changed files stashed as \"$name\" (git stash list); "
fi
# 2b. untracked files main adds (left by a QA run or an earlier half merge) make every merge fail. A byte-identical
#     one is removed; a different one is moved, never lost, to .git/lead-sync-kept/<date time>/<path>.
kept=""
while IFS= read -r f; do
  [ -n "$f" ] && [ -e "$D/$f" ] || continue
  g ls-files --error-unmatch -- "$f" >/dev/null 2>&1 && continue
  if g show "$M:$f" 2>/dev/null | cmp -s - "$D/$f"; then rm -f "$D/$f"
  else k="$gd/lead-sync-kept/$(today '%Y%m%d-%H%M')/$f"; mkdir -p "$(dirname "$k")" && mv "$D/$f" "$k" && kept="$kept $f"; fi
done < <(g diff --name-only --diff-filter=A HEAD "$M" 2>/dev/null)
[ -n "$kept" ] && did="${did}untracked files in the way moved to $gd/lead-sync-kept:${kept}; "
# A Lead branch carries records (STATE, DECISIONS, history, design, BACKLOG, RULES). A conflict anywhere else (settings,
# tools, hooks, CI, app code) means main holds the newer, reviewed version: take main's side there and finish the merge.
# A conflict in a record still refuses (it needs a person). mergeup <branch-label>: 0 merged, 1 refused (merge aborted).
mergeup() {
  g merge -q --no-edit "$M" >/dev/null 2>&1 && return 0
  [ -e "$gd/MERGE_HEAD" ] || return 1
  local u rec="" f; u=$(g diff --name-only --diff-filter=U 2>/dev/null)
  [ -n "$u" ] || { g merge --abort >/dev/null 2>&1; return 1; }
  while IFS= read -r f; do
    case "$f" in .claude/*|.githooks/*|.github/*|*/product/tools/*|*/prototype/*|*/code/*) g checkout -q --theirs -- "$f" 2>/dev/null && g add -- "$f" || rec="$rec $f";;
      *) rec="$rec $f";; esac
  done <<<"$u"
  if [ -z "$rec" ] && g commit -q --no-edit >/dev/null 2>&1; then did="${did}conflicts taken from $M:$(printf ' %s' $u); "; return 0; fi
  g merge --abort >/dev/null 2>&1; CONF="${rec:-$(printf ' %s' $u)}"; return 1
}
CONF=""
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
    mergeup || refuse "${did}merging $M into $new conflicts in a record (${CONF# }): merge it by hand, then start again"
    how="switched to $new (its $extra commit(s) kept) and merged $M"
  else
    g switch -q -C "$new" "$M" 2>/dev/null || refuse "${did}the recut to $new failed: git switch -C $new $M"
    g config "branch.$new.remote" origin; g config "branch.$new.merge" "refs/heads/$new"
    how="recut ${br:-detached} → $new"
  fi
else
  [ -n "$br" ] || refuse "${did}a detached HEAD with $own commit(s) not on main: put them on a branch (git switch -c lead/$(today)-kept), then start again"
  mergeup || refuse "${did}merging $M into $br ($own commit(s) of its own) conflicts in a record or a commit hook refused it (${CONF# }): in a terminal run git merge origin/main, fix those files, git commit, then bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start"
  how="merged $M into $br (its $own commit(s) kept)"
fi
# 4. proof
left=$(g rev-list --count "HEAD..$M")
[ "$left" = 0 ] || refuse "${did}still $left behind $M after: $how"
rm -f "$MARK"
echo "Lead copy on $M (E1): ${did}${how} at $(g rev-parse --short=9 HEAD). Skills and hooks that changed take effect in the next session."
exit 0
