#!/usr/bin/env bash
# Test of night-list.py (PIPE-247a, P-973 (a)): a ready night list passes check; each refusal fires once; plan lists every
# row; started exits 0 only when every row has a session (in the list or the desk's started file) and names each missed
# row; the repository's own NIGHT-LIST.md and TEMPLATE.md pass check; the desk skill reads the list. Throwaway files,
# no network, US$0.   bash product/tools/check-night-list.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
NL="$TOOLS/night-list.py"; PROD="$(dirname "$TOOLS")"; ROOT="$(cd "$PROD/../../.." && pwd)"
T=$(mktemp -d "${TMPDIR:-/tmp}/nightlist.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }
trap 'rm -rf "$T" "$SWITCH_DIR"' EXIT
mkdir -p "$T/briefs"
lane() { printf '%s\nModel: Opus 5.5, effort: medium\nDone when: check-x.sh exits 0; stop after 3 tries.\nDo it yourself: git, gh, Read/Edit.\n%s\n' "$1" "${2:-}"; }
lane "/next runtime" > "$T/briefs/n-1.md"
lane "qa lane: poll PR #6105 every 10 minutes and prove its row" > "$T/briefs/n-2.md"
lane "Lead 79 · standby; idle till take over now" > "$T/briefs/n-3.md"
lane "Lead 80 · standby; idle till take over now" > "$T/briefs/n-4.md"
list() {  # $@ = table rows; writes $T/L.md with Night: ${NIGHT:-2026-12-09}
  { printf '# Night list\n<!-- | 9 | comment | rows | are | ignored | -->\nNight: %s\nGo given: \n\n| # | Kind | Target | Brief | Started |\n|---|---|---|---|---|\n' "${NIGHT:-2026-12-09}"
    for r in "$@"; do printf '%s\n' "$r"; done; } > "$T/L.md"; }
S1=session_01AbCdEfGhIjKlMnOpQrStUv; L1=local_4a3acdba-6cda-4023-bf26-d3bc17e2634d; L2=local_5b4bcdba-7dda-4023-bf26-d3bc17e2634e
R1='| 1 | fix | /next runtime | briefs/n-1.md | |'
R2='| 2 | qa-poll | PR #6105 | briefs/n-2.md | |'
R3='| 3 | standby-lead | Lead 79 | briefs/n-3.md | |'
R4='| 4 | standby-lead | Lead 80 | briefs/n-4.md | |'
# P-1093: plan reads the desk's sessions-live.json (build-lane-cap.py); a fresh file with no build lane for the cases below.
live() { python3 -I -c 'import json,sys,time; json.dump({"fetched_at": int(time.time()) - int(sys.argv[2]), "sessions": [{"title": t, "status": "running"} for t in sys.argv[3:]]}, open(sys.argv[1], "w"))' "$@"; }
export BUILD_LIVE="$T/live.json"; live "$BUILD_LIVE" 60 "Lead 14" "Founder desk 6"
run() { out=$(python3 -I "$NL" "$@" --list "$T/L.md" 2>&1); code=$?; }
has() { grep -qF -- "$1" <<<"$out"; }

list "$R1" "$R2" "$R3" "$R4"; run check
ok "a ready night of fix, qa-poll and two standby Leads passes check" "$([ $code = 0 ] && has "4 rows, ready" && echo 1)" "$code $out"
run plan
ok "plan prints one line per row with the brief's path" "$([ $code = 0 ] && [ "$(wc -l <<<"$out" | tr -d " ")" = 4 ] && has "$(printf '2\tqa-poll\tPR #6105\t%s/briefs/n-2.md' "$T")" && echo 1)" "$out"
NIGHT=none list; run check
ok "Night: none passes check with nothing to start" "$([ $code = 0 ] && echo 1)" "$out"
NIGHT=tonight list "$R1" "$R2" "$R3" "$R4"; run check
ok "a Night line that is not a date is refused" "$([ $code = 1 ] && has '"Night:" is "tonight"' && echo 1)" "$out"
list; run check
ok "a dated night with no rows is refused" "$([ $code = 1 ] && has "has no rows" && echo 1)" "$out"
list "$R1" "$R2" "$R3"; run check
ok "one standby Lead passes: none is required since P-1043 (fresh daily)" "$([ $code = 0 ] && has "3 rows, ready" && ! has "standby-lead rows" && echo 1)" "$out"
list "$R1" "$R2"; run check
ok "a night with no standby Lead passes (P-1043)" "$([ $code = 0 ] && has "2 rows, ready" && echo 1)" "$out"
list "$R1" "$R2" "$R3" "$R4" '| 5 | builder | /next forms | briefs/n-1.md | |'; run check
ok "an unknown kind is refused" "$([ $code = 1 ] && has 'row 5: kind "builder"' && echo 1)" "$out"
ok "two rows sharing one brief are refused" "$(has "row 5: same brief as row 1" && echo 1)" "$out"
list '| 1 | fix | runtime PIPE-1 | briefs/n-1.md | |' "$R2" "$R3" "$R4"; run check
ok "a fix row whose target is not /next <area> is refused" "$([ $code = 1 ] && has "row 1: a fix row's target" && echo 1)" "$out"
list "$R1" '| 2 | qa-poll | the R1.3 PR | briefs/n-2.md | |' "$R3" "$R4"; run check
ok "a qa-poll row naming no PR is refused" "$([ $code = 1 ] && has 'names the PR it polls' && echo 1)" "$out"
list "$R1" '| 2 | qa-poll | PR #7000 | briefs/n-2.md | |' "$R3" "$R4"; run check
ok "a qa-poll brief that does not name its PR is refused" "$([ $code = 1 ] && has "names its PR #7000" && echo 1)" "$out"
list "$R1" "$R2" "$R3" '| 4 | standby-lead | Lead 80 | briefs/gone.md | |'; run check
ok "a missing brief file is refused" "$([ $code = 1 ] && has "row 4: brief briefs/gone.md is missing" && echo 1)" "$out"
list "$R1" "$R2" "$R3" '| 4 | standby-lead | Lead 80 | | |'; run check
ok "a row with no brief is refused" "$([ $code = 1 ] && has "row 4: no brief" && echo 1)" "$out"
printf '/next runtime\nDone when: x exits 0; stop after 3 tries.\n' > "$T/briefs/n-5.md"
list '| 1 | fix | /next runtime | briefs/n-5.md | |' "$R2" "$R3" "$R4"; run check
ok "a brief brief-check.sh --brief refuses (no model line) is refused" "$([ $code = 1 ] && has "row 1: brief-check.sh --brief refuses" && echo 1)" "$out"

lane "qa lane: prove PR #6105's row once" > "$T/briefs/n-6.md"
list "$R1" '| 2 | qa-poll | PR #6105 | briefs/n-6.md | |' "$R3" "$R4"; run check
ok "a qa-poll brief that names its PR but never says it polls it is refused" "$([ $code = 1 ] && has "names its PR #6105 and says it polls" && echo 1)" "$out"

list "$R1" "$R2" "$R3" "$R4"; run started
ok "started: no session anywhere names every row as missed" "$([ $code = 1 ] && [ "$(grep -c '^MISSED START' <<<"$out")" = 4 ] && has "0 of 4 rows started" && echo 1)" "$out"
printf '1\tsession_01AbCdEfGhIjKlMnOpQrStUv\t05:40 IST\n2\tsession_01BcDeFgHiJkLmNoPqRsTuVw\t05:41 IST\n3\tlocal_4a3acdba-6cda-4023-bf26-d3bc17e2634d\t05:42 IST\n' > "$T/S.tsv"
run started --started "$T/S.tsv"
ok "started: one row with no session fails and is named" "$([ $code = 1 ] && has "MISSED START: row 4 (standby-lead Lead 80)" && ! has "row 3 (" && echo 1)" "$out"
printf '4\tlocal_5b4bcdba-7dda-4023-bf26-d3bc17e2634e\t05:43 IST\n' >> "$T/S.tsv"; run started --started "$T/S.tsv"
ok "started: every row in the desk's started file passes" "$([ $code = 0 ] && has "4 of 4 rows started" && echo 1)" "$out"
printf '1\tsession_01AbCdEfGhIjKlMnOpQrStUv\t05:40 IST\n2\trefused: no slot\t05:41 IST\n3\tlocal_4a3acdba-6cda-4023-bf26-d3bc17e2634d\t\n4\tlocal_5b4bcdba-7dda-4023-bf26-d3bc17e2634e\t\n' > "$T/S.tsv"
run started --started "$T/S.tsv"
ok "started: a refusal text is not a session (a missed start)" "$([ $code = 1 ] && has "MISSED START: row 2 (qa-poll" && echo 1)" "$out"
list "$R1" "$R2" '| 3 | standby-lead | Lead 79 | briefs/n-3.md | local_4a3acdba-6cda-4023-bf26-d3bc17e2634d 05:42 IST |' "$R4"
run started --started "$T/S.tsv"
ok "started: a session written in the list's Started column counts" "$(has "MISSED START: row 2" && ! has "row 3 (" && echo 1)" "$out"
list "$R1" "$R2" "$R3" '| 4 | standby-lead | Lead 80 | briefs/n-4.md | refused: limit 05:43 IST |'; run started
ok "started: text in the Started column that is no session id is a missed start" "$([ $code = 1 ] && has "MISSED START: row 4" && echo 1)" "$out"
NIGHT=none list; run started
ok "started: Night: none has nothing to miss" "$([ $code = 0 ] && echo 1)" "$out"
V4='| 4 | standby-lead | Lead 80 | briefs/n-4.md | void: fresh daily (P-1043) |'
list "$R1" "$R2" "$R3" "$R4"
live "$T/five.json" 60 "screens a" "forms b" "runtime c" "GJ7 d" "Film e"; BUILD_LIVE="$T/five.json" run plan
ok "plan refuses a build row while 5 build lanes run (P-1093), lists the rest, exit 3 (held, not broken)" "$([ $code = 3 ] && has "REFUSED: row 1 (fix /next runtime): Rule P-1093: build start refused: 5 build lanes are running" && ! grep -q '^1	' <<<"$out" && grep -q '^2	qa-poll' <<<"$out" && echo 1)" "$code $out"
live "$T/four.json" 60 "screens a" "forms b" "runtime c" "GJ7 d"; BUILD_LIVE="$T/four.json" run plan
ok "plan lists the build row while 4 build lanes run (the 5th), exit 0" "$([ $code = 0 ] && grep -q '^1	fix' <<<"$out" && echo 1)" "$code $out"
live "$T/old.json" 1500 "screens a"; BUILD_LIVE="$T/old.json" run plan
ok "plan refuses a build row on a 25-minute-old sessions-live.json: refresh first" "$([ $code = 3 ] && has "REFUSED: row 1" && has "refresh first" && echo 1)" "$code $out"
printf '2\t%s\t21:05 IST\n3\t%s\t21:06 IST\n4\t%s\t21:07 IST\n' "$S1" "$L1" "$L2" > "$T/held.tsv"
BUILD_LIVE="$T/five.json" run started --started "$T/held.tsv"
ok "started: the row plan refused is HELD (P-1093), not missed; exit 0 (review I2)" "$([ $code = 0 ] && has "HELD (P-1093): row 1" && ! has "MISSED START" && has "(1 held by the build-lane cap)" && echo 1)" "$code $out"
BUILD_LIVE="$T/four.json" run started --started "$T/held.tsv"
ok "started: with a free slot the unstarted build row is a MISSED START again" "$([ $code = 1 ] && has "MISSED START: row 1" && ! has "HELD" && echo 1)" "$code $out"
lane "/next runtime fix main red
Tag: P-214" > "$T/briefs/n-1.md"; BUILD_LIVE="$T/five.json" run plan
ok "plan lists a P-214 build row while 5 build lanes run (exempt)" "$([ $code = 0 ] && grep -q '^1	fix' <<<"$out" && echo 1)" "$code $out"
lane "/next runtime" > "$T/briefs/n-1.md"
list "$R1" "$R2" "$R3" "$V4"; run plan
ok "plan leaves out a void row (P-1043)" "$([ $code = 0 ] && [ "$(wc -l <<<"$out" | tr -d " ")" = 3 ] && ! grep -q '^4	' <<<"$out" && echo 1)" "$out"
printf '1\tsession_01AbCdEfGhIjKlMnOpQrStUv\t05:40 IST\n2\tsession_01BcDeFgHiJkLmNoPqRsTuVw\t05:41 IST\n3\tlocal_4a3acdba-6cda-4023-bf26-d3bc17e2634d\t05:42 IST\n' > "$T/SV.tsv"
run started --started "$T/SV.tsv"
ok "started neither needs nor counts a void row (P-1043)" "$([ $code = 0 ] && has "3 of 3 rows started (1 void)" && ! has "MISSED" && echo 1)" "$out"
list "$R1" "$R2" "$R3" '| 4 | standby-lead | Lead 80 | briefs/n-4.md | avoid |'; run started --started "$T/SV.tsv"
ok "only a cell that begins with the word void is void" "$([ $code = 1 ] && has "MISSED START: row 4" && echo 1)" "$out"

list "$R1" "$R2" "$R3" "$R4"; G="$T/repo"; D="$G/$PRODREL/night"; mkdir -p "$D"; cp -R "$T/briefs" "$T/L.md" "$D/"; mv "$D/L.md" "$D/NIGHT-LIST.md"
git -C "$G" init -q && git -C "$G" add -A && git -C "$G" -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -qm n
rm "$D/briefs/n-4.md"   # gone from disk, still in the commit: --ref reads git, not the working files
out=$(cd "$G" && python3 -I "$NL" check --ref HEAD 2>&1); code=$?
ok "--ref reads the list and its briefs through git at that ref" "$([ $code = 0 ] && has "4 rows, ready" && echo 1)" "$code $out"
out=$(cd "$G" && python3 -I "$NL" check --ref no-such-ref 2>&1); code=$?
ok "--ref at a ref with no list says so and fails" "$([ $code = 1 ] && has "no night list" && echo 1)" "$out"
out=$(cd "$G" && python3 -I "$NL" plan --ref HEAD 2>&1); code=$?; b4=$(awk -F'\t' '$1==4{print $4}' <<<"$out")
ok "plan --ref names each brief as <ref>:<path>, read through git, not the working copy (R1-I4)" "$([ $code = 0 ] && [ "$b4" = "HEAD:$PRODREL/night/briefs/n-4.md" ] && (cd "$G" && git show "$b4" | grep -q "Lead 80") && echo 1)" "$out"

# Review round 1 (Changes, c39780a7fe): each Important and Nit has its failing case
list "$R1" '| 1 | qa-poll | PR #6105 | briefs/n-2.md | |' "$R3" "$R4"; run check
ok "two rows with one number are refused (R1-I1)" "$([ $code = 1 ] && has 'row "1": every row has its own number' && echo 1)" "$out"
printf '1\t%s\t05:40 IST\n3\t%s\t\n4\t%s\t\n' "$S1" "$L1" "$L2" > "$T/S1.tsv"; run started --started "$T/S1.tsv"
ok "started refuses a list whose row numbers repeat (R1-I1)" "$([ $code = 1 ] && has "nothing counted" && echo 1)" "$out"
list "$R1" "$R2" "$R3" "$R4" '| 5 | fix | /next forms | briefs/n-5.md |'; run check
ok "a table line of 4 cells is refused, not dropped (R1-I2)" "$([ $code = 1 ] && has "5 cells): | 5 | fix" && echo 1)" "$out"
list "$R1" "$R2" "$R3" "$R4" '5 | fix | /next forms | briefs/n-5.md | |'; run check
ok "a table line with no leading | is refused, not dropped (R1-I2)" "$([ $code = 1 ] && has "5 cells): 5 | fix" && echo 1)" "$out"
list "$R1" "$R2" "$R3" '| 4 | standby-lead | Lead 80 | briefs/n-4.md | refused session_limit |'; run started
ok "a Started cell not starting with a real session id is a missed start (R1-I3)" "$([ $code = 1 ] && has "MISSED START: row 4" && echo 1)" "$out"
printf '1\tsession_limit\t\n2\tsession_01x\t\n3\t%sx9\t\n4\t%s\t\n' "$L1" "$L2" > "$T/S2.tsv"; list "$R1" "$R2" "$R3" "$R4"; run started --started "$T/S2.tsv"
ok "ids not of a real session's shape are missed starts (R1-I3)" "$([ $code = 1 ] && has "MISSED START: row 1" && has "MISSED START: row 2" && has "MISSED START: row 3" && ! has "row 4 (" && echo 1)" "$out"
printf '1\t%s\t\n2\t%s\t\n3\t%s\t\n4\t%s\t\n' "$S1" "$S1" "$L1" "$L2" > "$T/S3.tsv"; run started --started "$T/S3.tsv"
ok "one session id for two rows fails (R1-I3)" "$([ $code = 1 ] && has "rows 1, 2 share one session" && echo 1)" "$out"
NIGHT=none list "$R1" "$R2" "$R3" "$R4"; run check
ok "rows under Night: none are refused (R1-N1)" "$([ $code = 1 ] && has '"Night: none" with 4 rows' && echo 1)" "$out"
list "$R1" "$R2" "$R3" "$R4" '| 5 | fix | /next forms | ./briefs/n-1.md | |'; run check
ok "./briefs/x and briefs/x are one brief (R1-N2)" "$([ $code = 1 ] && has "row 5: same brief as row 1" && echo 1)" "$out"

printf '1\t%s_x\t\n2\t%s\t\n3\t%s\t\n4\tsession_01BcDeFgHiJkLmNoPqRsTuVw\t\n' "$S1" "$L1" "$L2" > "$T/S4.tsv"; list "$R1" "$R2" "$R3" "$R4"; run started --started "$T/S4.tsv"
ok "an id followed by _ is not a real session id (R2-1)" "$([ $code = 1 ] && has "MISSED START: row 1" && ! has "row 2 (" && echo 1)" "$out"
list "$R1" "$R2" "$R3" "$R4"; sed -i.bak 's/^| # | Kind |/| # | kind |/' "$T/L.md"; run check
ok "a lowercase table header still finds the rows in check (R2-2)" "$([ $code = 0 ] && has "4 rows, ready" && echo 1)" "$out"
run started
ok "a lowercase table header still finds the rows in started (R2-2)" "$([ $code = 1 ] && has "0 of 4 rows started" && echo 1)" "$out"
# 13 Dec: briefs committed 12 Dec 17:24 IST that read main at 17:22 were refused from 05:22 IST the next day as "ahead of
# the clock", which turned fast red on every pull request. The time is judged against the brief's commit time.
G="$T/git"; mkdir -p "$G/briefs"; git -C "$G" init -q; git -C "$G" config user.email t@t; git -C "$G" config user.name t
gc() { GIT_AUTHOR_DATE="$1" GIT_COMMITTER_DATE="$1" git -C "$G" commit -qm "$2"; }
echo x > "$G/x"; git -C "$G" add -A; gc "2026-12-12T17:20:00+05:30" base; GS=$(git -C "$G" rev-parse --short=10 HEAD)
git -C "$G" update-ref refs/remotes/origin/main HEAD
for i in 1 2 3 4; do lane "$(sed -n 1p "$T/briefs/n-$i.md")" "Duplicate check: read origin/main $GS at 17:22 IST; none" > "$G/briefs/n-$i.md"; done
list "$R1" "$R2" "$R3" "$R4"; cp "$T/L.md" "$G/L.md"
git -C "$G" add -A; gc "2026-12-12T17:24:00+05:30" briefs
NEXT8=$(date -d '2026-12-13T08:00:00+05:30' +%s 2>/dev/null || date -j -f '%Y-%m-%dT%H:%M:%S%z' '2026-12-13T08:00:00+0530' +%s)
gr() { out=$(cd "$G" && BRIEF_NOW=$NEXT8 python3 -I "$NL" check --list "$G/L.md" 2>&1); code=$?; }
gr; ok "a brief committed 12 Dec 17:24 that read main at 17:22 still passes on 13 Dec at 08:00 (13 Dec fix)" "$([ $code = 0 ] && echo 1)" "$code $out"
sed -i.bak 's/at 17:22 IST/at 17:40 IST/' "$G/briefs/n-1.md"; rm -f "$G/briefs/n-1.md.bak"; git -C "$G" add -A; gc "2026-12-12T17:24:30+05:30" guess
gr; ok "a brief committed at 17:24 that claims a read at 17:40 is still refused as a guess" "$([ $code = 1 ] && has "ahead of the clock (17:24 IST)" && echo 1)" "$code $out"
sed -i.bak 's/at 17:40 IST/at 17:22 IST/' "$G/briefs/n-1.md"; rm -f "$G/briefs/n-1.md.bak"
gr; ok "an uncommitted brief is judged against the clock now (13 Dec 08:00: 17:22 is ahead)" "$([ $code = 1 ] && has "ahead of the clock (08:00 IST)" && echo 1)" "$code $out"
for f in NIGHT-LIST.md TEMPLATE.md; do
  out=$(python3 -I "$NL" check --list "$PROD/night/$f" 2>&1); code=$?
  ok "the repository's night/$f passes check" "$([ $code = 0 ] && echo 1)" "$out"
done
ok "the desk skill runs night-list.py check, plan and started on night/NIGHT-LIST.md" "$(f="$ROOT/.claude/skills/desk/SKILL.md"; grep -q 'night/NIGHT-LIST.md' "$f" && grep -q 'night-list.py check' "$f" && grep -q 'night-list.py plan' "$f" && grep -q 'night-list.py started' "$f" && echo 1)" "desk SKILL.md"
ok "the Lead's rules (rules/tech-lead.md) write the night list" "$(grep -q 'night/NIGHT-LIST.md' "$PROD/rules/tech-lead.md" && echo 1)" "rules/tech-lead.md"
finish
