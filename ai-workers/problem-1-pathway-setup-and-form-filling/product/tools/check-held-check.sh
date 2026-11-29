#!/usr/bin/env bash
# LR-155 rules-enforce-ci (audit row 90, type (c); P-251; Lead 19 on #4281): held-check.py refuses a PR whose title or body
# names a held part's HOLD- ID from design/held-parts.txt. Break-it cases first: each does the wrong thing and expects a
# refusal naming the rule. The IDs are built at run time, so this file names none (pr-rules reads only PR text, but a
# reviewer grepping for held IDs finds only the list). US$0, no network.
#   bash product/tools/check-held-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/held-check.py"; L="$TOOLS/../design/held-parts.txt"
D=$(mktemp -d "${TMPDIR:-/tmp}/hc.XXXXXXXX"); trap 'rm -rf "${D:?}"' EXIT
H="HOLD"; t() { printf '%s' "$1" | python3 -I "$C" "${@:2}" 2>&1; }
out=$(t "runtime: build it
Builds $H-03 now."); r=$?
ok "BREAK: a PR body naming a held part is refused, naming the rule, the part and the fix" "$([ $r = 1 ] && grep -q "^Rule P-251: the PR's title or body names $H-03 (L-SA11" <<<"$out" && grep -q 'Fix: take the held part out' <<<"$out" && echo 1)" "exit $r: $out"
out=$(t "screens: ${H,,}-05 extension rows"); r=$?
ok "BREAK: a held ID in the title, in lower case, is refused" "$([ $r = 1 ] && grep -q "$H-05" <<<"$out" && echo 1)" "exit $r: $out"
out=$(t "x
$H-01 and $H-23"); r=$?
ok "BREAK: two held parts are both named" "$([ $r = 1 ] && [ "$(grep -c '^Rule P-251' <<<"$out")" = 2 ] && echo 1)" "exit $r: $out"
out=$(t "pipeline: E1+E2 session-start on main; G5, C11, X3 and L-SA3 mentioned"); r=$?
ok "short names inside a held line (E1-E6, G5, C11, X3) and the old row names are not matched" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(t "x $H-030 and X$H-03 and $H-99"); r=$?
ok "a longer ID, an ID inside a word, or an ID not in the list (released) passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
printf '# c\n%s-01 | a part | P-1\n' "$H" > "$D/ok.txt"
out=$(t "builds $H-01" --list "$D/ok.txt"); r=$?
ok "BREAK: the list is read from --list (the PR's own head in CI)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
printf '# c\n%s-02 | another | P-1\n' "$H" > "$D/released.txt"
out=$(t "builds $H-01" --list "$D/released.txt"); r=$?
ok "a part whose line was deleted (released) passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(t "x" --list "$D/none.txt"); r=$?
ok "a missing list fails closed, exit 2" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
printf '%s-01 a part without cells\n' "$H" > "$D/bad.txt"; out=$(t "x" --list "$D/bad.txt"); r=$?
ok "a malformed line fails closed, exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
printf '%s-01 | a | P-1\n%s-01 | b | P-1\n' "$H" "$H" > "$D/dup.txt"; out=$(t "x" --list "$D/dup.txt"); r=$?
ok "an ID listed twice fails closed, exit 2" "$([ $r = 2 ] && grep -q 'twice' <<<"$out" && echo 1)" "exit $r: $out"
printf '# only comments\n' > "$D/empty.txt"; out=$(t "x" --list "$D/empty.txt"); r=$?
ok "an empty list fails closed, exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
ok "the real list holds the 23 held parts of BACKLOG's P-251 section, IDs 01-23 once each" "$([ "$(grep -cE "^$H-[0-9]+ \| " "$L")" = 23 ] && [ "$(grep -oE "^$H-[0-9]+" "$L" | sort -u | wc -l | tr -d ' ')" = 23 ] && echo 1)"
W="$TOOLS/../../../../.github/workflows/pr-rules.yml"
step=$(awk '/- name: no held part \(P-251\)/ {s=1; print; next} s && /^      - name:/ {exit} s' "$W")
ok "pr-rules runs held-check on the title and body of every PR, records-only included" "$(grep -qE '^ +run: printf .%s\\n%s\\n. "\$TITLE" "\$BODY" \| python3 -I "\$T/held-check.py"$' <<<"$step" && ! grep -q records <<<"$step" && echo 1)" "$step"
finish
