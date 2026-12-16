#!/usr/bin/env python3
# MoSCoW class, size, pipeline stage and wave for EVERY open row of the completion register (compressed plan v2,
# founder 10 Dec ~06:1x IST via Founder desk 22: "create Must / Should / Could for every open row").
# Read-only on git; writes only the side CSV named by --csv. Inputs: the register CSV at a commit (default 64fe77c214,
# PR #6236 head, 906 rows) and the cut list rows.csv on origin/main.
#   git fetch origin refs/pull/6236/head   (once, if 64fe77c214 is missing)
#   python3 -I <this file> [--register 64fe77c214] [--csv moscow.csv] [--list]
# Unit = lane-day as the cut list defines it (one in-flight branch-day, first commit -> merge; S 0.5, M 1.5, L 3).
# Size source, in order: founder step = 0; the cut list's own lane-days; a spike or shaping page (AG7109 rows 9 Dec;
# AG17/CP9 rows 8 Dec); the SIZE table (est. by nearest measured analogue); else DEFAULT by track (est., unsized rows
# outside the Essential set: the Lead re-sizes at shaping).
# MoSCoW rules, first match wins (stated in design/compressed-plan.md section 2):
#  Won't now: tagged "AI worker" (P-989), or in the AI-workers track and not marked essential, or the cut list says Won't.
#  Must: demo-ready set; or essential in Release 1 capability / Production deploy / Production look / Investor demo;
#        or founder scope P-954/P-955/P-956 (Charter V2); or a founder step in those tracks.
#  Should: any other essential row (golden-journey rows, ADOPT, Pathway Configurator, AI rows for the built assists);
#          and Lab clean-up (the founder asked for the clean-up in parallel).
#  Could: everything else (stale, no golden journey, moved in by P-967 only, follow-ups, cut list Later).
import argparse, csv, io, subprocess, collections as C
P = "ai-workers/problem-1-pathway-setup-and-form-filling/product/design/"
a = argparse.ArgumentParser(); a.add_argument("--register", default="64fe77c214"); a.add_argument("--csv"); a.add_argument("--list", action="store_true"); o = a.parse_args()
g = lambda *x: subprocess.run(["git", *x], capture_output=True, text=True, check=True).stdout
reg = list(csv.DictReader(io.StringIO(g("show", f"{o.register}:{P}completion-register.csv"))))
cut = {x["row"]: x for x in csv.DictReader(io.StringIO(g("show", f"origin/main:{P}cutlist-forecast-2026-12-10/rows.csv")))}
S, M, L = 0.5, 1.5, 3.0
SPIKE = {"AG7109-E1": 1.5, "AG7109-ER": 1.5, "AG7109-E2": 1.5, "AG7109-E3": 1.0, "AG7109-E4": 1.0, "AG7109-AD": 2.0, "B170f": 1.5}
# est. by analogue; source id -> (lane-days, class). Classes: fix = built, a defect or proof gap; new = new build;
# lead = records/Lead work; clock = needs an outside party's clock as well (verification, DNS, keys, Mac Adobe).
SIZE = {
 # Release 1 capability
 "R1.5": (S, "fix"), "QA-1060": (S, "fix"), "R1.52-F3b": (S, "fix"), "SCAN-MULTIPART": (S, "fix"), "PF-11x-p2": (M, "fix"),
 "FOCUS-FRAME": (S, "fix"), "CS-W4-party": (S, "fix"), "CS-W3-r1-links": (S, "fix"), "CSW4-hash": (S, "fix"), "PF11C-DEL": (S, "fix"),
 "L-60-c": (S, "fix"), "L-60-s": (S, "fix"), "L-60-t": (S, "fix"), "L-60-u": (S, "fix"), "L-60-n": (S, "fix"),
 "R1.57-j57a": (S, "fix"), "R1.57-j57b": (S, "fix"), "R1-RESORT": (S, "lead"),
 "R1.112-later": (M, "clock"), "R1.54-later": (S, "new"), "R1.91-later": (L, "new"), "R1.57-later": (M, "new"),
 "R1.43-later": (L, "clock"), "R1.22-later": (M, "new"), "R1.98-later": (13.5, "new"), "R1.120-later": (M, "new"),
 "R1.62-later": (M, "new"), "R1.52-later": (L, "clock"), "R1.107-later": (M, "new"),
 # Pathway Configurator studio
 "C6.6": (M, "new"), "B174": (S, "fix"), "ADOBE-2a": (S, "clock"), "ADOBE-2": (4.0, "clock"), "FORMS-80": (M, "lead"), "TRK-8D-52": (S, "fix"),
 # Production look
 "PL-16b": (S, "fix"), "PL-1": (M, "fix"), "PL-2": (M, "new"), "PL-4": (M, "clock"), "PL-5": (S, "new"), "PL-8": (M, "new"), "PL-9": (L, "new"),
 "PL-10": (M, "new"), "PL-11": (L, "fix"), "PL-12": (M, "new"), "PL-13": (S, "fix"), "PL-16": (M, "fix"), "PL-17": (M, "new"), "PL-16c": (S, "fix"), "P-922": (S, "lead"),
 # Best of the team: adopt
 "ADOPT-02": (L, "new"), "ADOPT-03": (S, "new"), "ADOPT-04": (S, "new"), "ADOPT-05": (M, "new"), "ADOPT-06": (M, "new"), "ADOPT-07": (M, "new"),
 "ADOPT-08": (M, "new"), "ADOPT-09": (L, "new"), "ADOPT-10": (M, "new"), "ADOPT-11": (S, "new"), "ADOPT-12": (L, "new"), "ADOPT-13": (M, "new"),
 "ADOPT-14": (M, "new"), "ADOPT-16": (S, "new"), "ADOPT-17": (S, "new"), "ADOPT-18": (S, "new"), "ADOPT-19": (S, "new"), "ADOPT-20": (L, "new"),
 "ADOPT-21": (M, "new"), "ADOPT-22": (M, "new"), "ADOPT-24": (L, "new"), "ADOPT-25": (M, "new"), "ADOPT-26": (M, "new"), "ADOPT-28": (M, "new"),
 "ADOPT-29": (S, "new"), "ADOPT-32": (M, "new"), "ADOPT-33": (M, "new"), "ADOPT-35": (M, "new"), "ADOPT-36": (M, "new"),
 # Production deploy and outside accounts (founder steps are 0 lane-days)
 "DD-3": (M, "new"), "DD-5": (M, "clock"), "STAGING-DOMAIN": (S, "clock"), "DEPLOY-ENV-PRECHECK": (S, "fix"), "PF-4pcog": (M, "clock"),
 "D6-54": (S, "fix"), "D6-nit": (S, "lead"), "PROD-0": (S, "lead"), "PROD-11": (M, "clock"), "A606-3": (S, "clock"),
 # Investor demo and team-code comparison
 "N-LIFT": (S, "lead"), "IR-2": (M, "new"), "IR-4": (M, "new"), "IR-7": (M, "new"), "IR-2b": (S, "fix"), "IR-2c": (M, "new"), "IR-2d": (S, "new"),
 "IR-12": (S, "fix"), "IR-13": (S, "new"), "IR-14": (S, "fix"), "PL-6": (S, "lead"), "PL-14": (S, "lead"), "IR8-PIN-CHECK": (S, "fix"),
 "TRUST-N1": (S, "fix"), "A395": (S, "lead"), "DEMO-DATE": (S, "lead"), "DEMO-SCRIPT": (S, "lead"), "DEMO-REHEARSAL": (S, "lead"),
 "CMP-DATA": (M, "lead"), "CMP-REPORT": (S, "lead"),
 # Additional requirements not in the cut list
 "DRIVE-SYNC": (S, "lead"), "BUILD-ORDERS": (M, "lead"),
}
DEMO = {"CR-001","CR-005","CR-359","CR-345","CR-347","CR-346","CR-812","CR-822","CR-823","CR-824","CR-826","CR-828","CR-814","CR-817","CR-836","CR-837","CR-838","CR-839","CR-830"}
DEFAULT = {"Release 1 capability": S, "Pathway Configurator studio": S, "Lab clean-up (build pipeline)": S,
 "Best of the team: adopt from the partner build": M, "Additional requirements (triage, cut list, P-967 re-sort)": M,
 "AI workers (guardrailed automation)": S, "Investor demo & team-code comparison": S, "Production look (PL)": M,
 "Production deploy & outside accounts": S}
MUST_TRACKS = ("Release 1 capability", "Production deploy & outside accounts", "Production look (PL)", "Investor demo & team-code comparison")
rows = [x for x in reg if x["Status"] not in ("Done", "Dropped")]
ag17 = [x for x in rows if x["Source IDs"].startswith("AG17-")]; cp9 = [x for x in rows if x["Source IDs"].startswith("CP9-")]
def size(x):
    s = (x["Source IDs"].split() or [""])[0]
    if x["Status"] == "Founder step": return 0.0, "founder", "founder step"
    if s in cut: c = cut[s]; return float(c["lane-days"] or 0), ("new" if c["size"] != "0" else "fix"), "cut list " + c["size"]
    if s in SPIKE: return SPIKE[s], "new", "AG7109 build rows"
    if s.startswith("AG17-"): return 18 / len(ag17), "new", "AG17/CP9 rows"
    if s.startswith("CP9-"): return 8 / len(cp9), "new", "AG17/CP9 rows"
    if s in SIZE: d, k = SIZE[s]; return d, k, "est. analogue"
    return DEFAULT[x["Track"]], "unsized", "default est."
def moscow(x):
    e, t, s = x["Essential"], x["Track"], (x["Source IDs"].split() or [""])[0]
    if e.startswith("AI worker") or (t.startswith("AI workers") and not e.startswith("yes")) or (s in cut and cut[s]["proposal"].startswith("Won")): return "Won't now"
    if x["Demo-ready set"] == "yes": return "Must"
    if e.startswith("yes") and (t in MUST_TRACKS or "P-954" in e): return "Must"
    if x["Status"] == "Founder step" and t in MUST_TRACKS: return "Must"
    if e.startswith("yes") or t.startswith("Lab clean-up"): return "Should"
    return "Could"
def stage(x): return {"Not shaped": "1 shape", "Ready": "2 build", "In flight": "2 build", "Founder step": "founder"}[x["Status"]]
CHAIN = ("AG17-", "CP9-", "AG7109-", "B170f", "R1.98-later")
def wave(x, m, k):
    s = (x["Source IDs"].split() or [""])[0]
    if m in ("Won't now",): return "-"
    if x["ID"] in DEMO or x["Demo-ready set"] == "yes": return "W1 visible: demo"
    if k in ("fix", "founder") or x["Status"] in ("Ready", "In flight"): return "W1 visible: fixes and ready rows"
    if x["Track"] in ("Production deploy & outside accounts", "Production look (PL)") or x["Track"].startswith("Lab clean-up"): return "W2 production-ready and clean-up"
    if s.startswith(CHAIN): return "W2 chains (start first, critical path)"
    if m == "Could": return "W4 Could (after Must+Should)"
    return "W3 new build"
out = []
for x in rows:
    d, k, how = size(x); m = moscow(x)
    out.append(dict(ID=x["ID"], source=(x["Source IDs"].split() or [""])[0], track=x["Track"], status=x["Status"], moscow=m,
                    kind=k, lane_days=round(d, 2), size_source=how, stage=stage(x), wave=wave(x, m, k), demo="yes" if x["ID"] in DEMO else ""))
print(f"register {o.register}: {len(reg)} rows, {len(out)} open")
cls = ["Must", "Should", "Could", "Won't now"]
K = C.defaultdict(lambda: [0, 0.0, 0, 0])
for r in out: v = K[r["moscow"]]; v[0] += 1; v[1] += r["lane_days"]; v[2] += r["status"] == "Not shaped"; v[3] += r["status"] == "Founder step"
for c in cls: v = K[c]; print(f"  {c}: {v[0]} rows, {v[1]:.1f} lane-days, not shaped {v[2]}, founder steps {v[3]}")
print("  by track (Must/Should/Could/Won't now rows; Must+Should lane-days):")
T = C.defaultdict(lambda: C.Counter()); TD = C.Counter()
for r in out:
    T[r["track"]][r["moscow"]] += 1
    if r["moscow"] in ("Must", "Should"): TD[r["track"]] += r["lane_days"]
for t in sorted(T, key=lambda t: -TD[t]): print(f"    {t}: " + "/".join(str(T[t][c]) for c in cls) + f"; {TD[t]:.1f}")
W = C.defaultdict(lambda: [0, 0.0])
for r in out:
    if r["moscow"] != "Won't now": W[r["wave"]][0] += 1; W[r["wave"]][1] += r["lane_days"]
print("  by wave (Must+Should+Could):"); [print(f"    {w}: {v[0]} rows, {v[1]:.1f} lane-days") for w, v in sorted(W.items())]
dm = [r for r in out if r["demo"]]; print(f"  demo-critical rows: {len(dm)}, {sum(r['lane_days'] for r in dm):.1f} lane-days: " + " ".join(f"{r['ID']}={r['source']}" for r in dm))
ess = [r for r in out if r["moscow"] in ("Must", "Should")]; print(f"  Must+Should: {len(ess)} rows, {sum(r['lane_days'] for r in ess):.1f} lane-days; sized by default est.: {sum(r['size_source']=='default est.' for r in ess)}")
if o.csv:
    with open(o.csv, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0])); w.writeheader(); w.writerows(out)
    print(f"  wrote {o.csv}")
if o.list:
    for r in out: print(",".join(str(v) for v in r.values()))
