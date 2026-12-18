#!/usr/bin/env python3
"""FOUNDER-CLICK list (P-1117, founder via Desk 6, 18 Dec 16:3x IST, "do whatever you recommend"; brief PIPE-FINISH-FIRST-3
PR 3). Mergify labels a PR only the founder can merge `founder-click` (.mergify.yml pull_request_rules: Claude Approvals
blocks a gate path). This lists the open, non-draft ones whose checks are green for MIN_GREEN (10) minutes or more, so the
desk pages the founder the moment a merge is theirs: the Enforcer adds the lines to C19's founder-pending list (every
report and DESK line).
Green: on the PR's head, the newest run of each of ci, pr-rules and pr-suites (and gates when it ran) is completed with
success (or skipped, for gates), and none of them is still running. Claude Approvals is left out: it fails on purpose on
these PRs. "Green since" is the latest completion among those runs.
Usage:
  python3 -I founder-click-list.py list         GITHUB_REPOSITORY, GITHUB_TOKEN; one line per PR:
      "founder-click #N green M min (HH:MM UTC) -> founder merges: <title, 40 chars>"; exit 0 (none: no line);
      exit 1 when GitHub cannot be read (the caller says "unreadable", never "none")
  python3 -I founder-click-list.py --self-test   planted PRs and runs; exit 1 on FAIL
Undo (P-1117): delete this file and its line in .claude/skills/enforcer/enforcer.sh. Read-only, no model, US$0."""
import datetime, json, os, sys, urllib.request

LABEL = "founder-click"
MIN_GREEN = int(os.environ.get("FOUNDER_CLICK_MIN", "10"))
NEED = ("ci", "pr-rules", "pr-suites")
OPTIONAL = ("gates",)


def ts(iso):
    return datetime.datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc).timestamp()


def green_since(runs):
    """Epoch since which the head is green, or None. runs: check runs of the head (any order, any app)."""
    newest = {}
    for r in runs:
        n = r.get("name")
        if n not in NEED + OPTIONAL or (r.get("app") or {}).get("slug", "github-actions") != "github-actions":
            continue
        k = r.get("started_at") or r.get("completed_at") or ""
        if n not in newest or k > (newest[n].get("started_at") or newest[n].get("completed_at") or ""):
            newest[n] = r
    if any(n not in newest for n in NEED):
        return None
    at = 0.0
    for n, r in newest.items():
        if r.get("status") != "completed":
            return None
        ok = ("success",) if n in NEED else ("success", "skipped", "neutral")
        if r.get("conclusion") not in ok:
            return None
        at = max(at, ts(r["completed_at"]))
    return at


def pick(prs, runs_of, now):
    """[(number, title, since)] for open, non-draft PRs labelled founder-click, green MIN_GREEN+ minutes, oldest green first."""
    out = []
    for p in prs:
        if p.get("draft") or p.get("state", "open") != "open" or LABEL not in {l.get("name") for l in p.get("labels") or []}:
            continue
        s = green_since(runs_of(p["head"]["sha"]))
        if s is not None and now - s >= MIN_GREEN * 60:
            out.append((p["number"], p.get("title") or "", s))
    return sorted(out, key=lambda x: x[2])


def line(n, title, s, now):
    return "founder-click #%s green %d min (%s UTC) -> founder merges: %s" % (
        n, (now - s) // 60, datetime.datetime.fromtimestamp(s, datetime.timezone.utc).strftime("%H:%M"), " ".join(title.split())[:40])


def api(url, token):
    req = urllib.request.Request(url)
    req.add_header("Authorization", "Bearer " + token)
    req.add_header("Accept", "application/vnd.github+json")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main_list():
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if not repo or not token:
        print("founder-click: GITHUB_REPOSITORY and GITHUB_TOKEN are needed"); return 1
    root = "https://api.github.com"
    try:
        prs = api("%s/repos/%s/issues?state=open&labels=%s&per_page=100" % (root, repo, LABEL), token)
        prs = [api("%s/repos/%s/pulls/%s" % (root, repo, i["number"]), token) for i in prs if i.get("pull_request")]
        runs_of = lambda sha: api("%s/repos/%s/commits/%s/check-runs?per_page=100" % (root, repo, sha), token).get("check_runs") or []
        now = int(datetime.datetime.now(datetime.timezone.utc).timestamp())
        rows = pick(prs, runs_of, now)
    except Exception as e:
        print("founder-click: unreadable (%s)" % str(e)[:100]); return 1
    for n, t, s in rows:
        print(line(n, t, s, now))
    return 0


def selftest():
    fails = 0
    def ok(name, cond):
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + name); fails += 0 if cond else 1
    now = int(ts("2026-12-18T12:00:00Z"))
    def run(name, end, concl="success", status="completed", start=None, app="github-actions"):
        return {"name": name, "status": status, "conclusion": concl if status == "completed" else None,
                "started_at": start or end, "completed_at": end if status == "completed" else None, "app": {"slug": app}}
    green = [run("ci", "2026-12-18T11:40:00Z"), run("pr-rules", "2026-12-18T11:30:00Z"), run("pr-suites", "2026-12-18T11:45:00Z"),
             run("Claude Approvals", "2026-12-18T11:41:00Z", "failure", app="claude")]
    ok("green: ci, pr-rules, pr-suites success; Claude Approvals' failure ignored; since the latest (11:45)", green_since(green) == ts("2026-12-18T11:45:00Z"))
    ok("a red ci: not green", green_since(green[1:] + [run("ci", "2026-12-18T11:40:00Z", "failure")]) is None)
    ok("a re-run after a failure counts the newest run (green)", green_since(green + [run("ci", "2026-12-18T11:10:00Z", "failure", start="2026-12-18T11:00:00Z")]) == ts("2026-12-18T11:45:00Z"))
    ok("ci still running: not green", green_since(green + [run("ci", None, status="in_progress", start="2026-12-18T11:50:00Z")]) is None)
    ok("pr-suites missing: not green", green_since(green[:2]) is None)
    ok("gates failed: not green; gates skipped: green", green_since(green + [run("gates", "2026-12-18T11:20:00Z", "failure")]) is None
       and green_since(green + [run("gates", "2026-12-18T11:20:00Z", "skipped")]) is not None)
    def pr(n, lab=(LABEL,), draft=False):
        return {"number": n, "title": "pipeline: x %d" % n, "draft": draft, "state": "open", "labels": [{"name": x} for x in lab], "head": {"sha": "s%d" % n}}
    late = [run("ci", "2026-12-18T11:55:00Z"), run("pr-rules", "2026-12-18T11:30:00Z"), run("pr-suites", "2026-12-18T11:45:00Z")]
    runs = {"s1": green, "s2": late, "s3": green, "s4": green, "s5": green[1:]}
    got = pick([pr(1), pr(2), pr(3, lab=()), pr(4, draft=True), pr(5)], lambda s: runs[s], now)
    ok("listed: #1 green 15 min; not #2 (green 5 min), #3 (no label), #4 (draft), #5 (no ci)", [g[0] for g in got] == [1])
    ok("the line names the PR, the minutes, the time and the title (the ask before the title: the DESK line cuts at 110)",
       line(*got[0], now) == "founder-click #1 green 15 min (11:45 UTC) -> founder merges: pipeline: x 1"
       and len(line(1234, "x" * 200, got[0][2], now)) <= 110)
    ok("at exactly 10 min it is listed", [g[0] for g in pick([pr(2)], lambda s: late, now + 300)] == [2])
    print("founder-click-list self-test: %d failed" % fails)
    return 1 if fails else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["--self-test"]:
        sys.exit(selftest())
    if a == ["list"]:
        sys.exit(main_list())
    print(__doc__); sys.exit(2)
