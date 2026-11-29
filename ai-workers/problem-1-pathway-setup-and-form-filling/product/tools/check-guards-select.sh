#!/usr/bin/env bash
# Lead 16 (29 Nov, P-863): guards-select.py runs only the guard rows a PR's files can affect, fails closed, and deals the
# parts by measured time. A throwaway tree with guards.yml's real paths, a fixture map, times and items; a stand-in
# strace on PATH (selection only asks whether strace is there). US$0, no network.
#   bash product/tools/check-guards-select.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/gsel.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
R="$T/r"; D="$R/$PRODREL/tools"; mkdir -p "$D/guards.d" "$D/sub" "$R/.github/workflows" "$T/bin"
cp "$TOOLS/guards-select.py" "$D/"; cp "$TOOLS/../../../../.github/workflows/guards.yml" "$R/.github/workflows/"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/strace"; chmod +x "$T/bin/strace"
X="$PRODREL/tools"
printf 'echo a\n' > "$D/a.sh"; printf 'echo b\n' > "$D/b.sh"; printf 'echo z\n' > "$D/z.sh"; printf 'x\n' > "$D/sub/s.txt"
printf '. a.sh\n' > "$D/check-a.sh"; printf '. b.sh; ls sub; bash helper.sh\n' > "$D/check-b.sh"; printf 'run new-tool.sh; . new-lib.sh\n' > "$D/check-new.sh"; printf 'echo lib\n' > "$D/new-lib.sh"
printf 'echo helper; cat later.sh\n' > "$D/helper.sh"
# the map: check-a reads a.sh; check-b reads b.sh, helper.sh and lists sub/; check-new is not in it yet
printf 'check-a.sh\t%s/a.sh\ncheck-b.sh\t%s/b.sh\ncheck-b.sh\t%s/helper.sh\ncheck-b.sh\t%s/sub/\n' "$X" "$X" "$X" "$X" > "$D/guards-map.tsv"
for f in check-guards.sh guards-select.py guards-times.tsv guards-map.tsv; do printf 'check-a.sh\t%s/%s\n' "$X" "$f" >> "$D/guards-map.tsv"; done
printf 'check-a.sh\t.github/workflows/guards.yml\n' >> "$D/guards-map.tsv"   # mapped, so only the runner rule makes them run every row
cat > "$T/items" <<EOF
TEST check-a.sh
TEST check-b.sh
TEST check-new.sh
ROW 0 A1|product/tools/a.sh|s/a/x/|check-a.sh|OS-a.sh
ROW 1 A2|product/tools/a.sh|s/echo/true/|check-a.sh|OS-a.sh
ROW 2 B1|product/tools/b.sh|s/b/x/|check-b.sh|OS-b.sh
ROW 3 B2|product/tools/helper.sh|s/helper/x/|check-b.sh|OS-b.sh
ROW 4 N1|product/tools/new-tool.sh|s/n/x/|check-new.sh|OS-n.sh
EOF
printf 'ROW\tA1\tcheck-a.sh\t300\nROW\tA2\tcheck-a.sh\t300\nROW\tB1\tcheck-b.sh\t600\nROW\tB2\tcheck-b.sh\t60\nROW\tN1\tcheck-new.sh\t60\nTEST\tcheck-a.sh\tcheck-a.sh\t10\n' > "$D/guards-times.tsv"
sel() {  # $1 changed-file text ("" = no --changed) → "mode: k k k"
  local o a=(--items "$T/items" --part 1/1)
  [ -n "$1" ] && { printf '%b' "$1" > "$T/ch"; a+=(--changed "$T/ch"); }
  o=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" "${a[@]}") || { echo "exit $?"; return; }
  echo "$(sed -n '1s/^# \([a-z]*\):.*/\1/p' <<< "$o"): $(sed -n 's/^ROW \([0-9]*\) .*/\1/p' <<< "$o" | sort -n | tr '\n' ' ')"
}
is() { local r; r=$(sel "$2"); ok "$1" "$([ "$r" = "$3" ] && echo 1)" "got '$r', want '$3'"; }
is "one tool changed (a.sh): only the rows of the test that reads it, and the new test's" "$X/a.sh\n" "selected: 0 1 4 "
o=$(printf '%s/a.sh\n' "$X" > "$T/ch"; PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed "$T/ch" --part 1/1 | sed -n 's/^TEST //p' | tr '\n' ' ')
ok "... and only the plain tests that read it, plus the test not in the map yet" "$([ "$o" = "check-a.sh check-new.sh " ] && echo 1)" "got '$o'"
is "a file a test reaches through a helper (helper.sh): that test's rows" "$X/helper.sh\n" "selected: 2 3 4 "
is "an unmapped file (z.sh, no test reads it): every row (fail closed)" "$X/z.sh\n" "all: 0 1 2 3 4 "
for f in check-guards.sh guards-select.py guards-times.tsv guards-map.tsv; do
  is "the runner changed ($f): every row" "$X/$f\n" "all: 0 1 2 3 4 "; done
is "guards.yml changed: every row" ".github/workflows/guards.yml\n" "all: 0 1 2 3 4 "
is "no changed-file list: every row" "" "all: 0 1 2 3 4 "
r=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed "$T/nope" --part 1/1 | head -1)
ok "a changed-file list that cannot be read: every row" "$(grep -q '^# all: cannot read --changed' <<< "$r" && echo 1)" "$r"
is "a guards.d file changed: the rows it defines" "$X/guards.d/OS-b.sh\n" "selected: 2 3 4 "
is "a file added to a folder a test lists (sub/): that test's rows" "A\t$X/sub/new.txt\n" "selected: 2 3 4 "
is "a file changed in a folder a test lists (sub/s.txt): that test's rows (it reads the whole folder)" "$X/sub/s.txt\n" "selected: 2 3 4 "
is "a file added that a traced script names (later.sh, named in helper.sh): that test's rows" "A\t$X/later.sh\n" "selected: 2 3 4 "
is "a file added that only a test not in the map names (new-tool.sh): no fail-closed, its rows run" "A\t$X/new-tool.sh\n" "selected: 4 "
is "a file changed that only a test not in the map names (new-lib.sh): its rows run, no fail-closed" "$X/new-lib.sh\n" "selected: 4 "
is "a file off guards.yml's paths (app code): no row" "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/x.ts\n" "selected: "
r=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed "$T/ch" --plan)
printf '%s/a.sh\n' "$X" > "$T/ch2"; r2=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed "$T/ch2" --plan)
ok "a selection, however short its measured time, gets at least one part (never PARTS 0 with something to run)" "$(grep -qx 'PARTS [1-9][0-9]*' <<< "$r2" && echo 1)" "$r2"
ok "... and the plan starts no part for it (F2: a PR touching no guarded file runs no guard part)" "$(grep -qx 'PARTS 0' <<< "$r" && grep -qx 'MINUTES 0.0' <<< "$r" && echo 1)" "$r"
printf '%s/a.sh\n' "$X" > "$T/ch"; r=$(env PATH=/nonexistent "$(command -v python3)" -I "$D/guards-select.py" --items "$T/items" --changed "$T/ch" --part 1/1 2>&1); rc=$?
ok "strace missing with a changed-file list: refused, exit 2 (never a part dealing on its own; the plan runs everything)" "$([ $rc = 2 ] && grep -q 'strace is missing' <<< "$r" && echo 1)" "exit $rc: $r"
r=$(env PATH=/nonexistent "$(command -v python3)" -I "$D/guards-select.py" --items "$T/items" --part 1/1 2>&1 | head -1)
ok "... and without a changed-file list it deals every row as on any machine" "$(grep -q '^# all: no changed-file list' <<< "$r" && echo 1)" "$r"
# --changed-git (what CI runs): a plain commit is not a test merge, so every row; a merge commit gives its changed files
git -C "$R" init -q -b main && git -C "$R" config user.email t@t && git -C "$R" config user.name t && git -C "$R" config commit.gpgsign false
git -C "$R" add -A && git -C "$R" commit -qm base
r=$(cd "$R" && PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed-git --part 1/1 | head -1)
ok "--changed-git on a commit that is not a merge: every row (fail closed)" "$(grep -q '^# all: HEAD is not a merge commit' <<< "$r" && echo 1)" "$r"
git -C "$R" checkout -q -b pr && echo 'echo a2' >> "$D/a.sh" && git -C "$R" commit -qam pr && git -C "$R" checkout -q main && git -C "$R" merge -q --no-ff -m merge pr
r=$(cd "$R" && PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed-git --part 1/1 | sed -n 's/^ROW \([0-9]*\) .*/\1/p' | tr '\n' ' ')
ok "--changed-git on a test merge: the merge's changed file (a.sh) selects its rows" "$([ "$r" = "0 1 4 " ] && echo 1)" "got '$r'"
r=$(cd "$R" && PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed-git --part 1/1 | head -1)
ok "... and says it selected" "$(grep -q '^# selected:' <<< "$r" && echo 1)" "$r"
printf 'A\t%s/zz-new.sh\n' "$X" > "$T/ch"; printf 'check-a.sh\t.git/index\n' >> "$D/guards-map.tsv"
r=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --changed "$T/ch" --part 1/1 | sed -n 's/^ROW \([0-9]*\) .*/\1/p' | tr '\n' ' ')
ok "an added file reaches a test that listed the repository through git (.git/index)" "$([ "$r" = "0 1 4 " ] && echo 1)" "got '$r'"
printf 'openat(AT_FDCWD, ".git/index", O_RDONLY) = 3<%s/.git/index>\n' "$(cd "$R" && pwd -P)" > "$T/tr"
python3 -I "$D/guards-select.py" --check-trace check-b.sh "$T/tr" > "$T/o"; r=$?
ok "a traced run that read git's index is mapped as .git/index (here missing from check-b.sh's lines: stale)" "$([ $r = 1 ] && [ "$(cat "$T/o")" = "STALE check-b.sh	.git/index" ] && echo 1)" "exit $r: $(cat "$T/o")"
# the deal: every item once over the parts, longest first to the lightest part
: > "$T/u"; for i in 1 2 3; do PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --part "$i/3" | grep -v '^#' >> "$T/u"; done
ok "parts 1..3 run every test and row exactly once" "$([ "$(sort "$T/u")" = "$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --part 1/1 | grep -v '^#' | sort)" ] && echo 1)" "$(sort "$T/u" | tr '\n' ' ')"
p1=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --part 1/3); p2=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --part 2/3)
ok "dealt by time: B1 (600 s) alone in part 1, A1 and A2 (300 s each) share no part with it" "$(grep -qx 'ROW 2 B1' <<< "$p1" && ! grep -q 'ROW [01] ' <<< "$p1" && grep -qx 'ROW 0 A1' <<< "$p2" && echo 1)" "$p1 / $p2"
r=$(PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --plan)
ok "the plan: every row on a full run, parts for about 8 min each (1320 s of rows + 80 of traced tests → 3)" "$(grep -qx "MODE all" <<< "$r" && grep -qx "PARTS 3" <<< "$r" && echo 1)" "$r"
for bad in 0/3 4/3 x; do PATH="$T/bin:$PATH" python3 -I "$D/guards-select.py" --items "$T/items" --part "$bad" > /dev/null 2>&1; r=$?
  ok "--part $bad is refused (exit 2)" "$([ $r = 2 ] && echo 1)" "exit $r"; done
# A Python file read from its byte-code copy (__pycache__/name.cpython-NNN.pyc) is mapped as the source, name.py
# (review of 319ee3bee: a used copy's re-trace lost gh_graphql.py for check-gh-graphql.sh).
mkdir -p "$D/__pycache__"; printf 'x\n' > "$D/lib_x.py"
printf 'openat(AT_FDCWD, "y", O_RDONLY) = 3<%s/__pycache__/lib_x.cpython-313.pyc>\n' "$(cd "$R" && pwd -P)/$X" > "$T/tr"
python3 -I "$D/guards-select.py" --check-trace check-new.sh "$T/tr" > "$T/o"; r=$?
ok "a module read from __pycache__ is mapped as its source .py" "$([ $r = 0 ] && grep -qx "NEW check-new.sh	$X/lib_x.py" "$T/o" && echo 1)" "exit $r: $(cat "$T/o")"
printf 'openat(AT_FDCWD, "y", O_RDONLY) = 3<%s/sub/new.txt>\n' "$(cd "$R" && pwd -P)/$X" > "$T/tr"
python3 -I "$D/guards-select.py" --check-trace check-b.sh "$T/tr" > "$T/o"; r=$?
ok "a new file in a folder the test's map lists is no stale line (a test that copies the folder reads what main adds)" "$([ $r = 0 ] && [ ! -s "$T/o" ] && echo 1)" "exit $r: $(cat "$T/o")"
printf 'openat(AT_FDCWD, "y", O_RDONLY) = 3<%s/sub/deeper/new.txt>\n' "$(cd "$R" && pwd -P)/$X" > "$T/tr"; mkdir -p "$D/sub/deeper"; printf 'n\n' > "$D/sub/deeper/new.txt"
python3 -I "$D/guards-select.py" --check-trace check-b.sh "$T/tr" > "$T/o"; r=$?
ok "... and a file in a new subfolder of that folder is no stale line either (cp -R reads what main adds, at any depth)" "$([ $r = 0 ] && [ ! -s "$T/o" ] && echo 1)" "exit $r: $(cat "$T/o")"
# --check-trace: what a plain test opened against its map lines
printf 'openat(AT_FDCWD, "x", O_RDONLY) = 3<%s/a.sh>\n' "$(cd "$R" && pwd -P)/$X" > "$T/tr"
python3 -I "$D/guards-select.py" --check-trace check-a.sh "$T/tr" > "$T/o"; r=$?
ok "a traced run that opened only mapped files: exit 0" "$([ $r = 0 ] && [ ! -s "$T/o" ] && echo 1)" "exit $r: $(cat "$T/o")"
printf 'openat(AT_FDCWD, "y", O_RDONLY) = 4<%s/z.sh>\nopenat(AT_FDCWD, "/etc/x", O_RDONLY) = 5</etc/x>\n' "$(cd "$R" && pwd -P)/$X" >> "$T/tr"
python3 -I "$D/guards-select.py" --check-trace check-a.sh "$T/tr" > "$T/o"; r=$?
ok "a traced run that opened a file its map lacks: exit 1, the line to add (files outside the repository ignored)" "$([ $r = 1 ] && [ "$(cat "$T/o")" = "STALE check-a.sh	$X/z.sh" ] && echo 1)" "exit $r: $(cat "$T/o")"
python3 -I "$D/guards-select.py" --check-trace check-new.sh "$T/tr" > "$T/o"; r=$?
ok "a test not in the map yet: exit 0 and its lines as NEW" "$([ $r = 0 ] && grep -qx "NEW check-new.sh	$X/z.sh" "$T/o" && echo 1)" "exit $r: $(cat "$T/o")"
# The wiring in check-guards.sh: a selected test that opens a file its map lacks is red. Needs a strace that can attach:
# not when this test itself runs traced (check-guards.sh's plain run; a traced process cannot trace), but always in its
# mutation rows, which run it untraced.
if command -v strace > /dev/null && strace -o /dev/null true 2>/dev/null; then
  W="$T/w"; WD="$W/$PRODREL/tools"; mkdir -p "$WD/guards.d" "$W/.github/workflows"
  cp "$TOOLS/check-guards.sh" "$TOOLS/guards-select.py" "$WD/"; cp "$R/.github/workflows/guards.yml" "$W/.github/workflows/"
  printf 'TESTS="$TESTS check-a.sh check-b.sh"\nMUT="$MUT"%s\nB1|product/tools/b.sh|s/b/x/|check-b.sh%s\n' "'" "'" > "$WD/guards.d/OS-x.sh"
  printf 'echo a\n' > "$WD/a.sh"; printf 'echo b\n' > "$WD/b.sh"; printf 'z\n' > "$WD/z.sh"
  printf 'cat "$(dirname "$0")/a.sh" "$(dirname "$0")/z.sh" > /dev/null; echo "1 passed, 0 failed"\n' > "$WD/check-a.sh"; printf 'echo ok\n' > "$WD/check-b.sh"
  { for t in $(bash "$TOOLS/check-guards.sh" --mutate --list --part 1/1 | sed -n 's/^TEST //p'); do printf '%s\t%s/nothing\n' "$t" "$X"; done
    printf 'check-a.sh\t%s/a.sh\ncheck-b.sh\t%s/b.sh\n' "$X" "$X"; } > "$WD/guards-map.tsv"
  printf '%s/a.sh\n' "$X" > "$T/ch"
  out=$(bash "$WD/check-guards.sh" --mutate --changed "$T/ch" --part 1/1 2>&1); r=$?
  ok "check-guards.sh: a selected test that opened a file its map lacks (z.sh) is red, with the line to add" "$([ $r = 1 ] && grep -q "^FAIL  check-a.sh opened files its guards-map.tsv lines lack" <<< "$out" && grep -q "check-a.sh	$X/z.sh" <<< "$out" && echo 1)" "exit $r: $out"
  printf 'check-a.sh\t%s/z.sh\n' "$X" >> "$WD/guards-map.tsv"
  out=$(bash "$WD/check-guards.sh" --mutate --changed "$T/ch" --part 1/1 2>&1); r=$?
  ok "... and green once the map has it (only check-a.sh ran: no other test, no row)" "$([ $r = 0 ] && grep -q '^PASS  check-a.sh' <<< "$out" && [ "$(grep -c '^PASS' <<< "$out")" = 1 ] && echo 1)" "exit $r: $out"
else echo "note  no strace that can attach (missing, or this test runs traced): the trace wiring was checked in the mutation rows, not here"; fi
# The guards.d file each row came from (check-guards.sh SRCS): a change to OS-26.sh alone selects its five rows.
printf 'M\t%s/guards.d/OS-26.sh\n' "$X" > "$T/ch"
r=$(PATH="$T/bin:$PATH" bash "$TOOLS/check-guards.sh" --mutate --changed "$T/ch" --part 1/1 --list | grep -c '^ROW [0-9]* OS26 ')
ok "this repository, guards.d/OS-26.sh changed: its 5 rows are selected (each row knows its guards.d file)" "$([ "$r" = 5 ] && echo 1)" "got $r"
# This repository: the map covers every guard test, and a change to one tool runs only the rows of the tests that read it.
REAL=$(bash "$TOOLS/check-guards.sh" --mutate --list --part 1/1 | sed -n 's/^TEST //p' | sort -u)
missing=$(comm -23 <(printf '%s\n' "$REAL") <(grep -v '^#' "$TOOLS/guards-map.tsv" | cut -f1 | sort -u) | tr '\n' ' ')
# A guard test new on main before its map lines land is no failure: it runs with every row until mapped (fail closed),
# and its first selected run prints the lines to add. Most tests must be mapped, or the map is broken.
nmap=$(grep -v '^#' "$TOOLS/guards-map.tsv" | cut -f1 | sort -u | wc -l | tr -d ' '); nall=$(grep -c . <<< "$REAL")
ok "guards-map.tsv maps most guard tests ($nmap of $nall; not yet: ${missing:-none})" "$([ "$nmap" -ge $((nall * 9 / 10)) ] && echo 1)" "$nmap of $nall mapped"
printf '%s/context-line.sh\n' "$X" > "$T/ch"
r=$(PATH="$T/bin:$PATH" bash "$TOOLS/check-guards.sh" --mutate --changed "$T/ch" --plan)
rows=$(sed -n 's/^ROWS \([0-9]*\) of.*/\1/p' <<< "$r"); total=$(sed -n 's/^ROWS [0-9]* of \([0-9]*\)$/\1/p' <<< "$r"); mins=$(sed -n 's/^MINUTES \([0-9]*\).*/\1/p' <<< "$r")
ok "this repository, context-line.sh changed: selected, under half the rows (a broken map selects all; tests main adds before their map lines run every row, so no tighter bound)" "$(grep -qx 'MODE selected' <<< "$r" && [ $((rows * 2)) -lt "${total:-0}" ] && echo 1)" "$r"
finish
