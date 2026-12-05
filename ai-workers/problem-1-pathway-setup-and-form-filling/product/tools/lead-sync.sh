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
# Recut (A540 (1)): when the branch's records PR merged into main (by a squash, or a merge), the branch is recut from
# origin/main and only the commits after the part that PR took are replayed (conflicts as above). The old head is kept at
# refs/lead-sync-backup/<date time>; a replay that fails restores it and the merge below runs.
# Which part the PR took is read from main itself, never guessed from today's content (reviews on #4497: a revert of a
# squashed commit, or a net-zero pair whose change main later made itself, cannot be told apart from content alone).
# (Commits a merged PR brought in by a merge are ancestors of main and never in the list.) C is the newest branch commit
# (first parent, no merges) that is exactly what a main commit S took: S (a squash, or a merge commit, its first parent
# the base) touches only paths the branch changed up to C, and merging C into S^ gives S's tree. Commits after C are
# replayed in order; none before C is (newer commits that net to nothing on top of C are dropped with it: harmless).
# No such C: no recut, main is merged in. Every branch with commits of its own runs this, even when its oldest commit
# looks off main (review of 5fa440f64d: c1 squashed, then main removed c1's line itself; a merge brings the line back).
# Cost: main's commits since the branch base (at most 300) are kept only when they touch nothing but the branch's
# paths; then per branch commit, newest first, one comm and at most one merge-tree per kept S; past RECUT_S (8 s) the
# search stops (no recut, the merge runs).
onmain() { local t; t=$(g merge-tree --write-tree "$M" "$1" 2>/dev/null | head -1) && [ "$t" = "$(g rev-parse "$M^{tree}")" ]; }
recut_merged() {
  local list n k c C="" lo=0 rest b0 tmp S f bk tgt p mt t0=$SECONDS
  list=$(g rev-list --first-parent --no-merges --reverse "$M..HEAD"); n=$(printf '%s\n' "$list" | grep -c .)
  [ "$n" -gt 0 ] || return 1
  b0=$(g rev-parse "$(printf '%s\n' "$list" | sed -n 1p)^")
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/leadsync-sq.XXXXXX") || return 1
  g log --no-renames --format= --name-only "$b0..HEAD" | grep . | sort -u > "$tmp/all"   # every path the branch touched
  for S in $(g rev-list --first-parent --max-count=300 "$b0..$M"); do   # main's own commits since the base
    g diff --no-renames --name-only "$S^" "$S" | sort > "$tmp/s"
    [ -s "$tmp/s" ] && [ -z "$(comm -23 "$tmp/s" "$tmp/all")" ] && mv "$tmp/s" "$tmp/S-$S"; done
  if ls "$tmp"/S-* >/dev/null 2>&1; then
    k=$n
    while [ "$k" -ge 1 ] && [ -z "$C" ] && [ $((SECONDS - t0)) -lt "${RECUT_S:-8}" ]; do c=$(printf '%s\n' "$list" | sed -n "${k}p")
      g diff --no-renames --name-only "$b0" "$c" | sort > "$tmp/k"
      for f in "$tmp"/S-*; do S=${f##*/S-}
        [ -z "$(comm -23 "$f" "$tmp/k")" ] || continue          # S touches only paths the branch changed up to c
        # a conflicted merge-tree still writes a tree (exit 1) that can equal S's: only a clean merge is a match (review of 61d8a7eacb)
        mt=$(g merge-tree --write-tree "$S^" "$c" 2>/dev/null) && [ "$mt" = "$(g rev-parse "$S^{tree}")" ] && { C=$c; lo=$k; break; }
      done; k=$((k - 1)); done
    [ -z "$C" ] && [ "$k" -ge 1 ] && did="${did}recut search stopped after ${RECUT_S:-8} s with $k commit(s) unchecked (RECUT_S): no recut, merged instead; "
  fi
  rm -rf "$tmp"
  if [ -z "$C" ]; then
    # said only when main has something to bring in and part of the branch looks merged (an empty first commit is no news)
    [ "$(g rev-list --count "HEAD..$M")" != 0 ] && onmain "$(printf '%s\n' "$list" | sed -n 1p)" && did="${did}records look merged on $M but no main commit matches them exactly, so no recut (merged instead; check a revert made after the merged part is still there); "
    return 1; fi
  rest=$(printf '%s\n' "$list" | sed -n "$((lo + 1)),\$p")
  # a merge after it of a branch that is not on main (a lane merged into the Lead branch) cannot be replayed: no recut
  for c in $(g rev-list --first-parent --merges "$C..HEAD"); do
    for p in $(g rev-list --parents -n1 "$c" | cut -d' ' -f3-); do g merge-base --is-ancestor "$p" "$M" || return 1; done; done
  # Review on #4497 (2): never recut onto the branch it is on, nor one already pushed (origin/lead/<today> would diverge
  # and every later push or sync would fight it): the recut gets a new name lead/<today>-r<HHMM>.
  tgt=$new
  if [ "$br" = "$tgt" ] || g rev-parse -q --verify "refs/remotes/origin/$tgt" >/dev/null || g rev-parse -q --verify "refs/heads/$tgt" >/dev/null; then
    tgt="$new-r$(today '%H%M')"; while g rev-parse -q --verify "refs/heads/$tgt" >/dev/null; do tgt="$tgt-x"; done
  fi
  bk="refs/lead-sync-backup/$(today '%Y%m%d-%H%M%S')"; g update-ref "$bk" HEAD || return 1
  g switch -q -c "$tgt" "$M" 2>/dev/null || return 1
  g config "branch.$tgt.remote" origin; g config "branch.$tgt.merge" "refs/heads/$tgt"
  for c in $rest; do
    g cherry-pick --allow-empty --keep-redundant-commits "$c" >/dev/null 2>&1 && continue
    if resolve_conflicts ours && g -c core.editor=true cherry-pick --continue >/dev/null 2>&1; then continue; fi
    restore_from "$bk" "$tgt"; return 2
  done
  how="recut ${br:-detached} → $tgt: $lo commit(s) taken by the merged records PR on $M, $(printf '%s\n' $rest | grep -c .) replayed (old head kept at $bk)"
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
