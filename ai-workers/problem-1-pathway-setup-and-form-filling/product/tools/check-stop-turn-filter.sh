#!/usr/bin/env bash
# A572 (founder, 2 Dec): stop-turn-filter.py (founder turns held up only for the reply's wording; other turns block on
# each issue once per DEDUP_MIN) and lead-sync.sh auto (the check merges main in when it safely can). Throwaway files and
# git copies, US$0, no network.   bash product/tools/check-stop-turn-filter.sh
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; F="$TOOLS/stop-turn-filter.py"
T=$(mktemp -d "${TMPDIR:-/tmp}/stf.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "ok   $1"; else fail=$((fail + 1)); echo "FAIL $1"; printf '     %s\n' "${3:-}" | head -5; fi; }
tr_with() { python3 -I -c 'import json,sys
for t in sys.argv[2:]: print(json.dumps({"type":"user","message":{"content":t}}))' x "$@" > "$T/t.jsonl"; }
R=$'- Rule A468: lane "x" (cse_1) waits for the Lead since 2026-12-01T03:56:23+00:00: answer.\n  more text\n- Rule P-478: this message to the founder names #4610 without its full link.\n- Rule P-756: rules files fail check-docs:\nSTATE TOO BIG (13 KB > 12 KB)\n'
run() { printf '%s' "$R" | python3 -I "$F" --transcript "$T/t.jsonl" --state "$T/s" --now "$1"; }
# 1. A founder-typed turn: only the reply-wording line blocks; the rest is one deferred note.
tr_with "Yes, build it" "Stop hook feedback: old"; o=$(run 1000)
ok "founder turn: P-478 (the reply's wording) still blocks" "$(jq -r .block <<<"$o" | grep -q '^- Rule P-478' && echo 1)" "$o"
ok "founder turn: A468 and P-756 do not block" "$(jq -r .block <<<"$o" | grep -qE 'A468|P-756' || echo 1)" "$o"
ok "founder turn: they are named in a deferred note" "$(jq -r .notes <<<"$o" | grep -q '2 rule item(s) wait for the next 30-min check' && echo 1)" "$o"
ok "founder turn: the continuation line stays with its entry (STATE TOO BIG not counted apart)" "$(jq -r .notes <<<"$o" | grep -q '^A572: 2 ' && echo 1)" "$o"
R3=$'- Rule LR-155: scratch over cap.\nRule P-771: (ENF-771) the reply blames machines without a number.\n'; o=$(printf '%s' "$R3" | python3 -I "$F" --transcript "$T/t.jsonl" --state "$T/s" --now 1000)
ok "founder turn: P-771 (no leading dash) is its own entry and still blocks" "$(jq -r .block <<<"$o" | grep -q '^Rule P-771' && ! jq -r .block <<<"$o" | grep -q LR-155 && echo 1)" "$o"
# 2. A check turn: every line blocks the first time, none within DEDUP_MIN, all again after it.
tr_with "Yes, build it" "run lead-watch; read STATE Start here"; o=$(run 2000)
ok "check turn: all three lines block the first time" "$(jq -r .block <<<"$o" | grep -c '^- Rule' | grep -qx 3 && echo 1)" "$o"
o=$(run 2600)
ok "check turn: the same lines 10 min later are a note, not a block" "$([ -z "$(jq -r .block <<<"$o")" ] && jq -r .notes <<<"$o" | grep -q '3 item(s) already raised' && echo 1)" "$o"
o=$(run 3600)
ok "check turn: after 25 min they block again" "$(jq -r .block <<<"$o" | grep -c '^- Rule' | grep -qx 3 && echo 1)" "$o"
# 3. A changed number is the same issue (digits are not part of the fingerprint); a new line blocks at once.
R2="${R/13 KB/14 KB}"$'- Rule LR-155: scratch over cap.\n'; o=$(printf '%s' "$R2" | python3 -I "$F" --transcript "$T/t.jsonl" --state "$T/s" --now 3700)
ok "check turn: a new issue blocks while the repeats are notes" "$(jq -r .block <<<"$o" | grep -q '^- Rule LR-155' && ! jq -r .block <<<"$o" | grep -q 'P-756' && echo 1)" "$o"
# 4. Side-session events and a missing transcript count as non-founder turns (fail closed).
tr_with "Yes" "<side-sessions-event>x</side-sessions-event>"; o=$(printf '%s' "$R" | python3 -I "$F" --transcript "$T/t.jsonl" --state "$T/s2" --now 1)
ok "a side-session event turn blocks like a check turn" "$(jq -r .block <<<"$o" | grep -q 'A468' && echo 1)" "$o"
o=$(printf '%s' "$R" | python3 -I "$F" --transcript "$T/none.jsonl" --state "$T/s3" --now 1)
ok "a missing transcript fails closed (blocks)" "$(jq -r .block <<<"$o" | grep -q 'A468' && echo 1)" "$o"
# 5. lead-sync.sh auto.
git init -q -b main "$T/o" && git -C "$T/o" -c user.email=t@t -c user.name=t commit -q --allow-empty -m a
git clone -q "$T/o" "$T/c" 2>/dev/null; G() { git -C "$T/c" -c user.email=t@t -c user.name=t "$@"; }
G switch -q -c lead/2026-12-02; echo x > "$T/c/own.txt"; G add own.txt; G commit -qm own
echo y > "$T/o/m.txt"; git -C "$T/o" add m.txt; git -C "$T/o" -c user.email=t@t -c user.name=t commit -qm main2; G fetch -q origin
o=$(cd "$T/c" && GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t bash "$TOOLS/lead-sync.sh" auto "$T/c"); rc=$?
ok "auto: a clean lead/* branch 1 behind gets main merged in, its own commit kept" "$([ $rc = 0 ] && [ "$(G rev-list --count HEAD..origin/main)" = 0 ] && [ -f "$T/c/own.txt" ] && grep -q 'merged origin/main' <<<"$o" && echo 1)" "$o"
o=$(bash "$TOOLS/lead-sync.sh" auto "$T/c"); ok "auto: in sync says so" "$(grep -q 'in sync' <<<"$o" && echo 1)" "$o"
echo z > "$T/o/m.txt"; git -C "$T/o" -c user.email=t@t -c user.name=t commit -qam main3; G fetch -q origin; echo dirty > "$T/c/own.txt"
o=$(bash "$TOOLS/lead-sync.sh" auto "$T/c"); rc=$?
ok "auto: changed tracked files are an ACT, nothing merged or stashed" "$([ $rc = 1 ] && grep -q '^ACT.*changed tracked files' <<<"$o" && [ "$(cat "$T/c/own.txt")" = dirty ] && [ -z "$(G stash list)" ] && echo 1)" "$o"
G checkout -q own.txt; echo conflict > "$T/c/m.txt"; G commit -qam clash
o=$(GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t bash "$TOOLS/lead-sync.sh" auto "$T/c"); rc=$?
ok "auto: a conflict is aborted, an ACT, and writes no refusal mark" "$([ $rc = 1 ] && grep -q 'conflicts (aborted' <<<"$o" && [ -z "$(G status --porcelain)" ] && [ ! -e "$T/c/.git/lead-sync-refused" ] && echo 1)" "$o"
echo "check-stop-turn-filter: $pass passed, $fail failed"; [ "$fail" = 0 ]
