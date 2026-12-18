#!/usr/bin/env python3
"""Night go (PIPE-247a, P-973 (a), founder 9 Dec ~05:0x IST): the Lead keeps a night list and one brief per row; at the
founder's last typed turn the desk starts all of it (fix lanes, qa lanes that poll their PR; no standby Leads since
P-1043, founder "Yes, fresh daily" 17 Dec: a standby-lead row is allowed, never required).
File: product/night/NIGHT-LIST.md (blank form: night/TEMPLATE.md); briefs: product/night/briefs/<night>-<#>.md.

  night-list.py check   [--list F] [--ref R]                 the list is ready to start (exit 0) or says why not (exit 1)
  night-list.py plan    [--list F] [--ref R]                 one line per row for the desk: "#<TAB>kind<TAB>target<TAB>brief path"
                                                              (with --ref, "<ref>:<path>": read it with git show)
  night-list.py started [--list F] [--ref R] [--started S]   exit 0 only when every row has a session; else one
                                                              "MISSED START: row <#> (<kind> <target>)" line per row, exit 1
--ref reads the list and its briefs through git at that ref (the Lead's lead/<date> branch, before its records PR merges).
--started: the desk's own record, lines "<#><TAB><session id><TAB>HH:MM IST" (no repository edit by the desk, desk rule 6).

check refuses (one line each): a table line that is not 5 cells; a row number that is not a number or repeats; rows
under "Night: none"; "Night:" not "none" and not a YYYY-MM-DD date; a night with no rows; a row whose kind is not
fix, qa-poll or standby-lead; a fix row whose target is not "/next <screens|forms|runtime|evidence> ..."; a qa-poll row
whose target names no "PR #<n>", or whose brief does not name that PR and the word "poll"; a row with no brief, a missing or empty brief file, or two rows sharing one brief or one target; a brief that
brief-check.sh --brief refuses (its MISSING line is quoted). "Night: none" passes check and started with nothing to start.
plan also applies the build-lane start cap (P-1093, build-lane-cap.py: at most 5 build lanes, counted from the desk's
sessions-live.json, fresh within 20 min): a row whose brief is a build brief (/next screens|forms|runtime, not P-214,
review, qa or evidence) takes a free slot in row order; a build row past the free slots, or every build row when the
file is missing or stale, is printed as "REFUSED: row <#> (...): <reason>" instead of its plan line, and plan exits 3 (not 1, which is a broken
list or a read failure: Lead 15's read; the desk starts the plan's other rows and quotes the REFUSED lines).
The desk quotes the refusal to the Lead (never routed around); the row stays unstarted until a slot frees. started applies
the same rule to the rows not started: a build row the cap holds now is "HELD (P-1093): row <#> ...", never a MISSED START.
A row whose Started cell begins with "void" (e.g. "void: fresh daily (P-1043)") is dropped: plan leaves it out and
started neither needs nor counts it.
A session id, at the start of its cell, is "session_01<20+ letters and digits>" (cloud) or "local_<uuid>" (Mac); one per row. No network, no model call, US$0. Test: check-night-list.sh.
"""
import os, re, subprocess, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
PROD = os.path.dirname(TOOLS)
REL = "ai-workers/problem-1-pathway-setup-and-form-filling/product/night/NIGHT-LIST.md"
KINDS = ("fix", "qa-poll", "standby-lead")
VOID = re.compile(r"^void\b", re.I)
SID = re.compile(r"^(session_01[A-Za-z0-9]{20,}|local_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?![A-Za-z0-9_-])")


def args():
    a = sys.argv[1:]
    if not a or a[0] not in ("check", "plan", "started"):
        sys.exit(__doc__)
    o = {"cmd": a[0], "list": None, "ref": None, "started": None}
    i = 1
    while i < len(a):
        k = a[i].lstrip("-")
        if k not in ("list", "ref", "started") or i + 1 >= len(a):
            sys.exit("unknown argument: %s\n%s" % (a[i], __doc__))
        o[k] = a[i + 1]; i += 2
    return o


class Source:
    """Reads the list and its briefs from disk, or through git at a ref."""
    def __init__(self, path, ref):
        self.ref = ref
        if ref:
            self.path = path or REL
        else:
            self.path = path or os.path.join(PROD, "night", "NIGHT-LIST.md")
        self.dir = os.path.dirname(self.path)

    def read(self, p):
        if self.ref:
            r = subprocess.run(["git", "show", "%s:%s" % (self.ref, p)], capture_output=True, text=True)
            return r.stdout if r.returncode == 0 else None
        try:
            with open(p, encoding="utf-8") as f:
                return f.read()
        except OSError:
            return None

    def written(self, rel):
        """Epoch of the last commit that changed the brief, or None (uncommitted or edited since: written now)."""
        if self.ref:
            p = os.path.normpath(os.path.join(self.dir, rel)).replace(os.sep, "/")
            r = subprocess.run(["git", "log", "-1", "--format=%ct", self.ref, "--", p], capture_output=True, text=True)
        else:
            p = os.path.join(self.dir, rel); d, b = os.path.dirname(os.path.abspath(p)), os.path.basename(p)
            s = subprocess.run(["git", "-C", d, "status", "--porcelain", "--", b], capture_output=True, text=True)
            if s.returncode != 0 or s.stdout.strip():
                return None
            r = subprocess.run(["git", "-C", d, "log", "-1", "--format=%ct", "--", b], capture_output=True, text=True)
        return r.stdout.strip() if r.returncode == 0 and r.stdout.strip().isdigit() else None

    def brief(self, rel):
        return self.read(os.path.normpath(os.path.join(self.dir, rel)).replace(os.sep, "/") if self.ref
                         else os.path.join(self.dir, rel))


def build_cap():
    """build-lane-cap.py as a module (its name has a hyphen)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("build_lane_cap", os.path.join(TOOLS, "build-lane-cap.py"))
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod


def held_rows(src, rows):
    """{row number: reason} for the build rows among rows (in row order) that the build-lane cap holds now (P-1093).
    Fail open (Lead 15's read): when the lanes cannot be counted, or build-lane-cap.py cannot be loaded, a Lead start or
    a brief naming P-214 is not held; a WARNING line goes to stderr instead."""
    try:
        cap = build_cap()
    except Exception as e:   # the script itself is broken: hold every build-looking row but Lead and P-214 ones
        why = "build-lane-cap.py could not be loaded (%s: %s)" % (type(e).__name__, str(e)[:80])
        held = {}
        for r in rows:
            b = src.brief(r["brief"]) or ""
            if not re.search(r"/next\s+(screens|forms|runtime)\b|^[ \t*>-]*Kind\**:\**[ \t*]*build\b", b, re.I | re.M):
                continue
            first = next((l for l in b.splitlines() if l.strip()), "")
            nb, ex = r"[^A-Za-z0-9_]", r"(review|qa|evidence|main-red|P-214)"   # build-lane-cap.py's rules, whole values
            if (re.search(r"(^|%s)P-214(%s|$)" % (nb, nb), first)
                    or re.match(r"^[ \t*>#`-]*(/qa|/next\s+evidence)(%s|$)" % nb, first, re.I)
                    or re.search(r"^[ \t*>-]*Kind\**:\**[ \t*`]*%s[ \t*`]*$" % ex, b, re.I | re.M)
                    or re.search(r"^[ \t*>-]*Tags?\**:\**(.*[,;])?[ \t*`]*%s[ \t*`]*([,;].*)?$" % ex, b, re.I | re.M)
                    or (not re.search(r"/next\s+(screens|forms|runtime)(%s|$)" % nb, first, re.I)
                        and (re.match(r"^[ \t*>#`-]*(/lead|/desk|Resume as Lead)(%s|$)" % nb, first, re.I)
                             or re.search(r"^[ \t*>-]*Kind\**:\**[ \t*`]*lead[ \t*`]*$", b, re.I | re.M)))):
                print("WARNING (P-1093): row %s: build-lane cap NOT checked: %s; not held (Lead, P-214, qa, review or evidence: fail open)" % (r["n"], why), file=sys.stderr)
            else:
                held[r["n"]] = "Rule P-1093: build start refused: %s, so nothing was checked." % why
        return held
    room, held = None, {}
    for r in rows:
        b = src.brief(r["brief"]) or ""
        if cap.kind(b) != "build":
            continue
        if room is None:
            room = cap.room()   # (free, running, refusal line): read once, only when there is a build row
        free, n, why = room
        if why and cap.open_ok(b):
            print("WARNING (P-1093, Lead 15): row %s: %s" % (r["n"], cap.warn(why.split(": build start refused: ")[-1].split(", so ")[0])), file=sys.stderr)
            continue
        if why or free <= 0:
            held[r["n"]] = why or ("Rule P-1093: build start refused: %d build lanes are running (cap %d; finish-first). "
                                   "Start it when a build lane ends." % (n, cap.CAP))
            continue
        room = (free - 1, n + 1, None)
    return held


def strip_comments(t):
    return re.sub(r"<!--.*?-->", "", t, flags=re.S)


def parse(text):
    t = strip_comments(text)
    m = re.search(r"^Night:[ \t]*(.*)$", t, re.M)
    night = m.group(1).strip() if m else ""
    rows, broken, table = [], [], False
    for line in t.splitlines():
        if "|" not in line:
            continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if [x.lower() for x in c[:2]] == ["#", "kind"]:
            table = True; continue
        if not table or all(x and set(x) <= set("-: ") for x in c):
            continue
        if len(c) != 5 or not line.strip().startswith("|"):
            broken.append(line.strip()); continue
        rows.append({"n": c[0], "kind": c[1], "target": c[2], "brief": c[3], "started": c[4]})
    return night, rows, broken


def brief_refusal(text, written=None):
    # written: the brief's commit time, so brief-fresh.py judges its "Duplicate check:" time against the moment it was
    # written, not today's clock (13 Dec: briefs of 12 Dec 17:22 IST refused from 05:22 IST, fast red on every PR)
    env = dict(os.environ, **({"BRIEF_NOW": written} if written else {}))
    p = subprocess.run(["bash", os.path.join(TOOLS, "brief-check.sh"), "--brief"], input=text,
                       capture_output=True, text=True, env=env)
    if p.returncode == 0:
        return None
    out = (p.stdout + p.stderr).strip()
    return out.splitlines()[0] if out else "brief-check.sh exit %d" % p.returncode


def check(src, night, rows, broken=()):
    bad = ["a table line that is not \"| # | Kind | Target | Brief | Started |\" (5 cells): %s" % b for b in broken]
    if night == "none":
        return bad + (["\"Night: none\" with %d rows: write the night's date, or empty the table" % len(rows)] if rows else [])
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", night):
        bad.append('"Night:" is "%s": write the IST date the night starts (YYYY-MM-DD), or "none"' % night)
    if not rows:
        bad.append("night %s has no rows to start" % night)
    seen_b, seen_t, seen_n = {}, {}, set()
    for r in rows:
        n, k, tg, b = r["n"], r["kind"], r["target"], os.path.normpath(r["brief"]) if r["brief"] else ""
        if not re.fullmatch(r"\d+", n) or n in seen_n:
            bad.append("row \"%s\": every row has its own number (1, 2, 3 ...)" % n)
        seen_n.add(n)
        if k not in KINDS:
            bad.append("row %s: kind \"%s\" is not one of %s" % (n, k, ", ".join(KINDS)))
        if k == "fix" and not re.match(r"^/next (screens|forms|runtime|evidence)\b", tg):
            bad.append("row %s: a fix row's target is \"/next <screens|forms|runtime|evidence> ...\", not \"%s\"" % (n, tg))
        pr = re.search(r"PR #(\d+)", tg)
        if k == "qa-poll" and not pr:
            bad.append("row %s: a qa-poll row's target names the PR it polls (\"PR #<n>\")" % n)
        for key, seen, what in ((b, seen_b, "brief"), (tg, seen_t, "target")):
            if key and key in seen:
                bad.append("row %s: same %s as row %s (%s)" % (n, what, seen[key], key))
            seen.setdefault(key, n)
        if not b:
            bad.append("row %s: no brief" % n); continue
        text = src.brief(b)
        if text is None or not text.strip():
            bad.append("row %s: brief %s is missing or empty" % (n, b)); continue
        if k == "qa-poll" and pr and not (re.search(r"#%s\b" % pr.group(1), text) and re.search(r"\bpoll", text, re.I)):
            bad.append("row %s: the brief of a qa-poll row names its PR #%s and says it polls it" % (n, pr.group(1)))
        why = brief_refusal(text, src.written(b))
        if why:
            bad.append("row %s: brief-check.sh --brief refuses %s: %s" % (n, b, why))
    return bad


def started_ids(path):
    got = {}
    if not path:
        return got
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                p = line.rstrip("\n").split("\t")
                m = SID.match(p[1].strip()) if len(p) >= 2 else None
                if m:
                    got[p[0].strip()] = m.group(1)
    except OSError:
        sys.exit("no started file %s: nothing was checked" % path)
    return got


def main():
    o = args()
    src = Source(o["list"], o["ref"])
    text = src.read(src.path)
    if text is None:
        print("no night list at %s%s" % (src.path, " (ref %s)" % o["ref"] if o["ref"] else "")); return 1
    night, rows, broken = parse(text)
    if o["cmd"] == "check":
        bad = check(src, night, rows, broken)
        for b in bad:
            print("NOT READY: " + b)
        print("night %s: %d rows, %s" % (night or "?", len(rows), "ready" if not bad else "%d problems" % len(bad)))
        return 1 if bad else 0
    if o["cmd"] == "plan":
        live = [r for r in rows if not VOID.match(r["started"])] if night != "none" else []
        held = held_rows(src, live)
        for r in live:
            if r["n"] in held:
                print("REFUSED: row %s (%s %s): %s" % (r["n"], r["kind"], r["target"], held[r["n"]]))
                continue
            path = os.path.normpath(os.path.join(src.dir, r["brief"]))
            print("\t".join((r["n"], r["kind"], r["target"], "%s:%s" % (o["ref"], path) if o["ref"] else path)))
        return 3 if held else 0   # 3: rows held by the build cap, a result (the desk starts the rest); 1: a broken list
    got = started_ids(o["started"])
    if broken or len({r["n"] for r in rows}) != len(rows):
        print("NOT READY: the list does not pass check (a broken table line or a repeated row number): nothing counted")
        return 1
    ids, missed = {}, []
    live = [r for r in rows if not VOID.match(r["started"])] if night != "none" else []
    for r in live:
        m = SID.match(r["started"])
        sid = m.group(1) if m else got.get(r["n"])
        if not sid:
            missed.append(r); continue
        ids.setdefault(sid, []).append(r["n"])
    # P-1093 (review round 1, I2): a build row the cap holds now is HELD, not missed, so the desk's red never asks it to
    # route around the cap; the same rule as plan, on the rows not started (a slot freed since is taken in row order).
    held = held_rows(src, missed)
    for r in [r for r in missed if r["n"] in held]:
        print("HELD (P-1093): row %s (%s %s): %s" % (r["n"], r["kind"], r["target"], held[r["n"]]))
    missed = [r for r in missed if r["n"] not in held]
    for r in missed:
        print("MISSED START: row %s (%s %s)" % (r["n"], r["kind"], r["target"]))
    shared = {sid: ns for sid, ns in ids.items() if len(ns) > 1}
    for sid, ns in shared.items():
        print("MISSED START: rows %s share one session %s (one session per row)" % (", ".join(ns), sid))
    total, void = len(live), (len(rows) - len(live) if night != "none" else 0)
    print("night %s: %d of %d rows started%s%s" % (night or "?", total - len(missed) - len(held), total,
          " (%d void)" % void if void else "", " (%d held by the build-lane cap)" % len(held) if held else ""))
    return 1 if missed or shared else 0


if __name__ == "__main__":
    sys.exit(main())
