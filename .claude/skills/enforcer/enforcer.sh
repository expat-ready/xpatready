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
#   bash enforcer.sh --weekly PCT --sessions FILE --desk FILE [--canary FILE] [--sessions-live FILE]
#                    [--main-copy DIR] [--no-stamp]      (no --clone: the clone is always $ENFORCER_DIR/clone)
#   bash enforcer.sh --ids                prints "lead <id>" and "desk <id>" from the records (no network); exit 1 if one is missing
#   bash enforcer.sh --self-test          C02, C07-C09 (STALL-1218), C14, C16-C21, red twice, ids, own folder, GitHub hosts on fake files (no network); exit 0 when all pass
#     --weekly    "Weekly · all models" percent from get_usage           (C15)
#     --sessions  list_sessions output, verbatim JSON (limit 100)         (C07, C08, C20, C21)
#     --desk      list_events of the Founder desk, limit 2, verbatim      (C08)
#     --canary    list_events of the newest canary session, verbatim      (C21; optional, said in its line when absent)
#     --sessions-live  the desk's sessions-live.json (default: the desk skill's path)   (C16, C21)
# Its own folder (founder 6 Dec night): everything it writes (scratch clone, temp files, the GitHub meter log, the inputs
# the skill saves) is under $ENFORCER_DIR (default $TMPDIR/enforcer); outside it, only the stamp ref on GitHub.
# A check is removed when GitHub or a hook enforces it (A529); never more than 21 (A529's 15, raised by A553's five and
# by C21, cloud push health, founder 6 Dec night). Never pauses a builder (A553).
set -u
SELF=0; IDS=0; WEEKLY=""; SESS=""; DESK=""; CANARY=""; MAIN="$HOME/Desktop/Xpatready"; STAMP=1
ENF="${ENFORCER_DIR:-${TMPDIR:-/tmp}/enforcer}"; CLONE="$ENF/clone"
# The Founder desk writes sessions-live.json into its own notes folder (its sandbox writes only there; Desk 20, 9 Dec:
# `touch side-session-notes/sessions-live.json` -> "Operation not permitted"). Read the newest copy, top folder included.
NOTES="$HOME/Library/Application Support/Claude/side-session-notes"
LIVE=$(ls -t "$NOTES"/sessions-live.json "$NOTES"/*/sessions-live.json 2>/dev/null | head -1); LIVE=${LIVE:-$NOTES/sessions-live.json}
REPO=expat-ready/xpatready
LW="${LEAD_WATCH_STATE_DIR:-/private/tmp/claude-$(id -u)/lead-watch}"
while [ $# -gt 0 ]; do case "$1" in
  --weekly) WEEKLY=$2; shift 2;; --sessions) SESS=$2; shift 2;; --desk) DESK=$2; shift 2;; --canary) CANARY=$2; shift 2;;
  --sessions-live) LIVE=$2; shift 2;; --main-copy) MAIN=$2; shift 2;; --no-stamp) STAMP=0; shift;;
  --self-test) SELF=1; shift;; --ids) IDS=1; shift;;
  *) echo "usage: enforcer.sh --weekly PCT --sessions FILE --desk FILE [--canary FILE] [--sessions-live FILE] [--main-copy DIR] [--no-stamp] | --ids | --self-test" >&2; exit 2;; esac; done
abs() { [ -n "$1" ] && [ -e "$1" ] && echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")" || echo "$1"; }
SESS=$(abs "$SESS"); DESK=$(abs "$DESK"); CANARY=$(abs "$CANARY"); LIVE=$(abs "$LIVE")   # the script works inside its clone below
P=ai-workers/problem-1-pathway-setup-and-form-filling/product
NC=21   # checks in this list (the report's "n/21")
# Every file it writes goes under $ENF: temp files of every tool it calls (TMPDIR), gh.sh's meter log, the app-token cache.
mkdir -p "$ENF/tmp" || { echo "FAIL C00 red setup: cannot make its own folder $ENF"; echo "PUSH: Enforcer could not run: no own folder"; exit 1; }
export TMPDIR="$ENF/tmp" GITHUB_METER_DIR="$ENF/meter" PYTHONDONTWRITEBYTECODE=1

# Whom it reports to, read from the records on every run, never hard-coded (6 Dec: the desk id in this script was three
# desks old). CURRENT-LEAD.md holds current_lead: (handover.sh rewrites it) and current_desk: (the Lead rewrites it when a
# new Founder desk starts). The first file given that holds each line wins: the Lead's main copy, then origin/main.
ids() {   # $@ CURRENT-LEAD.md files, first wins; prints "lead <id>" and "desk <id>" (UNKNOWN when absent); exit 1 if one is UNKNOWN
  local f l="" k="" re='((local|session)_[0-9A-Za-z-]{8,})'
  for f in "$@"; do [ -f "$f" ] || continue
    [ -n "$l" ] || l=$(sed -nE "s/^current_lead: $re.*/\1/p" "$f" | head -1)
    [ -n "$k" ] || k=$(sed -nE "s/^current_desk: $re.*/\1/p" "$f" | head -1); done
  echo "lead ${l:-UNKNOWN}"; echo "desk ${k:-UNKNOWN}"; [ -n "$l" ] && [ -n "$k" ]
}
if [ "$IDS" -eq 1 ]; then ids "$MAIN/$P/CURRENT-LEAD.md"; exit $?; fi

# GitHub reachable from this run's sandbox: the clone, fetches and the stamp go to github.com, the API reads to
# api.github.com (6 Dec: only api.github.com was allowed, so every run failed at the clone). Prints the refused hosts.
# The probes are the run's own first calls: the repository's git endpoint (what the clone asks) and the API's rate limit,
# both with the token; small GETs (some proxies refuse HEAD or other github.com paths); a 2xx or 3xx answer = reachable.
GHPROBE="github.com/$REPO.git/info/refs?service=git-upload-pack api.github.com/rate_limit"
netbad() { local u c b=""; for u in $GHPROBE; do c=$(${CURL:-curl} -sS -o /dev/null -w '%{http_code}' --max-time 20 -K - "https://$u" 2>/dev/null <<<"user = \"x-access-token:${TOKEN:-}\"")   # the token on stdin, not in ps
  [[ "$c" =~ ^[23][0-9][0-9]$ ]] || b="$b${u%%/*}:${c:-000} "; done; printf '%s' "${b% }"; }   # "host:code ..."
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
# qa(?!-\d+:): a row id "QA-1343: ..." is a building lane, "qa ..." and "QA-AFTER-MERGE" are not (PIPE-BATCH-1218; build-lane-cap.py's same pattern).
NOTLANE='^(Lead\b|Founder (desk|chat)\b|Desk\b|Strategy desk|Enforcer\b|qa(?!-\d+:)\b|CTO\b|canary\b)'   # a canary is no building lane (fresh review 2)
# A title may start with a status mark and word ("▶ CURRENT Lead ·", "⏸ STANDBY", "✓ ENDED"; PIPE-C16-READER): both are
# stripped before the NOTLANE match; a STANDBY or ENDED (or DONE, PAUSED) session is not building, so never a lane.
STATUSMARK='^[^\w]*\s*(?:(CURRENT|LIVE|ACTIVE|STANDBY|ENDED|DONE|PAUSED)\b)?[\s·:|-]*'
jqt='def t: try ((. // "") | sub("\\.[0-9]+"; "") | sub("\\+00:00$"; "Z") | fromdateiso8601) catch 0;'

# C16 at least 5 building lanes, counted from the Founder desk's sessions-live.json (every session, all pages; the desk
# skill): rows not archived, not a desk/Lead/Enforcer/qa, running or active in 20 min. That file over 20 min old (its
# fetched_at, else its file time) or missing is UNKNOWN, never 0 lanes (6 Dec night: a stale list alarmed "0 building
# lanes"): a FAIL for the Lead, and the lanes-low marker is carried unchanged, neither started nor dropped.
# Under 5: a FAIL for the Lead, with "lanes-low <first epoch>" in the stamp; under 5 for 30 min: red, and the Founder desk
# asks the founder for "start lanes" (DESK line), at most once an hour ("lanes-desk <epoch>" in the stamp; review of #4613).
# The count sits after the arrow, so 3 -> 4 lanes is not a new red finding (the push signature is the text before it).
# Never pauses a builder.
# One reader for the desk's file and list_sessions answers (a list, or an object with sessions/data/items), used by C16
# and C21; read into a variable, not a here-doc inside $( ) (bash 3.2, see C19).
read -r -d '' PYROWS <<'PY' || true
import json, os, re, datetime as d
IST = d.timezone(d.timedelta(hours=5, minutes=30))
def ts(v):   # epoch seconds from an epoch (s or ms) or an ISO time ("IST" or no zone = IST, the desk's fetched_at); None
    if v is None or v == "" or isinstance(v, bool): return None
    if isinstance(v, (int, float)): return v / 1000 if v > 1e11 else float(v)
    s = str(v).strip()
    if re.fullmatch(r"\d{10}(\d{3})?", s): return ts(int(s))
    s = re.sub(r"\s*IST$", "+05:30", s).replace("Z", "+00:00")
    s = re.sub(r"\.(\d+)", lambda m: "." + (m.group(1) + "000000")[:6], s)
    try: t = d.datetime.fromisoformat(s)
    except ValueError: return None
    return (t if t.tzinfo else t.replace(tzinfo=IST)).timestamp()
def load(f, strict=False):   # (rows, fetched epoch or None); raises when unreadable; strict (C16): any row not an object raises
    j = json.load(open(f, encoding="utf-8"))
    rows = j if isinstance(j, list) else next((j[k] for k in ("sessions", "data", "items") if isinstance(j, dict) and isinstance(j.get(k), list)), None)
    if rows is None: raise ValueError("no session list")
    bad = sum(1 for r in rows if not isinstance(r, dict))
    if strict and bad: raise ValueError("%d of %d rows are not objects" % (bad, len(rows)))   # array rows were 0 lanes (PIPE-C16-READER)
    return [r for r in rows if isinstance(r, dict)], (ts(j.get("fetched_at")) if isinstance(j, dict) else None)
def sid(r): return str(r.get("sessionId") or r.get("session_id") or r.get("id") or "")
def status(r): return str(r.get("status") or r.get("session_status") or "").lower()
def archived(r): return r.get("isArchived") is True or r.get("archived") is True or status(r) == "archived"
def running(r): return r.get("isRunning") is True or status(r) in ("running", "working")
def last(r): return max([x for x in (ts(r.get(k)) for k in ("last_event_at", "lastActivityAt", "last_activity_at", "updated_at", "updatedAt")) if x is not None], default=0)
PY
c16() {   # $1 sessions-live.json, $2 now epoch, $3 previous stamp message, $4 startable briefs (briefs(): "<n> (...)" or "ERR ...";
  #          "" = not asked: the older self-test cases)
  local n since m out age py bn bt="" bl=""
  bn=${4:-}; bn=${bn%% *}
  if [ -n "${4:-}" ]; then   # STALL-1218 change 2: a lane needs a brief to start from; under 4 startable is a FAIL for the Lead
    if ! [[ "$bn" =~ ^[0-9]+$ ]]; then bt="startable briefs unreadable (${4#ERR }) -> Lead: count the ready and night briefs by hand"; bl=" · startable briefs unreadable"
    elif [ "$bn" -lt 4 ]; then bt="only $4 startable night or wave briefs (under 4) -> Lead: write briefs into product/briefs/ready/ (or the night list) now"; bl=" · only $4 startable briefs (under 4): write briefs"
    else bl=" · $4 startable briefs"; fi; fi
  py="$PYROWS"$'\n''import sys
f, now, nl, sm = sys.argv[1], int(sys.argv[2]), re.compile(sys.argv[3], re.I), re.compile(sys.argv[4])
try: rows, fa = load(f, strict=True)
except Exception as e: print("ERR", type(e).__name__, str(e)[:60]); sys.exit()
def lane(t):   # a title, its leading status mark and word stripped, that is no desk/Lead/Enforcer/qa; STANDBY/ENDED never
    m = sm.match(t); rest = t[m.end():].strip()
    return bool(rest) and m.group(1) not in ("STANDBY", "ENDED", "DONE", "PAUSED") and not nl.search(rest)
fa = int(min(fa, os.path.getmtime(f)) if fa is not None else os.path.getmtime(f))   # the older of label and file time: a label ahead of the clock never makes an old file fresh (fresh review 3)
n = sum(1 for r in rows if not archived(r) and lane(str(r.get("title") or "")) and (running(r) or last(r) > now - 1200))
print(int(now - fa), n)'
  if [ ! -s "$1" ]; then out="ERR missing"; else out=$(python3 -I -c "$py" "$1" "$2" "$NOTLANE" "$STATUSMARK" 2>&1); fi
  age=${out%% *}; n=${out##* }; secs=$age; [[ "$secs" =~ ^-?[0-9]+$ ]] && age=$(( secs / 60 ))   # stale above 1200 s, not after rounding down (fresh review)
  if [ "$age" = ERR ] || ! [[ "$n" =~ ^[0-9]+$ ]] || [ "$secs" -gt 1200 ]; then
    since=$(sed -nE 's/.*(lanes-low [0-9]{10}).*/\1/p' <<<"$3" | head -1); LOW=$since   # carried unchanged: neither started nor dropped
    LDESK=$(sed -nE 's/.*(lanes-desk [0-9]{10}).*/\1/p' <<<"$3" | head -1)
    if [ "$age" = ERR ]; then fail C16 lanes-low "UNKNOWN building lanes: sessions-live.json unreadable (${out#ERR }), never counted as 0 -> Lead: ask the Founder desk to rewrite sessions-live.json; count lanes in claude.ai$bl"
    else fail C16 lanes-low "UNKNOWN building lanes: sessions-live.json is $age min old (over 20 min), never counted as 0 -> Lead: ask the Founder desk to refresh sessions-live.json; count lanes in claude.ai$bl"; fi
    return; fi
  if [ "$n" -ge 5 ] && [ -n "$bt" ]; then fail C16 lanes-low "$n building lanes (5 or more), $bt"; return; fi
  if [ "$n" -ge 5 ]; then pass C16 lanes-low "$n building lanes (5 or more; sessions-live.json $age min old)${bl:+;${bl# ·}}"; return; fi
  since=$(sed -nE 's/.*lanes-low ([0-9]{10}).*/\1/p' <<<"$3" | head -1)
  [ -n "$since" ] && [ "$since" -le "$2" ] || since=$2
  LOW="lanes-low $since"; m=$(( ($2 - since) / 60 ))
  if [ "$m" -ge 30 ]; then red C16 lanes-low "under 5 building lanes for $m min -> founder desk: $n building: ask the founder to say \"start lanes\"$bl"
    local ds; ds=$(sed -nE 's/.*lanes-desk ([0-9]{10}).*/\1/p' <<<"$3" | head -1)
    if [ -n "$ds" ] && [ "$ds" -le "$2" ] && [ $(( $2 - ds )) -lt 3600 ]; then LDESK="lanes-desk $ds"
    else LDESK="lanes-desk $2"; DESKTXT="${DESKTXT}🔴 $n building lanes for $m min (under 5): ask the founder to say \"start lanes\" · "; fi
  else fail C16 lanes-low "$n building lanes for $m min (under 5; red at 30 min) -> Lead: start lanes$bl"; fi
}

# Startable briefs for C16 (STALL-1218 change 2), counted by the existing tools, no second formula: the ready wave briefs
# (finish-checks.py briefs-ready's count: product/briefs/ready/*.md that brief-check.sh accepts) plus the night list's rows
# still to start (night-list.py started: one "MISSED START" line per row with no session; fix and qa-poll rows only, a
# standby Lead is no lane), the night rows only when night-list.py check passes. Prints "<n> (wave W, night X)" or "ERR ...".
briefs() {   # $1 the tools folder (in a git clone: finish-checks.py reads HEAD)
  local fo w nl no=0 rc
  fo=$(cd "$1" && python3 -I finish-checks.py briefs-ready 2>&1); rc=$?
  w=$(sed -nE 's/.*[:;] ([0-9]+) ready briefs.*/\1/p' <<<"$fo" | head -1)
  if [ "$rc" -ge 2 ] || [ -z "$w" ]; then echo "ERR finish-checks.py briefs-ready exit $rc: $(tail -1 <<<"$fo" | cut -c1-80)"; return; fi
  if python3 -I "$1/night-list.py" check >/dev/null 2>&1; then
    nl=$(python3 -I "$1/night-list.py" started 2>&1)
    no=$(grep -cE '^MISSED START: row [^ ]+ \((fix|qa-poll) ' <<<"$nl")
  fi
  echo "$((w + no)) (wave $w, night $no)"
}

# While C16 is UNKNOWN its last red push time is carried in the stamp, so a red that was pushed is not pushed again inside
# the hour once the file is fresh (review round 1).
c16carry() {   # $1 this run's check lines, $2 previous stamp message; prints "red C16:<sig> at <epoch>" or nothing
  grep -q '^FAIL C16 lanes-low: UNKNOWN' <<<"$1" && grep -oE 'red C16:[0-9a-f]{8} at [0-9]{10}' <<<"$2" | head -1; return 0; }

# C21 cloud push health (founder 6 Dec night, after the 6 Dec three-hour stall: claude.ai's GitHub plug-in lost its link at
# the account switch, cloud sessions then acted on GitHub as a read-only account and every push got 403; #5475). Red when
# the newest canary's transcript (its own lines, not the prompt) or a cloud session (id session_..., running or active in
# 60 min) in list_sessions or sessions-live.json reports a push 403 or permissions.push false. A run every 15 min, so the
# founder is pushed within 15 min of the first report. Reads only; a file it cannot read is a FAIL, never a silent PASS.
c21() {   # $1 canary transcript ("" = none read), $2 now epoch, $3... session JSON files
  local canary=$1 now=$2 out py hit; shift 2
  py="$PYROWS"$'\n''import sys
canary, now, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
# The words GitHub and git print for a refused push (machine text: no negation filter). Session rows match only these and a
# permissions object with push false (fresh review: a lane summary describing this alarm, or notifications.push false, is no report).
# git to github.com only: curl and git print "returned error: 403" for any 403, a proxy-blocked host included (fresh review 2).
LIT = re.compile(r"github\.com[^\n]{0,160}returned error: 403|RPC failed; HTTP 403|Permission to \S+ denied to|Write access to repository not granted", re.I)
# The canary brief ends with one fixed line: CANARY PUSH: ok, or CANARY PUSH: refused <code>. The last such line decides;
# without one, only the git and GitHub words above count. Its prose is not read (fresh review 3: "the 403 is fixed" read
# as red, "The push failed. GitHub returned HTTP 403." was missed).
# Markdown around the line (backticks, bold, a list bullet, a quote) is allowed and stripped (fresh review 4).
CANARY = re.compile(r"^(?:\[[a-z_ ]+\])?[ \t>*_`#-]*CANARY PUSH:[ \t*_`]*(ok|refused)\b[ \t]*([^\n]*)", re.I | re.M)
def hits(text):
    m = LIT.search(text)
    return " ".join(m.group(0).split())[:60] if m else None
out, bad, seen = [], [], set()
stale = []
for f in files:
    try: rows, fa = load(f)
    except Exception as e: bad.append(os.path.basename(f)); continue
    if fa is not None: fa = min(fa, os.path.getmtime(f))
    if fa is not None and now - fa > 1200: stale.append(os.path.basename(f)); continue   # an old list keeps no red after the fix (fresh review)
    for r in rows:
        i = sid(r)
        if not i.startswith("session_") or archived(r) or not (running(r) or last(r) > now - 3600): continue
        seen.add(i)   # a session in both files counts once (fresh review 2)
        texts, perm = [], []
        def walk(v, k=""):
            if isinstance(v, str):
                if k not in ("title", "name", "prompt", "initial_prompt", "append_system_prompt"): texts.append(v)
            elif isinstance(v, dict):
                if k == "permissions" and v.get("push") is False: perm.append(1)
                [walk(x, y) for y, x in v.items()]
            elif isinstance(v, list): [walk(x, k) for x in v]
        walk(r)
        h = "permissions push false" if perm else hits("\n".join(texts))
        if h: out.append("%s (%s)" % (i, h))
if canary:
    try: t = open(canary, encoding="utf-8").read()
    except Exception: bad.append("canary")
    else:   # drop the [user] blocks: a brief says "if GitHub answers 403 stop"
        keep, own = [], True
        for line in t.splitlines():
            m = re.match(r"^\[([a-z_ ]+)\]", line)
            if m: own = m.group(1).strip() != "user"
            if own: keep.append(line)
        lines = CANARY.findall("\n".join(keep))
        if lines: h = ("CANARY PUSH: refused " + lines[-1][1].rstrip("*_` \t")).strip()[:60] if lines[-1][0].lower() == "refused" else None
        else: h = hits("\n".join(keep))
        if h: out.insert(0, "the newest canary (%s)" % h)
print("BAD " + " ".join(bad) if bad else "OK %d%s" % (len(seen), "; skipped over 20 min old: " + " ".join(stale) if stale else ""))
for x in sorted(set(out), key=out.index): print("HIT " + x)'
  if [ $# -eq 0 ]; then fail C21 cloud-push "unreadable: no sessions file -> Lead: check the Enforcer's inputs"; return; fi
  out=$(python3 -I -c "$py" "$canary" "$now" "$@" 2>&1) || { fail C21 cloud-push "unreadable: $(tail -1 <<<"$out" | cut -c1-100) -> Lead: check the Enforcer's inputs"; return; }
  hit=$(sed -n 's/^HIT //p' <<<"$out" | sed -E 's/ \(.*//' | paste -sd ' ' -)
  if [ -n "$hit" ]; then
    # The ids ride after the arrow: the push signature is the text before it, so a changed or reordered set of failing
    # sessions is the same finding, pushed again only after 60 min (review round 1).
    red C21 cloud-push "cloud push refused (403 or permissions.push false) -> founder: claude.ai, Settings, Connectors, GitHub: disconnect and connect again with your GitHub account, then the desk starts a canary that pushes (seen: $hit)"
  elif grep -q '^BAD' <<<"$out"; then fail C21 cloud-push "unreadable: $(sed -n 's/^BAD //p' <<<"$out") -> Lead: check the Enforcer's inputs"
  elif grep -q 'skipped over 20 min old' <<<"$out"; then fail C21 cloud-push "UNKNOWN for the desk's sessions: $(sed -nE 's/.*skipped over 20 min old: (.*)/\1/p' <<<"$out") over 20 min old (no push 403 in what was fresh) -> Lead: ask the Founder desk to refresh sessions-live.json"
  else pass C21 cloud-push "no push 403 reported ($(sed -nE 's/^OK (.*)/\1/p' <<<"$out") cloud sessions active in 60 min; canary: $([ -n "$canary" ] && echo read || echo none given))"; fi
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

# C14 disk (DISK-ALARM, founder top fix 3, 12 Dec "go ahead and fix all of those on my behalf"): free space on / under
# 10 GB is red ONCE PER DIP, not every hour as the generic red rule did (each GB lost changed the line, so a new push).
# The push names the 3 biggest folders under the home folder that du can read and the oldest tmp_pack_* over 5 min
# (the main copy's .git and the clone's). Under 3 GB, once more in the same dip, and the Founder desk is told too (the
# DESK line; the Lead gets this report every run, SKILL.md step 8). The dip rides in the stamp as "disk-dip <10|3>
# <first epoch>" while free stays under 10; 10 GB or more ends it. tmp_pack over 1 GiB in the main copy stays a FAIL.
# df and du are the real commands (the self-test puts a stub df on PATH and fake folders in HOME); du runs on push runs only.
DISKDIP=""; DISKPUSH=""
c14() {   # $1 the previous stamp's message, $2 the main copy, $3 the clone, $4 now epoch; sets free (GB, C20 reads it)
  local kb tp lvl seen at step what big old
  kb=$(df -Pk / 2>/dev/null | awk 'NR==2 {print $4}'); DISKDIP=""; DISKPUSH=""
  tp=$(find "$2/.git/objects/pack" "$2/.git/worktrees" -name 'tmp_pack_*' -type f -exec du -k {} + 2>/dev/null | awk '{s += $1} END {print s + 0}')
  seen=$(sed -nE 's/.*disk-dip (10|3) ([0-9]+).*/\1/p' <<<"$1" | head -1); at=$(sed -nE 's/.*disk-dip (10|3) ([0-9]+).*/\2/p' <<<"$1" | head -1)
  if ! [[ "$kb" =~ ^[0-9]+$ ]]; then free=""; [ -n "$seen" ] && DISKDIP="disk-dip $seen $at"   # a bad read keeps the dip
    fail C14 disk "unreadable: df / -> Lead: check disk"; return; fi
  free=$((kb / 1048576))
  if [ "$free" -ge 10 ] && [ -n "$seen" ] && [ "$free" -lt 12 ]; then DISKDIP="disk-dip $seen $at"; fi   # the dip ends at 12 GB (no flapping at 10)
  if [ "$free" -ge 10 ]; then
    if [ "$tp" -gt 1048576 ]; then fail C14 disk "${free} GB free on /, tmp_pack $((tp / 1024)) MiB (over 1 GiB) -> Lead: prune tmp_pack_* over 5 min old"
    else pass C14 disk "${free} GB free on /, tmp_pack $((tp / 1024)) MiB"; fi; return; fi
  lvl=10; [ "$free" -lt 3 ] && lvl=3
  step="Lead: free space now (disk.sh), prune tmp_pack_* over 5 min old"; [ "$lvl" -eq 3 ] && step="Lead and desk: free space now (disk.sh), prune tmp_pack_* over 5 min old"
  if [ -n "$seen" ] && { [ "$seen" -eq 3 ] || [ "$lvl" -eq 10 ]; }; then   # the same dip, no deeper: no second push
    DISKDIP="disk-dip $seen $at"
    fail C14 disk "${free} GB free on / (under $lvl), the founder was pushed at this dip's start (under $seen) -> $step"; return; fi
  DISKDIP="disk-dip $lvl ${at:-$4}"
  # du at most 60 s, in the background and then killed with its children (review of DISK-ALARM round 1: a slow walk or a
  # macOS privacy prompt must not hang the run); du writes each folder as it finishes, so a cut walk lists those done; ~/Library only by its caches and Xcode's data.
  local duf="${TMPDIR:-/tmp}/c14-du.$$" dp n=0
  ls -d "$HOME"/* "$HOME"/.[!.]* "$HOME/Library/Caches" "$HOME/Library/Developer" 2>/dev/null | grep -vxF "$HOME/Library" | tr '\n' '\0' | xargs -0 du -skx > "$duf" 2>/dev/null &
  dp=$!; while kill -0 "$dp" 2>/dev/null && [ "$n" -lt "${C14_DU_SECS:-60}" ]; do sleep 1; n=$((n + 1)); done
  pkill -P "$dp" 2>/dev/null; kill "$dp" 2>/dev/null
  big=$(sort -rn "$duf" 2>/dev/null | head -3 | awk -F'\t' -v h="$HOME/" '{p = $2; if (index(p, h) == 1) p = "~/" substr(p, length(h) + 1); printf "%s%s ", (NR > 1 ? ", " : ""), p; if ($1 >= 1048576) printf "%.1f GB", $1 / 1048576; else printf "%d MB", $1 / 1024}'); rm -f "$duf"
  old=$(find "$2/.git" "$3/.git" -name 'tmp_pack_*' -type f -mmin +5 2>/dev/null | python3 -I -c 'import os, sys, time
f = [l.rstrip("\n") for l in sys.stdin if l.strip()]
f = [p for p in f if os.path.exists(p)]
h = os.path.expanduser("~") + "/"
if f: p = min(f, key=os.path.getmtime); print("%s (%d MiB, %d min old)" % ("~/" + p[len(h):] if p.startswith(h) else p, os.path.getsize(p) >> 20, (time.time() - os.path.getmtime(p)) // 60))' 2>/dev/null)
  what="${free} GB free on / (under $lvl); biggest under ~: ${big:-unreadable}; oldest tmp_pack over 5 min: ${old:-none}"
  red C14 disk "$what -> $step"; DISKPUSH="💾 C14 $(cut -c1-400 <<<"$what") → $step"
  [ "$lvl" -eq 3 ] && DESKTXT="${DESKTXT}💾 disk under 3 GB: $what: tell the founder and the Lead · "
}

# C07 and C08 (STALL-1218, founder 18 Dec: the Founder desk sat behind its own open question card 12:19-14:44 IST while
# C08 printed "alive" every run: the Enforcer's own DESK messages kept its last activity fresh). A session whose `state`
# (or `status`) in list_sessions is needs_input (need_input, requires_action: the same) waits on a prompt only a person
# answers. Its last activity and its transcript are then not read at all, so a message from the Enforcer or another
# session never counts as activity. The first run that sees it records "needs-input <lead|desk> <epoch>" in the stamp,
# carried while the state lasts; 10 min or more from that epoch: red, the founder is pushed "open it and answer the
# prompt". Any other state drops the marker (the next needs_input starts a new clock). Read-only: it answers nothing.
NIN=""; NW=""
minsat() { python3 -I -c 'import sys,datetime as d; t=d.datetime.fromisoformat(sys.argv[1].replace("Z","+00:00")); print(int((int(sys.argv[2])-t.timestamp())//60))' "$1" "$2" 2>/dev/null; }
nin() {   # $1 session row JSON, $2 who (lead|desk), $3 now, $4 previous stamp; sets NW to the minutes waiting, "" when not needs_input
  local st since; NW=""
  st=$(jq -r '(.state // .status // .session_status // "") | ascii_downcase' <<<"$1" 2>/dev/null)
  case "$st" in needs_input|need_input|requires_action) ;; *) return 0;; esac
  since=$(sed -nE "s/.*needs-input $2 ([0-9]{10}).*/\\1/p" <<<"$4" | head -1)
  [ -n "$since" ] && [ "$since" -le "$3" ] || since=$3
  NIN="${NIN:+$NIN }needs-input $2 $since"; NW=$(( ($3 - since) / 60 ))   # set here, not printed: a $( ) would lose NIN
}
c07() {   # $1 sessions JSON, $2 current_lead id (UNKNOWN or ""), $3 now epoch, $4 previous stamp message
  local cl=$2 row la age w; [ "$cl" = UNKNOWN ] && cl=""
  if [ -z "$cl" ] || [ ! -s "$1" ]; then fail C07 lead-alive "unreadable: current_lead line in CURRENT-LEAD.md or --sessions file -> Lead: check CURRENT-LEAD.md"; return; fi
  row=$(jq -c --arg id "$cl" '[.[] | select(.sessionId == $id)][0] // empty' "$1" 2>/dev/null)
  NW=""; [ -n "$row" ] && [ "$(jq -r '.isArchived' <<<"$row")" = false ] && nin "$row" lead "$3" "$4"; w=$NW   # archived: "not a live session" below
  if [ -n "$w" ]; then
    if [ "$w" -ge 10 ]; then red C07 lead-alive "the Lead ($(jq -r '.title // "?"' <<<"$row" | cut -c1-40)) waits on its own prompt $w min (needs_input; messages are not activity) -> founder: the Lead waits on a prompt: open it and answer the prompt"
    else pass C07 lead-alive "$(jq -r '.title' <<<"$row") waits on its own prompt $w min (needs_input; red at 10 min)"; fi; return; fi
  la=$(jq -r '.lastActivityAt // empty' <<<"$row" 2>/dev/null); age=$( [ -n "$la" ] && minsat "$la" "$3" || echo 99999)
  if [ -n "$row" ] && [ "$(jq -r '.isArchived' <<<"$row")" = false ] && { [ "$(jq -r '.isRunning' <<<"$row")" = true ] || [ "$age" -le 40 ]; }; then
    pass C07 lead-alive "$(jq -r '.title' <<<"$row") (${age} min since activity)"
  else red C07 lead-alive "current_lead $cl not a live session (last activity ${age} min) -> founder: no live Lead: say \"take over now\" to the standby"; fi
}
c08() {   # $1 sessions JSON, $2 desk transcript (list_events), $3 current_desk id, $4 now epoch, $5 previous stamp message
  local row la age last w
  if [ "$3" = UNKNOWN ] || [ -z "$3" ]; then fail C08 founder-desk "unreadable: no current_desk line in CURRENT-LEAD.md -> Lead: add current_desk: <desk session id> there"; return; fi
  if [ ! -s "$1" ]; then fail C08 founder-desk "unreadable: --sessions file -> Lead: check the Founder desk"; return; fi
  row=$(jq -c --arg id "$3" '[.[] | select(.sessionId == $id)][0] // empty' "$1" 2>/dev/null)
  if [ -z "$row" ] || [ "$(jq -r '.isArchived' <<<"$row")" != false ]; then fail C08 founder-desk "Founder desk archived or not listed -> Lead: reopen the Founder desk"; return; fi
  nin "$row" desk "$4" "$5"; w=$NW
  if [ -n "$w" ]; then   # before the --desk file: a waiting desk is judged by its state alone
    if [ "$w" -ge 10 ]; then red C08 founder-desk "the Founder desk waits on its own prompt $w min (needs_input; messages are not activity) -> founder: the Founder desk waits on a prompt: open it and answer the prompt"
    else pass C08 founder-desk "waits on its own prompt $w min (needs_input; red at 10 min)"; fi; return; fi
  if [ ! -s "$2" ]; then fail C08 founder-desk "unreadable: --desk file -> Lead: check the Founder desk"; return; fi
  la=$(jq -r '.lastActivityAt // empty' <<<"$row" 2>/dev/null); age=$( [ -n "$la" ] && minsat "$la" "$4" || echo 99999)
  last=$(grep -E '^\[[a-z_ ]+\]' "$2" | tail -1 | sed -E 's/^\[([a-z_ ]+)\].*/\1/')
  if [ "$age" -le 60 ]; then pass C08 founder-desk "alive (${age} min since activity)"
  elif [ -z "$last" ]; then fail C08 founder-desk "unreadable: no message line in the --desk transcript -> Lead: check the Founder desk"
  elif [ "$(jq -r '.isRunning' <<<"$row")" = false ] && [ "$last" != user ]; then pass C08 founder-desk "alive (${age} min since activity, last: ${last:-?})"
  else fail C08 founder-desk "${age} min quiet with the founder's message unanswered -> Lead: wake the Founder desk"; fi
}

# C09's QUEUED-NO-BATCH part (STALL-1218 change 3, founder 18 Dec): an open PR labelled `queued` for over 20 min (from its
# last "labeled queued" event) that no Mergify batch holds is named on C09's line; a C09 that would pass is then a FAIL
# for the Lead. A batch is an open PR whose head branch starts with mergify/ (queue-batches.py's rule), and it holds the
# PRs its title or body names ("#7750", Mergify's draft body "to test [#7750](...)"). A label time that cannot be read
# is named too, never left out.
read -r -d '' PYQUEUED <<'PY' || true
import json, re, sys, datetime as d
pulls, events, now = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), int(sys.argv[3])
if not isinstance(pulls, list) or not isinstance(events, dict): raise SystemExit("ERR the open PR list or the label events are not lists")
def t(s): return d.datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp()
held = set()
for p in pulls:
    if str((p.get("head") or {}).get("ref", "")).startswith("mergify/"):
        held |= {int(x) for x in re.findall(r"#(\d+)(?!\d)", (p.get("title") or "") + "\n" + (p.get("body") or ""))}
n = 0
for p in pulls:
    if str((p.get("head") or {}).get("ref", "")).startswith("mergify/") or "queued" not in [l.get("name") for l in p.get("labels") or []]: continue
    n += 1
    if p["number"] in held: continue
    ev = events.get(str(p["number"]))
    at = [e.get("created_at") for e in ev if e.get("event") == "labeled" and (e.get("label") or {}).get("name") == "queued"] if isinstance(ev, list) else []
    if not at: print("HELD #%d (label time unreadable)" % p["number"]); continue
    m = int((now - t(at[-1])) // 60)
    if m > 20: print("HELD #%d (%d min)" % (p["number"], m))
print("OK %d queued" % n)
PY
c09queued() {   # $1 open PRs (REST /pulls JSON), $2 {"<n>": its issue events}, $3 now epoch; prints C09's suffix, "" when none
  local out
  out=$(python3 -I -c "$PYQUEUED" "$1" "$2" "$3" 2>&1) && grep -q '^OK ' <<<"$out" || { printf '; queued without a batch: unreadable (%s)' "$(tail -1 <<<"$out" | cut -c1-80)"; return; }
  out=$(sed -n 's/^HELD //p' <<<"$out" | head -8 | paste -sd ',' - | sed 's/,/, /g')
  [ -z "$out" ] || printf '; queued over 20 min, no Mergify batch holds it: %s' "$out"
}

# C09's QUEUE-ONLY-MERGE part (founder top fix 3, 12 Dec): the suffix C09's line carries, from queue-only-merge.py's exit
# code and output: "" when every merge in 24 h was Mergify's or a records/pipeline merge P-214 allows; else the flagged PRs.
c09qs() {   # $1 the tool's exit code, $2 its output
  case "$1" in
    0) ;;
    1) printf '; around the queue in 24 h: %s' "$(sed -nE 's/^FLAG  [0-9a-f]+ (#[0-9?]+): by hand, ([0-9]+ product files?),.*/\1 by hand (\2)/p' <<<"$2" | head -5 | paste -sd ',' - | sed 's/,/, /g')";;
    *) printf '; queue-only-merge unreadable: %s' "$(tail -1 <<<"$2" | cut -c1-80)";;
  esac
}

# The founder's push per red finding (reviewer round 4, findings 6 and 7), as a variable for the live run and the self-test:
# stdin the red lines, argv now and the previous stamp. Prints the stamp's "red ..." markers, then the push text, then one
# line per finding red twice in a row with no change (STALL-1218 change 4, founder 18 Dec: the desk is told, once per
# streak: "red2 <Cnn>:<sig>" rides in the stamp while the same finding stays red).
read -r -d '' PYPUSH <<'PY' || true
import hashlib, re, sys
now, prev = int(sys.argv[1]), sys.argv[2]
old = {m.group(1): int(m.group(2)) for m in re.finditer(r"red (C\d+:[0-9a-f]{8}) at (\d+)", prev)}
told = set(re.findall(r"red2 (C\d+:[0-9a-f]{8})", prev))
keep, push, twice = [], [], []
for line in sys.stdin.read().splitlines():
    m = re.match(r"FAIL (C\d+) red [^:]+: (.*) -> (.*)$", line)
    if not m: continue
    key = m.group(1) + ":" + hashlib.sha1(re.sub(r"\b\d+\s*(?:m|min|h)\b", "", m.group(2)).encode()).hexdigest()[:8]   # ages out, ids (R1.87, #4488) kept
    at = old.get(key)
    if at is None or now - at >= 3600:   # C05 carries its finding (which lanes); other checks keep their step text
        at = now; push.append(f"{m.group(1)} {m.group(2)} → {m.group(3)}" if m.group(1) == "C05" else f"{m.group(1)} {m.group(3).split(': ', 1)[-1]}")
    keep.append(f"red {key} at {at}")
    if key in old:   # the previous run had this same finding red: two runs in a row, no change
        keep.append(f"red2 {key}")
        if key not in told: twice.append(f"{m.group(1)} {m.group(2)}"[:160])
text = " · ".join(push)
print(" ".join(keep)); print((text[:180] + "…") if len(text) > 181 else text)
for t in twice: print(t)
PY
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
  wrap() { printf '{"fetched_at":"%s","sessions":%s}' "$(iso $((E - $1)))" "$(cat "$2")" > "$3"; }   # the desk's sessions-live.json
  wrap 60 "$d/s5.json" "$d/L5.json"; wrap 60 "$d/s3.json" "$d/L3.json"
  c "PASS C16 lanes-low: 5 building lanes" "C16: 5 lanes running or active in 20 min (desks, Lead, Enforcer, qa not counted): PASS" c16 "$d/L5.json" "$E" ""
  c "FAIL C16 lanes-low: 3 building lanes for 0 min (under 5; red at 30 min) -> Lead: start lanes" "C16: 3 lanes (one archived, one quiet 2 h): FAIL for the Lead" c16 "$d/L3.json" "$E" ""
  is "$LOW" "lanes-low $E" "C16: the stamp records lanes-low <first epoch>"
  c "FAIL C16 lanes-low: 3 building lanes for 29 min" "C16: under 5 for 29 min: still yellow" c16 "$d/L3.json" "$E" "enforcer x: 1 FAIL lanes-low $((E - 1740))"
  c "FAIL C16 red lanes-low: under 5 building lanes for 30 min -> founder desk: 3 building: ask the founder to say \"start lanes\"" "C16: under 5 for 30 min: red, the count after the arrow" c16 "$d/L3.json" "$E" "lanes-low $((E - 1800))"
  case "$DESKTXT" in *'"start lanes"'*) echo "ok      C16 red: a DESK line asks for start lanes";; *) echo "FAILED  C16 DESK text: $DESKTXT"; bad=1;; esac
  is "$LOW|$LDESK" "lanes-low $((E - 1800))|lanes-desk $E" "C16: the first epoch is carried, the desk time recorded"
  c "FAIL C16 red lanes-low" "C16: 15 min later, still red" c16 "$d/L3.json" $((E + 900)) "lanes-low $((E - 1800)) lanes-desk $E"
  is "$DESKTXT|$LDESK" "|lanes-desk $E" "C16: no second DESK line inside the hour (review of #4613)"
  wrap -3540 "$d/s3.json" "$d/L3h.json"
  c "FAIL C16 red lanes-low" "C16: an hour later" c16 "$d/L3h.json" $((E + 3600)) "lanes-low $((E - 1800)) lanes-desk $E"
  case "$DESKTXT" in *'"start lanes"'*) echo "ok      C16: the DESK line again after 60 min";; *) echo "FAILED  C16 DESK after 60 min: $DESKTXT"; bad=1;; esac
  ses "l1|Leaderboard lane|true|false|0" "l2|CTOR lane|true|false|0" "l3|a|true|false|0" "l4|b|true|false|0" "l5||true|false|0" "x1|Lead 4 standby|true|false|0" > "$d/sw.json"
  wrap 0 "$d/sw.json" "$d/Lw.json"
  c "FAIL C16 lanes-low: 4 building lanes" "C16: Leaderboard/CTOR titles are lanes, an untitled session and Lead 4 are not" c16 "$d/Lw.json" "$E" ""
  ses "l1|QA-1343: clear the red check|true|false|0" "l2|▶ CURRENT QA-12: fix|true|false|0" "x1|QA-AFTER-MERGE round 3|true|false|0" "x2|qa after-merge|true|false|0" "x3|qa-poll PR #7471|true|false|0" > "$d/sq.json"
  wrap 0 "$d/sq.json" "$d/Lq.json"
  c "FAIL C16 lanes-low: 2 building lanes" "C16: a row id QA-1343: is a lane; QA-AFTER-MERGE, qa after-merge and qa-poll are not (PIPE-BATCH-1218)" c16 "$d/Lq.json" "$E" ""
  c "PASS C16 lanes-low: 5 building" "C16: back to 5: PASS, the low mark dropped" c16 "$d/L5.json" "$E" "lanes-low $((E - 1800))"; is "$LOW" "" "C16: no lanes-low in the stamp once 5 build"
  echo 'not json' > "$d/bad.json"; c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json unreadable" "C16: unreadable sessions-live.json: UNKNOWN, never a silent PASS" c16 "$d/bad.json" "$E" ""
  # PIPE-C16-READER (Lead 68 hand-over: real 7, counted 10): rows written as arrays are UNKNOWN, never 0; titles with a
  # leading status mark and word are stripped before the not-a-lane match.
  printf '{"fetched_at":"%s","sessions":[["l1","screens A",true],["l2","forms B",true]]}' "$(iso $((E - 60)))" > "$d/Larr.json"
  c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json unreadable (ValueError 2 of 2 rows are not objects)" "C16: rows written as arrays: UNKNOWN, never 0" c16 "$d/Larr.json" "$E" ""
  case "$(cat "$d/o")" in *" 0 building"*) echo "FAILED  C16: array rows said 0 building lanes"; bad=1;; *) echo "ok      C16: array rows never say 0 building lanes";; esac
  ses "x1|▶ CURRENT Lead · 69 · 8 Dec|true|false|0" "x2|▶ FOUNDER CHAT · 8 Dec|true|false|0" "x3|▶ CURRENT Desk · 8 Dec|true|false|0" \
      "x4|⏸ STANDBY|true|false|0" "x5|✓ ENDED|true|false|0" "l1|screens PF-12 lane|true|false|0" "l2|PIPE-C16-READER enforcer|true|false|0" > "$d/sm.json"
  wrap 60 "$d/sm.json" "$d/Lm.json"
  c "FAIL C16 lanes-low: 2 building lanes" "C16: the five status-marked titles are not lanes, two real lane titles are 2" c16 "$d/Lm.json" "$E" ""
  ses "x4|⏸ STANDBY screens PF-3|true|false|0" "x5|✓ ENDED forms PF-4|true|false|0" "l1|▶ CURRENT runtime PF-5|true|false|0" > "$d/sm2.json"
  wrap 60 "$d/sm2.json" "$d/Lm2.json"
  c "FAIL C16 lanes-low: 1 building lanes" "C16: a STANDBY or ENDED lane is not building, a CURRENT lane is" c16 "$d/Lm2.json" "$E" ""
  # sessions-live.json (founder 6 Dec night): over 20 min old or missing is UNKNOWN, never "0 building lanes".
  printf '[]' > "$d/s0.json"; wrap 1500 "$d/s0.json" "$d/L0old.json"; wrap 1200 "$d/s5.json" "$d/L5at20.json"
  c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json is 25 min old (over 20 min), never counted as 0" "C16: a 25-min-old file with no lanes: UNKNOWN, not 0" c16 "$d/L0old.json" "$E" ""
  case "$(cat "$d/o")" in *" 0 building"*) echo "FAILED  C16: a stale file said 0 building lanes"; bad=1;; *) echo "ok      C16: a stale file never says 0 building lanes";; esac
  is "$LOW|$LDESK" "|" "C16: UNKNOWN starts no lanes-low timer"
  c "FAIL C16 lanes-low: UNKNOWN" "C16: UNKNOWN while low: FAIL, not red" c16 "$d/L0old.json" "$E" "lanes-low $((E - 3600)) lanes-desk $((E - 600))"
  is "$LOW|$LDESK|$DESKTXT" "lanes-low $((E - 3600))|lanes-desk $((E - 600))|" "C16: UNKNOWN carries lanes-low and lanes-desk unchanged, no DESK line"
  c "PASS C16 lanes-low: 5 building lanes (5 or more; sessions-live.json 20 min old)" "C16: exactly 20 min old still counts" c16 "$d/L5at20.json" "$E" ""
  wrap 1259 "$d/s5.json" "$d/L5at2059.json"
  c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json is 20 min old (over 20 min)" "C16: 20 min 59 s old is stale (seconds, not rounded minutes; fresh review)" c16 "$d/L5at2059.json" "$E" ""
  c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json unreadable (missing)" "C16: no sessions-live.json: UNKNOWN" c16 "$d/none.json" "$E" ""
  printf '{"fetched_at":"%s","data":[%s]}' "$(TZ=Asia/Kolkata python3 -I -c 'import sys,datetime as d; print(d.datetime.fromtimestamp(int(sys.argv[1]), d.timezone(d.timedelta(hours=5, minutes=30))).strftime("%Y-%m-%d %H:%M IST"))' $((E - 300)))" \
    "$(for i in 1 2 3 4 5; do printf '%s{"id":"session_fake%s","title":"lane %s","status":"idle","updated_at":"%s"}' "$([ "$i" -gt 1 ] && echo ,)" "$i" "$i" "$(iso $((E - 60)))"; done)" > "$d/Lapi.json"
  c "PASS C16 lanes-low: 5 building lanes (5 or more; sessions-live.json 5 min old)" "C16: sessions-API rows (id, status, updated_at) and an IST fetched_at" c16 "$d/Lapi.json" "$E" ""
  printf '{"fetched_at":"%s","data":[%s]}' "$(iso $((E - 60)))" \
    "$(for i in 1 2 3 4 5; do printf '%s{"id":"session_fake%s","title":"lane %s","status":"idle","last_event_at":"%s"}' "$([ "$i" -gt 1 ] && echo ,)" "$i" "$i" "$(iso $((E - 300)))"; done)" > "$d/Llev.json"
  c "PASS C16 lanes-low: 5 building lanes" "C16: idle lanes active in 20 min by the API's last_event_at count (Copilot, #5506)" c16 "$d/Llev.json" "$E" ""
  mtl=$(ses "l1|a|true|false|0"); printf '%s' "$mtl" > "$d/Lmt.json"; touch -d "@$((E - 1800))" "$d/Lmt.json" 2>/dev/null || TZ=UTC touch -t "$(TZ=UTC python3 -I -c 'import sys,datetime as d; print(d.datetime.fromtimestamp(int(sys.argv[1]), d.timezone.utc).strftime("%Y%m%d%H%M.%S"))' $((E - 1800)))" "$d/Lmt.json"
  ft() { TZ=UTC python3 -I -c 'import sys,datetime as d; print(d.datetime.fromtimestamp(int(sys.argv[1]), d.timezone.utc).strftime("%Y%m%d%H%M.%S"))' "$1"; }
  wrap -3600 "$d/s5.json" "$d/Lfut.json"; touch -d "@$((E - 3000))" "$d/Lfut.json" 2>/dev/null || TZ=UTC touch -t "$(ft $((E - 3000)))" "$d/Lfut.json"
  c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json is 50 min old" "C16: a fetched_at an hour ahead on a 50-min-old file is UNKNOWN, not fresh (fresh review 3)" c16 "$d/Lfut.json" "$E" ""
  TZ=UTC c "FAIL C16 lanes-low: UNKNOWN building lanes: sessions-live.json is 30 min old" "C16: no fetched_at: the file time decides" c16 "$d/Lmt.json" "$E" ""

  # C21 cloud push health (founder 6 Dec night): a cloud session or the newest canary reporting a push 403 is red.
  cs() { printf '[{"sessionId":"session_fakeA1","title":"%s","isRunning":false,"isArchived":%s,"lastActivityAt":"%s","post_turn_summary":{"recent_action":"%s"}%s}]' "$1" "$2" "$(iso $((E - $3)))" "$4" "${5:-}"; }
  cs "screens R1.9" false 300 "git push: fatal: unable to access https://github.com/expat-ready/xpatready.git/: The requested URL returned error: 403" > "$d/c403.json"
  cs "fix the push 403 alarm" false 300 "pushed the branch, CI green" > "$d/ctitle.json"
  cs "forms R1.4" false 7200 "remote: Permission to expat-ready/xpatready.git denied to someone" > "$d/cold.json"
  cs "forms R1.4" false 300 "repository read" ',"permissions":{"push":false,"pull":true}' > "$d/cperm.json"
  ses "local_fakeL1|screens A|true|false|0" > "$d/cloc.json"
  c "FAIL C21 red cloud-push: cloud push refused (403 or permissions.push false) -> founder: claude.ai, Settings, Connectors, GitHub" "C21: a cloud lane's summary quotes git's 403: red, the founder's step" c21 "" "$E" "$d/c403.json"
  case "$(cat "$d/o")" in *"(seen: session_fakeA1)") echo "ok      C21: the session ids ride after the arrow";; *) echo "FAILED  C21 ids: $(cat "$d/o")"; bad=1;; esac
  c "FAIL C21 red cloud-push: cloud push refused (403 or permissions.push false) -> founder" "C21: permissions.push false on a cloud session: red" c21 "" "$E" "$d/cloc.json" "$d/cperm.json"
  cs "forms R1.4" false 300 "remote: Write access to repository not granted." > "$d/cwa.json"
  cs "forms R1.4" false 300 "curl: (22) The requested URL returned error: 403" > "$d/cprx.json"
  c "PASS C21 cloud-push: no push 403 reported (1" "C21: a proxy 403 on some host (not github.com) is no push report (fresh review 2)" c21 "" "$E" "$d/cprx.json"
  cs "forms R1.4" false 300 "fatal: unable to access https://github.com/expat-ready/xpatready.git/: The requested URL returned error: 403" > "$d/cgit.json"
  c "FAIL C21 red cloud-push" "C21: git's 403 from github.com: red" c21 "" "$E" "$d/cgit.json"
  is "$(c21 "" "$E" "$d/cgit.json" "$d/cgit.json" | grep -c 'seen: session_fakeA1)$')|$(c21 "" "$E" "$d/ctitle.json" "$d/ctitle.json" | grep -o '(1 cloud')" "1|(1 cloud" "C21: a session in both files counts once"
  c "FAIL C21 red cloud-push" "C21: GitHub's \"Write access to repository not granted\" (it holds \"not\"): red" c21 "" "$E" "$d/cwa.json"
  cs "enforcer fix" false 300 "Added C21: red when a cloud lane reports a push 403" ',"branch":"claude/c21-push-403-alarm"' > "$d/ctalk.json"
  c "PASS C21 cloud-push: no push 403 reported (1 cloud" "C21: a lane writing about the alarm (summary, branch name): PASS" c21 "" "$E" "$d/ctalk.json"
  # Fresh review 3: the canary is read from its fixed last line, CANARY PUSH: ok or refused <code>; its prose never decides.
  for w in "CANARY PUSH: refused 403" "CANARY PUSH: refused permissions.push false" "Push works now.\n[assistant] CANARY PUSH: refused 403 (after the retry)" "CANARY PUSH: ok\n[assistant] CANARY PUSH: refused 403" "The push failed. GitHub returned HTTP 403.\n[assistant] CANARY PUSH: refused 403" "fatal: unable to access https://github.com/expat-ready/xpatready.git/: The requested URL returned error: 403" "error: RPC failed; HTTP 403 curl 22" "The push failed. GitHub returned HTTP 403.\n\`CANARY PUSH: refused 403\`" "The push failed. GitHub returned HTTP 403.\n**CANARY PUSH: refused 403**" "The push was refused. HTTP 403.\n- CANARY PUSH: refused 403"; do printf "[assistant] $w\n" > "$d/can-w.txt"
    c "FAIL C21 red cloud-push" "C21: the canary says \"$w\": red" c21 "$d/can-w.txt" "$E" "$d/ctitle.json"; done
  for w in "CANARY PUSH: ok" "Push works now: the 403 is fixed.\n[assistant] CANARY PUSH: ok" "403 fixed: push works." "Push OK (it was 403 before the re-link)." "Push succeeded, so the 403 is resolved." "push 403, not fixed yet" "repo read: permissions.push false" "CANARY PUSH: refused 403\n[assistant] Retried after the re-link.\n[assistant] CANARY PUSH: ok" "I will end with CANARY PUSH: ok or CANARY PUSH: refused <code>." "CANARY PUSH: refused 403\n[assistant] \`CANARY PUSH: ok\`"; do printf "[assistant] $w\n" > "$d/can-w.txt"
    c "PASS C21 cloud-push" "C21: the canary says \"$w\": PASS" c21 "$d/can-w.txt" "$E" "$d/ctitle.json"; done
  s1=$(c21 "" "$E" "$d/c403.json"); s2=$(c21 "" "$E" "$d/cwa.json" "$d/c403.json")   # one push per 60 min, whatever sessions fail
  is "${s1%% -> *}" "${s2%% -> *}" "C21: a changed or reordered set of failing sessions keeps one push signature"
  is "$(c16carry "FAIL C16 lanes-low: UNKNOWN building lanes: x" "enforcer x red C16:0123abcd at $E red C21:89abcdef at $E")" "red C16:0123abcd at $E" "C16 UNKNOWN: its last red push time is carried (no second push inside the hour)"
  is "$(c16carry "FAIL C16 lanes-low: 3 building lanes" "red C16:0123abcd at $E")" "" "C16 counted: nothing carried (the dedupe step decides)"
  c "PASS C21 cloud-push: no push 403 reported (1 cloud sessions active in 60 min; canary: none given)" "C21: 403 only in a title: PASS" c21 "" "$E" "$d/ctitle.json"
  c "PASS C21 cloud-push: no push 403 reported (0 cloud sessions" "C21: a 403 two hours old (session quiet): not counted" c21 "" "$E" "$d/cold.json"
  printf '[user] Push an empty branch; if GitHub answers 403 stop and say so.\n[assistant] Push works: branch on origin, no 403.\n' > "$d/can-ok.txt"
  printf '[user] Push an empty branch.\n[assistant] remote: Permission to expat-ready/xpatready.git denied to example-bot.\n' > "$d/can-403.txt"
  c "PASS C21 cloud-push: no push 403 reported (1 cloud sessions active in 60 min; canary: read)" "C21: the canary pushed (the brief's \"if 403\" and \"no 403\" are not reports)" c21 "$d/can-ok.txt" "$E" "$d/ctitle.json"
  c "FAIL C21 red cloud-push: cloud push refused (403 or permissions.push false) -> founder" "C21: the canary reports a push 403: red" c21 "$d/can-403.txt" "$E" "$d/ctitle.json"
  c "FAIL C21 cloud-push: unreadable: bad.json" "C21: an unreadable sessions file: FAIL, never a silent PASS" c21 "" "$E" "$d/bad.json"
  c "FAIL C21 cloud-push: unreadable: canary" "C21: a canary file that cannot be read: FAIL" c21 "$d/no-canary.txt" "$E" "$d/ctitle.json"
  c "FAIL C21 cloud-push: unreadable: none.json" "C21: a missing sessions-live.json: FAIL, never a silent PASS (Copilot, #5506)" c21 "" "$E" "$d/ctitle.json" "$d/none.json"
  printf '{"data":[{"id":"session_fakeB2","title":"x","status":"idle","last_event_at":"%s","permissions":{"push":false}}]}' "$(iso $((E - 600)))" > "$d/clev.json"
  c "FAIL C21 red cloud-push" "C21: a cloud session active by last_event_at is scanned" c21 "" "$E" "$d/clev.json"
  cs "enforcer fix" false 300 "Added C21: red when the canary reports permissions.push false" ',"notifications":{"push":false}' > "$d/cphr.json"
  c "PASS C21 cloud-push: no push 403 reported (1" "C21: the alarm phrase in a lane summary and notifications.push false: PASS (fresh review)" c21 "" "$E" "$d/cphr.json"
  printf '[user] End with CANARY PUSH: ok or CANARY PUSH: refused <code>.\n[assistant] repo read: permissions.push false\nCANARY PUSH: refused permissions.push false\n' > "$d/can-perm.txt"
  c "FAIL C21 red cloud-push: cloud push refused (403 or permissions.push false) -> founder" "C21: the canary line refused permissions.push false: red (the brief in [user] is skipped)" c21 "$d/can-perm.txt" "$E" "$d/ctitle.json"
  printf '{"fetched_at":"%s","data":[{"id":"session_fakeC3","title":"x","status":"idle","last_event_at":"%s","post_turn_summary":"The requested URL returned error: 403"}]}' "$(iso $((E - 1500)))" "$(iso $((E - 600)))" > "$d/cstale.json"
  c "FAIL C21 cloud-push: UNKNOWN for the desk's sessions: cstale.json over 20 min old" "C21: a sessions-live.json over 20 min old keeps no red, and says UNKNOWN (fresh review 3)" c21 "" "$E" "$d/cstale.json"
  cs "forms R1.4" false 300 "error: RPC failed; HTTP 403 curl 22 The requested URL returned error: 403" > "$d/crpc.json"
  c "FAIL C21 red cloud-push" "C21: git's RPC failed; HTTP 403 (no host on the line): red (fresh review 3)" c21 "" "$E" "$d/crpc.json"
  # STALL-1218 (founder 18 Dec): the four changes, each failing on the script before it and passing now.
  # Change 1, the replay: the Founder desk sat behind its own open question card 12:19-14:44 IST on 18 Dec; the
  # Enforcer's DESK messages kept its last activity fresh, so C08 said "alive" every run. Runs every 15 min, stamp to stamp.
  R0=1797576540   # 18 Dec 2026 12:19 IST
  srow() { printf '[{"sessionId":"%s","title":"%s","isRunning":%s,"isArchived":false,"lastActivityAt":"%s"%s}]' "$1" "$2" "$3" "$(iso $4)" "${5:-}"; }
  printf '[assistant] Which one do you want? (question card open)\n[user] <peer message from Enforcer> DESK: 🔴 ...\n' > "$d/desk-r.txt"
  stamp=""; rlog=""
  for k in 0 1 2 3 4 5 6 7 8 9; do now=$((R0 + 600 + k * 900))   # 12:29 ... 14:44
    srow local_fakedesk9 "Founder desk 6" true $((now - 60)) ',"state":"needs_input"' > "$d/sr.json"
    rs; NIN=""; LINES=""; fails=0; reds=0
    c08 "$d/sr.json" "$d/desk-r.txt" local_fakedesk9 "$now" "$stamp" > "$d/o" 2>&1; line=$(cat "$d/o")
    out=$(grep '^FAIL C[0-9]* red' <<<"$line" | python3 -I -c "$PYPUSH" "$now" "$stamp")
    rlog="$rlog$(istf "$now" %H:%M) ${line%%:*} push[$(sed -n 2p <<<"$out" | cut -c1-70)] desk[$(sed -n '3,$p' <<<"$out" | cut -c1-40)]"$'\n'
    stamp="enforcer x: ${NIN} $(sed -n 1p <<<"$out")"; done
  is "$(grep -c 'alive' <<<"$rlog")" "0" "STALL replay 12:19-14:44: C08 never says alive while the desk waits on its own prompt (Enforcer messages are not activity)"
  is "$(sed -n 1p <<<"$rlog" | cut -d' ' -f1-5)" "12:29 PASS C08 founder-desk push[]" "STALL replay: 12:29, first seen: not red yet (the stamp records needs-input desk <epoch>)"
  is "$(sed -n 2p <<<"$rlog")" "12:44 FAIL C08 red founder-desk push[C08 the Founder desk waits on a prompt: open it and answer the prompt] desk[]" "STALL replay: 12:44, 15 min waiting: red, the push says open it and answer the prompt"
  is "$(sed -n 3p <<<"$rlog" | sed -E 's/.*desk\[(.*)\]$/\1/')" "C08 the Founder desk waits on its own pr" "STALL replay: 12:59, the same red twice in a row: the desk is told once"
  is "$(sed -n '4,10p' <<<"$rlog" | grep -c 'desk\[\]')|$(grep -c 'FAIL C08 red' <<<"$rlog")|$(sed -n 6p <<<"$rlog" | grep -c 'push\[C08')" "7|9|1" "STALL replay: 13:14-14:44 red every run, no second desk line, the push again at 13:44 (60 min)"
  is "$(sed -nE 's/.*(needs-input desk [0-9]+).*/\1/p' <<<"$stamp")" "needs-input desk $((R0 + 600))" "STALL replay: the stamp carries when needs_input was first seen"
  srow local_fakedesk9 "Founder desk 6" false $((R0 + 9000)) ',"state":"idle"' > "$d/sr.json"; printf '[assistant] Done.\n' > "$d/desk-ok.txt"
  rs; NIN=""; c "PASS C08 founder-desk: alive" "STALL: the prompt answered (state idle): alive again, the needs-input marker dropped" c08 "$d/sr.json" "$d/desk-ok.txt" local_fakedesk9 $((R0 + 9060)) "$stamp"; is "$NIN" "" "STALL: no needs-input marker once the state changes"
  srow local_fakelead9 "Lead 19" true $((R0 - 60)) ',"state":"needs_input"' > "$d/sl.json"
  c "PASS C07 lead-alive: Lead 19 waits on its own prompt 9 min" "STALL C07: the Lead on its own prompt 9 min: not red yet" c07 "$d/sl.json" local_fakelead9 "$R0" "needs-input lead $((R0 - 540))"
  c "FAIL C07 red lead-alive: the Lead (Lead 19) waits on its own prompt 10 min" "STALL C07: the Lead on its own prompt 10 min, though active a minute ago: red" c07 "$d/sl.json" local_fakelead9 "$R0" "needs-input lead $((R0 - 600))"
  case "$(cat "$d/o")" in *"-> founder: the Lead waits on a prompt: open it and answer the prompt") echo "ok      STALL C07: the founder's step is open it and answer the prompt";; *) echo "FAILED  STALL C07 step: $(cat "$d/o")"; bad=1;; esac
  srow local_fakelead9 "Lead 19" true $((R0 - 60)) ',"status":"running"' > "$d/sl2.json"
  c "PASS C07 lead-alive: Lead 19 (" "STALL C07: a running Lead: PASS as before" c07 "$d/sl2.json" local_fakelead9 "$R0" ""
  # Change 2: C16 counts startable briefs too; under 4 is a FAIL even with 5 lanes.
  c "FAIL C16 lanes-low: 5 building lanes (5 or more), only 3 (wave 2, night 1) startable night or wave briefs (under 4) -> Lead: write briefs" "STALL C16: 5 lanes but 3 startable briefs: FAIL" c16 "$d/L5.json" "$E" "" "3 (wave 2, night 1)"
  c "PASS C16 lanes-low: 5 building lanes (5 or more; sessions-live.json 1 min old); 4 (wave 3, night 1) startable briefs" "STALL C16: 5 lanes and 4 startable briefs: PASS" c16 "$d/L5.json" "$E" "" "4 (wave 3, night 1)"
  c "FAIL C16 lanes-low: 5 building lanes (5 or more), startable briefs unreadable" "STALL C16: briefs unreadable: FAIL, never a silent PASS" c16 "$d/L5.json" "$E" "" "ERR finish-checks.py exit 2"
  c "FAIL C16 lanes-low: 3 building lanes for 0 min (under 5; red at 30 min) -> Lead: start lanes · only 2 (wave 2, night 0) startable briefs" "STALL C16: few lanes and few briefs: both on the line" c16 "$d/L3.json" "$E" "" "2 (wave 2, night 0)"
  mkdir -p "$d/bt"; printf 'import sys\nprint("PASS C-briefs-ready: not due (09:00, 21:00 IST, a hand-over); 2 ready briefs in product/briefs/ready/")\n' > "$d/bt/finish-checks.py"
  printf 'import sys\nif sys.argv[1] == "check": sys.exit(0)\nprint("MISSED START: row 1 (fix /next runtime X)\\nMISSED START: row 2 (qa-poll PR #5)\\nMISSED START: row 3 (standby-lead Lead 9 · standby)\\nnight x: 0 of 3 rows started")\nsys.exit(1)\n' > "$d/bt/night-list.py"
  is "$(briefs "$d/bt")" "4 (wave 2, night 2)" "STALL C16 briefs: the ready count of finish-checks.py plus the night rows to start (fix, qa-poll; a standby Lead is no lane)"
  printf 'import sys\nsys.exit(1)\n' > "$d/bt/nlbad.py"; cp "$d/bt/nlbad.py" "$d/bt/night-list.py"
  is "$(briefs "$d/bt")" "2 (wave 2, night 0)" "STALL C16 briefs: a night list that fails check adds nothing"
  printf 'import sys\nprint("FAIL C-briefs-ready: cannot read CURRENT-LEAD.md at HEAD"); sys.exit(2)\n' > "$d/bt/finish-checks.py"
  is "$(briefs "$d/bt" | cut -c1-40)" "ERR finish-checks.py briefs-ready exit 2" "STALL C16 briefs: finish-checks.py unreadable: ERR, never 0"
  # Change 3: C09 names a PR labelled queued over 20 min that no Mergify batch holds.
  printf '[{"number":7678,"title":"screens: x","head":{"ref":"claude/x"},"labels":[{"name":"queued"}],"body":""},{"number":7659,"title":"y","head":{"ref":"claude/y"},"labels":[{"name":"queued"}],"body":""},{"number":7760,"title":"z","head":{"ref":"claude/z"},"labels":[{"name":"queued"}],"body":""},{"number":7759,"title":"merge queue: embarking","head":{"ref":"mergify/merge-queue/1dd36154a0"},"labels":[],"body":"to test [#7659](/x/pull/7659) before"},{"number":7001,"title":"w","head":{"ref":"claude/w"},"labels":[],"body":""}]' > "$d/qp.json"
  printf '{"7678":[{"event":"labeled","label":{"name":"queued"},"created_at":"%s"}],"7659":[{"event":"labeled","label":{"name":"queued"},"created_at":"%s"}],"7760":[{"event":"labeled","label":{"name":"queued"},"created_at":"%s"}]}' "$(iso $((E - 1320)))" "$(iso $((E - 3600)))" "$(iso $((E - 600)))" > "$d/qe.json"
  is "$(c09queued "$d/qp.json" "$d/qe.json" "$E")" "; queued over 20 min, no Mergify batch holds it: #7678 (21 min)" "STALL C09: queued 21 min with no batch is named; one a batch holds, or queued 10 min, is not"
  printf '{"7678":null,"7659":[],"7760":[]}' > "$d/qe2.json"
  is "$(c09queued "$d/qp.json" "$d/qe2.json" "$E" | grep -o '#7678 (label time unreadable)')" "#7678 (label time unreadable)" "STALL C09: an unreadable label time is named, never left out"
  is "$(c09queued "$d/bad.json" "$d/qe.json" "$E" | cut -c1-38)" "; queued without a batch: unreadable (" "STALL C09: an unreadable PR list: said on the line, never silent"
  wq=$(grep -c "elif grep -q '^checks .*not held' <<<\"\$qb\" && \[ -n \"\$qs\" \]; then fail C09" "$0"); qw=$(grep -c '^qs="\$qs\$qq"$' "$0")
  is "$wq|$qw" "1|1" "STALL C09: the queued suffix rides on C09's line and turns a passing C09 into a FAIL"
  # Change 4: the same red finding two runs in a row, no change: one DESK line, then quiet while it stays red.
  r1=$(printf 'FAIL C05 red lane-waiting: waiting on the Lead over 30 min: x 31m (Lead) -> Lead: answer each\n' | python3 -I -c "$PYPUSH" "$E" "")
  r2=$(printf 'FAIL C05 red lane-waiting: waiting on the Lead over 30 min: x 46m (Lead) -> Lead: answer each\n' | python3 -I -c "$PYPUSH" $((E + 900)) "$(sed -n 1p <<<"$r1")")
  r3=$(printf 'FAIL C05 red lane-waiting: waiting on the Lead over 30 min: x 61m (Lead) -> Lead: answer each\n' | python3 -I -c "$PYPUSH" $((E + 1800)) "$(sed -n 1p <<<"$r2")")
  is "$(sed -n '3,$p' <<<"$r1")|$(sed -n '3,$p' <<<"$r2" | cut -c1-40)|$(sed -n '3,$p' <<<"$r3")" "|C05 waiting on the Lead over 30 min: x 4|" "STALL red twice: no desk line on the first run, one on the second, none on the third"
  r4=$(printf 'FAIL C05 red lane-waiting: waiting on the Lead over 30 min: y 31m (Lead) -> Lead: answer each\n' | python3 -I -c "$PYPUSH" $((E + 900)) "$(sed -n 1p <<<"$r1")")
  is "$(sed -n '3,$p' <<<"$r4")" "" "STALL red twice: a changed finding (another lane) is no repeat"
  wd=$(grep -v '^  wd=' "$0" | grep -c "sed 's/^/🔴 red twice, no action: /"); is "$wd" "1" "STALL red twice: the line goes to the desk as \"red twice, no action: <finding>\""
  bash "$0" --clone "$d/elsewhere" >/dev/null 2>&1; is "$?|$([ -e "$d/elsewhere" ] && echo made)" "2|" "own folder: --clone is refused (the clone is always under \$ENFORCER_DIR)"

  # Whom it reports to (founder 6 Dec night): read from CURRENT-LEAD.md, never a hard-coded id.
  printf 'current_lead: local_fakelead1 Lead 9 · x\ncurrent_desk: local_fakedesk1 Founder desk · x\n' > "$d/CL1.md"
  printf 'current_lead: local_fakelead2 Lead 8 · x\n' > "$d/CL2.md"
  is "$(ids "$d/CL1.md" | paste -sd ' ' -)" "lead local_fakelead1 desk local_fakedesk1" "ids: lead and desk from CURRENT-LEAD.md"
  is "$(ids "$d/CL2.md" "$d/CL1.md" | paste -sd ' ' -)" "lead local_fakelead2 desk local_fakedesk1" "ids: the Lead's copy first, the desk from origin/main when the copy has none"
  ids "$d/CL2.md" > "$d/o"; is "$?|$(paste -sd ' ' - < "$d/o")" "1|lead local_fakelead2 desk UNKNOWN" "ids: no current_desk line: UNKNOWN, exit 1"
  mkdir -p "$d/main/$P"; cp "$d/CL1.md" "$d/main/$P/CURRENT-LEAD.md"
  is "$(bash "$0" --ids --main-copy "$d/main" | paste -sd ' ' -)" "lead local_fakelead1 desk local_fakedesk1" "ids: --ids reads the main copy's CURRENT-LEAD.md"
  hc=$(grep -vF 'hard-coded guard' "$0" "$(dirname "$0")/SKILL.md" 2>/dev/null | grep -E '(local|session)_[0-9a-f]{8}-[0-9a-f]{4}-|session_0[0-9A-Za-z]{20,}')   # hard-coded guard
  [ -z "$hc" ] && echo "ok      ids: no session id hard-coded in the script or SKILL.md" || { echo "FAILED  ids: a hard-coded session id: $(head -1 <<<"$hc" | cut -c1-120)"; bad=1; }   # hard-coded guard

  # Its own folder (founder 6 Dec night): a run writes only under $ENFORCER_DIR.
  case "$d" in "$ENF"/*) echo "ok      own folder: temp files go under $ENF";; *) echo "FAILED  own folder: temp dir $d is outside $ENF"; bad=1;; esac
  mkdir -p "$d/t0"; ENFORCER_DIR="$d/own" TMPDIR="$d/t0" bash "$0" --ids --main-copy "$d/main" >/dev/null
  is "$(ls -A "$d/t0" | wc -l | tr -d ' ')|$([ -d "$d/own/tmp" ] && echo own)" "0|own" "own folder: a run writes nothing in TMPDIR outside \$ENFORCER_DIR"
  is "$TMPDIR|$GITHUB_METER_DIR" "$ENF/tmp|$ENF/meter" "own folder: TMPDIR and the GitHub meter log of every tool it calls are its own"
  sk2="$(dirname "$0")/SKILL.md"
  if [ -f "$sk2" ]; then of=$(grep -oE '\$TMPDIR/[A-Za-z0-9_./-]*' "$sk2" | grep -v '^\$TMPDIR/enforcer/' | head -1)
    [ -z "$of" ] && echo "ok      own folder: every SKILL.md path is under \$TMPDIR/enforcer/" || { echo "FAILED  own folder: SKILL.md writes $of"; bad=1; }
    gl=$(grep -nE '`[^`]*(/\*|\*\.|\[--)[^`]*`' "$sk2" | grep -vE '^[0-9]+:\|' | head -1)   # [--x] too: zsh "bad pattern" (fresh review 2)   # zsh stops on a glob that matches nothing (fresh review)
    [ -z "$gl" ] && echo "ok      SKILL.md commands use no file glob (zsh: no matches found)" || { echo "FAILED  SKILL.md command with a glob: $gl"; bad=1; }
    pn=$(grep -cE '^[0-9]+\. .*PUSH NOT SENT' "$sk2"); is "$pn" "2" "STALL push: SKILL.md steps say plainly to the Lead and the desk when a push was not sent"
    ad=$(grep -c 'allowed_domains' "$sk2"); an=$(grep 'allowed_domains' "$sk2" | grep -c 'github.com.*api.github.com\|api.github.com.*[^.]github.com')
    [ "$ad" -ge 1 ] && [ "$ad" = "$an" ] && echo "ok      GitHub hosts: every allowed_domains in SKILL.md names github.com and api.github.com" || { echo "FAILED  GitHub hosts: $an of $ad allowed_domains lines name both hosts"; bad=1; }
  else echo "skip    SKILL.md paths and hosts: no SKILL.md beside $0"; fi

  # GitHub hosts (founder 6 Dec night): a sandbox that refuses github.com or api.github.com stops the run with the fix.
  up() { printf 200; }; down() { printf 000; return 56; }; prx() { printf 403; }
  is "$(CURL=up netbad)" "" "GitHub hosts: both answer: nothing refused"
  is "$(CURL=down netbad)" "github.com:000 api.github.com:000" "GitHub hosts: both refused: both named"
  is "$(CURL=prx netbad)" "github.com:403 api.github.com:403" "GitHub hosts: a proxy's 403 answer counts as refused"
  tok() { printf 401; }; is "$(CURL=tok netbad)" "github.com:401 api.github.com:401" "GitHub hosts: a refused token is told apart (401), not called a sandbox refusal"
  onlyapi() { case "$*" in *//github.com/*) printf 000; return 56;; esac; printf 200; }
  is "$(CURL=onlyapi netbad)" "github.com:000" "GitHub hosts: only api.github.com allowed (the 6 Dec failure): github.com named"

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
  is "$(c09qs 0 'OK    abc #1: mergify')" "" "C09 queue-only-merge: nothing flagged: no suffix"
  is "$(c09qs 1 "$(printf 'OK    aaa #1: mergify\nFLAG  bbb #2: by hand, 1 product file, e.g. x\nFLAG  ccc #3: by hand, 12 product files, e.g. y\nqueue-only-merge: 2 flagged of 3')")" \
    "; around the queue in 24 h: #2 by hand (1 product file), #3 by hand (12 product files)" "C09 queue-only-merge: flagged merges named on C09's line"
  is "$(c09qs 2 'queue-only-merge: unreadable: no .mergify.yml')" "; queue-only-merge unreadable: queue-only-merge: unreadable: no .mergify.yml" "C09 queue-only-merge: unreadable is said, never silent"
  if [ -f "$R/main-green.py" ]; then   # C09's quarantine lines (MAIN-GREEN-3): one per entry, an expired one says it blocks
    printf 'check_q.ts|ROW-1|2026-12-18T20:00Z|reviewer-agent|a wait\ncheck_z.ts|ROW-2|2026-12-18T03:00Z|lead|y\n' > "$d/q.txt"
    ql=$(python3 -I "$R/main-green.py" quarantine --quarantine "$d/q.txt" --now 2026-12-18T04:00:00Z)
    is "$(grep -c '^quarantine check_' <<<"$ql")|$(grep -c 'EXPIRED .*blocks again' <<<"$ql")" "2|1" "C09 quarantine: one line per entry, the expired one says it blocks again"
  else echo "skip    C09 quarantine: no product tools at $R"; fi
  if [ -f "$R/queue-only-merge.py" ]; then   # C09's QUEUE-ONLY-MERGE part: the tool's own made-up history
    qt=$(python3 -I "$R/queue-only-merge.py" --self-test 2>&1); qrc=$?
    [ "$qrc" -eq 0 ] && echo "ok      C09 queue-only-merge: of a Mergify, a manual product, a records and a pipeline merge, only the manual product one is flagged" \
      || { echo "FAILED  C09 queue-only-merge self-test (exit $qrc): $(grep -m1 FAILED <<<"$qt")"; bad=1; }
  else echo "skip    C09 queue-only-merge: no product tools at $R"; fi

  ses "e1|Enforcer 2 Dec 07:59|false|false|7200" "e2|Enforcer 2 Dec 09:59|true|false|0" "e3|Enforcer 1 Dec|false|true|90000" "e4|Enforcer 2 Dec 09:29|false|false|1500" \
      "l1|screens A|false|false|7200" > "$d/se.json"
  c "PASS C20 disk-25: 30 GB free (25 or more); 1 finished Enforcer sessions for the Lead to archive" "C20: 30 GB: PASS, finished sessions listed" c20 30 "$d/se.json" "$E"
  is "$FINISHED" "e1" "C20: lists only the finished Enforcer session (not running, archived, under 60 min or a lane)"
  c "FAIL C20 disk-25: 24 GB free (under 25; C14 is red under 10); 1 finished" "C20: under 25 GB: FAIL" c20 24 "$d/se.json" "$E"
  ses "l1|screens A|false|false|7200" > "$d/se0.json"
  c "PASS C20 disk-25: 30 GB free (25 or more); no finished Enforcer session" "C20: nothing to archive: PASS" c20 30 "$d/se0.json" "$E"
  c "PASS C20 disk-25: 30 GB free (25 or more); finished Enforcer sessions unreadable" "C20: unreadable sessions: the disk still decides" c20 30 "$d/bad.json" "$E"
  c "FAIL C20 disk-25: unreadable: free disk" "C20: no df answer: FAIL" c20 "" "$d/se.json" "$E"
  # C14 disk once per dip (DISK-ALARM): a stub df on PATH (DFK = its free KiB), fake folders in HOME, an old tmp_pack.
  mkdir -p "$d/bin" "$d/home/big" "$d/home/mid" "$d/home/small" "$d/home/.cache" "$d/mc/.git/objects/pack" "$d/cl/.git/objects/pack"
  printf '#!/bin/sh\n[ -n "$DFK" ] || exit 1\nprintf "Filesystem 1024-blocks Used Available Capacity Mounted on\\n/dev/disk1 500000000 400000000 %%s 90%%%% /\\n" "$DFK"\n' > "$d/bin/df"; chmod +x "$d/bin/df"
  head -c 3000000 /dev/zero > "$d/home/big/f"; head -c 2000000 /dev/zero > "$d/home/.cache/f"; head -c 1000000 /dev/zero > "$d/home/mid/f"; : > "$d/home/small/f"
  head -c 1048576 /dev/zero > "$d/mc/.git/objects/pack/tmp_pack_old"; touch -t 202601010000 "$d/mc/.git/objects/pack/tmp_pack_old"; : > "$d/cl/.git/objects/pack/tmp_pack_new"
  g() { DFK=${1:+$(( $1 * 1048576 + 1000 ))} PATH="$d/bin:$PATH" HOME="$d/home" c14 "$2" "$d/mc" "$d/cl" "$E"; }
  c "PASS C14 disk: 20 GB free on /, tmp_pack 1 MiB" "C14: 20 GB: PASS" g 20 ""
  is "$DISKDIP|$DISKPUSH|$free" "||20" "C14: 20 GB: no dip, no push, C20 reads 20"
  c "FAIL C14 red disk: 9 GB free on / (under 10); biggest under ~: ~/big 2 MB, ~/.cache 1 MB, ~/mid 0 MB; oldest tmp_pack over 5 min: $d/mc/.git/objects/pack/tmp_pack_old (1 MiB," \
    "C14: 9 GB, a new dip: red with the 3 biggest folders and the oldest tmp_pack over 5 min (not the new one)" g 9 "enforcer x"
  is "$DISKDIP|${DISKPUSH%%;*}|$DESKTXT" "disk-dip 10 $E|💾 C14 9 GB free on / (under 10)|" "C14: 9 GB: one push, the stamp marks the dip, the desk not told"
  c "FAIL C14 disk: 9 GB free on / (under 10), the founder was pushed at this dip's start" "C14: 9 GB again in the same dip: FAIL, no red" g 9 "x disk-dip 10 $E red C05:1 at 1"
  is "$DISKDIP|$DISKPUSH" "disk-dip 10 $E|" "C14: the same dip: no second push, the marker carried"
  c "FAIL C14 red disk: 2 GB free on / (under 3); biggest under ~: ~/big" "C14: 2 GB after the 10 GB push: red again (deeper)" g 2 "x disk-dip 10 $E"
  is "$DISKDIP|${DISKPUSH%%;*}|${DESKTXT%% free*}" "disk-dip 3 $E|💾 C14 2 GB free on / (under 3)|💾 disk under 3 GB: 2 GB" "C14: 2 GB: one push, and the desk is told (DESK line)"
  c "FAIL C14 disk: 2 GB free on / (under 3), the founder was pushed at this dip's start (under 3) -> Lead and desk" "C14: 2 GB again: FAIL, no red" g 2 "x disk-dip 3 $E"
  is "$DISKPUSH|$DESKTXT" "|" "C14: 2 GB again: no second push, no second desk message"
  c "FAIL C14 disk: 5 GB free on / (under 10), the founder was pushed" "C14: back up to 5 GB in the same dip: no push" g 5 "x disk-dip 3 $E"
  c "PASS C14 disk: 11 GB free on /" "C14: 11 GB in a dip: PASS" g 11 "x disk-dip 3 $E"
  is "$DISKDIP" "disk-dip 3 $E" "C14: 11 GB keeps the dip (it ends at 12 GB: no push each time free crosses 10)"
  c "FAIL C14 disk: unreadable: df /" "C14: a bad df read in a dip: FAIL" g "" "x disk-dip 10 $E"
  is "$DISKDIP" "disk-dip 10 $E" "C14: a bad df read keeps the dip (no second push after it)"
  c "PASS C14 disk: 12 GB free on /" "C14: 12 GB ends the dip" g 12 "x disk-dip 3 $E"
  is "$DISKDIP" "" "C14: the dip's marker is dropped at 10 GB or more"
  c "FAIL C14 red disk: 9 GB free on / (under 10)" "C14: a new dip after the end: red again" g 9 "x 0 FAIL"
  c "FAIL C14 red disk: 2 GB free on / (under 3)" "C14: straight to 2 GB: red" g 2 ""
  is "${DESKTXT%%:*}" "💾 disk under 3 GB" "C14: straight to 2 GB: the desk is told"
  c "FAIL C14 disk: unreadable: df /" "C14: no df answer: FAIL, never a silent PASS" g "" ""
  printf '#!/bin/sh\n[ "$1" = -skx ] || exec %s "$@"\nshift; for a; do printf "5\\t%%s\\n" "$a"; done\nsleep 30\n' "$(command -v du)" > "$d/bin/du"; chmod +x "$d/bin/du"; t0=$(date +%s)   # hangs only on c14'"'"'s walk
  C14_DU_SECS=2 c "FAIL C14 red disk: 9 GB free on / (under 10); biggest under ~: ~/" "C14: a du that hangs is cut after its time limit, the push still goes" g 9 ""
  is "$(( $(date +%s) - t0 < 10 ))" "1" "C14: the hanging du did not hold the run (under 10 s with a 2 s limit)"; rm -f "$d/bin/du"
  wired=$(grep -c '^\[ -n "\$DISKPUSH" \] && PUSHTXT="\${DISKPUSH}' "$0")
  is "$wired" "1" "C14: the dip's push text goes on the PUSH line"
  # The self-test can never push (Lead 17 on #6690, after the 00:26 IST stray stamp): a copy whose self-test dies at its
  # first line, with git, gh and curl on PATH logging every call, must stop with exit 2 and call none of them.
  mkdir -p "$d/nb"; for x in git gh curl; do printf '#!/bin/sh\necho "%s $*" >> "%s/calls"\nexit 1\n' "$x" "$d/nb" > "$d/nb/$x"; chmod +x "$d/nb/$x"; done
  sed 's|^  d=$(mktemp -d "${TMPDIR:-/tmp}/enf-selftest|  : $(( 1 + )); &|' "$0" > "$d/nb/broken.sh"
  PATH="$d/nb:$PATH" ENFORCER_DIR="$d/nbe" bash "$d/nb/broken.sh" --self-test > "$d/nb/out" 2>&1; nrc=$?
  is "$(grep -c '^  : \$(( 1 + )); ' "$d/nb/broken.sh")|$nrc|$(grep -c 'no live run' "$d/nb/out")|$(cat "$d/nb/calls" 2>/dev/null | grep -c .)" "1|2|1|0" \
    "self-test: a shell error inside it stops with exit 2 and calls no git, gh or curl (it can never push a stamp)"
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
# A shell error inside the self-test (an arithmetic error aborts the whole if block in bash) must never fall through to
# the live run below: 13 Dec 00:26 IST it did, and a self-test pushed a stamp (DISK-ALARM's first try). Stop here.
[ "$SELF" -eq 1 ] && { echo "FAILED  self-test aborted before its end (a shell error above): no live run"; rm -rf "${d:-}"; exit 2; }
TOKEN=$(gh auth token 2>/dev/null) || TOKEN=""
[ -n "$TOKEN" ] || { echo "FAIL C00 red setup: no GitHub token (gh auth token) -> Lead: fix gh auth on the Mac"; echo "PUSH: Enforcer could not run: no GitHub token on the Mac"; exit 1; }
export GH_TOKEN="$TOKEN"
nb=$(netbad)
if grep -qE ':(401|404)( |$)' <<<"$nb"; then echo "FAIL C00 red setup: GitHub refused the token ($nb) -> Lead: fix gh auth on the Mac"; echo "PUSH: Enforcer could not run: GitHub refused the token"; exit 1; fi
[ -z "$nb" ] || { nb=$(sed -E 's/:[0-9]+//g' <<<"$nb"); echo "FAIL C00 red setup: this run's sandbox refuses $nb -> enforcer session: run the download and the script with allowed_domains github.com and api.github.com (SKILL.md steps 2 and 7)"; echo "PUSH: Enforcer could not run: the sandbox refuses $nb"; exit 1; }
NOW=$(/bin/date -u +%s); IST=$(TZ=Asia/Kolkata /bin/date '+%H:%M'); H=$(TZ=Asia/Kolkata /bin/date '+%H'); MIN=$(TZ=Asia/Kolkata /bin/date '+%M')
ep() { [[ "${1:-}" =~ ^[0-9]{10}$ ]] && [ "$1" -le $((NOW + 300)) ] && echo "$1" || echo 0; }   # an epoch, or 0 (unreadable, future)
mins() { python3 -I -c 'import sys,datetime as d; t=d.datetime.fromisoformat(sys.argv[1].replace("Z","+00:00")); print(int((int(sys.argv[2])-t.timestamp())//60))' "$1" "$NOW" 2>/dev/null; }

# Scratch clone of origin/main (never `timeout` around a fetch: a killed fetch leaves GBs of tmp_pack garbage).
# The token reaches git once, from the environment, scoped to github.com (review of ENF-SHALLOW-CLONE round 1: env plus
# -c sent the header twice; and -c put it in ps): every git call below, and the on-demand fetches of a filtered clone.
export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0="http.https://github.com/.extraheader" \
  GIT_CONFIG_VALUE_0="Authorization: basic $(printf 'x-access-token:%s' "$TOKEN" | base64 | tr -d '\n')"
# ENF-SHALLOW-CLONE (12 Dec: a full re-clone took 2.6 GB of .git with the disk near 10 GB; Lead 16 hand-built the fix):
# the clone borrows the main copy's objects (--reference: .git/objects/info/alternates, about 3 MB of its own .git, full
# history, so every check sees what a full clone sees), core.commitGraph off as on Lead 16's hand-built copy. With no
# usable main copy (none, or shallow: git refuses a shallow reference), --depth 500 --filter=blob:none (about 200 MB of
# .git; old files come on demand, with the token above). A partial main copy is no reference either (its objects are
# not all there). A clone of the other kind, or one whose fetch or checkout fails or whose HEAD tree or history cannot
# be read (the main copy pruned an object), is deleted and made again, once.
REF="$MAIN/.git/objects"; [ -d "$REF" ] && [ ! -f "$MAIN/.git/shallow" ] && [ -z "$(git -C "$MAIN" config remote.origin.promisor 2>/dev/null)" ] || REF=""
clone_kind() { [ -s "$CLONE/.git/objects/info/alternates" ] && echo ref || echo filter; }
clone_make() { rm -rf "$CLONE"
  if [ -n "$REF" ]; then git clone -q --reference "$MAIN" --single-branch -b main "https://github.com/$REPO.git" "$CLONE" 2>&1 | tail -2
    git -C "$CLONE" config core.commitGraph false 2>/dev/null
  else git clone -q --depth 500 --filter=blob:none --single-branch -b main "https://github.com/$REPO.git" "$CLONE" 2>&1 | tail -2; fi; }
clone_update() { if [ -n "$REF" ]; then git -C "$CLONE" fetch -q origin main 2>&1 | tail -2
  else git -C "$CLONE" fetch -q --depth 500 origin main 2>&1 | tail -2; fi; [ "${PIPESTATUS[0]}" -eq 0 ] || return 1
  git -C "$CLONE" checkout -q -f --detach FETCH_HEAD 2>&1 | tail -2; [ "${PIPESTATUS[0]}" -eq 0 ] || return 1
  git -C "$CLONE" cat-file -e 'HEAD^{tree}' 2>/dev/null && git -C "$CLONE" rev-list --count HEAD >/dev/null 2>&1; }
if [ ! -d "$CLONE/.git" ] || [ "$(clone_kind)" != "$([ -n "$REF" ] && echo ref || echo filter)" ]; then clone_make
elif ! clone_update; then clone_make; fi
T="$CLONE/$P/tools"; [ -f "$T/sle-watch.py" ] || { echo "FAIL C00 red setup: scratch clone $CLONE has no tools -> Lead: delete $CLONE"; echo "PUSH: Enforcer could not run: scratch clone broken"; exit 1; }
cd "$CLONE" || exit 1
W=$(mktemp -d "${TMPDIR:-/tmp}/enforcer.XXXXXX"); trap 'rm -rf "$W"' EXIT
gh() { bash "$T/gh.sh" "$@"; }   # gh with the TLS fallback (P-363), as the tools use it
TO=$(ids "$MAIN/$P/CURRENT-LEAD.md" "$CLONE/$P/CURRENT-LEAD.md"); LEAD_ID=$(sed -n 's/^lead //p' <<<"$TO"); DESK_ID=$(sed -n 's/^desk //p' <<<"$TO")

# The previous run's stamp (refs/heads/enforcer/stamp): C01 reads its "lead-told <epoch>" marker.
git fetch -q --depth 1 origin "+refs/heads/enforcer/stamp:refs/enforcer/stamp" 2>/dev/null
prev_msg=$(git log -1 --format=%B refs/enforcer/stamp 2>/dev/null); TOLD=""

# C01 the Lead's 30-min check ran in the last 35 min (newest of lead-watch's local stamp and the pushed
# refs/heads/lead/check-stamp). Over 35: the Lead is told, and this run's stamp records "lead-told <check epoch>". The
# next run at least 10 min after the Lead was told ("lead-told <check epoch> at <told epoch>", carried from stamp to
# stamp) that still sees the same old check: red, the founder is pushed. Over 50 is red regardless. A retry seconds
# later stays yellow (reviewer, 09:2x).
t_loc=$(ep "$(tr -d '[:space:]' < "$LW/last-check" 2>/dev/null)")
git fetch -q --depth 1 origin "+refs/heads/lead/check-stamp:refs/enforcer/lead-stamp" 2>/dev/null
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

# C07 and C08: functions above (STALL-1218), so the self-test can replay a stalled session.
c07 "$SESS" "$LEAD_ID" "$NOW" "$prev_msg"
c08 "$SESS" "$DESK" "$DESK_ID" "$NOW" "$prev_msg"

# C09 merge queue held by checks or red main (queue-blocked.py: main's guards, failed merge batches, dequeues in 2 h).
qb=$(python3 -I "$T/queue-blocked.py" 2>&1); rc=$?
# PIPE-MAIN-SMOKE: "ACT   main red: ..." (pr-suites on a push to main failed) comes first and asks for a plain revert.
# QUEUE-ONLY-MERGE (founder top fix 3, 12 Dec): a merge on main in the last 24 h that Mergify did not make and that is not
# one P-214 allows by hand (Mergify's own "records" and "pipeline" queues: every file a record, or a pipeline path or a
# record) is named on C09's line; a C09 that would pass is a FAIL for the Lead (queue-only-merge.py, also CI on main).
qo=$(python3 -I "$T/queue-only-merge.py" --since-hours 24 --ref HEAD 2>&1); qs=$(c09qs "$?" "$qo")
# QUEUED-NO-BATCH (STALL-1218): the open PRs, and the label events of each one labelled queued (up to 5 pages of 100).
qq="; queued without a batch: unreadable (the open PR list)"
echo '[]' > "$W/pulls.json"; pg=1; while [ "$pg" -le 3 ]; do one=$(gh api "repos/$REPO/pulls?state=open&per_page=100&page=$pg" 2>/dev/null)   # up to 300 open PRs
  jq -e 'type == "array"' >/dev/null 2>&1 <<<"$one" || { echo null > "$W/pulls.json"; break; }
  jq -c -s '.[0] + .[1]' "$W/pulls.json" <(echo "$one") > "$W/pulls.tmp" && mv "$W/pulls.tmp" "$W/pulls.json"; [ "$(jq length <<<"$one")" -lt 100 ] && break; pg=$((pg + 1)); done
if jq -e 'type == "array"' "$W/pulls.json" >/dev/null 2>&1; then
  echo '{}' > "$W/qev.json"
  for n in $(jq -r '.[] | select(.head.ref | startswith("mergify/") | not) | select([.labels[].name] | index("queued")) | .number' "$W/pulls.json"); do
    ev='[]'; pg=1; while [ "$pg" -le 5 ]; do one=$(gh api "repos/$REPO/issues/$n/events?per_page=100&page=$pg" 2>/dev/null)
      jq -e 'type == "array"' >/dev/null 2>&1 <<<"$one" || { ev=null; break; }
      ev=$(jq -c -s '.[0] + .[1]' <(echo "$ev") <(echo "$one")); [ "$(jq length <<<"$one")" -lt 100 ] && break; pg=$((pg + 1)); done
    jq -c --arg n "$n" --argjson e "$ev" '. + {($n): $e}' "$W/qev.json" > "$W/qev.tmp" && mv "$W/qev.tmp" "$W/qev.json"; done
  qq=$(c09queued "$W/pulls.json" "$W/qev.json" "$NOW"); fi
qs="$qs$qq"
# MAIN-GREEN-3 (revert first): when main-revert.yml has opened the revert PR, the line names it and asks only for its review.
if grep -q '^ACT   main red.*: revert PR #[0-9]* is open' <<<"$qb"; then red C09 queue-held "$(grep -m1 '^ACT   main red' <<<"$qb" | sed 's/^ACT *//' | cut -c1-260)$qs -> reviewer: approve the revert PR's head (it merges on its checks)"
elif grep -q '^ACT   main red' <<<"$qb"; then red C09 queue-held "$(grep -m1 '^ACT   main red' <<<"$qb" | sed 's/^ACT *//' | cut -c1-220)$qs -> Lead: open a plain git revert of the merge that broke main now"
elif grep -q '^ACT' <<<"$qb"; then red C09 queue-held "$(grep '^ACT' <<<"$qb" | head -2 | sed 's/^ACT *//' | cut -c1-140 | tr '\n' ' ')$qs -> Lead: read and merge the check-only fix"
elif grep -q '^checks .*not held' <<<"$qb" && [ -n "$qs" ]; then fail C09 queue-held "main's guards green, no failed batch or dequeue in 2 h$qs -> Lead: a merge by hand: ask the founder why, outside P-214, and record it; a queued PR with no batch: read its Mergify check and requeue or fix it"
elif grep -q '^checks .*not held' <<<"$qb"; then pass C09 queue-held "main's guards green, no failed batch or dequeue in 2 h; every merge in 24 h by Mergify or P-214"
else fail C09 queue-held "unreadable (queue-blocked.py exit $rc): $(tail -1 <<<"$qb" | cut -c1-120)$qs -> Lead: run queue-blocked.py"; fi

# C10 a "Question for the tech lead" unanswered over 20 min (SLE Q, the age it prints).
if [ "$SLE_OK" -eq 0 ]; then fail C10 question-20 "unreadable: sle-watch.py gave no dump -> Lead: run sle-watch.py"
else q=$(sed -nE 's/^sle +(miss|due) Q (#[0-9]+): .*unanswered ([0-9]+) min.*/\2 \3/p' <<<"$sle" | awk '$2 > 20 {printf "%s %sm ", $1, $2}')
  [ -n "$q" ] && fail C10 question-20 "unanswered over 20 min: $q-> Lead: answer on the PR" || pass C10 question-20 "no question over 20 min"; fi

# C09's quarantine lines (MAIN-GREEN-3, P-1099): one line per entry of pr-suites-quarantine.txt (main-green.py, the list
# pr-suites reads), not a check of its own (no PASS/FAIL count): owner row, reviewer, hours left or EXPIRED (it blocks again).
while IFS= read -r ql; do [ -n "$ql" ] && emit "INFO C09 $ql"; done <<<"$(python3 -I "$T/main-green.py" quarantine --quarantine "$T/pr-suites-quarantine.txt" 2>&1 || true)"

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

c14 "$prev_msg" "$MAIN" "$CLONE" "$NOW"   # C14 disk, once per dip (DISK-ALARM; function above)

# C15 weekly plan over 90% (get_usage, passed with --weekly).
if ! [[ "$WEEKLY" =~ ^[0-9]{1,3}$ ]]; then fail C15 weekly-plan "unreadable: --weekly not given -> enforcer session: read get_usage"
elif [ "$WEEKLY" -gt 90 ]; then red C15 weekly-plan "weekly plan ${WEEKLY}% used (over 90) -> founder: plan the account switch"
else pass C15 weekly-plan "weekly plan ${WEEKLY}% used"; fi

# C16-C21 (A553; C21 6 Dec night): functions above, beside C02, so the self-test can feed them fake facts.
c16 "$LIVE" "$NOW" "$prev_msg" "$(briefs "$T")"
c17 "$NOW" "$prev_msg"
c18 "$T/outside-deps-watch.py" "" "$NOW" "$prev_msg"
c19 "$MAIN/$P/STATE.md" "$T/cockpit-data.py" "$NOW"
# P-1117 FOUNDER-CLICK: a PR only the founder merges (label founder-click), green 10+ min, joins C19's founder list (no new
# check: A529's cap of 21). Unreadable or missing is said on the list, never left out. Undo: delete these four lines.
if [ ! -f "$T/founder-click-list.py" ]; then fc="founder-click: unreadable (founder-click-list.py missing) -> Lead: check the founder-click PRs by hand"
elif ! fc=$(GITHUB_REPOSITORY="$REPO" GITHUB_TOKEN="$TOKEN" python3 -I "$T/founder-click-list.py" list 2>&1); then fc="$(tail -1 <<<"$fc" | cut -c1-100) -> Lead: check the founder-click PRs by hand"; fi
[ -n "$fc" ] && PENDING="$fc${PENDING:+$'\n'}$PENDING"
c20 "$free" "$SESS" "$NOW"
c21 "$CANARY" "$NOW" "$SESS" "$LIVE"   # the live file always: missing or unreadable is a FAIL, never a silent PASS (Copilot, #5506)

# Founder push (reviewer round 4, findings 6 and 7): one push per red finding, again only when it changes or 60 min have
# passed; only C05's push names its finding, every other check's push is its step. Each red line's signature (its text without
# minute and hour counts; ids like R1.87 and #4488 stay) and first push time ride in the stamp as
# "red <Cnn>:<sig> at <epoch>"; the text is cut by characters, never mid-arrow or mid-emoji.
REDS=""; PUSHTXT=""; RL_OTHER=$(grep -E '^FAIL C[0-9]+ red ' <<<"$LINES" | grep -v '^FAIL C14 red ')   # C14 pushes once per dip (DISKPUSH)
if [ -n "$RL_OTHER" ]; then
  out=$(python3 -I -c "$PYPUSH" "$NOW" "$prev_msg" <<<"$RL_OTHER"); prc=$?
  if [ "$prc" -eq 0 ] && [ -n "$(sed -n 1p <<<"$out")" ]; then REDS=$(sed -n 1p <<<"$out"); PUSHTXT=$(sed -n 2p <<<"$out")
    red2=$(sed -n '3,$p' <<<"$out"); [ -n "$red2" ] && DESKTXT="${DESKTXT}$(sed 's/^/🔴 red twice, no action: /; s/$/ · /' <<<"$red2" | tr -d '\n')"
  else REDS=""; PUSHTXT="$(sed -E 's/^FAIL (C[0-9]+) red [^:]+: .* -> (.*)$/\1 \2/' <<<"$RL_OTHER" | tr '\n' ' ' | cut -c1-170) (dedupe step failed: every red pushed)"; fi
fi
[ -n "$DISKPUSH" ] && PUSHTXT="${DISKPUSH}${PUSHTXT:+ · $PUSHTXT}"
c16keep=$(c16carry "$LINES" "$prev_msg"); [ -n "$c16keep" ] && REDS="${REDS:+$REDS }$c16keep"

# Stamp for the lead-gap alarm (A530 (4)): one empty-tree commit on refs/heads/enforcer/stamp, message = the IST time,
# parent = the previous stamp (fast-forward, never forced). Plumbing only: no working-tree or index change.
st="stamp not pushed (--no-stamp)"
if [ "$STAMP" -eq 1 ]; then
  par=$(git rev-parse -q --verify 'refs/enforcer/stamp^{commit}' 2>/dev/null)
  et=$(git hash-object -t tree -w /dev/null)
  c=$(GIT_AUTHOR_NAME=enforcer GIT_AUTHOR_EMAIL=enforcer@invalid GIT_COMMITTER_NAME=enforcer GIT_COMMITTER_EMAIL=enforcer@invalid \
      git commit-tree "$et" ${par:+-p "$par"} -m "enforcer $(TZ=Asia/Kolkata /bin/date '+%d %b %H:%M IST') epoch $NOW: $fails FAIL ($reds red)${TOLD:+ $TOLD}${GATE:+ $GATE}${LOW:+ $LOW}${LDESK:+ $LDESK}${REMIND:+ $REMIND}${DEPS:+ $DEPS}${DISKDIP:+ $DISKDIP}${NIN:+ $NIN}${REDS:+ $REDS}")
  if [ -n "$c" ] && git push -q origin "${c}:refs/heads/enforcer/stamp" 2>/dev/null; then st="stamp pushed ${c:0:9}"
  else st="stamp push refused"; fail C00 stamp "refs/heads/enforcer/stamp push refused: the 45-min alarm will not see this run -> Lead: check the token and the ref"; fi
fi

# Report block: the Lead gets all of it every run; the founder gets the PUSH line.
pn=$(grep -c '^PASS' <<<"$LINES"); yl=$(grep '^FAIL' <<<"$LINES" | grep -vE '^FAIL C[0-9]+ red ')
rl=$(grep -E '^FAIL C[0-9]+ red ' <<<"$LINES")
echo "---"
echo "Enforcer $IST IST · $pn PASS · $fails FAIL ($reds red) · $st"
echo "TO: lead $LEAD_ID desk $DESK_ID (CURRENT-LEAD.md; SKILL.md steps 8 and 10 send here)"
echo "🟢 automatic ($pn): $(grep '^PASS' <<<"$LINES" | awk '{sub(":", "", $3); printf "%s %s · ", $2, $3}')"
echo "🟡 still manual, Lead by hand ($((fails - reds))):"; [ -n "$yl" ] && sed -E 's/^FAIL (C[0-9]+) ([^:]+): .* -> (.*)$/  \1 \2 -> \3/' <<<"$yl"
echo "🔴 needs action ($reds):"; [ -n "$rl" ] && sed -E 's/^FAIL (C[0-9]+) red ([^:]+): (.*) -> (.*)$/  \1 \2: \4/' <<<"$rl"
echo "🧪 pr-suites quarantine (MAIN-GREEN-3, one line per entry):"; grep '^INFO C09 ' <<<"$LINES" | sed 's/^INFO C09 /  /'   # every line, so a main-green.py fault shows too (review nit)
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
