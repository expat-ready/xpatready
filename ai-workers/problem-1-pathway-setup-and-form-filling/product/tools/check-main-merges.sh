#!/usr/bin/env bash
# LR-155 rules-enforce-ci (audit row 32, type (c); P-270, P-436 (1)): main-merges.py names a merge of main that git makes
# cleanly on its own (main is merged in only on a conflict) and prints "lands next" at three merges. Break-it cases first:
# each does the wrong thing and expects a refusal naming the rule. Throwaway git copy; US$0, no network.
#   bash product/tools/check-main-merges.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/main-merges.py"
D=$(mktemp -d "${TMPDIR:-/tmp}/mm.XXXXXXXX"); trap 'rm -rf "${D:?}"' EXIT
g() { git -C "$D" "$@"; }
g init -q -b main && g config user.email t@t && g config user.name t && g config commit.gpgsign false
printf 'a\n' > "$D/a.txt"; printf 'b\n' > "$D/b.txt"; g add -A && g commit -qm base
g checkout -q -b pr; printf 'pr\n' > "$D/p.txt"; g add -A && g commit -qm "pr work"
g checkout -q main; printf 'main1\n' > "$D/m1.txt"; g add -A && g commit -qm "main 1"
g checkout -q pr; g merge -q --no-edit main                      # clean merge of main
CLEAN=$(g rev-parse HEAD)
g checkout -q main; printf 'main\n' > "$D/a.txt"; g commit -qam "main edits a"
g checkout -q pr; printf 'pr\n' > "$D/a.txt"; g commit -qam "pr edits a"
g merge -q --no-edit main >/dev/null 2>&1; printf 'both\n' > "$D/a.txt"; g add a.txt; g commit -qm "merge main (conflict resolved)"
CONFL=$(g rev-parse HEAD)
g checkout -q -b side main~2; printf 's\n' > "$D/s.txt"; g add -A && g commit -qm side
g checkout -q pr; g merge -q --no-edit side                       # a merge of another branch, not of main
g checkout -q main; printf 'main3\n' > "$D/m3.txt"; g add -A && g commit -qm "main 3"
BASE=$(g rev-parse main)
run() { python3 -I "$C" --repo "$D" "$@" 2>&1; }

out=$(run --local "$BASE" "$CONFL"); r=$?
ok "BREAK: a clean merge of main is named, with the rule and the fix" "$([ $r = 1 ] && grep -q "^Rule P-270: commit ${CLEAN:0:9} merges main with no conflict" <<<"$out" && grep -q 'Fix: do not merge main again unless GitHub shows a conflict' <<<"$out" && echo 1)" "exit $r: $out"
ok "... the merge that resolved a conflict is not named" "$(! grep -q "${CONFL:0:9}" <<<"$out" && echo 1)" "$out"
H=$(g rev-parse pr); out=$(run --local "$BASE" "$H"); r=$?
ok "a merge of another branch (not main) is not read" "$([ $r = 1 ] && [ "$(grep -c '^Rule P-270' <<<"$out")" = 1 ] && echo 1)" "exit $r: $out"
printf 'x\n\nMain merged: pr-suites went red after main changed the engine\n' > "$D/body"
out=$(run --local "$BASE" "$CONFL" --body "$D/body"); r=$?
ok "a body line \"Main merged: <why>\" accepts the clean merge" "$([ $r = 0 ] && grep -q 'accepted' <<<"$out" && echo 1)" "exit $r: $out"
printf 'Main merged:\n' > "$D/body0"; out=$(run --local "$BASE" "$CONFL" --body "$D/body0"); r=$?
ok "BREAK: an empty \"Main merged:\" line is no reason" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
P1=$(g rev-parse "$CONFL^1"); P2=$(g rev-parse "$CONFL^2"); MB=$(g merge-base "$P1" "$P2")
out=$(printf '%s %s %s %s\n' "$CONFL" "$P1" "$P2" "$MB" | run); r=$?
ok "stdin lines (as pr-rules builds them): a conflicted merge passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
C1=$(g rev-parse "$CLEAN^1"); C2=$(g rev-parse "$CLEAN^2"); CMB=$(g merge-base "$C1" "$C2")
out=$(printf '%s %s %s %s\n' "$CLEAN" "$C1" "$C2" "$CMB" | run); r=$?
ok "BREAK: stdin lines: a clean merge is named" "$([ $r = 1 ] && grep -q "${CLEAN:0:9}" <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf '%s %s %s %s\n%s %s %s %s\n%s %s %s %s\n' "$CONFL" "$P1" "$P2" "$MB" "$CONFL" "$P1" "$P2" "$MB" "$CONFL" "$P1" "$P2" "$MB" | run); r=$?
ok "three merges of main print the P-436 (1) lands-next line" "$([ $r = 0 ] && grep -q 'merged main 3 times: it lands next' <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf 'not a sha line\n' | run); r=$?
ok "an unreadable input line fails closed, exit 2" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
out=$(printf '%s %s %s %s\n' "$CLEAN" "$C1" 0000000000000000000000000000000000000bad "$CMB" | run); r=$?
ok "a commit git does not have fails closed, exit 2, never a pass" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(printf '' | run); r=$?
ok "no merges of main passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
W="$TOOLS/../../../../.github/workflows/pr-rules.yml"
step=$(awk '/- name: main is merged in only on a conflict/ {s=1; print; next} s && /^      - name:/ {exit} s' "$W")
ok "pr-rules runs main-merges-ci.sh, warns on exit 1 and fails on any other non-zero exit" "$(grep -qE '^ +r=0; bash "\$T/main-merges-ci.sh" \|\| r=\$\?$' <<<"$step" && grep -q 'if \[ "$r" = 1 \]; then echo "::warning' <<<"$step" && grep -q 'elif \[ "$r" != 0 \]; then .*exit 1; fi' <<<"$step" && echo 1)" "$step"
ok "main-merges-ci.sh fails closed on each GitHub call and the fetch" "$(f="$TOOLS/main-merges-ci.sh"; [ "$(grep -c '|| die' "$f")" -ge 5 ] && grep -q 'python3 -I "$T/main-merges.py" --body' "$f" && echo 1)"
finish
