#!/usr/bin/env bash
# Test of known-failures.py's quarantine line (L-PIPE8 P5): the real table's csd6-w3-keyboard line is ok and named before
# its fix-by date, ACT after it (exit = number of ACT lines); a bad date is said, never a silent pass; the suite's own
# quarantine names the same id and fix row, and still runs its lines (no skip). US$0, no network.
#   bash product/tools/check-known-failures-quarantine.sh     exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
SUITE="$ROOTD/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_csd6_reads_browser.ts"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/kfq.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
{ head -5 "$TOOLS/known-failures.tsv" | grep '^#'; echo $'id\ttest\tthreshold\tact\tincident'; grep $'^csd6-w3-keyboard\t' "$TOOLS/known-failures.tsv"; } > "$T/table.tsv"
ok "the real table has the csd6-w3-keyboard line, test quarantine:BACKLOG CS-D6-W3K, a fix-by date" "$(grep -qE $'^csd6-w3-keyboard\tquarantine:BACKLOG CS-D6-W3K [^\t]*\t2026-[0-9]{2}-[0-9]{2}\t' "$T/table.tsv" && echo 1)"
kf() { echo "{\"now\": \"$1\"}" > "$T/facts.json"; python3 -I "$TOOLS/known-failures.py" --facts "$T/facts.json" --table "$2" 2>&1; }
out=$(kf 2026-12-08T03:00:00+00:00 "$T/table.tsv"); r=$?
ok "before its fix-by date: ok, named (exit 0)" "$([ $r = 0 ] && grep -q '^ok    known csd6-w3-keyboard: 0 (BACKLOG CS-D6-W3K .* quarantined, fix by 2026-12-14)' <<< "$out" && echo 1)" "exit $r: $out"
out=$(kf 2026-12-15T00:30:00+00:00 "$T/table.tsv"); r=$?
ok "after it: one ACT naming the fix row and the days overdue (exit 1)" "$([ $r = 1 ] && grep -q '^ACT   known csd6-w3-keyboard: the CS-D6 W3 keyboard path is still quarantined .* 1 day(s) overdue' <<< "$out" && echo 1)" "exit $r: $out"
sed 's/\t2026-12-14\t/\tsoon\t/' "$T/table.tsv" > "$T/bad.tsv"
out=$(kf 2026-12-08T03:00:00+00:00 "$T/bad.tsv"); r=$?
ok "a fix-by date that is no date: ACT not measured, never a pass" "$([ $r = 1 ] && grep -q '^ACT   known csd6-w3-keyboard: not measured' <<< "$out" && echo 1)" "exit $r: $out"
# the suite: its quarantine names the same id and row, and the three keyboard lines run through `known` (printed), not skipped
ok "the suite's quarantine names csd6-w3-keyboard and BACKLOG CS-D6-W3K with the same date" "$(grep -q 'QUARANTINED (L-PIPE8 P5; fix row BACKLOG CS-D6-W3K; known-failures csd6-w3-keyboard; fix by 2026-12-14)' "$SUITE" && echo 1)"
ok "... its three keyboard lines are known(...) lines that print PASS or FAIL, none skipped" "$([ "$(grep -c '^  known("CS-D6 W3: ' "$SUITE")" = 3 ] && grep -q 'console.log(`${QUARANTINE} ${c ? "PASS" : "FAIL"}' "$SUITE" && ! grep -qE '\.skip\(' "$SUITE" && echo 1)"
ok "... and the 390 px and axe lines stay counted (ok)" "$([ "$(grep -cE '^  ok\("CS-D6 W3: (at 390 px|axe)' "$SUITE")" = 3 ] && echo 1)"
ok "the BACKLOG has the fix row CS-D6-W3K" "$(grep -q '^| CS-D6-W3K | ' "$ROOTD/ai-workers/problem-1-pathway-setup-and-form-filling/product/BACKLOG.md" && echo 1)"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
