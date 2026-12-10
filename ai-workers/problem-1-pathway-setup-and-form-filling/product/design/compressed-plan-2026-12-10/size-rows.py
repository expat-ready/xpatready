#!/usr/bin/env python3
# Size every open Essential row of the completion register (AI-workers track left out, P-989) for the compressed plan.
# Read-only. Inputs: the register CSV at a commit (default 6447a254db, PR #6216 head) and the cut list rows.csv on origin/main.
#   git fetch origin refs/pull/6216/head   (once, if 6447a254db is missing)
#   python3 -I <this file> [--register 6447a254db] [--list]
# Unit = lane-day as the cut list defines it (one in-flight branch-day, first commit -> merge; S 0.5, M 1.5, L 3).
# Sources of each size, in order: (1) the cut list's own lane-days for the row (design/cutlist-forecast-2026-12-10/rows.csv);
# (2) a spike or shaping page that sized the row (AG7109 build rows 9 Dec: 10 lane-days; AG17/CP9 rows 8 Dec: 26 lane-days);
# (3) the table SIZE below: the Lead-style estimate by the nearest measured analogue, marked est. in the plan.
import argparse, csv, io, subprocess, collections as C
P = "ai-workers/problem-1-pathway-setup-and-form-filling/product/design/"
a = argparse.ArgumentParser(); a.add_argument("--register", default="6447a254db"); a.add_argument("--list", action="store_true"); o = a.parse_args()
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
rows = [x for x in reg if x["Status"] not in ("Done", "Dropped") and x["Essential"].startswith("yes") and not x["Track"].startswith("AI workers")]
ag17 = [x for x in rows if x["Source IDs"].startswith("AG17-")]; cp9 = [x for x in rows if x["Source IDs"].startswith("CP9-")]
out, miss = [], []
for x in rows:
    s = (x["Source IDs"].split() or [""])[0]
    if x["Status"] == "Founder step": d, k, src = 0.0, "founder", "founder step"
    elif s in cut: c = cut[s]; d, k, src = float(c["lane-days"] or 0), ("new" if c["size"] != "0" else "fix"), f"cut list {c['size']}"
    elif s in SPIKE: d, k, src = SPIKE[s], "new", "AG7109 build rows"
    elif s.startswith("AG17-"): d, k, src = 18 / len(ag17), "new", "AG17/CP9 rows (18 for AG-17)"
    elif s.startswith("CP9-"): d, k, src = 8 / len(cp9), "new", "AG17/CP9 rows (8 for CP-9)"
    elif s in SIZE: d, k = SIZE[s]; src = "est. analogue"
    else: miss.append(x["ID"] + " " + s); continue
    out.append(dict(id=x["ID"], src=s, track=x["Track"], st=x["Status"], d=d, k=k, how=src, demo=x["ID"] in DEMO))
if miss: raise SystemExit("unsized rows: " + ", ".join(miss))
T = C.defaultdict(lambda: [0, 0.0, 0, 0]); K = C.defaultdict(lambda: [0, 0.0])
for r in out:
    t = T[r["track"]]; t[0] += 1; t[1] += r["d"]; t[2] += r["st"] == "Not shaped"; t[3] += r["k"] == "founder"
    K[r["k"]][0] += 1; K[r["k"]][1] += r["d"]
print(f"open essential rows in scope (AI workers out): {len(out)}; lane-days {sum(r['d'] for r in out):.1f}")
for k, v in sorted(T.items(), key=lambda i: -i[1][1]): print(f"  {k}: {v[0]} rows, {v[1]:.1f} lane-days, not shaped {v[2]}, founder steps {v[3]}")
for k, v in sorted(K.items()): print(f"  class {k}: {v[0]} rows, {v[1]:.1f} lane-days")
dm = [r for r in out if r["demo"]]; print(f"  demo-critical (post-110-plan 1.1): {len(dm)} rows, {sum(r['d'] for r in dm):.1f} lane-days")
H = C.Counter(r["how"].split(" ")[0] for r in out); print("  size source:", dict(H))
if o.list:
    for r in out: print(f"{r['id']},{r['src']},{r['track'][:28]},{r['st']},{r['k']},{r['d']},{r['how']}{',demo' if r['demo'] else ''}")
