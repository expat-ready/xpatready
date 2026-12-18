#!/usr/bin/env python3
"""Standard times from HEALTHY past PRs (ESTIMATION.md (b); founder 18 Dec 16:1x IST: reference-class forecasting).

Healthy PR (all three, written at the top of ESTIMATION.md):
  1. main green for the whole window: no red push run of pr-suites.yml on main between the PR's first commit and its
     merge (a red stretch runs from a failed push run to the next green one);
  2. first-round Approve: exactly one reviewer verdict line ("Reviewer: Approve <sha>"), no Changes/Block line;
  3. the merge batch passed first time: the PR was never labelled `dequeued`.
Size class (countable facts from the PR's files and title; the same rule as forecast.py's size_class()):
  L  a new migration (prisma/migrations/), or 2+ new screen files (web/src/**/*.tsx added), or more than 15 files;
  M  a breaker (sign-in, password, permission, role, money, pay, trust, session in the title or a path), or a new API
     or contract file (api/src or contracts, added), or 1 new screen file, or 6-15 files;
  S  anything else (5 files or fewer, no new API, schema or screen, no breaker).
Measures per healthy PR (hours):
  build      first commit's author time -> the approved head commit's committer time
  checks     the ci.yml pull_request run on the approved head: run start -> end (green)
  review     the approved head commit -> the Approve comment
  queue      the `review: approved` label -> merged
  founder    pipeline/tooling PRs: the label -> merged (the founder's click is the merge)
Checks: the longest green ci.yml run on the approved head (a re-run that reports an earlier verdict ends in seconds;
runs under 2 min are not counted). Batch: green merge-queue runs of 15 min or more (code batches; a records batch ends in
minutes). Build starts at the first commit: the reading before it leaves no trace on GitHub (ESTIMATION.md, cannot know).
Re-review (never in a healthy PR by definition): PRs with exactly one Changes round then an Approve, main green: the
approved head commit -> the Approve. Batch: green merge-queue ci runs in green-main stretches, start -> end.
Writes product/state/standards-measured.json: per measure and class, the median, p90, n and the PR numbers or run
ids. Fewer than 5 samples: "measured, n<5"; none: "proposed (no healthy sample)" and the approved proposal is kept.
Run daily or on demand (about 3 GitHub reads per merged product PR, cached in $TMPDIR/standard-times-cache):
  python3 -I product/tools/standard-times.py [--days 14] [--until ISO] [--workers 8]
Read-only (GET), US$0. Tested through forecast.py --self-test (size_class) and its own --self-test.
"""
import argparse, json, os, re, statistics, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

TOOLS = os.path.dirname(os.path.abspath(__file__))
PH = os.path.dirname(TOOLS)
ROOT = os.path.abspath(os.path.join(PH, "..", "..", ".."))
STATE = os.path.join(PH, "state")
CACHE = os.path.join(os.environ.get("TMPDIR", "/tmp"), "standard-times-cache")
PRODUCT = re.compile(r"^\s*(screens|runtime|tests|deploy|screens \+ runtime)\b", re.I)
GATE = re.compile(r"^\s*(pipeline|tooling)\b", re.I)
VERDICT = re.compile(r"^\W*reviewer:\s*(approve[sd]?|changes( requested)?|request changes|block|reject)\b\W*([0-9a-f]{7,40})?", re.I | re.M)
TEAM = ("OWNER", "MEMBER", "COLLABORATOR")
sys.path.insert(0, TOOLS)


def iso(s):
    return datetime.fromisoformat(str(s).replace("Z", "+00:00"))


def gh(path, cache=True):
    key = os.path.join(CACHE, re.sub(r"[^A-Za-z0-9]+", "_", path)[:180] + ".json")
    if cache and os.path.exists(key):
        return json.load(open(key))
    p = subprocess.run(["bash", os.path.join(TOOLS, "gh.sh"), "api", path], capture_output=True, text=True, timeout=120, cwd=ROOT)
    if p.returncode != 0:
        raise RuntimeError(f"gh api {path.split('?')[0]}: exit {p.returncode}: {(p.stdout or p.stderr).strip()[:120]}")
    d = json.loads(p.stdout)
    if cache:
        os.makedirs(CACHE, exist_ok=True)
        json.dump(d, open(key, "w"))
    return d


def pages(path, key=None, limit=10):
    out = []
    for n in range(1, limit + 1):
        got = gh(f"{path}{'&' if '?' in path else '?'}per_page=100&page={n}")
        got = got[key] if key else got
        out += got
        if len(got) < 100:
            break
    return out


BREAKER = re.compile(r"sign[- ]?in|password|permission|\brole|money|stripe|\bpay|trust|session|auth", re.I)


APP = re.compile(r"/prototype/studio/(api|web|engine|contracts|ports|prisma|deploy|screens)/")
PIPE = re.compile(r"^(\.github/|\.mergify\.yml$|\.claude/|\.githooks/|approvals\.yml$)|/product/tools/|/prototype/studio/tools/")
TESTS = re.compile(r"/prototype/studio/(tests|acceptance)/|\.test\.|\.spec\.|/tests?/")
CONTRACT = re.compile(r"/prototype/studio/(contracts/[^/]+\.(ts|json)|ports/contracts/[^/]+\.ts|openapi\.json)$")
RECORDS = re.compile(r"/product/(DECISIONS\.md|decisions/|STATE\.md|RULES\.md|rules/|BACKLOG[^/]*\.md|qa/|state/|design/[^/]+\.(csv|json)|CURRENT-LEAD\.md)")
TYPES = ("product", "test", "pipeline", "records", "docs")


def pr_type(files):
    """The PR's type by its files (ESTIMATION.md (b2)), first match wins: pipeline (workflows, queue and agent settings,
    hooks, tools: the founder clicks), product (app code), test (suites and checks only), records (decisions, state,
    rules, backlog, qa records, data files of design/), docs (anything else, .md notes and reports)."""
    names = [f["filename"] if isinstance(f, dict) else f for f in files]
    if any(PIPE.search(n) for n in names):
        return "pipeline"
    if any(APP.search(n) and not TESTS.search(n) for n in names):
        return "product"
    if any(TESTS.search(n) for n in names):
        return "test"
    if any(RECORDS.search(n) for n in names):
        return "records"
    return "docs"


def size_class(title, files):
    """files: [{"filename", "status"}] -> "S" | "M" | "L" (rule in the docstring)."""
    added = [f["filename"] for f in files if f.get("status") == "added"]
    names = [f["filename"] for f in files]
    screens = [f for f in added if "/web/src/" in f and f.endswith(".tsx") and "test" not in f]
    schema = any("prisma/migrations/" in f for f in added)
    api = any(("/api/src/" in f or "/contracts/" in f) and f.endswith(".ts") and "test" not in f for f in added)
    breaker = bool(BREAKER.search(title)) or any(BREAKER.search(os.path.basename(f)) for f in names)
    if schema or len(screens) >= 2 or len(names) > 15:
        return "L"
    if breaker or api or len(screens) == 1 or len(names) >= 6:
        return "M"
    return "S"


def red_stretches(runs):
    """pr-suites push runs on main -> [(start, end)] when main was red."""
    rs = sorted([r for r in runs if r.get("conclusion") in ("success", "failure")], key=lambda r: r["created_at"])
    out, start = [], None
    for r in rs:
        if r["conclusion"] == "failure" and start is None:
            start = iso(r["created_at"])
        elif r["conclusion"] == "success" and start is not None:
            out.append((start, iso(r["created_at"]))); start = None
    if start is not None:
        out.append((start, datetime.now(timezone.utc)))
    return out


def overlaps(a, b, stretches):
    return any(s < b and e > a for s, e in stretches)


def measure_pr(p, stretches):
    n = p["number"]
    tl = pages(f"repos/{{owner}}/{{repo}}/issues/{n}/timeline", limit=4)
    files = pages(f"repos/{{owner}}/{{repo}}/pulls/{n}/files", limit=3)
    commits = [e for e in tl if e.get("event") == "committed"]
    labels = [e for e in tl if e.get("event") == "labeled"]
    verdicts = []
    for e in tl:
        if e.get("event") == "commented" and e.get("author_association") in TEAM:
            for m in VERDICT.finditer(e.get("body") or ""):
                verdicts.append((iso(e["created_at"]), m.group(1).lower(), (m.group(3) or "")[:7]))
    approves = [v for v in verdicts if v[1].startswith("approve")]
    changes = [v for v in verdicts if not v[1].startswith("approve")]
    dequeued = any(l.get("label", {}).get("name") == "dequeued" for l in labels)
    lab = [iso(l["created_at"]) for l in labels if l.get("label", {}).get("name") == "review: approved"]
    if not commits or not approves:
        return {"number": n, "skip": "no commits or no Approve line"}
    first = min(iso(c["author"]["date"]) for c in commits)
    merged = iso(p["merged_at"])
    ap_t, _, ap_sha = approves[-1]
    head = next((c for c in commits if ap_sha and c["sha"].startswith(ap_sha)), commits[-1])
    head_t = iso(head["committer"]["date"])
    distinct = sorted({v[2] for v in approves if v[2]})
    rec = {"number": n, "title": p["title"][:80], "class": size_class(p["title"], files), "files": len(files),
           "gate": bool(GATE.match(p["title"])),
           "main_green": not overlaps(first, merged, stretches), "first_round": len(distinct) <= 1 and not changes,
           "first_pass": not dequeued, "rounds": len(changes) + max(1, len(distinct))}
    rec["type"] = pr_type(files)
    rec["contracts"] = [f["filename"] for f in files if CONTRACT.search(f["filename"])]
    rec["healthy"] = rec["main_green"] and rec["first_round"] and rec["first_pass"]
    rec["build_h"] = round((head_t - first).total_seconds() / 3600, 2)
    rec["review_h"] = round((ap_t - head_t).total_seconds() / 3600, 2) if ap_t >= head_t else None
    rec["queue_h"] = round((merged - lab[-1]).total_seconds() / 3600, 2) if lab and merged >= lab[-1] else None
    if len(changes) == 1 and len(distinct) <= 1 and rec["main_green"] and changes[0][0] < ap_t:
        rec["rereview_h"] = rec["review_h"]
    try:
        runs = gh(f"repos/{{owner}}/{{repo}}/actions/workflows/ci.yml/runs?head_sha={head['sha']}&event=pull_request")["workflow_runs"]
        dur = lambda r: (iso(r["updated_at"]) - iso(r["run_started_at"])).total_seconds()
        ok = [r for r in runs if r.get("conclusion") == "success" and r.get("run_started_at") and dur(r) >= 120]
        if ok:                                             # the full run: a re-run that reports an earlier verdict ends in seconds
            r = max(ok, key=dur)
            rec["checks_h"] = round((iso(r["updated_at"]) - iso(r["run_started_at"])).total_seconds() / 3600, 2)
            rec["checks_run"] = r["id"]
    except RuntimeError:
        pass
    return rec


def stat(samples, ids):
    if not samples:
        return {"basis": "proposed (no healthy sample)", "n": 0}
    s = sorted(samples)
    p90 = s[min(len(s) - 1, int(round(0.9 * (len(s) - 1))))]
    return {"median": round(statistics.median(s), 2), "p90": round(p90, 2), "n": len(s),
            "basis": "measured" if len(s) >= 5 else "measured, n<5", "ids": ids[:12]}


def summarise(recs, batch_runs, stretches, window):
    H = [r for r in recs if r.get("healthy") and r.get("type", "product") in ("product", "test")]
    out = {"window": window, "healthy_prs": len(H), "prs_read": len(recs),
           "definition": "main green for the whole window (no red push run of pr-suites on main), first-round Approve, merge batch passed first time",
           "classes": {}, "measures": {}}
    for c in ("S", "M", "L"):
        hc = [r for r in H if r["class"] == c]
        out["classes"][c] = {
            "build": stat([r["build_h"] for r in hc], [f"#{r['number']}" for r in hc]),
            "review": stat([r["review_h"] for r in hc if r.get("review_h") is not None], [f"#{r['number']}" for r in hc if r.get("review_h") is not None]),
            "checks": stat([r["checks_h"] for r in hc if r.get("checks_h")], [f"run {r['checks_run']}" for r in hc if r.get("checks_h")]),
        }
    out["types"] = {}
    for t in TYPES:
        ht = [r for r in recs if r.get("healthy") and r.get("type") == t]
        out["types"][t] = {"prs_read": sum(1 for r in recs if r.get("type") == t),
                           "checks": stat([r["checks_h"] for r in ht if r.get("checks_h")], [f"run {r['checks_run']}" for r in ht if r.get("checks_h")]),
                           "queue": stat([r["queue_h"] for r in ht if r.get("queue_h") is not None], [f"#{r['number']}" for r in ht if r.get("queue_h") is not None]),
                           "build": stat([r["build_h"] for r in ht], [f"#{r['number']}" for r in ht])}
    prod = [r for r in recs if r.get("type") == "product"]
    withc = [r for r in prod if r.get("contracts")]
    out["contracts"] = {"product_prs": len(prod), "changed_a_contract": len(withc),
                        "examples": [f"#{r['number']}" for r in withc[:10]],
                        "note": "a contract change ships in the same PR as its first consumer (the lanes keep contracts/ current); openapi.json is generated from contracts/ (studio/tools/openapi.ts --check) but no CI job runs that check"}
    rr = [r for r in recs if r.get("rereview_h") is not None and not r.get("gate")]
    out["measures"]["rereview"] = stat([r["rereview_h"] for r in rr], [f"#{r['number']}" for r in rr])
    q = [r for r in H if r.get("queue_h") is not None]
    out["measures"]["queue"] = stat([r["queue_h"] for r in q], [f"#{r['number']}" for r in q])
    G = [r for r in recs if r.get("healthy") and r.get("type") == "pipeline" and r.get("queue_h") is not None]
    out["measures"]["founder_click"] = stat([r["queue_h"] for r in G], [f"#{r['number']}" for r in G])
    green_b = [r for r in batch_runs if r.get("conclusion") == "success" and r.get("run_started_at")
               and (iso(r["updated_at"]) - iso(r["run_started_at"])).total_seconds() >= 15 * 60   # a code batch (records batches end in minutes)
               and not overlaps(iso(r["run_started_at"]), iso(r["updated_at"]), stretches)]
    out["measures"]["batch"] = stat([(iso(r["updated_at"]) - iso(r["run_started_at"])).total_seconds() / 3600 for r in green_b],
                                    [f"run {r['id']}" for r in green_b])
    out["measures"]["shape"] = {"basis": "proposed (no healthy sample): shaping leaves no GitHub trace", "n": 0}
    out["measures"]["retest_row"] = {"basis": "proposed (no healthy sample): the retest time per row is not logged", "n": 0}
    return out


def self_test():
    bad = 0
    def ck(name, c):
        nonlocal bad
        print(("PASS " if c else "FAIL ") + name); bad += 0 if c else 1
    f = lambda *n, st="modified": [{"filename": x, "status": st} for x in n]
    ck("S: 3 modified files", size_class("screens: x", f("a.ts", "b.ts", "c.ts")) == "S")
    ck("M: a breaker title", size_class("runtime: staff change password", f("a.ts")) == "M")
    ck("M: one new screen", size_class("screens: x", f("studio/web/src/p/page.tsx", st="added")) == "M")
    ck("L: a new migration", size_class("runtime: x", f("studio/prisma/migrations/2026/migration.sql", st="added")) == "L")
    ck("L: 16 files", size_class("tests: x", f(*[f"t{i}.ts" for i in range(16)])) == "L")
    A = "ai-workers/problem-1-pathway-setup-and-form-filling"
    ck("type pipeline: a workflow", pr_type([".github/workflows/ci.yml", f"{A}/product/DECISIONS.md"]) == "pipeline")
    ck("type product: app code", pr_type([f"{A}/prototype/studio/web/src/pages/x.tsx", f"{A}/prototype/studio/tests/x.test.ts"]) == "product")
    ck("type test: suites only", pr_type([f"{A}/prototype/studio/tests/check_x.ts"]) == "test")
    ck("type records: DECISIONS", pr_type([f"{A}/product/DECISIONS.md"]) == "records")
    ck("type docs: a report", pr_type([f"{A}/product/reports/x.md"]) == "docs")
    t = lambda h: datetime(2026, 12, 10, h, tzinfo=timezone.utc).isoformat()
    st = red_stretches([{"conclusion": "failure", "created_at": t(1)}, {"conclusion": "failure", "created_at": t(2)},
                        {"conclusion": "success", "created_at": t(4)}])
    ck("a red stretch runs from the first failed push run to the next green", st == [(iso(t(1)), iso(t(4)))])
    s = stat([1, 2, 3], ["#1", "#2", "#3"])
    ck("n<5 is labelled", s["basis"] == "measured, n<5" and s["median"] == 2)
    ck("no sample is labelled proposed", stat([], [])["basis"].startswith("proposed"))
    print(f"standard-times self-test: {'PASS' if not bad else f'{bad} FAIL'}")
    return 1 if bad else 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--days", type=int, default=14); a.add_argument("--until"); a.add_argument("--workers", type=int, default=8)
    a.add_argument("--self-test", action="store_true"); a.add_argument("--records")
    o = a.parse_args()
    if o.self_test:
        return self_test()
    until = iso(o.until) if o.until else datetime.now(timezone.utc)
    since = until - timedelta(days=o.days)
    win = f"{since.strftime('%Y-%m-%dT%H:%MZ')}..{until.strftime('%Y-%m-%dT%H:%MZ')}"
    print(f"standard-times: window {win}", file=sys.stderr)
    suites = []
    for day in range(o.days + 1):
        d = (since + timedelta(days=day)).strftime("%Y-%m-%d")
        suites += pages(f"repos/{{owner}}/{{repo}}/actions/workflows/pr-suites.yml/runs?branch=main&event=push&created={d}", "workflow_runs", 5)
    stretches = red_stretches(suites)
    print(f"  main red stretches: {len(stretches)} from {len(suites)} pr-suites push runs", file=sys.stderr)
    closed = []
    for n in range(1, 30):
        got = gh(f"repos/{{owner}}/{{repo}}/pulls?state=closed&sort=updated&direction=desc&per_page=100&page={n}", cache=False)
        closed += got
        if len(got) < 100 or iso(got[-1]["updated_at"]) < since:
            break
    merged = [p for p in closed if p.get("merged_at") and since <= iso(p["merged_at"]) <= until
              and not str(p["head"]["ref"]).startswith(("mergify/", "dependabot/"))]
    print(f"  merged product/pipeline PRs: {len(merged)}", file=sys.stderr)
    def one(p):
        try:
            return measure_pr(p, stretches)
        except Exception as e:  # one unreadable PR never stops the run; it is counted as skipped
            return {"number": p["number"], "skip": str(e)[:100]}
    with ThreadPoolExecutor(o.workers) as ex:
        recs = list(ex.map(one, merged))
    batch = []
    for day in range(o.days + 1):
        d = (since + timedelta(days=day)).strftime("%Y-%m-%d")
        batch += [r for r in pages(f"repos/{{owner}}/{{repo}}/actions/workflows/ci.yml/runs?created={d}", "workflow_runs", 8)
                  if str(r.get("head_branch", "")).startswith("mergify/")]
    out = summarise([r for r in recs if "skip" not in r], batch, stretches, win)
    out["skipped"] = [r["number"] for r in recs if "skip" in r]
    out["red_stretches"] = [[s.isoformat(), e.isoformat()] for s, e in stretches]
    out["generated_at"] = datetime.now(timezone.utc).isoformat()
    json.dump(out, open(os.path.join(STATE, "standards-measured.json"), "w"), indent=1); open(os.path.join(STATE, "standards-measured.json"), "a").write("\n")
    if o.records:
        json.dump(recs, open(o.records, "w"), indent=1)
    for c, v in out["classes"].items():
        print(c, {k: (x.get("median"), x["n"], x["basis"]) for k, x in v.items()})
    for k, x in out["measures"].items():
        print(k, x.get("median"), x["n"], x["basis"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
