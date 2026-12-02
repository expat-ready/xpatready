#!/usr/bin/env bash
# enforcer.sh — founder A529/P-881, A530, A531 (1 Dec 2026): 15 read-only checks, in the founder's order, from STATE
# "Start here" (A520 manual sweep) and plan-24h-2026-12-01-lead9.md §8; A553 (founder 1 Dec, "Yes, add all 5") adds
# C16-C20: building lanes, the start-lanes reminder, outside-dependency dates, founder-pending items, disk 25 GB with a
# read-only list of finished Enforcer sessions (the Lead archives them; founder 2 Dec 12:0x IST, "Yes, keep read-only").
# Each check prints exactly one line:
#   PASS Cnn name: what was seen
#   FAIL Cnn name: what is wrong -> who: step              (🟡 the Lead does it by hand)
#   FAIL Cnn red name: what is wrong -> who: step          (🔴 also a push to the founder)
# A check that cannot read its facts FAILs ("unreadable"), never a silent PASS. Then the report block for the Lead, and a
# "PUSH:" line only when the founder gets a push (any red FAIL, the 09/13/17/21 IST report run, or the 08:00/20:00
# start-lanes reminder); a "DESK:" line when the Founder desk must ask the founder for "start lanes" (C16 red, C17), with
# the founder-pending list. Exit = FAIL count.
# Changes nothing except its own stamp ref refs/heads/enforcer/stamp (A530 (4); empty tree, fast-forward, never forced)
# and its scratch clone. GitHub: GET calls through existing tools (sle-watch.py, queue-blocked.py, queue-red.py,
# qa-due.sh, after-read-owed.sh) and curl. Reused, not rewritten (A529 freeze).
#   bash enforcer.sh --weekly PCT --sessions FILE --desk FILE [--clone DIR] [--main-copy DIR] [--no-stamp]
#   bash enforcer.sh --self-test          C02 and C16-C20 on fake files (no network); exit 0 when all pass
#     --weekly    "Weekly · all models" percent from get_usage           (C15)
#     --sessions  list_sessions output, verbatim JSON (limit 100)         (C07, C08, C16, C20)
#     --desk      list_events of the Founder desk, limit 2, verbatim      (C08)
# A check is removed when GitHub or a hook enforces it (A529); never more than 20 (A529's 15, raised by A553's five).
# Never pauses a builder (A553).
set -u
SELF=0; WEEKLY=""; SESS=""; DESK=""; CLONE="${TMPDIR:-/tmp}/enforcer-run"; MAIN="$HOME/Desktop/Xpatready"; STAMP=1
REPO=expat-ready/xpatready; DESK_ID=local_2b157946-8b5a-45ff-8a54-cc84ebe87f9d
LW="${LEAD_WATCH_STATE_DIR:-/private/tmp/claude-$(id -u)/lead-watch}"
while [ $# -gt 0 ]; do case "$1" in
  --weekly) WEEKLY=$2; shift 2;; --sessions) SESS=$2; shift 2;; --desk) DESK=$2; shift 2;;
  --clone) CLONE=$2; shift 2;; --main-copy) MAIN=$2; shift 2;; --no-stamp) STAMP=0; shift;; --self-test) SELF=1; shift;;
  *) echo "usage: enforcer.sh --weekly PCT --sessions FILE --desk FILE [--clone DIR] [--main-copy DIR] [--no-stamp]" >&2; exit 2;; esac; done
abs() { [ -n "$1" ] && [ -e "$1" ] && echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")" || echo "$1"; }
SESS=$(abs "$SESS"); DESK=$(abs "$DESK")   # the script works inside its clone below
P=ai-workers/problem-1-pathway-setup-and-form-filling/product
NC=20   # checks in this list (the report's "n/20")
LINES=""; fails=0; reds=0
emit() { echo "$1"; LINES="$LINES$1"$'\n'; }
pass() { emit "PASS $1 $2: $3"; }
fail() { emit "FAIL $1 $2: $3"; fails=$((fails + 1)); }
red()  { emit "FAIL $1 red $2: $3"; fails=$((fails + 1)); reds=$((reds + 1)); }

# C02 the prompt gate is off: .git/lead-sync-refused in the Lead's copy (lead-sync.sh writes it when it refuses;
# lead-sync-gate.sh then blocks every prompt there). On = red and one founder push per trip (founder A540 (6)): the trip
# is keyed on the marker's first line (refuse() rewriting the same reason is the same trip; reviewer, round 5), carried
# as "gate-trip <key>" from stamp to stamp while the marker exists; a later run on the same trip is a FAIL without red
# (no second push). A different reason, or the same one after the gate was lifted (a run without the marker), is red.
GATE=""
c02() {   # $1 the Lead's copy, $2 the previous stamp's message
  local m="$1/.git/lead-sync-refused" trip seen fix
  fix="founder: in Terminal run: cd ~/Desktop/Xpatready && bash $P/tools/lead-sync.sh start"
  if [ -s "$m" ]; then
    trip=$(head -1 "$m" | shasum | cut -c1-10); GATE="gate-trip $trip"
    seen=$(sed -nE 's/.*gate-trip ([0-9a-f]{10}).*/\1/p' <<<"$2" | head -1)
    if [ "$seen" = "$trip" ]; then fail C02 prompt-gate "still on ($(head -c 80 "$m" | tr '\n' ' ')), the founder was pushed at the trip -> $fix"
    else red C02 prompt-gate "on ($(head -c 120 "$m" | tr '\n' ' ')) -> $fix"; fi
  elif [ -d "$1/.git" ]; then pass C02 prompt-gate "off"
  else fail C02 prompt-gate "unreadable: $1/.git not found -> Lead: check the main copy path"; fi
}
# A553 (founder 1 Dec, "Yes, add all 5"): C16-C20. Each takes its facts as arguments (the self-test feeds fake ones) and
# sets the stamp marker it carries to the next run. IST from an epoch, portable (the self-test runs on Linux too).
istf() { python3 -I -c 'import sys,datetime as d; print(d.datetime.fromtimestamp(int(sys.argv[1]), d.timezone(d.timedelta(hours=5, minutes=30))).strftime(sys.argv[2]))' "$1" "$2"; }
LOW=""; LDESK=""; REMIND=""; REMTXT=""; DEPS=""; FINISHED=""; PENDING=""; DESKTXT=""
# Sessions that are not building lanes: the Lead and standbys, the Founder and strategy desks, the Enforcer, qa, CTO review.
NOTLANE='^(Lead\b|Founder desk|Strategy desk|Enforcer\b|qa\b|CTO\b)'
jqt='def t: try ((. // "") | sub("\\.[0-9]+"; "") | sub("\\+00:00$"; "Z") | fromdateiso8601) catch 0;'

# C16 at least 5 building lanes: list_sessions rows not archived, not a desk/Lead/Enforcer/qa, running or active in 20 min.
# Under 5: a FAIL for the Lead, with "lanes-low <first epoch>" in the stamp; under 5 for 30 min: red, and the Founder desk
# asks the founder for "start lanes" (DESK line), at most once an hour ("lanes-desk <epoch>" in the stamp; review of #4613).
# The count sits after the arrow, so 3 -> 4 lanes is not a new red finding (the push signature is the text before it).
# Never pauses a builder.
c16() {   # $1 sessions JSON, $2 now epoch, $3 previous stamp message
  local n since m
  n=$(jq -r --argjson now "$2" --arg nl "$NOTLANE" "$jqt"'[.[] | select(.isArchived != true) | select((.title // "") != "" and ((.title // "") | test($nl; "i") | not))
      | select(.isRunning == true or ((.lastActivityAt | t) > $now - 1200))] | length' "$1" 2>/dev/null)
  if ! [[ "$n" =~ ^[0-9]+$ ]]; then fail C16 lanes-low "unreadable: --sessions file -> Lead: count building lanes in claude.ai"; return; fi
  if [ "$n" -ge 5 ]; then pass C16 lanes-low "$n building lanes (5 or more)"; return; fi
  since=$(sed -nE 's/.*lanes-low ([0-9]{10}).*/\1/p' <<<"$3" | head -1)
  [ -n "$since" ] && [ "$since" -le "$2" ] || since=$2
  LOW="lanes-low $since"; m=$(( ($2 - since) / 60 ))
  if [ "$m" -ge 30 ]; then red C16 lanes-low "under 5 building lanes for $m min -> founder desk: $n building: ask the founder to say \"start lanes\""
    local ds; ds=$(sed -nE 's/.*lanes-desk ([0-9]{10}).*/\1/p' <<<"$3" | head -1)
    if [ -n "$ds" ] && [ "$ds" -le "$2" ] && [ $(( $2 - ds )) -lt 3600 ]; then LDESK="lanes-desk $ds"
    else LDESK="lanes-desk $2"; DESKTXT="${DESKTXT}🔴 $n building lanes for $m min (under 5): ask the founder to say \"start lanes\" · "; fi
  else fail C16 lanes-low "$n building lanes for $m min (under 5; red at 30 min) -> Lead: start lanes"; fi
}

# C17 the "start lanes" reminder at 08:00 and 20:00 IST: the first run in 07:50-08:19 (19:50-20:19) sends it once (PUSH and
# DESK lines; the stamp carries "remind <date>-<hour>"). Nothing to read, so it cannot FAIL.
c17() {   # $1 now epoch, $2 previous stamp message
  local hm key=""
  hm=$(istf "$1" %H%M)
  case "$hm" in 07[5-9]?|080?|081?) key="$(istf "$1" %Y-%m-%d)-08";; 19[5-9]?|200?|201?) key="$(istf "$1" %Y-%m-%d)-20";; esac
  if [ -z "$key" ]; then pass C17 start-lanes-reminder "next at 08:00 or 20:00 IST"; return; fi
  REMIND="remind $key"
  if grep -q "remind $key" <<<"$2"; then pass C17 start-lanes-reminder "the ${key##*-}:00 IST reminder was already sent"
  else pass C17 start-lanes-reminder "${key##*-}:00 IST reminder sent now"
    REMTXT="⏰ ${key##*-}:00 IST: say \"start lanes\" to the Founder desk"; DESKTXT="${DESKTXT}${REMTXT} · "; fi
}

# C18 outside dependencies (design/outside-dependencies.md, read by outside-deps-watch.py): overdue now (its ACT lines:
# start or decision date reached, blocked over 48 h or with no fallback) or a start or decision date within 2 days. The
# founder is pushed once a day, on the first run from 09:00 IST ("deps-pushed <date>" in the stamp); the Lead every run.
c18() {   # $1 outside-deps-watch.py, $2 register file ("" = its default), $3 now epoch, $4 previous stamp message
  local cur soon od sn day h rc
  cur=$(python3 -I "$1" ${2:+--file "$2"} --now "$(istf "$3" '%Y-%m-%d %H:%M')" 2>&1); rc=$?
  if [ "$rc" -eq 99 ] || ! grep -qE '^(ACT outside|outside:)' <<<"$cur"; then
    fail C18 outside-deps "unreadable (outside-deps-watch.py exit $rc): $(head -1 <<<"$cur" | cut -c1-100) -> Lead: fix design/outside-dependencies.md"; return; fi
  od=$(sed -nE 's/^ACT outside: ([0-9]+ [^:]+):.*/\1/p' <<<"$cur" | sort -un | awk '{printf "%s%s", (NR > 1 ? ", " : ""), $0}')
  soon=$(python3 -I "$1" ${2:+--file "$2"} --now "$(istf $(( $3 + 172800 )) '%Y-%m-%d %H:%M')" 2>/dev/null \
         | sed -nE 's/^ACT outside: ([0-9]+ [^:|]+): (start|decision) date ([0-9]+ [A-Za-z]+) reached.*/\1|\2 \3/p')   # "|", not \t: BSD sed writes a plain t
  sn=$(while IFS='|' read -r row what; do [ -n "$row" ] && ! grep -qF "ACT outside: $row: ${what%% *} date" <<<"$cur" && printf '%s (%s), ' "$row" "$what"; done <<<"$soon")
  sn=${sn%, }
  if [ -z "$od$sn" ]; then pass C18 outside-deps "no outside dependency overdue or due within 2 days"; return; fi
  local f="${od:+overdue: $od}${od:+${sn:+; }}${sn:+due within 2 days: $sn}"
  day=$(istf "$3" %Y-%m-%d); h=$(istf "$3" %H)
  if grep -q "deps-pushed $day" <<<"$4"; then DEPS="deps-pushed $day"
    fail C18 outside-deps "$f (the founder was pushed today) -> Lead: get each decided or its fallback taken (design/outside-dependencies.md)"
  elif [ "$((10#$h))" -ge 9 ]; then DEPS="deps-pushed $day"
    red C18 outside-deps "$f -> founder: decide today or take the fallback: $f"
  else fail C18 outside-deps "$f (the founder's push comes at 09:00 IST) -> Lead: get each decided or its fallback taken"; fi
}

# C19 founder-pending items, oldest first, in every report: founder asks in the Lead's STATE.md whose status waits on the
# founder (cockpit-data.py's state_needs, the board's own "Needs you" rule), plus the "Waiting on the founder" line. The
# list goes into the Lead's report block and every DESK line. FAILs only when it cannot be read.
c19() {   # $1 the Lead's STATE.md, $2 cockpit-data.py, $3 now epoch
  local out py
  grep -q '^## Founder asks' "$1" 2>/dev/null || {   # no section: unreadable, never a silent "nothing pending"
    fail C19 founder-pending "unreadable: no \"## Founder asks\" section in $1 -> Lead: list the founder-pending items by hand"; return; }
  # The Python is read into a variable, not written as a here-doc inside $( ): bash 3.2 (the Mac's /bin/bash) pairs the
  # quotes of a here-doc body inside a command substitution (review of #4613). Here-doc guard in the self-test.
  read -r -d '' py <<'PY' || true
import importlib.util as u, re, sys, datetime as d
st, cd, now = sys.argv[1], sys.argv[2], int(sys.argv[3])
s = u.spec_from_file_location("cockpit_data", cd); m = u.module_from_spec(s); s.loader.exec_module(m)
text = open(st, encoding="utf-8").read()
asks, _forf, wait = m.state_needs(text)
today = d.datetime.fromtimestamp(now, d.timezone(d.timedelta(hours=5, minutes=30))).date()
MON = {k: i + 1 for i, k in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}
when = {}
for line in text.splitlines():   # the ask's date: the first "30 Nov" in its row after the id cell
    c = [x.strip() for x in line.strip().strip("|").split("|")]
    if len(c) > 2 and line.startswith("| "):
        g = re.search(r"\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", " ".join(c[1:3]))
        if g:
            y = today.year
            try:
                t = d.date(y, MON[g.group(2).lower()], int(g.group(1)))
                t = t.replace(year=y - 1) if t > today + d.timedelta(days=31) else t
                when.setdefault(c[0], t)
            except ValueError:
                pass
far = d.date(9999, 1, 1)
items = sorted(asks, key=lambda a: (when.get(a["id"], far), a["id"]))
out = [f'{a["id"]} {when[a["id"]]:%d %b}: {a["line"]}' if a["id"] in when else f'{a["id"]} (undated): {a["line"]}' for a in items]
if wait and not re.fullmatch(r"\W*(nothing|none|-)\W*", wait, re.I):
    out.append(f"Waiting on the founder (undated): {wait}")
print("\n".join(" ".join(x.split())[:200] for x in out))
PY
  if ! out=$(python3 -I -c "$py" "$1" "$2" "$3" 2>&1); then fail C19 founder-pending "unreadable: $(tail -1 <<<"$out" | cut -c1-100) -> Lead: list the founder-pending items by hand"; return; fi
  PENDING=$out
  if [ -z "$out" ]; then pass C19 founder-pending "nothing pending on the founder"
  else pass C19 founder-pending "$(grep -c . <<<"$out") pending on the founder, oldest: $(head -1 <<<"$out" | cut -c1-80)"; fi
}

# C20 disk 25 GB free or more (C14 stays red under 10), and a read-only list of finished Enforcer sessions (not running,
# not archived, quiet over 60 min) for the Lead to archive: the Enforcer archives nothing (founder 2 Dec 12:0x IST, "Yes,
# keep read-only"). The list rides in C20's line and the report block; PASS or FAIL comes from the disk alone.
c20() {   # $1 free GB, $2 sessions JSON, $3 now epoch
  local a
  FINISHED=$(jq -r --argjson now "$3" "$jqt"'[.[] | select(.isArchived != true and .isRunning != true) | select((.title // "") | test("^Enforcer\\b"))
        | select((.lastActivityAt | t) > 0 and (.lastActivityAt | t) < $now - 3600) | .sessionId] | join(" ")' "$2" 2>/dev/null) || FINISHED="?"
  if [ "$FINISHED" = "?" ]; then a="; finished Enforcer sessions unreadable (--sessions)"
  elif [ -n "$FINISHED" ]; then a="; $(wc -w <<<"$FINISHED" | tr -d ' ') finished Enforcer sessions for the Lead to archive"
  else a="; no finished Enforcer session to archive"; fi
  if ! [[ "$1" =~ ^[0-9]+$ ]]; then fail C20 disk-25 "unreadable: free disk$a -> Lead: check disk"
  elif [ "$1" -lt 25 ]; then fail C20 disk-25 "$1 GB free (under 25; C14 is red under 10)$a -> Lead: free space (disk.sh) now"
  else pass C20 disk-25 "$1 GB free (25 or more)$a"; fi
}

if [ "$SELF" -eq 1 ]; then   # fake Lead copies under $TMPDIR; prints one ok/FAILED line per case
  d=$(mktemp -d "${TMPDIR:-/tmp}/enf-selftest.XXXXXX") && mkdir -p "$d/.git" || exit 2; bad=0
  t() { local want=$1 prev=$2 got; got=$(c02 "$d" "$prev"); case "$got" in "$want"*) echo "ok      $3";; *) echo "FAILED  $3: got: $got"; bad=1;; esac; }
  t "PASS C02 prompt-gate: off" "" "no marker: PASS"
  printf 'REFUSED (E1, Lead copy not on main): test\n' > "$d/.git/lead-sync-refused"
  tr1=$(head -1 "$d/.git/lead-sync-refused" | shasum | cut -c1-10)
  t "FAIL C02 red prompt-gate: on (REFUSED" "enforcer 01 Dec epoch 1: 0 FAIL" "marker, first run of the trip: red (one push)"
  c02 "$d" "" >/dev/null; [ "$GATE" = "gate-trip $tr1" ] && echo "ok      the stamp records gate-trip $tr1" || { echo "FAILED  stamp marker: $GATE"; bad=1; }
  t "FAIL C02 prompt-gate: still on" "enforcer x: 1 FAIL (1 red) gate-trip $tr1" "same trip on the next run: FAIL, not red (no second push)"
  printf 'REFUSED (E1, Lead copy not on main): test\nsecond line changed\n' > "$d/.git/lead-sync-refused"
  t "FAIL C02 prompt-gate: still on" "gate-trip $tr1" "refuse() rewrote the same reason: same trip, no push"
  printf 'REFUSED (E1): another reason\n' > "$d/.git/lead-sync-refused"
  t "FAIL C02 red prompt-gate: on (REFUSED" "gate-trip $tr1" "a different reason: red again"
  printf 'REFUSED (E1, Lead copy not on main): test\n' > "$d/.git/lead-sync-refused"
  t "FAIL C02 red prompt-gate: on (REFUSED" "enforcer x: 0 FAIL (0 red)" "same reason after a run without the marker (gate lifted): red again"
  : > "$d/.git/lead-sync-refused"; t "PASS C02 prompt-gate: off" "gate-trip $tr1" "empty marker (gate lifted): PASS"
  # C16-C20 (A553) on fake sessions, register and STATE; E = 2 Dec 2026 10:00 IST. Each case: want-prefix, name, command.
  E=1796185800; iso() { python3 -I -c 'import sys,datetime as d; print(d.datetime.fromtimestamp(int(sys.argv[1]), d.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.123Z"))' "$1"; }
  rs() { LOW=""; LDESK=""; REMIND=""; REMTXT=""; DEPS=""; FINISHED=""; PENDING=""; DESKTXT=""; }
  c() { local want=$1 name=$2 got; shift 2; rs; "$@" > "$d/o" 2>&1; got=$(cat "$d/o")
    case "$got" in "$want"*) echo "ok      $name";; *) echo "FAILED  $name: got: $got"; bad=1;; esac; }
  is() { [ "$1" = "$2" ] && echo "ok      $3" || { echo "FAILED  $3: got '$1', want '$2'"; bad=1; }; }
  ses() { local out="[" sep="" r; for r in "$@"; do IFS='|' read -r id title run arch agos <<<"$r"
      out="$out$sep{\"sessionId\":\"$id\",\"title\":\"$title\",\"isRunning\":$run,\"isArchived\":$arch,\"lastActivityAt\":\"$(iso $((E - agos)))\"}"; sep=","; done; echo "$out]"; }
  ses "l1|screens A|true|false|60" "l2|forms B|false|false|300" "l3|runtime C|true|false|0" "l4|evidence D|true|false|0" "l5|PF-9 lane|false|false|900" \
      "x1|Lead 19 · 2 Dec|true|false|0" "x2|Founder desk|true|false|0" "x3|Enforcer 2 Dec 09:59|true|false|0" "x4|qa 1 after-merge|true|false|0" > "$d/s5.json"
  ses "l1|screens A|true|false|60" "l2|forms B|false|false|7200" "l3|runtime C|true|false|0" "l4|evidence D|true|true|0" "l5|PF-9 lane|false|false|900" \
      "x1|Lead 19|true|false|0" "x2|Founder desk|true|false|0" "x3|Enforcer|true|false|0" "x4|qa 2|true|false|0" "x5|Strategy desk|true|false|0" > "$d/s3.json"
  c "PASS C16 lanes-low: 5 building lanes" "C16: 5 lanes running or active in 20 min (desks, Lead, Enforcer, qa not counted): PASS" c16 "$d/s5.json" "$E" ""
  c "FAIL C16 lanes-low: 3 building lanes for 0 min (under 5; red at 30 min) -> Lead: start lanes" "C16: 3 lanes (one archived, one quiet 2 h): FAIL for the Lead" c16 "$d/s3.json" "$E" ""
  is "$LOW" "lanes-low $E" "C16: the stamp records lanes-low <first epoch>"
  c "FAIL C16 lanes-low: 3 building lanes for 29 min" "C16: under 5 for 29 min: still yellow" c16 "$d/s3.json" "$E" "enforcer x: 1 FAIL lanes-low $((E - 1740))"
  c "FAIL C16 red lanes-low: under 5 building lanes for 30 min -> founder desk: 3 building: ask the founder to say \"start lanes\"" "C16: under 5 for 30 min: red, the count after the arrow" c16 "$d/s3.json" "$E" "lanes-low $((E - 1800))"
  case "$DESKTXT" in *'"start lanes"'*) echo "ok      C16 red: a DESK line asks for start lanes";; *) echo "FAILED  C16 DESK text: $DESKTXT"; bad=1;; esac
  is "$LOW|$LDESK" "lanes-low $((E - 1800))|lanes-desk $E" "C16: the first epoch is carried, the desk time recorded"
  c "FAIL C16 red lanes-low" "C16: 15 min later, still red" c16 "$d/s3.json" $((E + 900)) "lanes-low $((E - 1800)) lanes-desk $E"
  is "$DESKTXT|$LDESK" "|lanes-desk $E" "C16: no second DESK line inside the hour (review of #4613)"
  c "FAIL C16 red lanes-low" "C16: an hour later" c16 "$d/s3.json" $((E + 3600)) "lanes-low $((E - 1800)) lanes-desk $E"
  case "$DESKTXT" in *'"start lanes"'*) echo "ok      C16: the DESK line again after 60 min";; *) echo "FAILED  C16 DESK after 60 min: $DESKTXT"; bad=1;; esac
  ses "l1|Leaderboard lane|true|false|0" "l2|CTOR lane|true|false|0" "l3|a|true|false|0" "l4|b|true|false|0" "l5||true|false|0" "x1|Lead 4 standby|true|false|0" > "$d/sw.json"
  c "FAIL C16 lanes-low: 4 building lanes" "C16: Leaderboard/CTOR titles are lanes, an untitled session and Lead 4 are not" c16 "$d/sw.json" "$E" ""
  c "PASS C16 lanes-low: 5 building" "C16: back to 5: PASS, the low mark dropped" c16 "$d/s5.json" "$E" "lanes-low $((E - 1800))"; is "$LOW" "" "C16: no lanes-low in the stamp once 5 build"
  echo 'not json' > "$d/bad.json"; c "FAIL C16 lanes-low: unreadable" "C16: unreadable sessions: FAIL, never a silent PASS" c16 "$d/bad.json" "$E" ""

  c "PASS C17 start-lanes-reminder: 08:00 IST reminder sent now" "C17: the 07:59 run sends the 08:00 reminder" c17 $((E - 7260)) ""
  is "$REMIND|$REMTXT" "remind 2026-12-02-08|⏰ 08:00 IST: say \"start lanes\" to the Founder desk" "C17: stamp marker and push text"
  c "PASS C17 start-lanes-reminder: the 08:00 IST reminder was already sent" "C17: the 08:14 run does not send it twice" c17 $((E - 6360)) "x remind 2026-12-02-08"
  [ -z "$REMTXT" ] && echo "ok      C17: no second push" || { echo "FAILED  C17 second push: $REMTXT"; bad=1; }
  c "PASS C17 start-lanes-reminder: 20:00 IST reminder sent now" "C17: the 20:05 run sends the 20:00 one" c17 $((E + 36300)) "remind 2026-12-02-08"
  c "PASS C17 start-lanes-reminder: next at" "C17: 10:00: nothing to send" c17 "$E" ""

  R="$(cd "$(dirname "$0")/../../.." 2>/dev/null && pwd)/$P/tools"
  if [ -f "$R/outside-deps-watch.py" ] && [ -f "$R/cockpit-data.py" ]; then
    h='| # | Provider · what | Lead time | Needed by | Start | Owner | Status (02 Dec 09:00 IST) | Decision date · fallback |'
    printf '%s\n|---|---|---|---|---|---|---|---|\n%s\n%s\n%s\n%s\n' "$h" '| 1 | Alpha · domain | x | y | started 20 Nov | founder | open | 30 Nov · fb |' \
      '| 2 | Beta · keys | x | y | started 20 Nov | founder | open | 4 Dec · fb |' '| 3 | Gamma · oauth | x | y | started 20 Nov | founder | open | 20 Dec · fb |' \
      '| 4 | Delta · sandbox | x | y | now | founder | **done**: key stored | 1 Dec · fb |' > "$d/deps.md"
    printf '%s\n|---|---|---|---|---|---|---|---|\n%s\n' "$h" '| 3 | Gamma · oauth | x | y | started 20 Nov | founder | open | 20 Dec · fb |' > "$d/deps-ok.md"
    c "FAIL C18 red outside-deps: overdue: 1 Alpha; due within 2 days: 2 Beta (decision 04 Dec) -> founder: decide today or take the fallback" \
      "C18: overdue and 2 days before (a **done** row is quiet): red at 10:00, the founder pushed" c18 "$R/outside-deps-watch.py" "$d/deps.md" "$E" ""
    is "$DEPS" "deps-pushed 2026-12-02" "C18: the stamp records deps-pushed <date>"
    c "FAIL C18 outside-deps: overdue: 1 Alpha; due within 2 days: 2 Beta (decision 04 Dec) (the founder was pushed today)" "C18: later the same day: FAIL, no second push" \
      c18 "$R/outside-deps-watch.py" "$d/deps.md" $((E + 3600)) "deps-pushed 2026-12-02"
    c "FAIL C18 red outside-deps: overdue: 1 Alpha" "C18: next day: red again (daily)" c18 "$R/outside-deps-watch.py" "$d/deps.md" $((E + 86400)) "deps-pushed 2026-12-02"
    c "FAIL C18 outside-deps: overdue: 1 Alpha; due within 2 days: 2 Beta (decision 04 Dec) (the founder's push comes at 09:00 IST)" "C18: 08:00: FAIL, the push waits for 09:00" \
      c18 "$R/outside-deps-watch.py" "$d/deps.md" $((E - 7200)) ""
    printf '%s\n|---|---|---|---|---|---|---|---|\n%s\n' "$h" '| 5 | Ep[s]ilon (x) · a | x | y | started 20 Nov | founder | open | 30 Nov · fb |' > "$d/deps-re.md"
    c "FAIL C18 red outside-deps: overdue: 5 Ep[s]ilon (x) -> founder" "C18: a provider name with [ and ( is listed once (fixed-string match), not again as due within 2 days" c18 "$R/outside-deps-watch.py" "$d/deps-re.md" "$E" ""
    c "PASS C18 outside-deps: no outside dependency" "C18: a date 18 days out: PASS" c18 "$R/outside-deps-watch.py" "$d/deps-ok.md" "$E" ""
    c "FAIL C18 outside-deps: unreadable" "C18: missing register: FAIL" c18 "$R/outside-deps-watch.py" "$d/none.md" "$E" ""

    printf '%s\n' '## Founder asks (P-450 (4))' '| # | Ask (IST) | Status |' '|---|---|---|' \
      '| A9 | 2 Dec 09:1x | pick a signing vendor | waits on the founder'"'"'s decision by 5 Dec |' '| A3 | 28 Nov 10:0x | Stripe test keys | needs the founder to put the keys in the Mac |' \
      '| A5 | 30 Nov 08:00 | factory page | Lead 2 answering |' '| A7 | 29 Nov | a vendor | decided 29 Nov |' '' '## Start here' > "$d/STATE.md"
    c "PASS C19 founder-pending: 2 pending on the founder, oldest: A3 28 Nov" "C19: asks waiting on the founder, oldest first (Lead-owned and decided rows left out)" c19 "$d/STATE.md" "$R/cockpit-data.py" "$E"
    is "$(cut -d: -f1 <<<"$PENDING" | paste -sd, -)" "A3 28 Nov,A9 02 Dec" "C19: the list is oldest first"
    printf '## Founder asks\n| # | Ask | Status |\n|---|---|---|\n| A5 | 30 Nov | x | Lead answering |\n' > "$d/S0.md"
    c "PASS C19 founder-pending: nothing pending" "C19: nothing waits on the founder: PASS" c19 "$d/S0.md" "$R/cockpit-data.py" "$E"
    c "FAIL C19 founder-pending: unreadable" "C19: STATE.md missing: FAIL" c19 "$d/missing.md" "$R/cockpit-data.py" "$E"
    printf '## Start here\n| A5 | 30 Nov | x | waits on the founder |\n' > "$d/S1.md"
    c "FAIL C19 founder-pending: unreadable: no \"## Founder asks\" section" "C19: no Founder asks section: FAIL, not a silent PASS" c19 "$d/S1.md" "$R/cockpit-data.py" "$E"
  else echo "skip    C18, C19: no product tools at $R (run the self-test in the repository)"; fi

  ses "e1|Enforcer 2 Dec 07:59|false|false|7200" "e2|Enforcer 2 Dec 09:59|true|false|0" "e3|Enforcer 1 Dec|false|true|90000" "e4|Enforcer 2 Dec 09:29|false|false|1500" \
      "l1|screens A|false|false|7200" > "$d/se.json"
  c "PASS C20 disk-25: 30 GB free (25 or more); 1 finished Enforcer sessions for the Lead to archive" "C20: 30 GB: PASS, finished sessions listed" c20 30 "$d/se.json" "$E"
  is "$FINISHED" "e1" "C20: lists only the finished Enforcer session (not running, archived, under 60 min or a lane)"
  c "FAIL C20 disk-25: 24 GB free (under 25; C14 is red under 10); 1 finished" "C20: under 25 GB: FAIL" c20 24 "$d/se.json" "$E"
  ses "l1|screens A|false|false|7200" > "$d/se0.json"
  c "PASS C20 disk-25: 30 GB free (25 or more); no finished Enforcer session" "C20: nothing to archive: PASS" c20 30 "$d/se0.json" "$E"
  c "PASS C20 disk-25: 30 GB free (25 or more); finished Enforcer sessions unreadable" "C20: unreadable sessions: the disk still decides" c20 30 "$d/bad.json" "$E"
  c "FAIL C20 disk-25: unreadable: free disk" "C20: no df answer: FAIL" c20 "" "$d/se.json" "$E"
  pt=$(grep -vF 'portability guard' "$0" | grep -nE "sed [^|]*s/.*\\\\[tn][^a-z]*/" | head -1)   # portability guard: BSD sed writes \t and \n in a replacement as t and n
  [ -z "$pt" ] && echo "ok      portable: no sed replacement uses \\t or \\n" || { echo "FAILED  portable: a sed replacement uses \\t or \\n (BSD sed on the Mac): $pt"; bad=1; }   # portability guard
  hd=$(awk -v q="'" '   # here-doc guard: a here-doc body inside a command substitution needs an even count of q (bash 3.2)
    t != "" && $0 == t { if (n % 2) print s; t = ""; next }
    t != "" { n += gsub(q, q); next }
    index($0, "$(") && (i = index($0, "<<" q)) { r = substr($0, i + 3); t = substr(r, 1, index(r, q) - 1); n = 0; s = FNR }' "$0")
  [ -z "$hd" ] && echo "ok      portable: every here-doc inside \$( ) has balanced quotes (bash 3.2)" || { echo "FAILED  portable: here-doc inside \$( ) at line $hd has an odd count of ' (bash 3.2 cannot parse it)"; bad=1; }
  ro=$(grep -vF 'read-only guard' "$0" "$(dirname "$0")/SKILL.md" 2>/dev/null | grep -E 'archive_session|ARCHIVE[=:]')   # read-only guard (founder 2 Dec, "Yes, keep read-only")
  [ -z "$ro" ] && echo "ok      read-only: no archive step in the script or SKILL.md" || { echo "FAILED  read-only: an archive step is back: $(head -1 <<<"$ro")"; bad=1; }   # read-only guard
  # SKILL.md beside this script (in the repository): its front matter must parse as YAML (review round 7: a bare ": "
  # in the description broke it). The downloaded copy in $TMPDIR has no SKILL.md beside it: said, never a silent pass.
  sk="$(cd "$(dirname "$0")" && pwd)/SKILL.md"
  if [ -f "$sk" ]; then
    if fm=$(python3 -I -c 'import sys, yaml
t = open(sys.argv[1]).read().split("---")
try: d = yaml.safe_load(t[1]) if len(t) > 2 and t[0].strip() == "" else None
except yaml.YAMLError as x: sys.exit(" ".join(str(x).split())[:160])
assert isinstance(d, dict) and d.get("name") == "enforcer" and isinstance(d.get("description"), str), "no name/description mapping"
print("name %s, description %d chars" % (d["name"], len(d["description"])))' "$sk" 2>&1); then echo "ok      SKILL.md front matter parses ($fm)"
    else echo "FAILED  SKILL.md front matter: $(head -1 <<<"$fm")"; bad=1; fi
  else echo "skip    SKILL.md front matter: no SKILL.md beside $0 (run the self-test in the repository)"; fi
  rm -rf "$d"; exit "$bad"
fi
TOKEN=$(gh auth token 2>/dev/null) || TOKEN=""
[ -n "$TOKEN" ] || { echo "FAIL C00 red setup: no GitHub token (gh auth token) -> Lead: fix gh auth on the Mac"; echo "PUSH: Enforcer could not run: no GitHub token on the Mac"; exit 1; }
export GH_TOKEN="$TOKEN"
NOW=$(/bin/date -u +%s); IST=$(TZ=Asia/Kolkata /bin/date '+%H:%M'); H=$(TZ=Asia/Kolkata /bin/date '+%H'); MIN=$(TZ=Asia/Kolkata /bin/date '+%M')
ep() { [[ "${1:-}" =~ ^[0-9]{10}$ ]] && [ "$1" -le $((NOW + 300)) ] && echo "$1" || echo 0; }   # an epoch, or 0 (unreadable, future)
mins() { python3 -I -c 'import sys,datetime as d; t=d.datetime.fromisoformat(sys.argv[1].replace("Z","+00:00")); print(int((int(sys.argv[2])-t.timestamp())//60))' "$1" "$NOW" 2>/dev/null; }

# Scratch clone of origin/main (never `timeout` around a fetch: a killed fetch leaves GBs of tmp_pack garbage).
AUTH="http.extraheader=Authorization: basic $(printf 'x-access-token:%s' "$TOKEN" | base64 | tr -d '\n')"
if [ ! -d "$CLONE/.git" ]; then git -c "$AUTH" clone -q --depth 500 --single-branch -b main "https://github.com/$REPO.git" "$CLONE" 2>&1 | tail -2
else git -C "$CLONE" -c "$AUTH" fetch -q --depth 500 origin main 2>&1 | tail -2; git -C "$CLONE" checkout -q -f --detach FETCH_HEAD; fi
T="$CLONE/$P/tools"; [ -f "$T/sle-watch.py" ] || { echo "FAIL C00 red setup: scratch clone $CLONE has no tools -> Lead: delete $CLONE"; echo "PUSH: Enforcer could not run: scratch clone broken"; exit 1; }
cd "$CLONE" || exit 1
W=$(mktemp -d "${TMPDIR:-/tmp}/enforcer.XXXXXX"); trap 'rm -rf "$W"' EXIT
gh() { bash "$T/gh.sh" "$@"; }   # gh with the TLS fallback (P-363), as the tools use it

# The previous run's stamp (refs/heads/enforcer/stamp): C01 reads its "lead-told <epoch>" marker.
git -c "$AUTH" fetch -q --depth 1 origin "+refs/heads/enforcer/stamp:refs/enforcer/stamp" 2>/dev/null
prev_msg=$(git log -1 --format=%B refs/enforcer/stamp 2>/dev/null); TOLD=""

# C01 the Lead's 30-min check ran in the last 35 min (newest of lead-watch's local stamp and the pushed
# refs/heads/lead/check-stamp). Over 35: the Lead is told, and this run's stamp records "lead-told <check epoch>". The
# next run at least 10 min after the Lead was told ("lead-told <check epoch> at <told epoch>", carried from stamp to
# stamp) that still sees the same old check: red, the founder is pushed. Over 50 is red regardless. A retry seconds
# later stays yellow (reviewer, 09:2x).
t_loc=$(ep "$(tr -d '[:space:]' < "$LW/last-check" 2>/dev/null)")
git -c "$AUTH" fetch -q --depth 1 origin "+refs/heads/lead/check-stamp:refs/enforcer/lead-stamp" 2>/dev/null
t_rem=$(ep "$(git show refs/enforcer/lead-stamp:lead-check-stamp.json 2>/dev/null | jq -r '.epoch // 0' 2>/dev/null)")
t=$(( t_loc > t_rem ? t_loc : t_rem ))
if [ "$t" -eq 0 ]; then red C01 lead-check "unreadable: no valid local or pushed check stamp (missing, not an epoch, or in the future) -> founder: say \"take over now\" to the standby"
else age=$(( (NOW - t) / 60 ))
  told=$(sed -nE 's/.*lead-told ([0-9]+) at ([0-9]+).*/\1/p' <<<"$prev_msg" | head -1)
  told_at=$(ep "$(sed -nE 's/.*lead-told ([0-9]+) at ([0-9]+).*/\2/p' <<<"$prev_msg" | head -1)")
  [ "$told" = "$t" ] && [ "$told_at" -gt 0 ] || told_at=$NOW          # first time this old check is seen: told now
  [ "$age" -gt 35 ] && TOLD="lead-told $t at $told_at"
  if [ "$age" -gt 35 ] && { [ "$age" -gt 50 ] || [ $((NOW - told_at)) -ge 600 ]; }; then
    red C01 lead-check "last Lead check $age min ago, the Lead was told $(( (NOW - told_at) / 60 )) min ago and no check came -> founder: say \"take over now\" to the standby"
  elif [ "$age" -gt 35 ]; then fail C01 lead-check "last Lead check $age min ago (over 35) -> Lead: run the check now"
  else pass C01 lead-check "last Lead check $age min ago"; fi; fi

c02 "$MAIN" "$prev_msg"

# C03 every app-code merge has its after-merge qa round within 30 min (qa-due.sh; its own open-round search goes through
# gh-fallback, which cannot send a query with spaces, so that search is asked here by curl).
qd=$(bash "$T/qa-due.sh" --ref HEAD --no-open-check 2>&1); rc=$?
# BUSY as qa-due.sh judges it: an open after-merge qa PR updated in the last 12 h.
sr=$(curl -sS -G -H "Authorization: Bearer $TOKEN" "https://api.github.com/search/issues" --data-urlencode "q=repo:$REPO is:pr is:open in:title after-merge" 2>/dev/null)
busy=$(jq -er '.items | [.[] | select(.title | test("^(qa:|records: qa).*after-merge"; "i")) | select((.updated_at | fromdateiso8601) > (now - 43200)) | "#\(.number)"] | join(" ")' <<<"$sr" 2>/dev/null) || busy="?"
case "$qd" in
  DUE*) sha=$(awk '{print $2}' <<<"$qd"); ct=$(git log -1 --format=%ct "$sha" 2>/dev/null)
        if [ "$busy" = "?" ]; then fail C03 qa-verdict "unreadable: the open after-merge qa PR search failed -> Lead: check for an open qa round"
        elif [ -n "$busy" ]; then pass C03 qa-verdict "after-merge qa round open (updated in 12 h): $busy"
        elif ! [[ "$ct" =~ ^[0-9]+$ ]]; then fail C03 qa-verdict "unreadable: merge time of ${sha:0:9} not in the scratch clone -> Lead: run qa-due.sh"
        else age=$(( (NOW - ct) / 60 ))
          if [ "$age" -gt 30 ]; then fail C03 qa-verdict "${qd:4:100} merged $age min ago, no qa round -> Lead: start /qa after-merge"
          else pass C03 qa-verdict "qa round due, merge $age min old"; fi; fi;;
  NONE*) if [ "$(git rev-list --count HEAD 2>/dev/null || echo 0)" -ge 50 ]; then pass C03 qa-verdict "${qd:0:100}"
         else fail C03 qa-verdict "unreadable: the scratch clone has too little history for qa-due.sh -> Lead: run qa-due.sh"; fi;;
  *) fail C03 qa-verdict "unreadable (qa-due.sh exit $rc): ${qd:0:100} -> Lead: run qa-due.sh";;
esac

# sle-watch.py once (one GraphQL read of open PRs' comments and labels) for C04, C10, C11.
sle=$(python3 -I "$T/sle-watch.py" --grouped --dump "$W/sle.json" 2>&1); SLE_OK=0; [ -s "$W/sle.json" ] && SLE_OK=1
# Labelled PRs with their check rollup (100 PRs with it time out on GitHub, 504), one retry; all open PRs, light.
lab=""; for i in 1 2; do lab=$(gh pr list --repo "$REPO" --state open --search 'label:"review: approved"' --limit 60 --json number,title,labels,isDraft,headRefName,statusCheckRollup 2>/dev/null) && jq -e 'type == "array"' >/dev/null 2>&1 <<<"$lab" && break; lab=""; done
prs=$(gh pr list --repo "$REPO" --state open --limit 100 --json number,isDraft,headRefName 2>/dev/null); jq -e 'type == "array"' >/dev/null 2>&1 <<<"$prs" || prs=""

# C04 no approved PR stuck over 30 min: labelled and not queued (SLE A), Approve on head + green ci and unlabelled (SLE R),
# labelled and red on a required or queue check (queue-red.py), a draft with Approve on its head (A526).
if [ "$SLE_OK" -eq 0 ] || [ -z "$lab" ]; then fail C04 approved-stuck "unreadable: sle-watch.py dump or labelled PRs -> Lead: run sle-watch.py"
else
  a=$(sed -nE 's/^sle +miss A (#[0-9]+): approved ([0-9]+) min.*/\1 \2/p' <<<"$sle" | awk '$2 > 30 {printf "%s ", $1}')
  r=$(sed -nE 's/^sle +miss R (#[0-9]+):.*/\1/p' <<<"$sle" | tr '\n' ' ')
  req=$(gh api "repos/$REPO/rules/branches/main" --jq '[.[] | select(.type == "required_status_checks") | .parameters.required_status_checks[].context] | join(",")' 2>/dev/null)
  qo=$(python3 -I "$T/queue-red.py" --required "${req:-ci}" <<<"$lab" 2>&1); qrc=$?
  q=$(grep -E '^ACT' <<<"$qo" | grep -oE '#[0-9]+' | sort -u | tr '\n' ' ')
  d=$(python3 -I -c 'import json,sys
p=json.load(open(sys.argv[1]))["prs"]
print(" ".join("#%d" % x["number"] for x in p if x.get("draft") and any(a.get("sha") == x.get("head") for a in x.get("approves", []))))' "$W/sle.json" 2>/dev/null); drc=$?
  # Any stuck PR is a FAIL (A530 check 4); inside it, PRs updated in the last 24 h are named, older ones are one count.
  split24() { python3 -I -c 'import json,sys,datetime as d
p={"#%d" % x["number"]: x.get("updated_at","") for x in json.load(open(sys.argv[1]))["prs"]}
now=d.datetime.now(d.timezone.utc); new=[]; old=0
for n in sys.argv[2].split():
    u=p.get(n,"")
    try: young=(now-d.datetime.fromisoformat(u.replace("Z","+00:00"))).total_seconds() < 86400
    except Exception: young=True
    new.append(n) if young else None; old+= 0 if young else 1
print(" ".join(new) + (" (+%d older than 24 h)" % old if old else ""))' "$W/sle.json" "$1"; }
  s=""; for k in "not queued:$a" "Approve+green, no label:$r" "labelled but red:$q" "draft with Approve on head:$d"; do
    v=${k#*:}; [ -n "${v// /}" ] && s="$s ${k%%:*}: $(split24 "$v");"; done
  if [ "$qrc" -ne 0 ] || [ "$drc" -ne 0 ]; then fail C04 approved-stuck "unreadable: queue-red.py exit $qrc, draft parse exit $drc -> Lead: run sle-watch.py and queue-red.py"
  elif [ -z "$s" ]; then pass C04 approved-stuck "none over 30 min"
  else fail C04 approved-stuck "${s# } -> Lead: requeue, label, re-run the red part, or Ready for review + Lead read + label"; fi
fi

# C05 no lane waiting on the Lead (the Lead's saved app view, app-view-json.py). Waiting = state need_input, or a
# "needs:" ask that is not none (an "open my PR" or "post the Reviewer line" ask counts: founder, 1 Dec 09:2x IST, desk
# inbox). A row parked in state/lanes-parked.tsv is left out only while the park is newer than its last message; the
# Lead, Founder desk and Enforcer sessions are not lanes. Over 15 min: the Lead; over 30 min: red to the founder.
# The view must be under 15 min old, else nobody can tell (over 30 min old: red).
AV="$MAIN/$P/state/app-view-latest.txt"; PARK="$MAIN/$P/state/lanes-parked.tsv"
if python3 -I "$T/app-view-json.py" "$AV" "$W/av.json" >/dev/null 2>&1; then
  vt=$(ep "$(sed -n '1s/.* epoch \([0-9][0-9]*\)$/\1/p' "$AV")"); vage=$(( (NOW - vt) / 60 ))
  if [ "$vt" -eq 0 ]; then fail C05 lane-waiting "unreadable: the app view's saved time is missing, not an epoch or in the future -> Lead: save the app view again"
  elif [ "$vage" -gt 30 ]; then red C05 lane-waiting "app view $vage min old: lanes waiting on the Lead are unseen -> Lead: read claude.ai/code with app-view.js and save it (lead-watch.sh app-view-read)"
  elif [ "$vage" -gt 15 ]; then fail C05 lane-waiting "app view $vage min old, waits unseen -> Lead: read claude.ai/code with app-view.js and save it (lead-watch.sh app-view-read)"
  else parked=$(awk -F'\t' '$1 ~ /^(cse_|session_)/ {print $1 "\t" $2}' "$PARK" 2>/dev/null | jq -Rn '[inputs | split("\t") | {(.[0]): .[1]}] | add // {}' 2>/dev/null); parked=${parked:-'{}'}
    wl=$(jq -r --argjson pk "$parked" --argjson va "$vage" '
        def t: try (sub("\\.[0-9]+"; "") | sub("\\+00:00$"; "Z") | fromdateiso8601) catch null;   # any bad time: null, never an error
        now as $now | .lanes[]
        | select(.state == "need_input" or (((.waits_for // "") | ascii_downcase | gsub("^\\s+|\\s+$"; "")) as $w | $w != "" and $w != "none"))
        | select((.title // "") | test("^(Lead |Founder desk|Enforcer)") | not)
        | (if .idle_min == null then null else .idle_min + $va end) as $age              # idle "?" = age unknown
        | ((.last_message_at // "" | t) // (if $age == null then null else $now - $age * 60 end)) as $last
        | ($pk[.session_id // ""] // "" | if . == "" then null else (t // 0) end) as $park  # unreadable park time: no park
        | select($park == null or $last == null or $park < $last)                         # unknown last message: the park lifts
        | "\(if $age == null then 999 else $age end)\t\(.title[0:32])\t\((if (.waits_for // "") == "" then .state else .waits_for end)[0:60])\(if $age == null then " (idle unknown)" else "" end)"' "$W/av.json" 2>/dev/null); jrc=$?
    if [ "$jrc" -ne 0 ]; then fail C05 lane-waiting "unreadable: the app view JSON (jq exit $jrc) -> Lead: save the app view again"
    else r30=$(awk -F'\t' '$1 > 30 {printf "%s %sm (%s); ", $2, $1, $3}' <<<"$wl"); r15=$(awk -F'\t' '$1 > 15 && $1 <= 30 {printf "%s %sm; ", $2, $1}' <<<"$wl")
      if [ -n "$r30" ]; then red C05 lane-waiting "waiting on the Lead over 30 min: $r30${r15:+15-30 min: $r15}-> Lead: answer each in claude.ai (open the PR, post the line) or park it with a reason"
      elif [ -n "$r15" ]; then fail C05 lane-waiting "waiting on the Lead 15-30 min: $r15-> Lead: answer each in claude.ai or park it with a reason"
      else pass C05 lane-waiting "no lane waiting on the Lead over 15 min (view $vage min old)"; fi; fi; fi
else fail C05 lane-waiting "unreadable: no saved app view at $AV -> Lead: read claude.ai/code with app-view.js and save it"; fi

# C06 Release 1 Works added today (IST) vs 15 a day: honest gap against 15 x the share of the day gone.
caps_now=$(git show "HEAD:$P/qa/CAPABILITIES.md" 2>/dev/null); w_now=$(grep -E '^\| *R1\.[0-9]+ ' <<<"$caps_now" | grep -c '| Works |'); tot=$(grep -cE '^\| *R1\.[0-9]+ ' <<<"$caps_now")
d0=$(TZ=Asia/Kolkata /bin/date -j -f '%Y-%m-%d %H:%M:%S' "$(TZ=Asia/Kolkata /bin/date '+%Y-%m-%d') 00:00:00" +%s)
c0=$(git rev-list -1 --before="$d0" HEAD 2>/dev/null)
if [ "$tot" -eq 0 ] || [ -z "$c0" ]; then fail C06 works-today "unreadable: qa/CAPABILITIES.md on main or main at 00:00 IST -> Lead: count by hand"
else caps0=$(git show "$c0:$P/qa/CAPABILITIES.md" 2>/dev/null); w0=$(grep -E '^\| *R1\.[0-9]+ ' <<<"$caps0" | grep -c '| Works |'); got=$((w_now - w0)); need=$(( 15 * (NOW - d0) / 86400 ))
  if ! grep -qE '^\| *R1\.[0-9]+ ' <<<"$caps0"; then fail C06 works-today "unreadable: qa/CAPABILITIES.md at main ${c0:0:9} (00:00 IST) -> Lead: count by hand"
  elif [ "$got" -lt "$need" ]
  then fail C06 works-today "Release 1 Works $w_now/$tot, +$got today vs $need due by now (15 a day): gap $((need - got)) -> Lead: say it in the report"
  else pass C06 works-today "Release 1 Works $w_now/$tot, +$got today ($need due by now at 15 a day)"; fi; fi

# C07 a Lead is alive: current_lead in STATE (the Lead's copy) is a session not archived and running or active in 40 min.
cl=$(sed -nE 's/^current_lead: (local_[0-9a-f-]+).*/\1/p' "$MAIN/$P/STATE.md" 2>/dev/null | head -1)
if [ -z "$cl" ] || [ ! -s "$SESS" ]; then fail C07 lead-alive "unreadable: current_lead line in STATE.md or --sessions file -> Lead: check STATE.md"
else row=$(jq -c --arg id "$cl" '[.[] | select(.sessionId == $id)][0] // empty' "$SESS" 2>/dev/null)
  la=$(jq -r '.lastActivityAt // empty' <<<"$row" 2>/dev/null); age=$( [ -n "$la" ] && mins "$la" || echo 99999)
  if [ -n "$row" ] && [ "$(jq -r '.isArchived' <<<"$row")" = false ] && { [ "$(jq -r '.isRunning' <<<"$row")" = true ] || [ "$age" -le 40 ]; }; then
    pass C07 lead-alive "$(jq -r '.title' <<<"$row") (${age} min since activity)"
  else red C07 lead-alive "current_lead $cl not a live session (last activity ${age} min) -> founder: no live Lead: say \"take over now\" to the standby"; fi; fi

# C08 the Founder desk is alive: not archived, and active in 60 min or idle with its last message not the founder's.
if [ ! -s "$SESS" ] || [ ! -s "$DESK" ]; then fail C08 founder-desk "unreadable: --sessions or --desk file -> Lead: check the Founder desk"
else row=$(jq -c --arg id "$DESK_ID" '[.[] | select(.sessionId == $id)][0] // empty' "$SESS" 2>/dev/null)
  la=$(jq -r '.lastActivityAt // empty' <<<"$row" 2>/dev/null); age=$( [ -n "$la" ] && mins "$la" || echo 99999)
  last=$(grep -E '^\[[a-z_ ]+\]' "$DESK" | tail -1 | sed -E 's/^\[([a-z_ ]+)\].*/\1/')
  if [ -z "$row" ] || [ "$(jq -r '.isArchived' <<<"$row")" != false ]; then fail C08 founder-desk "Founder desk archived or not listed -> Lead: reopen the Founder desk"
  elif [ "$age" -le 60 ]; then pass C08 founder-desk "alive (${age} min since activity)"
  elif [ -z "$last" ]; then fail C08 founder-desk "unreadable: no message line in the --desk transcript -> Lead: check the Founder desk"
  elif [ "$(jq -r '.isRunning' <<<"$row")" = false ] && [ "$last" != user ]; then pass C08 founder-desk "alive (${age} min since activity, last: ${last:-?})"
  else fail C08 founder-desk "${age} min quiet with the founder's message unanswered -> Lead: wake the Founder desk"; fi; fi

# C09 merge queue held by checks or red main (queue-blocked.py: main's guards, failed merge batches, dequeues in 2 h).
qb=$(python3 -I "$T/queue-blocked.py" 2>&1); rc=$?
if grep -q '^ACT' <<<"$qb"; then red C09 queue-held "$(grep '^ACT' <<<"$qb" | head -2 | sed 's/^ACT *//' | cut -c1-140 | tr '\n' ' ') -> Lead: read and merge the check-only fix"
elif grep -q '^checks .*not held' <<<"$qb"; then pass C09 queue-held "main's guards green, no failed batch or dequeue in 2 h"
else fail C09 queue-held "unreadable (queue-blocked.py exit $rc): $(tail -1 <<<"$qb" | cut -c1-120) -> Lead: run queue-blocked.py"; fi

# C10 a "Question for the tech lead" unanswered over 20 min (SLE Q, the age it prints).
if [ "$SLE_OK" -eq 0 ]; then fail C10 question-20 "unreadable: sle-watch.py gave no dump -> Lead: run sle-watch.py"
else q=$(sed -nE 's/^sle +(miss|due) Q (#[0-9]+): .*unanswered ([0-9]+) min.*/\2 \3/p' <<<"$sle" | awk '$2 > 20 {printf "%s %sm ", $1, $2}')
  [ -n "$q" ] && fail C10 question-20 "unanswered over 20 min: $q-> Lead: answer on the PR" || pass C10 question-20 "no question over 20 min"; fi

# C11 a lane PR with work left, quiet 90 min to 3 days (older ones are SLE's stale list, not a live lane).
if [ "$SLE_OK" -eq 0 ]; then fail C11 lane-silent-90 "unreadable: sle-watch.py gave no dump -> Lead: run sle-watch.py"
else Lq=$(sed -nE 's/^sle +miss L (#[0-9]+): quiet ([0-9]+) min with work left.*/\1 \2/p' <<<"$sle")
  l=$(awk '$2 > 90 && $2 < 1440 {printf "%s %dh ", $1, $2/60}' <<<"$Lq"); lo=$(awk '$2 >= 1440 && $2 <= 4320' <<<"$Lq" | grep -c .)
  if [ -n "$l" ] || [ "$lo" -gt 0 ]; then fail C11 lane-silent-90 "quiet with work left: ${l:-none under 24 h }(+$lo quiet 1-3 days) -> Lead: send each lane its next step"
  else pass C11 lane-silent-90 "no lane PR quiet 90 min-3 days"; fi; fi

# C12 (plan §8 step 8) an open PR adding a migration dated older than main's newest.
mig="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations"
newest=$(git ls-tree --name-only "HEAD:$mig" 2>/dev/null | grep -E '^[0-9]{14}_' | sort | tail -1 | cut -c1-14)
if [ -z "$newest" ] || [ -z "$prs" ]; then fail C12 migration-older "unreadable: main's migrations or the open PRs -> Lead: check by hand"
else old=""; bad=0
  for n in $(jq -r '.[] | select(.isDraft | not) | select(.headRefName | startswith("mergify/") | not) | .number' <<<"$prs"); do
    f='[]'; pg=1; while [ "$pg" -le 30 ]; do   # GitHub lists at most 3,000 files a PR, 100 a page
      one=$(curl -sS -H "Authorization: Bearer $TOKEN" "https://api.github.com/repos/$REPO/pulls/$n/files?per_page=100&page=$pg" 2>/dev/null) || { bad=1; break; }
      jq -e 'type == "array"' >/dev/null 2>&1 <<<"$one" || { bad=1; break; }
      f=$(jq -s '.[0] + .[1]' <(echo "$f") <(echo "$one")); [ "$(jq length <<<"$one")" -lt 100 ] && break; pg=$((pg + 1)); done
    for ts in $(jq -r --arg m "$mig/" '.[] | select(.status == "added") | .filename | select(startswith($m)) | ltrimstr($m) | split("/")[0]' <<<"$f" | grep -E '^[0-9]{14}_' | cut -c1-14 | sort -u); do
      [ "$ts" \< "$newest" ] && old="$old #$n ($ts)"; done
  done
  if [ -n "$old" ]; then fail C12 migration-older "older than main's newest $newest:$old -> Lead: send the lane a re-date message"
  elif [ "$bad" -eq 1 ]; then fail C12 migration-older "unreadable: a PR's files could not be read -> Lead: check by hand"
  else pass C12 migration-older "no open PR adds a migration older than $newest"; fi; fi

# C13 (P-823) a money after-read overdue (merge + 60 min, no "Lead read the diff: <head>"). GNU date and mktemp.
ao=$(PATH="/opt/homebrew/opt/coreutils/libexec/gnubin:$PATH" REPO=$REPO bash "$T/after-read-owed.sh" 2>&1); rc=$?
case $rc in
  0) pass C13 reads-owed "no money after-read overdue";;
  1) fail C13 reads-owed "money after-read overdue: $(sed -nE 's/^OWED money (#[0-9]+) merged .*, ([0-9]+) min overdue.*/\1 \2m/p' <<<"$ao" | head -10 | tr '\n' ' ')-> Lead: read each diff, post \"Lead read the diff: <head>\"";;
  *) fail C13 reads-owed "unreadable (after-read-owed.sh exit $rc): $(tail -1 <<<"$ao" | cut -c1-100) -> Lead: run after-read-owed.sh";;
esac

# C14 disk: free under 10 GB is red; tmp_pack garbage over 1 GiB in the main copy's .git (plan §8 step 9) is a FAIL.
free=$(df -g "$MAIN" 2>/dev/null | awk 'NR==2 {print $4}')
kb=$(find "$MAIN/.git/objects/pack" "$MAIN/.git/worktrees" -name 'tmp_pack_*' -type f -exec du -k {} + 2>/dev/null | awk '{s += $1} END {print s + 0}')
if [ -z "$free" ]; then fail C14 disk "unreadable: df $MAIN -> Lead: check disk"
elif [ "$free" -lt 10 ]; then red C14 disk "${free} GB free (under 10), tmp_pack $((kb / 1024)) MiB -> Lead: free space (disk.sh), prune tmp_pack_* over 5 min old"
elif [ "$kb" -gt 1048576 ]; then fail C14 disk "${free} GB free, tmp_pack $((kb / 1024)) MiB (over 1 GiB) -> Lead: prune tmp_pack_* over 5 min old"
else pass C14 disk "${free} GB free, tmp_pack $((kb / 1024)) MiB"; fi

# C15 weekly plan over 90% (get_usage, passed with --weekly).
if ! [[ "$WEEKLY" =~ ^[0-9]{1,3}$ ]]; then fail C15 weekly-plan "unreadable: --weekly not given -> enforcer session: read get_usage"
elif [ "$WEEKLY" -gt 90 ]; then red C15 weekly-plan "weekly plan ${WEEKLY}% used (over 90) -> founder: plan the account switch"
else pass C15 weekly-plan "weekly plan ${WEEKLY}% used"; fi

# C16-C20 (A553): functions above, beside C02, so the self-test can feed them fake facts.
c16 "$SESS" "$NOW" "$prev_msg"
c17 "$NOW" "$prev_msg"
c18 "$T/outside-deps-watch.py" "" "$NOW" "$prev_msg"
c19 "$MAIN/$P/STATE.md" "$T/cockpit-data.py" "$NOW"
c20 "$free" "$SESS" "$NOW"

# Founder push (reviewer round 4, findings 6 and 7): one push per red finding, again only when it changes or 60 min have
# passed; only C05's push names its finding, every other check's push is its step. Each red line's signature (its text without
# minute and hour counts; ids like R1.87 and #4488 stay) and first push time ride in the stamp as
# "red <Cnn>:<sig> at <epoch>"; the text is cut by characters, never mid-arrow or mid-emoji.
REDS=""; PUSHTXT=""
if [ "$reds" -gt 0 ]; then
  PYPUSH=$(cat <<'PY'
import hashlib, re, sys
now, prev = int(sys.argv[1]), sys.argv[2]
old = {m.group(1): int(m.group(2)) for m in re.finditer(r"red (C\d+:[0-9a-f]{8}) at (\d+)", prev)}
keep, push = [], []
for line in sys.stdin.read().splitlines():
    m = re.match(r"FAIL (C\d+) red [^:]+: (.*) -> (.*)$", line)
    if not m: continue
    key = m.group(1) + ":" + hashlib.sha1(re.sub(r"\b\d+\s*(?:m|min|h)\b", "", m.group(2)).encode()).hexdigest()[:8]   # ages out, ids (R1.87, #4488) kept
    at = old.get(key)
    if at is None or now - at >= 3600:   # C05 carries its finding (which lanes); other checks keep their step text
        at = now; push.append(f"{m.group(1)} {m.group(2)} → {m.group(3)}" if m.group(1) == "C05" else f"{m.group(1)} {m.group(3).split(': ', 1)[-1]}")
    keep.append(f"red {key} at {at}")
text = " · ".join(push)
print(" ".join(keep)); print((text[:180] + "…") if len(text) > 181 else text)
PY
)
  out=$(grep -E '^FAIL C[0-9]+ red ' <<<"$LINES" | python3 -I -c "$PYPUSH" "$NOW" "$prev_msg"); prc=$?
  if [ "$prc" -eq 0 ] && [ -n "$(sed -n 1p <<<"$out")" ]; then REDS=$(sed -n 1p <<<"$out"); PUSHTXT=$(sed -n 2p <<<"$out")
  else REDS=""; PUSHTXT="$(grep -E '^FAIL C[0-9]+ red ' <<<"$LINES" | sed -E 's/^FAIL (C[0-9]+) red [^:]+: .* -> (.*)$/\1 \2/' | tr '\n' ' ' | cut -c1-170) (dedupe step failed: every red pushed)"; fi
fi

# Stamp for the lead-gap alarm (A530 (4)): one empty-tree commit on refs/heads/enforcer/stamp, message = the IST time,
# parent = the previous stamp (fast-forward, never forced). Plumbing only: no working-tree or index change.
st="stamp not pushed (--no-stamp)"
if [ "$STAMP" -eq 1 ]; then
  par=$(git rev-parse -q --verify 'refs/enforcer/stamp^{commit}' 2>/dev/null)
  et=$(git hash-object -t tree -w /dev/null)
  c=$(GIT_AUTHOR_NAME=enforcer GIT_AUTHOR_EMAIL=enforcer@invalid GIT_COMMITTER_NAME=enforcer GIT_COMMITTER_EMAIL=enforcer@invalid \
      git commit-tree "$et" ${par:+-p "$par"} -m "enforcer $(TZ=Asia/Kolkata /bin/date '+%d %b %H:%M IST') epoch $NOW: $fails FAIL ($reds red)${TOLD:+ $TOLD}${GATE:+ $GATE}${LOW:+ $LOW}${LDESK:+ $LDESK}${REMIND:+ $REMIND}${DEPS:+ $DEPS}${REDS:+ $REDS}")
  if [ -n "$c" ] && git -c "$AUTH" push -q origin "${c}:refs/heads/enforcer/stamp" 2>/dev/null; then st="stamp pushed ${c:0:9}"
  else st="stamp push refused"; fail C00 stamp "refs/heads/enforcer/stamp push refused: the 45-min alarm will not see this run -> Lead: check the token and the ref"; fi
fi

# Report block: the Lead gets all of it every run; the founder gets the PUSH line.
pn=$(grep -c '^PASS' <<<"$LINES"); yl=$(grep '^FAIL' <<<"$LINES" | grep -vE '^FAIL C[0-9]+ red ')
rl=$(grep -E '^FAIL C[0-9]+ red ' <<<"$LINES")
echo "---"
echo "Enforcer $IST IST · $pn PASS · $fails FAIL ($reds red) · $st"
echo "🟢 automatic ($pn): $(grep '^PASS' <<<"$LINES" | awk '{sub(":", "", $3); printf "%s %s · ", $2, $3}')"
echo "🟡 still manual, Lead by hand ($((fails - reds))):"; [ -n "$yl" ] && sed -E 's/^FAIL (C[0-9]+) ([^:]+): .* -> (.*)$/  \1 \2 -> \3/' <<<"$yl"
echo "🔴 needs action ($reds):"; [ -n "$rl" ] && sed -E 's/^FAIL (C[0-9]+) red ([^:]+): (.*) -> (.*)$/  \1 \2: \4/' <<<"$rl"
echo "📋 founder pending, oldest first ($(grep -c . <<<"$PENDING")):"; [ -n "$PENDING" ] && sed 's/^/  /' <<<"$PENDING"   # C19, every report
[ -n "$FINISHED" ] && [ "$FINISHED" != "?" ] && echo "🗄 finished Enforcer sessions, the Lead archives ($(wc -w <<<"$FINISHED" | tr -d ' ')): $FINISHED"   # C20, read-only
slot=0; case "$H" in 09|13|17|21) m=$((10#$MIN)); [ "$m" -ge 5 ] && [ "$m" -le 25 ] && slot=1;; esac   # the scheduled :14 run only
if [ -n "$PUSHTXT" ]; then echo "PUSH: 🔴 $PUSHTXT · 🟢 $pn/$NC 🟡 $((fails - reds))${REMTXT:+ · $REMTXT}"
elif [ "$slot" -eq 1 ]; then rs=""; [ "$reds" -gt 0 ] && rs="$reds standing, already pushed in the last hour ($(grep -oE '^FAIL C[0-9]+ red' <<<"$rl" | awk '{printf "%s ", $2}'))"
  echo "PUSH: Enforcer $IST IST: 🟢 $pn/$NC automatic · 🟡 $((fails - reds)) manual ($(grep -oE '^FAIL C[0-9]+' <<<"$yl" | awk '{printf "%s ", $2}')) · 🔴 ${rs:-0: nothing for you}${REMTXT:+ · $REMTXT}"
elif [ -n "$REMTXT" ]; then echo "PUSH: $REMTXT"; fi
# The Founder desk (C16 red, C17 reminder) gets one line with the founder-pending list (C19).
pd=$(head -5 <<<"$PENDING" | cut -c1-110 | paste -sd ';' - | sed 's/;/; /g')
[ -n "$DESKTXT" ] && echo "DESK: ${DESKTXT}founder pending, oldest first ($(grep -c . <<<"$PENDING")): ${pd:-nothing}"
exit "$fails"
