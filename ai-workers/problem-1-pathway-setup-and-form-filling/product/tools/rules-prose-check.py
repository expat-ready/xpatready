#!/usr/bin/env python3
"""A new prose rule names its enforcer-to-be or why there is none (P-611a; memory enforce-rules-not-text: every process
rule the Lead recommends gets an enforcer in the same breath; memory-enforcement audit 27 Nov rows 83-84, type (c);
LR-155 rules-enforce-ci).
check-docs.sh accepts `prose` in RULES.md's Enforced-by cell, so a new rule could land as text only and stay that way
unseen (the audit found 16 such rules). This reads RULES.md at <base> and <head>. A row whose Enforced-by cell starts with
`prose` on <head>, and that is new (its ID is not a row at <base>) or was not prose at <base> (its enforcer was taken
away), must say in that cell either
    the lab or OS row that builds its enforcer:   prose (LR-155: pr-rules step owed)
    or why code cannot enforce it:                 prose (judgement: which files belong to a row)
A bare `prose`, or a note with neither (`prose (STATE)`), fails. IDX-n rows (an index of decisions, a pointer) are not
read. Measured 29 Nov: 8 of the 17 PRs on main since 18 Nov that changed RULES.md added a bare prose row; 5 still would
once IDX rows are not read. Rows already prose at <base> are not read (82 on 29 Nov;
their triage is rules/prose-only-g4-candidates.md).
    python3 -I product/tools/rules-prose-check.py --base <rev> --head <rev> [--repo <dir>]
Exit 0 ok · 1 a row without either (each named, with the rule and the fix) · 2 git could not read RULES.md (fails closed,
never "ok"; RULES.md present on one side only, moved or deleted, also exits 2: this check reads only that path, so a move
switches nothing off unseen). Cells are split on unescaped pipes, rows read only under the register header. pr-rules runs it on every
PR, records-only included. Test: check-rules-prose.sh. US$0, no network.
P-869 (founder, 30 Nov) (2): the machine-enforced count may not drop. A row is machine-enforced when its Enforced-by cell
is not prose, has no "part" or "owed", and names CI, a hook or GitHub (the same split as lab-progress.py's rules line,
#4350). When the head has fewer such rows than the base, the check fails, naming each row that stopped counting."""
import argparse, re, subprocess, sys

PATH = "ai-workers/problem-1-pathway-setup-and-form-filling/product/RULES.md"
ROW = re.compile(r"^\|\s*([A-Z]+-[0-9A-Za-z.]+)\s*\|")
HEADER = re.compile(r"^\|\s*ID\s*\|\s*Rule\s*\|\s*Enforced by\s*\|\s*As of\s*\|")
PART = re.compile(r"\b(part|owed)\b", re.I)
MACHINE = re.compile(r"\b(CI|hook|GitHub)\b")
OK = re.compile(r"\b(LR|OS)-[0-9]+\b|\bjudgement:\s*[^\s)]", re.I)


def rows(repo, rev):
    if subprocess.run(["git", "-C", repo, "cat-file", "-e", f"{rev}^{{commit}}"], capture_output=True).returncode != 0:
        raise RuntimeError(f"no commit {rev}")
    ls = subprocess.run(["git", "-C", repo, "ls-tree", "--name-only", rev, "--", PATH], capture_output=True, text=True)
    if ls.returncode != 0:
        raise RuntimeError(ls.stderr.strip()[:200])
    if not ls.stdout.strip():
        return None
    r = subprocess.run(["git", "-C", repo, "show", f"{rev}:{PATH}"], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:200])
    out, inreg = {}, False
    for line in r.stdout.splitlines():
        if HEADER.match(line):
            inreg = True
            continue
        if not line.startswith("|"):
            inreg = False   # a table ends at its first non-table line
            continue
        m = ROW.match(line)
        if inreg and m:
            cells = [c.strip() for c in re.split(r"(?<!\\)\|", line)]
            out[m.group(1)] = cells[3] if len(cells) > 3 else ""
    return out


def machine(cell):
    """True when an Enforced-by cell is machine-enforced: not prose, no part or owed, names CI, a hook or GitHub."""
    return bool(cell) and not cell.lower().startswith("prose") and not PART.search(cell) and bool(MACHINE.search(cell))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--head", required=True)
    ap.add_argument("--repo", default=".")
    a = ap.parse_args()
    try:
        before, after = rows(a.repo, a.base), rows(a.repo, a.head)
        if (before is None) != (after is None):
            raise RuntimeError(f"{PATH} is on {'the head' if before is None else 'the base'} only (moved or deleted); "
                               f"this check reads only that path, so update PATH in the same PR")
        before, after = before or {}, after or {}
    except RuntimeError as e:
        print(f"Rule P-611a: rules-prose-check could not read RULES.md ({e}), so no new prose row was checked (fails closed, "
              f"LR-043). Fix: re-run the check; if it repeats, fetch both commits.")
        return 2
    bad = []
    for rid, cell in after.items():
        if rid.startswith("IDX-") or not cell.lower().startswith("prose"):
            continue   # IDX-n rows index decisions (rules/register-legend.md); they are pointers, not rules
        old = before.get(rid)
        if old is not None and old.lower().startswith("prose"):
            continue   # prose already; triaged elsewhere
        if not OK.search(cell):
            bad.append((rid, cell, "new" if old is None else f"was \"{old}\""))
    m0 = {r for r, c in before.items() if machine(c)}
    m1 = {r for r, c in after.items() if machine(c)}
    if not bad and len(m1) >= len(m0):
        print("rules-prose-check: every new or newly prose RULES row names its LR row or why it stays judgement; "
              f"machine-enforced rows {len(m0)} -> {len(m1)}")
        return 0
    if len(m1) < len(m0):
        gone = ", ".join(f"{r} (now \"{after[r]}\")" if r in after else f"{r} (row removed)" for r in sorted(m0 - m1))
        print(f"Rule P-869: the machine-enforced rules in RULES.md drop from {len(m0)} on the base to {len(m1)} on this PR "
              f"(no longer counted: {gone}). Fix: keep the CI, hook or GitHub enforcer in the row's Enforced-by cell, or "
              f"replace it with another one; taking an enforcer away is the founder's decision, asked through the tech lead.")
    for rid, cell, why in bad:
        print(f"Rule P-611a: RULES.md row {rid} ({why}) is enforced by \"{cell}\" with no lab row and no reason, so it "
              f"would live as text only. Fix: name the enforcer (hook:, CI:, script:), or write \"prose (LR-NNN: <what "
              f"builds it>)\" or \"prose (judgement: <why code cannot check it>)\".")
    return 1


if __name__ == "__main__":
    sys.exit(main())
