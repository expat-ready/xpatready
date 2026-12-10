#!/bin/bash
# Test for trace-requirements.py's R1_ROW (Lead 97, 10 Dec): every row id shape the shaping sessions use is read as a
# Release 1 row (so task-spec.py writes its brief), and ids that are not rows stay out. Prints PASS/FAIL per case; exit 1 on any FAIL.
cd "$(dirname "$0")" || exit 2
python3 -I - <<'PY'
import importlib.util, sys
spec = importlib.util.spec_from_file_location("tr", "trace-requirements.py"); tr = importlib.util.module_from_spec(spec); spec.loader.exec_module(tr)
rows = ["PF-12", "FO-7s2", "CS-98s1", "AS-2c", "J-5", "PL-16c", "IR-2b", "B174",           # shapes read before
        "PF-11x-p2", "CS-W3-r1-links", "L-60-c", "L-60-u", "CSW4-hash", "PF11C-DEL",       # S1 shapes (Lead 97)
        "R1.22-later", "R1.107-later", "R1.57-j57a", "FOCUS-FRAME", "OPS-OUTBOX"]
not_rows = ["P-922", "LR-125", "R1.22", "A601", "B99xy", "pf-12", "QA", "PL-", "L-60-", "R1.22-"]
bad = 0
for i in rows:
    ok = bool(tr.R1_ROW.match(i)); bad += not ok; print(("PASS" if ok else "FAIL") + f"  {i} is a Release 1 row id")
for i in not_rows:
    ok = not tr.R1_ROW.match(i); bad += not ok; print(("PASS" if ok else "FAIL") + f"  {i} is not a row id")
print(f"{len(rows) + len(not_rows) - bad} passed, {bad} failed"); sys.exit(1 if bad else 0)
PY
