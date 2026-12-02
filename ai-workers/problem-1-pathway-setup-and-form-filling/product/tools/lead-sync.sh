#!/usr/bin/env bash
# E1 + E2 (Lead 18, 29 Nov; founder 13:04 IST: "Can't my Mac copy and main always be in sync? Nothing should be hooked to
# my local."): the Lead's copy starts every session on origin/main, or the session does not start.
#   lead-sync.sh start [dir]   session-start.sh, Lead copies only. Steps, each refusing with its reason (exit 1):
#     1. fetch origin main only (bounded: SYNC_FETCH_S, 60 s); after a failed or timed-out fetch the half-written
#        .git/objects/pack/tmp_pack_* files are deleted, then it warns and exits 0 (1 Dec: a slow GitHub froze every chat)
#     2. tracked files changed: `git stash push -m "lead-sync <date time IST> <branch>"` (a named stash, never lost; git
#        stash list shows it), then go on
#     3. onto origin/main (nothing to do when already 0 behind): a copy with no commit of its own (every commit already on main) is recut as
#        `git switch -C lead/<today IST> origin/main` (upstream origin/lead/<today>), unless a local lead/<today> holds a
#        commit not on main: then that branch is checked out and main merged in. A copy with commits of its own keeps
#        them: when its oldest commits are already on main (its records PR merged) it is recut as lead/<today> and the
#        rest replayed (old head kept under refs/lead-sync-backup/); else origin/main is merged in (pushed history is never
#        rewritten, P-82). Conflicts in generated files are rebuilt, in settings/tools/app code main's side is taken, in a
#        record the merge is aborted and refused. Over 5 commits of its own: a WARN. On branch main: a fast-forward.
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
# A540 (6): the marker's mtime is the trip. The same refusal again (counts aside) leaves the file untouched, so a frozen
# copy is one trip however many sessions start; the standby's 10-min `lead-watch gap` turns a new trip into one founder push.
refuse() { local m="REFUSED (E1, Lead copy not on main): $1"
  if [ -n "$MARK" ] && [ "$({ tr -d '0-9' < "$MARK"; } 2>/dev/null)" != "$(printf '%s\n' "$m" | tr -d '0-9')" ]; then printf '%s\n' "$m" > "$MARK" 2>/dev/null; fi
  echo "$m"; exit 1; }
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
# Conflict handling (1 Dec, A540; the gate froze every chat three times). A Lead branch carries records (STATE,
# DECISIONS, history, design, BACKLOG, RULES); a conflict there needs a person and still refuses. Two kinds do not:
#  - a generated file (any file with a "<!-- <tool> gen: start" marker, e.g. design/waves.md from tools/waves.py): the
#    hand-written parts are merged with the generated block left out, then the block is rebuilt by `<tool> gen` from the
#    merged sources (a source in conflict is a record, so it refuses first);
#  - settings, tools, hooks, CI, app code (.claude, .githooks, .github, product/tools, prototype, code): main holds the
#    newer, reviewed version, so main's side is taken.
# resolve_conflicts <main-side: theirs in a merge, ours in a cherry-pick onto main>: 0 when every conflict is staged.
ROOTW=$(g rev-parse --show-toplevel 2>/dev/null); CONF=""
stage_of() { [ "$1" = theirs ] && echo 3 || echo 2; }
gen_tool() {  # $1 file → the generator's name from its marker, on either side of the conflict
  local k n; for k in 3 2; do n=$(g show ":$k:$1" 2>/dev/null | grep -m1 -oE '<!-- [A-Za-z0-9_.-]+ gen: start' | awk '{print $2}')
    [ -n "$n" ] && { echo "$n"; return 0; }; done; return 1; }
strip_gen() { awk -v n="$1" 'index($0, "<!-- " n " gen: start")==1 {print; skip=1; next} index($0, "<!-- " n " gen: end")==1 {skip=0} !skip'; }
gen_rebuild() {  # $1 file, $2 tool: 3-way merge of the hand-written parts, then `<tool> gen`
  local f=$1 n=$2 d tool="" k tmp; d=$(dirname "$f")
  while :; do [ -f "$ROOTW/$d/tools/$n" ] && { tool="$ROOTW/$d/tools/$n"; break; }; [ "$d" = . ] || [ "$d" = / ] && break; d=$(dirname "$d"); done
  [ -n "$tool" ] || return 1
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/leadsync-gen.XXXXXX") || return 1
  for k in 1 2 3; do g show ":$k:$f" 2>/dev/null | strip_gen "$n" > "$tmp/$k"; done
  git merge-file -p "$tmp/2" "$tmp/1" "$tmp/3" > "$tmp/out" 2>/dev/null || { rm -rf "$tmp"; return 1; }
  grep -q "<!-- $n gen: start" "$tmp/out" || { rm -rf "$tmp"; return 1; }
  cp "$tmp/out" "$ROOTW/$f"; rm -rf "$tmp"
  case "$tool" in *.py) (cd "$ROOTW" && python3 -I "$tool" gen) ;; *) (cd "$ROOTW" && bash "$tool" gen) ;; esac >/dev/null 2>&1 || return 1
  ! grep -qE '^(<<<<<<<|>>>>>>>) ' "$ROOTW/$f" && g add -- "$f"
}
take_main() {  # $1 file, $2 main side: main's version, or main's deletion
  local k; k=$(stage_of "$2")
  if g ls-files -u -- "$1" | awk '{print $3}' | grep -qx "$k"; then g checkout -q "--$2" -- "$1" && g add -- "$1"
  else g rm -q -f -- "$1" >/dev/null 2>&1; fi; }
resolve_conflicts() {
  local side=$1 u f rec="" gens="" n
  u=$(g diff --name-only --diff-filter=U 2>/dev/null); [ -n "$u" ] || return 1
  while IFS= read -r f; do [ -n "$f" ] || continue
    if n=$(gen_tool "$f"); then gens="$gens$f $n"$'\n'; continue; fi
    case "$f" in .claude/*|.githooks/*|.github/*|*/product/tools/*|*/prototype/*|*/code/*) take_main "$f" "$side" || rec="$rec $f";;
      *) rec="$rec $f";; esac
  done <<<"$u"
  [ -z "$rec" ] || { CONF="$rec"; return 1; }
  while read -r f n; do [ -n "$f" ] || continue; gen_rebuild "$f" "$n" || rec="$rec $f"; done <<<"$gens"
  [ -z "$rec" ] || { CONF="$rec (generated file could not be rebuilt)"; return 1; }
  did="${did}conflicts resolved without a person:$(printf ' %s' $u); "; return 0
}
mergeup() {  # merge main in; 0 merged, 1 refused (merge aborted, CONF names the files)
  g merge -q --no-edit "$M" >/dev/null 2>&1 && return 0
  [ -e "$gd/MERGE_HEAD" ] || return 1
  resolve_conflicts theirs && g commit -q --no-edit >/dev/null 2>&1 && return 0
  g merge --abort >/dev/null 2>&1 || g reset -q --merge >/dev/null 2>&1
  [ -e "$gd/MERGE_HEAD" ] && refuse "${did}a merge of $M could not be aborted (git merge --abort failed): in a terminal run git merge --abort, then lead-sync.sh start"
  return 1
}
# Recut (A540 (1)): the newest commit of the branch whose content is already on main (its records PR merged, by a
# merge or a squash) is found by a binary search of `git merge-tree` (offline, about 0.1 s each); when there is one,
# the branch is recut from origin/main and only what main lacks is replayed (conflicts as above). The old head is kept at
# refs/lead-sync-backup/<date time>; a replay that fails restores it and the merge below runs.
onmain() { local t; t=$(g merge-tree --write-tree "$M" "$1" 2>/dev/null | head -1) && [ "$t" = "$(g rev-parse "$M^{tree}")" ]; }
blob() { g rev-parse -q --verify "$1:$2" 2>/dev/null || echo none; }
# in_main <base> <commit> <path>: 0 when the change base→commit to path is already in main (applying it to main changes nothing).
in_main() {
  local b=$1 c=$2 f=$3 tmp r; [ "$(blob "$b" "$f")" = "$(blob "$c" "$f")" ] && return 0
  if [ "$(blob "$c" "$f")" = none ]; then [ "$(blob "$M" "$f")" = none ]; return; fi   # a deletion
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/leadsync-own.XXXXXX") || return 1
  [ "$(blob "$b" "$f")" = none ] && : > "$tmp/b" || g show "$b:$f" > "$tmp/b" 2>/dev/null
  g show "$c:$f" > "$tmp/c" 2>/dev/null
  [ "$(blob "$M" "$f")" = none ] && : > "$tmp/m" || g show "$M:$f" > "$tmp/m" 2>/dev/null
  r=1; git merge-file -p "$tmp/m" "$tmp/b" "$tmp/c" > "$tmp/o" 2>/dev/null && cmp -s "$tmp/o" "$tmp/m" && r=0
  rm -rf "$tmp"; return $r
}
recut_merged() {
  local list n lo hi mid c C rest keep="" f bk tgt
  list=$(g rev-list --first-parent --no-merges --reverse "$M..HEAD"); n=$(printf '%s\n' "$list" | grep -c .)
  [ "$n" -gt 0 ] || return 1
  onmain "$(printf '%s\n' "$list" | sed -n 1p)" || return 1
  # "on main" is not one unbroken run of the oldest commits: a pair that nets to nothing (c1 adds L, c2 removes it) or a
  # line rewritten twice makes c1 alone look off main though c2 is on it (re-review of 192b20b60e). So the newest
  # commits are tried first, newest down (at most 20: what waits after a merged records PR is short); only past those
  # does a binary search over the older ones run (about 0.1 s per try). A false "on main" from a net-zero pair is
  # caught by the per-path check below.
  lo=0; mid=$n
  while [ "$mid" -ge 2 ] && [ "$mid" -gt $((n - 20)) ]; do onmain "$(printf '%s\n' "$list" | sed -n "${mid}p")" && { lo=$mid; break; }; mid=$((mid - 1)); done
  if [ "$lo" = 0 ]; then lo=1; hi=$mid
    while [ "$lo" -lt "$hi" ]; do mid=$(( (lo + hi + 1) / 2 )); if onmain "$(printf '%s\n' "$list" | sed -n "${mid}p")"; then lo=$mid; else hi=$((mid - 1)); fi; done
  fi
  C=$(printf '%s\n' "$list" | sed -n "${lo}p")
  rest=$(printf '%s\n' "$list" | sed -n "$((lo + 1)),\$p")
  # a merge after it of a branch that is not on main (a lane merged into the Lead branch) cannot be replayed: no recut
  for c in $(g rev-list --first-parent --merges "$C..HEAD"); do g merge-base --is-ancestor "$c^2" "$M" || return 1; done
  # Review on #4497 (1), and its re-review (192b20b60e): "content on main" can hide a commit main still lacks (a revert of a
  # commit the squash took nets to nothing), and judging each commit alone can keep c1 yet drop the c2 that undoes it.
  # So, per path the dropped commits touched whose content at C differs from main's: the squash took that path at the
  # EARLIEST state whose change from the branch base is already in main (none found: at the base). Every commit on the
  # path after that state is kept, in order, never one alone; and a kept commit keeps every later dropped commit on each
  # other path it touches too (a replayed change is never left without what came after it). Replaying a commit main
  # already holds is a no-op or a conflict (then the recut is undone and main merged in), never a silent loss.
  local first b0 cs j cut k grow; first=$(printf '%s\n' "$list" | sed -n 1p); b0=$(g rev-parse "$first^")
  while IFS= read -r f; do [ -n "$f" ] || continue
    [ "$(blob "$C" "$f")" = "$(blob "$M" "$f")" ] && continue
    cs=$(g rev-list --first-parent --no-merges --reverse "$b0..$C" -- "$f"); cut=0; j=0
    for c in $cs; do j=$((j + 1)); in_main "$b0" "$c" "$f" && { cut=$j; break; }; done
    keep="$keep $(printf '%s\n' $cs | sed -n "$((cut + 1)),\$p")"
  done < <(g log --format= --name-only "$b0..$C" | sort -u)
  grow=1; while [ "$grow" = 1 ]; do grow=0
    for c in $keep; do for f in $(g diff-tree --no-commit-id --name-only -r "$c"); do
      for k in $(g rev-list --first-parent --no-merges "$c..$C" -- "$f"); do case " $keep " in *" $k "*) ;; *) keep="$keep $k"; grow=1;; esac; done
    done; done
  done
  keep=$(printf '%s\n' $keep | awk 'NF && !s[$0]++')
  keep=$(for c in $(printf '%s\n' "$list" | sed -n "1,${lo}p"); do grep -qx "$c" <<<"$keep" && echo "$c"; done)
  # Review on #4497 (2): never recut onto the branch it is on, nor one already pushed (origin/lead/<today> would diverge
  # and every later push or sync would fight it): the recut gets a new name lead/<today>-r<HHMM>.
  tgt=$new
  if [ "$br" = "$tgt" ] || g rev-parse -q --verify "refs/remotes/origin/$tgt" >/dev/null || g rev-parse -q --verify "refs/heads/$tgt" >/dev/null; then
    tgt="$new-r$(today '%H%M')"; while g rev-parse -q --verify "refs/heads/$tgt" >/dev/null; do tgt="$tgt-x"; done
  fi
  bk="refs/lead-sync-backup/$(today '%Y%m%d-%H%M%S')"; g update-ref "$bk" HEAD || return 1
  g switch -q -c "$tgt" "$M" 2>/dev/null || return 1
  g config "branch.$tgt.remote" origin; g config "branch.$tgt.merge" "refs/heads/$tgt"
  for c in $keep $rest; do
    g cherry-pick --allow-empty --keep-redundant-commits "$c" >/dev/null 2>&1 && continue
    if resolve_conflicts ours && g -c core.editor=true cherry-pick --continue >/dev/null 2>&1; then continue; fi
    restore_from "$bk" "$tgt"; return 2
  done
  how="recut ${br:-detached} → $tgt: $lo commit(s) already on $M (records PR merged), $(printf '%s\n' $keep $rest | grep -c .) replayed$([ -n "$keep" ] && echo " (of them $(printf '%s\n' $keep | grep -c .) not really on main, e.g. a revert)") (old head kept at $bk)"
  return 0
}
# restore_from <backup ref> <half-made branch>: back to the old branch at its old head, or refuse with the exact commands
restore_from() {
  g cherry-pick --abort >/dev/null 2>&1 || g reset -q --merge >/dev/null 2>&1
  if [ -e "$gd/CHERRY_PICK_HEAD" ] || ! g switch -q "$br" 2>/dev/null || [ "$(g rev-parse HEAD)" != "$(g rev-parse "$1")" ]; then
    refuse "${did}a recut replay failed and the copy could not be put back by itself: in a terminal run git cherry-pick --abort; git switch $br; git reset --keep $1 (the old head), then lead-sync.sh start"
  fi
  g branch -q -D "$2" >/dev/null 2>&1; g config --remove-section "branch.$2" >/dev/null 2>&1; return 0
}
# 3. onto origin/main
own=$(g rev-list --count "$M..HEAD")
new="lead/$(today)"
if [ "$(g rev-list --count "HEAD..$M")" = 0 ] && ! { [ "$own" -gt 0 ] && [ "$br" != main ] && [ -n "$br" ] && onmain "$(g rev-list --first-parent --no-merges --reverse "$M..HEAD" | sed -n 1p)"; }; then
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
  recut_merged; rc=$?
  if [ "$rc" != 0 ]; then
    [ "$rc" = 2 ] && did="${did}a recut was tried and undone (a replay conflicted in a record); "
    mergeup || refuse "${did}merging $M into $br ($own commit(s) of its own) conflicts in a record or a commit hook refused it (${CONF# }): in a terminal run git merge origin/main, fix those files, git commit, then bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start"
    how="merged $M into $br (its $own commit(s) kept)"
  fi
fi
# A540 (1): a Lead branch should carry about 5 commits of its own at most (its records PR merges, then it is recut)
mine=$(g rev-list --count --no-merges "$M..HEAD" 2>/dev/null || echo 0)
[ "${mine:-0}" -gt "${LEAD_OWN_MAX:-5}" ] && did="${did}WARN (A540): this Lead branch carries $mine commits of its own not on $M (about ${LEAD_OWN_MAX:-5} at most): open or merge its records PR (bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-pr.sh); the next start recuts it once that PR merges; "
# 4. proof
left=$(g rev-list --count "HEAD..$M")
[ "$left" = 0 ] || refuse "${did}still $left behind $M after: $how"
rm -f "$MARK"
echo "Lead copy on $M (E1): ${did}${how} at $(g rev-parse --short=9 HEAD). Skills and hooks that changed take effect in the next session."
exit 0
