#!/usr/bin/env python3
"""The finish list (P-1093 "Yes, finish-first": Film 1, GJ 15/15 with GJ7 first, serious bugs in batches, the last
screen and security; P-1090: enforced by a tool). product/finish-list.txt is the Lead's record: one entry per line,
in finish order; a PR number (`7012` or `#7012`) or a row id (`GJ7`, `PL-11b`, `R1.52`, `SEC-3`); `#` after a space
starts a comment; blank lines are ignored. finish-list.yml makes the label `finish-list` follow the file: every open PR
named by number, or whose title names a listed row id as a whole word (GJ7 never matches GJ70, R1.5 never R1.52),
carries the label; every other open PR loses it. Mergify's priority rule `finish-list` puts a labelled PR ahead in its
queue, and wip-cap.py lets it through the 8-PR cap first.
Usage:
  python3 -I finish-list.py plan --list <finish-list.txt> --prs <pulls.json>   prints "add #n" / "remove #n" lines; exit 0
  python3 -I finish-list.py apply --list <finish-list.txt>                     reads open PRs (GITHUB_REPOSITORY,
                                   GITHUB_TOKEN), adds and removes the label; exit 1 when GitHub cannot be read or a write fails
  python3 -I finish-list.py check --list <finish-list.txt>                     every line parses; exit 1 naming a bad line
  python3 -I finish-list.py --self-test                                        planted lists; exit 1 on any FAIL
Token: pull-requests: write and issues: write (labels). No model, US$0."""
import json, os, re, sys, urllib.parse, urllib.request

LABEL = "finish-list"
NUM = re.compile(r"^#?(\d{1,6})$")
ROW = re.compile(r"^[A-Za-z][A-Za-z0-9]*(?:[-.][A-Za-z0-9]+)*$")


def parse(text):
    """(numbers, row ids, bad lines) from the file's text."""
    nums, rows, bad = set(), [], []
    for i, line in enumerate(text.splitlines(), 1):
        parts = line.strip().split(None, 1)
        if not parts or (parts[0].startswith("#") and not NUM.match(parts[0])):
            continue   # blank, or a comment line ("# ...", "#note")
        entry, rest = parts[0], (parts[1] if len(parts) > 1 else "")
        if rest and not rest.startswith("#"):   # "#7012 Film 1" would be lost as a comment: refused loudly instead
            bad.append("line %d: %r has text after the entry that is not a ' #' comment" % (i, line.strip())); continue
        m = NUM.match(entry)
        if m:
            nums.add(int(m.group(1)))
        elif ROW.match(entry):
            rows.append(entry)
        else:
            bad.append("line %d: %r is neither a PR number nor a row id" % (i, line.strip()))
    return nums, rows, bad


def named(pr, nums, rows):
    if int(pr["number"]) in nums:
        return True
    title = pr.get("title") or ""
    return any(re.search(r"(?<![A-Za-z0-9-])" + re.escape(r) + r"(?![A-Za-z0-9]|[.-][A-Za-z0-9])", title, re.I) for r in rows)


def plan(text, prs):
    nums, rows, _ = parse(text)
    out = []
    for pr in sorted(prs, key=lambda p: int(p["number"])):
        if pr.get("state", "open") != "open":
            continue
        has = LABEL in {(l.get("name") if isinstance(l, dict) else str(l)) for l in pr.get("labels") or []}
        want = named(pr, nums, rows)
        if want and not has:
            out.append(("add", int(pr["number"])))
        elif has and not want:
            out.append(("remove", int(pr["number"])))
    return out


def api(url, token, data=None, method="GET"):
    req = urllib.request.Request(url, method=method, data=None if data is None else json.dumps(data).encode())
    req.add_header("Authorization", "Bearer " + token)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read()
        return json.loads(body) if body else None


def apply(text):
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if not repo or not token:
        print("finish-list: GITHUB_REPOSITORY and GITHUB_TOKEN are needed; nothing changed"); return 1
    root = os.environ.get("GITHUB_API_URL", "https://api.github.com")
    prs = []
    try:
        for page in range(1, 11):
            got = api("%s/repos/%s/pulls?state=open&per_page=100&page=%d" % (root, repo, page), token)
            prs += got
            if len(got) < 100:
                break
    except Exception as e:
        print("finish-list: cannot read the open PRs (%s); nothing changed" % e); return 1
    bad = 0
    steps = plan(text, prs)
    for what, n in steps:
        try:
            if what == "add":
                api("%s/repos/%s/issues/%d/labels" % (root, repo, n), token, {"labels": [LABEL]}, "POST")
            else:
                api("%s/repos/%s/issues/%d/labels/%s" % (root, repo, n, urllib.parse.quote(LABEL)), token, None, "DELETE")
            print("%s #%d" % (what, n))
        except Exception as e:
            bad += 1; print("%s #%d failed (%s)" % (what, n, e))
    print("finish-list: %d open PRs read, %d label changes, %d failed" % (len(prs), len(steps), bad))
    return 1 if bad else 0


def selftest():
    fails = 0
    def ok(name, cond):
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + name); fails += 0 if cond else 1
    def pr(n, title, lab=()):
        return {"number": n, "title": title, "state": "open", "labels": [{"name": x} for x in lab]}
    text = "# finish order, P-1093\n7012\n#7020   # the film's shell\nGJ7\nPL-11b  # last screen\nR1.5\n\n"
    nums, rows, bad = parse(text)
    ok("parse: numbers with and without #, row ids, comments and blanks", nums == {7012, 7020} and rows == ["GJ7", "PL-11b", "R1.5"] and not bad)
    ok("parse: a bad line is named", parse("7012\nnot-a-row!\n")[2] == ["line 2: 'not-a-row!' is neither a PR number nor a row id"])
    ok("parse: '#7012 note' and '#7012<tab>note' are refused, never dropped as comments (review I1)",
       [b[:7] for b in parse("#7012 Film 1 shell\n#7013\tnote\n# 7020\n#7014  # ok\n")[2]] == ["line 1:", "line 2:"]
       and parse("#7014  # ok\n# 7020\n")[0] == {7014})
    prs = [pr(7012, "screens: x"), pr(7020, "runtime: y"), pr(7030, "screens: GJ7 journey fix"), pr(7031, "screens: GJ70 other"),
           pr(7032, "screens: PL-11b part 2"), pr(7033, "runtime: R1.52 proof"), pr(7034, "runtime: R1.5 proof"),
           pr(7035, "screens: old one", lab=["finish-list"]), pr(7036, "screens: gj7 lower case"), pr(7037, "screens: GJ7-2 sibling"), pr(7038, "screens: PL-GJ7 x")]
    got = plan(text, prs)
    ok("the label follows the file: listed numbers and row titles gain it",
       {n for w, n in got if w == "add"} == {7012, 7020, 7030, 7032, 7034, 7036})
    ok("a PR off the list loses it; GJ70 and R1.52 are not GJ7 and R1.5",
       [(w, n) for w, n in got if w == "remove"] == [("remove", 7035)] and not {7031, 7033, 7037, 7038} & {n for _, n in got})
    ok("already labelled and listed: no change", plan("7035\n", [pr(7035, "x", lab=["finish-list"])]) == [])
    ok("an empty file removes every label", plan("", [pr(1, "x", lab=["finish-list"]), pr(2, "y")]) == [("remove", 1)])
    ok("a closed PR is left alone", plan("1\n", [dict(pr(1, "x"), state="closed")]) == [])
    # apply() end to end against a local stand-in for the GitHub API (no network): the label follows the file.
    import threading
    from http.server import BaseHTTPRequestHandler, HTTPServer
    calls, served = [], [pr(1, "screens: GJ7 fix"), pr(2, "screens: x", lab=["finish-list"]), pr(3, "runtime: y")]
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def reply(self, o):
            b = json.dumps(o).encode(); self.send_response(200); self.end_headers(); self.wfile.write(b)
        def do_GET(self): self.reply(served if "page=1" in self.path else [])
        def do_POST(self):
            calls.append(("POST", self.path, json.loads(self.rfile.read(int(self.headers["Content-Length"]))))); self.reply([])
        def do_DELETE(self): calls.append(("DELETE", self.path)); self.reply([])
    srv = HTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    env = {k: os.environ.get(k) for k in ("GITHUB_REPOSITORY", "GITHUB_TOKEN", "GITHUB_API_URL", "NO_PROXY", "no_proxy")}
    os.environ.update(GITHUB_REPOSITORY="o/r", GITHUB_TOKEN="t", GITHUB_API_URL="http://127.0.0.1:%d" % srv.server_port, NO_PROXY="127.0.0.1", no_proxy="127.0.0.1")
    try:
        code = apply("GJ7\n3\n")
    finally:
        srv.shutdown()
        for k, v in env.items():
            os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)
    ok("apply against a stand-in API: label POSTed on #1 and #3, DELETEd on #2, exit 0",
       code == 0 and calls == [("POST", "/repos/o/r/issues/1/labels", {"labels": ["finish-list"]}),
                               ("DELETE", "/repos/o/r/issues/2/labels/finish-list"),
                               ("POST", "/repos/o/r/issues/3/labels", {"labels": ["finish-list"]})])
    print("finish-list self-test: %d failed" % fails)
    return 1 if fails else 0


def arg(a, name):
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else None


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["--self-test"]:
        sys.exit(selftest())
    lst = arg(a, "--list")
    if not a or a[0] not in ("plan", "apply", "check") or not lst:
        print(__doc__); sys.exit(2)
    try:
        text = open(lst, encoding="utf-8").read()
    except OSError as e:
        print("finish-list: cannot read %s (%s)" % (lst, e)); sys.exit(2)
    bad = parse(text)[2]
    if bad:
        print("finish-list: %s has lines that are neither a PR number nor a row id:\n  %s" % (lst, "\n  ".join(bad))); sys.exit(1)
    if a[0] == "check":
        print("finish-list: %s parses (%d numbers, %d row ids)" % (lst, len(parse(text)[0]), len(parse(text)[1]))); sys.exit(0)
    if a[0] == "plan":
        if not arg(a, "--prs"):
            print(__doc__); sys.exit(2)
        for w, n in plan(text, json.load(open(arg(a, "--prs"), encoding="utf-8"))):
            print("%s #%d" % (w, n))
        sys.exit(0)
    sys.exit(apply(text))
