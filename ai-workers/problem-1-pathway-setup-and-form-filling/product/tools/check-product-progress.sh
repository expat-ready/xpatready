#!/usr/bin/env bash
# A498: product-progress.py counts qa's R1 rows by Status, the change since 07:00 IST and the gap to each A494 target;
# lab-progress.py prints it first; stop-check.sh (8b) refuses a Lead report with the lab line and no product line.
#   bash product/tools/check-product-progress.sh      US$0, no network
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/pprog.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
printf '| R1.1 | a | x | Works |\n| R1.2 | b | x | Partial |\n| R1.3 | c | x | Not built |\n| R1.4 | d | x | Works |\n| R2.1 | e | x | Works |\n' > "$T/now.md"
printf '| R1.1 | a | x | Works |\n| R1.2 | b | x | Partial |\n| R1.3 | c | x | Not built |\n| R1.4 | d | x | Partial |\n' > "$T/base.md"
o=$(python3 -I "$TOOLS/product-progress.py" --file "$T/now.md" --base-file "$T/base.md" --now 2026-11-30T10:00:00+05:30)
ok "counts only R1 rows by Status: Works 2/4, Partial 1, Not built 1" "$(grep -q 'product: Release 1 Works 2/4 on origin/main (Partial 1, Not built 1)' <<< "$o" && echo 1)" "$o"
ok "the change since 07:00 IST is read from the base (+1)" "$(grep -q '+1 since 07:00 IST' <<< "$o" && echo 1)" "$o"
ok "names both A494 targets with the gap and hours left" "$(grep -q '72 by 01 Dec 08:00 IST: need 70 in 22 h' <<< "$o" && grep -q '82 by 03 Dec 08:00 IST: need 80 in 70 h' <<< "$o" && echo 1)" "$o"
ok "behind the straight line to the next target is red" "$(grep -q '^🔴 product:' <<< "$o" && echo 1)" "$o"
o2=$(python3 -I "$TOOLS/product-progress.py" --file "$T/now.md" --base-file "$T/base.md" --now 2026-12-04T10:00:00+05:30)
ok "a passed target says met or missed by n" "$(grep -q '72 by 01 Dec 08:00 IST: missed by 70' <<< "$o2" && echo 1)" "$o2"
: > "$T/empty.md"; o3=$(python3 -I "$TOOLS/product-progress.py" --file "$T/empty.md")
ok "an unreadable file is a red line, never a green zero" "$(grep -q '^🔴 product: Release 1 capabilities not readable' <<< "$o3" && echo 1)" "$o3"
printf '| R1.1 | a | x | Works |\n%.0s' $(seq 1 75) > "$T/s75.md"; printf '| R1.1 | a | x | Works |\n%.0s' $(seq 1 75) > "$T/b75.md"
o4=$(python3 -I "$TOOLS/product-progress.py" --file "$T/s75.md" --base-file "$T/b75.md" --now 2026-12-02T08:00:00+05:30)
ok "after the first target is met, the pace to the next one decides the colour (75 on 02 Dec 08:00 < 77 on the line: red)" "$(grep -q '^🔴 product:' <<< "$o4" && grep -q '72 by 01 Dec 08:00 IST: met' <<< "$o4" && echo 1)" "$o4"
ok "lab-progress.py runs product-progress.py first (not in --file test mode)" "$(grep -q "product-progress.py'), '--ref', ref" "$TOOLS/lab-progress.py" && echo 1)"
ok "stop-check.sh (8b) refuses the lab line without the product line, in the Lead's copy" "$(grep -q "grep -q 'lab: Built'" "$TOOLS/stop-check.sh" && grep -q "Rule A498" "$TOOLS/stop-check.sh" && echo 1)"
finish
