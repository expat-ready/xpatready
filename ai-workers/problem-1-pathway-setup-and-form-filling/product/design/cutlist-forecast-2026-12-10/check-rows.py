#!/usr/bin/env python3
# Cut list check (CUTLIST-MUST, 10 Dec 2026): every Must id that no row or capability cites (triage bin=Must, built?=No)
# appears in exactly one row of rows.csv, and no other id does. Read-only. Run from the repository root:
#   python3 -I ai-workers/problem-1-pathway-setup-and-form-filling/product/design/cutlist-forecast-2026-12-10/check-rows.py
import csv, collections, os, sys
H = os.path.dirname(os.path.abspath(__file__))
tri = os.path.join(H, "..", "requirements-triage-2026-12-08", "triage.csv")
want = [r["id"] for r in csv.DictReader(open(tri)) if r["bin"] == "Must" and r["built?"] == "No"]
rows = list(csv.DictReader(open(os.path.join(H, "rows.csv"))))
seen = collections.Counter(i for r in rows for i in r["ids"].split())
codes = collections.Counter(r["row"] for r in rows)
dup = sorted(i for i, n in seen.items() if n > 1)
missing = sorted(set(want) - set(seen))
extra = sorted(set(seen) - set(want))
dupcodes = sorted(c for c, n in codes.items() if n > 1)
print(f"triage Must ids with built?=No: {len(want)} (unique {len(set(want))})")
print(f"rows: {len(rows)}; ids in rows: {sum(seen.values())} (unique {len(seen)})")
print(f"missing: {len(missing)} {missing[:10]}")
print(f"in more than one row: {len(dup)} {dup[:10]}")
print(f"not in the 1,106: {len(extra)} {extra[:10]}")
print(f"duplicate row codes: {len(dupcodes)} {dupcodes[:10]}")
by = collections.defaultdict(lambda: [0, 0, 0.0])
for r in rows:
    k = r["proposal"] + (" · cite only" if r["size"] == "0" else "")
    by[k][0] += 1; by[k][1] += len(r["ids"].split()); by[k][2] += float(r["lane-days"])
for k in sorted(by):
    print(f"{k}: {by[k][0]} rows, {by[k][1]} ids, {by[k][2]:g} lane-days")
ok = len(want) == len(set(want)) == len(seen) == sum(seen.values()) and not (missing or dup or extra or dupcodes)
print("PASS" if ok else "FAIL")
sys.exit(0 if ok else 1)
