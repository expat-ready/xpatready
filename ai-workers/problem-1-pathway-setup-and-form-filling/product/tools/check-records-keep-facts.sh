#!/usr/bin/env bash
# LR-155 rules-enforce-ci (audit row 17, type (c); AGENTS rule 8, P-188): records-keep-facts.py refuses a STATE.md or
# RULES.md row that a PR cuts instead of moving it word for word to another record. Break-it cases first: each does the
# wrong thing and expects a refusal naming the rule. Throwaway git copy; US$0, no network.
#   bash product/tools/check-records-keep-facts.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/records-keep-facts.py"
D=$(mktemp -d "${TMPDIR:-/tmp}/rkf.XXXXXXXX"); trap 'rm -rf "${D:?}"' EXIT
R="$D/$PRODREL"; mkdir -p "$R/history" "$R/rules"
g() { git -C "$D" "$@"; }
g init -q -b main && g config user.email t@t && g config user.name t && g config commit.gpgsign false
printf '# State\n\nupdated: 29 Nov 10:00 IST\n| # | Ask | Status |\n|---|---|---|\n| A101 | 28 Nov | "first ask" | done |\n| A102 | 28 Nov | "second ask" | open |\n' > "$R/STATE.md"
printf '| ID | Rule | Enforced by | As of |\n|---|---|---|---|\n| P-1 | One rule. | prose | 1 Nov |\n| P-2 | Two rule. | script: x.sh | 2 Nov |\n' > "$R/RULES.md"
printf '# old\n' > "$R/history/STATE-old.md"
g add -A && g commit -qm base && BASE=$(g rev-parse HEAD)
run() { python3 -I "$C" --repo "$D" --base "$BASE" --head "$1" 2>&1; }
change() {  # $1 message; edits are done by the caller before; commits on a branch from BASE and prints the sha
  g add -A && g commit -qm "$1" && g rev-parse HEAD; }
reset() { g checkout -q -B "t$RANDOM" "$BASE"; }

reset; sed -i '/^| A101 /d' "$R/STATE.md"; H=$(change "cut A101")
out=$(run "$H"); r=$?
ok "BREAK: a STATE row cut to fit the size limit is refused, naming the rule, the row and the fix" "$([ $r = 1 ] && grep -q '^Rule P-188 (AGENTS rule 8): STATE.md row A101 was removed' <<<"$out" && grep -q 'Fix: move the row unchanged' <<<"$out" && echo 1)" "exit $r: $out"

reset; sed -i '/^| P-1 /d' "$R/RULES.md"; H=$(change "cut P-1")
out=$(run "$H"); r=$?
ok "BREAK: a RULES row cut is refused (RULES.md row P-1)" "$([ $r = 1 ] && grep -q 'RULES.md row P-1 was removed' <<<"$out" && echo 1)" "exit $r: $out"

reset; grep '^| A101 ' "$R/STATE.md" | sed 's/first ask/first ask, shortened/' >> "$R/history/STATE-old.md"; sed -i '/^| A101 /d' "$R/STATE.md"; H=$(change "moved but changed")
out=$(run "$H"); r=$?
ok "BREAK: a row moved with its words changed is refused (word for word, not a summary)" "$([ $r = 1 ] && grep -q 'row A101' <<<"$out" && echo 1)" "exit $r: $out"

reset; grep '^| A101 ' "$R/STATE.md" > "$R/history/STATE-2026-11-29-moved.md"; sed -i '/^| A101 /d' "$R/STATE.md"; H=$(change "moved")
out=$(run "$H"); r=$?
ok "a row moved word for word to a history/ file passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"

reset; grep '^| P-1 ' "$R/RULES.md" > "$R/rules/side.md"; sed -i '/^| P-1 /d' "$R/RULES.md"; H=$(change "moved to rules/")
out=$(run "$H"); r=$?
ok "a RULES row moved word for word to a rules/ side file passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"

reset; sed -i 's/^| P-1 | One rule. | prose |/| P-1 | One rule. | script: y.sh |/; s/"second ask" | open/"second ask" | done 29 Nov/' "$R/RULES.md" "$R/STATE.md"; H=$(change "edited")
out=$(run "$H"); r=$?
ok "an edited row (its ID still a row of the file) passes: git keeps the old text" "$([ $r = 0 ] && echo 1)" "exit $r: $out"

reset; sed -i 's/^updated: .*/updated: 29 Nov 11:00 IST/' "$R/STATE.md"; H=$(change "prose line")
out=$(run "$H"); r=$?
ok "a STATE prose line rewritten (no ID cell) is not read" "$([ $r = 0 ] && echo 1)" "exit $r: $out"

reset; sed -i '/^| A101 /d' "$R/STATE.md"; printf 'A101 is in a sentence here, not as its row\n' >> "$R/history/STATE-old.md"; H=$(change "id mentioned only")
out=$(run "$H"); r=$?
ok "BREAK: the ID named elsewhere is not enough; the whole row must be there" "$([ $r = 1 ] && echo 1)" "exit $r: $out"

reset; printf '%s extra cell |\n' "$(grep '^| A101 ' "$R/STATE.md")" >> "$R/history/STATE-old.md"; sed -i '/^| A101 /d' "$R/STATE.md"; H=$(change "inside a longer line")
out=$(run "$H"); r=$?
ok "BREAK: the row only as part of a longer line is refused (a whole line, word for word)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"

reset; g rm -q -r "$R/STATE.md" "$R/history"; H=$(change "private split: STATE moves out")
out=$(run "$H"); r=$?
ok "STATE.md deleted whole with history/ (private split PS-1c) passes: not a size trim (review I1)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"

out=$(python3 -I "$C" --repo "$D" --base "$BASE" --head 0000000000000000000000000000000000000bad 2>&1); r=$?
ok "an unreadable head fails closed, exit 2, never a pass" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"

W="$TOOLS/../../../../.github/workflows/pr-rules.yml"
ok "pr-rules runs records-keep-facts on HEAD^1..HEAD of every PR, records-only included" "$(grep -qF 'python3 -I "$T/records-keep-facts.py" --base HEAD^1 --head HEAD' "$W" && ! grep -B3 -F 'records-keep-facts.py" --base' "$W" | grep -q "records != 'yes'" && echo 1)"
finish
