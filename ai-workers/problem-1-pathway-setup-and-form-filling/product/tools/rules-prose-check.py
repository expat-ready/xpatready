#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 84; P-611a; memory enforce-rules-not-text): every process rule the
Lead adds gets an enforcer in the same breath, or says why not. A RULES.md register row whose ID is new against the base
and whose "Enforced by" cell is a bare "prose" fails: write "prose (<why no code can check it, or the LR row that will>)",
or name the hook, CI step or script. Rows that already exist are never judged (82 bare prose rows predate this check).
Exit 0 holds; 1 a bare new prose row, each line "Rule P-611a: ... Fix: ..." (LR-051); 2 the base or RULES.md cannot be
read (fails closed). pr-rules runs it on every PR, records-only included.   ROOT env overrides the repository root.
  python3 -I product/tools/rules-prose-check.py --base HEAD^1        Test: check-rules-prose-check.sh. US$0, no network."""
import argparse, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("ROOT") or os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
RULES = "ai-workers/problem-1-pathway-setup-and-form-filling/product/RULES.md"
ROW = re.compile(r"^\| ([A-Z]+-[0-9A-Za-z.]+) \|")


def rows(text):
    out = {}
    for l in text.split("\n"):
        m = ROW.match(l)
        if m and l.count("|") >= 5:
            out.setdefault(m.group(1), [c.strip() for c in l.split("|")[1:-1]])
    return out


def main():
    a = argparse.ArgumentParser(); a.add_argument("--base", required=True); o = a.parse_args()
    try:
        head = open(os.path.join(ROOT, RULES), encoding="utf-8").read()
    except OSError as e:
        print(f"Rule P-611a: rules-prose-check cannot read {RULES} ({type(e).__name__}), so no new rule was checked (fails closed). Fix: run it from a full checkout.")
        return 2
    r = subprocess.run(["git", "-C", ROOT, "show", f"{o.base}:{RULES}"], capture_output=True, text=True)
    if r.returncode and "does not exist" not in r.stderr and "exists on disk, but not in" not in r.stderr:
        print(f"Rule P-611a: rules-prose-check cannot read {RULES} at {o.base} ({(r.stderr.strip() or 'git failed').splitlines()[0][:80]}), so no new rule was checked (fails closed). Fix: fetch the base (fetch-depth 2 or more).")
        return 2
    old = rows(r.stdout if not r.returncode else "")
    bad = [(i, c) for i, c in rows(head).items() if i not in old and len(c) >= 3 and re.fullmatch(r"prose\.?", c[2], re.I)]
    for i, c in bad:
        print(f"Rule P-611a: RULES.md row {i} is new and its Enforced by is a bare \"prose\": every rule the Lead adds names its "
              "enforcer or says why none can be written (audit 27 Nov row 84). Fix: name the hook, CI step or script, or write "
              "\"prose (<why no code can check it>)\" or \"prose (LR-NNN owed)\".")
    if not bad:
        print(f"rules-prose-check: no new RULES.md row with a bare prose enforcer (base {o.base})")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
