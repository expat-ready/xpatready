#!/usr/bin/env python3
"""IR8-PIN-CHECK (CR-833, CR-834; IR-8 concept BR-1: the Trust page never says more than qa says).

tests/check_ir8_trust_claims.ts pins qa's statuses in `PINNED` on purpose (a suite reading qa's list would make every qa
verdict a code change). This records-side tool notices when they drift: it reads `PINNED` from that test and the Status
column of qa/CAPABILITIES.md and names each pinned row whose status differs, or that is not a row in qa's list.

  python3 -I product/tools/trust-pin-check.py [--test <ts file>] [--caps <md file>]
Exit 0: every pinned row agrees. Exit 1: one "TRUST PIN: ..." line per mismatch. Exit 2: a file or PINNED cannot be read.
TRUST_PIN_TEST and TRUST_PIN_CAPS (environment) replace the default paths, so a test can point check-docs.sh at a
scratch copy. Standard library only. Test: product/tools/test_trust_pin_check.py.
"""
import argparse
import os
import re
import sys

PRODUCT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_TEST = os.path.join(os.path.dirname(PRODUCT), "prototype", "studio", "tests", "check_ir8_trust_claims.ts")
DEFAULT_CAPS = os.path.join(PRODUCT, "qa", "CAPABILITIES.md")


def pinned(text):
    """The PINNED map of the test file: {row: status}; None when there is no PINNED object."""
    m = re.search(r"const\s+PINNED\b[^=]*=\s*\{(.*?)\};", text, re.S)
    if not m:
        return None
    return dict(re.findall(r'"([^"]+)"\s*:\s*"([^"]*)"', m.group(1)))


def qa_statuses(text):
    """{row: status} from every table of qa's list that has a Status column (the first row of an id wins). A row whose cell
    count differs from its header's is left out: its Status cell cannot be told (qa's C table header has one cell fewer)."""
    out, col, width = {}, None, 0
    for line in text.splitlines():
        if not line.startswith("|"):
            col = None  # a table ends at its first non-table line
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if "Status" in cells:
            col, width = cells.index("Status"), len(cells)
            continue
        if col is None or set(cells[0]) <= set("-: ") or len(cells) != width:
            continue
        out.setdefault(cells[0], cells[col])
    return out


def problems(pins, caps, test_name, caps_name):
    out = []
    for row, want in pins.items():
        if row not in caps:
            out.append(f"TRUST PIN: {row} is pinned {want} in {test_name}, but it is not a row in {caps_name}")
        elif caps[row] != want:
            out.append(f"TRUST PIN: {row} is pinned {want} in {test_name}, but qa says {caps[row]} in {caps_name}: "
                       "update PINNED (and the Trust page claim it backs) to qa's status")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--test", default=os.environ.get("TRUST_PIN_TEST") or DEFAULT_TEST)
    ap.add_argument("--caps", default=os.environ.get("TRUST_PIN_CAPS") or DEFAULT_CAPS)
    a = ap.parse_args()
    try:
        with open(a.test, encoding="utf-8") as f:
            pins = pinned(f.read())
        with open(a.caps, encoding="utf-8") as f:
            caps = qa_statuses(f.read())
    except OSError as e:
        print(f"trust-pin-check: cannot read {e.filename}: {e.strerror}", file=sys.stderr)
        return 2
    if not pins:
        print(f"trust-pin-check: no PINNED rows in {a.test}", file=sys.stderr)
        return 2
    found = problems(pins, caps, os.path.basename(a.test), os.path.basename(a.caps))
    for p in found:
        print(p)
    if found:
        return 1
    print(f"trust pins: {len(pins)} pinned rows agree with qa's list")
    return 0


if __name__ == "__main__":
    sys.exit(main())
