#!/usr/bin/env bash
# Test of E1 + E2 (Lead 18, 29 Nov): session-start.sh moves a Lead copy one commit behind onto origin/main; stashes a dirty
# one by name, then moves it; keeps a copy's own commits by merging main in; when the recut fails (a merge conflict, an
# unreachable origin) it says why and lead-sync-gate.sh (UserPromptSubmit) blocks every prompt until a later sync succeeds;
# deletes tmp_pack files after a failed fetch; works without GNU timeout; leaves a non-Lead
# copy's branch alone; lead-sync.sh behind (lead-watch.sh step 1c5) is an ACT on a copy behind main. Throwaway
# repositories, a stand-in uname (the Lead is the Mac's copy); no network, US$0.   bash product/tools/check-lead-sync.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/leadsync.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T" "$SWITCH_DIR"' EXIT
mkdir "$T/bin"; printf '#!/bin/sh\necho Darwin\n' > "$T/bin/uname"; chmod +x "$T/bin/uname"
export PATH="$T/bin:$PATH" GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t; unset CLAUDE_CODE_REMOTE
NOW=$(date -d '2026-11-29T08:00:00Z' +%s 2>/dev/null || date -j -f '%Y-%m-%dT%H:%M:%SZ' 2026-11-29T08:00:00Z +%s); export NOW
TODAY=2026-11-29
git init -q --bare -b main "$T/origin.git" 2>/dev/null || git init -q --bare "$T/origin.git"
git clone -q "$T/origin.git" "$T/seed" 2>/dev/null; cd "$T/seed" || exit 2; git checkout -q -b main 2>/dev/null
mkdir -p "$PRODREL/tools"; cp -R "$TOOLS/." "$PRODREL/tools/"; printf '# State\n' > "$PRODREL/STATE.md"; echo base > log.txt
# A540: the real waves list, page and capabilities, so design/waves.md is a real generated file (tools/waves.py gen)
mkdir -p "$PRODREL/design" "$PRODREL/qa"; cp "$TOOLS/../design/waves.tsv" "$TOOLS/../design/waves.md" "$PRODREL/design/"; cp "$TOOLS/../qa/CAPABILITIES.md" "$PRODREL/qa/"
python3 -I "$PRODREL/tools/waves.py" gen >/dev/null
git add -A; git commit -qm base; git push -q origin main
copy() {  # $1 name, $2 branch: a Lead copy on lead/$2 at main's tip, pushed
  git clone -q "$T/origin.git" "$T/$1" 2>/dev/null; git -C "$T/$1" checkout -q -b "lead/$2" origin/main
  git -C "$T/$1" push -q -u origin "lead/$2" >/dev/null 2>&1; }
main_moves() { (cd "$T/seed" && echo "$1" >> log.txt && git commit -qam "$1" && git push -q origin main >/dev/null 2>&1); }
ss() {  # session-start in copy $1 → $out (the JSON), $ctx (its context)
  out=$(cd "$T/$1" && echo "{\"cwd\":\"$T/$1\"}" | bash "$PRODREL/tools/session-start.sh" 2>&1)
  ctx=$(jq -r '.hookSpecificOutput.additionalContext // empty' <<<"$out" 2>/dev/null); }
at_main() { [ "$(git -C "$T/$1" rev-list --count HEAD..origin/main)" = 0 ] && git -C "$T/$1" merge-base --is-ancestor origin/main HEAD; }
copy clean 2026-11-28; copy dirty 2026-11-28; copy own 2026-11-28; copy clash 2026-11-28; copy nofetch 2026-11-28; copy compacted 2026-11-28
main_moves "main moves one"
# (1) one commit behind, clean: moved onto origin/main at start, as lead/<today>
ss clean
ok "a clean Lead copy one commit behind is moved onto origin/main at session start (lead/$TODAY)" "$(at_main clean && [ "$(git -C "$T/clean" branch --show-current)" = "lead/$TODAY" ] && grep -q "^Lead copy on origin/main (E1): recut lead/2026-11-28 → lead/$TODAY" <<<"$ctx" && echo 1)" "$ctx"
ok "... the session goes on (no continue: false), upstream origin/lead/$TODAY" "$(jq -e '.continue != false' <<<"$out" >/dev/null && [ "$(git -C "$T/clean" config "branch.lead/$TODAY.merge")" = "refs/heads/lead/$TODAY" ] && echo 1)" "$out"
# (2) dirty: stashed by name, then moved
echo "an edit" >> "$T/dirty/log.txt"; ss dirty
ok "a dirty Lead copy is stashed by a named stash, then moved onto origin/main" "$(at_main dirty && git -C "$T/dirty" stash list | grep -q "lead-sync $TODAY .* IST lead/2026-11-28" && grep -q 'changed files stashed as "lead-sync' <<<"$ctx" && echo 1)" "$ctx"
ok "... and the stash holds the edit (never lost)" "$(git -C "$T/dirty" stash show -p 'stash@{0}' | grep -q '^+an edit' && echo 1)" "$(git -C "$T/dirty" stash list)"
# (2b) LAB-AUTONOMY: SessionStart with source compact (also resume, clear, fork) never runs lead-sync: no stash, no recut
echo "an edit mid-session" >> "$T/compacted/log.txt"
out=$(cd "$T/compacted" && echo "{\"cwd\":\"$T/compacted\",\"source\":\"compact\"}" | bash "$PRODREL/tools/session-start.sh" 2>&1)
ok "a Lead copy at SessionStart source compact is not synced: no stash, the edit stays in place, branch unchanged" "$([ -z "$(git -C "$T/compacted" stash list)" ] && grep -q 'an edit mid-session' "$T/compacted/log.txt" && [ "$(git -C "$T/compacted" branch --show-current)" = lead/2026-11-28 ] && jq -e '.hookSpecificOutput.additionalContext | test("tech lead")' <<<"$out" >/dev/null && echo 1)" "$out"
# (3) own commits: main merged in, the commit kept (never a rebase or reset)
(cd "$T/own" && echo own > own.txt && git add own.txt && git commit -qm "a record of its own"); ss own
ok "a Lead copy with a commit of its own: origin/main merged in, the commit kept, 0 behind" "$(at_main own && git -C "$T/own" log --format=%s | grep -q 'a record of its own' && [ "$(git -C "$T/own" branch --show-current)" = lead/2026-11-28 ] && echo 1)" "$ctx"
# (4) a failing recut stops the start: a conflicting own commit
main_moves_state() { (cd "$T/seed" && echo "$1" >> "$PRODREL/STATE.md" && git commit -qam "$1" && git push -q origin main >/dev/null 2>&1); }
main_moves_state "main edits STATE"
(cd "$T/clash" && echo "its own line" >> "$PRODREL/STATE.md" && git commit -qam "conflicting record"); ss clash
ok "a failing recut (merge conflict) warns at session start (LS-H d: no continue false any more), the reason named" "$(jq -e '.continue != false and (.systemMessage | test("conflicts"))' <<<"$out" >/dev/null && echo 1)" "$out"
ok "... the copy is left as it was: no merge in progress, its commit kept" "$([ ! -e "$T/clash/.git/MERGE_HEAD" ] && git -C "$T/clash" log -1 --format=%s | grep -q 'conflicting record' && echo 1)" "$(git -C "$T/clash" status --short | head -3)"
gate() { out=$(jq -n --arg c "$T/$1" '{hook_event_name:"UserPromptSubmit", cwd:$c, prompt:"hello"}' | bash "$TOOLS/lead-sync-gate.sh"); }
gate clash; ok "LS-H (c)+(d): the gate retries one sync, which still fails: the prompt is NOT blocked, a visible warning names the conflict and the commit/push stop" "$(jq -e '(.decision // "") != "block" and (.systemMessage | test("NOT on origin/main") and test("conflicts")) and (.hookSpecificOutput.additionalContext | test("retried one sync") and test("git push"))' <<<"$out" >/dev/null && echo 1)" "$out"
gate clean; ok "... a copy that synced is never blocked" "$([ -z "$out" ] && echo 1)" "$out"
(cd "$T/clash" && git reset -q --hard origin/main); out=$(bash "$TOOLS/lead-sync.sh" start "$T/clash"); lifted=$([ ! -e "$T/clash/.git/lead-sync-refused" ] && echo 1); gate clash
ok "... a later sync that succeeds lifts the block (the sync itself removes the marker, before any gate runs)" "$([ "$lifted" = 1 ] && [ ! -e "$T/clash/.git/lead-sync-refused" ] && [ -z "$(jq -n --arg c "$T/clash" '{cwd:$c}' | bash "$TOOLS/lead-sync-gate.sh")" ] && echo 1)" "$(ls "$T/clash/.git" | grep lead-sync)"
# (5) origin unreachable: tmp_pack files deleted, the start refused
touch "$T/nofetch/.git/objects/pack/tmp_pack_aaaa" "$T/nofetch/.git/objects/pack/tmp_pack_bbbb"
git -C "$T/nofetch" remote set-url origin "$T/gone.git"; ss nofetch
ok "an unreachable origin no longer stops the session: it goes on with a WARN naming the fetch (1 Dec: it got stuck)" "$(jq -e '.continue != false' <<<"$out" >/dev/null && grep -q 'WARN (E1): origin main could not be fetched' <<<"$ctx" && echo 1)" "$out"
ok "... and the tmp_pack files a failed fetch leaves are deleted (2 named)" "$([ -z "$(ls "$T/nofetch/.git/objects/pack" | grep tmp_pack)" ] && grep -q '2 tmp_pack file' <<<"$ctx" && echo 1)" "$(ls "$T/nofetch/.git/objects/pack")"
gate nofetch; ok "... and its prompts are not blocked (no marker for a network failure)" "$([ -z "$out" ] && [ ! -e "$T/nofetch/.git/lead-sync-refused" ] && echo 1)" "$out"
# (6) on branch main: a fast-forward; (7) an existing lead/<today> holding a commit is used, never reset
git clone -q "$T/origin.git" "$T/onmain" 2>/dev/null; copy keep 2026-11-28
(cd "$T/keep" && git branch -q "lead/$TODAY" origin/main && git switch -q "lead/$TODAY" && echo k > keep.txt && git add keep.txt && git commit -qm "today's record" && git switch -q lead/2026-11-28)
main_moves "main moves two"; ss onmain
ok "a Lead copy on branch main is fast-forwarded" "$(at_main onmain && [ "$(git -C "$T/onmain" branch --show-current)" = main ] && echo 1)" "$ctx"
ss keep
ok "an existing lead/$TODAY with a commit not on main is checked out and main merged in (its commit kept)" "$(at_main keep && [ "$(git -C "$T/keep" branch --show-current)" = "lead/$TODAY" ] && git -C "$T/keep" log --format=%s | grep -q "today's record" && echo 1)" "$ctx"
# a merge that claims success but leaves the copy behind is still refused (the 0-behind proof, step 4)
copy liar 2026-11-28; (cd "$T/liar" && echo l > liar.txt && git add liar.txt && git commit -qm "own"); main_moves "main moves three"
mkdir -p "$T/lbin"; RG=$(command -v git); printf '#!/bin/sh
for a in "$@"; do [ "$a" = merge ] && exit 0; done
exec "%s" "$@"
' "$RG" > "$T/lbin/git"; chmod +x "$T/lbin/git"
out=$(PATH="$T/lbin:$PATH" bash "$TOOLS/lead-sync.sh" start "$T/liar"); r=$?
ok "a merge that leaves the copy behind is refused by the 0-behind proof" "$([ $r = 1 ] && grep -q 'still 1 behind origin/main after: merged origin/main' <<<"$out" && echo 1)" "exit $r: $out"
# no GNU timeout on PATH (the Mac has gtimeout only): the sync still runs (bounded by git's low-speed limit)
copy notime 2026-11-28; main_moves "main moves four"; mkdir -p "$T/nt"
for b in git date find wc tr cat head rm mkdir sed mktemp sort grep awk; do ln -sf "$(PATH=/usr/local/bin:/usr/bin:/bin command -v $b)" "$T/nt/$b"; done
BASHBIN=$(command -v bash); out=$(PATH="$T/nt" "$BASHBIN" "$TOOLS/lead-sync.sh" start "$T/notime"); r=$?
ok "with neither timeout nor gtimeout on PATH the sync still moves the copy onto main (review: the Mac has gtimeout only)" "$([ $r = 0 ] && ! grep -q 'WARN (E1)' <<<"$out" && [ "$(git -C "$T/notime" rev-parse origin/main)" = "$(git -C "$T/seed" rev-parse HEAD)" ] && at_main notime && echo 1)" "exit $r: $out"
# a builder copy whose upstream branch was deleted on GitHub: origin/main is still fetched, no false "could not be reached"
git clone -q "$T/origin.git" "$T/orphan" 2>/dev/null; (cd "$T/orphan" && git checkout -q -b claude/gone-lane-x origin/main && git push -q -u origin claude/gone-lane-x >/dev/null 2>&1 && git push -q origin --delete claude/gone-lane-x >/dev/null 2>&1)
main_moves "main moves five"; ss orphan
ok "a lane copy whose upstream was deleted on GitHub still fetches main (no false 'could not be reached')" "$(! grep -q 'could not be reached' <<<"$ctx" && [ "$(git -C "$T/orphan" rev-parse origin/main)" = "$(git -C "$T/seed" rev-parse HEAD)" ] && echo 1)" "$ctx"
# (8) a non-Lead copy: its branch is never moved by the sync
git clone -q "$T/origin.git" "$T/lane" 2>/dev/null; git -C "$T/lane" checkout -q -b claude/some-lane-x origin/main~1; ss lane
ok "a non-Lead copy (unbound) is not synced: its branch and head stay" "$([ "$(git -C "$T/lane" branch --show-current)" = claude/some-lane-x ] && [ "$(git -C "$T/lane" rev-list --count HEAD..origin/main)" -ge 1 ] && ! grep -q 'Lead copy on origin/main' <<<"$ctx" && echo 1)" "$ctx"
# (9) E2: lead-sync.sh behind (lead-watch.sh step 1c5)
git -C "$T/clean" fetch -q origin main 2>/dev/null   # as lead-watch's step 0b: main moved on after this copy synced
out=$(bash "$TOOLS/lead-sync.sh" behind "$T/clean"); r=$?
ok "E2: a copy behind origin/main is an ACT (exit 1), with the sync command" "$([ $r = 1 ] && grep -qE '^ACT   Mac copy [0-9]+ behind origin/main \(E2\): .*lead-sync.sh start' <<<"$out" && echo 1)" "exit $r: $out"
git -C "$T/clean" merge -q --ff-only origin/main; out=$(bash "$TOOLS/lead-sync.sh" behind "$T/clean"); r=$?
ok "E2: a copy at origin/main is in sync, no ACT" "$([ $r = 0 ] && grep -q '^copy   in sync with origin/main' <<<"$out" && echo 1)" "exit $r: $out"
git init -q "$T/bare-copy"; out=$(bash "$TOOLS/lead-sync.sh" behind "$T/bare-copy"); r=$?
ok "E2: origin/main unreadable is an ACT too" "$([ $r = 1 ] && grep -q '^ACT   Mac copy: origin/main is not readable' <<<"$out" && echo 1)" "exit $r: $out"
ok "E2 + A572: lead-watch.sh runs it (auto mode) every check and counts its ACT (step 1c5)" "$(grep -qF 'lsb=$(bash "$TOOLS/lead-sync.sh" "${LEAD_SYNC_MODE:-auto}" "$TOOLS" 2>&1); echo "$lsb"; act=$((act + $(grep -c '"'"'^ACT'"'"' <<<"$lsb")))' "$TOOLS/lead-watch.sh" && echo 1)" "step 1c5"
ok "E1: session-start fetches main and its own upstream only, never every branch" "$(grep -q 'git fetch -q origin main 2>/dev/null; then' "$TOOLS/session-start.sh" && grep -q 'git fetch -q origin "$up" 2>/dev/null; true; }' "$TOOLS/session-start.sh" && ! grep -qE 'git fetch -q origin 2>' "$TOOLS/session-start.sh" && echo 1)" "session-start.sh"
# (10) 1 Dec: a conflict in settings or tools (not a record) is taken from main and the merge finishes
copy cfg 2026-11-28; mkdir -p "$T/seed/.claude"; (cd "$T/seed" && echo '{"a":1}' > .claude/settings.json && git add -A && git commit -qm "settings on main" && git push -q origin main >/dev/null 2>&1)
(cd "$T/cfg" && mkdir -p .claude && echo '{"a":2}' > .claude/settings.json && git add -A && git commit -qm "lead's settings")
main_moves_state "main edits STATE again"; (cd "$T/cfg" && echo "lead record" > "$PRODREL/history-note.md" && git add -A && git commit -qm "a record"); ss cfg
ok "a settings.json conflict (main vs Lead branch) is taken from main and the session goes on, 0 behind" "$(jq -e '.continue != false' <<<"$out" >/dev/null && at_main cfg && grep -q '"a":1' "$T/cfg/.claude/settings.json" && git -C "$T/cfg" log --format=%s | grep -q 'a record' && [ ! -e "$T/cfg/.git/lead-sync-refused" ] && echo 1)" "$out"
# (11) untracked files main adds are cleared: identical removed, different kept under .git/lead-sync-kept
copy untr 2026-11-28; (cd "$T/untr" && echo own > own2.txt && git add own2.txt && git commit -qm own2)
(cd "$T/seed" && echo same > same.txt && echo theirs > diff.txt && git add -A && git commit -qm "qa files" && git push -q origin main >/dev/null 2>&1)
echo same > "$T/untr/same.txt"; echo mine > "$T/untr/diff.txt"; ss untr
ok "untracked files main adds no longer break the merge: identical removed, a different one kept under .git/lead-sync-kept" "$(at_main untr && [ "$(cat "$T/untr/diff.txt")" = theirs ] && ls "$T/untr/.git/lead-sync-kept/"*/diff.txt >/dev/null 2>&1 && grep -q mine "$T/untr/.git/lead-sync-kept/"*/diff.txt && echo 1)" "$out"
# (12) a stale marker lifts itself once the copy is on main (merged by hand in a terminal)
(cd "$T/cfg" && echo "REFUSED (E1, Lead copy not on main): old" > .git/lead-sync-refused); gate cfg
ok "a stale refusal marker on a copy that is now 0 behind origin/main lifts itself (no prompt blocked)" "$([ -z "$out" ] && [ ! -e "$T/cfg/.git/lead-sync-refused" ] && echo 1)" "$out"
# ---- A540 (1 Dec): the three freezes of 1 Dec, each recovering without a person ----
W="$PRODREL/design/waves.md"; WT="$PRODREL/design/waves.tsv"
setwave() { awk -F'\t' -v OFS='\t' -v i="$2" -v w="$3" '$1==i{$2=w}1' "$1/$WT" > "$1/$WT.n" && mv "$1/$WT.n" "$1/$WT"; (cd "$1" && python3 -I "$PRODREL/tools/waves.py" gen >/dev/null); }
records() {  # $1 copy, $2 count: that many records commits (STATE-like history files, as the Lead writes)
  local i; for i in $(seq "${3:-1}" $(( ${3:-1} + $2 - 1 ))); do echo "record $i" > "$T/$1/$PRODREL/rec-$1-$i.md"; git -C "$T/$1" add -A; git -C "$T/$1" commit -qm "lead: record $i (records only)"; done; }
wavesok() { (cd "$T/$1" && python3 -I "$PRODREL/tools/waves.py" check >/dev/null) && ! grep -qE '^(<<<<<<<|>>>>>>>)' "$T/$1/$W"; }
# freeze 1 (fetch refused, 1 Dec ~00:5x): an unreachable GitHub with 196 commits ahead and the old marker present
copy f1 2026-11-28; records f1 196; echo "REFUSED (E1, Lead copy not on main): old" > "$T/f1/.git/lead-sync-refused"
git -C "$T/f1" remote set-url origin "$T/gone.git"; ss f1
ok "FREEZE 1 (fetch refused): the session goes on with a WARN and no new marker is written" "$(jq -e '.continue != false' <<<"$out" >/dev/null && grep -q 'WARN (E1)' <<<"$ctx" && grep -q ': old$' "$T/f1/.git/lead-sync-refused" && echo 1)" "$ctx"
out=$(jq -n --arg c "$T/f1" '{cwd:$c, prompt:"Unstick"}' | bash "$TOOLS/lead-sync-gate.sh")
ok "... and a prompt of 'unstick' always passes the gate and lifts the old marker (A540 (5))" "$(! jq -e '.decision == "block"' <<<"$out" >/dev/null 2>&1 && grep -q '^unstick (A540)' <<<"$out" && [ ! -e "$T/f1/.git/lead-sync-refused" ] && [ -e "$T/f1/.git/lead-sync-refused.lifted" ] && echo 1)" "$out"
out=$(jq -n --arg c "$T/f1" '{cwd:$c, prompt:"hello"}' | bash "$TOOLS/lead-sync-gate.sh"); ok "... after which ordinary prompts pass too" "$([ -z "$out" ] && echo 1)" "$out"
# freeze 2 (settings.json conflict + identical untracked QA files, 1 Dec 08:08)
copy f2 2026-11-28; records f2 30; (cd "$T/f2" && mkdir -p .claude && echo '{"lead":"A516 first"}' > .claude/settings.json && git add -A && git commit -qm "lead's A516")
(cd "$T/seed" && git pull -q origin main && mkdir -p .claude qa-out && echo '{"main":"A516 as applied"}' > .claude/settings.json && echo report > qa-out/r187.md && git add -A && git commit -qm "A516 as applied + qa files" && git push -q origin main >/dev/null 2>&1)
mkdir -p "$T/f2/qa-out"; echo report > "$T/f2/qa-out/r187.md"; ss f2; s2=$out; gate f2
ok "FREEZE 2 (settings.json conflict + identical untracked files): recovered, main's settings, 0 behind, records kept, no block" "$(jq -e '.continue != false' <<<"$s2" >/dev/null && at_main f2 && grep -q 'A516 as applied' "$T/f2/.claude/settings.json" && git -C "$T/f2" log --format=%s | grep -q 'record 30' && [ -z "$out" ] && [ ! -e "$T/f2/.git/lead-sync-refused" ] && echo 1)" "$ctx"
# freeze 3 (waves.md rebuilt on both sides, ~196 commits ahead, 1 Dec 10:30): merge path (nothing of the branch on main yet)
(cd "$T/seed" && git pull -q origin main); copy f3 2026-11-28; records f3 195; setwave "$T/f3" R1.3 3; git -C "$T/f3" commit -qam "lead: R1.3 to wave 3, waves.py gen"
setwave "$T/seed" R1.5 3; git -C "$T/seed" commit -qam "main: R1.5 to wave 3, waves.py gen"; git -C "$T/seed" push -q origin main >/dev/null 2>&1
ss f3; gate f3
ok "FREEZE 3 (waves.md both-sides rebuild, 196 ahead): recovered without a person, 0 behind, no block" "$(at_main f3 && [ -z "$out" ] && [ ! -e "$T/f3/.git/lead-sync-refused" ] && echo 1)" "$ctx"
ok "... waves.md is rebuilt from the merged waves.tsv (waves.py check passes, both moves in, no conflict marks)" "$(wavesok f3 && awk -F'\t' '$1=="R1.3"&&$2==3' "$T/f3/$WT" | grep -q . && awk -F'\t' '$1=="R1.5"&&$2==3' "$T/f3/$WT" | grep -q . && echo 1)" "$(head -c 400 "$T/f3/$W" | tail -c 200)"
ok "... and it says the branch carries too many commits of its own (A540 (1), over 5)" "$(grep -q 'WARN (A540): this Lead branch carries 196 commits' <<<"$ctx" && echo 1)" "$ctx"
# freeze 3 again, after its records PR merged (a squash of 190 commits) while 6 newer ones (one a waves rebuild) wait: recut
(cd "$T/seed" && git pull -q origin main); copy f3r 2026-11-28; records f3r 190; c190=$(git -C "$T/f3r" rev-parse HEAD)
records f3r 5 191; setwave "$T/f3r" R1.3 4; git -C "$T/f3r" commit -qam "lead: R1.3 to wave 4, waves.py gen"; git -C "$T/f3r" push -q origin "$c190:refs/heads/f3r-pr" >/dev/null 2>&1
(cd "$T/seed" && git fetch -q origin f3r-pr && git merge -q --squash FETCH_HEAD >/dev/null && git commit -qm "records PR (squash of 190)" && setwave "$T/seed" R1.5 4 && git commit -qam "main: R1.5 to wave 4" && git push -q origin main >/dev/null 2>&1)
ss f3r; gate f3r
ok "FREEZE 3 + merged records PR: the branch is recut as lead/$TODAY from origin/main, 6 commits replayed, 0 behind" "$(at_main f3r && [ "$(git -C "$T/f3r" branch --show-current)" = "lead/$TODAY" ] && [ "$(git -C "$T/f3r" rev-list --count --no-merges origin/main..HEAD)" = 6 ] && grep -q '190 commit(s) taken by the merged records PR on origin/main' <<<"$ctx" && echo 1)" "$ctx"
ok "... waves.md rebuilt in the replay (check passes, both moves), old head kept under refs/lead-sync-backup, no block" "$(wavesok f3r && grep -qx "$(git -C "$T/f3r" rev-parse lead/2026-11-28)" <(git -C "$T/f3r" for-each-ref --format='%(objectname)' refs/lead-sync-backup) && [ -z "$out" ] && echo 1)" "$ctx"
# (A540 (6)) the founder push: a refusal is one trip; the standby's 10-min `lead-watch gap` prints one PUSH line for it
(cd "$T/seed" && git pull -q origin main); copy lm 2026-11-28; records lm 10 300; c10=$(git -C "$T/lm" rev-parse HEAD); git -C "$T/lm" push -q origin "$c10:refs/heads/lm-pr" >/dev/null 2>&1
(cd "$T/lm" && git switch -q -c lane-x && echo lane > lane-x.txt && git add lane-x.txt && git commit -qm "lane work" && git switch -q lead/2026-11-28 && git merge -q --no-ff --no-edit lane-x)
(cd "$T/seed" && git fetch -q origin lm-pr && git merge -q --squash FETCH_HEAD >/dev/null && git commit -qm "records PR lm (squash)" && git push -q origin main >/dev/null 2>&1); ss lm
ok "a lane merged into the Lead branch after its merged records is never dropped: no recut, main merged in, lane work kept" "$(at_main lm && [ "$(git -C "$T/lm" branch --show-current)" = lead/2026-11-28 ] && [ -f "$T/lm/lane-x.txt" ] && echo 1)" "$ctx"
# ---- review on #4497 (Lead 12): revert, same-day recut, replay-conflict restore, failing generated-file rebuild ----
sqpr() {  # $1 copy, $2 commit: that commit squash-merged into main as its "records PR"
  git -C "$T/$1" push -q origin "$2:refs/heads/$1-pr" >/dev/null 2>&1
  (cd "$T/seed" && git pull -q origin main && git fetch -q origin "$1-pr" && git merge -q --squash FETCH_HEAD >/dev/null && git commit -qm "records PR $1 (squash)" && git push -q origin main >/dev/null 2>&1); }
# (R1) a revert of a commit the squash took nets to nothing, yet main still has the change: it is replayed, never dropped
(cd "$T/seed" && git pull -q origin main); copy rv 2026-11-28; records rv 5 400
(cd "$T/rv" && echo x > x.txt && git add x.txt && git commit -qm "add x"); sqpr rv "$(git -C "$T/rv" rev-parse HEAD)"
git -C "$T/rv" revert --no-edit HEAD >/dev/null; records rv 1 410; ss rv
ok "REVIEW (1): a revert hidden by a squash-merged records PR is replayed, so x.txt stays removed (never dropped)" "$(at_main rv && [ ! -e "$T/rv/x.txt" ] && grep -q '2 replayed' <<<"$ctx" && git -C "$T/rv" log --format=%s origin/main..HEAD | grep -q '^Revert "add x"' && echo 1)" "$ctx"
# (R1b, re-review of 192b20b60e) c1 adds line L to STATE, c2 removes it, the records PR squashes both, then main edits
# ANOTHER part of STATE: c1 must not be replayed alone (L would come back); both are already on main, so a clean recut
st_edit() { (cd "$1" && awk -v a="$2" -v b="$3" '{print} $0==a{print b}' "$PRODREL/STATE.md" > s.n && mv s.n "$PRODREL/STATE.md"); }
(cd "$T/seed" && git pull -q origin main && printf '# State\nhead line\n\n\n\n\n\nmid line\n\n\n\n\n\ntail line\n' > "$PRODREL/STATE.md" && git commit -qam "STATE layout" && git push -q origin main >/dev/null 2>&1)
copy lr 2026-11-28; records lr 3 700; st_edit "$T/lr" "tail line" "LINE L"; git -C "$T/lr" commit -qam "c1 adds L"
(cd "$T/lr" && grep -v '^LINE L$' "$PRODREL/STATE.md" > s.n && mv s.n "$PRODREL/STATE.md" && git commit -qam "c2 removes L"); sqpr lr "$(git -C "$T/lr" rev-parse HEAD)"
(cd "$T/seed" && st_edit "$T/seed" "head line" "main's new line" && git commit -qam "main edits STATE elsewhere" && git push -q origin main >/dev/null 2>&1)
records lr 1 710; ss lr
ok "RE-REVIEW (1b): an add-then-remove pair squashed, main edited STATE after: recut, L never comes back, main's line kept, 1 replayed" "$(at_main lr && [ "$(git -C "$T/lr" branch --show-current)" = "lead/$TODAY" ] && ! grep -q '^LINE L$' "$T/lr/$PRODREL/STATE.md" && grep -q "^main's new line$" "$T/lr/$PRODREL/STATE.md" && [ "$(git -C "$T/lr" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (R1c) a line rewritten twice (mid → A → B), both squashed, main edits STATE after: no false keep, so no fallback to merge
(cd "$T/seed" && git pull -q origin main); copy tw 2026-11-28; records tw 2 720
(cd "$T/tw" && sed -i.b 's/^mid line$/mid A/' "$PRODREL/STATE.md" && rm -f "$PRODREL/STATE.md.b" && git commit -qam "mid to A" && sed -i.b 's/^mid A$/mid B/' "$PRODREL/STATE.md" && rm -f "$PRODREL/STATE.md.b" && git commit -qam "mid to B"); sqpr tw "$(git -C "$T/tw" rev-parse HEAD)"
(cd "$T/seed" && st_edit "$T/seed" "tail line" "main's tail note" && git commit -qam "main edits STATE tail" && git push -q origin main >/dev/null 2>&1)
records tw 1 730; ss tw
ok "RE-REVIEW (1c): a line rewritten twice, squashed, main edited STATE after: recut (no merge), STATE holds B and main's note" "$(at_main tw && [ "$(git -C "$T/tw" branch --show-current)" = "lead/$TODAY" ] && grep -q '^mid B$' "$T/tw/$PRODREL/STATE.md" && ! grep -q '^mid A$' "$T/tw/$PRODREL/STATE.md" && grep -q "^main's tail note$" "$T/tw/$PRODREL/STATE.md" && [ "$(git -C "$T/tw" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (X1, review of a32677ed1f) c1 removes "R line", c2 reverts it, both squashed; main then removes "R line" itself: the
# recut must keep main's removal (the PR took the pair, not c1 alone), so R never comes back
(cd "$T/seed" && git pull -q origin main && printf 'R line\n' >> "$PRODREL/STATE.md" && git commit -qam "STATE gets R" && git push -q origin main >/dev/null 2>&1)
copy x1 2026-11-28; records x1 2 740; (cd "$T/x1" && grep -v '^R line$' "$PRODREL/STATE.md" > s.n && mv s.n "$PRODREL/STATE.md" && git commit -qam "c1 removes R" && git revert --no-edit HEAD >/dev/null)
sqpr x1 "$(git -C "$T/x1" rev-parse HEAD)"; (cd "$T/seed" && grep -v '^R line$' "$PRODREL/STATE.md" > s.n && mv s.n "$PRODREL/STATE.md" && git commit -qam "main removes R" && git push -q origin main >/dev/null 2>&1)
records x1 1 750; ss x1
ok "X1: a remove+revert pair squashed, main then removes the line itself: recut, the line stays removed (main's change kept), 1 replayed" "$(at_main x1 && [ "$(git -C "$T/x1" branch --show-current)" = "lead/$TODAY" ] && ! grep -q '^R line$' "$T/x1/$PRODREL/STATE.md" && [ "$(git -C "$T/x1" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (X2) c1 adds notes.md, c2 deletes it, both squashed; main later adds the same notes.md: the recut never deletes main's file
(cd "$T/seed" && git pull -q origin main); copy x2 2026-11-28; records x2 2 760
(cd "$T/x2" && echo n > notes.md && git add notes.md && git commit -qm "c1 adds notes" && git rm -q notes.md && git commit -qm "c2 deletes notes"); sqpr x2 "$(git -C "$T/x2" rev-parse HEAD)"
(cd "$T/seed" && echo n > notes.md && git add notes.md && git commit -qm "main adds notes" && git push -q origin main >/dev/null 2>&1)
records x2 1 770; ss x2
ok "X2: an add+delete pair squashed, main then adds the same file: recut, main's notes.md kept, 1 replayed" "$(at_main x2 && [ "$(git -C "$T/x2" branch --show-current)" = "lead/$TODAY" ] && [ -f "$T/x2/notes.md" ] && [ "$(git -C "$T/x2" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (X3, review of 5fa440f64d) c1 adds "LINE M" to STATE, squashed; main then removes LINE M itself; c2 waits: c1 looks off
# main, yet the recut must still run (a merge would bring LINE M back)
(cd "$T/seed" && git pull -q origin main); copy x3 2026-11-28; (cd "$T/x3" && echo "LINE M" >> "$PRODREL/STATE.md" && echo r > r3.md && git add -A && git commit -qm "c1 adds M")
sqpr x3 "$(git -C "$T/x3" rev-parse HEAD)"; (cd "$T/seed" && grep -v '^LINE M$' "$PRODREL/STATE.md" > s.n && mv s.n "$PRODREL/STATE.md" && git commit -qam "main removes M" && git push -q origin main >/dev/null 2>&1)
records x3 1 780; ss x3
ok "X3: c1 squashed, then main removes c1's line itself: recut anyway, LINE M never comes back, 1 replayed" "$(at_main x3 && [ "$(git -C "$T/x3" branch --show-current)" = "lead/$TODAY" ] && ! grep -q '^LINE M$' "$T/x3/$PRODREL/STATE.md" && [ "$(git -C "$T/x3" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (X4) a records PR that renames a file still recuts (renames are two paths, never one)
(cd "$T/seed" && git pull -q origin main && echo old > ren.md && git add ren.md && git commit -qm "ren.md" && git push -q origin main >/dev/null 2>&1)
copy x4 2026-11-28; (cd "$T/x4" && git mv ren.md ren2.md && git commit -qm "c1 renames"); sqpr x4 "$(git -C "$T/x4" rev-parse HEAD)"; main_moves "main moves after rename"
records x4 1 790; ss x4
ok "X4: a squashed rename recuts (1 replayed, ren2.md kept, ren.md gone)" "$(at_main x4 && [ "$(git -C "$T/x4" branch --show-current)" = "lead/$TODAY" ] && [ -f "$T/x4/ren2.md" ] && [ ! -e "$T/x4/ren.md" ] && [ "$(git -C "$T/x4" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (X5) the records PR merged by a merge commit from a copy of the Lead's commits (not the same SHAs): still recut
(cd "$T/seed" && git pull -q origin main); copy x5 2026-11-28; records x5 3 800
(cd "$T/seed" && git checkout -q -b pr-x5 && for i in 800 801 802; do echo "record $i" > "$PRODREL/rec-x5-$i.md"; done && git add -A && git commit -qm "records PR x5 (one commit)" && git checkout -q main && main_moves "main moves before x5 merge" && git pull -q origin main && git merge -q --no-ff --no-edit pr-x5 && git push -q origin main >/dev/null 2>&1)
records x5 1 810; ss x5
ok "X5: a records PR merged by a merge commit (copied commits) recuts too, 1 replayed" "$(at_main x5 && [ "$(git -C "$T/x5" branch --show-current)" = "lead/$TODAY" ] && [ "$(git -C "$T/x5" rev-list --count --no-merges origin/main..HEAD)" = 1 ] && echo 1)" "$ctx"
# (X6, review of 61d8a7eacb) a conflicted merge-tree is never a match: main edits F.md; the Lead's c1 edits A.md, c2 deletes
# F.md; the records PR squashes c1 only. c2 must not be dropped (F.md would come back): its replay conflicts, so the copy is
# restored and the merge refuses naming F.md
(cd "$T/seed" && git pull -q origin main && echo f > "$PRODREL/F.md" && echo a > "$PRODREL/A.md" && git add -A && git commit -qm "F and A" && git push -q origin main >/dev/null 2>&1)
copy x6 2026-11-28; (cd "$T/seed" && echo "main edit" >> "$PRODREL/F.md" && git commit -qam "main edits F" && git push -q origin main >/dev/null 2>&1)
(cd "$T/x6" && echo "lead edit" >> "$PRODREL/A.md" && git commit -qam "c1 edits A" && git rm -q "$PRODREL/F.md" && git commit -qm "c2 deletes F")
sqpr x6 "$(git -C "$T/x6" rev-parse HEAD~1)"; main_moves "main moves after x6"; old=$(git -C "$T/x6" rev-parse HEAD); ss x6
ok "X6: a modify/delete conflict is never a match: c2 not dropped, copy restored at its old head, refused naming F.md" "$(jq -e '.continue != false and (.systemMessage | test("F.md"))' <<<"$out" >/dev/null && ! grep -q '0 replayed' <<<"$out" && [ "$(git -C "$T/x6" branch --show-current)" = lead/2026-11-28 ] && [ "$(git -C "$T/x6" rev-parse HEAD)" = "$old" ] && [ ! -e "$T/x6/.git/MERGE_HEAD" ] && [ ! -e "$T/x6/.git/CHERRY_PICK_HEAD" ] && echo 1)" "$out"
# (X7) the search cut-off (RECUT_S) says so in one line, and the merge runs
(cd "$T/seed" && git pull -q origin main); copy x7 2026-11-28; records x7 2 820; sqpr x7 "$(git -C "$T/x7" rev-parse HEAD)"; records x7 1 830
out=$(RECUT_S=0 bash "$TOOLS/lead-sync.sh" start "$T/x7"); r=$?
ok "X7: when the recut search hits RECUT_S it prints one line saying so, and merges instead (0 behind)" "$([ $r = 0 ] && [ "$(grep -o 'recut search stopped after 0 s' <<<"$out" | grep -c .)" = 1 ] && at_main x7 && [ "$(git -C "$T/x7" branch --show-current)" = lead/2026-11-28 ] && echo 1)" "exit $r: $out"
# (R2) same-day recut: the copy is on lead/<today>, already pushed: the recut takes a new name, and the next start is stable
(cd "$T/seed" && git pull -q origin main); copy sd "$TODAY"; records sd 8 500; sqpr sd "$(git -C "$T/sd" rev-parse HEAD)"; old=$(git -C "$T/sd" rev-parse HEAD)
records sd 2 510; old=$(git -C "$T/sd" rev-parse HEAD); ss sd; b1=$(git -C "$T/sd" branch --show-current)
ok "REVIEW (2): a same-day recut never reuses lead/$TODAY (pushed): new name lead/$TODAY-r<HHMM>, 2 replayed, old branch untouched" "$(at_main sd && case "$b1" in "lead/$TODAY-r"*) true;; *) false;; esac && [ "$(git -C "$T/sd" rev-parse "lead/$TODAY")" = "$old" ] && [ "$(git -C "$T/sd" rev-list --count --no-merges origin/main..HEAD)" = 2 ] && echo 1)" "$b1 $ctx"
ss sd; ok "... and the next start keeps it (no second recut, no loop)" "$([ "$(git -C "$T/sd" branch --show-current)" = "$b1" ] && [ "$(git -C "$T/sd" for-each-ref --format=x "refs/heads/lead/$TODAY-r*" | grep -c x)" = 1 ] && grep -q "already on origin/main ($b1)" <<<"$ctx" && echo 1)" "$ctx"
# (R3) a replay that conflicts in a record: the recut is undone (old branch at its old head, nothing in progress), then refused
(cd "$T/seed" && git pull -q origin main); copy rc 2026-11-28; records rc 6 600; sqpr rc "$(git -C "$T/rc" rev-parse HEAD)"
(cd "$T/rc" && echo "lead line" >> "$PRODREL/BACKLOG.md" && git add -A && git commit -qm "lead backlog line"); old=$(git -C "$T/rc" rev-parse HEAD)
(cd "$T/seed" && echo "main line" >> "$PRODREL/BACKLOG.md" && git add -A && git commit -qm "main backlog line" && git push -q origin main >/dev/null 2>&1); ss rc
ok "REVIEW (3a): a replay conflict in a record restores the old branch at its old head, leaves nothing in progress, then refuses naming it" "$(jq -e '.continue != false and (.systemMessage | test("BACKLOG.md") and test("recut was tried and undone"))' <<<"$out" >/dev/null && [ "$(git -C "$T/rc" branch --show-current)" = lead/2026-11-28 ] && [ "$(git -C "$T/rc" rev-parse HEAD)" = "$old" ] && [ ! -e "$T/rc/.git/CHERRY_PICK_HEAD" ] && [ ! -e "$T/rc/.git/MERGE_HEAD" ] && ! git -C "$T/rc" rev-parse -q --verify "refs/heads/lead/$TODAY" >/dev/null && echo 1)" "$out"
# (R4) a generated file whose hand-written part conflicts cannot be rebuilt: refused, naming it, nothing in progress
(cd "$T/seed" && git pull -q origin main); copy gf 2026-11-28
(cd "$T/gf" && sed -i.b '1s/.*/# Release 1 waves (lead title)/' "$W" && rm -f "$W.b" && git commit -qam "lead retitles waves")
(cd "$T/seed" && sed -i.b '1s/.*/# Release 1 waves (main title)/' "$W" && rm -f "$W.b" && git commit -qam "main retitles waves" && git push -q origin main >/dev/null 2>&1); ss gf
ok "REVIEW (3b): a generated file that cannot be rebuilt (its hand-written title conflicts) refuses, naming it, nothing in progress" "$(jq -e '.continue != false and (.systemMessage | test("waves.md") and test("could not be rebuilt"))' <<<"$out" >/dev/null && [ ! -e "$T/gf/.git/MERGE_HEAD" ] && echo 1)" "$out"
copy rec 2026-11-28; (cd "$T/rec" && echo "lead row" >> "$PRODREL/DECISIONS.md" && git add -A && git commit -qm "lead row")
(cd "$T/seed" && echo "main row" >> "$PRODREL/DECISIONS.md" && git add -A && git commit -qm "main row" && git push -q origin main >/dev/null 2>&1); ss rec
ok "a conflict in a record (DECISIONS.md) still refuses, naming the file, and leaves no merge in progress" "$(jq -e '.continue != false and (.systemMessage | test("DECISIONS.md"))' <<<"$out" >/dev/null && [ ! -e "$T/rec/.git/MERGE_HEAD" ] && echo 1)" "$out"
mkdir -p "$T/lw"; echo "$NOW" > "$T/lw/last-check"
gapr() { gout=$(LEAD_SYNC_GITDIR="$T/rec/.git" LEAD_WATCH_STATE_DIR="$T/lw" bash "$TOOLS/lead-watch.sh" gap 2>&1); gr=$?; }
mt() { stat -c %Y "$1" 2>/dev/null || stat -f %m "$1"; }
gapr; ok "PUSH (A540 (6)): the next gap check after a trip prints one PUSH line naming the gate and the fix, exit 1" "$([ $gr = 1 ] && [ "$(grep -c '^PUSH: 🔴 Prompt gate tripped' <<<"$gout")" = 1 ] && grep -q 'unstick' <<<"$gout" && echo 1)" "rc=$gr $gout"
gapr; ok "... the same trip is not pushed twice (deduped by the marker's mtime), still an ACT" "$([ $gr = 1 ] && ! grep -q '^PUSH:' <<<"$gout" && grep -q '^ACT   prompt gate on' <<<"$gout" && echo 1)" "rc=$gr $gout"
m1=$(mt "$T/rec/.git/lead-sync-refused"); sleep 1; (cd "$T/rec" && echo "lead row 2" >> "$PRODREL/STATE.md" && git add -A && git commit -qm "another record"); ss rec; gapr
ok "... a new session refusing for the same reason keeps the trip (marker untouched): no second push" "$([ "$(mt "$T/rec/.git/lead-sync-refused")" = "$m1" ] && ! grep -q '^PUSH:' <<<"$gout" && echo 1)" "$gout"
gate rec; ok "... the gate warns on ordinary prompts in that copy (never blocks) and lets the standby's 'run lead-watch gap' through silently" "$(jq -e '(.decision // "") != "block" and (.systemMessage | test("NOT on origin/main"))' <<<"$out" >/dev/null && [ -z "$(jq -n --arg c "$T/rec" '{cwd:$c, prompt:"run lead-watch gap"}' | bash "$TOOLS/lead-sync-gate.sh")" ] && echo 1)" "$out"
touch -t 203001011200 "$T/rec/.git/lead-sync-refused"; gapr
ok "... a new trip (new marker time) is pushed again, once" "$([ "$(grep -c '^PUSH:' <<<"$gout")" = 1 ] && echo 1)" "$gout"
out=$(jq -n --arg c "$T/rec" '{cwd:$c, prompt:"unstick"}' | bash "$TOOLS/lead-sync-gate.sh"); gapr
ok "... after unstick the gap check is quiet again (exit 0, no PUSH, no gate ACT)" "$([ $gr = 0 ] && ! grep -qE '^PUSH:|prompt gate' <<<"$gout" && echo 1)" "rc=$gr $gout"
# ---- SB-1 (founder order 7 Dec, P-214): lead-sync can never freeze the main copy ----
# The 7 Dec 12:19 IST sequence: branch and main both rewrite CURRENT-LEAD.md; a start's merge conflicted and stayed in
# progress (MERGE_HEAD) with a refusal marker; origin/lead/<today> already holds the resolved merge and the copy has no
# commit of its own beyond it; .claude/skills cannot be written (the sandbox). A read-only folder stands in for it (a
# root shell ignores chmod, so there LEAD_SYNC_RO names it instead).
CL="$PRODREL/CURRENT-LEAD.md"; SK=.claude/skills/enforcer
(cd "$T/seed" && git pull -q origin main && mkdir -p "$SK" && echo "skill v1" > "$SK/SKILL.md" \
  && printf '# Current Lead\n\ncurrent_lead: Lead 44 · 7 Dec\n' > "$CL" && git add -A && git commit -qm "base CURRENT-LEAD and a skill" && git push -q origin main >/dev/null 2>&1)
ro() {  # $1 copy: .claude/skills read-only; RO_ENV set when chmod does not bite (a root shell)
  local c=${1:?}; chmod -R a-w "${T:?}/$c/.claude/skills"; RO_ENV=""
  if mktemp "${T:?}/$c/.claude/skills/enforcer/.probe.XXXXXX" >/dev/null 2>&1; then RO_ENV=.claude/skills; fi; }
rw() { local c=${1:?}; chmod -R u+w "${T:?}/$c/.claude/skills"; }
sync_() { out=$(LEAD_SYNC_RO="$RO_ENV" SYNC_FETCH_S=20 bash "$TOOLS/lead-sync.sh" start "$T/$1" 2>&1); r=$?; }
copy inc "$TODAY"
(cd "$T/inc" && printf '# Current Lead\n\ncurrent_lead: Lead 47 · 7 Dec 12:00\n' > "$CL" && git commit -qam "hand-over to Lead 47" && git push -q origin "lead/$TODAY" >/dev/null 2>&1)
(cd "$T/seed" && printf '# Current Lead\n\ncurrent_lead: Lead 45 · 7 Dec 07:45\ncurrent_desk: desk 3\n' > "$CL" && git commit -qam "main: Lead 45 + desk" && git push -q origin main >/dev/null 2>&1)
# origin/lead/<today> gets the resolved merge from another copy (de628ecd79 in the incident)
git clone -q "$T/origin.git" "$T/other" 2>/dev/null; (cd "$T/other" && git checkout -q "lead/$TODAY" && { git merge -q --no-edit origin/main >/dev/null 2>&1 || true; } \
  && printf '# Current Lead\n\ncurrent_lead: Lead 47 · 7 Dec 12:00\ncurrent_desk: desk 3\n' > "$CL" && git add -A && git commit -qm "resolved merge" >/dev/null && git push -q origin "lead/$TODAY" >/dev/null 2>&1)
# the frozen state: a merge of origin/main in progress (conflict in CURRENT-LEAD.md), a refusal marker
(cd "$T/inc" && git fetch -q origin main && { git merge -q --no-edit origin/main >/dev/null 2>&1 || true; })
echo "REFUSED (E1, Lead copy not on main): merging conflicts in a record (CURRENT-LEAD.md)" > "$T/inc/.git/lead-sync-refused"
pre=$([ -e "$T/inc/.git/MERGE_HEAD" ] && echo 1); ro inc; sync_ inc
ok "SB-1: the 7 Dec sequence (merge left in progress, origin/lead holds the resolved merge, .claude/skills read-only): abort, then fast-forward, 0 behind" "$([ "$pre" = 1 ] && [ $r = 0 ] && at_main inc && [ "$(git -C "$T/inc" rev-parse HEAD)" = "$(git -C "$T/inc" rev-parse "origin/lead/$TODAY")" ] && grep -q "fast-forwarded to origin/lead/$TODAY" <<<"$out" && grep -q 'a merge left in progress was aborted first' <<<"$out" && echo 1)" "exit $r: $out"
gate inc
ok "... no MERGE_HEAD, no refusal marker, the prompt gate open, CURRENT-LEAD.md holds Lead 47 and desk 3" "$([ ! -e "$T/inc/.git/MERGE_HEAD" ] && [ ! -e "$T/inc/.git/lead-sync-refused" ] && [ -z "$out" ] && grep -q '^current_lead: Lead 47' "$T/inc/$CL" && grep -q '^current_desk: desk 3' "$T/inc/$CL" && [ -z "$(git -C "$T/inc" status --porcelain --untracked-files=no)" ] && echo 1)" "$out $(git -C "$T/inc" status --short | head -3)"
ok "... the aborted merge's changes are kept as a patch (never lost)" "$(ls "$T/inc/.git/lead-sync-kept/"*left-in-progress.patch >/dev/null 2>&1 && echo 1)" "$(ls "$T/inc/.git/lead-sync-kept" 2>&1)"
rw inc
# CURRENT-LEAD.md ruling with no resolved merge on GitHub: a copy with a record of its own merges main itself
copy cl2 2026-11-28; (cd "$T/cl2" && printf '# Current Lead\n\ncurrent_lead: Lead 48 · 7 Dec 13:00\n' > "$CL" && git commit -qam "hand-over to Lead 48")
(cd "$T/seed" && printf '# Current Lead\n\ncurrent_lead: Lead 46 · 7 Dec 10:00\ncurrent_desk: desk 4\n' > "$CL" && git commit -qam "main: Lead 46 + desk 4" && git push -q origin main >/dev/null 2>&1)
RO_ENV=""; sync_ cl2
ok "SB-1 (c): a CURRENT-LEAD.md conflict takes the Lead branch's line and keeps main's current_desk (branch has none); merged, 0 behind" "$([ $r = 0 ] && at_main cl2 && grep -q '^current_lead: Lead 48' "$T/cl2/$CL" && grep -q '^current_desk: desk 4' "$T/cl2/$CL" && ! grep -q 'Lead 46' "$T/cl2/$CL" && [ ! -e "$T/cl2/.git/MERGE_HEAD" ] && echo 1)" "exit $r: $out"
copy cl3 2026-11-28; (cd "$T/cl3" && printf '# Current Lead\n\ncurrent_lead: Lead 49\ncurrent_desk: desk 9\n' > "$CL" && git commit -qam "hand-over with its own desk")
(cd "$T/seed" && printf '# Current Lead\n\ncurrent_lead: Lead 46b\ncurrent_desk: desk 5\n' > "$CL" && git commit -qam "main: desk 5" && git push -q origin main >/dev/null 2>&1); sync_ cl3
ok "... and when the branch has its own current_desk line, the branch's file is taken whole" "$([ $r = 0 ] && at_main cl3 && grep -q '^current_desk: desk 9' "$T/cl3/$CL" && ! grep -q 'desk 5' "$T/cl3/$CL" && echo 1)" "exit $r: $out"
# a sync that would have to write .claude/skills from a sandboxed shell: nothing starts, the exact command is named
copy sk 2026-11-28; (cd "$T/sk" && echo own > sk-own.txt && git add sk-own.txt && git commit -qm "own record"); head0=$(git -C "$T/sk" rev-parse HEAD)
(cd "$T/seed" && git pull -q origin main && echo "skill v2" > "$SK/SKILL.md" && git commit -qam "main: skill v2" && git push -q origin main >/dev/null 2>&1)
ro sk; sync_ sk
ok "SB-1 (b): a merge that must write .claude/skills from a sandboxed shell refuses before starting: no MERGE_HEAD, HEAD and tree unchanged, the terminal command named" "$([ $r = 1 ] && [ ! -e "$T/sk/.git/MERGE_HEAD" ] && [ "$(git -C "$T/sk" rev-parse HEAD)" = "$head0" ] && [ -z "$(git -C "$T/sk" status --porcelain --untracked-files=no)" ] && grep -q "$SK/SKILL.md" <<<"$out" && grep -q 'in a terminal run: git -C' <<<"$out" && grep -q 'merge --no-edit origin/main' <<<"$out" && echo 1)" "exit $r: $out"
gate sk; ok "... the gate's warning prints that command" "$(jq -e '(.decision // "") != "block" and (.systemMessage | test("merge --no-edit origin/main"))' <<<"$out" >/dev/null && echo 1)" "$out"
rw sk; RO_ENV=""; sync_ sk; gate sk
ok "... run where the path is writable (a terminal, the hook), the same start merges and the gate opens" "$([ $r = 0 ] && at_main sk && [ -z "$out" ] && grep -q 'skill v2' "$T/sk/$SK/SKILL.md" && echo 1)" "exit $r"
# review of 0d800f7 (M1): a single file the sandbox protects (.claude/settings.json, P-387) in a writable folder. Not
# root: the file is chmod 444, so the probe's append-open really fails; root ignores that, so chattr +i (also real),
# and only where neither bites, LEAD_SYNC_RO names the file.
(cd "$T/seed" && git pull -q origin main && mkdir -p .claude && echo '{"v":1}' > .claude/settings.json && git add -A && git commit -qm "settings v1" && git push -q origin main >/dev/null 2>&1)
copy sf 2026-11-28; (cd "$T/sf" && echo own > sf-own.txt && git add sf-own.txt && git commit -qm "own record"); hsf=$(git -C "$T/sf" rev-parse HEAD)
(cd "$T/seed" && echo '{"v":2}' > .claude/settings.json && echo z > z-new.txt && git add -A && git commit -qm "main: settings v2 + z" && git push -q origin main >/dev/null 2>&1)
SF="$T/sf/.claude/settings.json"; chmod 444 "$SF"; RO_ENV=""
( : >> "$SF" ) 2>/dev/null && { chattr +i "$SF" 2>/dev/null; ( : >> "$SF" ) 2>/dev/null && RO_ENV=.claude/settings.json; }; sync_ sf
chattr -i "$SF" 2>/dev/null
ok "M1: a merge that must rewrite one protected file in a writable folder refuses before starting, naming that file and the terminal command; no MERGE_HEAD, HEAD unchanged, nothing left untracked" "$([ $r = 1 ] && grep -q '.claude/settings.json' <<<"$out" && grep -q 'in a terminal run: git -C' <<<"$out" && ! grep -q '()' <<<"$out" && [ ! -e "$T/sf/.git/MERGE_HEAD" ] && [ "$(git -C "$T/sf" rev-parse HEAD)" = "$hsf" ] && [ ! -e "$T/sf/z-new.txt" ] && echo 1)" "exit $r: $out"
chmod 644 "$SF"; RO_ENV=""; sync_ sf
ok "... writable again, the same start merges (0 behind)" "$([ $r = 0 ] && at_main sf && grep -q '"v":2' "$T/sf/.claude/settings.json" && echo 1)" "exit $r: $out"
# fail case: a real records conflict refuses cleanly, no merge is ever started
copy rc2 2026-11-28; (cd "$T/rc2" && echo "lead state line" >> "$PRODREL/STATE.md" && git commit -qam "lead state"); h=$(git -C "$T/rc2" rev-parse HEAD)
(cd "$T/seed" && echo "main state line" >> "$PRODREL/STATE.md" && git commit -qam "main state" && git push -q origin main >/dev/null 2>&1); sync_ rc2
ok "SB-1 fail case: a records conflict (STATE.md) refuses naming it, no MERGE_HEAD, HEAD unchanged, the marker written" "$([ $r = 1 ] && grep -q 'STATE.md' <<<"$out" && grep -q 'no merge in progress' <<<"$out" && [ ! -e "$T/rc2/.git/MERGE_HEAD" ] && [ "$(git -C "$T/rc2" rev-parse HEAD)" = "$h" ] && [ -s "$T/rc2/.git/lead-sync-refused" ] && echo 1)" "exit $r: $out"
sync_ rc2; ok "... the next start says the same (never \"could not be stashed\"), still no MERGE_HEAD" "$([ $r = 1 ] && ! grep -q 'could not be stashed' <<<"$out" && grep -q 'STATE.md' <<<"$out" && [ ! -e "$T/rc2/.git/MERGE_HEAD" ] && echo 1)" "exit $r: $out"
# lead-watch's auto mode: a conflict is an ACT before any merge starts
mv -f "$T/rc2/.git/lead-sync-refused" "$T/rc2/.git/lead-sync-refused.old"; out=$(bash "$TOOLS/lead-sync.sh" auto "$T/rc2"); r=$?
ok "SB-1: auto mode (lead-watch) never starts a conflicting merge: ACT, no MERGE_HEAD, no marker" "$([ $r = 1 ] && grep -q '^ACT' <<<"$out" && [ ! -e "$T/rc2/.git/MERGE_HEAD" ] && [ ! -e "$T/rc2/.git/lead-sync-refused" ] && echo 1)" "$out"
# rule SB-1 in the gate (PreToolUse, Bash): sandboxed git merge/abort/reset --hard/checkout refused in the main copy only
pt() { out=$(jq -n --arg c "$T/$1" --arg k "$2" --argjson u "${3:-false}" '{hook_event_name:"PreToolUse", tool_name:"Bash", cwd:$c, tool_input:{command:$k, dangerouslyDisableSandbox:$u}}' | bash "$TOOLS/lead-sync-gate.sh"); }
den=1; for k in "git rebase origin/main" "git cherry-pick abc123" "git stash pop" "git merge origin/main" "cd x && git merge --abort" "git -C . reset --hard origin/main" "git checkout lead/x" "git pull" "git checkout HEAD -- .claude/skills/enforcer/SKILL.md" "git status; git switch main"; do
  pt inc "$k"; jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | test("SB-1"))' <<<"$out" >/dev/null || { den=0; echo "  not denied: $k"; }; done
ok "SB-1 gate: in the main copy a sandboxed git rebase, cherry-pick, stash pop, merge, merge --abort, reset --hard, pull, checkout/switch of a branch or of .claude paths is denied" "$den" ""
alw=1; for k in "git merge-base HEAD origin/main" "git merge-tree --write-tree HEAD origin/main" "git reset --mixed HEAD" "git checkout HEAD -- $CL" "bash $PRODREL/tools/lead-sync.sh start" "git status"; do
  pt inc "$k"; [ -z "$out" ] || { alw=0; echo "  denied: $k"; }; done
pt inc "git merge origin/main" true; [ -z "$out" ] || alw=0
ok "... merge-base, merge-tree, reset --mixed, checkout of named paths outside .claude, lead-sync.sh itself, and an unsandboxed merge pass" "$alw" "$out"
git clone -q "$T/origin.git" "$T/lanecp" 2>/dev/null; git -C "$T/lanecp" checkout -q -b screens/x; pt lanecp "git merge origin/main"
ok "... and a lane copy is never refused by it" "$([ -z "$out" ] && echo 1)" "$out"
# ---- LS-H (Lead 55's ruling, 8 Dec; 02:24 IST: two overlapping starts left the recut to lead/2026-12-08 half-done) ----
RG=$(command -v git); mkdir -p "$T/hb"
(cd "$T/seed" && git pull -q origin main 2>/dev/null; true)
# (a) single flight: a held lock makes a second start wait, then step aside; a stale one is taken over
copy lk 2026-11-28; main_moves "main moves for lk"; h=$(git -C "$T/lk" rev-parse HEAD); mkdir "$T/lk/.git/lead-sync.lock"
out=$(LOCK_WAIT_S=2 bash "$TOOLS/lead-sync.sh" start "$T/lk" 2>&1); r=$?
ok "LS-H (a): a start while another holds the lock waits LOCK_WAIT_S, then says 'another lead-sync is running', exit 75, nothing changed, no marker" "$([ $r = 75 ] && grep -q 'another lead-sync is running' <<<"$out" && [ "$(git -C "$T/lk" rev-parse HEAD)" = "$h" ] && [ ! -e "$T/lk/.git/lead-sync-refused" ] && [ -d "$T/lk/.git/lead-sync.lock" ] && echo 1)" "exit $r: $out"
touch -t 202001010000 "$T/lk/.git/lead-sync.lock"; out=$(LOCK_WAIT_S=2 bash "$TOOLS/lead-sync.sh" start "$T/lk" 2>&1); r=$?
ok "... a lock older than LOCK_STALE_S (a killed run's) is taken over: the start runs, 0 behind, the lock is gone after" "$([ $r = 0 ] && at_main lk && [ ! -e "$T/lk/.git/lead-sync.lock" ] && echo 1)" "exit $r: $out"
# (f1) two starts across a date change, really overlapping: A at 23:59 IST 29 Nov (its fetch slowed to 3 s), B at 00:01 IST 30 Nov
printf '#!/bin/sh\ncase " $* " in *" fetch "*) sleep 3;; esac\nexec "%s" "$@"\n' "$RG" > "$T/hb/git"; chmod +x "$T/hb/git"
copy dt 2026-11-28; main_moves "main moves for dt"
NA=$(( NOW + 10*3600 + 29*60 )); NB=$(( NA + 120 ))   # 08:00Z + 10:29 = 18:29Z = 23:59 IST; +2 min = 00:01 IST next day
(NOW=$NA PATH="$T/hb:$PATH" bash "$TOOLS/lead-sync.sh" start "$T/dt" > "$T/dtA" 2>&1; echo $? > "$T/dtA.rc") &
sleep 1; NOW=$NB bash "$TOOLS/lead-sync.sh" start "$T/dt" > "$T/dtB" 2>&1; echo $? > "$T/dtB.rc"; wait
ok "LS-H (f): two overlapping starts across a date change run one after the other: both exit 0, A recuts to lead/2026-11-29, B waits for it and finds the copy already on main (no second recut)" "$([ "$(cat "$T/dtA.rc")" = 0 ] && [ "$(cat "$T/dtB.rc")" = 0 ] && grep -q '→ lead/2026-11-29' "$T/dtA" && grep -q 'already on origin/main (lead/2026-11-29)' "$T/dtB" && ! grep -q 'another lead-sync' "$T/dtB" && echo 1)" "A: $(cat "$T/dtA.rc") $(cat "$T/dtA") | B: $(cat "$T/dtB.rc") $(cat "$T/dtB")"
ok "... the copy ends whole: HEAD on lead/2026-11-29 at origin/main, clean, no marker, no lock, no HEAD.lock" "$([ "$(git -C "$T/dt" symbolic-ref -q HEAD)" = refs/heads/lead/2026-11-29 ] && at_main dt && [ -z "$(git -C "$T/dt" status --porcelain --untracked-files=no)" ] && [ ! -e "$T/dt/.git/lead-sync-refused" ] && [ ! -e "$T/dt/.git/lead-sync.lock" ] && [ ! -e "$T/dt/.git/HEAD.lock" ] && echo 1)" "$(git -C "$T/dt" status -sb | head -3)"
# (b) the switch fails after making the branch (the 02:24 IST shape: HEAD.lock held): HEAD is pointed at it and the recut finishes
mkdir -p "$T/sw1" "$T/sw2"
printf '#!/bin/sh\ncase " $* " in *" switch -q -C "*) d=$2; o=$("%s" -C "$d" symbolic-ref HEAD); "%s" "$@" || exit $?; "%s" -C "$d" symbolic-ref HEAD "$o"; echo "fatal: Unable to create %s/HEAD.lock: File exists." >&2; exit 128;; esac\nexec "%s" "$@"\n' "$RG" "$RG" "$RG" '$d/.git' "$RG" > "$T/sw1/git"; chmod +x "$T/sw1/git"
copy hf 2026-11-28; main_moves "main moves for hf"
out=$(PATH="$T/sw1:$PATH" bash "$TOOLS/lead-sync.sh" start "$T/hf" 2>&1); r=$?
ok "LS-H (b): git switch failing after it made the branch and wrote main's tree: HEAD is pointed at lead/$TODAY, the recut finishes, git's error is in the line" "$([ $r = 0 ] && [ "$(git -C "$T/hf" symbolic-ref -q HEAD)" = "refs/heads/lead/$TODAY" ] && at_main hf && [ -z "$(git -C "$T/hf" status --porcelain --untracked-files=no)" ] && grep -q 'HEAD pointed at it' <<<"$out" && grep -q 'HEAD.lock: File exists' <<<"$out" && [ ! -e "$T/hf/.git/lead-sync-refused" ] && echo 1)" "exit $r: $out"
# (b) the switch fails with only the branch made (index and tree not main's): the old branch is put back, the branch removed, git's error named
printf '#!/bin/sh\ncase " $* " in *" switch -q -C "*) d=$2; for a; do p2=$p1; p1=$a; done; "%s" -C "$d" branch -f "$p2" "$p1"; echo "fatal: simulated: index could not be written" >&2; exit 128;; esac\nexec "%s" "$@"\n' "$RG" "$RG" > "$T/sw2/git"; chmod +x "$T/sw2/git"
copy hg 2026-11-28; main_moves "main moves for hg"; h=$(git -C "$T/hg" rev-parse HEAD)
out=$(PATH="$T/sw2:$PATH" bash "$TOOLS/lead-sync.sh" start "$T/hg" 2>&1); r=$?
ok "... a switch that fails before main's tree is in: the copy is put back on lead/2026-11-28 at its old head, clean, lead/$TODAY removed, the REFUSED line carries git's own error" "$([ $r = 1 ] && [ "$(git -C "$T/hg" symbolic-ref -q HEAD)" = refs/heads/lead/2026-11-28 ] && [ "$(git -C "$T/hg" rev-parse HEAD)" = "$h" ] && [ -z "$(git -C "$T/hg" status --porcelain --untracked-files=no)" ] && ! git -C "$T/hg" rev-parse -q --verify "refs/heads/lead/$TODAY" >/dev/null && grep -q '^REFUSED.*simulated: index could not be written.*back on lead/2026-11-28 as it was' <<<"$out" && [ -s "$T/hg/.git/lead-sync-refused" ] && echo 1)" "exit $r: $out"
# (c) the gate's bounded retry: a marker whose cause is gone is lifted by the gate's own start, the prompt passes
copy gr 2026-11-28; main_moves "main moves for gr"; git -C "$T/gr" fetch -q origin main; echo "REFUSED (E1, Lead copy not on main): an old cause" > "$T/gr/.git/lead-sync-refused"; gate gr
ok "LS-H (c): with the marker on, the gate runs one lead-sync start first; it succeeds, the marker goes, the prompt passes with a 're-synced' note" "$((jq -e '(.decision // "") != "block" and (.systemMessage | test("re-synced"))' <<<"$out" >/dev/null) && at_main gr && [ ! -e "$T/gr/.git/lead-sync-refused" ] && echo 1)" "$out"
printf '#!/bin/sh\ncase " $* " in *" fetch "*) sleep 30;; esac\nexec "%s" "$@"\n' "$RG" > "$T/hb/git"
copy gb 2026-11-28; main_moves "main moves for gb"; git -C "$T/gb" fetch -q origin main; echo "REFUSED (E1, Lead copy not on main): stuck" > "$T/gb/.git/lead-sync-refused"
t0=$(date +%s); out=$(jq -n --arg c "$T/gb" '{hook_event_name:"UserPromptSubmit", cwd:$c, prompt:"hello"}' | GATE_SYNC_S=4 PATH="$T/hb:$PATH" bash "$TOOLS/lead-sync-gate.sh"); el=$(( $(date +%s) - t0 ))
ok "... the retry is bounded (GATE_SYNC_S=4 against a 30 s fetch): the gate answers in under 10 s, never blocks, warns, no lock left" "$([ "$el" -lt 10 ] && (jq -e '(.decision // "") != "block" and (.systemMessage | test("NOT on origin/main"))' <<<"$out" >/dev/null) && [ ! -e "$T/gb/.git/lead-sync.lock" ] && echo 1)" "${el}s: $out"
t0=$(date +%s); gate gb; el=$(( $(date +%s) - t0 ))
ok "... and within GATE_RETRY_S the next prompt does not retry (no 20 s on every prompt): fast, warns 'not retried'" "$([ "$el" -lt 5 ] && grep -q 'not retried' <<<"$(jq -r .hookSpecificOutput.additionalContext <<<"$out")" && echo 1)" "${el}s: $out"
# (d) the stop moves to commit/push/PR: denied in the main copy while the marker stands and it is behind, sandboxed or not
copy ps 2026-11-28; (cd "$T/ps" && echo "ps line" >> "$PRODREL/STATE.md" && git commit -qam "ps state")
(cd "$T/seed" && echo "main ps line" >> "$PRODREL/STATE.md" && git commit -qam "main ps state" && git push -q origin main >/dev/null 2>&1)
bash "$TOOLS/lead-sync.sh" start "$T/ps" >/dev/null 2>&1
den=1; for k in "git commit -qm x" "git -C . push origin HEAD" "cd x && git push" "gh pr create --fill" "bash $PRODREL/tools/gh.sh pr create --title t" "bash $PRODREL/tools/lead-pr.sh"; do
  for u in false true; do pt ps "$k" "$u"; jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | test("LS-H d"))' <<<"$out" >/dev/null 2>&1 || { den=0; echo "  not denied ($u): $k"; }; done; done
ok "LS-H (d): with the marker on and the copy behind, git commit, git push, gh pr create, gh.sh pr create and lead-pr.sh are denied in the main copy (sandboxed or not)" "$([ -s "$T/ps/.git/lead-sync-refused" ] && echo $den)" "$out"
alw=1; for k in "git status" "git log -1" "gh pr view 1" "bash $PRODREL/tools/lead-sync.sh start"; do pt ps "$k"; [ -z "$out" ] || { alw=0; echo "  denied: $k"; }; done
pt clean "git commit -qm x"; [ -z "$out" ] || alw=0
git clone -q "$T/origin.git" "$T/lanecp2" 2>/dev/null; git -C "$T/lanecp2" checkout -q -b screens/y; echo "REFUSED x" > "$T/lanecp2/.git/lead-sync-refused"; pt lanecp2 "git push"; [ -z "$out" ] || alw=0
ok "... reads pass, a Lead copy on main commits freely, and a lane copy is never refused by it" "$alw" "$out"
# (e) the standby's lead-watch gap fast-forwards a clean copy with nothing of its own, else only reports
gapx() { gout=$(LEAD_SYNC_GITDIR="$T/$1/.git" LEAD_WATCH_STATE_DIR="$T/lw" bash "$TOOLS/lead-watch.sh" gap 2>&1); gr=$?; }
copy gp 2026-11-28; main_moves "main moves for gp"; git -C "$T/gp" fetch -q origin main; echo "REFUSED (E1, Lead copy not on main): x" > "$T/gp/.git/lead-sync-refused"; echo "$NOW" > "$T/lw/last-check"
gapx gp; ok "LS-H (e): lead-watch gap fast-forwards a clean copy with no commit of its own to its local origin/main and clears the marker (no PUSH)" "$(grep -q '^copy   fast-forwarded 1 commit' <<<"$gout" && at_main gp && [ ! -e "$T/gp/.git/lead-sync-refused" ] && ! grep -q '^PUSH:' <<<"$gout" && echo 1)" "rc=$gr $gout"
copy gq 2026-11-28; main_moves "main moves for gq"; git -C "$T/gq" fetch -q origin main; echo "dirty" >> "$T/gq/log.txt"; h=$(git -C "$T/gq" rev-parse HEAD); echo "REFUSED (E1, Lead copy not on main): y" > "$T/gq/.git/lead-sync-refused"
gapx gq; ok "... a dirty copy is only reported (ACT, nothing changed: HEAD, the edit and the marker stay)" "$(grep -q '^ACT   Mac copy not changed (LS-H e): tracked files are changed' <<<"$gout" && [ "$(git -C "$T/gq" rev-parse HEAD)" = "$h" ] && grep -q dirty "$T/gq/log.txt" && [ -s "$T/gq/.git/lead-sync-refused" ] && echo 1)" "$gout"
gapx ps; ok "... and so is a copy with commits of its own (no merge, no change)" "$(grep -q "^ACT   Mac copy not changed (LS-H e): HEAD has 1 commit" <<<"$gout" && [ ! -e "$T/ps/.git/MERGE_HEAD" ] && echo 1)" "$gout"
# stashes: at most 10 lead-sync stashes; older ones archived as patches before they are dropped
copy st 2026-11-28; for i in $(seq 1 11); do echo "old $i" >> "$T/st/log.txt"; git -C "$T/st" stash push -q -m "lead-sync old $i"; done
echo "other" >> "$T/st/log.txt"; git -C "$T/st" stash push -q -m "not ours"; echo "new edit" >> "$T/st/log.txt"; main_moves "main moves for st"
out=$(bash "$TOOLS/lead-sync.sh" start "$T/st" 2>&1); r=$?
ok "LS-H stashes: 12 lead-sync stashes become 10 (the 2 oldest archived as patches holding their diff, then dropped); other stashes untouched" "$([ $r = 0 ] && [ "$(git -C "$T/st" stash list | grep -c ': lead-sync ')" = 10 ] && git -C "$T/st" stash list | grep -q 'not ours' && [ "$(ls "$T/st/.git/lead-sync-stash-archive" | grep -c 'patch$')" = 2 ] && cat "$T/st/.git/lead-sync-stash-archive"/*.patch | grep -q '^+old 1' && cat "$T/st/.git/lead-sync-stash-archive"/*.patch | grep -q '^# stash: .*lead-sync old 2' && ! git -C "$T/st" stash list | grep -qE 'lead-sync old (1|2)$' && echo 1)" "exit $r: $out | $(git -C "$T/st" stash list | head -14)"
finish
