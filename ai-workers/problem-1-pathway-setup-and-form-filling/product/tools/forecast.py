#!/usr/bin/env python3
"""Forecast from standard capacity (ESTIMATION.md; founder 18 Dec 2026, "an absolute framework"; replaces P-1110 (4)).

Every founder-facing date comes from this tool. It never forecasts from the last 24 h of measured speed: the plan uses
the founder-approved standard times (product/state/standards.json), and the measured losses are reported beside it.

  (a) inventory   remaining work by stage, counted from origin/main and GitHub: to shape (bug clusters with open rows
                  and no PR), building (draft PRs), in review (open, not approved), CI/queue (approved or queued),
                  founder gate (an approved pipeline/tooling PR), merged awaiting qa (open QA rows a merged PR named),
                  proven (Release 1 Works). Bugs by root-cause cluster and by R1 bar (reports/2026-12-18-bug-clusters.md).
  (b) standards   standards.json, approved 18 Dec.
  (c) constraint  the merge queue's standard capacity = batch_size x batches per hour with main green (prs_per_hour),
                  and the build lanes' standard capacity = lanes / item_total; the binding one is named.
  (d) plan date   for each R1 bar (cumulative: in flight, before Film 1, before R1, after R1): now + max(lane hours /
                  lanes, merges / queue capacity, retest hours) + the standard tail (one batch + the retest window).
  (e) losses      over the window since the previous forecast (24 h when none): Availability (minutes the queue was
                  stopped by main red: two or more failed batches in a row, until the next green batch), Performance
                  (batch minutes over the standard; PR-check minutes over the standard), Quality (isolated failed
                  batches x the batch standard, Approve resets, re-opened bug rows). Each with cause and owner.
  (f) dates       P50 = the plan date; P90 = now + (P50 - now) / OEE standard (the named buffer in standards.json).
  (g) vs actual   product/state/forecast-history.jsonl gets one line per run; the slip since the previous run is
                  attributed to the one largest loss measured in between (or "scope added" when the inventory grew).

Writes product/state/forecast.json and prints a short table (also product/state/forecast.md).

  python3 -I product/tools/forecast.py [--now ISO] [--facts FILE] [--dump FILE] [--no-write] [--lanes N]
  python3 -I product/tools/forecast.py --verify [--base REF] [--now ISO]   # the check (CI, the Lead's check)
  python3 -I product/tools/forecast.py --self-test

--verify fails (exit 1) when a line added since --base in a founder-facing file (STATE.md, design/release-1-plan.md,
design/completion-register.csv, reports/*.md) states a forecast (a date with P50, P90, forecast, ETA, est., plan date,
expected, lands, done by, close(s) by) and either does not carry `forecast:<id>` of the current forecast.json, or names a
date that is not one of forecast.json's dates, or when such a line exists and forecast.json is over 2 h older than the
commit (or --now). completion-register.csv: a changed row with a non-empty "ETA IST" cell is a forecast line.
Read-only on GitHub (GET only), US$0. Test: --self-test (no network), run by ci.yml.
"""
import argparse, json, math, os, re, subprocess, sys, tempfile
from datetime import datetime, timedelta, timezone

TOOLS = os.path.dirname(os.path.abspath(__file__))
PH = os.path.dirname(TOOLS)                      # .../product
ROOT = os.path.abspath(os.path.join(PH, "..", "..", ".."))
REL = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
STATE = os.path.join(PH, "state")
IST = timezone(timedelta(hours=5, minutes=30))
MAX_AGE_H = 2.0
CLUSTERS_PATH = f"{REL}/reports/2026-12-18-bug-clusters.md"
FOUNDER_FILES = (f"{REL}/STATE.md", f"{REL}/design/release-1-plan.md", f"{REL}/design/completion-register.csv")
FOUNDER_DIRS = (f"{REL}/reports/",)
PRODUCT_KIND = re.compile(r"^\s*(screens|runtime|tests|deploy|screens \+ runtime)\b", re.I)
GATE_KIND = re.compile(r"^\s*(pipeline|tooling)\b", re.I)
BREAKER = re.compile(r"sign[- ]?in|password|permission|role|money|stripe|pay\b|payment|trust|session", re.I)
QA_ID = re.compile(r"\bQA-(\d{1,5})\b")
APPROVE = re.compile(r"^\W*reviewer:\s*approve[sd]?\W+([0-9a-f]{7,40})", re.I | re.M)


def iso(s):
    return datetime.fromisoformat(str(s).replace("Z", "+00:00"))


def ist(d):
    return d.astimezone(IST).strftime("%a %d %b %H:%M IST")


def git(*a):
    return subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True)


def show(path, refs=("origin/main",)):
    """(text, ref) of the first ref holding path; the working tree last."""
    for r in refs:
        p = git("show", f"{r}:{path}")
        if p.returncode == 0:
            return p.stdout, r
    f = os.path.join(ROOT, path)
    if os.path.exists(f):
        return open(f, encoding="utf-8").read(), "working tree"
    return None, None


def lead_refs():
    p = git("for-each-ref", "--sort=-committerdate", "--format=%(refname:short)", "refs/remotes/origin/lead/")
    return [r for r in p.stdout.split() if r]


# ---------- reading ----------
def gh(path):
    p = subprocess.run(["bash", os.path.join(TOOLS, "gh.sh"), "api", path], capture_output=True, text=True, timeout=90, cwd=ROOT)
    if p.returncode != 0:
        raise RuntimeError(f"gh api {path.split('?')[0]}: exit {p.returncode}: {(p.stdout or p.stderr).strip()[:120]}")
    return json.loads(p.stdout)


def parse_clusters(text):
    """-> (clusters {key: {name, rows, one_pr}}, bar {film1|r1|after: [keys]})."""
    clusters, bar, cur = {}, {"film1": [], "r1": [], "after": []}, None
    for line in text.splitlines():
        m = re.match(r"^\|\s*([A-Z]{1,2}\d?|Qm)\s*\|\s*([^|]+)\|[^|]*\|\s*(\d+):\s*([\d ]+)\|\s*([^|]*)\|", line)
        if m:
            clusters[m.group(1)] = {"name": m.group(2).strip(), "rows": [int(x) for x in m.group(4).split()],
                                    "one_pr": m.group(5).strip().lower().startswith("yes")}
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


def gather(now, since):
    f = {"now": now.isoformat(), "since": since.isoformat(), "sources": {}}
    bugs, ref = show(f"{REL}/qa/BUGS.md")
    f["bugs_open"] = sorted({int(m) for m in re.findall(r"^\| QA-(\d+)", bugs or "", re.M)})
    f["sources"]["bugs"] = ref
    caps, ref = show(f"{REL}/qa/CAPABILITIES.md")
    rows = re.findall(r"^\| R1\.\d+ \|.*$", caps or "", re.M)
    f["works"] = [sum(1 for r in rows if re.search(r"\|\s*Works\b", r)), len(rows)]
    ctext, ref = show(CLUSTERS_PATH, ("origin/main", *lead_refs()))
    f["sources"]["clusters"] = ref
    f["clusters"], f["bar"] = parse_clusters(ctext or "")
    mg, _ = show(".mergify.yml")
    m = re.search(r"- name: product\n\s+batch_size:\s*(\d+)", mg or "")
    f["mergify"] = {"batch_size": int(m.group(1)) if m else None,
                    "max_parallel_checks": int((re.search(r"max_parallel_checks:\s*(\d+)", mg or "") or [0, 0])[1])}
    pulls = []
    for page in (1, 2):
        got = gh(f"repos/{{owner}}/{{repo}}/pulls?state=open&per_page=100&page={page}")
        pulls += got
        if len(got) < 100:
            break
    keep = lambda p: {"number": p["number"], "title": p["title"], "draft": p["draft"], "head": p["head"]["ref"],
                      "labels": [l["name"] for l in p["labels"]], "body": (p.get("body") or "")[:4000],
                      "created_at": p["created_at"], "updated_at": p["updated_at"], "merged_at": p.get("merged_at")}
    f["open_prs"] = [keep(p) for p in pulls]
    closed = gh("repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100")
    f["merged_prs"] = [keep(p) for p in closed if p.get("merged_at") and iso(p["merged_at"]) >= now - timedelta(days=3)]
    runs = []
    for page in range(1, 8):
        got = gh(f"repos/{{owner}}/{{repo}}/actions/workflows/ci.yml/runs?per_page=100&page={page}"
                 f"&created=>={since.strftime('%Y-%m-%dT%H:%M:%SZ')}")["workflow_runs"]
        runs += [{k: r.get(k) for k in ("id", "head_branch", "conclusion", "run_started_at", "updated_at", "created_at")}
                 for r in got]
        if len(got) < 100:
            break
    f["runs"] = runs
    # Approve resets: PRs in review or merged in the window; one comments read each (capped at 60 reads).
    look = [p for p in f["open_prs"] + f["merged_prs"] if iso(p["updated_at"]) >= since and PRODUCT_KIND.match(p["title"])]
    f["approves"] = {}
    for p in look[:60]:
        try:
            cs = gh(f"repos/{{owner}}/{{repo}}/issues/{p['number']}/comments?per_page=100")
        except RuntimeError:
            continue
        shas = []
        for c in cs:
            if c.get("author_association") in ("OWNER", "MEMBER", "COLLABORATOR") and iso(c["created_at"]) >= since:
                shas += [s[:7] for s in APPROVE.findall(c.get("body") or "")]
        f["approves"][str(p["number"])] = sorted(set(shas))
    return f


# ---------- computing ----------
def stage_of(p):
    if p["head"].startswith(("mergify/", "dependabot/")):
        return None
    if GATE_KIND.match(p["title"]):
        return "founder_gate" if "review: approved" in p["labels"] else ("building" if p["draft"] else "in_review")
    if not PRODUCT_KIND.match(p["title"]):
        return None                                       # records, qa reports, deps: not product inventory
    if "review: approved" in p["labels"] or "queued" in p["labels"]:
        return "ci_queue"
    return "building" if p["draft"] else "in_review"


def losses(f, std):
    """Availability, Performance, Quality over the window, each {min, cause, owner, evidence}."""
    since, h = iso(f["since"]), std["hours"]
    done = [r for r in f["runs"] if r.get("conclusion") in ("success", "failure") and r.get("run_started_at")
            and iso(r["updated_at"]) >= since]
    dur = lambda r: (iso(r["updated_at"]) - iso(r["run_started_at"])).total_seconds() / 60
    batches = sorted([r for r in done if str(r["head_branch"]).startswith("mergify/")], key=lambda r: r["updated_at"])
    red_min, red_ids, iso_fail, i = 0.0, [], [], 0
    while i < len(batches):
        if batches[i]["conclusion"] != "failure":
            i += 1
            continue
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
    pr_runs = [r for r in done if not str(r["head_branch"]).startswith("mergify/") and r["conclusion"] == "success"
               and dur(r) > 20]                         # a code PR's checks (a notes-only run ends in minutes)
    slow_pr = sum(max(0.0, dur(r) - h["pr_checks"] * 60) for r in pr_runs)
    resets = sum(max(0, len(v) - 1) for v in f.get("approves", {}).values())
    reopened = f.get("reopened", 0)
    q_min = len(iso_fail) * h["batch"] * 60 + resets * h["rereview"] * 60
    window = max(1.0, (iso(f["now"]) - since).total_seconds() / 60)
    return {
        "window_min": round(window),
        "availability": {"min": round(red_min), "cause": f"main red: {len(red_ids)} failed batches in runs of 2+",
                         "owner": "the Lead (stop the line: revert after 30 min red, approved 18 Dec)",
                         "evidence": red_ids[:12]},
        "performance": {"min": round(slow_b + slow_pr),
                        "cause": f"batches over {h['batch']*60:.0f} min: {slow_b:.0f} min over {len(ok_b)} green batches; "
                                 f"PR checks over {h['pr_checks']*60:.0f} min: {slow_pr:.0f} min over {len(pr_runs)} runs",
                        "owner": "pipeline (the Lead): runner cap 180 jobs, shards"},
        "quality": {"min": round(q_min), "cause": f"{len(iso_fail)} isolated failed batches (the PR's own red or flaky); "
                                                   f"{resets} Approve resets; {reopened} re-opened rows",
                    "owner": "the lane whose PR failed; the reviewer for resets",
                    "evidence": iso_fail[:12]},
        "batches": {"green": len(ok_b), "failed": len(batches) - len(ok_b)},
    }


def compute(f, std, lanes=None, prev=None):
    now, h, q = iso(f["now"]), std["hours"], std["queue"]
    lanes = lanes or std["lanes"]["build"]
    inv = {k: [] for k in ("to_shape", "building", "in_review", "ci_queue", "founder_gate")}
    named_open, named_merged = set(), set()
    opn = set(f["bugs_open"])
    for p in f["open_prs"]:
        ids = {int(x) for x in QA_ID.findall(p["title"] + " " + p["body"])}
        s = stage_of(p)
        if s:
            inv[s].append({"pr": p["number"], "title": p["title"][:80], "breaker": bool(BREAKER.search(p["title"]))})
            named_open |= ids
    for p in f["merged_prs"]:
        named_merged |= {int(x) for x in QA_ID.findall(p["title"] + " " + p["body"])}
    awaiting_qa = sorted((named_merged & opn) - named_open)
    per = std["cluster_rows_per_pr_when_no_shared_cause"]
    bars = {}
    for key, c in f["clusters"].items():
        open_rows = [r for r in c["rows"] if r in opn]
        todo = [r for r in open_rows if r not in named_open and r not in awaiting_qa]
        where = next((b for b, ks in f["bar"].items() if key in ks), "after")
        items = 0 if not todo else (1 if c["one_pr"] else math.ceil(len(todo) / per))
        bars.setdefault(where, []).append({"cluster": key, "name": c["name"], "open_rows": len(open_rows),
                                           "rows_no_pr": len(todo), "items": items})
        if items:
            inv["to_shape"].append({"cluster": key, "bar": where, "items": items})
    # standard hours of lane work left, by stage (EVM's 50/50 rule: a building item has half its build done)
    def lane_h(stage, it):
        rv = h["first_review"] + (h["breaker_review"] if it.get("breaker") else 0) + h["fixes"]
        return {"to_shape": it.get("items", 1) * (h["shape"] + h["build_cluster"] + h["pr_checks"] + rv),
                "building": h["build_row"] / 2 + h["pr_checks"] + rv, "in_review": rv,
                "ci_queue": 0.0, "founder_gate": 0.0}[stage]
    def plan(stages_items, retest_rows):
        work = sum(lane_h(s, it) for s, it in stages_items)
        merges = sum(it.get("items", 1) for s, it in stages_items)
        gate = any(s == "founder_gate" for s, _ in stages_items)
        lane_t, queue_t = work / lanes, merges / q["prs_per_hour"]
        qa_t = retest_rows * h["retest_row"] / std["lanes"]["qa"]
        body = max(lane_t, queue_t + (h["founder_click"] if gate else 0), qa_t)
        tail = (h["batch"] + h["retest_window"]) if merges else (h["retest_window"] if retest_rows else 0)
        p50 = now + timedelta(hours=body + tail)
        p90 = now + timedelta(hours=(body + tail) / std["buffer"]["oee"])
        bind = "build lanes" if lane_t >= queue_t and lane_t >= qa_t else ("merge queue" if queue_t >= qa_t else "qa retest")
        return {"work_h": round(work, 2), "merges": merges, "lane_h": round(lane_t, 2), "queue_h": round(queue_t, 2),
                "qa_h": round(qa_t, 2), "constraint": bind, "p50": p50.isoformat(), "p90": p90.isoformat(),
                "p50_ist": ist(p50), "p90_ist": ist(p90)}
    flight = [(s, it) for s in ("building", "in_review", "ci_queue", "founder_gate") for it in inv[s]]
    rows_in = lambda b: sum(x["open_rows"] for x in bars.get(b, []))
    acc, dates, scope = list(flight), {}, {}
    dates["in_flight"] = plan(acc, len(awaiting_qa))
    rows_acc = len(awaiting_qa)
    for b in ("film1", "r1", "after"):
        acc += [("to_shape", it) for it in inv["to_shape"] if it["bar"] == b]
        rows_acc += rows_in(b)                            # every open row of the bar needs its retest
        dates[b] = plan(acc, rows_acc)
    inventory = {k: len(v) for k, v in inv.items()}
    inventory["to_shape_items"] = sum(it["items"] for it in inv["to_shape"])
    inventory["merged_awaiting_qa_rows"] = len(awaiting_qa)
    inventory["proven_works"] = f"{f['works'][0]}/{f['works'][1]}"
    inventory["bugs_open"] = len(opn)
    loss = losses(f, std)
    stamp = now.astimezone(timezone.utc)
    out = {
        "id": "F-" + stamp.strftime("%Y%m%dT%H%MZ"), "generated_at": stamp.isoformat(), "method": "ESTIMATION.md standard capacity (replaces P-1110 (4))",
        "standards": "product/state/standards.json (approved 18 Dec 2026)", "sources": f.get("sources", {}),
        "inventory": inventory, "inventory_detail": {k: v for k, v in inv.items()}, "merged_awaiting_qa": awaiting_qa,
        "bugs_by_bar": {b: {"clusters": len(v), "open_rows": sum(x["open_rows"] for x in v),
                            "rows_no_pr": sum(x["rows_no_pr"] for x in v), "items": sum(x["items"] for x in v)}
                        for b, v in bars.items()},
        "bugs_by_cluster": {x["cluster"]: {k: x[k] for k in ("name", "open_rows", "rows_no_pr", "items")} | {"bar": b}
                            for b, v in bars.items() for x in v},
        "constraint": {"queue_prs_per_hour": q["prs_per_hour"], "queue_basis": f"batch_size {q['batch_size']} x 1 batch/h landing "
                       f"(max_parallel_checks {q['max_parallel_checks']}, the 2nd stacked on the 1st; batch {h['batch']} h) with main green",
                       "lanes": lanes, "lane_items_per_hour": round(lanes / h["item_total"], 2),
                       "binding": dates["film1"]["constraint"],
                       "mergify_now": f.get("mergify")},
        "dates": dates, "buffer": std["buffer"], "losses": loss,
    }
    out["date_list"] = sorted({d[k] for d in dates.values() for k in ("p50_ist", "p90_ist")})
    # (g) forecast vs actual
    if prev:
        p_old, p_new = iso(prev["dates"]["film1"]["p50"]), iso(dates["film1"]["p50"])
        elapsed = (now - iso(prev["generated_at"])).total_seconds() / 60
        slip = round((p_new - p_old).total_seconds() / 60)
        grew = inventory["to_shape_items"] + sum(inventory[k] for k in ("building", "in_review", "ci_queue", "founder_gate")) - \
            (prev["inventory"].get("to_shape_items", 0) + sum(prev["inventory"].get(k, 0) for k in ("building", "in_review", "ci_queue", "founder_gate")))
        named = max(("availability", "performance", "quality"), key=lambda k: loss[k]["min"])
        if slip <= 0:
            why = "on plan or ahead"
        elif loss[named]["min"] > 0:
            why = f"{named}: {loss[named]['cause']} ({loss[named]['min']} min; owner {loss[named]['owner']})"
        else:
            why = f"scope added: inventory +{grew} items (not a loss; the Lead names the source)" if grew > 0 else \
                  "unattributed: no loss measured and no scope added (the Lead investigates)"
        out["vs_actual"] = {"previous_id": prev["id"], "minutes_since": round(elapsed), "film1_p50_before": prev["dates"]["film1"]["p50_ist"],
                            "film1_p50_now": dates["film1"]["p50_ist"], "slip_min": slip, "attributed_to": why}
    return out


def table(fc):
    i, L = fc["inventory"], fc["losses"]
    lines = [f"Forecast {fc['id']} ({ist(iso(fc['generated_at']))}) - standard capacity, ESTIMATION.md",
             f"(a) inventory: to shape {i['to_shape']} clusters ({i['to_shape_items']} PRs) · building {i['building']} · in review {i['in_review']}"
             f" · CI/queue {i['ci_queue']} · founder gate {i['founder_gate']} · merged awaiting qa {i['merged_awaiting_qa_rows']} rows"
             f" · proven {i['proven_works']} · bugs open {i['bugs_open']}",
             "    bugs by bar: " + "; ".join(f"{b} {v['clusters']} clusters/{v['open_rows']} rows ({v['rows_no_pr']} with no PR)"
                                         for b, v in fc["bugs_by_bar"].items()),
             f"(c) constraint: queue {fc['constraint']['queue_prs_per_hour']} PRs/h ({fc['constraint']['queue_basis']}); "
             f"lanes {fc['constraint']['lanes']} x 1/{7.5} h = {fc['constraint']['lane_items_per_hour']} items/h; binding: {fc['constraint']['binding']}",
             "| Bar | Work h | Merges | Lanes h | Queue h | qa h | Constraint | P50 | P90 |", "|---|---|---|---|---|---|---|---|---|"]
    for b, d in fc["dates"].items():
        lines.append(f"| {b} | {d['work_h']} | {d['merges']} | {d['lane_h']} | {d['queue_h']} | {d['qa_h']} | {d['constraint']} | {d['p50_ist']} | {d['p90_ist']} |")
    lines.append(f"(f) P90 buffer: {fc['buffer']['name']}: P90 = now + (P50 - now) / {fc['buffer']['oee']}")
    lines.append(f"(e) losses over {L['window_min']} min: availability {L['availability']['min']} min ({L['availability']['cause']}; "
                 f"{L['availability']['owner']}) · performance {L['performance']['min']} min ({L['performance']['cause']}) · "
                 f"quality {L['quality']['min']} min ({L['quality']['cause']})")
    v = fc.get("vs_actual")
    lines.append(f"(g) vs actual: Film 1 P50 {v['film1_p50_before']} -> {v['film1_p50_now']}, slip {v['slip_min']} min = {v['attributed_to']}"
                 if v else "(g) vs actual: first forecast, no earlier line")
    lines.append(f"Cite as forecast:{fc['id']}")
    return "\n".join(lines)


# ---------- the check ----------
FORECAST_WORDS = re.compile(r"\bP50\b|\bP90\b|forecast|\bETA\b|\best\.|plan date|\bexpected\b|\blands?\b|done by|\bclos(e|es) by", re.I)
DAY = re.compile(r"\b(\d{1,2}) (Dec|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov)\b|\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\w* (\d{1,2})\b|\b20\d\d-(\d\d)-(\d\d)\b")
MON = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}


def days_in(s):
    out = set()
    for m in DAY.finditer(s):
        if m.group(1):
            out.add(int(m.group(1)))
        elif m.group(4):
            out.add(int(m.group(4)))
        else:
            out.add(int(m.group(6)))
    return out


def verify_lines(added, fc, ref_time):
    """added: [(path, line)]. -> list of FAIL strings."""
    fails, any_fc = [], False
    ok_days = set()
    for d in fc.get("date_list", []):
        ok_days |= days_in(d)
    for path, line in added:
        is_csv = path.endswith("completion-register.csv")
        if is_csv:
            cells = next(__import__("csv").reader([line]), [])
            eta = cells[9].strip() if len(cells) > 9 else ""
            if not eta or not days_in(eta):
                continue
            text = line
        else:
            if not (FORECAST_WORDS.search(line) and days_in(line)):
                continue
            text = line
        any_fc = True
        m = re.search(r"forecast:(F-\d{8}T\d{4}Z)", text)
        short = text.strip()[:110]
        if not m:
            fails.append(f"FAIL hand-typed forecast (no forecast:<id>): {path}: {short}")
        elif m.group(1) != fc.get("id"):
            fails.append(f"FAIL cites {m.group(1)}, the latest is {fc.get('id')}: {path}: {short}")
        else:
            bad = days_in(text) - ok_days
            if bad:
                fails.append(f"FAIL date(s) {sorted(bad)} not in {fc['id']} ({', '.join(fc.get('date_list', []))}): {path}: {short}")
    if any_fc and fc.get("generated_at"):
        age = (ref_time - iso(fc["generated_at"])).total_seconds() / 3600
        if age > MAX_AGE_H:
            fails.append(f"FAIL forecast.json {fc.get('id')} is {age:.1f} h old (over {MAX_AGE_H:.0f} h): run tools/forecast.py and commit it")
    return fails, any_fc


def founder_facing(path):
    return path in FOUNDER_FILES or (path.startswith(FOUNDER_DIRS) and path.endswith(".md"))


def verify(base, now):
    diff = git("diff", "-U0", "--no-color", f"{base}...HEAD", "--", *FOUNDER_FILES, *FOUNDER_DIRS)
    if diff.returncode != 0:
        diff = git("diff", "-U0", "--no-color", base, "HEAD", "--", *FOUNDER_FILES, *FOUNDER_DIRS)
        if diff.returncode != 0:
            print(f"FAIL forecast check: git diff against {base} failed: {diff.stderr.strip()[:120]}")
            return 1
    added, path = [], None
    for l in diff.stdout.splitlines():
        if l.startswith("+++ "):
            path = l[6:] if l.startswith("+++ b/") else None
        elif l.startswith("+") and path and founder_facing(path):
            added.append((path, l[1:]))
    p = os.path.join(STATE, "forecast.json")
    fc = json.load(open(p)) if os.path.exists(p) else {}
    head_t = git("log", "-1", "--format=%cI", "HEAD").stdout.strip()
    ref_time = now or (iso(head_t) if head_t else datetime.now(timezone.utc))
    fails, any_fc = verify_lines(added, fc, ref_time)
    if any_fc and not fc:
        fails.append("FAIL a founder-facing forecast line was added but product/state/forecast.json is missing")
    for x in fails:
        print(x)
    print(f"forecast check: {len(added)} added founder-facing lines read, {'FAIL' if fails else 'PASS'}"
          f" (latest {fc.get('id', 'none')}, ESTIMATION.md (g))")
    return 1 if fails else 0


# ---------- self-test ----------
def self_test():
    std = json.load(open(os.path.join(STATE, "standards.json")))
    bad = 0
    def check(name, cond):
        nonlocal bad
        print(("PASS " if cond else "FAIL ") + name)
        bad += 0 if cond else 1
    # 1. ESTIMATION.md's table carries the same approved numbers as standards.json
    est = open(os.path.join(PH, "ESTIMATION.md"), encoding="utf-8").read()
    for k, v in std["hours"].items():
        row = next((l for l in est.splitlines() if f"`{k}`" in l), "")
        check(f"ESTIMATION.md row `{k}` says {v} h", bool(re.search(rf"\|\s*{v:g} h\b", row)))
    # 2. compute on a planted inventory
    now = datetime(2026, 12, 18, 10, 0, tzinfo=timezone.utc)
    t = lambda m: (now - timedelta(minutes=m)).isoformat()
    f = {"now": now.isoformat(), "since": t(24 * 60), "bugs_open": [1, 2, 3, 4, 5, 6], "works": [110, 110],
         "clusters": {"A": {"name": "a", "rows": [1, 2], "one_pr": True}, "B": {"name": "b", "rows": [3, 4, 5, 6], "one_pr": False}},
         "bar": {"film1": ["A"], "r1": ["B"], "after": []},
         "open_prs": [{"number": 10, "title": "screens: x", "draft": True, "head": "claude/x", "labels": [], "body": "", "created_at": t(60), "updated_at": t(5)},
                      {"number": 11, "title": "runtime: sign-in y QA-3", "draft": False, "head": "claude/y", "labels": [], "body": "", "created_at": t(60), "updated_at": t(5)},
                      {"number": 12, "title": "screens: z", "draft": False, "head": "claude/z", "labels": ["review: approved"], "body": "", "created_at": t(60), "updated_at": t(5)},
                      {"number": 13, "title": "pipeline: p", "draft": False, "head": "claude/p", "labels": ["review: approved"], "body": "", "created_at": t(60), "updated_at": t(5)},
                      {"number": 14, "title": "records: r", "draft": False, "head": "lead/r", "labels": [], "body": "", "created_at": t(60), "updated_at": t(5)}],
         "merged_prs": [{"number": 9, "title": "screens: fix QA-4", "draft": False, "head": "claude/q", "labels": [], "body": "", "created_at": t(300), "updated_at": t(60), "merged_at": t(60)}],
         "runs": [{"id": 1, "head_branch": "mergify/merge-queue/a", "conclusion": "failure", "run_started_at": t(300), "updated_at": t(250), "created_at": t(300)},
                  {"id": 2, "head_branch": "mergify/merge-queue/b", "conclusion": "failure", "run_started_at": t(240), "updated_at": t(200), "created_at": t(240)},
                  {"id": 3, "head_branch": "mergify/merge-queue/c", "conclusion": "success", "run_started_at": t(190), "updated_at": t(110), "created_at": t(190)},
                  {"id": 4, "head_branch": "mergify/merge-queue/d", "conclusion": "failure", "run_started_at": t(100), "updated_at": t(50), "created_at": t(100)},
                  {"id": 5, "head_branch": "mergify/merge-queue/e", "conclusion": "success", "run_started_at": t(45), "updated_at": t(5), "created_at": t(45)}],
         "approves": {"11": ["aaaaaaa", "bbbbbbb"]}}
    fc = compute(f, std, lanes=2)
    i = fc["inventory"]
    check("stages: building 1, in review 1, CI/queue 1, founder gate 1, records left out",
          (i["building"], i["in_review"], i["ci_queue"], i["founder_gate"]) == (1, 1, 1, 1))
    check("QA-4 merged and open = merged awaiting qa", fc["merged_awaiting_qa"] == [4])
    check("cluster A (one PR) to shape; B: rows 5, 6 with no PR = 1 PR", fc["bugs_by_cluster"]["A"]["items"] == 1 and fc["bugs_by_cluster"]["B"]["items"] == 1)
    L = fc["losses"]
    check("availability = 2 failed batches in a row, until the next green (140 min)", L["availability"]["min"] == 140)
    check("performance = green batch 80 min over 60 (20 min)", L["performance"]["min"] == 20)
    check("quality = 1 isolated failed batch (60) + 1 Approve reset (45)", L["quality"]["min"] == 105)
    d = fc["dates"]["in_flight"]
    # lane work: building 2+0.75+1.75 = 4.5; in review (breaker) 2.75 -> 7.25 h / 2 lanes = 3.625; queue 4/4 = 1 + founder 1
    check("in-flight lane hours 3.62 h, P50 = now + 3.625 + 1 + 2", abs(iso(d["p50"]) - (now + timedelta(hours=6.625))).total_seconds() < 60)
    check("P90 = now + (P50 - now) / 0.85", abs((iso(d["p90"]) - now).total_seconds() - 6.625 * 3600 / 0.85) < 60)
    check("dates only grow with the bar", iso(fc["dates"]["film1"]["p50"]) >= iso(d["p50"]) and iso(fc["dates"]["r1"]["p50"]) >= iso(fc["dates"]["film1"]["p50"])
          and iso(fc["dates"]["after"]["p50"]) >= iso(fc["dates"]["r1"]["p50"]))
    prev = json.loads(json.dumps(fc)); prev["id"] = "F-20261218T0700Z"; prev["generated_at"] = (now - timedelta(hours=3)).isoformat()
    prev["dates"]["film1"]["p50"] = (iso(fc["dates"]["film1"]["p50"]) - timedelta(minutes=90)).isoformat()
    fc2 = compute(f, std, lanes=2, prev=prev)
    check("a 90 min slip is attributed to the largest loss (availability)", fc2["vs_actual"]["slip_min"] == 90 and fc2["vs_actual"]["attributed_to"].startswith("availability"))
    # 3. the check: hand-typed, stale, wrong id, wrong date fail; fresh output passes
    good_day = fc["dates"]["film1"]["p50_ist"]   # e.g. "Fri 18 Dec 16:37 IST"
    ok = f"Film 1 path P50 {good_day} (forecast:{fc['id']})"
    r = lambda lines, at: verify_lines([("x/reports/r.md", l) for l in lines], fc, at)[0]
    check("PASS on fresh output quoted with its id", r([ok], now + timedelta(minutes=30)) == [])
    check("FAIL on a hand-typed date (no id)", any("hand-typed" in x for x in r(["Film 1 lands Sat 19 Dec 22:30 IST"], now)))
    check("FAIL on a stale forecast.json (over 2 h)", any("h old" in x for x in r([ok], now + timedelta(hours=2, minutes=5))))
    check("FAIL on an older forecast id", any("latest is" in x for x in r([ok.replace(fc["id"], "F-20261201T0000Z")], now)))
    check("FAIL on a date not in the forecast", any("not in" in x for x in r([f"P50 Tue 29 Dec (forecast:{fc['id']})"], now)))
    check("a record of the past (no forecast word) is not a forecast", r(["merged 17 Dec 15:35 IST, run 5002"], now) == [])
    csv_line = 'CR-999,"x",R1.1,Release 1 capability,qa,Open,,,done when,Sat 19 Dec,,,yes,'
    check("FAIL on a register ETA typed by hand", any("hand-typed" in x for x in verify_lines([("p/design/completion-register.csv", csv_line)], fc, now)[0]))
    print(f"forecast self-test: {'PASS' if not bad else f'{bad} FAIL'}")
    return 1 if bad else 0


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--now"); a.add_argument("--facts"); a.add_argument("--dump"); a.add_argument("--lanes", type=int)
    a.add_argument("--no-write", action="store_true"); a.add_argument("--verify", action="store_true")
    a.add_argument("--base", default="origin/main"); a.add_argument("--self-test", action="store_true")
    o = a.parse_args()
    if o.self_test:
        return self_test()
    now = iso(o.now) if o.now else datetime.now(timezone.utc)
    if o.verify:
        return verify(o.base, iso(o.now) if o.now else None)
    hist = os.path.join(STATE, "forecast-history.jsonl")
    prev = None
    p = os.path.join(STATE, "forecast.json")
    if os.path.exists(p):
        prev = json.load(open(p))
    since = iso(prev["generated_at"]) if prev and iso(prev["generated_at"]) < now and now - iso(prev["generated_at"]) < timedelta(hours=24) \
        else now - timedelta(hours=24)
    std = json.load(open(os.path.join(STATE, "standards.json")))
    try:
        f = json.load(open(o.facts)) if o.facts else gather(now, since)
    except (RuntimeError, ValueError) as e:
        print(f"forecast: not computed: {e}"); return 3
    if o.dump:
        json.dump(f, open(o.dump, "w"), indent=1)
    fc = compute(f, std, o.lanes, prev)
    t = table(fc)
    print(t)
    if not o.no_write:
        os.makedirs(STATE, exist_ok=True)
        with open(p, "w") as w:
            json.dump(fc, w, indent=1, default=str); w.write("\n")
        with open(os.path.join(STATE, "forecast.md"), "w") as w:
            w.write(t + "\n")
        with open(hist, "a") as w:
            w.write(json.dumps({"id": fc["id"], "inventory": fc["inventory"], "dates": {k: {"p50": v["p50_ist"], "p90": v["p90_ist"]} for k, v in fc["dates"].items()},
                                "losses_min": {k: fc["losses"][k]["min"] for k in ("availability", "performance", "quality")},
                                "vs_actual": fc.get("vs_actual")}) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
