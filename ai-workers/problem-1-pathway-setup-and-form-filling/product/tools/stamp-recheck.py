#!/usr/bin/env python3
"""PIPE-247d (P-973 (d), founder 9 Dec): which open PRs carry a migration now older than main's newest.

pr-rules' step "a new migration's stamp is after today's main's newest" (pr-migration-stamp.sh, L-PIPE8 P1) refuses a
stale stamp on every push and body edit. But when main gains a newer migration AFTER a PR's pr-rules went green, nothing
re-runs it: the PR keeps a green pr-rules, joins product-alone and fails first in its batch. The workflow
migration-stamp-recheck.yml runs on each push to main that adds a migration, asks this script which open PRs are now
stale, and re-runs their latest pr-rules run, which then fails on the PR, before the PR can queue (every queue needs
pr-rules green, .mergify.yml).

  python3 -I product/tools/stamp-recheck.py --newest <main's newest folder name> --repo <owner/name> < prs.json
prs.json: a list of {"number", "draft", "base", "head_repo", "head_sha", "files": [{"filename", "status"}]} (the API's
pulls and pulls/<n>/files, joined by the workflow). Prints one line per stale PR: "<number> <head_sha> <stamp>", the
oldest new stamp of that PR. Skipped: drafts (ready_for_review runs pr-rules anyway), another base, a fork's head.
A PR whose new folder name has no 14-digit stamp is listed too (pr-rules refuses it with its reason).
Exit 0 (the list may be empty) · 2 bad input (fails closed, LR-043). Test: check-stamp-recheck.sh. Reads only, US$0.
"""
import json, re, sys

MIGS = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations/"
STAMP = re.compile(r"^([0-9]{14})_")


def stale(prs, newest, repo):
    m = STAMP.match(newest)
    if not m: raise ValueError(f"main's newest migration {newest!r} has no 14-digit stamp")
    top = m.group(1)
    out = []
    for p in prs:
        if p.get("draft") or p.get("base") != "main" or p.get("head_repo") != repo: continue
        sha = p.get("head_sha") or ""
        if not re.fullmatch(r"[0-9a-f]{40}", sha): raise ValueError(f"PR {p.get('number')}: head sha {sha!r}")
        new = sorted({f["filename"][len(MIGS):].split("/")[0] for f in p.get("files") or []
                      if f.get("status") == "added" and f.get("filename", "").startswith(MIGS) and f["filename"][len(MIGS):].count("/")})
        if not new: continue
        stamps = [(STAMP.match(d).group(1) if STAMP.match(d) else "0" * 14) for d in new]
        old = min(stamps)
        if old <= top: out.append((int(p["number"]), sha, old))
    return out


def main():
    a = sys.argv[1:]
    # review N2: the repository comes from the workflow (github.repository), never a copy here that a rename would leave behind
    if len(a) != 4 or a[0] != "--newest" or a[2] != "--repo" or not re.fullmatch(r"[\w.-]+/[\w.-]+", a[3]):
        print(__doc__.strip().splitlines()[0]); print("usage: stamp-recheck.py --newest <folder> --repo <owner/name> < prs.json", file=sys.stderr); return 2
    try:
        prs = json.load(sys.stdin)
        if not isinstance(prs, list): raise ValueError("prs.json is not a list")
        rows = stale(prs, a[1], a[3])
    except (ValueError, KeyError, TypeError) as e:   # json.JSONDecodeError is a ValueError
        print(f"stamp-recheck: bad input ({e}); nothing is re-run (fails closed)", file=sys.stderr); return 2
    for n, sha, s in rows: print(n, sha, s)
    return 0


if __name__ == "__main__":
    sys.exit(main())
