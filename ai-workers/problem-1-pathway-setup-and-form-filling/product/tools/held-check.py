#!/usr/bin/env python3
"""Held parts are never built (P-251, RULES.md row 99; memory-enforcement audit 27 Nov row 90, type (c); LR-155
rules-enforce-ci; Lead 19 on #4281, 29 Nov). The held list is product/design/held-parts.txt: one part per line,
"<HOLD-NN> | <part> | <source>". A PR whose title or body (stdin) names a HOLD- ID listed there is refused: a held part
waits for the product owner's ruling. Only HOLD-NN IDs are matched (whole word, any case); the short names inside a line
(E1-E6, G5, C11, X3) are not, as they clash with other items. An ID not in the file (released: its line deleted) passes.
    printf '%s\\n%s\\n' "$TITLE" "$BODY" | python3 -I product/tools/held-check.py [--list <file>]
Exit 0 none named · 1 a held part named (each, with the rule and the fix) · 2 the list is missing, unreadable, empty or
has a malformed or repeated line (fails closed, never "ok"). pr-rules runs it on every PR, records-only included (the list
is read from the PR's merge commit, its head on main, so a records PR that releases a part passes). Test: check-held-check.sh. US$0, no network."""
import argparse, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
LINE = re.compile(r"^(HOLD-[0-9]+)\s*\|\s*(\S[^|]*?)\s*\|\s*(\S.*?)\s*$")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", default=os.path.join(HERE, "..", "design", "held-parts.txt"))
    a = ap.parse_args()
    held = {}
    try:
        with open(a.list, encoding="utf-8") as f:
            for n, line in enumerate(f, 1):
                s = line.strip()
                if not s or s.startswith("#"):
                    continue
                m = LINE.match(s)
                if not m:
                    raise ValueError(f"line {n} is not '<HOLD-NN> | <part> | <source>': {s[:60]}")
                if m.group(1) in held:
                    raise ValueError(f"line {n}: {m.group(1)} is listed twice")
                held[m.group(1)] = m.group(2)
        if not held:
            raise ValueError("no held part listed")
        text = sys.stdin.read()
    except (OSError, ValueError, UnicodeDecodeError) as e:
        print(f"Rule P-251: held-check could not read the held list {os.path.relpath(a.list)} ({e}), so the PR was not "
              f"checked (fails closed, LR-043). Fix: correct design/held-parts.txt.")
        return 2
    named = sorted({m.upper() for m in re.findall(r"\bHOLD-[0-9]+\b", text, re.I)} & set(held), key=lambda x: int(x[5:]))
    if not named:
        print(f"held-check: the PR names none of the {len(held)} held parts")
        return 0
    for h in named:
        print(f"Rule P-251: the PR's title or body names {h} ({held[h]}), a part held until the product owner of SA-01B "
              f"rules; nobody builds it. Fix: take the held part out of this PR; if the hold was lifted, the tech lead "
              f"deletes its line in design/held-parts.txt first.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
