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
printf 'current_lead: local_1ead0000-0000-4000-8000-000000000001 Lead 7 · test\n' > "$PRODREL/CURRENT-LEAD.md"; LEADSID=1ead0000-0000-4000-8000-000000000001
git add -A; git commit -qm base; git push -q origin main
copy() {  # $1 name, $2 branch: a Lead copy on lead/$2 at main's tip, pushed
  git clone -q "$T/origin.git" "$T/$1" 2>/dev/null; git -C "$T/$1" checkout -q -b "lead/$2" origin/main
  git -C "$T/$1" push -q -u origin "lead/$2" >/dev/null 2>&1; }
main_moves() { (cd "$T/seed" && echo "$1" >> log.txt && git commit -qam "$1" && git push -q origin main >/dev/null 2>&1); }
ss() {  # session-start in copy $1 → $out (the JSON), $ctx (its context)
  out=$(cd "$T/$1" && jq -n --arg c "$T/$1" --arg s "${2-$LEADSID}" '{cwd:$c, session_id:$s}' | bash "$PRODREL/tools/session-start.sh" 2>&1)
  ctx=$(jq -r '.hookSpecificOutput.additionalContext // empty' <<<"$out" 2>/dev/null); }
at_main() { [ "$(git -C "$T/$1" rev-list --count HEAD..origin/main)" = 0 ] && git -C "$T/$1" merge-base --is-ancestor origin/main HEAD; }
copy clean 2026-11-28; copy dirty 2026-11-28; copy own 2026-11-28; copy clash 2026-11-28; copy nofetch 2026-11-28
main_moves "main moves one"
# (1) one commit behind, clean: moved onto origin/main at start, as lead/<today>
ss clean
ok "a clean Lead copy one commit behind is moved onto origin/main at session start (lead/$TODAY)" "$(at_main clean && [ "$(git -C "$T/clean" branch --show-current)" = "lead/$TODAY" ] && grep -q "^Lead copy on origin/main (E1): recut lead/2026-11-28 → lead/$TODAY" <<<"$ctx" && echo 1)" "$ctx"
ok "... the session goes on (no continue: false), upstream origin/lead/$TODAY" "$(jq -e '.continue != false' <<<"$out" >/dev/null && [ "$(git -C "$T/clean" config "branch.lead/$TODAY.merge")" = "refs/heads/lead/$TODAY" ] && echo 1)" "$out"
# (2) dirty: stashed by name, then moved
echo "an edit" >> "$T/dirty/log.txt"; ss dirty
ok "a dirty Lead copy is stashed by a named stash, then moved onto origin/main" "$(at_main dirty && git -C "$T/dirty" stash list | grep -q "lead-sync $TODAY .* IST lead/2026-11-28" && grep -q 'changed files stashed as "lead-sync' <<<"$ctx" && echo 1)" "$ctx"
ok "... and the stash holds the edit (never lost)" "$(git -C "$T/dirty" stash show -p 'stash@{0}' | grep -q '^+an edit' && echo 1)" "$(git -C "$T/dirty" stash list)"
# (3) own commits: main merged in, the commit kept (never a rebase or reset)
(cd "$T/own" && echo own > own.txt && git add own.txt && git commit -qm "a record of its own"); ss own
ok "a Lead copy with a commit of its own: origin/main merged in, the commit kept, 0 behind" "$(at_main own && git -C "$T/own" log --format=%s | grep -q 'a record of its own' && [ "$(git -C "$T/own" branch --show-current)" = lead/2026-11-28 ] && echo 1)" "$ctx"
# (4) a failing recut stops the start: a conflicting own commit
(cd "$T/clash" && echo "its own line" >> log.txt && git commit -qam "conflicting record"); ss clash
ok "a failing recut (merge conflict) stops the session: continue false, the reason named" "$(jq -e '.continue == false and (.stopReason | test("conflicts"))' <<<"$out" >/dev/null && echo 1)" "$out"
ok "... the copy is left as it was: no merge in progress, its commit kept" "$([ ! -e "$T/clash/.git/MERGE_HEAD" ] && git -C "$T/clash" log -1 --format=%s | grep -q 'conflicting record' && echo 1)" "$(git -C "$T/clash" status --short | head -3)"
gate() { out=$(jq -n --arg c "$T/$1" --arg p "${2:-hello}" '{hook_event_name:"UserPromptSubmit", cwd:$c, prompt:$p}' | bash "$TOOLS/lead-sync-gate.sh"); }
gate clash; ok "A530: the first prompt after a trip gets through once, only to push the founder and try the sync (no block)" "$(jq -e '(.decision // "") != "block" and (.hookSpecificOutput.additionalContext | test("PushNotification") and test("Do NOT do the task") and test("conflicts"))' <<<"$out" >/dev/null && [ -e "$T/clash/.git/lead-sync-pushed" ] && echo 1)" "$out"
gate clash; ok "the start is really stopped: every later prompt in that copy is blocked (lead-sync-gate.sh), naming the conflict" "$(jq -e '.decision == "block" and (.reason | test("Rule E1") and test("conflicts") and test("unstick"))' <<<"$out" >/dev/null && echo 1)" "$out"
gate clash "Unstick please"; ok "A530: a prompt starting 'unstick' always gets through, with the reason and the sync command" "$(jq -e '(.decision // "") != "block" and (.hookSpecificOutput.additionalContext | test("Unstick only") and test("lead-sync.sh start") and test("conflicts"))' <<<"$out" >/dev/null && echo 1)" "$out"
gate clash "please unstick"; ok "... but 'unstick' later in a prompt is not the pass (still blocked)" "$(jq -e '.decision == "block"' <<<"$out" >/dev/null && echo 1)" "$out"
gate clash "please refactor X
unstick"; ok "... nor 'unstick' at the start of a later line (first line only, review r1)" "$(jq -e '.decision == "block"' <<<"$out" >/dev/null && echo 1)" "$out"
sleep 1; echo "REFUSED (E1, Lead copy not on main): refused again" > "$T/clash/.git/lead-sync-refused"; gate clash
ok "... a sync that refuses again never re-arms the one-time pass: still blocked (review r1)" "$(jq -e '.decision == "block"' <<<"$out" >/dev/null && echo 1)" "$out"
gate clean; ok "... a copy that synced is never blocked" "$([ -z "$out" ] && echo 1)" "$out"
(cd "$T/clash" && git reset -q --hard origin/main); out=$(bash "$TOOLS/lead-sync.sh" start "$T/clash"); gate clash
ok "... a later sync that succeeds lifts the block (the marker is removed)" "$([ -z "$out" ] || true; [ ! -e "$T/clash/.git/lead-sync-refused" ] && [ -z "$(jq -n --arg c "$T/clash" '{cwd:$c}' | bash "$TOOLS/lead-sync-gate.sh")" ] && echo 1)" "$(ls "$T/clash/.git" | grep lead-sync)"
# (5) origin unreachable: tmp_pack files deleted, the start refused
touch "$T/nofetch/.git/objects/pack/tmp_pack_aaaa" "$T/nofetch/.git/objects/pack/tmp_pack_bbbb"
git -C "$T/nofetch" remote set-url origin "$T/gone.git"; ss nofetch
ok "an unreachable origin stops the session, naming the fetch" "$(jq -e '.continue == false and (.stopReason | test("could not be fetched"))' <<<"$out" >/dev/null && echo 1)" "$out"
ok "... and the tmp_pack files a failed fetch leaves are deleted (2 named)" "$([ -z "$(ls "$T/nofetch/.git/objects/pack" | grep tmp_pack)" ] && jq -e '.stopReason | test("2 tmp_pack file")' <<<"$out" >/dev/null && echo 1)" "$(ls "$T/nofetch/.git/objects/pack")"
gate nofetch; gate nofetch; ok "... and its prompts are blocked until it syncs" "$(jq -e '.decision == "block" and (.reason | test("could not be fetched"))' <<<"$out" >/dev/null && echo 1)" "$out"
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
for b in git date find wc tr cat head rm mkdir sed; do ln -sf "$(PATH=/usr/local/bin:/usr/bin:/bin command -v $b)" "$T/nt/$b"; done
BASHBIN=$(command -v bash); out=$(PATH="$T/nt" "$BASHBIN" "$TOOLS/lead-sync.sh" start "$T/notime"); r=$?
ok "with neither timeout nor gtimeout on PATH the sync still moves the copy onto main (review: the Mac has gtimeout only)" "$([ $r = 0 ] && at_main notime && echo 1)" "exit $r: $out"
# a builder copy whose upstream branch was deleted on GitHub: origin/main is still fetched, no false "could not be reached"
git clone -q "$T/origin.git" "$T/orphan" 2>/dev/null; (cd "$T/orphan" && git checkout -q -b claude/gone-lane-x origin/main && git push -q -u origin claude/gone-lane-x >/dev/null 2>&1 && git push -q origin --delete claude/gone-lane-x >/dev/null 2>&1)
main_moves "main moves five"; ss orphan
ok "a lane copy whose upstream was deleted on GitHub still fetches main (no false 'could not be reached')" "$(! grep -q 'could not be reached' <<<"$ctx" && [ "$(git -C "$T/orphan" rev-parse origin/main)" = "$(git -C "$T/seed" rev-parse HEAD)" ] && echo 1)" "$ctx"
# A530 / P-882 item 2 (the 30 Nov 21:13-23:40 IST block)
copy left 2026-11-28; copy diff 2026-11-28; copy set 2026-11-28; copy rec 2026-11-28
(cd "$T/seed" && mkdir -p tools2 .claude && printf 'same\n' > tools2/a.sh && printf 'same b\n' > tools2/b.sh && printf '{"a":1}\n' > .claude/settings.json && git add -A && git commit -qm "main adds tools2 and settings" && git push -q origin main >/dev/null 2>&1)
mkdir -p "$T/left/tools2"; printf 'same\n' > "$T/left/tools2/a.sh"; printf 'same b\n' > "$T/left/tools2/b.sh"; ss left
ok "A530 (a): untracked files identical to main's no longer stop the sync: moved aside, copy on main" "$(at_main left && [ -n "$(find "$T/left/.git/lead-sync-aside" -path '*tools2/a.sh' 2>/dev/null)" ] && grep -q '2 untracked file(s) identical to main' <<<"$ctx" && echo 1)" "$ctx"
mkdir -p "$T/diff/tools2"; printf 'MINE, not main\n' > "$T/diff/tools2/a.sh"; ss diff
ok "A530 (a): an untracked file that differs from main's is never moved or lost: the start is refused" "$(jq -e '.continue == false' <<<"$out" >/dev/null && grep -q 'MINE' "$T/diff/tools2/a.sh" && echo 1)" "$out"
(cd "$T/set" && mkdir -p .claude && printf '{"a":"lane"}\n' > .claude/settings.json && echo s > set.txt && git add -A && git commit -qm "own settings edit and a record")
(cd "$T/seed" && printf '{"a":2}\n' > .claude/settings.json && git commit -qam "main changes settings" && git push -q origin main >/dev/null 2>&1); ss set
ok "A530 (b): a merge conflict on .claude/settings.json takes main's copy; its own record kept, 0 behind" "$(at_main set && [ "$(git -C "$T/set" show HEAD:.claude/settings.json)" = '{"a":2}' ] && git -C "$T/set" log --format=%s | grep -q 'own settings edit' && grep -q "took main's copy" <<<"$ctx" && echo 1)" "$ctx"
(cd "$T/rec" && echo r > rec.txt && git add rec.txt && git commit -qm "records" && git push -q >/dev/null 2>&1)
(cd "$T/seed" && git pull -q origin main >/dev/null 2>&1; echo r > rec.txt && git add rec.txt && git commit -qm "records (squash-merged PR)" && git push -q origin main >/dev/null 2>&1); ss rec
ok "A530 (c): a Lead branch whose records PR merged (its tree equals main's) is recut onto lead/$TODAY at main" "$(at_main rec && [ "$(git -C "$T/rec" branch --show-current)" = "lead/$TODAY" ] && [ "$(git -C "$T/rec" rev-parse HEAD)" = "$(git -C "$T/rec" rev-parse origin/main)" ] && git -C "$T/rec" rev-parse -q --verify refs/heads/lead/2026-11-28 >/dev/null && echo 1)" "$ctx"
copy tday 2026-11-28; (cd "$T/tday" && echo t > tday.txt && git add tday.txt && git commit -qm "tday record" && git branch -q "lead/$TODAY" origin/main && git switch -q "lead/$TODAY" && echo keep > today.txt && git add today.txt && git commit -qm "today's own record" && git switch -q lead/2026-11-28)
(cd "$T/seed" && git pull -q origin main >/dev/null 2>&1; echo t > tday.txt && git add tday.txt && git commit -qm "tday (squash-merged PR)" && git push -q origin main >/dev/null 2>&1)
keep=$(git -C "$T/tday" rev-parse "lead/$TODAY"); ss tday
ok "A530 (c), review r1: the recut never resets an existing lead/$TODAY that holds its own commit" "$([ -n "$keep" ] && git -C "$T/tday" log -1 --format=%s "$keep" | grep -q "today's own record" && git -C "$T/tday" merge-base --is-ancestor "$keep" "lead/$TODAY" && echo 1)" "$ctx"
copy old 2026-11-28; ss old
ok "A530 (c): a lead/<older day> already at main with no commit of its own is recut onto lead/$TODAY" "$([ "$(git -C "$T/old" branch --show-current)" = "lead/$TODAY" ] && at_main old && echo 1)" "$ctx"
# P-885 / A533 (B): only the session on the current_lead line syncs; any other session in the Lead's folder never stashes
copy other 2026-11-28; main_moves "main moves for P-885"; echo "unsaved record" >> "$T/other/log.txt"
ss other "9e9e9e9e-0000-4000-8000-00000000e9e9"
ok "P-885: a session that is not the current Lead (the Enforcer, the desk, a standby) skips the sync: nothing stashed, branch kept" "$(grep -q 'unsaved record' "$T/other/log.txt" && [ -z "$(git -C "$T/other" stash list)" ] && [ "$(git -C "$T/other" branch --show-current)" = lead/2026-11-28 ] && [ ! -e "$T/other/.git/lead-sync-refused" ] && grep -q 'lead-sync skipped (P-885)' <<<"$out" && echo 1)" "$out"
ss other ""
ok "P-885: a start with no session id skips too (fails safe: never stashes)" "$(grep -q 'unsaved record' "$T/other/log.txt" && [ -z "$(git -C "$T/other" stash list)" ] && grep -q 'lead-sync skipped (P-885)' <<<"$out" && echo 1)" "$out"
ss other "local_$LEADSID"
ok "P-885: the session on the current_lead line (with or without local_) syncs as before" "$(at_main other && git -C "$T/other" stash list | grep -q 'lead-sync' && echo 1)" "$out"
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
ok "E2: lead-watch.sh runs it every check and counts its ACT (step 1c5)" "$(grep -qF 'lsb=$(bash "$TOOLS/lead-sync.sh" behind "$TOOLS" 2>&1); echo "$lsb"; act=$((act + $(grep -c '"'"'^ACT'"'"' <<<"$lsb")))' "$TOOLS/lead-watch.sh" && echo 1)" "step 1c5"
ok "E1: session-start fetches main and its own upstream only, never every branch" "$(grep -q 'git fetch -q origin main 2>/dev/null; then' "$TOOLS/session-start.sh" && grep -q 'git fetch -q origin "$up" 2>/dev/null; true; }' "$TOOLS/session-start.sh" && ! grep -qE 'git fetch -q origin 2>' "$TOOLS/session-start.sh" && echo 1)" "session-start.sh"
finish
