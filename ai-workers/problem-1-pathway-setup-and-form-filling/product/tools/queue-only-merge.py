#!/usr/bin/env python3
"""queue-only-merge.py: QUEUE-ONLY-MERGE (founder top fix 3, 12 Dec 23:55 IST to Desk 27, "manual overtake and exceptions
... go ahead and fix all of those on my behalf"). Product code merges only through the queue (P-371, P-214): flags
every merge commit on main's first-parent line that Mergify did not make, except the merges P-214 allows by hand,
named by Mergify's own queues: "records" (every file a record) and "pipeline" (every file a pipeline path or a record:
the check and merge-flow fixes that land ahead). Those two queues' file conditions are read from .mergify.yml itself
(their "-files ~= <regex>" lines: no file may match), so there is no second copy of the definition here.
Made by Mergify = the merge commit's author is mergify[bot] (Mergify merges through the API as that bot).
  queue-only-merge.py --since-hours N [--ref HEAD]   merges on <ref>'s first-parent line in the last N hours (Enforcer C09)
  queue-only-merge.py --range A..B                   merges in A..B on B's first-parent line (CI, each push to main)
  queue-only-merge.py --self-test                    a made-up history: one Mergify merge, one manual product merge,
                                                     one manual records merge, one manual pipeline merge
  [--mergify FILE] (default: .mergify.yml at the top of the repository)
Prints one line per merge: "OK    <sha9> #<pr>: mergify | by hand, records | by hand, pipeline" or
"FLAG  <sha9> #<pr>: by hand, <n> product file(s), e.g. <path>" (no login: AGENTS rule 5), then "queue-only-merge: <n> flagged of
<m>". Exit 0 none flagged, 1 one or more flagged, 2 cannot read its input (said, never "ok")."""
import os, re, subprocess, sys, tempfile

BOT = re.compile(r"^mergify\[bot\]$")

def git(*a, cwd=None):
    return subprocess.run(["git", *a], cwd=cwd, check=True, capture_output=True, text=True).stdout

def queue_rules(path):
    """{queue name: [regex, ...]} for every "-files ~= <regex>" condition (no file may match) of each queue."""
    rules, name = {}, None
    for line in open(path, encoding="utf-8"):
        m = re.match(r"^  - name:\s*(\S+)", line)
        if m: name = m.group(1); rules[name] = []; continue
        if re.match(r"^\S", line): name = None   # a top-level key ends queue_rules
        m = re.match(r"^      - -files\s*~=\s*(\S.*?)\s*$", line)   # queue_conditions items only, never one nested under or:
        if m and name: rules[name].append(re.compile(m.group(1)))
    for q in ("records", "pipeline"):
        if not rules.get(q): raise ValueError("no \"-files ~=\" condition for queue %s in %s" % (q, path))
    return rules

def kind(files, rules):
    """records, pipeline or product, as Mergify's queues see the files."""
    ok = lambda q: files and not any(r.search(f) for r in rules[q] for f in files)
    return "records" if ok("records") else "pipeline" if ok("pipeline") else "product"

def merges(args, cwd=None):
    """[(sha, author, subject)] merge commits on the first-parent line."""
    if args[0] == "--range": spec = [args[1]]
    else: spec = ["--since=%d hours ago" % int(args[1]), args[2]]
    out = git("log", "--first-parent", "--merges", "--format=%H%x09%an%x09%s", *spec, cwd=cwd)
    return [tuple(l.split("\t", 2)) for l in out.splitlines() if l.strip()]

def check(ms, rules, cwd=None):
    lines, flagged = [], 0
    for sha, author, subject in ms:
        pr = re.search(r"#(\d+)", subject); pr = "#" + pr.group(1) if pr else "#?"
        files = [f for f in git("diff", "--name-only", "--no-renames", sha + "^1", sha, cwd=cwd).splitlines() if f]
        if BOT.match(author): lines.append("OK    %s %s: mergify" % (sha[:9], pr)); continue
        k = kind(files, rules)   # the author's login is never printed (AGENTS rule 5): "by hand" says enough
        if k != "product": lines.append("OK    %s %s: by hand, %s" % (sha[:9], pr, k)); continue
        prod = [f for f in files if any(r.search(f) for r in rules["pipeline"])]
        flagged += 1
        lines.append("FLAG  %s %s: by hand, %d product file%s, e.g. %s" % (sha[:9], pr, len(prod), "" if len(prod) == 1 else "s", prod[0] if prod else "?"))
    lines.append("queue-only-merge: %d flagged of %d" % (flagged, len(ms)))
    return lines, flagged

def self_test():
    P = "ai-workers/problem-1-pathway-setup-and-form-filling"
    here = os.path.dirname(os.path.abspath(__file__))
    mf = os.path.normpath(os.path.join(here, "../../../../.mergify.yml"))
    rules = queue_rules(mf)
    d = tempfile.mkdtemp(prefix="qom-")
    env = dict(os.environ, GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_SYSTEM=os.devnull)
    def g(*a, who="lane"):
        e = dict(env, GIT_AUTHOR_NAME=who, GIT_AUTHOR_EMAIL="x@invalid", GIT_COMMITTER_NAME="GitHub", GIT_COMMITTER_EMAIL="noreply@github.com")
        return subprocess.run(["git", *a], cwd=d, env=e, check=True, capture_output=True, text=True).stdout
    def put(path, text="x\n"):
        os.makedirs(os.path.dirname(os.path.join(d, path)) or d, exist_ok=True); open(os.path.join(d, path), "w").write(text)
    g("init", "-q", "-b", "main"); put("README.md"); g("add", "-A"); g("commit", "-qm", "root")
    def pr(n, who, paths):
        g("checkout", "-qb", "b%d" % n)
        for p in paths: put(p, "pr %d\n" % n)
        g("add", "-A"); g("commit", "-qm", "work %d" % n); g("checkout", "-q", "main")
        g("merge", "-q", "--no-ff", "-m", "Merge pull request #%d from expat-ready/b%d" % (n, n), "b%d" % n, who=who)
    pr(1, "mergify[bot]", [P + "/prototype/studio/api/src/a.ts"])                      # Mergify, product
    pr(2, "a-founder", [P + "/prototype/studio/api/src/b.ts", P + "/product/STATE.md"])  # manual, product: flagged
    pr(3, "a-founder", [P + "/product/STATE.md", P + "/product/qa/BUGS.md"])             # manual, records (P-214)
    pr(4, "a-founder", [".github/workflows/x.yml", P + "/product/tools/y.sh"])           # manual, pipeline (P-214)
    lines, n = check(merges(["--range", "HEAD~4..HEAD"], cwd=d), rules, cwd=d)
    want = [r"^OK    \w{9} #1: mergify$", r"^FLAG  \w{9} #2: by hand, 1 product file, e\.g\. .*/api/src/b\.ts$",
            r"^OK    \w{9} #3: by hand, records$", r"^OK    \w{9} #4: by hand, pipeline$", r"^queue-only-merge: 1 flagged of 4$"]
    got = sorted(lines[:-1], key=lambda l: re.search(r"#(\d)", l).group(1)) + lines[-1:]
    bad = 0
    for w, l in zip(want, got):
        ok = re.match(w, l) is not None; bad += not ok
        print(("ok      " if ok else "FAILED  ") + l + ("" if ok else "   (want " + w + ")"))
    if len(got) != len(want): print("FAILED  %d lines, want %d" % (len(got), len(want))); bad += 1
    for w, files in (("records", [P + "/product/x.md"]), ("pipeline", [".mergify.yml", P + "/product/x.md"]), ("pipeline", [".github/workflows/xfa-engine.yml"]), ("product", [P + "/product/tools/x.md", "package.json"]), ("product", [])):
        k = kind(files, rules); ok = k == w; bad += not ok
        print(("ok      " if ok else "FAILED  ") + "kind %s -> %s" % (files, k))
    print("exit %d (n=%d)" % (1 if n else 0, n))
    subprocess.run(["rm", "-rf", d])
    return 1 if bad or n != 1 else 0

def main(a):
    if a == ["--self-test"]: return self_test()
    mf = None
    if "--mergify" in a: i = a.index("--mergify"); mf = a[i + 1]; a = a[:i] + a[i + 2:]
    try:
        top = git("rev-parse", "--show-toplevel").strip()
        rules = queue_rules(mf or os.path.join(top, ".mergify.yml"))
        if len(a) == 2 and a[0] == "--range": ms = merges(a)
        elif len(a) in (2, 4) and a[0] == "--since-hours" and a[1].isdigit() and (len(a) == 2 or a[2] == "--ref"):
            ms = merges(["--since-hours", a[1], a[3] if len(a) == 4 else "HEAD"])
        else: print(__doc__.split("\n\n")[0], file=sys.stderr); print("usage: see the docstring", file=sys.stderr); return 2
        lines, n = check(ms, rules)
    except (OSError, ValueError, subprocess.CalledProcessError) as x:
        print("queue-only-merge: unreadable: %s" % (getattr(x, "stderr", "") or x).strip().splitlines()[-1][:200]); return 2
    print("\n".join(lines)); return 1 if n else 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
