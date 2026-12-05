#!/usr/bin/env python3
"""Lane watchdog (throughput panel change 4, "lanes keep moving without a driver", 30 Nov; lab lane L2 under P-872).
The panel measured 80% of a product PR's open time as idle gaps over 2 h with no push, and the only clock was the Lead's
30-minute check on the Mac. A cloud routine runs this every 30 min (tools/lane-watchdog-routine.md); it keeps working
through Lead hand-overs.
  Lane PR  open, its branch is a lane's (claude/...), not queued and not approved-and-waiting (labels "queued" or
           "review: approved" with no failed part: the queue owns it). Drafts count: lanes work in drafts.
  Named    no push for --quiet minutes (90): its head commit's committer time is older (a merge of main is a push; a
           commit made long before its push looks quiet at once and gets one wake). Newest PRs first (review M3 on #4399).
           Quiet for more than --stale hours (48): named, never woken (a parked draft is the Lead's to close or freeze).
  Woken    with --post, once per head commit: one comment on the PR. Its first line is "/rerun failed" when ci.yml's newest
           run for the head and branch ended failed (what comment-run.yml re-runs: only those parts, P-371: never cancel; it
           replies with the run); other red checks (pr-rules, guards ...) are named in the words, never re-run, then the
           wake words. A cloud lane is subscribed to its PR, so the comment wakes it, and its reviewer with it (next skill
           §5). The PR's own comments are the memory: a head already named in a watchdog comment is not posted again, so a
           fresh routine session each run needs no state file (read with since=<head time>, every page: review B1). At most
           --max posts a run (5); the rest are named only. A PR labelled records is the Lead's: never named.
Lane names come from merge-wake.py's lane() on the saved app view when there is one (the Lead's Mac), else "lane: see the PR".
  python3 -I product/tools/lane-watchdog.py --prs prs.json [--now EPOCH] [--quiet 90] [--post] [--max 5] [--app-view FILE]
  python3 -I product/tools/lane-watchdog.py --fetch [--repo o/r] ...      reads the open PRs through gh api (the routine)
prs.json: [{number, title, headRefName, headSha, pushedAt (ISO 8601), labels: [names], failed: [ci.yml part names],
           other: [other red check names], woken: [head shas already named in a watchdog comment]}]
Prints one line per lane PR named, then a summary; exit 0, or 2 when the input cannot be read (said, never "ok").
Test: product/tools/check-lane-watchdog.sh. US$0; with --fetch 1 GitHub call a lane PR plus 3-5 a quiet one."""
import argparse, importlib.util, json, os, subprocess, sys, time
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
TAG = "**Lane watchdog (throughput change 4):**"
_mw = importlib.util.spec_from_file_location("merge_wake", os.path.join(HERE, "merge-wake.py"))
mw = importlib.util.module_from_spec(_mw); _mw.loader.exec_module(mw)   # main() runs only as a script
clean, lane_of = mw.clean, mw.lane


def gh_cmd():
    return os.environ.get("LANE_WATCHDOG_GH", "gh").split()


def gh(*a):
    r = subprocess.run(gh_cmd() + ["api", *a], capture_output=True, text=True, timeout=60)
    if r.returncode:
        raise RuntimeError(clean(r.stderr or r.stdout or "gh failed", 120))
    return json.loads(r.stdout or "null")


def pages(path, key=None, most=5):
    """Every page of a list endpoint (at most `most`); `key` for endpoints that wrap the list ({"jobs": [...]})."""
    out = []
    for n in range(1, most + 1):
        one = gh(f"{path}{'&' if '?' in path else '?'}per_page=100&page={n}")
        one = one.get(key, []) if key else one
        out += one
        if len(one) < 100:
            return out
    print(f"ACT   lane-watchdog: {path.split('?')[0]} has more than {most * 100} entries: the rest were not read")
    return out


def epoch(iso):
    return datetime.fromisoformat(str(iso).replace("Z", "+00:00")).timestamp()


def fetch(repo):
    """Open lane PRs (this repository's claude/* branches) with their head commit time."""
    out = []
    for p in pages(f"repos/{repo}/pulls?state=open"):
        ref = p["head"]["ref"]
        if not ref.startswith("claude/") or (p["head"].get("repo") or {}).get("full_name") != repo:
            continue
        sha = p["head"]["sha"]
        c = gh(f"repos/{repo}/commits/{sha}")
        out.append({"number": p["number"], "title": p.get("title") or "", "headRefName": ref, "headSha": sha,
                    "pushedAt": c["commit"]["committer"]["date"], "labels": [l["name"] for l in p.get("labels") or []]})
    return out


def details(repo, p):
    """For a quiet lane PR only: the failed parts of ci.yml's newest run for the head and branch (what comment-run's
    /rerun failed re-runs), the other red checks, and whether a watchdog comment since the head already names it."""
    sha, ref = p["headSha"], p["headRefName"]
    runs = gh(f"repos/{repo}/actions/workflows/ci.yml/runs?head_sha={sha}&branch={ref}&event=pull_request&per_page=10").get("workflow_runs", [])
    run = next((r for r in runs if (r.get("head_repository") or {}).get("full_name") == repo and r.get("head_branch") == ref), None)
    p["failed"] = []
    if run and run.get("status") == "completed" and run.get("conclusion") in ("failure", "timed_out", "cancelled"):
        jobs = pages(f"repos/{repo}/actions/runs/{run['id']}/jobs?filter=latest", key="jobs", most=2)
        p["failed"] = sorted({j["name"] for j in jobs if j.get("conclusion") in ("failure", "timed_out", "cancelled") and j["name"] != "ci"}) or ["ci"]
    checks = pages(f"repos/{repo}/commits/{sha}/check-runs?filter=latest", key="check_runs", most=2)
    p["other"] = sorted({c["name"] for c in checks if c.get("conclusion") in ("failure", "timed_out")} - set(p["failed"]) - {"ci"})
    cs = pages(f"repos/{repo}/issues/{p['number']}/comments?since={p['pushedAt']}")
    p["woken"] = [sha] if any(TAG in (c.get("body") or "") and sha in (c.get("body") or "") for c in cs) else []


def is_lane(p):
    labels = set(p.get("labels") or [])
    if not str(p.get("headRefName", "")).startswith("claude/") or labels & {"queued", "records"}:
        return False
    return not ("review: approved" in labels and not p.get("failed"))


def body(p, quiet_min, now):
    sha, mins = p["headSha"], (now - epoch(p["pushedAt"])) / 60
    first = "/rerun failed\n\n" if p.get("failed") else ""
    parts = f" ci failed on this head: {', '.join(clean(x, 60) for x in p['failed'][:6])}; the line above re-runs only those parts (comment-run.yml; P-371: if the log shows a code cause, fix and push instead)." if p.get("failed") else ""
    if p.get("other"):
        parts += f" Also red (not re-run here; fix or answer them): {', '.join(clean(x, 40) for x in p['other'][:6])}."
    return (f"{first}{TAG} no push for {mins:.0f} min (over {quiet_min}) on `{sha}`.{parts} "
            f"Lane of this PR: pick it up now, re-launch your reviewer on the head if a round is owed, or say in a comment what it waits for. "
            f"(Posted once per head by the 30-minute cloud routine, tools/lane-watchdog-routine.md.)")


def main(argv=None):
    a = argparse.ArgumentParser(); src = a.add_mutually_exclusive_group(required=True)
    src.add_argument("--prs"); src.add_argument("--fetch", action="store_true")
    a.add_argument("--repo", default="expat-ready/xpatready"); a.add_argument("--now", type=float); a.add_argument("--quiet", type=int, default=90)
    a.add_argument("--post", action="store_true"); a.add_argument("--max", type=int, default=5); a.add_argument("--stale", type=float, default=48)
    a.add_argument("--app-view", default=os.path.join(HERE, "..", "state", "app-view-latest.txt"))
    o = a.parse_args(argv); now = o.now or time.time()
    try:
        prs = fetch(o.repo) if o.fetch else json.load(open(o.prs, encoding="utf-8"))
        if not isinstance(prs, list):
            raise ValueError("not a list of pull requests")
        for p in prs:
            epoch(p["pushedAt"]); p["number"], p["headSha"], p["headRefName"]
    except Exception as e:  # noqa: BLE001 - unreadable input is exit 2, said
        print(f"ACT   lane-watchdog: the open PRs could not be read ({type(e).__name__}: {clean(e, 120)}): nothing judged"); return 2
    view = open(o.app_view, encoding="utf-8").read() if os.path.exists(o.app_view) else ""
    named = posted = 0; lanes = 0
    for p in sorted(prs, key=lambda x: -x["number"]):   # newest first: live lanes before parked drafts (review M3)
        if not str(p.get("headRefName", "")).startswith("claude/") or set(p.get("labels") or []) & {"queued", "records"}:
            continue
        quiet = (now - epoch(p["pushedAt"])) / 60 >= o.quiet
        if quiet and o.fetch:
            try:
                details(o.repo, p)
            except Exception as e:  # noqa: BLE001
                print(f"ACT   lane-watchdog: #{p['number']}: its checks or comments could not be read ({clean(e, 80)}): named, not woken"); p["woken"] = [p["headSha"]]
        if not is_lane(p):
            continue
        lanes += 1
        if not quiet:
            continue
        named += 1
        who = lane_of(view, p["number"], p["headRefName"]) if view else "lane: see the PR"
        mins = (now - epoch(p["pushedAt"])) / 60
        line = f"QUIET #{p['number']} {clean(p.get('title', ''), 60)}: no push for {mins // 60:.0f} h {mins % 60:02.0f} min on {p['headSha'][:9]}; {who}"
        if p.get("failed"):
            line += f"; failed: {', '.join(clean(x, 40) for x in p['failed'][:4])}"
        if p.get("other"):
            line += f"; also red: {', '.join(clean(x, 40) for x in p['other'][:4])}"
        if not o.post:
            print(line); continue
        if p["headSha"] in (p.get("woken") or []):
            print(line + "; already woken for this head"); continue
        if mins > o.stale * 60:
            print(line + f"; quiet over {o.stale:g} h: named, not woken (parked: the Lead closes or freezes it)"); continue
        if posted >= o.max:
            print(line + f"; not woken ({o.max} posts this run already)"); continue
        try:
            r = subprocess.run(gh_cmd() + ["api", "-X", "POST", f"repos/{o.repo}/issues/{p['number']}/comments", "-f", f"body={body(p, o.quiet, now)}"],
                               capture_output=True, text=True, timeout=60)
            ok, why = r.returncode == 0, clean(r.stderr or r.stdout, 80)
        except (subprocess.TimeoutExpired, OSError) as e:
            ok, why = False, clean(e, 80)
        posted += ok
        print(line + ("; woken (comment posted" + (", /rerun failed" if p.get("failed") else "") + ")" if ok else f"; ACT: the wake comment failed ({why})"))
    print(f"lane-watchdog: {lanes} lane PRs open, {named} with no push for {o.quiet} min or more, {posted} woken")
    return 0


if __name__ == "__main__":
    sys.exit(main())
