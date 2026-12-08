#!/usr/bin/env python3
# Throughput sample for the cut list (CUTLIST-MUST, P-500): app-code PRs merged to main, never all merges.
# App code = the PR's merge changed prototype/studio/{api/src,web/src,engine,prisma,contracts,samples,packages}
# (the same paths as product/tools/app-code-prs.sh), read from git, not the API: one merge commit per PR on main's
# first-parent line. Lanes = average in-flight app-code branches over the window (Little's law: the sum of each PR's
# first-commit-to-merge time inside the window, divided by the window; it includes time waiting for review and the
# merge queue, so a lane-day is an in-flight branch-day, not hands-on time). Also: qa Works on the R1 rows of
# qa/CAPABILITIES.md at the window's two ends. Read-only. Needs main's history back past the window:
#   git fetch --shallow-since=2026-11-13 origin main
#   python3 -I <this file> [--from 2026-12-01] [--to 2026-12-08]      (IST midnights; --to is exclusive)
import argparse, re, subprocess, collections
from datetime import datetime, timedelta, timezone
IST = timezone(timedelta(hours=5, minutes=30))
P = "ai-workers/problem-1-pathway-setup-and-form-filling"
APP = re.compile(rf"^{P}/prototype/studio/(api/src|web/src|engine|prisma|contracts|samples|packages)/")
a = argparse.ArgumentParser(); a.add_argument("--from", dest="f", default="2026-12-01"); a.add_argument("--to", default="2026-12-08")
o = a.parse_args()
lo = datetime.fromisoformat(o.f).replace(tzinfo=IST); hi = datetime.fromisoformat(o.to).replace(tzinfo=IST)
def git(*x): return subprocess.run(["git", *x], capture_output=True, text=True, check=True).stdout
out = git("log", "--first-parent", "origin/main", f"--since={(lo - timedelta(days=2)).isoformat()}",
          "--format=@@%H|%cI|%s", "--name-only", "--diff-merges=first-parent")
prs, cur = [], None
for line in out.splitlines():
    if line.startswith("@@"):
        h, d, s = line[2:].split("|", 2); m = re.search(r"#(\d+) from (\S+)", s)
        cur = dict(h=h, t=datetime.fromisoformat(d).astimezone(IST), n=m and m.group(1), br=m and m.group(2), app=False); prs.append(cur)
    elif line and cur and APP.match(line):
        cur["app"] = True
win = [p for p in prs if p["n"] and lo <= p["t"] < hi]
app = [p for p in win if p["app"]]
days = (hi - lo).total_seconds() / 86400
busy = 0.0
for p in app:
    ts = git("log", f"{p['h']}^1..{p['h']}^2", "--format=%at").split()
    if ts:
        t0 = min(int(x) for x in ts); busy += max(0, min(p["t"].timestamp(), hi.timestamp()) - max(t0, lo.timestamp()))
lanes = busy / (hi - lo).total_seconds()
per = collections.Counter(p["t"].date().isoformat() for p in app)
print(f"window {lo:%d %b %H:%M} - {hi:%d %b %H:%M} IST ({days:g} days)")
print(f"merged PRs {len(win)}; app-code PRs {len(app)} ({len(app)/days:.1f}/day)")
print("per day: " + ", ".join(f"{d[5:]} {n}" for d, n in sorted(per.items())))
print(f"branches behind them {len(set(p['br'] for p in app))}")
kind = collections.Counter()
for p in app:   # the PR title is the merge commit's first body line
    t = git("log", "-1", "--format=%b", p["h"]).strip().splitlines()[:1]
    t = t[0] if t else ""
    kind["defect or qa fix" if re.search(r"\bQA-\d+|flak|\bfix", t, re.I) else "titled records or qa" if re.match(r"(records|qa)\b", t) else "row work"] += 1
print("by title: " + ", ".join(f"{k} {n}" for k, n in kind.most_common()) + f"; row-work share {kind['row work']/max(len(app),1):.0%}")
print(f"average in-flight app-code branches (lanes) {lanes:.1f}; app-code PRs per lane-day {len(app)/days/lanes:.2f}")
def works(t):
    h = git("rev-list", "-1", "--first-parent", f"--before={t.isoformat()}", "origin/main").strip()
    c = collections.Counter()
    for l in git("show", f"{h}:{P}/product/qa/CAPABILITIES.md").splitlines():
        if re.match(r"^\| R1\.\d", l): c[l.split("|")[4].strip().replace("*", "")] += 1
    return h[:9], c["Works"], sum(c.values())
(h0, w0, n0), (h1, w1, n1) = works(lo), works(hi)
print(f"qa Works on R1 rows: {w0}/{n0} at {h0} -> {w1}/{n1} at {h1}: +{w1-w0} ({(w1-w0)/days:.1f}/day); "
      f"app-code PRs per Works {len(app)/max(w1-w0,1):.1f}; lane-days per Works {lanes*days/max(w1-w0,1):.2f}")
