#!/usr/bin/env python3
"""eslint's JSON answer, judged (LR-083; blocking since L-PIPE9 P7, P-946: ci job gates). A finding beyond the studio's
eslint-suppressions.json fails, exit 1, each named as an annotation on its file (the first 200) and counted by rule in
the summary; eslint's own failure (exit 2: a config or crash) or no readable answer is exit 2, never "0 findings".
   python3 -I product/tools/eslint-report.py <eslint.json> <eslint's exit code> [summary file]
Test: check-quality-gates.sh."""
import collections, json, os, sys


def main(path, rc, summary):
    out = open(summary, "a", encoding="utf-8") if summary else sys.stdout
    try:
        d = json.load(open(path, encoding="utf-8"))
        assert isinstance(d, list)
    except (OSError, ValueError, AssertionError) as e:
        print(f"### eslint (LR-083, blocking)\n\neslint gave no report (exit {rc}, {type(e).__name__}): nothing was judged.", file=out)
        print(f"::error title=eslint (LR-083)::no report (exit {rc})"); return 2
    c = collections.Counter(m.get("ruleId") or "(parse or directive)" for f in d for m in f["messages"])
    n = sum(c.values()); files = sum(1 for f in d if f["messages"])
    print("### eslint (LR-083, blocking)\n", file=out)
    print(f"{n} finding(s) in {files} file(s) beyond eslint-suppressions.json (exit {rc}).", file=out)
    for r, k in c.most_common(15):
        print(f"* `{r}`: {k}", file=out)
    print("\nFix each finding. A held finding a change fixed is not reported; to shrink the baseline: `npx eslint . --prune-suppressions` in the studio folder, then commit eslint-suppressions.json.", file=out)
    shown = 0
    for f in d:
        for m in f["messages"]:
            if shown < 200:
                rel = os.path.relpath(f["filePath"], os.environ.get("GITHUB_WORKSPACE", "."))
                print("::error file=%s,line=%s::%s (%s)" % (rel, m.get("line", 1), m["message"].replace("\n", " ")[:300], m.get("ruleId"))); shown += 1
    if n:
        print(f"FAIL  eslint: {n} finding(s) beyond the baseline"); return 1
    if str(rc) not in ("0", "1"):
        print(f"FAIL  eslint exited {rc} with no finding (a config error or a crash)"); return 2
    print("PASS  eslint: no finding beyond the baseline"); return 0


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    sys.exit(main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else ""))
