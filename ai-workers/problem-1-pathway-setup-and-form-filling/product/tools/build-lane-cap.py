#!/usr/bin/env python3
"""Build-lane start cap (P-1093 "Yes, finish-first": at most 5 build lanes; reviews, qa, evidence and main-red fixes
stay outside the cap, P-214; P-1090: enforced by a tool). A 6th build start is refused where lanes start: the
start_session/create_session hook (lane-preflight.sh --hook, the Lead's and the desk's starts) and the desk's night go
(night-list.py plan).

A build brief: it names `/next screens`, `/next forms` or `/next runtime`, or has a line `Kind: build`. Exempt (never
counted, never refused), only by a line that says so: a `Kind:` or `Tag:` line naming review, qa, evidence, main-red or
P-214 (a main-red fix), or a first line starting `/qa` or `/next evidence`. A rule cited in passing never exempts. Any other brief (Lead, desk, Enforcer) is no build.
Running build lanes come from the Founder desk's sessions-live.json (desk skill: every session, all pages, fetched_at
in IST): rows not archived, running or active in the last 20 min, whose title is no Lead/desk/Enforcer/qa/CTO/canary
(enforcer.sh C16's NOTLANE, after its status mark) and names no review, evidence or P-214. The file must be fresh: the
older of its fetched_at and its file time at most 20 min old; missing, unreadable or older -> the build start is refused
with "refresh first" (never counted as 0 lanes).
Fail open for P-214 and Lead starts (Lead 15's read): a Lead start (first line /lead, /desk or "Resume as Lead", or a
`Kind: lead` line; never with /next screens|forms|runtime on the first line) is never a build. When the lanes cannot be
counted (file missing, stale or unreadable, or this script crashes), a brief with P-214 on its FIRST line is allowed
with a WARNING line instead of refused (P-214 cited further down does not count: 20 of 84 real build briefs do);
any other build start is still refused. A crash before the script can judge (a syntax error, no python3) is handled the same way by
lane-preflight.sh (open_ok in shell) and night-list.py.
File: BUILD_LIVE, else the newest of ~/Library/Application Support/Claude/side-session-notes/{,*/}sessions-live.json.
  python3 -I build-lane-cap.py hook         brief on stdin: exit 0 allowed (silent, or a WARNING line on stdout when it
                                            failed open), exit 3 refused (the reason on stdout); any other exit: it crashed
  python3 -I build-lane-cap.py record       brief on stdin: records a build start now in BUILD_STARTS (the hook does it
                                            itself for every build start it allows)
  python3 -I build-lane-cap.py room         prints "<free build slots> <running build lanes>"; exit 1 "refresh first" line
  python3 -I build-lane-cap.py kind         brief on stdin: prints build, exempt or other
  python3 -I build-lane-cap.py --self-test  planted briefs and files, both ways; exit 1 on any FAIL
Allowed build starts are recorded (time, brief hash) in BUILD_STARTS, else build-starts.tsv beside the sessions file,
and added to the count until a snapshot newer than them shows the lanes (fresh review I1: two starts in one window).
Env: BUILD_CAP (default 5), BUILD_LIVE, BUILD_STARTS, BUILD_NOW (epoch, tests). No network, no model, US$0."""
import glob, json, os, re, sys, time, datetime as d

CAP = int(os.environ.get("BUILD_CAP", "5"))
FRESH = 1200
IST = d.timezone(d.timedelta(hours=5, minutes=30))
BUILD = re.compile(r"/next\s+(screens|forms|runtime)\b|^[ \t*>-]*Kind\**:\**[ \t*]*build\b", re.I | re.M)
# Exempt only by a line that says so (review round 1: "P-214" and "screen-reviewer" appear in passing in 21 of 84 real
# build briefs): a `Kind:` or `Tag:` line naming review, qa, evidence, main-red or P-214, or a first line that starts
# /qa or /next evidence.
# Lead 15's read: the WHOLE value decides ("Kind: build; review after" is a build). Kind: one word; Tag(s): a list split
# on commas or semicolons whose items are whole words; trailing markdown asterisks and spaces ignored.
EXEMPT_WORD = re.compile(r"^(review|qa|evidence|main-red|P-214)$", re.I)
KINDTAG = re.compile(r"^[ \t*>-]*(Kind|Tags?)\**:\**[ \t]*(.*?)[ \t*]*$", re.I | re.M)


def exempt_line(brief):
    for m in KINDTAG.finditer(brief or ""):
        val = m.group(2).strip().strip("*` ")
        items = [val] if m.group(1).lower() == "kind" else re.split(r"\s*[,;]\s*", val)
        if any(EXEMPT_WORD.match(i.strip().strip("*` ")) for i in items):
            return True
    return False
FIRST_EXEMPT = re.compile(r"^[ \t*>#`-]*(/qa\b|/next\s+evidence\b)", re.I)
# qa(?!-\d+:): a row id "QA-1343: ..." is a builder lane (PIPE-BATCH-1218, the Lead's read of #7692); "qa ..." and
# "QA-AFTER-MERGE" stay out. The same pattern as enforcer.sh C16's NOTLANE.
NOTLANE = re.compile(r"^(Lead\b|Founder (desk|chat)\b|Desk\b|Strategy desk|Enforcer\b|qa(?!-\d+:)\b|CTO\b|canary\b)", re.I)
STATUSMARK = re.compile(r"^[^\w]*\s*(?:(CURRENT|LIVE|ACTIVE|STANDBY|ENDED|DONE|PAUSED)\b)?[\s·:|-]*")
NOBUILD = re.compile(r"\breview|\bevidence\b|\bP-214\b", re.I)
# Lead start (review round 2, I1): the first line starts /lead, /desk or "Resume as Lead", or a `Kind: lead` line; never
# when the first line names /next screens|forms|runtime. Main-red for fail-open (I2): P-214 on the FIRST line, or a
# `Kind:`/`Tag:` line naming P-214 or main-red (those are exempt anyway). Word edges [A-Za-z0-9_] as in lane-preflight.sh.
LEAD_FIRST = re.compile(r"^[ \t*>#`-]*(/lead|/desk|Resume as Lead)(?![A-Za-z0-9_])", re.I)
LEAD_KIND = re.compile(r"^[ \t*>-]*Kind\**:\**[ \t*`]*lead[ \t*`]*$", re.I | re.M)   # whole value (fresh review I2)
BUILD_FIRST = re.compile(r"/next\s+(screens|forms|runtime)(?![A-Za-z0-9_])", re.I)
MAINRED = re.compile(r"(?<![A-Za-z0-9_])P-214(?![A-Za-z0-9_])")


def first_line(brief):
    return next((l for l in (brief or "").splitlines() if l.strip()), "")


def is_lead(brief):
    first = first_line(brief)
    return not BUILD_FIRST.search(first) and bool(LEAD_FIRST.match(first) or LEAD_KIND.search(brief or ""))


def open_ok(brief):
    """True for a start that fails open when the lanes cannot be counted: a Lead start, P-214 on the first line, or a
    Kind:/Tag: line naming P-214 or main-red. P-214 cited in passing further down does not count (round 2, I2)."""
    return is_lead(brief) or bool(MAINRED.search(first_line(brief))) or kind_exempt(brief)


def warn(why):
    return ("WARNING (P-1093): build-lane cap NOT checked: %s. Allowed: not a build start, or a Lead, P-214, qa, review or "
            "evidence start (fail open)." % why)


def kind_exempt(brief):
    return exempt_line(brief) or bool(FIRST_EXEMPT.match(first_line(brief)))


def kind(brief):
    if is_lead(brief):
        return "lead"
    if kind_exempt(brief):
        return "exempt"
    return "build" if BUILD.search(brief or "") else "other"


def ts(v):   # enforcer.sh's reader: epoch seconds (s or ms) or ISO time ("IST" or no zone = IST); None
    if v is None or v == "" or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return v / 1000 if v > 1e11 else float(v)
    s = str(v).strip()
    if re.fullmatch(r"\d{10}(\d{3})?", s):
        return ts(int(s))
    s = re.sub(r"\s*IST$", "+05:30", s).replace("Z", "+00:00")
    s = re.sub(r"\.(\d+)", lambda m: "." + (m.group(1) + "000000")[:6], s)
    try:
        t = d.datetime.fromisoformat(s)
    except ValueError:
        return None
    return (t if t.tzinfo else t.replace(tzinfo=IST)).timestamp()


def live_file():
    if os.environ.get("BUILD_LIVE"):
        return os.environ["BUILD_LIVE"]
    notes = os.path.expanduser("~/Library/Application Support/Claude/side-session-notes")
    got = [f for f in glob.glob(notes + "/sessions-live.json") + glob.glob(notes + "/*/sessions-live.json") if os.path.isfile(f)]
    return max(got, key=os.path.getmtime) if got else notes + "/sessions-live.json"


def build_title(t):
    m = STATUSMARK.match(t)
    rest = t[m.end():].strip()
    if not rest or m.group(1) in ("STANDBY", "ENDED", "DONE", "PAUSED"):
        return False
    return not NOTLANE.search(rest) and not NOBUILD.search(rest)


def running(path, now, brief=None):
    """(running build lanes, None) or (None, reason to refresh)."""
    try:
        j = json.load(open(path, encoding="utf-8"))
    except FileNotFoundError:
        return None, "sessions-live.json not found (%s)" % path
    except Exception as e:
        return None, "sessions-live.json unreadable (%s: %s)" % (type(e).__name__, str(e)[:60])
    rows = j if isinstance(j, list) else next((j[k] for k in ("sessions", "data", "items") if isinstance(j, dict) and isinstance(j.get(k), list)), None)
    if rows is None:
        return None, "sessions-live.json holds no session list"
    fa = ts(j.get("fetched_at")) if isinstance(j, dict) else None
    mt = os.path.getmtime(path)
    snap = min(fa, mt) if fa is not None else mt
    age = now - snap
    if age > FRESH:
        return None, "sessions-live.json is %d min old (over 20 min)" % (age // 60)
    n = len(recent_starts(snap, now) - {bhash(brief)})   # build starts this hook allowed after the snapshot (fresh review I1)
    for r in rows:
        if not isinstance(r, dict):
            return None, "sessions-live.json has a row that is not an object"
        st = str(r.get("status") or r.get("session_status") or "").lower()
        if r.get("isArchived") is True or r.get("archived") is True or st == "archived":
            continue
        last = max([x for x in (ts(r.get(k)) for k in ("last_event_at", "lastActivityAt", "last_activity_at", "updated_at", "updatedAt")) if x is not None], default=0)
        if (r.get("isRunning") is True or st in ("running", "working") or last > now - FRESH) and build_title(str(r.get("title") or "")):
            n += 1
    return n, None


def starts_file():
    return os.environ.get("BUILD_STARTS") or os.path.join(os.path.dirname(live_file()), "build-starts.tsv")


def recent_starts(snap, now):
    """The distinct briefs (by hash) of build starts allowed after the snapshot and within 20 min: lanes the snapshot
    cannot show yet. A start the later preflight checks refused counts until the next snapshot; a retry of the same
    brief counts once."""
    got = set()
    try:
        for line in open(starts_file(), encoding="utf-8"):
            p = line.rstrip("\n").split("\t")
            if len(p) == 2 and re.fullmatch(r"\d+(\.\d+)?", p[0]) and float(p[0]) > max(snap, now - FRESH):
                got.add(p[1])
    except FileNotFoundError:
        pass
    return got


def bhash(brief):
    import hashlib
    return hashlib.sha256((brief or "").encode()).hexdigest()[:16]


def record(brief, now):
    path = starts_file()
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "a", encoding="utf-8") as f:
        f.write("%d\t%s\n" % (now, bhash(brief)))


def room(now=None, brief=None):
    """(free build slots, running build lanes, None) or (None, None, refusal line)."""
    now = now if now is not None else float(os.environ.get("BUILD_NOW") or time.time())
    path = live_file()
    n, why = running(path, now, brief)
    if why:
        return None, None, ("Rule P-1093: build start refused: %s, so the build lanes cannot be counted. Fix: refresh first "
                            "(the Founder desk rewrites sessions-live.json from the sessions API), then start again." % why)
    return max(0, CAP - n), n, None


def hook(brief):
    try:
        return judge(brief)
    except Exception as e:   # a crash refuses only a build start (Lead 15's read); Lead, P-214, qa, review: WARNING
        why = "build-lane-cap.py crashed (%s: %s)" % (type(e).__name__, str(e)[:80])
        looks_build = BUILD.search(brief or "") and not open_ok(brief)
        return (3, "Rule P-1093: build start refused: %s, so nothing was checked." % why) if looks_build else (0, warn(why))


def judge(brief):
    if os.environ.get("BUILD_CRASH") == "1":   # tests only: a crash inside the judge
        raise RuntimeError("planted crash")
    k = kind(brief)
    if k != "build":
        return 0, ""
    free, n, why = room(brief=brief)
    if why:
        return (0, warn(why.split(": build start refused: ")[-1].split(", so ")[0])) if open_ok(brief) else (3, why)
    if free <= 0:
        return 3, ("Rule P-1093: build start refused: %d build lanes are running (cap %d; finish-first). Fix: finish or end a "
                   "build lane first; a brief with a `Tag: P-214` or `Kind: review|qa|evidence|main-red` line is "
                   "exempt." % (n, CAP))
    try:   # the lane counts from now, before the desk's next snapshot shows it (fresh review I1)
        record(brief, float(os.environ.get("BUILD_NOW") or time.time()))
    except OSError as e:
        return 0, "WARNING (P-1093): this build start could not be recorded (%s); the next start may not count it." % e
    return 0, ""


def selftest():
    import tempfile
    fails = 0
    def ok(name, cond):
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + name); fails += 0 if cond else 1
    tmp = tempfile.mkdtemp()
    now = 1797000000.0
    def live(titles, fetched=None, **row):
        p = os.path.join(tmp, "live-%d.json" % len(os.listdir(tmp)))
        rows = [dict({"id": "session_%d" % i, "title": t, "status": "running"}, **row) for i, t in enumerate(titles)]
        json.dump({"fetched_at": fetched if fetched is not None else d.datetime.fromtimestamp(now - 60, IST).strftime("%Y-%m-%dT%H:%M:%S IST"), "sessions": rows}, open(p, "w"))
        os.utime(p, (now - 60, now - 60))
        return p
    def run(brief, path, starts=None):
        os.environ["BUILD_LIVE"], os.environ["BUILD_NOW"] = path, str(now)
        os.environ["BUILD_STARTS"] = starts or os.path.join(tmp, "starts-%d.tsv" % len(os.listdir(tmp)))
        return hook(brief)
    b = "Brief X: /next screens PL-11b. Done when: ... stop after 3 tries."
    corpus = sorted(glob.glob(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "design", "briefs", "**", "*.md"), recursive=True))
    leak = [os.path.basename(f) for f in corpus if re.search(r"/next\s+(screens|forms|runtime)\b", open(f, encoding="utf-8", errors="replace").read())
            and kind(open(f, encoding="utf-8", errors="replace").read()) != "build"]
    named = sum(1 for f in corpus if re.search(r"/next\s+(screens|forms|runtime)\b", open(f, encoding="utf-8", errors="replace").read()))
    ok("the repository's own build briefs (design/briefs/**, %d naming /next screens|forms|runtime): none comes out exempt" % named, named >= 50 and not leak)
    five = live(["screens PL-11b", "forms F2", "runtime R9", "GJ7 walk fix", "Film 1 shell", "Lead 14", "Founder desk 6",
                 "qa after-merge", "Enforcer", "reviewer PR 7012", "evidence E3", "main red P-214 fix", "ENDED old lane"])
    four = live(["screens PL-11b", "forms F2", "runtime R9", "GJ7 walk fix", "Lead 14", "qa x"])
    ok("a row id QA-1343: is a build lane; qa ..., QA-AFTER-MERGE and qa-poll stay out (PIPE-BATCH-1218)",
       build_title("QA-1343: clear the red check") and build_title("▶ CURRENT QA-12: fix") and not build_title("QA-AFTER-MERGE round 3")
       and not build_title("qa after-merge") and not build_title("qa x") and not build_title("qa-poll PR #7471"))
    ok("kind: /next screens|forms|runtime and Kind: build are builds", kind(b) == "build" and kind("Kind: build\nrow") == "build" and kind("/next runtime x") == "build")
    ok("kind: Tag: P-214, Kind: review|qa|evidence|main-red, a first line /qa or /next evidence are exempt",
       all(kind(x) == "exempt" for x in ("/next runtime fix main red\nTag: P-214", "Kind: review\n/next screens", "Kind: qa", "/qa after-merge",
                                         "/next evidence E3", "Kind: evidence", "**Kind:** main-red\n/next runtime", "Tags: urgent, P-214\n/next forms x")))
    ok("kind: P-214, /qa and screen-reviewer named in passing do not exempt a build brief (review round 1, I1)",
       all(kind(x) == "build" for x in ("/next runtime PF-9. Route registers in api/src/features/x.ts (P-214).",
                                        "/next screens FO-6. After merge the /qa lane retests within 2 h.",
                                        "/next forms F2. Launch the screen-reviewer and screen-breaker agents.",
                                        "Brief ENFORCE (`/next runtime`): a brief tagged `P-214` is exempt.")))
    ok("kind: the whole Kind:/Tag: value decides: 'Kind: build; review after', 'Tag: P-214 later' are builds (Lead 15)",
       all(kind(x) == "build" for x in ("Kind: build; review after\n/next runtime x", "/next forms x\nTag: P-214 later",
                                        "/next screens x\nKind: review-ready build", "/next runtime x\nTags: build, qa-poll")))
    ok("kind: a Lead start is lead, a desk or Enforcer brief is other: neither is a build", kind("Resume as Lead 15. Read STATE.") == "lead" and kind("run enforcer") == "other")
    code, why = run(b, five)
    ok("5 build lanes running: a 6th build start is refused", code == 3 and "5 build lanes are running (cap 5" in why)
    ok("4 build lanes running: the 5th build start is allowed", run(b, four) == (0, ""))
    code, why = run("/next runtime fix main red (P-214)", five)
    ok("the 5-lane refusal does not call first-line P-214 exempt, and its advice (Tag: P-214) passes (fresh review I4)",
       code == 3 and "first line" not in why and "Tag: P-214" in why and run("/next runtime fix main red (P-214)\nTag: P-214", five) == (0, ""))
    ok("5 running: a brief tagged P-214 is allowed", run("/next runtime main red\nTag: P-214", five) == (0, ""))
    ok("5 running: review, qa and evidence briefs are allowed", all(run(x, five) == (0, "") for x in ("Kind: review\nPR 7012", "/qa after-merge", "/next evidence E3")))
    ok("5 running: a Lead brief is allowed", run("Resume as Lead 15", five) == (0, ""))
    stale = live(["a"], fetched=d.datetime.fromtimestamp(now - 1500, IST).strftime("%Y-%m-%dT%H:%M:%S IST"))
    code, why = run(b, stale)
    ok("a file 25 min old: a build start is refused with refresh first", code == 3 and "refresh first" in why and "25 min old" in why)
    code, why = run(b, os.path.join(tmp, "missing.json"))
    ok("no file: refused with refresh first (never 0 lanes)", code == 3 and "refresh first" in why and "not found" in why)
    bad = os.path.join(tmp, "bad.json"); open(bad, "w").write("{")
    ok("an unreadable file: refused", run(b, bad)[0] == 3)
    miss = os.path.join(tmp, "missing.json")
    code, why = run("/next runtime fix main red (P-214): api/src/x.ts", miss)
    ok("no file: P-214 on the first line is allowed with a WARNING line (fail open, Lead 15)", code == 0 and why.startswith("WARNING") and "not found" in why)
    ok("no file: P-214 cited further down is refused (round 2, I2)", run("/next runtime PF-9\nRoute registers in its file (P-214).", miss)[0] == 3)
    texts = [open(f, encoding="utf-8", errors="replace").read() for f in corpus]
    texts = [t for t in texts if kind(t) == "build"]
    let = [i for i, t in enumerate(texts) if run(t, miss)[0] != 3 and not MAINRED.search(first_line(t))]
    ok("no file: every real build brief without P-214 on its first line is refused (%d briefs)" % len(texts), len(texts) >= 50 and not let)
    ok("a first line starting 'Lead 15' with /next runtime is a build, refused at 5 lanes (round 2, I1)",
       kind("Lead 15's read: /next runtime R12") == "build" and run("Lead 15's read: /next runtime R12", five)[0] == 3
       and kind("/next screens FO-7\nKind: lead") == "build" and kind("# Lead 15 brief\n/next forms F9") == "build")
    code, why = run("/next runtime fix main red (P-214)", stale)  # P-214 on the first line
    ok("a stale file: a P-214 brief is allowed with a WARNING", code == 0 and "WARNING" in why and "25 min old" in why)
    ok("no file: a Lead start that names /next screens further down is no build: allowed silently", run("Resume as Lead 15.\nStart /next screens lanes.", miss) == (0, "")
       and kind("/lead\n/next runtime") == "lead" and kind("Kind: lead\n/next forms x") == "lead")
    ok("with a fresh file, P-214 in passing still counts (the strict exemption is unchanged)", run("/next runtime x (P-214)", five)[0] == 3)
    os.environ["BUILD_CRASH"] = "1"
    try:
        c1, w1 = run("/next runtime main red\nTag: P-214", five); c2, w2 = run("Resume as Lead 15", five); c3, w3 = run(b, five)
    finally:
        os.environ.pop("BUILD_CRASH")
    os.environ["BUILD_CRASH"] = "1"
    try:
        c4, w4 = run("/qa after-merge", five); c5, w5 = run("Kind: review\nPR 7012", five); c6, w6 = run("run enforcer", five)
    finally:
        os.environ.pop("BUILD_CRASH")
    ok("a crash: P-214, Lead, qa, review and non-build starts go on with a WARNING; a plain build start is refused (Lead 15)",
       c1 == 0 and "WARNING" in w1 and "crashed" in w1 and c2 == 0 and "WARNING" in w2 and c3 == 3 and "crashed" in w3
       and c4 == c5 == c6 == 0 and all("WARNING" in w for w in (w4, w5, w6)))
    ok("a stale file never refuses an exempt brief", run("/qa after-merge", stale) == (0, ""))
    idle = live(["screens a", "forms b", "runtime c", "x d", "y e"], status="idle", updated_at=now - 3600)
    ok("idle 60 min, not running: not counted (5th... allowed)", run(b, idle) == (0, ""))
    arch = live(["screens a", "forms b", "runtime c", "x d", "y e"], isArchived=True)
    ok("archived rows are not counted", run(b, arch) == (0, ""))
    st = os.path.join(tmp, "shared-starts.tsv")
    ok("4 running: two build starts in a row: the first passes, the second is refused (fresh review I1)",
       run(b, four, st) == (0, "") and run(b.replace("PL-11b", "PL-12"), four, st)[0] == 3)
    ok("a retry of the same brief counts once (4 running, the same brief twice: both pass)",
       run(b, four, os.path.join(tmp, "retry.tsv")) == (0, "") and run(b, four, os.path.join(tmp, "retry.tsv")) == (0, ""))
    old = os.path.join(tmp, "old-starts.tsv"); open(old, "w").write("%d\tabc\n" % (now - 120))
    ok("a start older than the snapshot is not counted again (the snapshot shows it)", run(b, four, old) == (0, ""))
    ok("'Kind: lead, build' and 'Kind: lead-in work' are builds, refused at 5 lanes (whole value, fresh review I2)",
       kind("Brief PF-9\nKind: lead, build\n/next runtime PF-9") == "build" and run("Brief PF-9\nKind: lead, build\n/next runtime PF-9", five)[0] == 3
       and kind("Kind: lead-in work\n/next forms x") == "build" and kind("**Kind:** lead\nnotes /next screens") == "lead")
    os.environ["BUILD_STARTS"] = os.path.join(tmp, "room.tsv")
    ok("room(): 1 free slot with 4 build lanes running", (os.environ.update(BUILD_LIVE=four) or room(now)[:2]) == (1, 4))
    print("build-lane-cap self-test: %d failed" % fails)
    return 1 if fails else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["--self-test"]:
        sys.exit(selftest())
    if a == ["hook"]:
        code, why = hook(sys.stdin.read())
        if why:
            print(why)
        sys.exit(code)
    if a == ["record"]:   # tests and tools: record a build start now (hook records allowed ones itself)
        b = sys.stdin.read()
        if kind(b) == "build":
            record(b, float(os.environ.get("BUILD_NOW") or time.time()))
        sys.exit(0)
    if a == ["kind"]:
        print(kind(sys.stdin.read())); sys.exit(0)
    if a == ["room"]:
        free, n, why = room()
        print(why if why else "%d %d" % (free, n)); sys.exit(1 if why else 0)
    print(__doc__); sys.exit(2)
