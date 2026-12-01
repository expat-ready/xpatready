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
#   A530 / P-882 item 2 (1 Dec; on 30 Nov 21:13-23:40 IST the gate blocked two Leads: 7 untracked tools files identical
#   to main's stopped the merge): (a) untracked files that main also has, byte for byte, are moved aside to
#   .git/lead-sync-aside/<stamp>/ before the switch or merge (a different untracked file still refuses, never lost);
#   (b) a merge that conflicts on .claude/settings.json takes main's copy (settings stay as on main, P-387), other
#   conflicts still abort and refuse; (c) a lead/* branch is recut onto lead/<today> at origin/main once its own work is
#   all on main (its records PR merged: the tree equals main's), and a lead/<older day> with no commit of its own is
#   recut too; the old branch is kept, never rewritten. The gate's "unstick" pass and founder push: lead-sync-gate.sh.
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
# P-885 / A533 (B) (1 Dec; at 08:45 IST the Enforcer task's start stashed the Lead's unsaved records): called by
# session-start, SYNC_SESSION_ID carries the hook's session_id, and the sync runs only when it is the session on the
# current_lead line (current-lead.sh --id --no-fetch: refs as last fetched, never every lead/* head; "local_" ignored). Any other session in the Lead's folder (the
# Enforcer, the founder desk, standbys), an empty id, or an unreadable line: skipped, exit 0, nothing fetched, stashed,
# moved or marked. Unset (a person running the command in a terminal): it runs as before.
if [ -n "${SYNC_SESSION_ID+set}" ]; then
  TOc=$(command -v timeout || command -v gtimeout || true)
  lead=$(cd "$D" && ${TOc:+"$TOc" 15} bash "$(cd "$(dirname "$0")" && pwd)/current-lead.sh" --id --no-fetch 2>/dev/null | head -1)
  if [ -z "$SYNC_SESSION_ID" ] || [ -z "$lead" ] || { [ "${lead#local_}" != "${SYNC_SESSION_ID#local_}" ]; }; then
    echo "lead-sync skipped (P-885): this session (${SYNC_SESSION_ID:-no id}) is not the current Lead (${lead:-line unreadable}); nothing stashed or moved."
    exit 0
  fi
fi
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
# 2b (A530 (a)). Untracked leftovers that main also has, byte for byte, would stop the switch or merge: move them aside.
SET=".claude/settings.json"; aside=""; na=0
while IFS= read -r -d '' f; do
  want=$(g rev-parse -q --verify "$M:./$f" 2>/dev/null) || continue
  [ "$(g hash-object -- "$f" 2>/dev/null)" = "$want" ] || continue
  [ -n "$aside" ] || aside="$gd/lead-sync-aside/$(today '%Y-%m-%d-%H%M%S')"
  mkdir -p "$aside/$(dirname -- "$f")" && mv -- "$D/$f" "$aside/$f" && na=$((na + 1))
done < <(g ls-files -z --others --exclude-standard 2>/dev/null)
[ "$na" = 0 ] || did="${did}${na} untracked file(s) identical to main's moved aside to ${aside#"$gd"/} ; "
# A merge of main that conflicts only on .claude/settings.json takes main's copy (P-387); any other conflict aborts.
merge_main() {
  g merge -q --no-edit "$M" >/dev/null 2>&1 && return 0
  local u; u=$(g diff --name-only --diff-filter=U 2>/dev/null)
  if [ "$u" = "$SET" ] && g checkout -q --theirs -- ":/$SET" 2>/dev/null && g add -- ":/$SET" 2>/dev/null \
     && g -c core.editor=true commit -q --no-edit >/dev/null 2>&1; then
    did="${did}a conflict on $SET took main's copy; "; return 0
  fi
  g merge --abort >/dev/null 2>&1; return 1
}
recut() {  # onto lead/<today> at origin/main; the old branch stays as it is
  g switch -q -C "$new" "$M" 2>/dev/null || refuse "${did}the recut to $new failed: git switch -C $new $M"
  g config "branch.$new.remote" origin; g config "branch.$new.merge" "refs/heads/$new"
}
# 3. onto origin/main
own=$(g rev-list --count "$M..HEAD")
new="lead/$(today)"
if [ "$(g rev-list --count "HEAD..$M")" = 0 ]; then
  how="already on $M (${br:-detached})"
  if [ "$own" = 0 ] && [ "${br#lead/}" != "$br" ] && [ "$br" != "$new" ] && ! g rev-parse -q --verify "refs/heads/$new" >/dev/null; then
    recut; how="recut $br → $new (no commit of its own, A530 (c))"
  fi
elif [ "$br" = main ]; then
  g merge -q --ff-only "$M" >/dev/null 2>&1 || refuse "${did}local main has commits not on origin/main and cannot fast-forward: push them on a lead/<date> branch, then start again"
  how="main fast-forwarded"
elif [ "$own" = 0 ]; then
  extra=0; [ "$br" != "$new" ] && g rev-parse -q --verify "refs/heads/$new" >/dev/null && extra=$(g rev-list --count "$new" --not "$M")
  if [ "$extra" != 0 ]; then
    g switch -q "$new" 2>/dev/null || refuse "${did}could not switch to $new (it holds $extra commit(s) not on main)"
    merge_main || refuse "${did}merging $M into $new conflicts: merge it by hand, then start again"
    how="switched to $new (its $extra commit(s) kept) and merged $M"
  else
    recut; how="recut ${br:-detached} → $new"
  fi
else
  [ -n "$br" ] || refuse "${did}a detached HEAD with $own commit(s) not on main: put them on a branch (git switch -c lead/$(today)-kept), then start again"
  merge_main || refuse "${did}merging $M into $br ($own commit(s) of its own) conflicts or a commit hook refused it: merge it by hand, then start again"
  how="merged $M into $br (its $own commit(s) kept)"
  # A530 (c): the branch's own work is all on main (its records PR merged), so the next records start from a fresh branch.
  if [ "${br#lead/}" != "$br" ] && [ "$br" != "$new" ] && ! g rev-parse -q --verify "refs/heads/$new" >/dev/null \
     && g diff --quiet "$M" HEAD -- 2>/dev/null; then
    recut; how="$how; its work is all on $M, so recut $br → $new (A530 (c))"
  fi
fi
# 4. proof
left=$(g rev-list --count "HEAD..$M")
[ "$left" = 0 ] || refuse "${did}still $left behind $M after: $how"
rm -f "$MARK" "$gd/lead-sync-pushed"
echo "Lead copy on $M (E1): ${did}${how} at $(g rev-parse --short=9 HEAD). Skills and hooks that changed take effect in the next session."
exit 0
