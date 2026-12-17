#!/usr/bin/env python3
"""Lab lanes and E6 WIP: counted and reported, never a refusal (founder, 16 Dec: "Remove all caps ... change it for the
best in class practices"; the tech lead's verdicts, rules/caps.md). Until 16 Dec this file refused a lab start while
LAB_CAP (2) lab lanes ran (P-863, founder A461, 29 Nov) and any lane start but a Lead's while WIP_CAP (12) lane PRs
were open (E6, Lead 19, P-866); both refusals are removed and the two counts stay as lines the Lead reads.
A lab start: a brief whose "Item:" line is "none (tooling)", or that names an LR-<n> row anywhere, unless its Item is
"none (lead)" (a Lead hand-over names rows) or "none (records)" (the register's records batch).
A running lab lane, counted once (P-863 review round 1):
  * a session with an open lab PR, draft or not, updated in the last LAB_ACTIVE_H (6) hours. A lab PR has a lab title
    (it names "lab" or LR-<n>, or starts tooling:, pipeline:, ship-security: or cleanup:), is not labelled records and is
    not the register's "lab register" batch. The session is the claude.ai/code/session_... link in the body, else the
    lane's branch name claude/<word>-<word>-<id> (a lane's PRs share it; a sibling PR's link names it), else the head;
  * a lab start the hook saw in the last LAB_START_MIN (90) minutes (LAB_STARTS, one ISO time per line; written
    by `lab-cap.py record` once the hook allows the start): a lane counts before its first PR; a start is taken up by
    the first counted lab PR created after it (so a lane is not counted twice), and a damaged line is skipped.
An "Item:" line of R1 items is never a lab start, and an LR id in brackets is a rule cited ("stop after 3 tries (LR-121)",
the lead skill's line for every brief), never the lane's row (fresh review).
The open PRs come from GitHub (gh api, one page of 100) or from LAB_PRS, a JSON file of the same objects (tests).
  python3 -I lab-cap.py          the brief on stdin, from lane-preflight.sh --hook: exit 0 always, silent, and GitHub
                                 is not read (the hook shows no output of an allowed start, so a count here would
                                 only cost a GitHub call a start). Never 1 or 2: nothing here refuses a start.
  python3 -I lab-cap.py lab      the report line: the lab lanes running, by session, with their PRs. Exit 0; exit 2
                                 with an ACT only when the open PRs cannot be read.
  python3 -I lab-cap.py record   the brief on stdin: a lab start is written to LAB_STARTS (nothing else is)
  python3 -I lab-cap.py wip      lead-watch's E6 line: the open lane PRs (a claude/* branch, not a draft, not labelled
                                 records, not a bot's, not a lab title, updated in the last WIP_ACTIVE_H, 24, hours).
                                 Always a "wip" line and exit 0; past WIP_NOTE (12) the line says so, as a note and
                                 never an ACT. Exit 2 with an ACT only when the open PRs cannot be read.
  python3 lab-cap.py --self-test runs the cases below against planted PR lists; exit 1 on any FAIL.
Used by lane-preflight.sh --hook and lead-watch.sh. Test: python3 lab-cap.py --self-test.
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
    if argv == ["--self-test"]:
        return self_test()
    if argv == ["wip"]:   # lead-watch: the count every check; a report line, never a refusal and never an ACT for the count
        note = int(os.environ.get("WIP_NOTE", "12"))
        try:
            n = len(wip(open_prs()))
        except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as e:
            print(f"ACT   wip: the open PRs could not be read ({e}) (E6)"); return 2
        over = f"; over {note}: finish before starting where you can (a note: no start is refused)" if n > note else ""
        print(f"wip   {n} open lane PRs (E6, report only: product lane PRs on claude/* branches, not lab titles, drafts, records or bots, updated in 24 h){over}")
        return 0
    if argv == ["lab"]:   # report only: the lab lanes running, for the Lead; no cap
        try:
            run = lanes(open_prs(), now(), float(os.environ.get("LAB_ACTIVE_H", "6")), float(os.environ.get("LAB_START_MIN", "90")))
        except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as e:
            print(f"ACT   lab: the running lab lanes could not be read ({e})"); return 2
        names = "; ".join(f"{k} ({', '.join(v)})" for k, v in sorted(run.items()))
        print(f"lab   {len(run)} lab lanes run (report only, no cap){': ' + names if names else ''}")
        return 0
    brief = sys.stdin.read()
    if argv == ["record"]:
        if lab_start(brief):
            os.makedirs(os.path.dirname(STARTS) or ".", exist_ok=True)
            with open(STARTS, "a", encoding="utf-8") as h:
                h.write(now().isoformat() + "\n")
        return 0
    return 0   # the hook's call: no count refuses a start (founder, 16 Dec; rules/caps.md), so nothing is read


def self_test():
    """Runs this file against planted PR lists (LAB_PRS) and a fixed clock (LAB_NOW); exit 1 on any FAIL."""
    import tempfile
    passed = failed = 0
    at = "2026-12-16T06:30:00+00:00"

    def pr(n, title, ref, hours_ago=1.0, **more):
        t = (datetime.datetime.fromisoformat(at) - datetime.timedelta(hours=hours_ago)).isoformat()
        return dict({"number": n, "title": title, "head": {"ref": ref}, "updated_at": t, "created_at": t,
                     "user": {"login": "lane", "type": "User"}, "labels": [], "draft": False, "body": ""}, **more)

    def run(args, brief="", prs=None, starts="", env=None):
        with tempfile.TemporaryDirectory() as d:
            e = {k: v for k, v in os.environ.items() if not k.startswith(("LAB_", "WIP_"))}
            e.update(LAB_NOW=at, LAB_STARTS=os.path.join(d, "starts"), LAB_PRS=os.path.join(d, "prs.json"), **(env or {}))
            if prs is not None:
                with open(e["LAB_PRS"], "w", encoding="utf-8") as h:
                    h.write(prs if isinstance(prs, str) else json.dumps(prs))
            if starts:
                with open(e["LAB_STARTS"], "w", encoding="utf-8") as h:
                    h.write(starts)
            r = subprocess.run([sys.executable, "-I", os.path.abspath(__file__)] + args, env=e, input=brief, capture_output=True, text=True)
            kept = open(e["LAB_STARTS"], encoding="utf-8").read() if os.path.exists(e["LAB_STARTS"]) else ""
        return r.returncode, (r.stdout + r.stderr).strip(), kept

    def ok(name, cond, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1; print(f"PASS  {name}")
        else:
            failed += 1; print(f"FAIL  {name} — {detail}")

    tooling = "Item: none (tooling)\nDone when: green\n"
    product = "Item: R1.4 intake\nStop after 3 tries (LR-121).\n"
    labs = [pr(1, "tooling: a", "claude/aa-bb-111111"), pr(2, "pipeline: b", "claude/cc-dd-222222"),
            pr(3, "LR-200 guard", "claude/ee-ff-333333", draft=True)]
    many = [pr(100 + i, f"R1.{i} screen", f"claude/xx-yy-{i:06d}") for i in range(14)]
    # the hook's call: no lab start is refused (was: exit 1 at 2 running lab lanes), silent, GitHub not read
    rc, out, _ = run([], tooling, labs)
    ok("lab start with 3 lab lanes running: allowed, silent", rc == 0 and out == "", f"exit {rc}: {out}")
    rc, out, _ = run([], tooling, labs, env={"LAB_CAP": "1"})
    ok("LAB_CAP in the environment refuses nothing any more", rc == 0 and out == "", f"exit {rc}: {out}")
    # E6: the open lane PRs never refuse a start (was: exit 1 at 12)
    rc, out, _ = run([], product, many)
    ok("product start with 14 open lane PRs: allowed, silent", rc == 0 and out == "", f"exit {rc}: {out}")
    rc, out, _ = run([], tooling, many + labs, env={"WIP_CAP": "1"})
    ok("lab start with 14 open lane PRs, WIP_CAP set: allowed, silent", rc == 0 and out == "", f"exit {rc}: {out}")
    rc, out, _ = run([], "Item: none (lead)\nLR-12 hand-over\n", many)
    ok("a Lead start: allowed, silent", rc == 0 and out == "", f"exit {rc}: {out}")
    # nothing fails closed any more: an unreadable PR list refuses no start (was: exit 2)
    for name, brief in (("product", product), ("lab", tooling)):
        rc, out, _ = run([], brief, "{broken")
        ok(f"unreadable PR list, {name} start: allowed", rc == 0 and out == "", f"exit {rc}: {out}")
    # lab: the report line
    rc, out, _ = run(["lab"], prs=labs)
    ok("lab report with 3 lab lanes: counted and named, exit 0", rc == 0 and out.startswith("lab   3 lab lanes run (report only") and "PR #2" in out, f"exit {rc}: {out}")
    rc, out, _ = run(["lab"], prs=many)
    ok("lab report: product PRs are not lab lanes", rc == 0 and out.startswith("lab   0 lab lanes run"), f"exit {rc}: {out}")
    same = [pr(1, "tooling: a", "claude/aa-bb-111111", body="https://claude.ai/code/session_AB12"), pr(2, "tooling: a2", "claude/aa-bb-111111-fix")]
    rc, out, _ = run(["lab"], prs=same)
    ok("lab report: one lane's two lab PRs count once", out.startswith("lab   1 lab lanes run"), out)
    old = [pr(1, "tooling: a", "claude/aa-bb-111111", hours_ago=7), pr(2, "lab register 16 Dec", "claude/gg-hh-444444"),
           pr(3, "tooling: c", "claude/ii-jj-555555", labels=[{"name": "records"}])]
    rc, out, _ = run(["lab"], prs=old)
    ok("lab report: a lab PR idle over 6 h, the lab register and a records PR are not running lab lanes", out.startswith("lab   0 lab lanes run"), out)
    rc, out, _ = run(["lab"], prs=[], starts="2026-12-16T06:00:00+00:00\nnot a time\n2026-12-16T03:00:00+00:00\n")
    ok("lab report: a start 30 min ago with no PR yet counts; a damaged line and an old start do not", out.startswith("lab   1 lab lanes run") and "no PR yet" in out, out)
    rc, out, _ = run(["lab"], prs="{broken")
    ok("lab report with an unreadable PR list: an ACT, exit 2", rc == 2 and out.startswith("ACT   lab:"), f"exit {rc}: {out}")
    # wip: lead-watch's report line
    rc, out, _ = run(["wip"], prs=many[:3])
    ok("wip with 3 open lane PRs: a wip line, exit 0", rc == 0 and out.startswith("wip   3 open lane PRs") and "over" not in out, f"exit {rc}: {out}")
    rc, out, _ = run(["wip"], prs=many)
    ok("wip with 14 open lane PRs: still a wip line and exit 0, with a note, never an ACT", rc == 0 and out.startswith("wip   14 open lane PRs") and "over 12" in out and "ACT" not in out, f"exit {rc}: {out}")
    rc, out, _ = run(["wip"], prs=many[:12])
    ok("wip with exactly 12: no note", rc == 0 and "over" not in out, f"exit {rc}: {out}")
    mixed = many[:2] + labs + [pr(50, "R1.9 x", "claude/kk-ll-666666", draft=True), pr(51, "R1.9 y", "lead/records"),
                               pr(52, "R1.9 z", "claude/mm-nn-777777", hours_ago=30), pr(53, "bump", "claude/oo-pp-888888", user={"login": "dependabot[bot]", "type": "Bot"}),
                               pr(54, "R1.9 r", "claude/qq-rr-999999", labels=[{"name": "records"}])]
    rc, out, _ = run(["wip"], prs=mixed)
    ok("wip counts product lane PRs only (no lab title, draft, lead/*, idle 24 h, bot, records)", out.startswith("wip   2 open lane PRs"), out)
    rc, out, _ = run(["wip"], prs="{broken")
    ok("wip with an unreadable PR list: an ACT, exit 2", rc == 2 and out.startswith("ACT   wip:"), f"exit {rc}: {out}")
    # record: only a lab start is written down
    rc, out, kept = run(["record"], tooling)
    ok("record writes a lab start", rc == 0 and kept.strip() == at, kept)
    rc, out, kept = run(["record"], "Item: none (qa)\nTakes row LR-300.\n")
    ok("record: a brief naming an LR row is a lab start", kept.strip() == at, kept)
    rc, out, kept = run(["record"], "Item: none (lead)\nTakes row LR-300.\n")
    ok("record: a Lead brief naming rows is not a lab start", kept == "", kept)
    rc, out, kept = run(["record"], product)
    ok("record writes nothing for a product start", rc == 0 and kept == "", kept)
    print(f"{passed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
