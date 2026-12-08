#!/usr/bin/env python3
"""L-PIPE9 P10 (P-946): the suites a change's risk calls for, from risk-suites.tsv beside this file.
   git diff --name-only A...B | python3 -I product/tools/risk-suites.py     "<suite>\t<reason>" per suite, sorted
   python3 -I product/tools/risk-suites.py --check                         every line parses, every suite exists
run-suites.sh --changed adds these to its pick (never to "every suite", which already holds them). Exit 2 when the map
cannot be read or a line is wrong (run-suites.sh then runs no suite and says so: fails closed). Reads files only, US$0.
A 4th column "full" marks a line whose paths also take the full set on a PR (full-suites-when.py reads it).
Test: check-risk-suites.sh."""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.path.normpath(os.path.join(HERE, "..", "..", "prototype", "studio", "tests"))


def load(path=None):
    rows = []
    for n, raw in enumerate(open(path or os.environ.get("RISK_SUITES_MAP") or os.path.join(HERE, "risk-suites.tsv"), encoding="utf-8"), 1):
        line = raw.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) not in (3, 4) or not parts[0] or not parts[2].strip() or parts[3:] not in ([], ["full"]):
            raise ValueError(f"line {n}: not '<class>\\t<regex>\\t<suites>[\\tfull]'")
        try:
            rx = re.compile(parts[1], re.I)
        except re.error as e:
            raise ValueError(f"line {n}: bad regex ({e})")
        suites = parts[2].split()
        bad = [s for s in suites if not re.fullmatch(r"check_[A-Za-z0-9_.-]+\.(ts|cjs)", s)]
        if bad:
            raise ValueError(f"line {n}: not a suite name: {' '.join(bad)}")
        rows.append((parts[0], rx, suites, n))
    if not rows:
        raise ValueError("no line")
    return rows


def pick(files, rows):
    out = {}
    for f in files:
        for cls, rx, suites, _ in rows:
            if rx.search(f):
                for s in suites:
                    out.setdefault(s, f"risk {cls}: {f}")
    return out


def main(argv):
    try:
        rows = load()
    except (OSError, ValueError) as e:
        print(f"risk-suites: the map cannot be read: {e}", file=sys.stderr); return 2
    if argv[:1] == ["--check"]:
        missing = sorted({s for _, _, ss, _ in rows for s in ss if not os.path.isfile(os.path.join(TESTS, s))})
        if missing:
            print(f"risk-suites: {len(missing)} suite(s) named in risk-suites.tsv do not exist: {' '.join(missing)}"); return 1
        print(f"risk-suites: {len(rows)} line(s), {len({s for _, _, ss, _ in rows for s in ss})} suite(s), all present"); return 0
    files = [l.strip() for l in sys.stdin if l.strip()]
    for s, why in sorted(pick(files, rows).items()):
        print(f"{s}\t{why}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
