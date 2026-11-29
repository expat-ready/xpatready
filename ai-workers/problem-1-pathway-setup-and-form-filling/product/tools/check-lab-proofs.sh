#!/usr/bin/env bash
# Test of P-868 (1) and (4) (founder, 30 Nov): honest lab and rule counting.
#   lab-proofs.py check: design/lab-proofs.tsv lists every Proven register row once and nothing else, and each command
#     is copied from the row's evidence (an invented script fails); manual needs a reason.
#   lab-proofs.py run: pass, fail and manual written to the results file, out=<text> compared, an identical command run
#     once, exit 1 when any failed, the summary's counts.
#   lab-progress.py: "Proven by machine" counts only rows whose last re-proof passed; manual, failed and not re-run apart;
#     no results means 0 by machine; old results are marked stale; the first line keeps "🔴|🟢 lab: Built b/L (p%)".
#   lab-progress.py --rules: RULES.md's "Enforced by" as machine / partial (owed counted) / script by hand / prose.
# Fixture registers and RULES files, plus main's own list and register. No network, US$0.
#   bash product/tools/check-lab-proofs.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/labproofs.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
export TMPDIR="$T"   # lab-progress.py's rate log stays in the throwaway folder
LPF="$TOOLS/lab-proofs.py"; LP="$TOOLS/lab-progress.py"
row() { echo "| $1 | item $1 | src | $2 | reason | lane | done when | $3 | notes |"; }
reg() { { echo "| ID | Item | Source(s) | Verdict | Reason and citation | Lane | Done when | Status | Gate notes |"; echo "|---|---|---|---|---|---|---|---|---|"; printf '%s\n' "$@"; } > "$T/r.md"; }
tsv() { { printf 'id\tdir\tpass\tcommand\tnote\n'; printf '%s\n' "$@"; } > "$T/l.tsv"; }
chk() { out=$(python3 -I "$LPF" check --tsv "$T/l.tsv" --register "$T/r.md" "$@"); r=$?; }
TAB=$'\t'

# --- check: main's own list against main's register
if [ -f "$TOOLS/../design/lab-proofs.tsv" ] && [ -f "$TOOLS/../design/lab-register-2026-11-27.md" ]; then   # check-guards' mutation copy holds tools only
  out=$(python3 -I "$LPF" check); r=$?
  ok "main's lab-proofs.tsv matches main's register (every Proven row once, every command in its evidence)" "$([ $r = 0 ] && echo 1)" "rc=$r $out"
else echo "note  no design/lab-proofs.tsv or register beside these tools (a mutation copy): main's own list not checked"; fi

reg "$(row LR-001 DO 'Proven: `bash product/tools/check-a.sh` → 3 passed')" "$(row LR-002 DO 'Proven: merges flow')" "$(row LR-003 DO 'Built #1')" "$(row LR-004 'DROP (exists elsewhere: x)' 'Proven: `bash product/tools/check-d.sh`')"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}no command in the evidence"; chk
ok "a list matching the live Proven rows passes (Built and DROP rows need no line)" "$([ $r = 0 ] && grep -q '2 Proven rows, 1 by command, 1 manual' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh${TAB}"; chk --strict
ok "--strict: a Proven row missing from the list fails, named" "$([ $r = 1 ] && grep -q '^FAIL  LR-002: Proven in the register but not in lab-proofs.tsv' <<<"$out" && echo 1)" "rc=$r $out"
chk
ok "... without --strict it is a WARN line and counted, exit 0 (lab-progress counts it not re-run; other lanes' PRs are not blocked)" "$([ $r = 0 ] && grep -q '^WARN  LR-002: Proven in the register but not in lab-proofs.tsv' <<<"$out" && grep -q '1 Proven row(s) not listed' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-b.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}why"; chk
ok "an invented command (its script is not in the row's evidence) fails" "$([ $r = 1 ] && grep -q 'LR-001: "check-b.sh" is not in the row' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh && bash product/tools/check-z.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}why"; chk
ok "... also when only the second part of a && command is invented" "$([ $r = 1 ] && grep -q '"check-z.sh"' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}why" "LR-003${TAB}-${TAB}manual${TAB}-${TAB}why"; chk
ok "a row that is not Proven (Built) listed fails" "$([ $r = 1 ] && grep -q 'LR-003: not a live Proven row' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}"; chk
ok "manual with no reason fails" "$([ $r = 1 ] && grep -q 'LR-002: manual with no reason' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}why" "LR-001${TAB}work${TAB}exit 0${TAB}bash product/tools/check-a.sh${TAB}"; chk
ok "a row listed twice fails" "$([ $r = 1 ] && grep -q 'LR-001: listed twice' <<<"$out" && echo 1)" "rc=$r $out"
tsv "LR-001${TAB}work${TAB}exit 1${TAB}bash product/tools/check-a.sh${TAB}" "LR-002${TAB}-${TAB}manual${TAB}-${TAB}why"; chk
ok "a pass test other than exit 0, out=<text> or manual fails" "$([ $r = 1 ] && grep -q 'pass test "exit 1"' <<<"$out" && echo 1)" "rc=$r $out"

# --- run
tsv "LR-001${TAB}work${TAB}exit 0${TAB}echo x >> $T/count; true${TAB}" "LR-002${TAB}work${TAB}exit 0${TAB}echo x >> $T/count; true${TAB}" \
    "LR-003${TAB}work${TAB}exit 0${TAB}echo broke; exit 3${TAB}" "LR-004${TAB}-${TAB}manual${TAB}-${TAB}a person reads it" \
    "LR-005${TAB}root${TAB}out=2${TAB}echo 2${TAB}" "LR-006${TAB}root${TAB}out=2${TAB}echo 3${TAB}"
out=$(python3 -I "$LPF" run --tsv "$T/l.tsv" --out "$T/res.tsv" --summary "$T/sum.md" 2>&1); r=$?
res() { awk -F'\t' -v i="$1" '$1==i {print $2}' "$T/res.tsv"; }
ok "run: a failing command makes the run exit 1" "$([ $r = 1 ] && echo 1)" "rc=$r $out"
ok "run: pass, fail and manual written per row" "$([ "$(res LR-001)$(res LR-003)$(res LR-004)" = passfailmanual ] && echo 1)" "$(cat "$T/res.tsv")"
ok "run: out=<text> passes on equal output and fails on other output (exit 0 alone is not enough)" "$([ "$(res LR-005)$(res LR-006)" = passfail ] && echo 1)" "$(cat "$T/res.tsv")"
ok "run: an identical command for two rows runs once, both rows get its result" "$([ "$(wc -l < "$T/count")" = 1 ] && [ "$(res LR-002)" = pass ] && echo 1)" "$(cat "$T/count")"
ok "run: the results file starts with the sha and time line lab-progress reads" "$(head -1 "$T/res.tsv" | grep -qE '^# lab-proof results · ([0-9a-f]{40}|unknown) · [0-9-]{10}T[0-9:]{8}Z · ' && echo 1)" "$(head -1 "$T/res.tsv")"
ok "run: the summary counts 3 passed, 2 failed, 1 manual and lists the failed rows" "$(grep -q '3 passed, 2 failed, 1 manual (of 6 Proven rows)' "$T/sum.md" && grep -q '| LR-003 | 3 |' "$T/sum.md" && echo 1)" "$(cat "$T/sum.md")"
tsv "LR-001${TAB}work${TAB}exit 0${TAB}true${TAB}"
out=$(python3 -I "$LPF" run --tsv "$T/l.tsv" --out "$T/res2.tsv" 2>&1); r=$?
ok "run: all passed is exit 0" "$([ $r = 0 ] && echo 1)" "rc=$r $out"

# --- lab-progress: honest Proven
reg "$(row LR-001 DO 'Proven: a')" "$(row LR-002 DO 'Proven: b')" "$(row LR-003 DO 'Proven: c')" "$(row LR-004 DO 'Proven: d')" "$(row LR-005 DO 'Built #5')" "$(row LR-006 DO 'Intended')"
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
{ echo "# lab-proof results · 0123456789abcdef0123456789abcdef01234567 · $now · by hand"; printf 'id\tresult\texit\tseconds\tcommand\tlast\n'
  printf 'LR-001\tpass\t0\t1\tx\tok\nLR-002\tfail\t1\t1\tx\tbad\nLR-003\tmanual\t\t\t\twhy\n'; } > "$T/res.tsv"
out=$(python3 -I "$LP" --file "$T/r.md" --results "$T/res.tsv" --rules-file /dev/null | head -1)
ok "lab-progress: Proven by machine counts only the passed row (1 of 6), Built still 5/6" "$(grep -q 'Built 5/6 (83%), Proven by machine 1/6 (16%)' <<<"$out" && echo 1)" "$out"
ok "lab-progress: the register's 4 Proven split as by machine 1, manual 1, failed 1, not re-run 1" "$(grep -q 'Proven in the register 4: by machine 1, manual 1, failed 1, not re-run 1' <<<"$out" && echo 1)" "$out"
ok "lab-progress: the results' sha and age are named, not stale" "$(grep -q 'nightly re-proof 012345678, 0 h ago)' <<<"$out" && echo 1)" "$out"
ok "lab-progress: the first line keeps its start (🔴|🟢 lab: Built b/L)" "$(grep -qE '^(🔴|🟢) lab: Built [0-9]+/[0-9]+ \(' <<<"$out" && echo 1)" "$out"
sed -i "s/ · $now · / · 2026-01-01T00:00:00Z · /" "$T/res.tsv"
out=$(python3 -I "$LP" --file "$T/r.md" --results "$T/res.tsv" --rules-file /dev/null | head -1)
ok "lab-progress: results over 36 h old are marked stale" "$(grep -q '(over 36 h: stale)' <<<"$out" && echo 1)" "$out"
out=$(python3 -I "$LP" --file "$T/r.md" --rules-file /dev/null | head -1)
ok "lab-progress: no results read: Proven by machine 0, all 4 not re-run" "$(grep -q 'Proven by machine 0/6 (0%)' <<<"$out" && grep -q 'not re-run 4 (no nightly re-proof read)' <<<"$out" && echo 1)" "$out"
ok "lab-progress: a --file run writes nothing to the rate log" "$([ ! -e "$T/lab-progress.log" ] && echo 1)" "$(cat "$T/lab-progress.log" 2>/dev/null)"

# --- rules line
cat > "$T/R.md" <<'EOF'
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| A-1 | r | CI: pr-rules mutation-check.py | 1 Nov |
| A-2 | r | hook: stop-check.sh (Stop) | 1 Nov |
| A-3 | r | CI: pr-rules (part) | 1 Nov |
| A-4 | r | CI: queue-gate.sh (owed, lab) | 1 Nov |
| A-5 | r | script: lead-watch.sh (part) | 1 Nov |
| A-6 | r | script: items.py | 1 Nov |
| A-7 | r | prose | 1 Nov |
| A-8 | r | prose (part script; see full row) | 1 Nov |
| A-9 | r | GitHub ruleset | 1 Nov |
EOF
out=$(python3 -I "$LP" --rules --rules-file "$T/R.md")
ok "rules: 9 rows as machine 3, partial 3 (1 owed), script 1, prose 2" "$(grep -q 'rules: 9 in RULES.md' <<<"$out" && grep -q 'machine-enforced 3 ' <<<"$out" && grep -q 'partial 3 (1 of them owed: not built)' <<<"$out" && grep -q 'script run by hand 1 ' <<<"$out" && grep -q 'prose only 2$' <<<"$out" && echo 1)" "$out"
out=$(python3 -I "$LP" --file "$T/r.md" --rules-file "$T/R.md")
ok "rules: lab-progress prints the rules line as line 2" "$([ "$(sed -n 2p <<<"$out" | cut -c1-9)" = 'rules: 9 ' ] && echo 1)" "$out"
if [ -f "$TOOLS/../RULES.md" ]; then
  real=$(grep '^|' "$TOOLS/../RULES.md" | grep -v '^|---' | grep -vc '^| ID |')
  out=$(python3 -I "$LP" --rules --rules-file "$TOOLS/../RULES.md")
  n=$(grep -oE 'machine-enforced [0-9]+|partial [0-9]+|by hand [0-9]+|prose only [0-9]+' <<<"$out" | awk '{s+=$NF} END {print s}')
  ok "rules: on this RULES.md the four counts add up to its $real rule rows" "$(grep -q "rules: $real in RULES.md" <<<"$out" && [ "$n" = "$real" ] && echo 1)" "$out"
else echo "note  no RULES.md beside these tools (a mutation copy): the real register not counted"; fi
finish
