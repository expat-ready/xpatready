#!/usr/bin/env python3
"""Records keep their facts (AGENTS rule 8, P-188; memory-enforcement audit 27 Nov row 17, type (c); LR-155 rules-enforce-ci).
A size trim of STATE.md or RULES.md moves rows word for word to another record (history/, rules/); it never cuts them.
check-docs.sh forces the trim (STATE <= 12 KB, RULES <= 25 KB) but nothing checked what the trim lost.

This reads the change from <base> to <head> of product/STATE.md and product/RULES.md. A removed table row with an ID in its
first cell (P-611a, IDX-21, G-848, A459, A455-A457, ...) whose ID is no longer a row ID of that file must be on <head>, word
for word as a whole line, in another .md file under product/ (a history/ file, a rules/ side file, ...). An edited row (its
ID still a row of the file) is not a removal: git history keeps the old text. Lines without an ID cell are not read
(STATE's prose lines are rewritten every check, P-188's "rewritten by the tech lead"). A pointer row ("A242-A282 | rows
word for word in history/...") is a row like any other: when a wider pointer replaces it, copy it to history too. A file
deleted whole (the private split's PS-1c moves STATE.md out) is not read: that is not a size trim.
    python3 -I product/tools/records-keep-facts.py --base <rev> --head <rev> [--repo <dir>]
Exit 0 nothing lost · 1 a row lost (each named, with the rule and the fix) · 2 git could not read the change (fails closed,
never "ok"). pr-rules runs it on every PR, records-only included (HEAD^1..HEAD of the merge commit).
Measured 29 Nov: of the 25 PRs on main since 24 Nov that changed STATE or RULES, 3 would have failed (#3959 A426, #3895 A242-A284, #3641 P-824). Test: check-records-keep-facts.sh. US$0, no network."""
import argparse, re, subprocess, sys

PROD = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
FILES = ("STATE.md", "RULES.md")
ROW = re.compile(r"^\|\s*([A-Z]{1,4}-?[0-9][0-9A-Za-z.()\-]*)\s*\|")


def git(repo, *args):
    r = subprocess.run(["git", "-C", repo, *args], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args[:3])}: {r.stderr.strip()[:200]}")
    return r.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", required=True)
    ap.add_argument("--head", required=True)
    ap.add_argument("--repo", default=".")
    a = ap.parse_args()
    lost = []
    try:
        for f in FILES:
            path = f"{PROD}/{f}"
            diff = git(a.repo, "diff", "-U0", "--no-color", "--no-ext-diff", a.base, a.head, "--", path)
            removed = [l[1:] for l in diff.splitlines() if l.startswith("-") and not l.startswith("---")]
            removed = [l for l in removed if ROW.match(l)]
            if not removed:
                continue
            if not git(a.repo, "ls-tree", "--name-only", a.head, "--", path).strip():
                continue   # the whole file deleted (private split PS-1c): not a size trim; git history is the archive
            now = git(a.repo, "show", f"{a.head}:{path}")
            ids_now = {m.group(1) for m in map(ROW.match, now.splitlines()) if m}
            for line in removed:
                rid = ROW.match(line).group(1)
                if rid in ids_now:
                    continue   # edited, not removed
                want = line.rstrip()
                g = subprocess.run(["git", "-C", a.repo, "grep", "-h", "-F", "-e", want, a.head, "--",
                                    f"{PROD}/*.md", f":(exclude){path}"], capture_output=True, text=True)
                if g.returncode not in (0, 1):
                    raise RuntimeError(f"git grep: {g.stderr.strip()[:200]}")
                if not any(l.rstrip() == want for l in g.stdout.splitlines()):
                    lost.append((f, rid))
    except RuntimeError as e:
        print(f"Rule P-188 (AGENTS rule 8): records-keep-facts could not read the change ({e}), so no row was checked "
              f"(fails closed, LR-043). Fix: re-run the check; if it repeats, fetch both commits.")
        return 2
    if not lost:
        print("records-keep-facts: no ID row of STATE.md or RULES.md was cut (each removed one is word for word in another record)")
        return 0
    for f, rid in lost:
        print(f"Rule P-188 (AGENTS rule 8): {f} row {rid} was removed and is not word for word in any other record under "
              f"product/ on this branch. Fix: move the row unchanged (a pointer row too) to a product/history/ (or rules/) file in the same PR; "
              f"records keep their facts, nothing is cut to fit a size limit.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
