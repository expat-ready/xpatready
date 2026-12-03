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
    by `lab-cap.py record` once the hook allows the start): a lane counts before its first PR; a start is taken up by
    the first counted lab PR created after it (so a lane is not counted twice), and a damaged line is skipped.
An "Item:" line of R1 items is never a lab start, and an LR id in brackets is a rule cited ("stop after 3 tries (LR-121)",
the lead skill's line for every brief), never the lane's row (fresh review).
The open PRs come from GitHub (gh api, one page of 100) or from LAB_PRS, a JSON file of the same objects (tests).
  python3 -I lab-cap.py          the brief on stdin: exit 0 not a lab start or under the cap, 1 over the cap (prints the
                                 lanes), 2 when the open PRs cannot be read (the hook refuses then too: fails closed)
  python3 -I lab-cap.py record   the brief on stdin: a lab start is written to LAB_STARTS (nothing else is)
E6 WIP cap (Lead 19, 29 Nov; P-866): any lane start but a Lead's ("Item: none (lead)") is refused while WIP_CAP (12)
open lane PRs exist (a claude/* branch, not a draft, not labelled records, not a bot's, updated in the last
WIP_ACTIVE_H, 24, hours); `lab-cap.py wip` is lead-watch's report
line (an ACT at or over the cap). No PR is held. Every start but a Lead's reads the open PRs, so an unreadable list
refuses it (fails closed).
Used by lane-preflight.sh --hook. Test: check-lab-cap.sh.
"""
import datetime, json, os, re, subprocess, sys

ITEM = re.compile(r"^[ \t*>0-9.-]*Item\**:\**[ \t*]*(.*)$", re.M | re.I)
LR = re.compile(r"\bLR-\d+\b")
CITED = re.compile(r"\([^()\n]*\)")   # "(LR-121)", "(P-752; LR-176)": a rule cited in brackets, not a row the lane takes
LAB = re.compile(r"\blab\b|\bLR-\d+\b|^(tooling|pipeline|ship-security|cleanup)\b", re.I)
SESSION = re.compile(r"claude\.ai/code/(session_[A-Za-z0-9]+)")
LANE = re.compile(r"^(claude/[a-z]+-[a-z]+-[a-z0-9]{6})(?:-|$)")
STARTS = os.environ.get("LAB_STARTS") or os.path.join(os.path.expanduser("~"), ".claude", "xr-lab-starts")


def lab_start(brief):
    m = ITEM.search(brief)
    item = m.group(1).strip() if m else ""
    if re.match(r"none\s*\(tooling\)", item, re.I):
        return True
    if re.match(r"R1\.\d+", item):   # a product start, whatever LR rules it cites (LR-121's stop rule; review round 2)
        return False
    return bool(LR.search(CITED.sub(" ", brief))) and not re.match(r"none\s*\((lead|records)\)", item, re.I)


def now():
    return datetime.datetime.fromisoformat(os.environ["LAB_NOW"]) if os.environ.get("LAB_NOW") else datetime.datetime.now(datetime.timezone.utc)


def open_prs():
    f = os.environ.get("LAB_PRS")
    if f:
        with open(f, encoding="utf-8") as h:
            rows = json.load(h)
    else:
        for _ in range(2):   # one retry: a GitHub blip should not refuse a start (fresh review of the WIP cap)
            r = subprocess.run(["gh", "api", "repos/{owner}/{repo}/pulls?state=open&per_page=100"],
                               capture_output=True, text=True, timeout=10)
            if r.returncode == 0:
                break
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
    made = []   # when each counted lab PR was created: a start is taken up by the first one made after it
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
        if p.get("created_at"):
            made.append(datetime.datetime.fromisoformat(p["created_at"].replace("Z", "+00:00")))
    if os.path.exists(STARTS):
        with open(STARTS, encoding="utf-8") as h:
            starts = []
            for line in h:
                try:
                    starts.append(datetime.datetime.fromisoformat(line.strip()))
                except ValueError:   # a damaged line is skipped, never a refusal of every later start
                    continue
        made.sort()
        for t in sorted(starts):
            if not 0 <= (at - t).total_seconds() <= start_min * 60:
                continue
            took = next((m for m in made if m >= t), None)
            if took is not None:   # this lane has opened its PR: it is counted there, not twice
                made.remove(took); continue
            out[f"started {t.isoformat()}"] = ["no PR yet"]
    return out


def wip(rows, at=None, hours=None):
    """E6 (Lead 19, P-866): the open lane PRs: a lane's claude/* branch, not a draft, not records, not a bot's
    (Dependabot, Mergify), updated in the last WIP_ACTIVE_H (24) hours (an old, dormant PR is not a running lane).
    Product lane PRs only (Lead 19/20, #4299 option 1): a PR whose title matches LAB (a lab, tooling or pipeline PR) is
    left out, so the lab backlog never refuses the product restart."""
    at = at or now(); hours = float(os.environ.get("WIP_ACTIVE_H", "24")) if hours is None else hours
    out = []
    for p in rows:
        if not isinstance(p, dict) or p.get("draft"):
            continue
        ref = (p.get("head") or {}).get("ref") or ""; user = p.get("user") or {}
        if (not ref.startswith("claude/") or LAB.search(p.get("title") or "") or user.get("type") == "Bot" or (user.get("login") or "").endswith("[bot]")
                or any(l.get("name") == "records" for l in p.get("labels") or [])):
            continue
        t = datetime.datetime.fromisoformat((p.get("updated_at") or "").replace("Z", "+00:00"))
        if (at - t).total_seconds() <= hours * 3600:
            out.append(p.get("number"))
    return out


def main(argv):
    wcap = int(os.environ.get("WIP_CAP", "12"))
    if argv == ["wip"]:   # lead-watch: the count every check, an ACT at or over the cap (report only: no PR is held)
        try:
            n = len(wip(open_prs()))
        except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as e:
            print(f"ACT   wip: the open PRs could not be read ({e}) (E6)"); return 2
        if n >= wcap:
            print(f"ACT   wip: {n} open lane PRs, at or over the cap of {wcap} (E6, P-866): new lane starts are refused until some merge")
            return 1
        print(f"wip   {n} open lane PRs (cap {wcap}, E6: product lane PRs on claude/* branches, not lab titles, drafts, records or bots, updated in 24 h)"); return 0
    brief = sys.stdin.read()
    if argv == ["record"]:
        if lab_start(brief):
            os.makedirs(os.path.dirname(STARTS) or ".", exist_ok=True)
            with open(STARTS, "a", encoding="utf-8") as h:
                h.write(now().isoformat() + "\n")
        return 0
    m = ITEM.search(brief)
    if m and re.match(r"none\s*\((lead)\)", m.group(1).strip(), re.I):   # a Lead start is never capped
        return 0
    try:
        rows = open_prs()
        open_wip = wip(rows)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as e:
        print(f"the open PRs could not be read ({e}), so this lane start is refused (fails closed; try again in a minute)")
        return 2
    if len(open_wip) >= wcap:   # E6: finish before starting
        print(f"{len(open_wip)} open lane PRs, at or over the cap of {wcap} (E6, P-866: claude/* branches, not drafts, records or bots, updated in 24 h): finish before starting")
        return 1
    if not lab_start(brief):
        return 0
    cap = int(os.environ.get("LAB_CAP", "2")); hours = float(os.environ.get("LAB_ACTIVE_H", "6"))
    try:
        run = lanes(rows, now(), hours, float(os.environ.get("LAB_START_MIN", "90")))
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
