import importlib.util, json, sys, os
from datetime import datetime, timedelta, timezone
base, facts, outp = sys.argv[1:4]
tools = os.path.join(base, "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools")
s = importlib.util.spec_from_file_location("fc", os.path.join(tools, "forecast.py")); fc = importlib.util.module_from_spec(s); s.loader.exec_module(fc)
f = json.load(open(facts)); now = datetime.now(timezone.utc); f["now"] = now.isoformat()
done = {1111,1122,1130,292,394, 1365,284,311,313,433,922, 1340,1341,1363,358}        # already retested, in #7784, #7791, #7756
f["bugs_open"] = [q for q in f["bugs_open"] if q not in done]
STUD = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/"
for p in f["open_prs"]:
    if p["number"] == 7788: p["draft"] = True                 # opened ready with tests only: still being built
res = fc.jload("resources.json"); res["qa_lanes"] = 2
std, meas = fc.jload("standards.json"), fc.jload("standards-measured.json")
lead = lambda i, t, dep, files: {"id": i, "title": t, "pr": None, "type": "product", "stage": "building", "bar": "film1", "size": "M",
   "files": [STUD + x for x in files], "depends_on": dep, "qa_rows": [], "source": "lead"}
manual = [lead("UI-8b", "UI-8b", ["PR-7679"], ["modules/platform/saas/address-panel.tsx"]),
          lead("UI-3b", "UI-3b", ["PR-7677"], ["modules/front-office/sales/sales-frame.tsx"])]
orig = fc.build_plan
nine = (datetime(2026,12,19,3,30,tzinfo=timezone.utc) - now).total_seconds()/3600
to = fc.tasks_of
fc.tasks_of = lambda r, T: [("merge", None, nine, nine)] if r["id"] == "NIGHT" else to(r, T)
manual.append({"id":"NIGHT","title":"no new lane before the founder's typed turn, Sat 09:00","pr":None,"type":"product","stage":"building","bar":"flight","size":"S","files":["none"],"depends_on":[],"qa_rows":[],"source":"lead"})
DEPS = {"PR-7786": ["PR-7785","PR-7677","PR-7730"], "PR-7789": ["PR-7786"], "PR-7732": ["PR-7679"], "PR-7788": ["PR-7679"],
        "CL-C": ["PR-7786"], "CL-K": ["PR-7732"], "CL-L": ["PR-7732"]}
def plan(f, m):
    rows, aw = orig(f, m); ids = {r["id"] for r in rows}
    for r in rows:
        if r["id"] in DEPS:
            r["depends_on"] = [{"id": d, "why": "declared", "on": []} for d in DEPS[r["id"]] if d in ids]
        if r["id"] == "PR-7787": r["bar"] = "film1"           # READINESS-STATE, scene 10
        if r["id"] in ("PR-7747", "PR-7546"): r["bar"] = "after"  # held until after the take; mockups only
        if r["stage"] in ("ready","to_shape") and r["id"] != "CL-AK": r["depends_on"] = r["depends_on"] + [{"id":"NIGHT","why":"declared","on":[]}]
    return rows, aw
fc.build_plan = plan
out, rows = fc.compute(f, std, meas, res, manual, None, None, levers=False)
print("A all of Film 1:", {b: (d["p50_ist"], d["p90_ist"], d["engine_status"], d["bounds_ok"], d["bounds"]["resource"], d["bounds"]["per_resource_h"]) for b, d in out["dates"].items() if b in ("film1","r1")})
print("plan problems", out["plan_problems"][:5])
print("chain", " -> ".join(f"{c['row']}:{c['task']}" for c in out["critical_chain"]["film1"]))
film = [r for r in rows if r["bar"] == "film1"]
print("film rows", len(film), "bugs to retest", sum(len(r["qa_rows"]) for r in film), [(r["id"], r["stage"], r.get("size"), len(r["qa_rows"])) for r in film])
shell = ["PR-7679","PR-7730","PR-7677","PR-7785","PR-7786","PR-7789","PR-7764","PR-7763","PR-7779","PR-7732","PR-7793","UI-8b","UI-3b"]
have = [i for i in shell if i in {r["id"] for r in rows}]
T = fc.task_times(std, meas)
cut = [r["id"] for r in film if r["id"] not in shell]
tasks, dates = fc.run_schedule(rows, T, res, now, {"film1": cut, "r1": [r["id"] for r in rows if r["bar"] in ("film1","r1")]})
for d in dates.values(): print("C without shell:", fc.ist(fc.iso(d["p50"])), fc.ist(fc.iso(d["p90"])), d["engine_status"], d["bounds_ok"])
tasks, dates = fc.run_schedule(rows, T, res, now, {"film1": have, "r1": [r["id"] for r in film]})
_, deps = fc.model_rows(rows, T)
by = {}
for t in tasks: by.setdefault(t["row"], []).append(t)
print("B shell first; whole shell:", fc.ist(fc.iso(dates["film1"]["p50"])), fc.ist(fc.iso(dates["film1"]["p90"])), "| film then:", fc.ist(fc.iso(dates["r1"]["p50"])), fc.ist(fc.iso(dates["r1"]["p90"])))
for i in have + ["PR-7787","PR-7788","PR-7792"]:
    if i not in by: continue
    end, ch = fc.explain_chain(tasks, deps, [i]); b = fc.ssq_buffer(ch)
    print("  part", i, "P50", fc.ist(now + timedelta(hours=end)), "P90", fc.ist(now + timedelta(hours=end + b)))
at8 = (datetime(2026,12,19,2,30,tzinfo=timezone.utc) - now).total_seconds()/60
m = {x["row"]: x["end"] for x in tasks if x["name"] == "merge"}
p50, p90, no = [], [], []
for r in film:
    if r["id"] not in m: continue
    mg = next(x for x in by[r["id"]] if x["name"] == "merge"); save = by[r["id"]]; by2 = [x for x in tasks if not (x["row"] == r["id"] and x["i"] > mg["i"])]
    end, ch = fc.explain_chain(by2, deps, [r["id"]]); e90 = (end + fc.ssq_buffer(ch))*60
    (p90 if e90 <= at8 else p50 if end*60 <= at8 else no).append(r["id"])
print("merged by 08:00 even at P90:", len(p90), p90); print("only at P50:", len(p50), p50); print("after 08:00:", len(no), no)
rt = [(x["row"], x["dur"]/30) for x in tasks if x["name"] == "retest" and x["row"] in {r["id"] for r in film}]
print("film retests ended by 08:00 (P50), bugs:", sum(round(x["dur"]/30) for x in tasks if x["name"]=="retest" and x["end"]<=at8 and x["row"] in {r["id"] for r in film}), "of", sum(round(d) for _, d in rt))
json.dump({"now": now.isoformat(), "dates": out["dates"], "id": out["id"]}, open(outp, "w"), default=str)
print(out["id"])
