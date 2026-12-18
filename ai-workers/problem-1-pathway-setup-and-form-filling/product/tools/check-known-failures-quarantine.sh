#!/usr/bin/env bash
# Test of known-failures.py's quarantine line (L-PIPE8 P5): a quarantine line is ok and named before its fix-by date, ACT
# after it (exit = number of ACT lines); a bad date is said, never a silent pass. The mechanism is tested on a sample line
# (sample-quarantine), as the only real one, csd6-w3-keyboard, was ended by its fix row CS-D6-W3K (17 Dec): the real table
# no longer has it, and the CS-D6 suite counts its three keyboard lines again (ok, no QUARANTINED, no known). US$0, no network.
#   bash product/tools/check-known-failures-quarantine.sh     exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
SUITE="$ROOTD/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_csd6_reads_browser.ts"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/kfq.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
{ head -5 "$TOOLS/known-failures.tsv" | grep '^#'; echo $'id\ttest\tthreshold\tact\tincident'
  printf 'sample-quarantine\tquarantine:BACKLOG SAMPLE-1 (a sample suite part)\t2026-12-14\tthe sample part is still quarantined past its fix-by date: fix it (BACKLOG SAMPLE-1)\ta sample incident\n'; } > "$T/table.tsv"
kf() { echo "{\"now\": \"$1\"}" > "$T/facts.json"; python3 -I "$TOOLS/known-failures.py" --facts "$T/facts.json" --table "$2" 2>&1; }
out=$(kf 2026-12-08T03:00:00+00:00 "$T/table.tsv"); r=$?
ok "before its fix-by date: ok, named (exit 0)" "$([ $r = 0 ] && grep -q '^ok    known sample-quarantine: 0 (BACKLOG SAMPLE-1 .* quarantined, fix by 2026-12-14)' <<< "$out" && echo 1)" "exit $r: $out"
out=$(kf 2026-12-15T00:30:00+00:00 "$T/table.tsv"); r=$?
ok "after it: one ACT naming the fix row and the days overdue (exit 1)" "$([ $r = 1 ] && grep -q '^ACT   known sample-quarantine: the sample part is still quarantined .* 1 day(s) overdue' <<< "$out" && echo 1)" "exit $r: $out"
sed 's/\t2026-12-14\t/\tsoon\t/' "$T/table.tsv" > "$T/bad.tsv"
out=$(kf 2026-12-08T03:00:00+00:00 "$T/bad.tsv"); r=$?
ok "a fix-by date that is no date: ACT not measured, never a pass" "$([ $r = 1 ] && grep -q '^ACT   known sample-quarantine: not measured' <<< "$out" && echo 1)" "exit $r: $out"
# CS-D6-W3K ended the one real quarantine in the same PR as its fix: the line is gone and the suite counts its lines again.
ok "the real table has no csd6-w3-keyboard line (ended by CS-D6-W3K)" "$(grep -q $'^csd6-w3-keyboard\t' "$TOOLS/known-failures.tsv" || echo 1)"
ok "the CS-D6 suite has no quarantine left (no QUARANTINED, no known(...) line)" "$(grep -qE 'QUARANTIN|^ *known\(' "$SUITE" || echo 1)"
ok "... its three W3 keyboard lines and its 390 px and axe lines are counted (ok)" "$([ "$(grep -cE '^  ok\("CS-D6 W3: (closing the dialog|keyboard only|after the check|at 390 px|axe)' "$SUITE")" = 6 ] && ! grep -qE '\.skip\(' "$SUITE" && echo 1)"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
