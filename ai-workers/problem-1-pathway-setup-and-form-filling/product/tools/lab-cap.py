#!/usr/bin/env python3
"""Lab cap (P-863, founder A461, 29 Nov: "there should be some enforced rule ... not a hypothesis"): product restarts and
the lab runs alongside on at most LAB_CAP (2) lanes; a lab start while LAB_CAP lab lanes run is refused.
A lab start: a brief whose "Item:" line is "none (tooling)", or that names an LR-<n> row anywhere, unless its Item is
"none (lead)" (a Lead hand-over names rows) or "none (records)" (the register's records batch).
A running lab lane, counted once (P-863 review round 1):
  * a session with an open lab PR, draft or not, updated in the last LAB_ACTIVE_H (6) hours. A lab PR has a lab title
    (it names "lab" or LR-<n>, or starts tooling:, pipeline:, ship-security: or cleanup:), is not labelled records and is
    not the register's "lab register" batch. The session is the claude.ai/code/session_... link in the body, else the
    lane's branch name claude/<word>-<word>-<id> (a lane's PRs share it; a sibling PR's link names it), else the head;
  * a lab start this hook let through in the last LAB_START_MIN (90) minutes (LAB_STARTS, one ISO time per line; written
    by `lab-cap.py record` once the hook allows the start): a lane counts before its first PR. A started lane that has
    opened its PR inside that window counts twice for the rest of it: the error is on the side of refusing.
The open PRs come from GitHub (gh api, one page of 100) or from LAB_PRS, a JSON file of the same objects (tests).
  python3 -I lab-cap.py          the brief on stdin: exit 0 not a lab start or under the cap, 1 over the cap (prints the
                                 lanes), 2 when the open PRs cannot be read (the hook refuses then too: fails closed)
  python3 -I lab-cap.py record   the brief on stdin: a lab start is written to LAB_STARTS (nothing else is)
Used by lane-preflight.sh --hook. Test: check-lab-cap.sh.
"""
import datetime, json, os, re, subprocess, sys

ITEM = re.compile(r"^[ \t*>0-9.-]*Item\**:\**[ \t*]*(.*)$", re.M | re.I)
LR = re.compile(r"\bLR-\d+\b")
LAB = re.compile(r"\blab\b|\bLR-\d+\b|^(tooling|pipeline|ship-security|cleanup)\b", re.I)
SESSION = re.compile(r"claude\.ai/code/(session_[A-Za-z0-9]+)")
LANE = re.compile(r"^(claude/[a-z]+-[a-z]+-[a-z0-9]{6})(?:-|$)")
STARTS = os.environ.get("LAB_STARTS") or os.path.join(os.path.expanduser("~"), ".claude", "xr-lab-starts")


def lab_start(brief):
    m = ITEM.search(brief)
    item = m.group(1).strip() if m else ""
    if re.match(r"none\s*\(tooling\)", item, re.I):
        return True
    return bool(LR.search(brief)) and not re.match(r"none\s*\((lead|records)\)", item, re.I)


def now():
    return datetime.datetime.fromisoformat(os.environ["LAB_NOW"]) if os.environ.get("LAB_NOW") else datetime.datetime.now(datetime.timezone.utc)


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


def lane_of(p):
    ref = (p.get("head") or {}).get("ref") or ""
    return LANE.match(ref).group(1) if LANE.match(ref) else ref or f"#{p.get('number')}"


def lanes(rows, at, hours, start_min):
    out = {}
    # a lane's PRs share its branch name; one PR with a session link names the session for the others too
    named = {lane_of(p): SESSION.search(p.get("body") or "").group(1) for p in rows
             if isinstance(p, dict) and SESSION.search(p.get("body") or "")}
    for p in rows:
        if not isinstance(p, dict):
            continue
        title = p.get("title") or ""
        if (not LAB.search(title) or re.match(r"lab register", title, re.I)
                or any(l.get("name") == "records" for l in p.get("labels") or [])):
            continue
        t = datetime.datetime.fromisoformat((p.get("updated_at") or "").replace("Z", "+00:00"))
        if (at - t).total_seconds() > hours * 3600:
            continue
        s = SESSION.search(p.get("body") or "")
        key = s.group(1) if s else named.get(lane_of(p), lane_of(p))
        out.setdefault(key, []).append(f"PR #{p.get('number')}")
    if os.path.exists(STARTS):
        with open(STARTS, encoding="utf-8") as h:
            for line in h:
                t = datetime.datetime.fromisoformat(line.strip())
                if 0 <= (at - t).total_seconds() <= start_min * 60:
                    out[f"started {line.strip()}"] = ["no PR yet"]
    return out


def main(argv):
    brief = sys.stdin.read()
    if not lab_start(brief):
        return 0
    if argv == ["record"]:
        os.makedirs(os.path.dirname(STARTS) or ".", exist_ok=True)
        with open(STARTS, "a", encoding="utf-8") as h:
            h.write(now().isoformat() + "\n")
        return 0
    cap = int(os.environ.get("LAB_CAP", "2")); hours = float(os.environ.get("LAB_ACTIVE_H", "6"))
    try:
        run = lanes(open_prs(), now(), hours, float(os.environ.get("LAB_START_MIN", "90")))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as e:
        print(f"the running lab lanes could not be read ({e}), so this lab start is refused (fails closed)")
        return 2
    if len(run) >= cap:
        names = "; ".join(f"{k} ({', '.join(v)})" for k, v in sorted(run.items()))
        print(f"{len(run)} lab lanes already run (cap {cap}, P-863): {names}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
