#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 84; P-611a; memory enforce-rules-not-text): every process rule the
Lead adds gets an enforcer in the same breath, or says why not. A register row (RULES.md or a rules/*.md side file) whose ID is in
neither at the base and whose "Enforced by" cell is a bare "prose" (or "prose ()") fails: write "prose (<why no code can check it, or the LR row that will>)",
or name the hook, CI step or script. Rows that already exist anywhere are never judged (82 bare prose rows predate this check), nor IDX index rows (register-legend.md) or fold rows that
point to text kept elsewhere (`rules/<file>.md`, "in DECISIONS", "word for word": moves under the size wall).
Exit 0 holds; 1 a bare new prose row, each line "Rule P-611a: ... Fix: ..." (LR-051); 2 the base or RULES.md cannot be
read (fails closed). pr-rules runs it on every PR, records-only included.   ROOT env overrides the repository root.
  python3 -I product/tools/rules-prose-check.py --base HEAD^1        Test: check-rules-prose-check.sh. US$0, no network."""
import argparse, glob, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("ROOT") or os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
PROD = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
RULES = f"{PROD}/RULES.md"
ID = re.compile(r"^[A-Z]+-[0-9A-Za-z.]+$")
# A fold or index row points to rule text kept elsewhere (a word-for-word move under the size wall): not a new rule.
POINTER = re.compile(r"`rules/[\w.-]+\.md`|\bin DECISIONS\b|\bword for word\b", re.I)


def rows(text):
    """{id: cells} of every register row, cells split and trimmed as check-docs.sh's awk does."""
    out = {}
    for l in text.split("\n"):
        if not l.startswith("|") or l.count("|") < 5:
            continue
        c = [x.strip() for x in l.split("|")[1:-1]]
        if len(c) >= 3 and ID.match(c[0]):
            out.setdefault(c[0], c)
    return out


def git(*a):
    return subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True)


def main():
    a = argparse.ArgumentParser(); a.add_argument("--base", required=True); o = a.parse_args()
    head_files = [RULES] + sorted(os.path.relpath(p, ROOT) for p in glob.glob(os.path.join(ROOT, PROD, "rules", "*.md")))
    try:
        head = {f: open(os.path.join(ROOT, f), encoding="utf-8").read() for f in head_files}
    except OSError as e:
        print(f"Rule P-611a: rules-prose-check cannot read {RULES} or a rules/ side file ({type(e).__name__}), so no new rule was checked (fails closed). Fix: run it from a full checkout.")
        return 2
    r = git("show", f"{o.base}:{RULES}")
    if r.returncode:
        print(f"Rule P-611a: rules-prose-check cannot read {RULES} at {o.base} ({(r.stderr.strip() or 'git failed').splitlines()[0][:80]}), so no new rule was checked (fails closed). Fix: fetch the base (fetch-depth 2 or more); a PR that moves RULES.md needs the tech lead's read.")
        return 2
    old = set(rows(r.stdout))
    ls = git("ls-tree", "--name-only", f"{o.base}", f"{PROD}/rules/")
    for f in (ls.stdout.split() if not ls.returncode else []):
        if f.endswith(".md"):
            old |= set(rows(git("show", f"{o.base}:{f}").stdout))
    bad = []
    for f, text in head.items():
        for i, c in rows(text).items():
            if i in old or i.startswith("IDX-") or POINTER.search(c[1]):
                continue
            if re.fullmatch(r"prose\.?(\s*\(\s*\))?", c[2], re.I):
                bad.append((i, f))
    for i, f in bad:
        print(f"Rule P-611a: {os.path.basename(f)} row {i} is new and its Enforced by is a bare \"prose\": every rule the Lead adds "
              "names its enforcer or says why none can be written (audit 27 Nov row 84). Fix: name the hook, CI step or script, "
              "or write \"prose (<why no code can check it>)\" or \"prose (LR-NNN owed)\".")
    if not bad:
        print(f"rules-prose-check: no new register row with a bare prose enforcer (base {o.base})")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
