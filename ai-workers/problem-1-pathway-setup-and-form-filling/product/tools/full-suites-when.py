#!/usr/bin/env python3
"""L-PIPE8 P4 (Lead 56, 8 Dec; 7 Dec 15:36Z-19:11Z: 9 failed merge batches): pr-suites runs the FULL set of suites on
the PR merged with today's main only when the change is of the risky class, or main gained a migration the PR has not
been tested with; every other PR keeps its affected suites (P-822, SPD-2 item 2). NOT for every PR: the full set is
24 machines (969 units on 8 Dec), so a routine PR never pays it.

  risky   a path the PR changes (merge base to head) matches the queue product-alone's files pattern in .mergify.yml
          (L-PIPE8 P2: lead-read-paths.txt's permission, money and migration lines, under prototype/), read from main's
          .mergify.yml (a PR cannot loosen its own), else the head's when main has no such queue yet;
  gained  main gained a migration folder since the PR's merge base, the main the PR's last run was built on: its next
          push tests the whole set on top of it. Merging main into the PR moves the merge base, so a PR already tested
          with that migration is routine again.

  python3 -I product/tools/full-suites-when.py --main <rev> --head <rev>
Prints "full=true|false" and "why=<reason>" (GITHUB_OUTPUT lines). Exit 0, or 2 when git or the pattern cannot be read
(pr-suites.yml then fails the plan: fails closed, P-822). Reads git only; no network, US$0.
Test: product/tools/check-full-suites-when.sh (a change-kind fixture for each case).
"""
import re, subprocess, sys

MIGS = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations/"


def git(*a):
    r = subprocess.run(["git", "-c", "core.quotePath=false", *a], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"git {' '.join(a[:3])} failed: {r.stderr.strip()[:200]}")
    return r.stdout


def pattern(rev):
    import yaml
    try:
        cfg = yaml.safe_load(git("show", f"{rev}:.mergify.yml")) or {}
    except RuntimeError:
        return None
    q = next((q for q in cfg.get("queue_rules") or [] if q.get("name") == "product-alone"), None)
    pats = [c.split("~=", 1)[1].strip() for c in (q or {}).get("queue_conditions") or []
            if isinstance(c, str) and c.replace(" ", "").startswith("files~=")]
    return re.compile(pats[0]) if len(pats) == 1 else None


def main(argv):
    try:
        a = dict(zip(argv[::2], argv[1::2]))
        main_rev, head = a["--main"], a["--head"]
    except (KeyError, ValueError):
        print("usage: full-suites-when.py --main <rev> --head <rev>", file=sys.stderr); return 2
    try:
        mb = git("merge-base", main_rev, head).strip()
        changed = [l for l in git("diff", "--no-renames", "--name-only", f"{mb}..{head}").splitlines() if l]
        gained = sorted({l[len(MIGS):].split("/")[0] for l in git("diff", "--no-renames", "--name-only", "--diff-filter=A",
                                                                     f"{mb}..{main_rev}", "--", MIGS).splitlines() if l[len(MIGS):].count("/")})
        rx = pattern(main_rev) or pattern(head)
    except RuntimeError as e:
        print(f"full-suites-when: {e}", file=sys.stderr); return 2
    if rx is None:
        print("full-suites-when: no single product-alone files pattern in .mergify.yml (main or head)", file=sys.stderr); return 2
    risky = [f for f in changed if rx.search(f)]
    why = []
    if risky:
        why.append(f"risky class (L-PIPE8 P2): {len(risky)} path(s), first {risky[0]}")
    if gained:
        why.append(f"main gained {len(gained)} migration(s) since the PR's base {mb[:12]}: {', '.join(gained[:3])}")
    print(f"full={'true' if why else 'false'}")
    print(f"why={'; '.join(why) if why else 'routine: no risky path and no new migration on main since its base: affected suites only'}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
