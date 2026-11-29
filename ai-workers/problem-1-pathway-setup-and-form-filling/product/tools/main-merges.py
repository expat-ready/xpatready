#!/usr/bin/env python3
"""Merge main in only on a conflict (P-270; P-436 (1): a PR that has merged main three times lands next; memory-enforcement
audit 27 Nov row 32, type (c); LR-155 rules-enforce-ci). The merge queue tests every PR on the latest main, so a merge of
main that git could make on its own adds a CI run and, before LR-148, a fresh review, and buys nothing.

Reads the PR's merges of main, one per line on stdin:   <merge sha> <first parent> <main parent> <merge base>
(pr-rules builds the lines from GitHub's commit list and compare answer and fetches just those commits; --local builds
them from this copy's git). For each, `git merge-tree --write-tree --merge-base` redoes the merge: exit 0 means git merged
it cleanly, so the merge was not for a conflict. A body line "Main merged: <reason>" (a red test after main changed, a
stale-base rule, ...) accepts the PR's clean merges. Three or more merges of main print the P-436 (1) "lands next" line.
    ... | python3 -I product/tools/main-merges.py [--body <file>] [--repo <dir>]
    python3 -I product/tools/main-merges.py --local <base> <head> [--body <file>] [--repo <dir>]
Exit 0 none clean (or a reason given) · 1 a clean merge of main (each named, with the rule and the fix) · 2 git could not
redo a merge or the input is unreadable (fails closed, never "ok"). "On main" is judged against main now: a stacked PR
that merged another PR's branch which has since landed is read as a merge of main (report-only, so no harm). pr-rules runs it as a warning (report-only: the Lead
decides when it blocks, as for the flaky guard LR-151). Measured 29 Nov (--local on main): 16 of the last 60 merged PRs
carried a clean merge of main, 8 merged main three or more times. Test: check-main-merges.sh. US$0, no network."""
import argparse, re, subprocess, sys

SHA = re.compile(r"^[0-9a-f]{7,40}$")


def git(repo, *args):
    return subprocess.run(["git", "-C", repo, *args], capture_output=True, text=True)


def local_pairs(repo, base, head):
    r = git(repo, "rev-list", "--merges", "--parents", f"{base}..{head}")
    if r.returncode != 0:
        raise RuntimeError(f"git rev-list: {r.stderr.strip()[:200]}")
    out = []
    for line in r.stdout.split("\n"):
        f = line.split()
        if len(f) != 3:
            continue
        m, p1, p2 = f
        if git(repo, "merge-base", "--is-ancestor", p2, base).returncode != 0:
            continue   # not a merge of main (a merge of another branch)
        mb = git(repo, "merge-base", p1, p2)
        if mb.returncode != 0:
            raise RuntimeError(f"no merge base for {m[:9]}")
        out.append((m, p1, p2, mb.stdout.split()[0]))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--local", nargs=2, metavar=("BASE", "HEAD"))
    ap.add_argument("--body")
    ap.add_argument("--repo", default=".")
    a = ap.parse_args()
    try:
        if a.local:
            pairs = local_pairs(a.repo, *a.local)
        else:
            pairs = []
            for line in sys.stdin.read().splitlines():
                if not line.strip():
                    continue
                f = line.split()
                if len(f) != 4 or not all(SHA.match(x) for x in f):
                    raise RuntimeError(f"unreadable input line: {line[:80]}")
                pairs.append(tuple(f))
        body = open(a.body, encoding="utf-8").read() if a.body else ""
        clean = []
        for m, p1, p2, mb in pairs:
            r = git(a.repo, "merge-tree", "--write-tree", f"--merge-base={mb}", p1, p2)
            tree = re.match(r"^[0-9a-f]{40}$", (r.stdout.splitlines() or [""])[0])
            if r.returncode == 0 and tree:
                clean.append(m)
            elif r.returncode != 1 or not tree:   # exit 1 is a conflict only with the tree printed: git also exits 1 on a missing commit
                raise RuntimeError(f"git merge-tree for {m[:9]} (exit {r.returncode}): {r.stderr.strip()[:200]}")
    except (RuntimeError, OSError) as e:
        print(f"Rule P-270: main-merges could not redo the PR's merges of main ({e}), so none was checked (fails closed, "
              f"LR-043). Fix: re-run the check.")
        return 2
    if len(pairs) >= 3:
        print(f"P-270 / P-436 (1): this PR has merged main {len(pairs)} times: it lands next (the tech lead puts it first).")
    reason = re.search(r"^[^\S\n]*\**Main merged:\**[^\S\n]*\S", body, re.M | re.I)   # one line: never the next line
    if not clean:
        print(f"main-merges: {len(pairs)} merge(s) of main, none that git could make on its own")
        return 0
    if reason:
        print(f"main-merges: {len(clean)} clean merge(s) of main, accepted by the body's \"Main merged:\" line")
        return 0
    for m in clean:
        print(f"Rule P-270: commit {m[:9]} merges main with no conflict (git merges it cleanly on its own), and main is "
              f"merged in only on a conflict; the merge queue already tests on the latest main. Fix: do not merge main "
              f"again unless GitHub shows a conflict; if this merge was needed, add a body line \"Main merged: <why>\".")
    return 1


if __name__ == "__main__":
    sys.exit(main())
