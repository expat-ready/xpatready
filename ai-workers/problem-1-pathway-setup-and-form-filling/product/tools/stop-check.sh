#!/bin/bash
# Stop hook (P-189): before a session stops, (1) a builder or qa copy has not changed the tech lead's files (rules,
# skills, agents, settings, decisions, the backlog), (2) rules files pass check-docs: in any copy but the Lead's, only
# lines about files this branch changed against origin/main block (P-756); lines about the Lead's records alone (WORKFLOW
# LOCK, RULES LAG, RULES register, STATE size) are a warning, enforced by CI on records PRs, (3) explicit any in live code does
# not rise (skipped when studio packages are not installed), (4) in every copy (LR-176), the last message does not ask the founder or the Lead
# to click on GitHub, claude.ai or a console (founder-click-guard.sh, ENF-763), (6) in the Lead's copy, no question for the
# tech lead waits over 20 min (product) or 60 min (tooling) unanswered (question-gate.py, ENF-778a E-a, P-778). Uncommitted or unpushed work is a note, never a block:
# the pull request is the record (no state file to update on every reply).
input=$(cat); [ "$(printf '%s' "$input" | jq -r '.stop_hook_active // false' 2>/dev/null)" = "true" ] && exit 0
# The session's own copy comes from the hook input (in builder sessions $CLAUDE_PROJECT_DIR is the main copy).
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
ROOT=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
cd "$ROOT" || exit 0
PH=ai-workers/problem-1-pathway-setup-and-form-filling/product; APP=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio
reasons=""; notes=""
LANE=$(bash "$PH/tools/lane.sh" whoami 2>/dev/null | sed "s/^lead-stale$/lead/")
# (1) The tech lead's files: a builder proposes changes in its PR; it never edits them.
base=""; touched=""
if [ "$LANE" != lead ]; then
  base=$(git merge-base origin/main HEAD 2>/dev/null || git merge-base main HEAD 2>/dev/null)
  touched=$( { [ -n "$base" ] && git diff --name-only --no-renames "$base" HEAD; git status --porcelain --untracked-files=all | cut -c4- | tr -d '"' | awk '{ n = split($0, a, " -> "); for (i = 1; i <= n; i++) print a[i] }'; } 2>/dev/null | sort -u)
fi
if [ "$LANE" != lead ] && [ "$LANE" != unbound ]; then
  own=$( [ "$LANE" = qa ] && echo "$PH/qa/" )
  lead=$(printf '%s\n' "$touched" | grep -E "^(\.claude/(skills|agents|settings)|\.github/|CLAUDE\.md$|AGENTS\.md$|$PH/[^/]+\.md$|$PH/(decisions|tools)/)" | { [ -n "$own" ] && grep -v "^$own" || cat; } | head -8)
  [ -n "$lead" ] && reasons="- Rule P-314: this $LANE copy changed the tech lead's files (rules, skills, settings, decisions, backlog; P-521, P-387). Fix: undo them (git checkout origin/main -- <file>) and propose the change in your PR or to the tech lead:
$lead
"
fi
# (2) Rules files. P-756: outside the Lead's copy a check-docs line blocks only when it is about a file this branch
# changed against origin/main (or a deleted or renamed file it links to); a line about the Lead's records alone is a
# warning: the lane may not edit them (rule 1) and CI enforces them on records PRs. An E7 register line (#2599) about an
# enforcer file this branch deleted or renamed blocks; E7's "no enforcer file was checked" lines block. A line not recognised here, or no
# origin/main to compare with, still blocks (fail closed).
docs_files() {  # $1 a check-docs line -> the paths (extended regexes, from the root) it is about; none when unknown
  case "$1" in
    "WORKFLOW LOCK:"*) printf '%s\n' "^$PH/DECISIONS\.md$" "^$PH/BACKLOG[^/]*\.md$" "^$PH/qa/CAPABILITIES\.md$" "^$PH/tools/decision-impact\.sh$";;
    "RULES LAG:"*) printf '%s\n' "^$PH/RULES\.md$" "^$PH/DECISIONS\.md$";;
    "RULES REGISTER: "*"no enforcer file was checked"*) ;;   # E7 (#2599) could not run: no paths, so it blocks (fail closed)
    "RULES REGISTER: "*" is enforced by "*", but no such file"*) f=${1#* is enforced by }; f=${f%%, but no such file*}
      printf '%s\n' "^$PH/RULES\.md$"
      printf '^gone:(.*/)?%s$\n' "$(printf '%s' "$f" | sed 's/[.[\*^$()+?{|]/\\&/g')"   # E7: the branch deleted or renamed the enforcer
      ;;
    "RULES REGISTER:"*|"RULES TOO BIG"*) printf '%s\n' "^$PH/RULES\.md$";;
    "RULE MAP:"*) printf '%s\n' "^$PH/RULES\.md$" "^$PH/rules/";;
    "STATE TOO BIG"*) printf '%s\n' "^$PH/STATE\.md$";;
    "START READ:"*) printf '%s\n' "^$PH/LEAD-START\.md$" "^$PH/tools/start-read\.py$" "^$PH/[A-Z][A-Z-]*\.md$" "^\.claude/skills/lead(-watch)?/" "^(CLAUDE|AGENTS)\.md$";;   # OS-16: the page or a file it lists
    "CURRENT LEAD:"*) printf '%s\n' "^$PH/STATE\.md$" "^$PH/CURRENT-LEAD\.md$" "^$PH/tools/current-lead\.sh$";;   # PS-1b
    "TOO LONG ("*|"TOO BIG ("*) printf '^%s$\n' "$(printf '%s' "${1#*): }" | sed 's/[.[\*^$()+?{|]/\\&/g')";;
    "MISSING LINK in "*) f=${1#MISSING LINK in }; r=${f#*: }; f=${f%%: *}
      printf '^%s$\n' "$(printf '%s' "$f" | sed 's/[.[\*^$()+?{|]/\\&/g')"
      printf '^gone:(.*/)?%s$\n' "$(basename "$r" | sed 's/[.[\*^$()+?{|]/\\&/g')";;   # the branch deleted or renamed the target
  esac; }
scope=""; [ "$LANE" != lead ] && [ -n "$base" ] && scope=1   # P-756: compare with this branch's files
mineset=$(printf '%s\n' "$touched" | while IFS= read -r f; do [ -n "$f" ] && { echo "$f"; [ -e "$f" ] || echo "gone:$f"; }; done)
if ! docs=$(bash "$PH/tools/check-docs.sh" 2>"${TMPDIR:-/tmp}/stop-check-$$.err"); then
  mine=""; theirs=""
  while IFS= read -r l; do
    case "$l" in ""|WARN*|"docs OK"|"start read: "*) continue;; esac   # OS-16: the start-read total is information
    pats=$(docs_files "$l")
    if [ -z "$scope" ] || [ -z "$pats" ] || printf '%s\n' "$mineset" | grep -qE -f <(printf '%s\n' "$pats"); then mine="$mine$l
"; else theirs="$theirs$l
"; fi
  done <<< "$docs"
  [ -z "$mine$theirs" ] && mine="check-docs.sh failed with no problem line: $(head -c 600 "${TMPDIR:-/tmp}/stop-check-$$.err")"$'\n'   # a crash blocks (fail closed)
  [ -n "$mine" ] && reasons="$reasons- Rule P-756: rules files this branch changed fail check-docs. Fix: correct the link, size or line each entry names:
$mine"
  [ -n "$theirs" ] && { warn="warning: check-docs fails only on the tech lead's records, which this copy did not change (CI enforces them on records PRs; not blocking): $(printf '%s' "$theirs" | cut -c1-160 | paste -sd ';' - | sed 's/;/; /g')"; notes="$warn"; }
fi
rm -f "${TMPDIR:-/tmp}/stop-check-$$.err"
# (3) STANDARDS §7 "no any": the explicit-any count in live code may only fall.
if [ -f "$APP/node_modules/typescript/lib/typescript.js" ]; then
  NODE="$ROOT/.tools/node-v24.21.0/bin/node"; [ -x "$NODE" ] || NODE=$(command -v node)
  if [ -n "$NODE" ]; then anyc=$("$NODE" "$APP/tools/count-any.mjs" 2>&1) || reasons="$reasons- Rule STANDARDS-7: no any, the explicit-any count in live code may only fall. $anyc Fix: type the new code instead of any, then stop.
"; fi
else
  echo "stop-check: no studio packages ($APP/node_modules/typescript missing) — skipping the any-count (run npm ci)" >&2
fi
# (4) ENF-763 (P-752/P-763): the Lead's turn does not end asking the founder to click on GitHub, claude.ai or a console.
# LR-176 (founder A455): in every copy, the Lead's and every lane's, asking the founder or the Lead for a step its own tools can do.
fc=$(printf '%s' "$input" | bash "$PH/tools/founder-click-guard.sh" 2>/dev/null | jq -r '.reason // empty' 2>/dev/null); [ -n "$fc" ] && reasons="$reasons$fc"$'\n'
# (8) LR-155 (audit 27 Nov top 15 no. 12 (b); P-478): in the Lead's copy, the message to the founder names each pull request
# or issue as a full link, never a bare #NNNN (founder-link-check.py). Blocks once; stop_hook_active lets the next stop through.
if [ "$LANE" = lead ]; then   # part (8): the Lead's copy only
  lm=$(printf '%s' "$input" | jq -r '.last_assistant_message // empty' 2>/dev/null)
  bare=$(printf '%s' "$lm" | python3 -I "$PH/tools/founder-link-check.py" 2>/dev/null | head -5 | sed 's/^/#/' | paste -sd, - | sed 's/,/, /g')
  [ -n "$bare" ] && reasons="$reasons- Rule P-478: this message to the founder names $bare without its full link, and a bare number is not clickable on the founder's phone. Fix: write each as https://github.com/expat-ready/xpatready/pull/<n> (or issues/<n>), then stop.
"
fi
# (8b) A498 (founder, 30 Nov 10:0x IST: "you are only reporting lab status, not product? include both and enforce it"):
# in the Lead's copy, a message to the founder that carries the lab line ("lab: Built") also carries the product line
# ("product: Release 1 Works", product-progress.py, which lab-progress.py prints first). Blocks once.
if [ "$LANE" = lead ]; then
  lm8=$(printf '%s' "$input" | jq -r '.last_assistant_message // empty' 2>/dev/null)
  if printf '%s' "$lm8" | grep -q 'lab: Built' && ! printf '%s' "$lm8" | grep -q 'product: Release 1 Works'; then
    reasons="$reasons- Rule A498: this report gives the lab line without the product line. Fix: put the 🟢/🔴 product line (python3 -I product/tools/product-progress.py, printed first by lab-progress.py) above the lab line, then stop.
"
  fi
fi
# (6) ENF-778a E-a (P-778): in the Lead's copy, no turn ends while a product question for the tech lead waits over 20 min,
# or a tooling one over 60, with no Lead answer since (question-gate.py, from lead-watch's SLE dump; a missing or stale
# dump is a note, never a block, and stop_hook_active above lets the next stop through).
if [ "$LANE" = lead ]; then
  qg=$(python3 -I "$PH/tools/question-gate.py" --sle "${LEAD_WATCH_STATE_DIR:-/private/tmp/claude-$(id -u)/lead-watch}/sle.json" 2>&1)
  qr=$(grep '^- ' <<< "$qg"); qn=$(grep '^note:' <<< "$qg")
  [ -n "$qr" ] && reasons="$reasons$qr"$'\n'; [ -n "$qn" ] && notes="${notes:+$notes; }${qn#note: }"
  # (6b) A468 (founder 29 Nov): no Lead turn ends while a cloud lane waits for the Lead with no typed answer in its page
  # since its last message (lane-wait-guard.py: the saved app view and this session's transcript; parked lanes with a reason pass).
  tp=$(printf '%s' "$input" | jq -r '.transcript_path // empty' 2>/dev/null)
  if [ -r "$tp" ]; then
    lw=$(python3 -I "$PH/tools/lane-wait-guard.py" --view "$PH/state/app-view-latest.json" --transcript "$tp" --parked "$PH/state/lanes-parked.tsv" 2>/dev/null | grep '^- ')
    [ -n "$lw" ] && reasons="$reasons$lw"$'\n'
  fi
fi
# (7) LR-155 (audit 27 Nov top 15 no. 13; memory qa-scratch-disk-cap: on 19 Nov 137 MB were free and every session
# stopped): this session's own scratch folders (<root>/<project>/<session_id>, root /tmp/claude-<uid> or /private/tmp/
# claude-<uid>, or SCRATCH_ROOTS) hold at most 3 GB (SCRATCH_CAP_KB for the test). Over it blocks once (stop_hook_active
# lets the next stop through). du runs under one 6 s deadline for all folders (the Stop hook has 20 s for every part):
# timeout, else gtimeout, else perl's alarm (SCRATCH_TIMERS for the test) (a stock Mac has perl, not timeout); a folder not measured is a note saying why.
# A root that is a link to another (/tmp is /private/tmp on a Mac) is measured once.
sid=$(printf '%s' "$input" | jq -r '.session_id // empty' 2>/dev/null); capkb=${SCRATCH_CAP_KB:-3145728}
if printf '%s' "$sid" | grep -qE '^[A-Za-z0-9_-]+$'; then
  bound() {  # bound <seconds> <command...>: the first timer found (SCRATCH_TIMERS for the test); 125 when none is installed
    local s=$1 t; shift
    for t in ${SCRATCH_TIMERS:-timeout gtimeout perl}; do command -v "$t" >/dev/null || continue
      case $t in perl) perl -e 'alarm shift; exec @ARGV or exit 127' "$s" "$@"; return;; *) "$t" "$s" "$@"; return;; esac; done
    return 125; }
  end=$((SECONDS + 6)); seen=" "
  for r in ${SCRATCH_ROOTS:-/tmp/claude-$(id -u) /private/tmp/claude-$(id -u)}; do
    rr=$(cd -P "$r" 2>/dev/null && pwd -P) || continue; case "$seen" in *" $rr "*) continue;; esac; seen="$seen$rr "
    for d in "$rr"/*/"$sid"; do
      [ -d "$d" ] || continue   # du -sk never follows a link in place of the folder
      left=$((end - SECONDS)); kb=""; why="no time left of the 6 s"
      if [ "$left" -gt 0 ]; then du_out=$(bound "$left" du -sk "$d" 2>/dev/null); rcb=$?; [ "$rcb" = 0 ] && kb=${du_out%%[[:space:]]*}
        case $rcb in 0) ;; 125) why="no timeout, gtimeout or perl to bound du";; 124|142|14) why="du ran out of time";; *) why="du failed (exit $rcb)";; esac; fi
      if [ -z "$kb" ]; then notes="${notes:+$notes; }scratch folder $d not measured ($why): check its size by hand (3 GB cap, LR-155)"
      elif [ "$kb" -gt "$capkb" ]; then reasons="$reasons- Rule LR-155: this session's scratch folder $d holds $((kb / 1024)) MB, over the cap of $((capkb / 1024)) MB (3 GB) per session (memory qa-scratch-disk-cap: a full disk stops every session). Fix: delete what you no longer need in it (old clones, build output, downloads), or commit and push what must be kept, then stop.
"; fi
    done
  done
fi
# (5) ENF-771 (P-771): no turn, in any copy, ends blaming machines, runners or capacity without a measured number.
rc=$(printf '%s' "$input" | bash "$PH/tools/resource-claim-guard.sh" 2>/dev/null | jq -r '.reason // empty' 2>/dev/null); [ -n "$rc" ] && reasons="$reasons$rc"$'\n'
# Notes only: uncommitted app or product changes, unpushed commits.
git status --porcelain -- "$PH" "$APP" 2>/dev/null | grep -q . && notes="${notes:+$notes; }uncommitted changes in this copy: commit and push when the piece is done"
# LR-155 (audit top 15 no. 11, P-557): a branch with no upstream is compared with every remote branch, never skipped (B168:
# six commits on a branch never pushed, and @{upstream} alone said nothing).
br=$(git branch --show-current 2>/dev/null); fix="git push -u origin $br"; [ -n "$br" ] || { br="a detached HEAD"; fix="git switch -c <branch>, then git push -u origin <branch>"; }
if git rev-parse -q --verify '@{upstream}' >/dev/null 2>&1; then ahead=$(git rev-list --count '@{upstream}..HEAD' 2>/dev/null); how="ahead of its upstream"
else ahead=$(git rev-list --count HEAD --not --remotes 2>/dev/null); how="no upstream, on no remote branch"; fi
[ "${ahead:-0}" -gt 0 ] 2>/dev/null && notes="${notes:+$notes; }Rule P-557: $ahead unpushed commit(s) on $br ($how). Fix: $fix"
# A572 (founder, 2 Dec): in the Lead's copy, a founder-typed turn is held up only for its reply's own wording, and any
# other turn blocks on each issue once per check (stop-turn-filter.py). A filter that fails leaves the reasons as they are.
if [ "$LANE" = lead ] && [ -n "$reasons" ]; then
  tp=$(printf '%s' "$input" | jq -r '.transcript_path // empty' 2>/dev/null)
  if sf=$(printf '%s' "$reasons" | python3 -I "$PH/tools/stop-turn-filter.py" --transcript "$tp" --state "${LEAD_WATCH_STATE_DIR:-/private/tmp/claude-$(id -u)/lead-watch}" 2>/dev/null) \
     && jq -e 'has("block") and has("notes")' >/dev/null 2>&1 <<< "$sf"; then
    reasons=$(jq -r .block <<< "$sf"); [ -n "$reasons" ] && reasons="$reasons"$'\n'
    sn=$(jq -r .notes <<< "$sf"); [ -n "$sn" ] && notes="${notes:+$notes; }$sn"
  fi
fi
[ -z "$reasons" ] && { [ -n "$notes" ] && jq -n --arg m "note: $notes" '{systemMessage:$m}'; exit 0; }
[ -n "$notes" ] && reasons="$reasons- note: $notes (not blocking)
"
jq -n --arg r "$reasons" '{decision:"block",reason:("Rule P-314: this copy may not stop yet (stop-check.sh, the Stop checks of P-314, P-521 and P-387 and the parts below):\n" + $r + "Fix: do the fix each line above names, then stop.")}'
