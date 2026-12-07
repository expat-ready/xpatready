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
#     SB-1 (7 Dec): before 1, a merge left in progress is aborted (changes saved as a patch), then the start goes on;
#     after 1, a copy on lead/<today> with nothing beyond origin/lead/<today> is fast-forwarded to it first; every
#     merge is worked out in merge-tree before it starts (a records conflict refuses with no merge in progress);
#     CURRENT-LEAD.md conflicts take the Lead branch's side; nothing that would write a path this process cannot
#     write (the sandbox, .claude/skills) starts: it refuses with the exact command for a terminal.
#     Prints one line; exit 0 in sync, 1 refused (the line says why and what to run). A refusal also writes
#     .git/lead-sync-refused, and lead-sync-gate.sh (UserPromptSubmit) blocks every prompt while it exists: a SessionStart
#     hook cannot stop a session (hooks reference: "Context only"), so the block is on the first prompt. A later success
#     (a new session, or this command in a terminal) removes it. session-start passes SYNC_FETCH_S=12 (its hook has 30 s).
#   lead-sync.sh behind [dir]  lead-watch.sh, after its fetch: "ACT   Mac copy <n> behind origin/main ..." when behind
#                              (exit 1), else "copy   in sync with origin/main" (exit 0); origin/main unreadable is an ACT.
#   lead-sync.sh ff [dir]      LS-H (e), the standby's `lead-watch gap` while the gate marker is on: fast-forward to the
#                              local origin/main only when clean with no commit of its own (no fetch); else an ACT, nothing changed.
# LS-H (Lead 55's ruling, 8 Dec; 02:24 IST two overlapping starts left the recut to lead/2026-12-08 half-done, git's error
# hidden, the founder's chat frozen): (a) one start at a time per copy (a lock folder in the git dir; stale after
# LOCK_STALE_S 120 s; a second start waits LOCK_WAIT_S 30 s, then says "another lead-sync is running", exit 75, nothing
# changed); (b) a recut is never left half-done (recut_to); git's own error is in the REFUSED line; at most
# LEAD_SYNC_STASH_MAX (10) lead-sync stashes, older ones archived as patches under .git/lead-sync-stash-archive/ first.
# Since LS-H the gate no longer blocks prompts: it retries one bounded start, then warns; commits, pushes and PR
# creation are what it refuses while the marker stands (lead-sync-gate.sh).
# Env: SYNC_FETCH_S, NOW (epoch, tests), LOCK_STALE_S, LOCK_WAIT_S, LEAD_SYNC_STASH_MAX. Test: check-lead-sync.sh.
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
# LS-H (a): single flight. mkdir is atomic; the folder's mtime is its age (real clock, never NOW); one older than
# LOCK_STALE_S is a killed run's and is taken over. take_lock <wait s>: 0 held (removed at exit), 1 another run holds it.
LOCK=""; mtime() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1" 2>/dev/null; }
take_lock() {
  local w=0 lm; LOCK="$1/lead-sync.lock"
  while ! mkdir "$LOCK" 2>/dev/null; do
    lm=$(mtime "$LOCK")
    if [ -n "$lm" ] && [ $(( $(date +%s) - lm )) -gt "${LOCK_STALE_S:-120}" ]; then
      mv -f "$LOCK" "$LOCK.stale.$$" 2>/dev/null && rm -rf "$LOCK.stale.$$"; continue; fi
    [ "$w" -ge "$2" ] && { LHELD=$(( $(date +%s) - ${lm:-$(date +%s)} )); LOCK=""; return 1; }
    sleep 1; w=$((w + 1))
  done
  echo "$$ $(date +%s)" > "$LOCK/owner" 2>/dev/null; trap '[ -n "$LOCK" ] && rm -rf "$LOCK"' EXIT; trap 'exit 143' TERM INT HUP; return 0; }
# LS-H stashes: at most LEAD_SYNC_STASH_MAX lead-sync stashes; each older one is archived first (message, base commit,
# binary diff, untracked part) as .git/lead-sync-stash-archive/<date>-<sha>.patch, then dropped by its own sha.
stash_cap() {
  local cd sha msg i a n
  cd=$(cd "$D" && cd "$(git rev-parse --git-common-dir)" && pwd) || return 0
  n=0; while read -r sha msg; do case "$msg" in *": lead-sync "*) ;; *) continue;; esac; n=$((n + 1))
    [ "$n" -gt "${LEAD_SYNC_STASH_MAX:-10}" ] || continue
    a="$cd/lead-sync-stash-archive/$(today '%Y%m%d-%H%M%S')-${sha:0:12}.patch"; mkdir -p "${a%/*}" || return 0
    { echo "# stash: $msg"; echo "# base: $(g rev-parse "$sha^1")"; g diff --binary "$sha^1" "$sha"
      if g rev-parse -q --verify "$sha^3" >/dev/null 2>&1; then echo "# untracked:"; g show --binary --format= "$sha^3"; fi; } > "$a" 2>/dev/null || return 0
    [ -s "$a" ] || return 0
    i=$(g stash list --format=%H | grep -nx "$sha" | cut -d: -f1); [ -n "$i" ] || continue
    g stash drop -q "stash@{$((i - 1))}" >/dev/null 2>&1 && STASHED_OUT="$STASHED_OUT ${sha:0:12}"
  done < <(g stash list --format='%H %gs'); }
STASHED_OUT=""
# SB-1 (founder order, 7 Dec, P-214; Lead 47's ruling): a sync can never freeze the main copy. On 7 Dec 12:19 IST a
# start hit a CURRENT-LEAD.md conflict, left the merge in progress, and the next start could not stash unmerged paths;
# a sandboxed `git merge` / `git merge --abort` stopped half-way ("unable to unlink" under .claude/skills, read-only
# in the sandbox). So: (1) a merge is worked out first with `git merge-tree --write-tree` (writes nothing in the copy):
# a records conflict refuses before any merge starts; (2) no merge, fast-forward, switch or abort starts unless every
# path it would write can be written by this process (else it refuses with the exact command for a terminal);
# (3) every abort is safe_abort: it never needs a write under a path this process cannot write, and leaves no MERGE_HEAD.
ROOTW=$(g rev-parse --show-toplevel 2>/dev/null); gd=$(g rev-parse --absolute-git-dir 2>/dev/null)
RO=${LEAD_SYNC_RO:-}   # tests only (a root shell ignores chmod): space-separated path prefixes treated as not writable
unwritable() {  # stdin: repo paths → stdout: those whose folder this process cannot write (one real write probe per folder)
  local f d p t ok=$'\n' no=$'\n'
  while IFS= read -r f; do [ -n "$f" ] || continue
    for p in $RO; do case "$f" in "$p"|"$p"/*) echo "$f"; continue 2;; esac; done
    # a file the sandbox protects on its own (.claude/settings.json, P-387) inside a writable folder: an append-open
    # that writes nothing (review of 0d800f7, M1)
    if [ -f "$ROOTW/$f" ] && ! ( : >> "$ROOTW/$f" ) 2>/dev/null; then echo "$f"; continue; fi
    d=$f; while :; do case "$d" in */*) d=${d%/*};; *) d=.;; esac; [ "$d" = . ] || [ -d "$ROOTW/$d" ] && break; done
    case "$ok" in *$'\n'"$d"$'\n'*) continue;; esac
    case "$no" in *$'\n'"$d"$'\n'*) echo "$f"; continue;; esac
    if t=$(mktemp "$ROOTW/$d/.lead-sync-w.XXXXXX" 2>/dev/null); then rm -f "$t"; ok="$ok$d"$'\n'; else no="$no$d"$'\n'; echo "$f"; fi
  done; }
BAD=""
moves_ok() {  # $1 commit or tree: 0 when every path that differs between HEAD and it can be written here; else BAD names them
  BAD=$(g diff --no-renames --name-only HEAD "$1" 2>/dev/null | unwritable | head -5 | tr '\n' ' '); BAD=${BAD% }; [ -z "$BAD" ]; }
STUCK=""
# safe_abort: no merge, cherry-pick or revert left in progress, index and tree back at HEAD, writing only where this
# process can. Writable: `git reset --merge` (what merge --abort runs). Not: `git reset` (index only, never the tree;
# it drops MERGE_HEAD), then each writable path is put back from HEAD (or removed when HEAD lacks it). 0 done; 1 when
# a path this process cannot write still differs from HEAD (STUCK names them; MERGE_HEAD is gone either way).
safe_abort() {
  local ch bad f
  ch=$( { g diff --no-renames --name-only HEAD; g diff --name-only --diff-filter=U; } 2>/dev/null | sort -u)
  bad=$(printf '%s\n' "$ch" | unwritable)
  [ -z "$bad" ] && g reset -q --merge >/dev/null 2>&1
  if [ -n "$bad" ] || [ -e "$gd/MERGE_HEAD" ] || [ -e "$gd/CHERRY_PICK_HEAD" ] || [ -e "$gd/REVERT_HEAD" ]; then
    g reset -q >/dev/null 2>&1
    while IFS= read -r f; do [ -n "$f" ] || continue; printf '%s\n' "$bad" | grep -qxF -- "$f" && continue
      if g cat-file -e "HEAD:$f" 2>/dev/null; then g checkout -q HEAD -- "$f" 2>/dev/null; else rm -f -- "$ROOTW/$f"; fi
    done <<<"$ch"
    for f in MERGE_HEAD MERGE_MSG MERGE_MODE CHERRY_PICK_HEAD REVERT_HEAD; do rm -f "$gd/$f"; done
  fi
  STUCK=""; while IFS= read -r f; do [ -n "$f" ] || continue; g diff --quiet HEAD -- "$f" 2>/dev/null || STUCK="$STUCK $f"; done <<<"$bad"
  STUCK=${STUCK# }; [ -z "$STUCK" ]; }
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
    # SB-1: worked out first in merge-tree (nothing written); a conflict, or a path this process cannot write (the
    # sandbox and .claude/skills), is an ACT before any merge starts, so no merge is ever left half-way.
    mt=$(g merge-tree --write-tree --no-messages "HEAD" "$M" 2>/dev/null) || { echo "ACT   Mac copy $n behind $M: merging it into $br conflicts (nothing started, nothing changed; A572): bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start at the next session (it resolves CURRENT-LEAD.md and tool files), or merge in a terminal"; exit 1; }
    moves_ok "$(printf '%s\n' "$mt" | head -1)" || { echo "ACT   Mac copy $n behind $M: the merge would write files this process cannot ($BAD; a sandboxed shell, SB-1): nothing started; in a terminal run: git -C \"$ROOTW\" merge --no-edit $M"; exit 1; }
    if g merge -q --no-edit "$M" >/dev/null 2>&1; then echo "copy   merged $M ($n commit(s)) into $br automatically (A572); push it with the next records commit"; exit 0; fi
    safe_abort || { echo "ACT   Mac copy $n behind $M: the merge into $br failed and its abort left files this process cannot write ($STUCK): in a terminal run: git -C \"$ROOTW\" checkout HEAD -- $STUCK"; exit 1; }
    echo "ACT   Mac copy $n behind $M: merging it into $br failed (aborted, nothing changed, no merge in progress; A572): merge by hand"; exit 1;;
  ff)
    # LS-H (e), Lead 55's ruling: the standby may fast-forward the main copy only when it is clean and HEAD has no commit
    # origin/main lacks; otherwise it reports and changes nothing. Local origin/main only (gap makes no GitHub call).
    x="ACT   Mac copy not changed (LS-H e):"
    [ -n "$gd" ] || { echo "$x $D is not a git copy"; exit 1; }
    g rev-parse -q --verify "$M^{commit}" >/dev/null || { echo "$x $M is not readable here"; exit 1; }
    { [ -e "$gd/MERGE_HEAD" ] || [ -e "$gd/CHERRY_PICK_HEAD" ] || [ -e "$gd/REVERT_HEAD" ]; } && { echo "$x a merge, cherry-pick or revert is in progress: lead-sync.sh start"; exit 1; }
    [ -n "$(g status --porcelain --untracked-files=no 2>/dev/null)" ] && { echo "$x tracked files are changed: lead-sync.sh start (it stashes them by name)"; exit 1; }
    own=$(g rev-list --count "$M..HEAD"); [ "$own" = 0 ] || { echo "$x HEAD has $own commit(s) $M lacks: lead-sync.sh start"; exit 1; }
    take_lock "$gd" 0 || { echo "$x another lead-sync is running (lock held ${LHELD:-?} s)"; exit 1; }
    n=$(g rev-list --count "HEAD..$M")
    if [ "$n" != 0 ]; then
      moves_ok "$M" || { echo "$x the fast-forward would write files this process cannot ($BAD; a sandboxed shell, SB-1): in a terminal run: git -C \"$ROOTW\" merge --ff-only $M"; exit 1; }
      err=$(g merge -q --ff-only "$M" 2>&1) || { safe_abort; echo "$x git merge --ff-only $M failed: $(printf '%s' "$err" | tr '\n' ' ' | head -c 200)"; exit 1; }
    fi
    rm -f "$gd/lead-sync-refused"
    echo "copy   fast-forwarded ${n} commit(s) to $M on $(g branch --show-current 2>/dev/null || echo detached) (LS-H e); the prompt-gate marker is cleared"; exit 0;;
  start) ;;
  *) echo "usage: lead-sync.sh start|behind|auto|ff [dir]" >&2; exit 2;;
esac
gd=$(g rev-parse --absolute-git-dir 2>/dev/null) || refuse "$D is not a git copy"
MARK="$gd/lead-sync-refused"
take_lock "$gd" "${LOCK_WAIT_S:-30}" || { echo "WARN (E1): another lead-sync is running in this copy (lock $gd/lead-sync.lock, held ${LHELD:-?} s; LS-H a): this start changed nothing; it waited ${LOCK_WAIT_S:-30} s. Run lead-sync.sh start again if the copy is still off main."; exit 75; }
did=""
# 0. SB-1: a merge, cherry-pick or revert left in progress (an earlier refusal, a hand merge, a sandboxed merge that
#    stopped half-way) is aborted, then the start goes on: never "could not be stashed". Its changes are saved first,
#    never lost, as a patch under .git/lead-sync-kept/.
if [ -e "$gd/MERGE_HEAD" ] || [ -e "$gd/CHERRY_PICK_HEAD" ] || [ -e "$gd/REVERT_HEAD" ] || [ -n "$(g diff --name-only --diff-filter=U 2>/dev/null)" ]; then
  kp="$gd/lead-sync-kept/$(today '%Y%m%d-%H%M%S')-left-in-progress.patch"; mkdir -p "$(dirname "$kp")"; g diff HEAD > "$kp" 2>/dev/null
  safe_abort || refuse "a merge was left in progress; it is aborted (no MERGE_HEAD) but files this process cannot write still differ from HEAD ($STUCK; a sandboxed shell cannot write there): in a terminal run: git -C \"$ROOTW\" checkout HEAD -- $STUCK, then lead-sync.sh start"
  did="a merge left in progress was aborted first (its changes saved as $kp); "
fi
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
br=$(g branch --show-current 2>/dev/null)
new="lead/$(today)"; OL="refs/remotes/origin/$new"
up=$(g rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' 2>/dev/null)
# 1b. SB-1 (a): today's Lead branch on GitHub too, when this copy is on it (it may already hold the resolved merge);
#     bounded at half the main fetch; its failure (no such branch yet) is ignored.
ff_ok=""; { [ "$br" = "$new" ] || [ "$up" = "origin/$new" ]; } && ff_ok=1
if [ -n "$ff_ok" ]; then hs=$(( ${SYNC_FETCH_S:-60} / 2 )); [ "$hs" -lt 5 ] && hs=5
  ${TO:+"$TO" "$hs"} git -C "$D" -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=20 fetch -q origin "+refs/heads/$new:$OL" >/dev/null 2>&1 || true
  find "$gd/objects/pack" -maxdepth 1 -name 'tmp_pack_*' -delete 2>/dev/null; fi
# 2. a named stash for changed tracked files (untracked files stay where they are; a switch never touches them)
if [ -n "$(g status --porcelain --untracked-files=no 2>/dev/null)" ]; then
  name="lead-sync $(today '%Y-%m-%d %H:%M') IST ${br:-detached}"
  # SB-1: a stash rewrites every changed file; one this process cannot write would stop it half-way, so it refuses first
  bad=$(g diff --no-renames --name-only HEAD 2>/dev/null | unwritable | head -5 | tr '\n' ' ')
  [ -z "$bad" ] || refuse "tracked files this process cannot write are changed (${bad% }; a sandboxed shell, SB-1): in a terminal run: git -C \"$ROOTW\" stash push -m \"$name\", then lead-sync.sh start"
  g stash push -q -m "$name" >/dev/null 2>&1 || refuse "tracked files are changed and could not be stashed: commit or stash them (git stash push -m \"$name\")"
  did="${did}changed files stashed as \"$name\" (git stash list); "
  stash_cap; [ -n "$STASHED_OUT" ] && did="${did}older lead-sync stash(es) archived under .git/lead-sync-stash-archive and dropped (over ${LEAD_SYNC_STASH_MAX:-10}):$STASHED_OUT; "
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
CONF=""; WHY=""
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
# SB-1 (c), Lead 47's ruling: CURRENT-LEAD.md resolves to the Lead branch's side (it holds the newest hand-over);
# main's `current_desk:` line is kept only when the branch side has none. A hand-over can never freeze a copy.
leadline() {  # $1 file, $2 main side
  local ms bs b m d; ms=$(stage_of "$2"); [ "$ms" = 3 ] && bs=2 || bs=3
  b=$(g show ":$bs:$1" 2>/dev/null) || return 1          # the branch deleted it: a person decides
  m=$(g show ":$ms:$1" 2>/dev/null)
  if ! grep -q '^current_desk:' <<<"$b" && d=$(grep -m1 '^current_desk:' <<<"$m"); then
    b=$(awk -v d="$d" '{print} /^current_lead:/ && !x {print d; x=1} END {if (!x) print d}' <<<"$b"); fi
  printf '%s\n' "$b" > "$ROOTW/$1" && g add -- "$1"; }
is_leadline() { case "$1" in CURRENT-LEAD.md|*/product/CURRENT-LEAD.md) return 0;; esac; return 1; }
take_main() {  # $1 file, $2 main side: main's version, or main's deletion
  local k; k=$(stage_of "$2")
  if g ls-files -u -- "$1" | awk '{print $3}' | grep -qx "$k"; then g checkout -q "--$2" -- "$1" && g add -- "$1"
  else g rm -q -f -- "$1" >/dev/null 2>&1; fi; }
resolve_conflicts() {
  local side=$1 u f rec="" gens="" n
  u=$(g diff --name-only --diff-filter=U 2>/dev/null); [ -n "$u" ] || return 1
  while IFS= read -r f; do [ -n "$f" ] || continue
    if is_leadline "$f"; then leadline "$f" "$side" || rec="$rec $f"; continue; fi
    if n=$(gen_tool "$f"); then gens="$gens$f $n"$'\n'; continue; fi
    case "$f" in .claude/*|.githooks/*|.github/*|*/product/tools/*|*/prototype/*|*/code/*) take_main "$f" "$side" || rec="$rec $f";;
      *) rec="$rec $f";; esac
  done <<<"$u"
  [ -z "$rec" ] || { CONF="$rec"; return 1; }
  while read -r f n; do [ -n "$f" ] || continue; gen_rebuild "$f" "$n" || rec="$rec $f"; done <<<"$gens"
  [ -z "$rec" ] || { CONF="$rec (generated file could not be rebuilt)"; return 1; }
  did="${did}conflicts resolved without a person:$(printf ' %s' $u); "; return 0
}
# precheck_merge: SB-1 (1)+(2). The merge is worked out in merge-tree first (nothing written in the copy). 0: go
# ahead. 1: refuse before any merge starts; WHY says why (a conflict no rule resolves, or paths this process cannot write).
precheck_merge() {
  local out rc tree f rec="" k n
  out=$(g merge-tree --write-tree --name-only --no-messages HEAD "$M" 2>/dev/null); rc=$?
  if [ "$rc" -gt 1 ]; then   # a git without --name-only: the full form, one "mode oid stage<TAB>path" line per conflict stage
    out=$(g merge-tree --write-tree --no-messages HEAD "$M" 2>/dev/null); rc=$?
    out=$(printf '%s\n' "$out" | awk -F'\t' 'NR == 1 {print; next} NF > 1 {print $2}'); fi
  tree=$(printf '%s\n' "$out" | head -1)
  [ "$rc" -le 1 ] && [ -n "$tree" ] || return 0            # merge-tree unusable here (old git): the merge itself decides
  if [ "$rc" = 1 ]; then
    while IFS= read -r f; do [ -n "$f" ] || continue
      is_leadline "$f" && continue
      case "$f" in .claude/*|.githooks/*|.github/*|*/product/tools/*|*/prototype/*|*/code/*) continue;; esac
      n=""; for k in HEAD "$M"; do g show "$k:$f" 2>/dev/null | grep -qE '<!-- [A-Za-z0-9_.-]+ gen: start' && n=1; done
      [ -n "$n" ] && continue
      rec="$rec $f"
    done < <(printf '%s\n' "$out" | sed -n '2,$p' | sort -u)
    [ -z "$rec" ] || { CONF="$rec"; WHY="conflicts in a record (${rec# }; nothing started, no merge in progress)"; return 1; }
  fi
  moves_ok "$tree" || { WHY="would write files this process cannot ($BAD; a sandboxed shell, SB-1; nothing started): in a terminal run: git -C \"$ROOTW\" merge --no-edit $M"; return 1; }
  return 0
}
mergeup() {  # merge main in; 0 merged, 1 refused (nothing in progress: WHY and CONF name the cause)
  WHY=""; precheck_merge || return 1
  g merge -q --no-edit "$M" >/dev/null 2>&1 && return 0
  if [ -e "$gd/MERGE_HEAD" ] && resolve_conflicts theirs && g commit -q --no-edit >/dev/null 2>&1; then return 0; fi
  if [ -n "${CONF# }" ]; then WHY="conflicts in a record or a commit hook refused it (${CONF# })"
  else WHY="could not be made: git merge failed with no conflict (a file this process cannot write, or an untracked file in the way; nothing in progress): in a terminal run: git -C \"$ROOTW\" merge --no-edit $M"; fi
  safe_abort || refuse "${did}a merge of $M failed and its abort left files this process cannot write ($STUCK; no merge in progress): in a terminal run: git -C \"$ROOTW\" checkout HEAD -- $STUCK, then lead-sync.sh start"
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
  moves_ok "$M" || return 1                                  # SB-1: the merge below refuses with the command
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
  safe_abort
  if [ -e "$gd/CHERRY_PICK_HEAD" ] || ! g switch -q "$br" 2>/dev/null || [ "$(g rev-parse HEAD)" != "$(g rev-parse "$1")" ]; then
    refuse "${did}a recut replay failed and the copy could not be put back by itself: in a terminal run git cherry-pick --abort; git switch $br; git reset --keep $1 (the old head), then lead-sync.sh start"
  fi
  g branch -q -D "$2" >/dev/null 2>&1; g config --remove-section "branch.$2" >/dev/null 2>&1; return 0
}
# recut_to <branch>: LS-H (b), Lead 55's ruling. `git switch -C` can fail after it made the branch and wrote the index
# and tree (8 Dec 02:24 IST: an overlapping run held HEAD.lock), leaving HEAD on the old branch over main's files. Then:
# the branch is there at main's tree, the index holds main's tree and the work tree matches it → HEAD is pointed at the
# branch (symbolic-ref) and the start finishes; otherwise the previous branch (or detached head) and the branch's old
# value are put back as they were, and the refusal carries git's own error (no more 2>/dev/null). Returns only on success.
fin=""
recut_to() {
  local t=$1 err old prev it bt
  old=$(g rev-parse HEAD); prev=$(g rev-parse -q --verify "refs/heads/$t" 2>/dev/null)
  err=$(g switch -q -C "$t" "$M" 2>&1) && return 0
  err=$(printf '%s' "$err" | tr '\n' ' ' | head -c 300); err=${err% }
  it=$(g write-tree 2>/dev/null); bt=$(g rev-parse -q --verify "refs/heads/$t^{tree}" 2>/dev/null)
  if [ -n "$bt" ] && [ "$bt" = "$(g rev-parse "$M^{tree}")" ] && [ "$it" = "$bt" ] && g diff --quiet 2>/dev/null \
     && g symbolic-ref HEAD "refs/heads/$t" 2>/dev/null && [ "$(g branch --show-current)" = "$t" ]; then
    fin=" (git switch failed after making the branch: \"$err\"; HEAD pointed at it, the recut finished; LS-H b)"; return 0; fi
  # put back: HEAD on the previous branch (or the old commit, detached), index and tree at it, the branch as it was
  if [ -n "$br" ]; then g symbolic-ref HEAD "refs/heads/$br" 2>/dev/null; g checkout -q -f "$br" >/dev/null 2>&1
  else g checkout -q -f --detach "$old" >/dev/null 2>&1; fi
  if [ "$(g rev-parse HEAD)" != "$old" ] || [ "$(g branch --show-current)" != "$br" ] || ! g diff --quiet HEAD 2>/dev/null; then
    refuse "${did}the recut to $t failed (git: $err) and the copy could not be put back by itself: in a terminal run: git -C \"$ROOTW\" checkout -f ${br:-$old}, then lead-sync.sh start"; fi
  if [ -n "$prev" ]; then g update-ref "refs/heads/$t" "$prev" 2>/dev/null; else g branch -q -D "$t" >/dev/null 2>&1; fi
  refuse "${did}the recut to $t failed (git: $err); the copy is back on ${br:-$old} as it was (LS-H b): run lead-sync.sh start again, in a terminal if it repeats"
}
# 2c. SB-1 (a): fast-forward first. A copy on today's Lead branch with no commit of its own beyond origin/lead/<today>
#     (which may already hold the resolved merge of main) is fast-forwarded to it before any merge of main.
if [ -n "$ff_ok" ] && g rev-parse -q --verify "$OL^{commit}" >/dev/null && [ -z "$(g rev-list -n1 "$OL..HEAD")" ] \
   && [ -n "$(g rev-list -n1 "HEAD..$OL")" ]; then
  moves_ok "$OL" || refuse "${did}the fast-forward to origin/$new would write files this process cannot ($BAD; a sandboxed shell, SB-1): nothing started; in a terminal run: git -C \"$ROOTW\" merge --ff-only origin/$new, then lead-sync.sh start"
  nf=$(g rev-list --count "HEAD..$OL")
  if g merge -q --ff-only "$OL" >/dev/null 2>&1; then did="${did}fast-forwarded to origin/$new ($nf commit(s); nothing of its own); "
  else safe_abort; refuse "${did}the fast-forward to origin/$new failed (nothing in progress): in a terminal run: git -C \"$ROOTW\" merge --ff-only origin/$new, then lead-sync.sh start"; fi
fi
# 3. onto origin/main
own=$(g rev-list --count "$M..HEAD")
if [ "$(g rev-list --count "HEAD..$M")" = 0 ] && ! { [ "$own" -gt 0 ] && [ "$br" != main ] && [ -n "$br" ] && onmain "$(g rev-list --first-parent --no-merges --reverse "$M..HEAD" | sed -n 1p)"; }; then
  how="already on $M (${br:-detached})"
elif [ "$br" = main ]; then
  moves_ok "$M" || refuse "${did}the fast-forward of main would write files this process cannot ($BAD; a sandboxed shell, SB-1): nothing started; in a terminal run: git -C \"$ROOTW\" merge --ff-only $M, then lead-sync.sh start"
  g merge -q --ff-only "$M" >/dev/null 2>&1 || refuse "${did}local main has commits not on origin/main and cannot fast-forward: push them on a lead/<date> branch, then start again"
  how="main fast-forwarded"
elif [ "$own" = 0 ]; then
  extra=0; [ "$br" != "$new" ] && g rev-parse -q --verify "refs/heads/$new" >/dev/null && extra=$(g rev-list --count "$new" --not "$M")
  if [ "$extra" != 0 ]; then
    moves_ok "$new" || refuse "${did}the switch to $new would write files this process cannot ($BAD; a sandboxed shell, SB-1): nothing started; in a terminal run: git -C \"$ROOTW\" switch $new, then lead-sync.sh start"
    err=$(g switch -q "$new" 2>&1) || refuse "${did}could not switch to $new (it holds $extra commit(s) not on main); git: $(printf '%s' "$err" | tr '\n' ' ' | head -c 300)"
    mergeup || refuse "${did}merging $M into $new $WHY: merge it by hand, then start again"
    how="switched to $new (its $extra commit(s) kept) and merged $M"
  else
    moves_ok "$M" || refuse "${did}the recut to $new would write files this process cannot ($BAD; a sandboxed shell, SB-1): nothing started; in a terminal run: git -C \"$ROOTW\" switch -C $new $M, then lead-sync.sh start"
    recut_to "$new"
    g config "branch.$new.remote" origin; g config "branch.$new.merge" "refs/heads/$new"
    how="recut ${br:-detached} → $new$fin"
  fi
else
  [ -n "$br" ] || refuse "${did}a detached HEAD with $own commit(s) not on main: put them on a branch (git switch -c lead/$(today)-kept), then start again"
  recut_merged; rc=$?
  if [ "$rc" != 0 ]; then
    [ "$rc" = 2 ] && did="${did}a recut was tried and undone (a replay conflicted in a record); "
    mergeup || refuse "${did}merging $M into $br ($own commit(s) of its own) $WHY: in a terminal run git merge origin/main, fix those files, git commit, then bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start"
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
