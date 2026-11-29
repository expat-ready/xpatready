#!/usr/bin/env bash
# P-756 tune 1 (founder 20 Nov): the lane Stop hook stop-check.sh blocks on check-docs lines only about files the lane's
# branch changed against origin/main. Lines about the Lead's records alone (WORKFLOW LOCK, RULES LAG, RULES register,
# STATE size) are a warning; CI enforces them on records PRs. Throwaway git copies, US$0, no network.
#   bash product/tools/check-stop-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/guard.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
APPREL="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio"
# main: the Lead's records fail four checks (a WORKFLOW LOCK row, RULES lagging, no RULES register, STATE over 12 KB).
docs_copy "$T/c"; C="$T/c"; P="$C/$PRODREL"; cp "$TOOLS/stop-check.sh" "$TOOLS/lane.sh" "$P/tools/"
printf '#!/bin/bash\nEXEMPT=" P-735 P-734 "   # workflow rows (test)\n' > "$P/tools/decision-impact.sh"
{ echo '| # | Date | Decision |'; echo '|---|---|---|'; echo '| P-734 | 19 Nov | **One engine to 22 Nov.** |'
  echo '| P-735 | 20 Nov | **Lanes pick their own next item (founder).** |'; } > "$P/DECISIONS.md"
printf '# Rules, as of **P-700**\n\nNo register table.\n' > "$P/RULES.md"
head -c 13000 /dev/zero | tr '\0' 'x' | fold -w 100 >> "$P/STATE.md"; echo 'See `domain/glossary.md`.' >> "$P/STATE.md"
cp "$TOOLS/start-read.py" "$P/tools/"   # OS-16: main's start read prints its total and fails on a row naming a missing file
printf '| # | File | Part | Why |\n|---|---|---|---|\n| 1 | `STATE.md` | all | w |\n| 2 | `GONE.md` | all | w |\n' > "$P/LEAD-START.md"
mkdir -p "$P/domain" "$C/$APPREL/web/src"; echo '# Glossary' > "$P/domain/glossary.md"; echo 'export const a = 1;' > "$C/$APPREL/web/src/a.ts"
git -C "$C" add -A && git -C "$C" commit -qm main && git -C "$C" update-ref refs/remotes/origin/main HEAD
base=$(bash "$P/tools/check-docs.sh" 2>&1)
ok "the fixture's main fails check-docs on the Lead's four records checks" \
  "$(for w in 'WORKFLOW LOCK: P-735' 'RULES LAG:' 'RULES REGISTER:' 'STATE TOO BIG'; do grep -q "^$w" <<< "$base" || exit; done; echo 1)" "$base"
stop() { out=$(printf '{"cwd":"%s"}' "$C" | bash "$P/tools/stop-check.sh" 2>/dev/null); blocked=$(jq -r '.decision // "none"' <<< "$out" 2>/dev/null); }
lane() { git -C "$C" checkout -q -f -B "$1" origin/main; git -C "$C" clean -qfd; }
# 1. A lane that changed only app code stops, with the Lead-records lines as a warning.
lane screens/app; echo 'export const a = 2;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app; stop
ok "a lane that changed only app code stops although DECISIONS has a WORKFLOW LOCK line" "$([ "$blocked" = none ] && echo 1)" "$out"
ok "... and is warned of the Lead's records lines (not blocking)" \
  "$(jq -r '.systemMessage // ""' <<< "$out" | grep 'warning: ' | grep 'WORKFLOW LOCK: P-735' | grep -q 'RULES LAG' && echo 1)" "$out"
# Uncommitted app work changes nothing.
lane forms/wip; echo 'export const b = 1;' > "$C/$APPREL/web/src/b.ts"; stop
ok "OS-16: the start-read total never blocks, and a START READ line about the Lead's page is a warning" \
  "$(grep -q '^start read: ' <<< "$base" && jq -r '.systemMessage // ""' <<< "$out" | grep 'warning: ' | grep -q 'START READ: LEAD-START.md line 4 names GONE.md' && echo 1)" "$out"
ok "a lane with only uncommitted app work stops too" "$([ "$blocked" = none ] && echo 1)" "$out"
# 2. A lane that broke a records rule in a file it changed is still refused.
lane evidence/doc; echo 'See `domain/missing-page.md`.' >> "$P/domain/glossary.md"; git -C "$C" commit -qam doc; stop
ok "a lane whose changed file has a missing link is refused" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q 'MISSING LINK in .*domain/glossary.md: domain/missing-page.md' && echo 1)" "$out"
ok "... and the Lead's records lines are not among its reasons" "$(jq -r .reason <<< "$out" | grep -q '^WORKFLOW LOCK' || echo 1)" "$out"
lane runtime/rec; echo '| P-736 | 20 Nov | **A new review step (founder).** |' >> "$P/DECISIONS.md"; printf '#!/bin/bash\nEXEMPT=" P-736 P-735 P-734 "   # workflow rows (test)\n' > "$P/tools/decision-impact.sh"
git -C "$C" commit -qam rec; stop
ok "a lane that adds a WORKFLOW LOCK row to DECISIONS itself is refused on that check-docs line" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q '^WORKFLOW LOCK: P-736' && echo 1)" "$out"
lane screens/move; git -C "$C" mv "$PRODREL/domain/glossary.md" "$PRODREL/domain/terms.md"; git -C "$C" commit -qm move; stop
ok "a lane that renames a page the Lead's STATE links to is refused (it broke the link)" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q 'MISSING LINK in .*STATE.md: domain/glossary.md' && echo 1)" "$out"
# A check-docs that fails with no problem line (a crash) still blocks.
lane screens/crash; cp "$P/tools/check-docs.sh" "$T/check-docs.keep"; printf '#!/bin/bash\necho "line 3: boom" >&2; exit 1\n' > "$P/tools/check-docs.sh"
git -C "$C" update-index --assume-unchanged "$PRODREL/tools/check-docs.sh"; stop
ok "a check-docs that fails with no problem line still blocks" "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q 'no problem line: line 3: boom' && echo 1)" "$out"
git -C "$C" update-index --no-assume-unchanged "$PRODREL/tools/check-docs.sh"; cp "$T/check-docs.keep" "$P/tools/check-docs.sh"
# A check-docs line the hook does not know (a new check) blocks even an app-only lane (fail closed).
lane screens/new; echo 'export const a = 4;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app
printf '#!/bin/bash\necho "NEW CHECK: something new is wrong"; exit 1\n' > "$P/tools/check-docs.sh"
git -C "$C" update-index --assume-unchanged "$PRODREL/tools/check-docs.sh"; stop
ok "a check-docs line of a kind the hook does not know blocks an app-only lane" "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q '^NEW CHECK: something new' && echo 1)" "$out"
git -C "$C" update-index --no-assume-unchanged "$PRODREL/tools/check-docs.sh"; cp "$T/check-docs.keep" "$P/tools/check-docs.sh"
# 2d. LR-155 (audit top 15 no. 13): this session's scratch folder over the cap blocks once, naming the rule and the fix;
# under the cap, another session's folder, or a link, never blocks.
SR="$T/sr"; SID=11111111-2222-3333-4444-555555555555; mkdir -p "$SR/proj/$SID" "$SR/proj/other"
head -c 300000 /dev/urandom > "$SR/proj/$SID/big.bin"; head -c 300000 /dev/urandom > "$SR/proj/other/big.bin"
lane screens/scratch; echo 'export const a = 9;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app
sstop() { out=$(printf '{"cwd":"%s","session_id":"%s"}' "$C" "$1" | SCRATCH_ROOTS="$SR" SCRATCH_CAP_KB="$2" bash "$P/tools/stop-check.sh" 2>/dev/null); blocked=$(jq -r '.decision // "none"' <<< "$out" 2>/dev/null); }
sstop "$SID" 100
ok "LR-155: break it: a scratch folder over the cap blocks, naming the rule, the folder and the fix" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q "^- Rule LR-155: this session's scratch folder $SR/proj/$SID holds .* MB, over the cap of 0 MB (3 GB) per session.*Fix: delete" && echo 1)" "$out"
sstop "$SID" 1000; ok "LR-155: under the cap, no block" "$([ "$blocked" = none ] && echo 1)" "$out"
sstop "nobody-here" 100; ok "LR-155: another session's big folder never blocks this one" "$([ "$blocked" = none ] && echo 1)" "$out"
mv "$SR/proj/$SID" "$SR/proj/real"; ln -s "$SR/proj/real" "$SR/proj/$SID"; sstop "$SID" 100
ok "LR-155: a link in place of the folder is not followed" "$([ "$blocked" = none ] && echo 1)" "$out"
out=$(printf '{"cwd":"%s","session_id":"%s","stop_hook_active":true}' "$C" "$SID" | SCRATCH_ROOTS="$SR" SCRATCH_CAP_KB=100 bash "$P/tools/stop-check.sh" 2>/dev/null)
ok "LR-155: the second stop goes through (stop_hook_active)" "$([ -z "$out" ] && echo 1)" "$out"
SR2="$T/sr2"; ln -s "$SR" "$SR2"; rm -f "$SR/proj/$SID"; mv "$SR/proj/real" "$SR/proj/$SID"
out=$(printf '{"cwd":"%s","session_id":"%s"}' "$C" "$SID" | SCRATCH_ROOTS="$SR $SR2" SCRATCH_CAP_KB=100 bash "$P/tools/stop-check.sh" 2>/dev/null)
ok "LR-155: a root that links to another is measured once (one reason line, not two)" "$([ "$(jq -r .reason <<< "$out" | grep -c 'Rule LR-155')" = 1 ] && echo 1)" "$out"
tstop() { out=$(printf '{"cwd":"%s","session_id":"%s"}' "$C" "$SID" | SCRATCH_ROOTS="$SR" SCRATCH_CAP_KB=100 SCRATCH_TIMERS="$1" bash "$P/tools/stop-check.sh" 2>/dev/null); blocked=$(jq -r '.decision // "none"' <<< "$out" 2>/dev/null); }
tstop perl; ok "LR-155: with only perl to bound du (a stock Mac), it still measures and blocks" "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q 'Rule LR-155' && echo 1)" "$out"
tstop no-such-timer; ok "LR-155: with no timer at all, a true note says so, never a block or a false 'out of time'" \
  "$([ "$blocked" = none ] && jq -r .systemMessage <<< "$out" | grep -q 'not measured (no timeout, gtimeout or perl to bound du)' && echo 1)" "$out"
mkdir -p "$T/stub"; printf '#!/bin/sh\nexit 124\n' > "$T/stub/slowtimer"; chmod +x "$T/stub/slowtimer"
out=$(printf '{"cwd":"%s","session_id":"%s"}' "$C" "$SID" | PATH="$T/stub:$PATH" SCRATCH_ROOTS="$SR" SCRATCH_CAP_KB=100 SCRATCH_TIMERS=slowtimer bash "$P/tools/stop-check.sh" 2>/dev/null)
ok "LR-155: du out of time is a note that says so" "$(jq -r '.systemMessage // ""' <<< "$out" | grep -q 'not measured (du ran out of time)' && echo 1)" "$out"
for bad in '..' '*' 'a b'; do out=$(printf '{"cwd":"%s","session_id":"%s"}' "$C" "$bad" | SCRATCH_ROOTS="$SR" SCRATCH_CAP_KB=100 bash "$P/tools/stop-check.sh" 2>/dev/null)
  ok "LR-155: a session id that is not an id ('$bad') measures nothing" "$(jq -r '.reason // ""' <<< "$out" | grep -q 'Rule LR-155' || echo 1)" "$out"; done
# 2b. ENF-772 (#2599, E7): check-docs names a register row whose enforcer file is not on the branch. The line blocks
# the lane that deleted or renamed that file; a lane that did not touch it only gets the warning; a line saying the
# enforcer check could not run blocks every lane (fail closed).
mkdir -p "$C/$APPREL/tools"; echo '#!/bin/bash' > "$C/$APPREL/tools/gate-x.sh"; git -C "$C" add -A; git -C "$C" commit -qm gate; git -C "$C" update-ref refs/remotes/origin/main HEAD
reg() { printf '#!/bin/bash\necho "%s"; exit 1\n' "$1" > "$P/tools/check-docs.sh"; git -C "$C" update-index --assume-unchanged "$PRODREL/tools/check-docs.sh"; }
unreg() { git -C "$C" update-index --no-assume-unchanged "$PRODREL/tools/check-docs.sh"; cp "$T/check-docs.keep" "$P/tools/check-docs.sh"; }
GONE='RULES REGISTER: P-1 is enforced by gate-x.sh, but no such file is on this branch: fix the Enforced by cell (prose, or the real file), or write \"owed\" if it is not built yet (E7, P-611a)'
lane runtime/del; git -C "$C" rm -q "$APPREL/tools/gate-x.sh"; git -C "$C" commit -qm del; reg "$GONE"; stop
ok "E7: a lane that deleted a register row's enforcer file is refused on that RULES REGISTER line" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q '^RULES REGISTER: P-1 is enforced by gate-x.sh' && echo 1)" "$out"
unreg; lane runtime/mv; git -C "$C" mv "$APPREL/tools/gate-x.sh" "$APPREL/tools/gate-y.sh"; git -C "$C" commit -qm mv; reg "$GONE"; stop
ok "E7: a lane that renamed the enforcer file is refused too" "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q '^RULES REGISTER: P-1 is enforced by gate-x.sh' && echo 1)" "$out"
unreg; lane screens/app3; echo 'export const a = 5;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app; reg "$GONE"; stop
ok "E7: an app-only lane that did not touch the enforcer gets the register line as a warning, not a block" \
  "$([ "$blocked" = none ] && jq -r '.systemMessage // ""' <<< "$out" | grep -q 'RULES REGISTER: P-1 is enforced by gate-x.sh' && echo 1)" "$out"
for l in "RULES REGISTER: git could not list this copy's files, so no enforcer file was checked (E7)" "RULES REGISTER: the enforcer-file check stopped with an error, so no enforcer file was checked (E7)"; do
  unreg; lane screens/app4; echo 'export const a = 6;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app; reg "$l"; stop
  ok "E7: '${l:16:40}...' blocks even an app-only lane (the check did not run)" "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -qF "$l" && echo 1)" "$out"
done
unreg
# 2c. LR-155 (audit top 15 no. 11, P-557): unpushed commits are named even on a branch with no upstream (B168), and only
# when they are on no remote branch; a branch with an upstream counts its commits ahead of it.
pn() { jq -r '.systemMessage // .reason // ""' <<< "$out" | grep -o 'Rule P-557: [^;]*' ; }
lane screens/push; echo 'export const a = 7;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app; stop
ok "LR-155: a commit on a branch with no upstream is named as unpushed, with the rule and the fix" \
  "$(pn | grep -q '^Rule P-557: 1 unpushed commit(s) on screens/push (no upstream, on no remote branch). Fix: git push -u origin screens/push$' && echo 1)" "$out"
git -C "$C" update-ref refs/remotes/origin/screens/push HEAD; stop
ok "LR-155: once the commit is on a remote branch, no unpushed note" "$([ -z "$(pn)" ] && echo 1)" "$out"
git -C "$C" config remote.origin.url "$C"; git -C "$C" config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"; git -C "$C" branch -q --set-upstream-to=origin/screens/push; echo 'export const a = 8;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app2; stop
ok "LR-155: a branch with an upstream counts the commits ahead of it" "$(pn | grep -q '^Rule P-557: 1 unpushed commit(s) on screens/push (ahead of its upstream)' && echo 1)" "$out"
git -C "$C" checkout -q --detach; stop
ok "LR-155: a detached HEAD with unpushed commits is named too" "$(pn | grep -q 'on a detached HEAD (no upstream, on no remote branch). Fix: git switch -c' && echo 1)" "$out"
git -C "$C" update-ref -d refs/remotes/origin/screens/push; git -C "$C" config --remove-section remote.origin
# 3. Nothing to compare with: every line still blocks (fail closed).
lane screens/app2; echo 'export const a = 3;' > "$C/$APPREL/web/src/a.ts"; git -C "$C" commit -qam app
git -C "$C" update-ref -d refs/remotes/origin/main; git -C "$C" branch -q -m main old-main 2>/dev/null; stop
ok "with no origin/main to compare with, the Lead's records lines still block" \
  "$([ "$blocked" = block ] && jq -r .reason <<< "$out" | grep -q '^WORKFLOW LOCK: P-735' && echo 1)" "$out"
finish
