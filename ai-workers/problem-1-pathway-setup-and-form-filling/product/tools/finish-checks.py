#!/usr/bin/env python3
"""Two finish-first checks for the Enforcer (P-1093 "Yes, finish-first"; P-1090: enforced by tools). Read-only; each
prints one line starting PASS or FAIL and exits 0 on PASS, 1 on FAIL, 2 when its input cannot be read (said, never PASS).

C-briefs-ready  At least 10 ready briefs at 09:00 and 21:00 IST and at a Lead hand-over, so lanes never wait for work.
  A ready brief: a file product/briefs/ready/*.md at the ref (default HEAD: the Enforcer runs it in its clone of main,
  enforcer SKILL step 7a; the Lead's lead/<date> branch with --ref) that brief-check.sh --brief accepts, judged at its commit time (night-list.py's rule). Due in the 15 minutes
  from 09:00 and from 21:00 IST (the Enforcer runs every 15 min), and for 30 minutes after the time on CURRENT-LEAD.md's
  `current_lead:` line (a hand-over: "· 17 Dec 23:4x IST"; an "x" minute counts as its 9). Not due: PASS with the count.
  Due and under 10: FAIL naming the count and the folder.
C-bug-retest-2h  A merged PR labelled `bug-batch` has a qa retest record naming it within 2 h of its merge: a PR whose
  title starts "qa:", created within 2 h after that merge, whose title or body names "#<n>". Bug-batch PRs merged in
  the last 3 days are read; one merged under 2 h ago with no record yet is pending (PASS, named); over 2 h with none:
  FAIL naming each PR and its merge time.
Usage:
  python3 -I finish-checks.py briefs-ready [--ref R] [--now EPOCH]   (git reads the clone this file sits in)
  python3 -I finish-checks.py bug-retest   [--now EPOCH]          (GitHub search API through gh; REPO, default expat-ready/xpatready)
  python3 -I finish-checks.py --self-test                          planted briefs, clocks and PR lists; exit 1 on any FAIL
No model, US$0. Test: --self-test (ci.yml)."""
import datetime as d, glob, json, os, re, subprocess, sys, time

TOOLS = os.path.dirname(os.path.abspath(__file__))
PROD = os.path.dirname(TOOLS)
REL = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
IST = d.timezone(d.timedelta(hours=5, minutes=30))
NEED = 10
MON = {m: i for i, m in enumerate(("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"), 1)}
LEAD_TIME = re.compile(r"^current_lead:.*?·\s*(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{1,2}):(\d)([0-9x])\s*IST", re.M | re.I)


def git(*a):
    r = subprocess.run(["git", "-C", PROD] + list(a), capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def handover_epoch(text, now):
    """Epoch of the current_lead line's IST time (the year of now, or the year before if that is in the future)."""
    m = LEAD_TIME.search(text or "")
    if not m or m.group(2).lower()[:3] not in MON:
        return None
    day, mon, hh, m1, m2 = int(m.group(1)), MON[m.group(2).lower()[:3]], int(m.group(3)), int(m.group(4)), m.group(5)
    mm = m1 * 10 + (9 if m2.lower() == "x" else int(m2))
    year = d.datetime.fromtimestamp(now, IST).year
    for y in (year, year - 1):
        try:
            t = d.datetime(y, mon, day, hh, mm, tzinfo=IST).timestamp()
        except ValueError:
            return None
        if t <= now + 60:
            return t
    return None


def due(now, lead_text):
    """The reason the briefs check is due now, or None."""
    t = d.datetime.fromtimestamp(now, IST)
    if t.hour in (9, 21) and t.minute < 15:
        return "%02d:00 IST" % t.hour
    h = handover_epoch(lead_text, now)
    if h is not None and 0 <= now - h <= 1800:
        return "a Lead hand-over %d min ago" % ((now - h) // 60)
    return None


def briefs_verdict(n_ready, why_due, refused):
    if not why_due:
        return 0, "PASS C-briefs-ready: not due (09:00, 21:00 IST, a hand-over); %d ready briefs in product/briefs/ready/" % n_ready
    if n_ready >= NEED:
        return 0, "PASS C-briefs-ready: %d ready briefs at %s (10 or more)" % (n_ready, why_due)
    extra = ("; %d refused by brief-check: %s" % (len(refused), "; ".join(refused[:3]))) if refused else ""
    return 1, ("FAIL C-briefs-ready: %d ready briefs at %s, under 10 (P-1093) -> Lead: write briefs into product/briefs/ready/%s"
               % (n_ready, why_due, extra))


def briefs_ready(ref, now):
    sys.path.insert(0, TOOLS)
    import importlib.util
    spec = importlib.util.spec_from_file_location("night_list", os.path.join(TOOLS, "night-list.py"))
    nl = importlib.util.module_from_spec(spec); spec.loader.exec_module(nl)
    names = git("ls-tree", "--name-only", "%s:%s/briefs/ready/" % (ref, REL))
    lead = git("show", "%s:%s/CURRENT-LEAD.md" % (ref, REL))
    if lead is None:
        return 2, "FAIL C-briefs-ready: cannot read CURRENT-LEAD.md at %s" % ref
    files = [f for f in (names or "").split() if f.endswith(".md")]
    ready, refused = 0, []
    for f in files:
        p = "%s/briefs/ready/%s" % (REL, f)
        text = git("show", "%s:%s" % (ref, p)) or ""
        written = (git("log", "-1", "--format=%ct", ref, "--", p) or "").strip() or None
        why = nl.brief_refusal(text, written)
        if why:
            refused.append("%s: %s" % (f, why[:80]))
        else:
            ready += 1
    return briefs_verdict(ready, due(now, lead), refused)


def retest_verdict(batches, qa_prs, now):
    """batches: [{number, merged_at epoch}]; qa_prs: [{title, body, created_at epoch}]."""
    late, pending, done = [], [], []
    for b in batches:
        n, t = int(b["number"]), b["merged_at"]
        name = re.compile(r"#%d(?!\d)" % n)
        hit = any(str(q.get("title") or "").lower().startswith("qa:") and t <= q["created_at"] <= t + 7200
                  and name.search((q.get("title") or "") + "\n" + (q.get("body") or "")) for q in qa_prs)
        if hit:
            done.append(n)
        elif now - t < 7200:
            pending.append(n)
        else:
            late.append("#%d merged %s" % (n, d.datetime.fromtimestamp(t, IST).strftime("%d %b %H:%M IST")))
    if late:
        return 1, ("FAIL C-bug-retest-2h: no qa retest record within 2 h for %s (P-1093) -> Lead: start a qa retest of "
                   "each batch (a qa: PR naming it)" % ", ".join(late))
    return 0, "PASS C-bug-retest-2h: %d bug-batch merges retested in 2 h%s" % (
        len(done), "; pending (under 2 h): %s" % ", ".join("#%d" % n for n in pending) if pending else "")


def iso(s):
    return d.datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp()


def search(q):
    r = subprocess.run(["gh", "api", "-X", "GET", "search/issues", "-f", "q=" + q, "-f", "per_page=100"], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError((r.stderr or r.stdout).strip()[:120])
    return json.loads(r.stdout).get("items") or []


def bug_retest(now):
    repo = os.environ.get("REPO", "expat-ready/xpatready")
    since = d.datetime.fromtimestamp(now - 3 * 86400, d.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    try:
        items = search("repo:%s is:pr is:merged label:bug-batch merged:>=%s" % (repo, since))
        batches = []
        for i in items:
            m = (i.get("pull_request") or {}).get("merged_at")
            if m:
                batches.append({"number": i["number"], "merged_at": iso(m)})
        qa = []
        if batches:
            for i in search("repo:%s is:pr in:title qa created:>=%s" % (repo, since)):
                qa.append({"title": i.get("title"), "body": i.get("body"), "created_at": iso(i["created_at"])})
    except Exception as e:
        return 2, "FAIL C-bug-retest-2h: cannot read GitHub (%s)" % e
    return retest_verdict(batches, qa, now)


def selftest():
    import tempfile
    fails = 0
    def ok(name, cond):
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + name); fails += 0 if cond else 1
    def at(s):   # "2026-12-18 09:05" IST -> epoch
        return d.datetime.strptime(s, "%Y-%m-%d %H:%M").replace(tzinfo=IST).timestamp()
    lead = "current_lead: local_x Lead 14 · 18 Dec 14:2x IST (took over)\n"
    ok("due at 09:05 and 21:10 IST", due(at("2026-12-18 09:05"), "") == "09:00 IST" and due(at("2026-12-18 21:10"), "") == "21:00 IST")
    ok("not due at 09:20 or 13:00 IST", due(at("2026-12-18 09:20"), "") is None and due(at("2026-12-18 13:00"), "") is None)
    ok("due within 30 min of the hand-over on current_lead (14:2x = 14:29)", (due(at("2026-12-18 14:40"), lead) or "").startswith("a Lead hand-over 11 min"))
    ok("not due 40 min after the hand-over", due(at("2026-12-18 15:09"), lead) is None)
    ok("a hand-over on 31 Dec read on 1 Jan is last year's", handover_epoch("current_lead: x · 31 Dec 23:50 IST", at("2027-01-01 00:10")) == at("2026-12-31 23:50"))
    code, line = briefs_verdict(9, "09:00 IST", ["a.md: MISSING: Done when"])
    ok("9 ready at 09:00: FAIL with the count and the folder", code == 1 and line.startswith("FAIL C-briefs-ready: 9 ready briefs at 09:00 IST") and "briefs/ready/" in line)
    ok("10 ready at 21:00: PASS", briefs_verdict(10, "21:00 IST", [])[0] == 0)
    ok("3 ready but not due: PASS", briefs_verdict(3, None, [])[0] == 0)
    # briefs_ready end to end on throwaway git repos: brief-check.sh judges each file; a refused one is not counted.
    good = "/next runtime\nModel: Opus 5.5, effort: medium\nDone when: check-x.sh exits 0; stop after 3 tries.\nDo it yourself: git, gh, Read/Edit.\n"
    def repo(n_good, n_bad):
        g = tempfile.mkdtemp()
        def run(*a):
            return subprocess.run(["git", "-C", g] + list(a), capture_output=True, text=True).returncode
        run("init", "-q"); r = os.path.join(g, REL, "briefs", "ready"); os.makedirs(r)
        open(os.path.join(g, REL, "CURRENT-LEAD.md"), "w").write(lead)
        for i in range(n_good):
            open(os.path.join(r, "b%02d.md" % i), "w").write(good)
        for i in range(n_bad):
            open(os.path.join(r, "bad%d.md" % i), "w").write("hello\n")
        open(os.path.join(r, "notes.txt"), "w").write(good)   # not a .md: not a brief
        run("add", "-A"); run("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "x")
        return g
    global PROD
    old = PROD
    try:
        PROD = repo(9, 1); code, line = briefs_ready("HEAD", at("2026-12-18 09:05"))
        ok("9 good + 1 refused brief at 09:05 IST: FAIL, 9 ready, the refused one named", code == 1 and "9 ready briefs at 09:00 IST" in line and "bad0.md" in line)
        PROD = repo(10, 0); code, line = briefs_ready("HEAD", at("2026-12-18 21:05"))
        ok("10 good briefs at 21:05 IST: PASS", code == 0 and "10 ready briefs" in line)
        PROD = repo(0, 0); code, line = briefs_ready("HEAD", at("2026-12-18 14:40"))
        ok("no briefs 11 min after a hand-over: FAIL", code == 1 and "0 ready briefs at a Lead hand-over" in line)
    finally:
        PROD = old
    # bug retest
    m = at("2026-12-18 10:00")
    qa = [{"title": "qa: retest bug batch #7100", "body": "", "created_at": m + 3600},
          {"title": "screens: fix", "body": "#7101", "created_at": m + 600},
          {"title": "qa: after-merge", "body": "retest of #71020", "created_at": m + 600},
          {"title": "qa: late retest", "body": "#7103", "created_at": m + 9000}]
    b = [{"number": 7100, "merged_at": m}, {"number": 7101, "merged_at": m}, {"number": 7102, "merged_at": m}, {"number": 7103, "merged_at": m}]
    code, line = retest_verdict(b, qa, m + 3 * 3600)
    ok("3 h after: #7100 retested; #7101 (not qa:), #7102 (#71020 is not #7102), #7103 (after 2 h) FAIL",
       code == 1 and "#7101 merged" in line and "#7102 merged" in line and "#7103 merged" in line and "#7100 merged" not in line)
    code, line = retest_verdict(b[1:2], [], m + 3600)
    ok("1 h after with no record: pending, PASS", code == 0 and "pending (under 2 h): #7101" in line)
    ok("no bug-batch merges: PASS", retest_verdict([], [], m)[0] == 0)
    ok("a record before the merge does not count", retest_verdict([{"number": 7104, "merged_at": m}], [{"title": "qa: #7104", "body": "", "created_at": m - 60}], m + 7300)[0] == 1)
    print("finish-checks self-test: %d failed" % fails)
    return 1 if fails else 0


def opt(a, name, default=None):
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["--self-test"]:
        sys.exit(selftest())
    now = float(opt(a, "--now", time.time()))
    if a and a[0] == "briefs-ready":
        code, line = briefs_ready(opt(a, "--ref", "HEAD"), now)
    elif a and a[0] == "bug-retest":
        code, line = bug_retest(now)
    else:
        print(__doc__); sys.exit(2)
    print(line); sys.exit(code)
