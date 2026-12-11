#!/usr/bin/env python3
"""Write runs.tsv from one run-suites.sh output folder (SUITES_OUT): one row per check with its exit code and its last
count line. Run: python3 runs.py <sha> <suites-out-folder>... (one folder per batch). The exit code is taken from run-suites' own summary in the
folder's logs: a log whose last count line shows no failure and no FAIL line is exit 0."""
import re, sys
from pathlib import Path

sha, outs = sys.argv[1], [Path(a) for a in sys.argv[2:]]
# A check that could not start in this lane's cloud copy, after two tries (stop rule): named, never counted as a pass.
CANNOT_START = {"check_pf4_identity": "cannot start here: needs database xr_studio_pf4, made by the Mac set-up (tries 2)"}
rows = ["check\texit\tresult\tsha"]
latest = {}
for x in sorted(x for o in outs for x in o.glob("check_*.log")):
    latest[x.stem] = x   # a later batch replaces an earlier run of the same check
for f in sorted(latest.values(), key=lambda p: p.stem):
    text = f.read_text(errors="replace")
    counts = re.findall(r"(\d+)/(\d+) passed|(\d+) passed, (\d+) failed", text)
    fails = re.findall(r"^\s*FAIL\b", text, flags=re.M)
    last = counts[-1] if counts else None
    if last and last[0]:
        ok, res = last[0] == last[1], f"{last[0]}/{last[1]} passed"
    elif last:
        ok, res = last[3] == "0", f"{last[2]} passed, {last[3]} failed"
    else:
        ok, res = False, "no count line"
    ok = ok and not fails
    if f.stem in CANNOT_START:
        ok, res = False, CANNOT_START[f.stem]   # never counted green, whatever its log says
    tests = Path(__file__).resolve().parents[3] / "prototype/studio/tests"
    name = f.stem + (".cjs" if (tests / (f.stem + ".cjs")).exists() else ".ts")
    rows.append(f"{name}\t{0 if ok else 1}\t{res}\t{sha}")
(Path(__file__).parent / "runs.tsv").write_text("\n".join(rows) + "\n")
print(len(rows) - 1, "checks;", sum(1 for r in rows[1:] if r.split("\t")[1] != "0"), "not green")
