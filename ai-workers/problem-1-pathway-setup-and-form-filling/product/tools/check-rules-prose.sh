#!/usr/bin/env bash
# LR-155 rules-enforce-ci (audit rows 83-84, type (c); P-611a): rules-prose-check.py refuses a new RULES.md row, or a row
# whose enforcer was taken away, that is "prose" with no lab row and no reason. Break-it cases first: each does the wrong
# thing and expects a refusal naming the rule. Throwaway git copy; US$0, no network.
#   bash product/tools/check-rules-prose.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/rules-prose-check.py"
D=$(mktemp -d "${TMPDIR:-/tmp}/rpc.XXXXXXXX"); trap 'rm -rf "${D:?}"' EXIT
R="$D/$PRODREL/RULES.md"; mkdir -p "$(dirname "$R")"
g() { git -C "$D" "$@"; }
g init -q -b main && g config user.email t@t && g config user.name t && g config commit.gpgsign false
printf '| ID | Rule | Enforced by | As of |\n|---|---|---|---|\n| P-1 | Old prose rule. | prose | 1 Nov |\n| P-2 | Scripted rule. | script: x.sh | 2 Nov |\n| P-4 | Held rule. | CI: pr-rules x.py | 3 Nov |\n' > "$R"
g add -A && g commit -qm base && BASE=$(g rev-parse HEAD)
try() {  # $1 a line to append (or a sed edit with -e), $2 message → runs the check on the new commit
  g checkout -q -B "t$RANDOM" "$BASE"
  case "$1" in -e*) sed -i "${1#-e }" "$R";; *) printf '%s\n' "$1" >> "$R";; esac
  g add -A && g commit -qm "$2" && python3 -I "$C" --repo "$D" --base "$BASE" --head "$(g rev-parse HEAD)" 2>&1; }

out=$(try '| P-3 | A new rule. | prose | 29 Nov |' "bare prose"); r=$?
ok "BREAK: a new rule enforced by bare prose is refused, naming the rule, the row and the fix" "$([ $r = 1 ] && grep -q '^Rule P-611a: RULES.md row P-3 (new) is enforced by "prose"' <<<"$out" && grep -q 'Fix: name the enforcer' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A new rule. | prose (STATE) | 29 Nov |' "note, no reason"); r=$?
ok "BREAK: a prose note with no LR row and no reason is refused" "$([ $r = 1 ] && grep -q 'row P-3' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '-e s/| script: x.sh |/| prose |/' "enforcer removed"); r=$?
ok "BREAK: a rule whose script enforcer is taken away for bare prose is refused (was \"script: x.sh\")" "$([ $r = 1 ] && grep -q 'row P-2 (was "script: x.sh")' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '| G-9 | A new rule. | Prose | 29 Nov |' "case"); r=$?
ok "BREAK: Prose in another case is still prose" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A new rule. | prose (LR-155: pr-rules step owed) | 29 Nov |' "lab row"); r=$?
ok "a new prose rule naming the lab row that builds its enforcer passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A new rule. | prose (OS-90 hook owed) | 29 Nov |' "os row"); r=$?
ok "a new prose rule naming an OS row passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A new rule. | prose (judgement: which files belong to a row) | 29 Nov |' "judgement"); r=$?
ok "a new prose rule saying why it stays judgement passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A new rule. | prose (judgement:) | 29 Nov |' "empty judgement"); r=$?
ok "BREAK: an empty judgement: reason is refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A new rule. | script: y.sh | 29 Nov |' "scripted"); r=$?
ok "a new rule with a script enforcer passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(try '-e s/| Old prose rule. |/| Old prose rule, reworded. |/' "old prose edited"); r=$?
ok "a row already prose at the base is not read (its triage is elsewhere)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(try '| IDX-9 | P-1, P-2 in DECISIONS. | prose | 29 Nov |' "index"); r=$?
ok "an IDX-n index row (a pointer, not a rule) is not read" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(try '| P-3 | A rule with a \\| pipe in it. | prose | 29 Nov |' "escaped pipe"); r=$?
ok "BREAK: an escaped pipe in the Rule cell does not shift the Enforced-by cell (bare prose still refused)" "$([ $r = 1 ] && grep -q 'row P-3 (new) is enforced by "prose"' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try $'\n## Other table\n| ID | Owner | Note |\n|---|---|---|\n| P-9 | lead | prose |' "other table"); r=$?
ok "a row of another table (not under the register header) is not read" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# P-869 (2): the machine-enforced count (not prose, no part or owed, names CI, a hook or GitHub) may not drop.
out=$(try '-e s/| CI: pr-rules x.py |/| prose (LR-155: pr-rules step owed) |/' "machine to prose"); r=$?
ok "BREAK: a CI-enforced rule turned into prose, even with its LR row, drops the machine count and is refused, naming the row" "$([ $r = 1 ] && grep -q '^Rule P-869: the machine-enforced rules in RULES.md drop from 1 on the base to 0 on this PR (no longer counted: P-4 (now "prose (LR-155' <<<"$out" && grep -q 'Fix: keep the CI' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '-e s/| CI: pr-rules x.py |/| CI: pr-rules x.py (part) |/' "machine to part"); r=$?
ok "BREAK: a CI enforcer marked (part) no longer counts and is refused" "$([ $r = 1 ] && grep -q 'P-4 (now "CI: pr-rules x.py (part)")' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '-e s/| CI: pr-rules x.py |/| CI: pr-rules x.py (owed, OS-3) |/' "machine to owed"); r=$?
ok "BREAK: a CI enforcer marked owed no longer counts and is refused" "$([ $r = 1 ] && grep -q 'Rule P-869' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '-e /^| P-4 |/d' "machine row removed"); r=$?
ok "BREAK: a machine-enforced row removed is refused, naming it" "$([ $r = 1 ] && grep -q 'P-4 (row removed)' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '-e s/| CI: pr-rules x.py |/| script: x.py |/' "machine to script"); r=$?
ok "BREAK: a CI enforcer turned into a script run by hand is refused" "$([ $r = 1 ] && grep -q 'Rule P-869' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '-e s/| CI: pr-rules x.py |/| hook: y.sh |/' "CI to hook"); r=$?
ok "a CI enforcer swapped for a hook keeps the count and passes" "$([ $r = 0 ] && grep -q 'machine-enforced rows 1 -> 1' <<<"$out" && echo 1)" "exit $r: $out"
out=$(try '| P-5 | New held rule. | GitHub: branch protection | 29 Nov |' "machine row added"); r=$?
ok "a new GitHub-enforced row raises the count and passes" "$([ $r = 0 ] && grep -q 'machine-enforced rows 1 -> 2' <<<"$out" && echo 1)" "exit $r: $out"
g checkout -q -B "t$RANDOM" "$BASE"; g rm -q "$R"; g commit -qm "RULES deleted"
out=$(python3 -I "$C" --repo "$D" --base "$BASE" --head "$(g rev-parse HEAD)" 2>&1); r=$?
ok "BREAK: RULES.md deleted (or moved) at the head fails closed, exit 2, never a silent pass (review I1)" "$([ $r = 2 ] && grep -q 'moved or deleted' <<<"$out" && echo 1)" "exit $r: $out"
out=$(python3 -I "$C" --repo "$D" --base "$(g rev-parse HEAD)" --head "$BASE" 2>&1); r=$?
ok "RULES.md only at the head (a move into this path) exits 2, not ~80 false refusals" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(python3 -I "$C" --repo "$D" --base "$BASE" --head 0000000000000000000000000000000000000bad 2>&1); r=$?
ok "an unreadable head fails closed, exit 2, never a pass" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
W="$TOOLS/../../../../.github/workflows/pr-rules.yml"
ok "pr-rules runs rules-prose-check on HEAD^1..HEAD of every PR, records-only included (review N2: an uncommented run line; no records gate in its step)" "$(grep -qE '^ +run: python3 -I "\$T/rules-prose-check.py" --base HEAD\^1 --head HEAD$' "$W" && awk '/- name: a new prose rule names its lab row/ {s=1} s && /run:/ {exit} s' "$W" | grep -q 'if:' && ! awk '/- name: a new prose rule names its lab row/ {s=1} s && /run:/ {exit} s' "$W" | grep -q 'records' && echo 1)"
finish
