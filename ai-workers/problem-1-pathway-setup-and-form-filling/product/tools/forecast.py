#!/usr/bin/env python3
"""Forecast from capability and capacity (ESTIMATION.md; founder 18 Dec 2026; replaces P-1110 (4) by P-1118).

Never from the last 24 h of measured speed. Four established methods, each in one function below:
  1 reference-class forecasting  every row has a size class (S/M/L by countable facts, standard-times.size_class) and a
    (task_times())               PR type (product, test, pipeline, records, docs, standard-times.pr_type); its task times
                                 are the medians of HEALTHY past PRs of that class or type (state/standards-measured.json,
                                 written by standard-times.py); a time with no healthy sample is the founder-approved
                                 proposal (state/standards.json), labelled so.
  2 CPM + resource-constrained   rows sharing a file form a chain; a row that changes a contract precedes the rows that
    scheduling (schedule())      import it; a serial schedule-generation pass (Kolisch 1996) places every task on the real
                                 resources (state/resources.json): build lanes, reviewer lanes, qa lanes, the Lead, the
                                 merge queue's check places (max_parallel_checks) with each queue's batch size and
                                 priority, the cap of approved-unmerged PRs, the founder's click window.
  3 Critical Chain               tasks at their median, no per-task padding; ONE project buffer at the end of each chain
    (critical_chain())           (to Film 1, to R1), sized by the square root of the sum of squares of (p90 - median) of
                                 the chain's tasks (Leach 2000); buffer consumption against chain completion is the one
                                 health signal (green, amber, red; fever chart).
  4 enforcement (verify())       a plan row past "to shape" without size, files or depends_on fails; a founder-facing
                                 forecast line without forecast:<id> of the latest forecast.json, or with a date not in it,
                                 or with forecast.json over 2 h old, fails.
Also measured each run, beside the plan and never in it: losses (Availability, Performance, Quality) with cause and owner,
and forecast vs actual with each slip attributed to one named loss.

  python3 -I product/tools/forecast.py [--now ISO] [--facts FILE] [--dump FILE] [--no-write]   # gather, plan, write
  python3 -I product/tools/forecast.py --verify [--base REF] [--now ISO]                       # the check (ci.yml)
  python3 -I product/tools/forecast.py --self-test                                             # planted cases, no network
Writes state/plan.json (rows), state/forecast.json, state/forecast.md (the table), state/forecast-history.jsonl, and
state/forecast-baseline.json once (the buffer's baseline; reset only by a DECISIONS row).
Read-only on GitHub (GET only), US$0.
"""
import argparse, csv, importlib.util, json, math, os, re, subprocess, sys
from datetime import datetime, timedelta, timezone

TOOLS = os.path.dirname(os.path.abspath(__file__))
PH = os.path.dirname(TOOLS)
ROOT = os.path.abspath(os.path.join(PH, "..", "..", ".."))
REL = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
STUDIO = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio"
STATE = os.path.join(PH, "state")
IST = timezone(timedelta(hours=5, minutes=30))
MAX_AGE_H = 2.0
ROUND_TOL = 0.0051   # finish and bounds are each rounded to 0.01 h, so an exact tie may differ by one rounding step
CLUSTERS_PATH = f"{REL}/reports/2026-12-18-bug-clusters.md"
FOUNDER_FILES = (f"{REL}/STATE.md", f"{REL}/design/release-1-plan.md", f"{REL}/design/completion-register.csv")
FOUNDER_DIRS = (f"{REL}/reports/",)
QA_ID = re.compile(r"\bQA-(\d{1,5})\b")
APPROVE = re.compile(r"^\W*reviewer:\s*approve[sd]?\W+([0-9a-f]{7,40})", re.I | re.M)
BARS = ("flight", "film1", "r1", "after")
STAGES = ("to_shape", "ready", "building", "in_review", "founder_gate", "ci_queue")
INFLIGHT = ("building", "in_review", "founder_gate", "ci_queue")
QUEUE_OF = {"product": "product", "test": "product", "pipeline": "pipeline", "records": "records", "docs": "records"}
QUEUE_PRIORITY = ("product", "pipeline", "records")       # .mergify.yml file order (urgent and verdicts are not planned)
TICK = 0.1

_spec = importlib.util.spec_from_file_location("standard_times", os.path.join(TOOLS, "standard-times.py"))
ST = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(ST)


def iso(s):
    return datetime.fromisoformat(str(s).replace("Z", "+00:00"))


def ist(d):
    return d.astimezone(IST).strftime("%a %d %b %H:%M IST")


def git(*a):
    return subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True)


def show(path, refs=("origin/main",)):
    for r in refs:
        p = git("show", f"{r}:{path}")
        if p.returncode == 0:
            return p.stdout, r
    f = os.path.join(ROOT, path)
    return (open(f, encoding="utf-8").read(), "working tree") if os.path.exists(f) else (None, None)


def lead_refs():
    return [r for r in git("for-each-ref", "--sort=-committerdate", "--format=%(refname:short)", "refs/remotes/origin/lead/").stdout.split() if r]


def gh(path):
    p = subprocess.run(["bash", os.path.join(TOOLS, "gh.sh"), "api", path], capture_output=True, text=True, timeout=90, cwd=ROOT)
    if p.returncode != 0:
        raise RuntimeError(f"gh api {path.split('?')[0]}: exit {p.returncode}: {(p.stdout or p.stderr).strip()[:120]}")
    return json.loads(p.stdout)


def jload(name, default=None):
    p = os.path.join(STATE, name)
    return json.load(open(p)) if os.path.exists(p) else default


# ---------- 1. reference classes: the task times ----------
def task_times(std, meas):
    """-> {key: {p50, p90, basis, n, ids}}. A p90 not measured (n < 2): 2 x median (Goldratt's 50% rule: a median is
    about half a safe estimate), and the basis says so."""
    h, out = std["hours"], {}
    def put(key, m, proposed):
        if m and m.get("n"):
            p90 = m["p90"] if m.get("n", 0) >= 2 and m.get("p90") else 2 * m["median"]
            out[key] = {"p50": m["median"], "p90": max(p90, m["median"]), "basis": m["basis"], "n": m["n"], "ids": m.get("ids", [])[:6]}
        else:
            out[key] = {"p50": proposed, "p90": 2 * proposed, "basis": "proposed (no healthy sample)", "n": 0, "ids": []}
    cl, ty, ms = (meas or {}).get("classes", {}), (meas or {}).get("types", {}), (meas or {}).get("measures", {})
    proposed_build = {"S": h["build_row"], "M": h["build_row"], "L": h["build_cluster"]}
    for c in "SML":
        put(f"build:{c}", cl.get(c, {}).get("build"), proposed_build[c])
        put(f"review:{c}", cl.get(c, {}).get("review"), h["first_review"] + (h["breaker_review"] if c != "S" else 0))
        put(f"checks:{c}", cl.get(c, {}).get("checks"), h["pr_checks"])
    for t in ("pipeline", "records", "docs"):
        put(f"checks:{t}", ty.get(t, {}).get("checks"), h["pr_checks"] if t == "pipeline" else 0.25)
        put(f"build:{t}", ty.get(t, {}).get("build"), 1.0)
    put("batch:product", ms.get("batch"), h["batch"])
    put("batch:pipeline", ty.get("pipeline", {}).get("checks"), h["pr_checks"])
    put("batch:records", ty.get("records", {}).get("checks"), 0.25)
    put("rereview", ms.get("rereview"), h["rereview"])
    put("founder_click", ms.get("founder_click"), h["founder_click"])
    put("shape", None, h["shape"])
    put("retest_row", None, h["retest_row"])
    put("lead_review", None, 0.25)
    return out


# ---------- reading ----------
def parse_clusters(text):
    clusters, bar, cur = {}, {"film1": [], "r1": [], "after": []}, None
    for line in (text or "").splitlines():
        c = [x.strip() for x in line.strip().strip("|").split("|")] if line.startswith("|") else []
        if len(c) >= 8 and re.fullmatch(r"[A-Z]{1,2}\d?|Qm", c[0]) and re.match(r"\d+:", c[3]):
            clusters[c[0]] = {"name": c[1], "rows": [int(x) for x in c[3].split(":", 1)[1].split()],
                              "one_pr": c[4].lower().startswith("yes"), "files": [x.strip() for x in c[7].split(",") if x.strip()]}
            continue
        if line.startswith("**Before Film 1"):
            cur = "film1"
        elif line.startswith("**Before R1"):
            cur = "r1"
        elif line.startswith("**After R1"):
            cur = "after"
        elif line.startswith("## ") and cur:
            cur = None
        elif cur:
            m = re.match(r"^\*\s+([A-Z]{1,2}\d?|Qm)\s*\(\d+\)", line)
            if m:
                bar[cur].append(m.group(1))
    return clusters, bar


def resolve_files(names, tree):
    """Short names from the cluster table (frame.tsx, web/src/App.tsx, platform/messages/*) -> repo paths under studio."""
    out = []
    for n in names:
        n = re.sub(r"\s*\(.*?\)\s*", "", n).replace("`", "").strip()
        base = n.split("/")[-1].replace("*", "")
        if not n or " " in n or ("." not in base and not n.endswith("*")):
            continue
        hits = [t for t in tree if t.endswith("/" + n) or (n.endswith("*") and f"/{n[:-1]}" in t)] or \
               [t for t in tree if t.split("/")[-1] == base]
        out += [h for h in hits if "/tests/" not in h][:3]
    return sorted(set(out))


def imports_of(paths):
    """Contract files each app file imports (read from this copy's tree)."""
    out = {}
    for p in paths:
        f = os.path.join(ROOT, p)
        if not os.path.exists(f) or not p.endswith((".ts", ".tsx")):
            continue
        found = set()
        for m in re.finditer(r"from ['\"]([^'\"]*contracts/[^'\"]+)['\"]", open(f, encoding="utf-8", errors="ignore").read()):
            target = os.path.normpath(os.path.join(os.path.dirname(p), m.group(1)))
            found.add(target if target.endswith((".ts", ".json")) else target + ".ts")
        out[p] = sorted(found)
    return out


def clusters_or_stop(text):
    """Lead 21 on #7742: a plan with no bug rows gives far too early a date, so a missing or empty clusters file stops the run."""
    clusters, bar = parse_clusters(text or "")
    if not clusters:
        raise RuntimeError(f"{CLUSTERS_PATH} not found (or no cluster rows) on origin/main or a lead branch: no bug rows, so no forecast")
    return clusters, bar


def gather(now, since):
    f = {"now": now.isoformat(), "since": since.isoformat(), "sources": {}}
    bugs, f["sources"]["bugs"] = show(f"{REL}/qa/BUGS.md")
    f["bugs_open"] = sorted({int(m) for m in re.findall(r"^\| QA-(\d+)", bugs or "", re.M)})
    caps, _ = show(f"{REL}/qa/CAPABILITIES.md")
    rows = re.findall(r"^\| R1\.\d+ \|.*$", caps or "", re.M)
    f["works"] = [sum(1 for r in rows if re.search(r"\|\s*Works\b", r)), len(rows)]
    ctext, f["sources"]["clusters"] = show(CLUSTERS_PATH, ("origin/main", *lead_refs()))
    f["clusters"], f["bar"] = clusters_or_stop(ctext)
    tree = git("ls-tree", "-r", "--name-only", "origin/main", "--", STUDIO).stdout.split()
    for c in f["clusters"].values():
        c["paths"] = resolve_files(c["files"], tree)
    pulls = []
    for page in (1, 2):
        got = gh(f"repos/{{owner}}/{{repo}}/pulls?state=open&per_page=100&page={page}")
        pulls += got
        if len(got) < 100:
            break
    keep = lambda p: {"number": p["number"], "title": p["title"], "draft": p["draft"], "head": p["head"]["ref"],
                      "labels": [l["name"] for l in p["labels"]], "body": (p.get("body") or "")[:4000],
                      "created_at": p["created_at"], "updated_at": p["updated_at"], "merged_at": p.get("merged_at")}
    f["open_prs"] = []
    for p in pulls:
        k = keep(p)
        if k["head"].startswith(("mergify/", "dependabot/")) or now - iso(k["updated_at"]) > timedelta(days=4) or \
                (now - iso(k["created_at"]) > timedelta(days=7) and "review: approved" not in k["labels"]):
            continue                                       # batches, bots, PRs quiet 4 days, and PRs open 7+ days without an Approve: parked
        try:
            k["files"] = [{"filename": x["filename"], "status": x["status"]} for x in gh(f"repos/{{owner}}/{{repo}}/pulls/{k['number']}/files?per_page=100")]
        except RuntimeError:
            k["files"] = []
        f["open_prs"].append(k)
    closed = gh("repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100")
    f["merged_prs"] = [keep(p) for p in closed if p.get("merged_at") and iso(p["merged_at"]) >= now - timedelta(days=3)]
    runs = []
    for page in range(1, 8):
        got = gh(f"repos/{{owner}}/{{repo}}/actions/workflows/ci.yml/runs?per_page=100&page={page}"
                 f"&created=>={since.strftime('%Y-%m-%dT%H:%M:%SZ')}")["workflow_runs"]
        runs += [{k: r.get(k) for k in ("id", "head_branch", "conclusion", "run_started_at", "updated_at", "created_at")} for r in got]
        if len(got) < 100:
            break
    f["runs"] = runs
    f["approves"] = {}
    for p in [p for p in f["open_prs"] + f["merged_prs"] if iso(p["updated_at"]) >= since][:60]:
        try:
            cs = gh(f"repos/{{owner}}/{{repo}}/issues/{p['number']}/comments?per_page=100")
        except RuntimeError:
            continue
        f["approves"][str(p["number"])] = sorted({s[:7] for c in cs if c.get("author_association") in ("OWNER", "MEMBER", "COLLABORATOR")
                                                  and iso(c["created_at"]) >= since for s in APPROVE.findall(c.get("body") or "")})
    paths = sorted({x["filename"] for p in f["open_prs"] for x in p["files"]} | {x for c in f["clusters"].values() for x in c["paths"]})
    f["imports"] = imports_of(paths)
    return f


# ---------- the plan rows ----------
def rank(r):
    st = {"merged": -1, "ci_queue": 0, "founder_gate": 1, "in_review": 2, "building": 3, "ready": 4, "to_shape": 5}[r["stage"]]
    return (st, BARS.index(r["bar"]) if r["bar"] in BARS else 9, r["id"])


def build_plan(f, manual):
    """Rows from open PRs, from bug clusters with rows no PR names, and the Lead's own rows (source 'lead', kept)."""
    opn = set(f["bugs_open"])
    film = {r for k in f["bar"]["film1"] for r in f["clusters"].get(k, {}).get("rows", [])}
    r1 = {r for k in f["bar"]["r1"] for r in f["clusters"].get(k, {}).get("rows", [])}
    rows, named_open, named_merged = [], set(), set()
    for p in f["merged_prs"]:
        named_merged |= {int(x) for x in QA_ID.findall(p["title"] + " " + p["body"])}
    for p in f["open_prs"]:
        ids = sorted({int(x) for x in QA_ID.findall(p["title"] + " " + p["body"])} & opn)
        named_open |= set(ids)
        files = p.get("files", [])
        t = ST.pr_type(files) if files else "docs"
        approved = "review: approved" in p["labels"] or "queued" in p["labels"]
        stage = ("founder_gate" if t == "pipeline" else "ci_queue") if approved else ("building" if p["draft"] else "in_review")
        bar = "film1" if set(ids) & film or re.search(r"FILM|UI-SHELL|R1\.80", p["title"]) else ("r1" if set(ids) & r1 else "flight")
        rows.append({"id": f"PR-{p['number']}", "title": p["title"][:90], "pr": p["number"], "type": t, "stage": stage, "bar": bar,
                     "size": ST.size_class(p["title"], files) if t in ("product", "test") else None,
                     "files": [x["filename"] for x in files], "qa_rows": ids, "source": "pr", "depends_on": []})
    # one retest per bug (coverage, Lead 21 on #7742): a bug named by several open PRs stays with one row, product PRs before a
    # qa PR that records retests (its files all under product/qa/), and the PR closest to merge first; the others drop it
    isqa = lambda r: bool(r["files"]) and all(x.startswith(f"{REL}/qa/") for x in r["files"])
    seen = set()
    for r in sorted(rows, key=lambda r: (isqa(r), rank(r))):
        r["qa_rows"] = [q for q in r["qa_rows"] if q not in seen]
        seen |= set(r["qa_rows"])
    awaiting = sorted((named_merged & opn) - named_open)
    per = 3                                                # rows per PR in a cluster with no shared cause (resources.json asks)
    for key, c in f["clusters"].items():
        where = next((b for b, ks in f["bar"].items() if key in ks), "after")
        todo = [r for r in c["rows"] if r in opn and r not in named_open and r not in awaiting]
        if not todo:
            continue
        parts = [todo] if c["one_pr"] else [todo[i:i + per] for i in range(0, len(todo), per)]
        for i, part in enumerate(parts, 1):
            fl = [{"filename": x, "status": "modified"} for x in c.get("paths", [])]
            rows.append({"id": f"CL-{key}" + (f"-{i}" if len(parts) > 1 else ""), "title": f"{c['name']} ({len(part)} rows)",
                         "pr": None, "type": "records" if c.get("files") and all(x.endswith((".md", "script")) for x in c["files"]) else "product",
                         "stage": "ready" if fl else "to_shape", "bar": where,
                         "size": ST.size_class(c["name"], fl) if fl else None, "files": c.get("paths", []),
                         "qa_rows": part, "source": "cluster", "depends_on": []})
    # Lead 21 on #7742: bugs whose fix is merged still wait for their retest on the one qa lane; one retest-only row per bar
    clustered = film | r1 | {r for k in f["bar"].get("after", []) for r in f["clusters"].get(k, {}).get("rows", [])}
    for bar, part in (("film1", [r for r in awaiting if r in film]), ("r1", [r for r in awaiting if r in r1 and r not in film]),
                      ("after", [r for r in awaiting if r not in film and r not in r1])):
        if part:
            rows.append({"id": f"QA-{bar}", "title": f"retest of {len(part)} merged rows" + ("" if set(part) <= clustered else " (some in no cluster)"),
                         "pr": None, "type": "test", "stage": "merged", "bar": bar, "size": None, "files": [], "qa_rows": part,
                         "source": "merged", "depends_on": []})
    have = {r["id"] for r in rows}
    for m in manual or []:
        if m.get("source") == "lead" and m["id"] not in have:
            rows.append(json.loads(json.dumps(m)))
    order = sorted(rows, key=rank)
    imp = f.get("imports", {})
    for i, r in enumerate(order):
        mine = set(r["files"])
        uses = {c for x in r["files"] for c in imp.get(x, [])}
        declared = [d if isinstance(d, str) else d["id"] for d in r["depends_on"]]
        r["depends_on"] = [d if isinstance(d, dict) else {"id": d, "why": "declared", "on": []} for d in r["depends_on"]]
        for e in order[:i]:
            if e["stage"] in INFLIGHT and r["stage"] in INFLIGHT:
                continue                                  # both already in flight: nothing left to order
            changes = {x for x in e["files"] if ST.CONTRACT.search(x)}
            shared = mine & set(e["files"])
            why = "file" if shared else ("contract" if changes & uses else None)
            if why and e["id"] not in declared:
                r["depends_on"].append({"id": e["id"], "why": why, "on": sorted(shared or (changes & uses))[:3]})
                declared.append(e["id"])
    return order, awaiting


def clustered_open(f):
    opn = set(f["bugs_open"])
    return sorted({r for c in f["clusters"].values() for r in c["rows"] if r in opn})


def plan_doc(fc, rows, f):
    """state/plan.json: the rows, the run that wrote them, and the clustered open bugs --verify checks them against."""
    return {"_what": "Plan rows (ESTIMATION.md). Rows from PRs and clusters are rebuilt each run; rows with source 'lead' are the Lead's, kept as written.",
            "generated_by": fc["id"], "clustered_open": clustered_open(f), "rows": rows}


def coverage_problems(f, rows):
    """Lead 21 on #7742: every open bug in a cluster is in exactly one plan row (none dropped, none counted twice)."""
    return coverage_of(clustered_open(f), rows)


def coverage_of(want, rows):
    """The same check from the stored list: plan.json keeps the clustered open bugs of its run, so --verify recomputes it."""
    seen = {}
    for r in rows:
        for q in r.get("qa_rows") or []:
            seen[q] = seen.get(q, 0) + 1
    bad = [f"FAIL open bug QA-{q} of a cluster is in no plan row" for q in sorted(want) if q not in seen]
    bad += [f"FAIL open bug QA-{q} is in {n} plan rows" for q, n in sorted(seen.items()) if n > 1]
    return bad


def plan_problems(rows):
    """Enforcement 4: a row past 'to shape' needs size (product and test), files and depends_on (an empty list is fine)."""
    bad = []
    for r in rows:
        if r.get("stage") in ("to_shape", "merged") or r.get("source") == "pr":
            continue                                       # a PR's facts come from GitHub; shaping fills a new row
        miss = [k for k in ("files", "depends_on") if r.get(k) is None or (k == "files" and not r.get(k))]
        if r.get("type") in ("product", "test") and r.get("size") not in ("S", "M", "L"):
            miss.append("size")
        if miss:
            bad.append(f"FAIL plan row {r['id']} ({r.get('stage')}) lacks {', '.join(miss)}: shape it (ESTIMATION.md, enforcement) or set stage to_shape")
    return bad


# ---------- 2. the schedule ----------
def tasks_of(r, T):
    """The row's remaining tasks: (name, resource, p50, p90)."""
    if r["stage"] == "merged":                             # the fix is on main: only its retest is left
        rr = T["retest_row"]
        return [("retest", "qa", rr["p50"] * len(r["qa_rows"]), rr["p90"] * len(r["qa_rows"]))]
    t, c = r["type"], (r.get("size") or r.get("size_assumed") or "M")
    g = lambda k: (T[k]["p50"], T[k]["p90"])
    build = g(f"build:{c}") if t in ("product", "test") else g(f"build:{t}")
    checks = g(f"checks:{c}") if t in ("product", "test") else g(f"checks:{t}")
    review = g(f"review:{c}") if t in ("product", "test", "pipeline") else g("lead_review")
    rres = "review" if t in ("product", "test", "pipeline") else "lead"
    s, seq = r["stage"], []
    if s == "to_shape":
        seq.append(("shape", "lead", *g("shape")))
    if s in ("to_shape", "ready"):
        seq.append(("build", "build", *build))
    if s == "building":
        seq.append(("build", "build", build[0] / 2, build[1] / 2))   # EVM 50/50 rule: half the build is done
    if s in ("to_shape", "ready", "building"):
        seq.append(("checks", None, *checks))
    if s in ("to_shape", "ready", "building", "in_review"):
        seq.append(("review", rres, *review))
    if t == "pipeline" and s != "ci_queue":
        seq.append(("founder", "founder", *g("founder_click")))
    seq.append(("merge", "queue:" + QUEUE_OF[t], *g("batch:" + QUEUE_OF[t])))
    if r.get("qa_rows"):
        rr = T["retest_row"]
        seq.append(("retest", "qa", rr["p50"] * len(r["qa_rows"]), rr["p90"] * len(r["qa_rows"])))
    return seq


def ssq_buffer(chain):
    """Critical Chain project buffer: square root of the sum of squares of each chain task's (p90 - median) (Leach 2000)."""
    return math.sqrt(sum(max(0.0, c["p90"] - c["p50"]) ** 2 for c in chain))


def fever(consumed, complete):
    """Fever-chart zones (Leach 2000). Judgement: the line positions (10%/30% at the start, rising 60 points to the end)
    are common defaults, not measured here."""
    if consumed <= 0.10 + 0.60 * complete:
        return "green"
    return "amber" if consumed <= 0.30 + 0.60 * complete else "red"


def night_blocks(now, horizon_min, res):
    """Founder-unavailable minutes (outside founder_hours_ist), as (start, end) offsets from now."""
    w, out, m = res.get("founder_hours_ist", [9, 23]), [], 0
    if w == [0, 24]:
        return out
    while m < horizon_min:
        h = (now + timedelta(minutes=m)).astimezone(IST).hour
        if not (w[0] <= h < w[1]):
            s = m
            while m < horizon_min and not (w[0] <= (now + timedelta(minutes=m)).astimezone(IST).hour < w[1]):
                m += 60 - (now + timedelta(minutes=m)).astimezone(IST).minute
            out.append((s, m))
        else:
            m += 60 - (now + timedelta(minutes=m)).astimezone(IST).minute
    return out


SLOTS = 12                                                 # one check place = 12 units: a product/pipeline PR uses 3 (batch 4), a records PR 2 (batch 6)


def demand_of(kind, res):
    q = kind[6:]
    return SLOTS // res["batch_size"][q]


def model_rows(rows, T):
    """-> tasks [{row, i, name, res, dur (min), p50, p90}], deps {row: [row]}."""
    tasks, deps = [], {}
    ids = {r["id"] for r in rows}
    for r in rows:
        for i, (name, kind, p50, p90) in enumerate(tasks_of(r, T)):
            tasks.append({"row": r["id"], "i": i, "name": name, "res": kind, "dur": max(1, int(round(p50 * 60))), "p50": p50, "p90": p90})
        deps[r["id"]] = [d["id"] for d in r.get("depends_on", []) if d["id"] in ids]
    return tasks, deps


def capacity(kind, res):
    if kind and kind.startswith("queue:"):
        return SLOTS * res["check_places"]
    return {"build": res["build_lanes"], "review": res["reviewer_lanes"], "qa": res["qa_lanes"], "lead": res["lead_lanes"],
            "founder": 4}.get(kind)


def topo_order(rows, deps):
    """Rows in rank order, each after every row it depends on (Kahn 1962); a cycle fails naming its rows."""
    left, done, order = sorted(rows, key=rank), set(), []
    while left:
        nxt = next((r for r in left if all(d in done for d in deps.get(r["id"], []))), None)
        if nxt is None:
            raise ValueError("depends-on cycle among rows: " + ", ".join(r["id"] for r in left))
        order.append(nxt["id"]); done.add(nxt["id"]); left.remove(nxt)
    return order


def bounds(rows, T, res, targets):
    """Two textbook lower bounds on each target's finish (hours): (a) the critical-path length of the dependency graph with
    unlimited resources (longest path, CPM); (b) the resource bound: for each resource, its standard work for the target's
    rows (and the rows they depend on) divided by its capacity; the largest."""
    tasks, deps = model_rows(rows, T)
    by = {}
    for t in tasks:
        by.setdefault(t["row"], []).append(t)
    order = topo_order(rows, deps)
    fin, merged = {}, {}
    for rid in order:                                      # predecessors first (topological order, Kahn 1962)
        start = max([merged.get(d, 0) for d in deps[rid]] or [0])   # a row starts when its predecessors have merged
        ts = by.get(rid, [])
        upto = next((k for k, t in enumerate(ts) if t["name"] == "merge"), None)
        merged[rid] = start + sum(t["dur"] for t in ts[:upto + 1]) if upto is not None else 0   # merged already: holds nothing up (as the engine)
        fin[rid] = start + sum(t["dur"] for t in ts)
    out = {}
    for b, ids in targets.items():
        need, stack = set(), list(ids)
        while stack:
            x = stack.pop()
            if x not in need:
                need.add(x); stack += deps.get(x, [])
        cpm = max([fin[i] for i in ids if i in fin] or [0]) / 60
        load, tgt = {}, set(ids)
        for t in tasks:                                    # a predecessor's work counts only up to its merge
            if t["row"] in need and t["res"] and (t["row"] in tgt or t["i"] <= next((k for k, x in enumerate(by[t["row"]]) if x["name"] == "merge"), -1)):
                k = "queue" if t["res"].startswith("queue:") else t["res"]
                d = demand_of(t["res"], res) if t["res"].startswith("queue:") else 1
                load[k] = load.get(k, 0) + t["dur"] * d
        caps = {k: (SLOTS * res["check_places"] if k == "queue" else capacity(k, res)) for k in load}
        per = {k: round(load[k] / caps[k] / 60, 2) for k in load}
        lim = max(per, key=per.get) if per else None
        out[b] = {"cpm_h": round(cpm, 2), "resource_h": per.get(lim, 0.0), "resource": lim, "per_resource_h": per}
    return out


def engine(rows, T, res, now, targets, time_limit=None):
    """OR-Tools CP-SAT on the RCPSP: every task an interval on its resource (cumulative), the row's tasks in order, a row's
    first task after its dependencies' merges, the approved-unmerged cap as a cumulative of 8 over review-end..merge-end,
    the founder's clicks outside his night blocks, the merge queue's check places as a cumulative of places x 12 slots.
    Objective, one stage per goal (lexicographic): Film 1's finish; then R1's with Film 1's held; then every task as early as
    possible with both held. 8 workers, a fixed seed and a time limit per stage (resources.json engine_seconds): a stage
    that stops at the limit reports FEASIBLE, not OPTIMAL, and the bounds check still holds it."""
    from ortools.sat.python import cp_model
    tasks, deps = model_rows(rows, T)
    H = sum(t["dur"] for t in tasks) + 4 * 24 * 60
    m = cp_model.CpModel()
    for t in tasks:
        t["s"] = m.NewIntVar(0, H, ""); t["e"] = m.NewIntVar(0, H, "")
        t["iv"] = m.NewIntervalVar(t["s"], t["dur"], t["e"], "")
    by = {}
    for t in tasks:
        by.setdefault(t["row"], []).append(t)
    for rid, ts in by.items():
        for a, b in zip(ts, ts[1:]):
            m.Add(b["s"] >= a["e"])
        for d in deps[rid]:
            mg = next((x for x in by.get(d, []) if x["name"] == "merge"), None)
            if mg is not None:                             # a predecessor already merged holds nothing up
                m.Add(ts[0]["s"] >= mg["e"])
    groups = {}
    for t in tasks:
        if t["res"]:
            groups.setdefault(t["res"] if not t["res"].startswith("queue:") else "queue", []).append(t)
    for k, ts in groups.items():
        if k == "queue":
            m.AddCumulative([t["iv"] for t in ts], [demand_of(t["res"], res) for t in ts], SLOTS * res["check_places"])
        elif k == "founder":
            nb = night_blocks(now, H, res)
            ivs = [t["iv"] for t in ts] + [m.NewFixedSizeIntervalVar(s, e - s, "") for s, e in nb]
            m.AddCumulative(ivs, [1] * len(ts) + [4] * len(nb), 4)
        else:
            m.AddCumulative([t["iv"] for t in ts], [1] * len(ts), capacity(k, res))
    cap_iv = []
    rowstage = {r["id"]: r["stage"] for r in rows}
    for rid, ts in by.items():
        mg = next((x for x in ts if x["name"] == "merge"), None)
        if mg is None:
            continue                                       # merged already: not approved-unmerged
        rv = next((x for x in ts if x["name"] == "review"), None)
        st = rv["e"] if rv else (0 if rowstage[rid] in ("ci_queue", "founder_gate") else None)
        if st is None:
            continue
        sv = st if not isinstance(st, int) else m.NewConstant(st)
        size = m.NewIntVar(0, H, "")
        cap_iv.append(m.NewIntervalVar(sv, size, mg["e"], ""))
    if cap_iv:                                             # already over the cap now: no new approval until it drains below today's count
        pre = sum(1 for r in rows if r["stage"] in ("ci_queue", "founder_gate"))
        m.AddCumulative(cap_iv, [1] * len(cap_iv), max(res["approved_unmerged_cap"], pre))
    ends = {}
    for b, ids in targets.items():
        ends[b] = m.NewIntVar(0, H, "")
        m.AddMaxEquality(ends[b], [by[i][-1]["e"] for i in ids if i in by] or [m.NewConstant(0)])
    secs = time_limit or res.get("engine_seconds", 20)
    def solve(objective, hint=None):
        m.ClearObjective(); m.Minimize(objective)
        if hint:
            m.ClearHints()
            for t in tasks:
                m.AddHint(t["s"], hint[id(t)])
        sv = cp_model.CpSolver()
        sv.parameters.max_time_in_seconds = secs
        sv.parameters.num_workers = 8
        sv.parameters.random_seed = 7
        st = sv.Solve(m)
        if st not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            raise RuntimeError(f"CP-SAT found no schedule ({sv.StatusName(st)})")
        return sv, st
    # lexicographic, one stage per goal: Film 1's finish, then R1's (Film 1 held), then every task early (both held)
    status = []
    sv, st = solve(ends["film1"]); status.append(sv.StatusName(st))
    m.Add(ends["film1"] <= sv.Value(ends["film1"]))
    hint = {id(t): sv.Value(t["s"]) for t in tasks}
    sv, st = solve(ends["r1"], hint); status.append(sv.StatusName(st))
    m.Add(ends["r1"] <= sv.Value(ends["r1"]))
    hint = {id(t): sv.Value(t["s"]) for t in tasks}
    sv, st = solve(sum(t["e"] for t in tasks), hint); status.append(sv.StatusName(st))
    status = "/".join(status)
    for t in tasks:
        t["start"], t["end"] = sv.Value(t["s"]), sv.Value(t["e"])
    return tasks, deps, status


def explain_chain(tasks, deps, target_ids):
    """The chain behind a finish: from the target's last task, step back to what it waited for: its own previous task,
    a dependency's merge, or a task on the same resource that ended when it started. -> (end_h, chain)."""
    by = {}
    for t in tasks:
        by.setdefault(t["row"], []).append(t)
    lasts = [by[i][-1] for i in target_ids if i in by]
    if not lasts:
        return 0.0, []
    cur, chain, seen = max(lasts, key=lambda t: t["end"]), [], set()
    while cur is not None and id(cur) not in seen:
        seen.add(id(cur))
        why = "starts now"
        nxt = None
        own = by[cur["row"]][cur["i"] - 1] if cur["i"] > 0 else None
        if own is not None and own["end"] == cur["start"]:
            nxt, why = own, "after its own previous step"
        if nxt is None and cur["i"] == 0:
            for d in deps[cur["row"]]:
                mg = next((x for x in by.get(d, []) if x["name"] == "merge"), None)
                if mg is not None and mg["end"] == cur["start"]:
                    nxt, why = mg, f"after {d} merges (shared file or contract)"
                    break
        if nxt is None and cur["res"] and cur["start"] > 0:
            k = cur["res"] if not cur["res"].startswith("queue:") else "queue:"
            same = [x for x in tasks if x is not cur and x["res"] and x["res"].startswith(k) and x["end"] == cur["start"]]
            if same:
                nxt, why = same[0], f"waits for a free {cur['res']} (limiting resource)"
        if nxt is None and cur["start"] > 0:
            why = "waits for its predecessor or the founder's click hours"
            nxt = own
        chain.append({"row": cur["row"], "task": cur["name"], "start": round(cur["start"] / 60, 2), "end": round(cur["end"] / 60, 2),
                      "res": cur["res"], "why": why, "p50": cur["p50"], "p90": cur["p90"]})
        cur = nxt
    return max(lasts, key=lambda t: t["end"])["end"] / 60, list(reversed(chain))


def run_schedule(rows, T, res, now, targets, time_limit=None):
    tasks, deps, status = engine(rows, T, res, now, targets, time_limit)
    bd = bounds(rows, T, res, targets)
    out = {}
    for b, ids in targets.items():
        end, chain = explain_chain(tasks, deps, ids)
        buf = ssq_buffer(chain)
        ok = round(end, 2) + ROUND_TOL >= max(bd[b]["cpm_h"], bd[b]["resource_h"])   # both sides rounded to 0.01 h
        out[b] = {"p50_h": round(end, 2), "buffer_h": round(buf, 2), "chain": chain, "bounds": bd[b], "engine_status": status,
                  "bounds_ok": ok, "p50": (now + timedelta(hours=end)).isoformat(), "p90": (now + timedelta(hours=end + buf)).isoformat()}
    return tasks, out


# ---------- losses (measured, beside the plan, never in it) ----------
def losses(f, std):
    since, h = iso(f["since"]), std["hours"]
    done = [r for r in f["runs"] if r.get("conclusion") in ("success", "failure") and r.get("run_started_at") and iso(r["updated_at"]) >= since]
    dur = lambda r: (iso(r["updated_at"]) - iso(r["run_started_at"])).total_seconds() / 60
    batches = sorted([r for r in done if str(r["head_branch"]).startswith("mergify/")], key=lambda r: r["updated_at"])
    red_min, red_ids, iso_fail, i = 0.0, [], [], 0
    while i < len(batches):
        if batches[i]["conclusion"] != "failure":
            i += 1; continue
        j = i
        while j < len(batches) and batches[j]["conclusion"] == "failure":
            j += 1
        if j - i >= 2:                                    # main red: two or more failed batches in a row
            end = iso(batches[j]["updated_at"]) if j < len(batches) else iso(f["now"])
            red_min += (end - iso(batches[i]["updated_at"])).total_seconds() / 60
            red_ids += [batches[k]["id"] for k in range(i, j)]
        else:
            iso_fail.append(batches[i]["id"])
        i = j
    ok_b = [r for r in batches if r["conclusion"] == "success"]
    slow_b = sum(max(0.0, dur(r) - h["batch"] * 60) for r in ok_b)
    pr_runs = [r for r in done if not str(r["head_branch"]).startswith("mergify/") and r["conclusion"] == "success" and dur(r) > 20]
    slow_pr = sum(max(0.0, dur(r) - h["pr_checks"] * 60) for r in pr_runs)
    resets = sum(max(0, len(v) - 1) for v in f.get("approves", {}).values())
    return {"window_min": round(max(1.0, (iso(f["now"]) - since).total_seconds() / 60)),
            "availability": {"min": round(red_min), "cause": f"main red: {len(red_ids)} failed batches in runs of 2+",
                             "owner": "the Lead (stop the line: revert after 30 min red)", "evidence": red_ids[:12]},
            "performance": {"min": round(slow_b + slow_pr), "cause": f"green batches over {h['batch']*60:.0f} min: {slow_b:.0f} min ({len(ok_b)}); "
                            f"PR checks over {h['pr_checks']*60:.0f} min: {slow_pr:.0f} min ({len(pr_runs)})", "owner": "pipeline (the Lead)"},
            "quality": {"min": round(len(iso_fail) * h["batch"] * 60 + resets * h["rereview"] * 60),
                        "cause": f"{len(iso_fail)} isolated failed batches; {resets} Approve resets",
                        "owner": "the lane whose PR failed; the reviewer for resets", "evidence": iso_fail[:12]}}


# ---------- compute ----------
LEVERS = [("build_lanes", 2, "+2 build lanes", "two more cloud sessions (weekly plan), US$0 paid", "more PRs waiting for review and the queue; the cap of 8 holds them"),
          ("reviewer_lanes", 2, "+2 reviewer lanes", "two more fresh reviewer sessions (weekly plan), US$0 paid", "none while each reviewer stays fresh (REVIEW.md §6)"),
          ("check_places", 1, "+1 check place (max_parallel_checks 3)", "needs more runner jobs: 3 x 60 + 56 > the 180 cap (P-1104); larger runners are paid per minute (founder's question)", "a failed batch throws away more stacked work"),
          ("qa_lanes", 1, "+1 qa retest lane", "one more cloud session (weekly plan), US$0 paid", "none: retests read only"),
          ("founder_24h", 0, "founder clicks at any hour", "the founder's night hours", "none")]


def compute(f, std, meas, res, manual=None, prev=None, baseline=None, levers=True):
    now = iso(f["now"])
    T = task_times(std, meas)
    rows, awaiting = build_plan(f, manual)
    for r in rows:
        if r["stage"] == "to_shape" and r.get("type") in ("product", "test") and not r.get("size"):
            r["size_assumed"] = "M"                        # unshaped: planned as M until shaped (the table says so)
    pick = lambda bars: [r["id"] for r in rows if r["bar"] in bars]
    targets = {"flight": [r["id"] for r in rows if r["stage"] in INFLIGHT], "film1": pick(("film1",)),
               "r1": pick(("film1", "r1")), "after": pick(("film1", "r1", "after"))}
    R, dates = run_schedule(rows, T, res, now, targets)
    title = {r["id"]: r["title"] for r in rows}
    rs = {}
    for t in R:
        rs.setdefault(t["row"], []).append(t)
    for d in dates.values():
        d["p50_ist"], d["p90_ist"] = ist(iso(d["p50"])), ist(iso(d["p90"]))
    starts = sorted([{"at": ist(now + timedelta(minutes=t["start"])), "h": round(t["start"] / 60, 2), "lane": t["res"], "row": t["row"], "task": t["name"],
                      "title": title[t["row"]][:60]} for t in R if t["name"] in ("shape", "build", "review", "retest")], key=lambda s: (s["h"], s["row"]))
    use = {}
    rtype = {r["id"]: r["type"] for r in rows}
    for t in R:
        k = t["res"] or "GitHub runners (PR checks)"
        use.setdefault(k, {}); use[k][rtype[t["row"]]] = round(use[k].get(rtype[t["row"]], 0) + t["dur"] / 60, 1)
    lever_rows = []
    if levers:
        for key, add, name, cost, risk in LEVERS:
            r2 = json.loads(json.dumps(res))
            if key == "founder_24h":
                r2["founder_hours_ist"] = [0, 24]
            else:
                r2[key] = res[key] + add
            _, d2 = run_schedule(rows, T, r2, now, {"film1": targets["film1"], "r1": targets["r1"]}, time_limit=res.get("lever_seconds", 10))
            lever_rows.append({"lever": name, "film1_sooner_h": round(dates["film1"]["p50_h"] - d2["film1"]["p50_h"], 1),
                               "r1_sooner_h": round(dates["r1"]["p50_h"] - d2["r1"]["p50_h"], 1), "cost": cost, "quality_risk": risk})
    stamp = now.astimezone(timezone.utc)
    out = {"id": "F-" + stamp.strftime("%Y%m%dT%H%MZ"), "generated_at": stamp.isoformat(),
           "method": "ESTIMATION.md: reference classes, CPM with resource-constrained scheduling, Critical Chain (replaces P-1110 (4))",
           "sources": f.get("sources", {}), "resources": res,
           "task_times": {k: {kk: v[kk] for kk in ("p50", "p90", "basis", "n", "ids")} for k, v in T.items()},
           "inventory": {s: sum(1 for r in rows if r["stage"] == s) for s in STAGES} | {
               "merged_awaiting_qa_rows": len(awaiting), "proven_works": f"{f['works'][0]}/{f['works'][1]}", "bugs_open": len(f["bugs_open"]),
               "by_type": {t: sum(1 for r in rows if r["type"] == t and r["stage"] != "merged") for t in ST.TYPES}},
           "plan_problems": plan_problems(rows) + coverage_problems(f, rows), "merged_awaiting_qa": awaiting,
           "dates": {b: {k: v for k, v in d.items() if k != "chain"} for b, d in dates.items()},
           "critical_chain": {b: [{k: c[k] for k in ("row", "task", "start", "end", "res", "why")} for c in dates[b]["chain"]] for b in ("film1", "r1")},
           "engine": {"name": "OR-Tools CP-SAT (RCPSP)", "status": dates["film1"]["engine_status"],
                      "bounds": {b: d["bounds"] for b, d in dates.items()}, "bounds_ok": all(d["bounds_ok"] for d in dates.values())},
           "lane_starts": starts[:60], "resource_use_h": use, "levers": lever_rows,
           "rows": [{k: r.get(k) for k in ("id", "title", "type", "stage", "bar", "size", "size_assumed", "pr", "qa_rows", "depends_on")} |
                    {"files": len(r["files"]), "start": ist(now + timedelta(minutes=rs[r["id"]][0]["start"])) if rs.get(r["id"]) else None,
                     "end": ist(now + timedelta(minutes=rs[r["id"]][-1]["end"])) if rs.get(r["id"]) else None} for r in rows],
           "losses": losses(f, std)}
    out["date_list"] = sorted({d[k] for d in out["dates"].values() for k in ("p50_ist", "p90_ist")})
    out["buffer_status"] = {}
    for b in ("film1", "r1"):
        d = dates[b]
        if baseline and b in baseline.get("bars", {}):
            bl = baseline["bars"][b]
            consumed = max(0.0, (iso(d["p50"]) - iso(bl["p50"])).total_seconds() / 3600) / max(0.1, bl["buffer_h"])
            complete = max(0.0, min(1.0, 1 - sum(c["p50"] for c in d["chain"]) / max(0.1, bl["chain_work_h"])))
            out["buffer_status"][b] = {"consumed": round(consumed, 2), "complete": round(complete, 2), "zone": fever(consumed, complete), "baseline": baseline["id"]}
        else:
            out["buffer_status"][b] = {"consumed": 0.0, "complete": 0.0, "zone": "green", "baseline": "this run (the first)"}
    out["_baseline"] = {"id": out["id"], "bars": {b: {"p50": dates[b]["p50"], "buffer_h": dates[b]["buffer_h"],
                                                      "chain_work_h": round(sum(c["p50"] for c in dates[b]["chain"]), 2)} for b in ("film1", "r1")}}
    if prev:
        loss = out["losses"]
        slip = round((iso(out["dates"]["film1"]["p50"]) - iso(prev["dates"]["film1"]["p50"])).total_seconds() / 60)
        named = max(("availability", "performance", "quality"), key=lambda k: loss[k]["min"])
        grew = sum(out["inventory"][s] for s in STAGES) - sum(prev.get("inventory", {}).get(s, 0) for s in STAGES)
        why = "on plan or ahead" if slip <= 0 else (
            f"{named}: {loss[named]['cause']} ({loss[named]['min']} min; owner {loss[named]['owner']})" if loss[named]["min"] > 0 else
            (f"scope added: +{grew} rows (not a loss; the Lead names the source)" if grew > 0 else "unattributed (the Lead investigates)"))
        out["vs_actual"] = {"previous_id": prev["id"], "film1_p50_before": prev["dates"]["film1"]["p50_ist"],
                            "film1_p50_now": out["dates"]["film1"]["p50_ist"], "slip_min": slip, "attributed_to": why}
    return out, rows


def table(fc):
    i, L = fc["inventory"], fc["losses"]
    o = [f"Forecast {fc['id']} ({ist(iso(fc['generated_at']))}) - ESTIMATION.md (reference classes, CPM, Critical Chain)",
         f"inventory: to shape {i['to_shape']} · ready {i['ready']} · building {i['building']} · in review {i['in_review']} · founder gate {i['founder_gate']}"
         f" · CI/queue {i['ci_queue']} · merged awaiting qa {i['merged_awaiting_qa_rows']} rows · proven {i['proven_works']} · bugs open {i['bugs_open']}",
         "rows by type: " + ", ".join(f"{k} {v}" for k, v in i["by_type"].items()),
         "| Chain | P50 (medians) | Buffer (SSQ) | P90 = P50 + buffer | Buffer zone |", "|---|---|---|---|---|"]
    for b, d in fc["dates"].items():
        z = fc["buffer_status"].get(b)
        o.append(f"| {b} | {d['p50_ist']} | {d['buffer_h']} h | {d['p90_ist']} | " +
                 (f"{z['zone']} ({z['consumed']:.0%} used, {z['complete']:.0%} done)" if z else "-") + " |")
    for b in ("film1", "r1"):
        ch = fc["critical_chain"][b]
        lim = {}
        for c in ch:
            if c["why"].startswith("waits for a free"):
                lim[c["res"]] = lim.get(c["res"], 0) + 1
        o.append(f"critical chain to {b} ({len(ch)} tasks; limiting resource: {max(lim, key=lim.get) if lim else 'none, the dependency chain'}): "
                 + " -> ".join(f"{c['row']}:{c['task']}" for c in ch[-14:]))
    for b in ("film1", "r1"):
        bd = fc["dates"][b]["bounds"]
        o.append(f"bounds for {b}: engine {fc['dates'][b]['p50_h']} h >= CPM {bd['cpm_h']} h and >= resource bound {bd['resource_h']} h ({bd['resource']}): "
                 + ("PASS" if fc["dates"][b]["bounds_ok"] else "FAIL"))
    o.append("next starts: " + "; ".join(f"{s['at'][4:-4]} {s['lane']} {s['row']} {s['task']}" for s in fc["lane_starts"] if s["task"] in ("build", "shape", "retest"))[:600])
    o.append("levers (hours sooner, Film 1 / R1): " + "; ".join(f"{l['lever']} {l['film1_sooner_h']}/{l['r1_sooner_h']}" for l in fc["levers"]))
    o.append(f"losses over {L['window_min']} min (beside the plan, never in it): availability {L['availability']['min']} min ({L['availability']['cause']})"
             f" · performance {L['performance']['min']} min · quality {L['quality']['min']} min ({L['quality']['cause']})")
    v = fc.get("vs_actual")
    o.append(f"vs actual: Film 1 P50 {v['film1_p50_before']} -> {v['film1_p50_now']}, slip {v['slip_min']} min = {v['attributed_to']}" if v else "vs actual: first forecast")
    o += fc["plan_problems"][:10]
    o.append(f"Cite as forecast:{fc['id']}")
    return "\n".join(o)


# ---------- 4. the check ----------
# Each date in an added line is read on its own (review rounds 1-2, #7742):
#   * a date before the day the check runs (IST) is a record ("merged 17 Dec", "was due 16 Nov"): never a forecast;
#   * a date written after a decision row that DECISIONS.md holds (P-1107 …, "target", "agreed", "decided" with a P-row
#     in the line) is the founder's decided target: not a forecast (it is his date, not ours);
#   * any other date is a forecast date when the line has a forecast word (P50, P90, forecast, ETA, due, target, …), or,
#     for a date after today, names Film 1, R1, a release, a milestone or "by".
# A line with a forecast date needs forecast:<latest id>, and every forecast date must be one of that forecast's own
# dates: the same month and day, the same weekday and time when it gives them, the date of the bar written before it.
FORECAST_WORDS = re.compile(r"\bP50\b|\bP90\b|forecast|\bETA\b|\best\.|plan date|\bexpected\b|\blands?\b|done by|\bclos(e|es) by"
                            r"|\bdue\b|\btargets?\b|\bdeadline\b|\bfinish(es)?\b|\bready by\b|\bships?\b", re.I)
SOFT = re.compile(r"\bby\b|\bFilm ?\d\b|\bR1\b(?![.\d])|\brelease\b|\bmilestone\b", re.I)
MARKS = re.compile(r"(?P<f>\bP50\b|\bP90\b|forecast|\bETA\b|\bexpected\b|\blands?\b)|(?P<d>\bP-\d{2,5}\b|\btarget\b|\bagreed\b|\bdecided\b)", re.I)
PROW = re.compile(r"\bP-(\d{2,5})\b")
BAR_NAMES = {"film1": re.compile(r"\bFilm ?1\b|\bfilm1\b", re.I), "r1": re.compile(r"\bR1\b(?![.\d])")}
MON = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec"
WD = "Mon|Tue|Wed|Thu|Fri|Sat|Sun"
STAMP = re.compile(rf"(?:\b(?P<wd>{WD})\w*,? )?\b(?P<d>\d{{1,2}}) (?P<mon>{MON})\w*\b(?:,? (?P<y>20\d\d)\b)?(?:,? (?P<t>\d{{1,2}}:\d\d))?"
                   rf"|\b(?P<wd2>{WD})\w* (?P<d2>\d{{1,2}})\b(?:,? (?P<t2>\d{{1,2}}:\d\d))?"
                   rf"|\b(?P<y3>20\d\d)-(?P<m3>\d\d)-(?P<d3>\d\d)(?:[T ](?P<t3>\d\d:\d\d))?")
MONTHS = MON.split("|")


def stamp_spans(s):
    """Every date in s as ((month 1-12 or None, day, weekday or None, 'HH:MM' or None, year or None), its position)."""
    out = []
    for m in STAMP.finditer(s):
        if m.group("d"):
            c = (MONTHS.index(m.group("mon")) + 1, int(m.group("d")), m.group("wd"), m.group("t"), m.group("y"))
        elif m.group("d2"):
            c = (None, int(m.group("d2")), m.group("wd2"), m.group("t2"), None)
        else:
            c = (int(m.group("m3")), int(m.group("d3")), None, m.group("t3"), m.group("y3"))
        out.append(((c[0], c[1], c[2], c[3].zfill(5) if c[3] else None, int(c[4]) if c[4] else None), m.start()))
    return out


def stamps(s):
    return [c for c, _ in stamp_spans(s)]


def days_in(s):
    return {x[1] for x in stamps(s)}


def matches(c, a):
    """Date c as written agrees with forecast date a in every part it gives (a year only when both give one)."""
    return (c[1] == a[1] and c[0] in (None, a[0]) and c[2] in (None, a[2]) and c[3] in (None, a[3])
            and (None in (c[4], a[4]) or c[4] == a[4]))


def day_cmp(c, ref):
    """-1, 0 or 1: date c is before, on or after ref's day, read in IST (a month left out is ref's month)."""
    ref = ref.astimezone(timezone(timedelta(hours=5, minutes=30)))
    mo = c[0] or ref.month
    y = c[4] if len(c) > 4 and c[4] else ref.year + (1 if mo < ref.month - 6 else 0) - (1 if mo > ref.month + 6 else 0)
    a, b = (y, mo, c[1]), (ref.year, ref.month, ref.day)
    return (a > b) - (a < b)


def decision_ids():
    """The row numbers DECISIONS.md holds (its "| P-NNNN |" rows)."""
    try:
        with open(os.path.join(PH, "DECISIONS.md"), encoding="utf-8") as h:
            return {m.group(1) for l in h for m in [re.match(r"\| P-(\d{2,5}) \|", l)] if m}
    except OSError:
        return set()


def verify_lines(added, fc, ref_time, decided=None):
    decided = decision_ids() if decided is None else decided
    fails, any_fc = [], False
    allowed = {b: [s for k in ("p50_ist", "p90_ist") if d.get(k) for s in stamps(d[k])] for b, d in (fc.get("dates") or {}).items()}
    every = [s for v in allowed.values() for s in v] or [s for d in fc.get("date_list", []) for s in stamps(d)]
    ref = ref_time or datetime.now(timezone.utc)
    for path, line in added:
        register = path.endswith("completion-register.csv")
        text = (next(csv.reader([line]), []) + [""] * 10)[9] if register else line
        spans = stamp_spans(text)
        if not spans:
            continue
        strong = register or bool(FORECAST_WORDS.search(line))
        soft = bool(SOFT.search(line))
        known = any(n in decided for n in PROW.findall(line))
        marks = [(m.start(), "f" if m.group("f") else "d") for m in MARKS.finditer(text)]
        named = [b for b, rx in BAR_NAMES.items() if rx.search(text) and b in allowed]
        bars = sorted((m.start(), b) for b in named for m in BAR_NAMES[b].finditer(text))
        fdates = []
        for c, at in spans:
            kind = ([k for pos, k in marks if pos <= at][-1:] or [None])[0]
            when = day_cmp(c, ref)
            if (kind == "d" and known) or when < 0:
                continue                                     # the founder's decided date, or a record of the past
            if strong or (soft and when > 0):
                fdates.append((c, at))
        if not fdates:
            continue
        any_fc = True
        m, short = re.search(r"forecast:(F-\d{8}T\d{4}Z)", line), line.strip()[:110]
        wrong = []
        for c, at in fdates:
            near = [b for pos, b in bars if pos <= at][-1:] or named   # the bar named last before the date, else any named
            ok = [x for b in near for x in allowed[b]] if near else every
            if not any(matches(c, x) for x in ok):
                wrong.append(c)
        if not m:
            fails.append(f"FAIL hand-typed forecast (no forecast:<id>): {path}: {short}")
        elif m.group(1) != fc.get("id"):
            fails.append(f"FAIL cites {m.group(1)}, the latest is {fc.get('id')}: {path}: {short}")
        elif wrong:
            fails.append(f"FAIL date(s) {wrong} not in {fc['id']}{' for ' + '/'.join(named) if named else ''}: {path}: {short}")
    if any_fc and fc.get("generated_at"):
        age = (ref - iso(fc["generated_at"])).total_seconds() / 3600
        if age > MAX_AGE_H:
            fails.append(f"FAIL forecast.json {fc.get('id')} is {age:.1f} h old (over {MAX_AGE_H:.0f} h): run tools/forecast.py and commit it")
    return fails, any_fc


def bound_problems(fc):
    """The engine's finish must be at or after both textbook bounds (CPM longest path; work / capacity per resource)."""
    bad = []
    for b, d in (fc.get("dates") or {}).items():
        bd = d.get("bounds") or {}
        if not bd:
            continue
        floor = max(bd.get("cpm_h", 0), bd.get("resource_h", 0))
        if d.get("p50_h", 0) + ROUND_TOL < floor:
            bad.append(f"FAIL engine finish for {b} is {d['p50_h']} h, under its bound {floor} h (CPM {bd.get('cpm_h')} h, "
                       f"resource {bd.get('resource')} {bd.get('resource_h')} h): the schedule is wrong, do not quote it")
    return bad


def recomputed_problems(fc, plan, T, res):
    """The bounds are recomputed from the committed plan.json and standards (no engine, no network), so a hand-edited
    forecast.json (a lowered finish or bound) fails; plan.json must be the one this forecast wrote."""
    rows = plan.get("rows", [])
    if not fc.get("dates") or not rows:
        return []
    if plan.get("generated_by") != fc.get("id"):
        return [f"FAIL plan.json was written by {plan.get('generated_by')}, forecast.json is {fc.get('id')}: commit both from one run"]
    pick = lambda bars: [r["id"] for r in rows if r.get("bar") in bars]
    try:
        bd = bounds(rows, T, res, {"film1": pick(("film1",)), "r1": pick(("film1", "r1"))})
    except (ValueError, KeyError) as e:
        return [f"FAIL bounds cannot be recomputed from plan.json: {e}"]
    bad = []
    for b, x in bd.items():
        d = fc["dates"].get(b, {})
        got = d.get("bounds") or {}
        if abs(got.get("cpm_h", -1) - x["cpm_h"]) > 0.011 or abs(got.get("resource_h", -1) - x["resource_h"]) > 0.011:
            bad.append(f"FAIL forecast.json's bounds for {b} (CPM {got.get('cpm_h')} h, resource {got.get('resource_h')} h) are not "
                       f"plan.json's (CPM {x['cpm_h']} h, resource {x['resource_h']} h): edited by hand? run tools/forecast.py")
        elif d.get("p50_h", 0) + ROUND_TOL < max(x["cpm_h"], x["resource_h"]):
            bad.append(f"FAIL forecast.json's finish for {b}, {d.get('p50_h')} h, is under plan.json's bound {max(x['cpm_h'], x['resource_h'])} h")
    return bad


def founder_facing(path):
    return path in FOUNDER_FILES or (path.startswith(FOUNDER_DIRS) and path.endswith(".md"))


def verify(base, now, added=None, fc=None, plan=None, T=None, res=None):
    """Exit 1 on any FAIL. added/fc/plan are read from git and state/ unless given (the self-test gives them)."""
    if added is None:
        added = founder_lines(base)
        if added is None:
            return 1
    fc = jload("forecast.json", {}) if fc is None else fc
    plan = jload("plan.json", {"rows": []}) if plan is None else plan
    head_t = git("log", "-1", "--format=%cI", "HEAD").stdout.strip()
    fails, any_fc = verify_lines(added, fc, now or (iso(head_t) if head_t else datetime.now(timezone.utc)))
    if any_fc and not fc:
        fails.append("FAIL a founder-facing forecast line was added but state/forecast.json is missing")
    fails += plan_problems(plan.get("rows", []))
    if plan.get("rows") and "clustered_open" not in plan:
        fails.append("FAIL plan.json has no clustered_open list (not written by tools/forecast.py's plan_doc): run tools/forecast.py")
    fails += coverage_of(plan.get("clustered_open", []), plan.get("rows", []))   # recomputed from plan.json itself
    fails += bound_problems(fc)
    T = task_times(jload("standards.json"), jload("standards-measured.json")) if T is None else T
    fails += recomputed_problems(fc, plan, T, jload("resources.json") if res is None else res)
    for x in fails:
        print(x)
    print(f"forecast check: {len(added)} added founder-facing lines, {len(plan.get('rows', []))} plan rows read, "
          f"{'FAIL' if fails else 'PASS'} (latest {fc.get('id', 'none')})")
    return 1 if fails else 0


def founder_lines(base):
    diff = git("diff", "-U0", "--no-color", f"{base}...HEAD", "--", *FOUNDER_FILES, *FOUNDER_DIRS)
    if diff.returncode != 0:
        diff = git("diff", "-U0", "--no-color", base, "HEAD", "--", *FOUNDER_FILES, *FOUNDER_DIRS)
        if diff.returncode != 0:
            print(f"FAIL forecast check: git diff against {base} failed: {diff.stderr.strip()[:120]}"); return None
    added, path = [], None
    for l in diff.stdout.splitlines():
        if l.startswith("+++ "):
            path = l[6:] if l.startswith("+++ b/") else None
        elif l.startswith("+") and path and founder_facing(path):
            added.append((path, l[1:]))
    return added


# ---------- self-test ----------
def self_test():
    std, bad = json.load(open(os.path.join(STATE, "standards.json"))), 0
    def ck(name, c):
        nonlocal bad
        print(("PASS " if c else "FAIL ") + name); bad += 0 if c else 1
    est = open(os.path.join(PH, "ESTIMATION.md"), encoding="utf-8").read()
    for k in ("build:S", "build:M", "build:L", "review:S", "checks:S", "batch:product", "rereview", "founder_click", "retest_row"):
        ck(f"ESTIMATION.md's class table names `{k}`", f"`{k}`" in est)
    now = datetime(2026, 12, 18, 4, 30, tzinfo=timezone.utc)       # 10:00 IST: inside the founder's window
    t = lambda m: (now - timedelta(minutes=m)).isoformat()
    meas = {"classes": {"S": {"build": {"median": 2.0, "p90": 4.0, "n": 9, "basis": "measured", "ids": ["#1"]},
                              "review": {"median": 1.0, "p90": 2.0, "n": 9, "basis": "measured"}, "checks": {"median": 0.5, "p90": 0.75, "n": 9, "basis": "measured"}},
                        "M": {"build": {"median": 3.0, "p90": 6.0, "n": 3, "basis": "measured, n<5"}}},
            "types": {}, "measures": {"batch": {"median": 1.0, "p90": 1.5, "n": 40, "basis": "measured"}}}
    T = task_times(std, meas)
    ck("a measured class uses its median (S build 2 h, n 9)", T["build:S"]["p50"] == 2.0 and T["build:S"]["basis"] == "measured")
    ck("n<5 is kept and labelled", T["build:M"]["basis"] == "measured, n<5" and T["build:M"]["p50"] == 3.0)
    ck("no healthy sample: the approved proposal, labelled", T["build:L"]["p50"] == 6.0 and T["build:L"]["basis"].startswith("proposed"))
    A, W = STUDIO + "/web/src/", STUDIO + "/contracts/"
    f = {"now": now.isoformat(), "since": t(1440), "bugs_open": [1, 2, 3, 4, 5], "works": [110, 110],
         "clusters": {"A": {"name": "frame", "rows": [1, 2], "one_pr": True, "files": [], "paths": [A + "frame.tsx"]},
                      "B": {"name": "cases", "rows": [3], "one_pr": True, "files": [], "paths": [A + "cases.tsx"]},
                      "C": {"name": "uses", "rows": [5], "one_pr": True, "files": [], "paths": [A + "list.tsx"]}},
         "bar": {"film1": ["A", "B"], "r1": ["C"], "after": []},
         "open_prs": [{"number": 10, "title": "screens: shell", "draft": True, "head": "claude/x", "labels": [], "body": "QA-4",
                       "created_at": t(60), "updated_at": t(5), "files": [{"filename": A + "frame.tsx", "status": "modified"}, {"filename": W + "case.ts", "status": "modified"}]},
                      {"number": 11, "title": "pipeline: queue", "draft": False, "head": "claude/p", "labels": ["review: approved"], "body": "",
                       "created_at": t(60), "updated_at": t(5), "files": [{"filename": ".github/workflows/ci.yml", "status": "modified"}]},
                      {"number": 12, "title": "records: rows", "draft": False, "head": "lead/r", "labels": ["review: approved"], "body": "",
                       "created_at": t(60), "updated_at": t(5), "files": [{"filename": REL + "/DECISIONS.md", "status": "modified"}]}],
         "merged_prs": [], "runs": [], "approves": {}, "imports": {A + "list.tsx": [W + "case.ts"]}}
    res = jload("resources.json")
    fc, rows = compute(f, std, meas, res, levers=False)

    by = {r["id"]: r for r in rows}
    ck("types by files: PR-10 product, PR-11 pipeline, PR-12 records", (by["PR-10"]["type"], by["PR-11"]["type"], by["PR-12"]["type"]) == ("product", "pipeline", "records"))
    ck("stages: PR-10 building, PR-11 founder gate, PR-12 CI/queue", (by["PR-10"]["stage"], by["PR-11"]["stage"], by["PR-12"]["stage"]) == ("building", "founder_gate", "ci_queue"))
    dep = lambda r: [d["id"] for d in by[r]["depends_on"]]
    ck("a shared file chains rows: CL-A after PR-10 (frame.tsx)", dep("CL-A") == ["PR-10"])
    ck("a contract change precedes its importer: CL-C after PR-10 (case.ts)", dep("CL-C") == ["PR-10"] and by["CL-C"]["depends_on"][0]["why"] == "contract")
    ck("independent rows run in parallel: CL-B has no predecessor", dep("CL-B") == [])
    st = {r["id"]: r for r in fc["rows"]}
    ck("CL-B starts now, beside PR-10", st["CL-B"]["start"] == ist(now))
    ch = [c["row"] + ":" + c["task"] for c in fc["critical_chain"]["film1"]]
    ck("the Film 1 critical chain runs through PR-10's merge into CL-A", "PR-10:merge" in ch and ch[-1].startswith("CL-A"))
    d = fc["dates"]["film1"]
    ck("P90 = P50 + one SSQ buffer, no per-task padding", abs((iso(d["p90"]) - iso(d["p50"])).total_seconds() / 3600 - d["buffer_h"]) < 0.02 and d["buffer_h"] > 0)
    ck("non-product work is on the schedule: records and pipeline batches use the check places",
       "records" in fc["resource_use_h"].get("queue:records", {}) and "pipeline" in fc["resource_use_h"].get("queue:pipeline", {}))
    ck("the founder's click is on the pipeline row's path", "pipeline" in fc["resource_use_h"].get("founder", {}))
    for b in ("film1", "r1"):
        bd = fc["dates"][b]["bounds"]
        ck(f"engine finish for {b} >= CPM bound and >= resource bound", fc["dates"][b]["bounds_ok"] and fc["dates"][b]["p50_h"] + 1e-6 >= max(bd["cpm_h"], bd["resource_h"]))
    bad_fc = json.loads(json.dumps(fc)); bad_fc["dates"]["film1"]["p50_h"] = 0.1
    ck("the check fails a finish under its bound", any("under its bound" in x for x in bound_problems(bad_fc)))
    ck("every chain step says why it waited", all(c.get("why") for c in fc["critical_chain"]["film1"]))
    ck("fever chart: 50% used at 20% done is red; 20% used at 50% done is green", fever(0.5, 0.2) == "red" and fever(0.2, 0.5) == "green")
    ck("a ready row without files fails the plan check", any("lacks files" in x for x in plan_problems([{"id": "UI-9", "stage": "ready", "type": "product", "size": "S", "files": [], "depends_on": []}])))
    ck("a ready row without size fails", any("size" in x for x in plan_problems([{"id": "UI-9", "stage": "ready", "type": "product", "files": ["a"], "depends_on": []}])))
    ck("a to-shape row may lack them", plan_problems([{"id": "UI-9", "stage": "to_shape", "type": "product"}]) == [])
    good = f"Film 1 P50 {d['p50_ist']} (forecast:{fc['id']})"
    r = lambda lines, at: verify_lines([("x/reports/r.md", l) for l in lines], fc, at)[0]
    ck("PASS on fresh output quoted with its id", r([good], now + timedelta(minutes=30)) == [])
    ck("FAIL on a hand-typed date", any("hand-typed" in x for x in r(["Film 1 lands Sat 19 Dec 22:30 IST"], now)))
    ck("FAIL on a stale forecast.json (over 2 h)", any("h old" in x for x in r([good], now + timedelta(hours=2, minutes=5))))
    ck("FAIL on an older id", any("latest is" in x for x in r([good.replace(fc["id"], "F-20261201T0000Z")], now)))
    ck("FAIL on a date not in the forecast", any("not in" in x for x in r([f"P50 Tue 29 Dec (forecast:{fc['id']})"], now)))
    ck("a record of the past is not a forecast", r(["merged 17 Dec 15:35 IST"], now) == [])
    ck("FAIL on a register ETA typed by hand", any("hand-typed" in x for x in verify_lines(
        [("p/design/completion-register.csv", 'CR-9,"x",R1.1,t,qa,Open,,,d,Sat 19 Dec,,,yes,')], fc, now)[0]))
    # review round 1 (#7742): whole dates per bar, wider trigger words, hand-computed bounds, exact ties, cycles
    p50 = d["p50_ist"]; hhmm = p50.split()[3]; other = "08:00" if hhmm != "08:00" else "09:00"
    ck("FAIL on the right day at the wrong time", any("for film1" in x for x in r([f"Film 1 P50 {p50.replace(hhmm, other)} (forecast:{fc['id']})"], now)))
    ck("FAIL on the right day in the wrong month", any("not in" in x for x in r([f"Film 1 lands {p50.split()[1]} Jan (forecast:{fc['id']})"], now)))
    r1d = {fc["dates"]["r1"]["p50_ist"], fc["dates"]["r1"]["p90_ist"]}
    ck("FAIL on Film 1's date quoted for R1", p50 not in r1d and any("for r1" in x for x in r([f"R1 P50 {p50} (forecast:{fc['id']})"], now)))
    if p50 not in r1d:
        both = f"Film 1 P50 {p50}; R1 P50 {fc['dates']['r1']['p50_ist']} (forecast:{fc['id']})"
        swap = f"Film 1 P50 {fc['dates']['r1']['p50_ist']}; R1 P50 {p50} (forecast:{fc['id']})"
        ck("a line naming both bars: right dates PASS, swapped dates FAIL", r([both], now + timedelta(minutes=30)) == [] and any("for film1" in x for x in r([swap], now)))
    ck("PASS on the day alone when it is the bar's day", r([f"Film 1 P50 {' '.join(p50.split()[:3])} (forecast:{fc['id']})"], now + timedelta(minutes=30)) == [])
    for typed in ("Film 1 due Sat 19 Dec 22:30 IST", "Film 1 by Sat 19 Dec", "R1 bar target: Tue 22 Dec", "the release ships 23 Dec"):
        ck(f"FAIL on hand-typed '{typed}'", any("hand-typed" in x for x in r([typed], now)))
    ck("a decision dated today naming Film 1 is a record, not a forecast", r(["Film 1 scope decided 18 Dec 10:1x IST"], now) == [])
    Th = {k: {"p50": v, "p90": v} for k, v in (("build:S", 2.0), ("checks:S", 0.5), ("review:S", 1.0), ("batch:product", 1.0), ("retest_row", 1.0))}
    mk = lambda i, q, dep: {"id": i, "type": "product", "stage": "ready", "size": "S", "bar": "film1", "qa_rows": q, "files": [i + ".tsx"], "depends_on": [{"id": x, "why": "file"} for x in dep]}
    hr = {"build_lanes": 10, "reviewer_lanes": 4, "qa_lanes": 1, "lead_lanes": 1, "check_places": 2, "batch_size": {"product": 4, "pipeline": 4, "records": 6}}
    hb = bounds([mk("A", [1, 2], []), mk("B", [3], ["A"]), mk("C", [4], [])], Th, hr, {"film1": ["B"], "r1": ["A", "B", "C"]})
    # by hand: A merges at 2+0.5+1+1 = 4.5 h; B then runs 4.5 h to merge and 1 h of retest: CPM 10.0 h. qa holds one lane:
    # Film 1 needs B's 1 h of retest (A's retest is after its merge, not on B's path); R1 needs 2+1+1 = 4 h.
    ck("hand-computed bounds: Film 1 CPM 10.0 h, qa 1.0 h; R1 CPM 10.0 h, qa 4.0 h",
       (hb["film1"]["cpm_h"], hb["film1"]["resource"], hb["film1"]["resource_h"], hb["r1"]["cpm_h"], hb["r1"]["resource"], hb["r1"]["resource_h"])
       == (10.0, "qa", 1.0, 10.0, "qa", 4.0))
    hb2 = bounds([mk("A", [1], ["B"]), mk("B", [2], [])], Th, hr, {"film1": ["A"]})
    ck("a dependency on a later-ranked row still counts in CPM (B 4.5 h to merge, then A 5.5 h)", hb2["film1"]["cpm_h"] == 10.0)
    try:
        bounds([mk("A", [1], ["B"]), mk("B", [2], ["A"])], Th, hr, {"film1": ["A"]}); cyc = ""
    except ValueError as e:
        cyc = str(e)
    ck("a depends-on cycle fails naming its rows", "cycle" in cyc and "A" in cyc and "B" in cyc)
    tie = json.loads(json.dumps(fc)); tb = tie["dates"]["film1"]["bounds"]; tie["dates"]["film1"]["p50_h"] = max(tb["cpm_h"], tb["resource_h"])
    ck("a finish exactly at its bound passes", not any("for film1" in x for x in bound_problems(tie)))
    hp = {"generated_by": "F-X", "clustered_open": [1, 2, 3, 4], "rows": [mk("A", [1, 2], []), mk("B", [3], ["A"]), mk("C", [4], [])]}
    hf = {"id": "F-X", "dates": {"film1": {"p50_h": 12.0, "bounds": {"cpm_h": 10.0, "resource_h": 4.0}}, "r1": {"p50_h": 12.0, "bounds": {"cpm_h": 10.0, "resource_h": 4.0}}}}   # all three rows are Film 1 rows here
    ck("forecast.json agreeing with plan.json passes the recompute", recomputed_problems(hf, hp, Th, hr) == [])
    he = json.loads(json.dumps(hf)); he["dates"]["film1"]["bounds"]["cpm_h"] = 1.0; he["dates"]["film1"]["bounds"]["resource_h"] = 1.0; he["dates"]["film1"]["p50_h"] = 2.0; he1 = he
    ck("a hand-lowered bound and finish in forecast.json fail the recompute", any("not plan.json's" in x for x in recomputed_problems(he, hp, Th, hr)))
    he = json.loads(json.dumps(hf)); he["dates"]["r1"]["p50_h"] = 9.0
    ck("a hand-lowered finish alone fails", any("under plan.json's bound" in x for x in recomputed_problems(he, hp, Th, hr) + bound_problems(he)))
    ck("plan.json from another run fails", any("written by" in x for x in recomputed_problems(hf, dict(hp, generated_by="F-Y"), Th, hr)))
    # review round 2 (#7742): past records and the founder's decided dates are not forecasts; verify() runs the recompute
    r2 = lambda lines: verify_lines([("x/STATE.md", l) for l in lines], fc, now + timedelta(minutes=30), decided={"1107", "1105"})[0]
    ck("a decided date after its P-row is the founder's, not a forecast", r2(["P-1107 (founder): the agreed timeline stays, Film 1 by Sun 20 / Mon 21 Dec."]) == [])
    ck("the founder's date beside the quoted forecast: only the forecast's date is checked",
       r2([f"P-1107 (founder): Film 1 by Sun 20 / Mon 21 Dec; forecast:{fc['id']} P50 {p50}"]) == [])
    ck("a wrong forecast date beside a decided one still FAILs",
       any("not in" in x for x in r2([f"P-1107 (founder): Film 1 by Mon 21 Dec; forecast:{fc['id']} P50 {p50.replace(hhmm, other)}"])))
    ck("a past record with a forecast word is a record", r2(["CR-735 was due 16 Nov; closed 17 Nov."]) == [])
    ck("a decision's own wording quoted with its row", r2(["P-1105: the finish list (CR-735, due ~20 Dec) stays."]) == [])
    ck("a P-row DECISIONS.md does not hold exempts nothing", any("hand-typed" in x for x in r2(["P-9999: Film 1 target Mon 21 Dec"])))
    ck("a forecast word with today's date still counts", any("hand-typed" in x for x in r2(["Film 1 P50 18 Dec 23:00 IST"])))
    ck("a date with a past year is a record", r2(["the earlier edition was expected until 12 Mar 2026"]) == [])
    ck("a date with a later year is read as a forecast", any("hand-typed" in x for x in r2(["expected 12 Mar 2027"])))
    import contextlib, io
    with contextlib.redirect_stdout(io.StringIO()):
        vb = verify("HEAD", now, added=[], fc=he1, plan=hp, T=Th, res=hr)
        vg = verify("HEAD", now, added=[], fc=hf, plan=hp, T=Th, res=hr)
    ck("verify() itself FAILs a hand-edited forecast.json and PASSes the agreeing one", (vb, vg) == (1, 0))
    # Lead 21 on #7742: a bug whose fix is merged keeps its retest in its bar; every clustered open bug in exactly one row
    ck("every open bug of a cluster is in exactly one plan row (fixture)", coverage_problems(f, rows) == [])
    f2 = json.loads(json.dumps(f)); f2["merged_prs"] = [{"number": 9, "title": "fix QA-1 QA-2 QA-5", "body": "", "merged_at": t(30)}]
    fc2, rows2 = compute(f2, std, meas, res, levers=False)
    by2 = {r["id"]: r for r in rows2}
    rr = T["retest_row"]["p50"]
    ck("merged fixes awaiting retest become retest-only rows per bar: QA-film1 [1, 2], QA-r1 [5], none left in their clusters",
       by2.get("QA-film1", {}).get("qa_rows") == [1, 2] and by2.get("QA-r1", {}).get("qa_rows") == [5]
       and by2["QA-film1"]["stage"] == by2["QA-r1"]["stage"] == "merged" and "CL-A" not in by2 and "CL-C" not in by2)
    ck("a merged row has only its retest, 0.5 h a bug (QA-film1: 2 x 0.5 h), no build, review or merge",
       [x[0] for x in tasks_of(by2["QA-film1"], T)] == ["retest"] and abs(tasks_of(by2["QA-film1"], T)[0][2] - 2 * rr) < 1e-9)
    ck("its retest is in the plan: the Film 1 qa bound counts every Film 1 bug row",
       abs(fc2["dates"]["film1"]["bounds"]["per_resource_h"]["qa"] - rr * sum(len(r["qa_rows"]) for r in rows2 if r["bar"] == "film1")) < 0.011
       and fc2["dates"]["film1"]["p50_h"] + ROUND_TOL >= fc2["dates"]["film1"]["bounds"]["resource_h"])
    ck("R1's qa bound counts QA-r1's retest too", fc2["dates"]["r1"]["bounds"]["per_resource_h"]["qa"] + 1e-9 >= rr * sum(len(r["qa_rows"]) for r in rows2 if r["bar"] in ("film1", "r1")) - 0.011)
    ck("retest-only rows are not counted as test PRs", fc2["inventory"]["by_type"]["test"] == sum(1 for r in rows2 if r["type"] == "test" and r["stage"] != "merged"))
    pd2 = plan_doc(fc2, rows2, f2)
    T2 = task_times(std, meas)
    def vout(plan):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = verify("HEAD", now, added=[], fc=fc2, plan=plan, T=T2, res=res)
        return rc, buf.getvalue()
    dup2 = json.loads(json.dumps(pd2)); dup2["rows"][0]["qa_rows"] = dup2["rows"][0]["qa_rows"] + [1]
    gone = json.loads(json.dumps(pd2)); gone["rows"] = [r for r in gone["rows"] if r["id"] != "QA-film1"]
    (o0, _), (o1, t1), (o2, t2) = vout(pd2), vout(dup2), vout(gone)
    ck("end to end: the plan.json main() writes passes --verify", o0 == 0)
    o3, t3 = vout({k: v for k, v in pd2.items() if k != "clustered_open"})
    ck("a plan.json without its clustered_open list FAILs --verify", o3 == 1 and "no clustered_open" in t3)
    ck("--verify FAILs naming the bug in two plan rows, and a dropped retest row's bugs as in no plan row",
       o1 == 1 and "QA-1 is in 2 plan rows" in t1 and o2 == 1 and "QA-1 of a cluster is in no plan row" in t2 and "QA-2 of a cluster is in no plan row" in t2)
    fc4, _ = compute(f, std, meas, res, manual=[{"id": "UI-1", "title": "lead row", "type": "product", "stage": "to_shape", "bar": "film1",
                                                  "files": [], "qa_rows": [3], "source": "lead", "depends_on": []}], levers=False)
    ck("forecast.json's plan problems list a bug the Lead's row and a cluster row both hold", any("QA-3 is in 2 plan rows" in x for x in fc4["plan_problems"]))
    ck("a merged row (no merge step) holds nothing up in the CPM bound, as in the engine",
       bounds([dict(by2["QA-film1"]), dict(mk("D", [9], ["QA-film1"]), files=["d.tsx"])], Th, hr, {"film1": ["D"]})["film1"]["cpm_h"] == 5.5)
    ck("and every clustered open bug is still in exactly one row", coverage_problems(f2, rows2) == [])
    dup = json.loads(json.dumps(rows2)); dup.append(dict(dup[0], id="X-1", qa_rows=[1]))
    ck("a bug in two plan rows FAILs coverage", any("in 2 plan rows" in x for x in coverage_problems(f2, dup)))
    ck("a clustered bug in no plan row FAILs coverage", any("in no plan row" in x for x in coverage_problems(f2, [r for r in rows2 if r["id"] != "QA-film1"])))
    try:
        clusters_or_stop(None); stop = ""
    except RuntimeError as e:
        stop = str(e)
    ck("a missing clusters file stops the forecast with an error", "no bug rows" in stop)
    f3 = json.loads(json.dumps(f))
    f3["open_prs"].append({"number": 13, "title": "screens: also QA-1", "draft": True, "head": "claude/y", "labels": [], "body": "QA-1",
                           "created_at": t(60), "updated_at": t(5), "files": [{"filename": A + "other.tsx", "status": "modified"}]})
    f3["open_prs"].append({"number": 14, "title": "qa: retest closed QA-4", "draft": False, "head": "claude/q", "labels": ["review: approved"],
                           "body": "QA-4", "created_at": t(60), "updated_at": t(5), "files": [{"filename": REL + "/qa/BUGS.md", "status": "modified"}]})
    _, rows3 = compute(f3, std, meas, res, levers=False)
    by3 = {r["id"]: r for r in rows3}
    ck("a bug named by two open PRs is retested once; a qa PR recording a retest gives way to the product PR",
       coverage_problems(f3, rows3) == [] and by3["PR-14"]["qa_rows"] == [] and by3["PR-10"]["qa_rows"] == [4]
       and sum(1 for r in rows3 if 1 in r["qa_rows"]) == 1)
    print(f"forecast self-test: {'PASS' if not bad else f'{bad} FAIL'}")
    return 1 if bad else 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--now"); a.add_argument("--facts"); a.add_argument("--dump"); a.add_argument("--no-write", action="store_true")
    a.add_argument("--verify", action="store_true"); a.add_argument("--base", default="origin/main"); a.add_argument("--self-test", action="store_true")
    o = a.parse_args()
    if o.self_test:
        return self_test()
    if o.verify:
        return verify(o.base, iso(o.now) if o.now else None)
    now = iso(o.now) if o.now else datetime.now(timezone.utc)
    prev = jload("forecast.json")
    prev = prev if prev and prev.get("dates", {}).get("film1", {}).get("p50") else None
    since = iso(prev["generated_at"]) if prev and timedelta(0) < now - iso(prev["generated_at"]) < timedelta(hours=24) else now - timedelta(hours=24)
    std, meas, res = jload("standards.json"), jload("standards-measured.json"), jload("resources.json")
    manual = (jload("plan.json") or {}).get("rows", [])
    try:
        f = json.load(open(o.facts)) if o.facts else gather(now, since)
    except (RuntimeError, ValueError) as e:
        print(f"forecast: not computed: {e}"); return 3
    if o.dump:
        json.dump(f, open(o.dump, "w"), indent=1)
    if o.facts and o.now:
        f["now"] = now.isoformat()
    baseline = jload("forecast-baseline.json")
    fc, rows = compute(f, std, meas, res, manual, prev, baseline)
    print(table(fc))
    if o.no_write:
        return 0
    base = fc.pop("_baseline")
    if not baseline:
        json.dump(base, open(os.path.join(STATE, "forecast-baseline.json"), "w"), indent=1)
    json.dump(plan_doc(fc, rows, f), open(os.path.join(STATE, "plan.json"), "w"), indent=1)
    with open(os.path.join(STATE, "forecast.json"), "w") as w:
        json.dump(fc, w, indent=1, default=str); w.write("\n")
    with open(os.path.join(STATE, "forecast.md"), "w") as w:
        w.write(table(fc) + "\n")
    with open(os.path.join(STATE, "forecast-history.jsonl"), "a") as w:
        w.write(json.dumps({"id": fc["id"], "dates": {k: {"p50": v["p50_ist"], "p90": v["p90_ist"]} for k, v in fc["dates"].items()},
                            "buffer": fc["buffer_status"], "losses_min": {k: fc["losses"][k]["min"] for k in ("availability", "performance", "quality")},
                            "vs_actual": fc.get("vs_actual")}) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
