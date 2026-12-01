#!/usr/bin/env python3
"""Which guard rows a PR's changed files can affect, and the parts they run in (Lead 16, 29 Nov, P-863: cut the guards
wait; "guards part 1/8" took 35-45 min on every tooling PR). check-guards.sh calls it; guards.yml's plan job asks it how
many parts to start.

  * The map (guards-map.tsv: test, file): every file and folder each guard test opened when it last ran under strace
    (traced, not guessed: a test runs dozens of tools through lead-watch.sh and the like). A plain test runs under
    strace on every PR it is selected for, and check-guards.sh fails it when it opened a file its map lacks ("stale"),
    printing the lines to add. A test not in the map yet runs, with all its rows, on every PR (fail closed, per test).
  * Selection. A plain test runs when a changed file is one it opened; its map can only go stale when it, or a file it
    opens, changes, and that PR runs and traces it. A mutation row (guard|file|edit|test) runs when a changed file is
    its file, its guards.d file, a file its test opened, or a file in a folder its test listed (a test that copies or
    reads a whole folder reads what is added to it); for an added, deleted or renamed file also when its test listed
    the repository through git (ls-files, grep: .git/index), or opened a script
    that names the file. Everything runs (fail closed) when there is no changed-file list (not a pull request's test
    merge, git failed), the runner changed (RUNNER), or a changed file on guards.yml's paths is in no test's map, no
    row's file and not named by a new test (unmapped). Files off guards.yml's paths cannot change a guard. With a
    changed-file list and no strace it refuses (exit 2): guards.yml's plan then runs everything, so no part deals alone.
  * Parts. The items are dealt longest first to the part with the least time so far (guards-times.tsv, measured; an item
    not measured yet counts as its test's average row, else 20 s); every part deals the same, so parts 1..n run each
    item exactly once.

  python3 -I guards-select.py --items <file> [--changed <file> | --changed-git] (--part i/n | --plan)
      --items: "TEST <test>" and "ROW <k> <guard>|<file>|<edit>|<test>|<guards.d file>" lines (check-guards.sh writes it)
      --changed: changed paths from the repository root, one per line, "A<TAB>path" for an added file (D, R likewise)
      --part i/n prints "# <mode>: <reason> ..." then that part's "TEST <test>" / "ROW <k> <guard>" lines; --plan prints
      MODE, REASON, ROWS, MINUTES (the selection's measured time) and PARTS (enough for about TARGET_MIN each)
  python3 -I guards-select.py --check-trace <test> <strace log>   reads one traced run: exit 1 and "STALE" lines (the
      map lines to add) when the test opened a mapped-path file its map lacks; "NEW" lines when the test has no map yet
  python3 -I guards-select.py --map <test>...   runs each test under strace and prints its map lines (to rebuild the map)
Exit 0; 2 on bad input. Test: check-guards-select.sh. US$0, no network.
"""
import fnmatch
import math
import os
import re
import shutil
import subprocess
import sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
P = "ai-workers/problem-1-pathway-setup-and-form-filling"
ROOT = os.path.realpath(os.path.join(TOOLS, "..", "..", "..", ".."))
TREL = P + "/product/tools/"
MAP = os.path.join(TOOLS, "guards-map.tsv")
# A change to any of these runs every row: they decide what runs, so a selection made by an edited copy proves nothing.
RUNNER = {TREL + "check-guards.sh", TREL + "guards-select.py", TREL + "guards-times.tsv", TREL + "guards-map.tsv",
          ".github/workflows/guards.yml"}
TARGET_MIN = 8           # minutes of items per part: a one-tool PR (~8 min) gets 1-2 parts; a full run (~234 min with
                         # traced tests) is capped at MAX_PARTS, about 8 min each, under 15 even at 1.5x
MAX_PARTS = 48   # lab L2 (b), 30 Nov after #4380: 344.7 min of rows over 36 parts was 9.6 a part; 48 lets a full run take ~44 parts near 8 min.
                 # Was 36 (run 46243769580: estimates ran up to 1.5x, 15m37s for 10.2).
DEFAULT_ROW_S, DEFAULT_TEST_S = 20.0, 5.0
TRACE_FACTOR = 4.5       # a test under strace takes about 4-4.5 times as long (check-queue-gate.sh: 77 s, traced 349 s)
STRACE = ["strace", "-f", "-qq", "-y", "-e", "trace=open,openat", "-e", "signal=none"]
INDEX = ".git/index"     # a map line for a test that listed the repository through git (ls-files, grep)
PYC = re.compile(r"^([A-Za-z0-9_.-]+?)\.[a-z]+-\d+(?:\.opt-\d)?\.pyc(?:\.\d+)?$")   # name.cpython-313[.opt-1].pyc[.tmp]
OPENED = re.compile(r"= \d+<(/[^>]*)>")


def die(msg):
    print("guards-select: " + msg, file=sys.stderr)
    sys.exit(2)


def guard_paths():
    """guards.yml's pull_request paths (fnmatch patterns, "**" any depth), or None."""
    try:
        text = open(os.path.join(ROOT, ".github/workflows/guards.yml"), encoding="utf-8").read()
    except OSError:
        return None
    block = re.search(r"^\s+paths:.*?\n((?:\s+(?:-\s+\"[^\"]+\"|#).*\n)+)", text, re.M)
    return re.findall(r"-\s+\"([^\"]+)\"", block.group(1)) if block else None


def on_paths(path, pats):
    return any(path.startswith(p[:-2]) if p.endswith("/**") else fnmatch.fnmatchcase(path, p.replace("**", "*"))
               for p in pats)


def load_map():
    out = {}
    try:
        for line in open(MAP, encoding="utf-8"):
            c = line.rstrip("\n").split("\t")
            if len(c) == 2 and not line.startswith("#"):
                out.setdefault(c[0], set()).add(c[1])
    except OSError:
        pass
    return out


def git_index():
    """This checkout's git index (a worktree keeps it outside the folder), or the plain .git/index."""
    try:
        r = subprocess.run(["git", "-C", ROOT, "rev-parse", "--git-path", "index"], capture_output=True, text=True,
                           timeout=30)
        if r.returncode == 0 and r.stdout.strip():
            return os.path.realpath(os.path.join(ROOT, r.stdout.strip()))
    except (OSError, subprocess.SubprocessError):
        pass
    return os.path.join(ROOT, ".git", "index")


def traced(log):
    """Repository files (and folders, ending in /) a traced run opened, repository-relative."""
    seen = set()
    try:
        text = open(log, encoding="utf-8", errors="replace").read()
    except OSError:
        return None
    index = git_index()
    for p in OPENED.findall(text):
        p = os.path.realpath(p)
        if p == index:
            seen.add(INDEX)   # git ls-files / git grep: the test sees every tracked file, so any added or deleted one
            continue
        if not p.startswith(ROOT + os.sep):
            continue
        rel = os.path.relpath(p, ROOT)
        parts = rel.split(os.sep)
        if "__pycache__" in parts:   # Python opened its byte-code copy, not the source: the source is the read
            m = PYC.match(parts[-1])
            if not m or parts[-2] != "__pycache__":
                continue
            rel = os.sep.join(parts[:-2] + [m.group(1) + ".py"])
            if not os.path.isfile(os.path.join(ROOT, rel)):
                continue
        if rel == ".git" or rel.startswith(".git" + os.sep):
            continue   # git's other files
        seen.add(rel + "/" if os.path.isdir(p) else rel)
    return seen


def map_lines(test, files):
    """The map lines for what a test opened: files on guards.yml's paths (folders: any file under them is)."""
    pats = guard_paths() or []
    return ["%s\t%s" % (test, f) for f in sorted(files)
            if f == INDEX or on_paths(f + "x" if f.endswith("/") else f, pats)]


def load_items(path):
    tests, rows = [], []
    try:
        lines = open(path, encoding="utf-8").read().split("\n")
    except OSError as e:
        die("cannot read --items: %s" % e)
    for line in lines:
        if line.startswith("TEST "):
            tests.append(line[5:].strip())
        elif line.startswith("ROW "):
            k, rest = line[4:].split(" ", 1)
            c = rest.split("|")
            if len(c) < 5:
                die("a ROW line needs guard|file|edit|test|guards.d file: %r" % line)
            rows.append({"k": int(k), "g": c[0], "f": os.path.normpath(P + "/" + c[1]), "t": c[-2],
                         "src": TREL + "guards.d/" + c[-1]})
        elif line.strip():
            die("an --items line is neither TEST nor ROW: %r" % line)
    return tests, rows


def read_changed(path):
    """[(status, path)]: "M" unless the line is "A|D|R<TAB>path" (git diff --name-status; R gives both names)."""
    out = []
    for line in open(path, encoding="utf-8"):
        c = line.rstrip("\n").split("\t")
        if not c[0]:
            continue
        if len(c) == 1:
            out.append(("M", c[0]))
        else:
            st = c[0][:1]
            out += [(st if st in "ADR" else "M", p) for p in c[1:]]
    return out


def changed_git():
    try:
        if subprocess.run(["git", "-C", ROOT, "rev-parse", "-q", "--verify", "HEAD^2"], capture_output=True,
                          timeout=30).returncode != 0:
            return None, "HEAD is not a merge commit (not a pull request's test merge)"
        r = subprocess.run(["git", "-C", ROOT, "diff", "--name-status", "HEAD^1", "HEAD"], capture_output=True,
                           text=True, timeout=60)
    except (OSError, subprocess.SubprocessError) as e:
        return None, "git failed: %s" % e
    if r.returncode != 0:
        return None, "git diff HEAD^1 HEAD failed"
    out = []
    for line in r.stdout.split("\n"):
        c = line.split("\t")
        if len(c) >= 2:
            st = c[0][:1]
            out += [(st if st in "ADR" else "M", p) for p in c[1:]]
    return out, ""


def listed(path, files):
    """Whether a folder holding path, at any depth, is in a test's lines: a test that copies or lists a folder (cp -R of
    the tools) reads what is added to it, subfolders included (main's new reviewer-test-runs/<day>/)."""
    d = os.path.dirname(path)
    while d:
        if d + "/" in files:
            return True
        d = os.path.dirname(d)
    return False


def names(rel, base):
    try:
        return base in open(os.path.join(ROOT, rel), encoding="utf-8", errors="replace").read()
    except OSError:
        return False


def select(tests, rows, changed, why=None):
    """-> (mode, reason, selected tests, selected row ks)."""
    every, alltests = {r["k"] for r in rows}, set(tests) | {r["t"] for r in rows}
    if changed is None:
        return "all", why or "no changed-file list", alltests, every
    pats = guard_paths()
    if pats is None:
        return "all", "guards.yml's paths could not be read", alltests, every
    hit = sorted({p for _, p in changed} & RUNNER)
    if hit:
        return "all", "the runner changed: " + ", ".join(hit), alltests, every
    mine = [(s, p) for s, p in changed if on_paths(p, pats)]
    if not mine:
        return "selected", "no changed file is on guards.yml's paths", set(), set()
    if not shutil.which("strace"):   # never a fallback: parts on machines with and without strace would deal apart
        die("strace is missing, so the map cannot be checked: install it, or run without --changed (every row)")
    mp = load_map()
    new = sorted(t for t in alltests if t not in mp)   # not traced yet: their rows always run
    files = {t: set(mp.get(t, ())) | {TREL + t} for t in alltests}
    for r in rows:
        files[r["t"]].add(r["f"])   # a row's test reads the row's file
    scripts = {t: [f for f in files[t] if f.endswith((".sh", ".py", ".mjs", ".js", ".cjs"))] for t in alltests}
    srcs = {r["src"] for r in rows}
    reached = set()
    for s, p in mine:
        base, d = os.path.basename(p), os.path.dirname(p) + "/"
        ts = {t for t in alltests if p in files[t] or listed(p, files[t])}   # a listed folder: the test reads what is in it
        if s in "ADR":   # whether it exists matters: a folder listing, or a script that names the file
            ts |= {t for t in alltests if INDEX in files[t] or any(names(f, base) for f in scripts[t])}
        ts |= {t for t in new if names(TREL + t, base)}
        if not ts and p not in srcs and s != "D":
            return "all", "unmapped (no test reads it): " + p, alltests, every
        reached |= ts
    ch = {p for _, p in mine}
    sel = {r["k"] for r in rows if r["t"] in reached or r["t"] in new or r["f"] in ch or r["src"] in ch}
    st = reached | set(new) | {r["t"] for r in rows if r["k"] in sel}
    return "selected", "%d changed file(s) on guards.yml's paths reach %d test(s)%s" % (
        len(mine), len(reached), "; %d test(s) not in the map run every row" % len(new) if new else ""), st, sel


def times():
    out = {}
    try:
        for line in open(os.path.join(TOOLS, "guards-times.tsv"), encoding="utf-8"):
            c = line.rstrip("\n").split("\t")
            if len(c) == 4 and c[0] in ("TEST", "ROW"):
                try:
                    out[(c[0], c[1], c[2])] = float(c[3])
                except ValueError:
                    pass
    except OSError:
        pass
    return out


def weights(tests, rows):
    tm = times()
    per_test = {}
    for (kind, _, t), s in tm.items():
        if kind == "ROW":
            per_test.setdefault(t, []).append(s)
    # a plain test runs under strace (guards-map.tsv's check); the same factor on every machine, so every part deals alike
    items = [(tm.get(("TEST", t, t), DEFAULT_TEST_S) * TRACE_FACTOR, "TEST %s" % t) for t in tests]
    for r in rows:
        avg = per_test.get(r["t"])
        items.append((tm.get(("ROW", r["g"], r["t"]), sum(avg) / len(avg) if avg else DEFAULT_ROW_S),
                      "ROW %d %s" % (r["k"], r["g"])))
    return items


def deal(items, n):
    """Longest first, each to the part with the least time so far (ties: the lowest part); deterministic."""
    load, parts = [0.0] * n, [[] for _ in range(n)]
    for s, name in sorted(items, key=lambda x: (-x[0], x[1])):
        i = min(range(n), key=lambda j: (load[j], j))
        load[i] += s
        parts[i].append(name)
    return parts, load


def check_trace(test, log):
    got = traced(log)
    if got is None:
        print("STALE %s: the strace log %s cannot be read" % (test, log))
        return 1
    mp = load_map()
    lines = map_lines(test, got - {TREL + test})
    if test not in mp:
        for l in lines:
            print("NEW " + l)
        return 0
    # a file in a folder the test's map lists (it copies or reads the whole folder) is mapped: new files there are no news
    miss = [l for l in lines if l.split("\t")[1] not in mp[test] and not listed(l.split("\t")[1], mp[test])]
    for l in miss:
        print("STALE " + l)
    return 1 if miss else 0


def build_map(tests):
    import tempfile
    for t in tests:
        fd, log = tempfile.mkstemp(prefix="guard-trace.")
        os.close(fd)
        with open(os.devnull, "w") as null:
            subprocess.run(STRACE + ["-o", log, "bash", os.path.join(TOOLS, t)], stdout=null, stderr=null, cwd=ROOT)
        got = traced(log) or set()
        os.unlink(log)
        for l in map_lines(t, got - {TREL + t}) or ["%s\t%s" % (t, TREL + t)]:
            print(l)
        sys.stdout.flush()
    return 0


def main(argv):
    if argv[1:2] == ["--check-trace"]:
        if len(argv) != 4:
            die("usage: --check-trace <test> <strace log>")
        return check_trace(argv[2], argv[3])
    if argv[1:2] == ["--map"]:
        if len(argv) < 3 or not shutil.which("strace"):
            die("usage: --map <test>... (needs strace)")
        return build_map(argv[2:])
    args = {"items": None, "changed": None, "git": False, "part": None, "plan": False}
    i = 1
    while i < len(argv):
        a = argv[i]
        if a in ("--items", "--changed", "--part") and i + 1 < len(argv):
            args[a[2:]] = argv[i + 1]
            i += 2
        elif a in ("--changed-git", "--plan"):
            args["git" if a == "--changed-git" else "plan"] = True
            i += 1
        else:
            die("unknown argument %s" % a)
    if not args["items"] or (args["part"] is None) == (not args["plan"]):
        die("usage: --items <file> [--changed <file> | --changed-git] (--part i/n | --plan)")
    tests, rows = load_items(args["items"])
    why, changed = None, None
    if args["changed"] is not None:
        try:
            changed = read_changed(args["changed"])
        except OSError as e:
            why = "cannot read --changed: %s" % e
    elif args["git"]:
        changed, why = changed_git()
    mode, reason, st, sel = select(tests, rows, changed, why)
    items = weights([t for t in tests if t in st], [r for r in rows if r["k"] in sel])
    if args["plan"]:
        total = sum(s for s, _ in items)
        n = max(1, min(MAX_PARTS, math.ceil(total / (TARGET_MIN * 60)))) if items else 0   # nothing selected: no part
        print("MODE %s\nREASON %s\nROWS %d of %d\nMINUTES %.1f\nPARTS %d" % (mode, reason, len(sel), len(rows),
                                                                             total / 60, n))
        return 0
    m = re.fullmatch(r"([1-9][0-9]*)/([1-9][0-9]*)", args["part"])
    if not m or int(m.group(1)) > int(m.group(2)):
        die("--part needs i/n with 1 <= i <= n")
    k, n = int(m.group(1)), int(m.group(2))
    parts, load = deal(items, n)
    print("# %s: %s; part %d of %d, about %.1f min" % (mode, reason, k, n, load[k - 1] / 60))
    order = {name: j for j, (_, name) in enumerate(items)}
    for name in sorted(parts[k - 1], key=lambda x: order[x]):   # tests first, then rows in their order
        print(name)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
