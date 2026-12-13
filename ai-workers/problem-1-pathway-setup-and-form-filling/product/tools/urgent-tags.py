#!/usr/bin/env python3
"""urgent-tags.py: the bug-priority audit (founder 13 Dec 21:5x IST, "Yes, automate it"; Lead 7's brief). Read-only.

A product PR whose title carries "[Major QA-NNN]" or "[Blocker QA-NNN]" joins Mergify's queue "urgent" and gets the
priority rule "urgent" by its title alone (.mergify.yml); the label "urgent" still does the same by hand. This lists:
  WRONG     #N: an open PR whose title tag names a bug that is not an open Major or Blocker in qa/BUGS.md
  UNTAGGED  #N: a PR merged in the last N hours with the label "urgent" and no tag in its title
then "urgent-tags: <n> flagged". Exit 0 none flagged, 1 one or more flagged, 2 cannot read its input (said, never "ok").
  urgent-tags.py --since-hours N [--bugs FILE]   (Enforcer C09; GitHub through tools/gh.sh, or UT_GH)
  urgent-tags.py --self-test                     made-up bugs and PRs, no GitHub
"""
import datetime, json, os, re, shlex, subprocess, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
REPO = "expat-ready/xpatready"
TAG = re.compile(r"\[(Major|Blocker) (QA-[0-9]+)\]")   # the same tag .mergify.yml's urgent conditions match
ROW = re.compile(r"^\|\s*(QA-[0-9]+)\s*\|([^|]*)\|")
SEV = re.compile(r"·\s*(Blocker|Major|Minor|Trivial)\b")


class Unread(Exception):
    pass


def majors(text):
    """{bug id: severity} of BUGS.md's rows (the file holds open findings only), Major and Blocker only."""
    out = {}
    for line in text.splitlines():
        m = ROW.match(line)
        if not m: continue
        s = SEV.search(m.group(2))
        if s and s.group(1) in ("Major", "Blocker"): out[m.group(1)] = s.group(1)
    return out


def audit(bugs, open_prs, merged_prs):
    """Lines to print, from the open bugs map and two lists of {number, title, labels}."""
    out = []
    for p in open_prs:
        for sev, bug in TAG.findall(p["title"]):
            if bug not in bugs:
                out.append("WRONG     #%d: [%s %s] is not an open Major or Blocker in qa/BUGS.md" % (p["number"], sev, bug))
    for p in merged_prs:
        if "urgent" in p["labels"] and not TAG.search(p["title"]):
            out.append("UNTAGGED  #%d: merged with the label urgent and no [Major|Blocker QA-NNN] in its title" % p["number"])
    return out


def gh(*args):
    cmd = shlex.split(os.environ["UT_GH"]) if os.environ.get("UT_GH") else ["bash", os.path.join(TOOLS, "gh.sh")]
    try:
        r = subprocess.run(cmd + list(args), capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise Unread(str(e))
    if r.returncode != 0: raise Unread(((r.stderr or r.stdout).strip().splitlines() or ["exit %d" % r.returncode])[-1][:120])
    try:
        return json.loads(r.stdout)
    except ValueError:
        raise Unread("not JSON from gh api %s" % args[-1])


def slim(p):
    return {"number": p["number"], "title": p.get("title") or "", "labels": [l["name"] for l in p.get("labels") or []]}


def live(hours, bugs_path):
    try:
        bugs = majors(open(bugs_path, encoding="utf-8").read())
    except OSError as e:
        raise Unread("no qa/BUGS.md: %s" % e)
    opened = [slim(p) for p in gh("api", "repos/%s/pulls?state=open&per_page=100" % REPO)]
    since = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=hours)
    closed = gh("api", "repos/%s/pulls?state=closed&sort=updated&direction=desc&per_page=100" % REPO)
    merged = [slim(p) for p in closed if p.get("merged_at") and
              datetime.datetime.fromisoformat(p["merged_at"].replace("Z", "+00:00")) >= since]
    return audit(bugs, opened, merged)


def self_test():
    bugs = majors("| QA-1 | Bug · Major (qa) | R1 | main | x | screens | Open |\n"
                  "| QA-2 | Gap · Minor (qa; was Major) | R1 | main | x | screens | Open |\n"
                  "| QA-3 | Bug · Blocker (qa) | R1 | main | x | runtime | Open |\n")
    cases = [
        ("a Major and a Blocker are read; a Minor that was Major is not", sorted(bugs), ["QA-1", "QA-3"]),
        ("a right tag: nothing", audit(bugs, [{"number": 1, "title": "runtime: fix [Major QA-1]", "labels": []}], []), []),
        ("a tag on a Minor: WRONG", audit(bugs, [{"number": 2, "title": "screens: x [Major QA-2]", "labels": []}], []),
         ["WRONG     #2: [Major QA-2] is not an open Major or Blocker in qa/BUGS.md"]),
        ("a tag on a closed or unknown bug: WRONG", audit(bugs, [{"number": 3, "title": "x [Blocker QA-9]", "labels": []}], []),
         ["WRONG     #3: [Blocker QA-9] is not an open Major or Blocker in qa/BUGS.md"]),
        ("the label urgent merged without a tag: UNTAGGED", audit(bugs, [], [{"number": 4, "title": "runtime: x", "labels": ["urgent"]}]),
         ["UNTAGGED  #4: merged with the label urgent and no [Major|Blocker QA-NNN] in its title"]),
        ("the label urgent merged with a tag, and a merge with neither: nothing",
         audit(bugs, [], [{"number": 5, "title": "x [Major QA-1]", "labels": ["urgent"]}, {"number": 6, "title": "y", "labels": []}]), []),
        ("a tag without brackets is no tag", audit(bugs, [{"number": 7, "title": "x Major QA-9", "labels": []}], []), []),
    ]
    bad = 0
    for what, got, want in cases:
        if got == want: print("ok      " + what)
        else: print("FAILED  %s: got %r" % (what, got)); bad = 1
    return bad


def main():
    a = sys.argv[1:]
    if a == ["--self-test"]: sys.exit(self_test())
    if len(a) < 2 or a[0] != "--since-hours":
        print("urgent-tags: unreadable: usage: --since-hours N [--bugs FILE] | --self-test"); sys.exit(2)
    root = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip() or "."
    bugs = a[a.index("--bugs") + 1] if "--bugs" in a else os.path.join(
        root, "ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/BUGS.md")
    try:
        lines = live(float(a[1]), bugs)
    except (Unread, ValueError) as e:
        print("urgent-tags: unreadable: %s" % e); sys.exit(2)
    for l in lines: print(l)
    print("urgent-tags: %d flagged" % len(lines))
    sys.exit(1 if lines else 0)


if __name__ == "__main__":
    main()
