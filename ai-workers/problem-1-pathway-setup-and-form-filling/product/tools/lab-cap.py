#!/usr/bin/env python3
"""Lab cap (P-863, founder A461, 29 Nov: "there should be some enforced rule ... not a hypothesis"): product restarts and
the lab runs alongside on at most LAB_CAP (2) lanes. A lab start is a brief whose "Item:" line is "none (tooling)" or
names an LR-<n> row, or, with no "Item:" line, that names "Row LR-<n>" (none (records|qa|lead) and R1 items are not lab).
It is refused while LAB_CAP lab lanes already run.
A running lab lane is one session (the claude.ai/code/session_... link in a PR body; the head branch when there is none)
with an open PR, draft or not, whose title names "lab" or LR-<n> and that was updated in the last LAB_ACTIVE_H (6) hours.
The open PRs come from GitHub (gh api, one page of 100) or from LAB_PRS, a JSON file of the same objects (tests).
Reads the brief on stdin. Exit 0 not a lab start or under the cap, 1 over the cap (prints the lanes), 2 when the open PRs
cannot be read (the hook refuses then too: fails closed). Used by lane-preflight.sh --hook. Test: check-lab-cap.sh.
"""
import datetime, json, os, re, subprocess, sys

ITEM = re.compile(r"^[ \t*>0-9.-]*Item\**:\**[ \t*]*(.*)$", re.M | re.I)
LR = re.compile(r"\bLR-\d+\b")
ROW = re.compile(r"\bRow\**[ \t]+LR-\d+\b", re.I)
LAB = re.compile(r"\blab\b|\bLR-\d+\b", re.I)
SESSION = re.compile(r"claude\.ai/code/(session_[A-Za-z0-9]+)")


def lab_start(brief):
    m = ITEM.search(brief)
    if not m:   # no Item line: a "Row LR-<n>" brief is a lab start
        return bool(ROW.search(brief))
    item = m.group(1).strip()   # the Item line decides: none (records), (qa), (lead) and R1 items are not lab starts
    return bool(re.match(r"none\s*\(tooling\)", item, re.I) or LR.search(item))


def open_prs():
    f = os.environ.get("LAB_PRS")
    if f:
        with open(f, encoding="utf-8") as h:
            rows = json.load(h)
    else:
        r = subprocess.run(["gh", "api", "repos/{owner}/{repo}/pulls?state=open&per_page=100"],
                           capture_output=True, text=True, timeout=10)
        if r.returncode != 0:
            raise ValueError(f"gh api failed: {(r.stderr or r.stdout).strip()[:200]}")
        rows = json.loads(r.stdout)
    if not isinstance(rows, list):
        raise ValueError("the open PR list is not a list")
    return rows


def lanes(rows, now, hours):
    out = {}
    for p in rows:
        if not isinstance(p, dict) or not LAB.search(p.get("title") or ""):
            continue
        t = datetime.datetime.fromisoformat((p.get("updated_at") or "").replace("Z", "+00:00"))
        if (now - t).total_seconds() > hours * 3600:
            continue
        s = SESSION.search(p.get("body") or "")
        key = s.group(1) if s else (p.get("head") or {}).get("ref") or f"#{p.get('number')}"
        out.setdefault(key, []).append(p.get("number"))
    return out


def main():
    brief = sys.stdin.read()
    if not lab_start(brief):
        return 0
    cap = int(os.environ.get("LAB_CAP", "2")); hours = float(os.environ.get("LAB_ACTIVE_H", "6"))
    try:
        now = datetime.datetime.fromisoformat(os.environ["LAB_NOW"]) if os.environ.get("LAB_NOW") else datetime.datetime.now(datetime.timezone.utc)
        run = lanes(open_prs(), now, hours)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as e:
        print(f"the running lab lanes could not be read ({e}), so this lab start is refused (fails closed)")
        return 2
    if len(run) >= cap:
        names = "; ".join(f"{k} (PR {', '.join(f'#{n}' for n in v)})" for k, v in sorted(run.items()))
        print(f"{len(run)} lab lanes already run (cap {cap}, P-863): {names}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
