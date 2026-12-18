#!/usr/bin/env python3
"""WIP cap on open product PRs (P-1093 "Yes, finish-first": at most 8 open product PRs; P-1090: enforced by a tool, not
text). wip-cap.yml runs this on every PR open/ready/push/close/reopen and on a schedule; it posts one check run named
`wip-cap` on the head of every open, non-draft product PR, and Mergify's product queues require `check-success = wip-cap`.

Which PRs count (the PR-title classification the lanes and lab-cap.py already use, so no file list is read):
  * open, not a draft, base main, head branch in this repository, head not mergify/* (a merge-queue batch);
  * a product title: NOT `qa:` / `records:` (any case), NOT a lab title (lab-cap.py's LAB: the word "lab", an LR-<n>
    row, or a title starting tooling:, pipeline:, ship-security: or cleanup:), NOT a main-red fix (P-214: the title names
    P-214, or starts "Revert "), NOT a dependabot branch. Reviews, qa and main-red fixes stay outside the cap (P-1093).
The decision (cap 8, WIP_CAP overrides):
  * every PR labelled `finish-list` (finish-list.txt, P-1093's finish-first order) passes and takes a slot first;
  * the other product PRs take the remaining slots oldest first (lowest PR number); those left over, the NEWEST, fail
    with "over the WIP cap: N open product PRs (cap 8)". At or under the cap every product PR passes.
  * A PR that is not a product PR gets no check (no product queue reads it).
Usage:
  python3 -I wip-cap.py decide --prs <file.json>   the GitHub list-pulls JSON (a list); prints one JSON line per product
                                                   PR {number, sha, conclusion, title, summary}; exit 0
  python3 -I wip-cap.py post                       reads open PRs (GITHUB_REPOSITORY, GITHUB_TOKEN; every page), posts
                                                   the check runs; exit 1 when GitHub cannot be read or a post fails
  python3 -I wip-cap.py --self-test                planted lists (9 PRs: the newest non-finish one fails, ...); exit 1 on FAIL
Token: checks: write, pull-requests: read (wip-cap.yml). No model, US$0."""
import json, os, re, sys, urllib.request

CAP = int(os.environ.get("WIP_CAP", "8"))
LABEL = "finish-list"
NAME = "wip-cap"
NOT_PRODUCT = re.compile(r"^\s*(qa|records)\s*:", re.I)
LAB = re.compile(r"\blab\b|\bLR-\d+\b|^\s*(tooling|pipeline|ship-security|cleanup)\b", re.I)   # lab-cap.py's LAB
MAIN_RED = re.compile(r"\bP-214\b|^\s*Revert\b", re.I)


def labels(pr):
    return {(l.get("name") if isinstance(l, dict) else str(l)) for l in pr.get("labels") or []}


def checked(pr, repo=None):
    """True for a PR that gets a wip-cap check: open, not a draft, base main, head in this repository, not a batch."""
    if pr.get("state", "open") != "open" or pr.get("draft"):
        return False
    base, head = pr.get("base") or {}, pr.get("head") or {}
    if base.get("ref", "main") != "main" or (head.get("ref") or "").startswith("mergify/"):
        return False
    hrepo = (head.get("repo") or {}).get("full_name")
    return not (repo and hrepo and hrepo != repo)


def outside(pr):
    """The reason a checked PR is outside the cap (not counted), or None for a product PR."""
    title = pr.get("title") or ""
    if ((pr.get("head") or {}).get("ref") or "").startswith("dependabot/"):
        return "a dependabot PR"
    if NOT_PRODUCT.search(title):
        return "a qa: or records: title"
    if LAB.search(title):
        return "a lab, pipeline or tooling title"
    if MAIN_RED.search(title):
        return "a main-red fix (P-214 or Revert)"
    return None


def is_product(pr, repo=None):
    """True for an open, non-draft product PR (the title classification above)."""
    return checked(pr, repo) and outside(pr) is None


def decide(prs, cap=CAP, repo=None):
    """[(pr, conclusion, summary)] for every checked PR, oldest first. A PR outside the cap passes (Mergify routes by
    files, this by title: a PR titled pipeline: that carries app code would otherwise wait forever for its check)."""
    prs = sorted((p for p in prs if checked(p, repo)), key=lambda p: int(p["number"]))
    prod = [p for p in prs if outside(p) is None]
    n = len(prod)
    fin = [p for p in prod if LABEL in labels(p)]
    room = max(0, cap - len(fin))
    out, used = [], 0
    for p in prs:
        why = outside(p)
        if why:
            out.append((p, "success", "outside the WIP cap (%s): %d open product PRs (cap %d)" % (why, n, cap)))
            continue
        if LABEL in labels(p):
            out.append((p, "success", "on the finish list: %d open product PRs (cap %d)" % (n, cap)))
        elif n <= cap or used < room:
            used += 1
            out.append((p, "success", "within the WIP cap: %d open product PRs (cap %d)" % (n, cap)))
        else:
            out.append((p, "failure", "over the WIP cap: %d open product PRs (cap %d, P-1093); this is one of the newest "
                        "outside the finish list. Fix: finish or close an older product PR, or the Lead adds this PR to "
                        "product/finish-list.txt" % (n, cap)))
    return sorted(out, key=lambda r: int(r[0]["number"]))


def api(url, token, data=None, method="GET"):
    req = urllib.request.Request(url, method=method, data=None if data is None else json.dumps(data).encode())
    req.add_header("Authorization", "Bearer " + token)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def post():
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if not repo or not token:
        print("wip-cap: GITHUB_REPOSITORY and GITHUB_TOKEN are needed; nothing was posted"); return 1
    root = os.environ.get("GITHUB_API_URL", "https://api.github.com")
    prs = []
    try:
        for page in range(1, 11):
            got = api("%s/repos/%s/pulls?state=open&per_page=100&page=%d" % (root, repo, page), token)
            prs += got
            if len(got) < 100:
                break
        else:
            raise RuntimeError("over 1,000 open PRs: the count would be cut short")
    except Exception as e:   # fail closed: no partial count is posted
        print("wip-cap: cannot read the open PRs (%s); nothing was posted" % e); return 1
    bad = 0
    rows = decide(prs, repo=repo)
    for p, concl, summary in rows:
        sha = p["head"]["sha"]
        body = {"status": "completed", "conclusion": concl, "output": {"title": summary[:120], "summary": summary}}
        try:   # one wip-cap run per head, updated in place (reviewer-gate.py's way); unchanged -> no write
            have = api("%s/repos/%s/commits/%s/check-runs?check_name=%s&filter=latest" % (root, repo, sha, NAME), token).get("check_runs") or []
            if have and have[0].get("conclusion") == concl and (have[0].get("output") or {}).get("summary") == summary:
                print("#%s %s (unchanged)" % (p["number"], concl)); continue
            if have:
                api("%s/repos/%s/check-runs/%s" % (root, repo, have[0]["id"]), token, body, "PATCH")
            else:
                api("%s/repos/%s/check-runs" % (root, repo), token, dict(body, name=NAME, head_sha=sha), "POST")
            print("#%s %s %s" % (p["number"], concl, summary))
        except Exception as e:
            bad += 1; print("#%s: post failed (%s)" % (p["number"], e))
    print("wip-cap: %d checked PRs, %d product, %d over the cap, %d post failures" % (len(rows), sum(1 for r in rows if outside(r[0]) is None), sum(1 for r in rows if r[1] == "failure"), bad))
    return 1 if bad else 0


def selftest():
    fails = 0
    def pr(n, title="screens: PL-11b part", draft=False, lab=(), ref=None):
        return {"number": n, "title": title, "draft": draft, "state": "open", "labels": [{"name": x} for x in lab],
                "base": {"ref": "main"}, "head": {"ref": ref or "claude/x-%d" % n, "sha": "%040d" % n,
                "repo": {"full_name": "o/r"}}}
    def got(prs, cap=8):
        return {p["number"]: c for p, c, _ in decide(prs, cap, "o/r")}
    def prod(prs, cap=8):
        return {p["number"]: c for p, c, _ in decide(prs, cap, "o/r") if outside(p) is None}
    def ok(name, cond):
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + name); fails += 0 if cond else 1
    nine = [pr(n) for n in range(101, 110)]
    g = got(nine)
    ok("9 product PRs: the newest (#109) fails, the 8 older pass", g[109] == "failure" and all(g[n] == "success" for n in range(101, 109)))
    ok("8 product PRs: all pass", set(got(nine[:8]).values()) == {"success"})
    g = got(nine[:8] + [pr(109, lab=["finish-list"])])
    ok("9 PRs, the newest on the finish list: it passes, the newest other (#108) fails", g[109] == "success" and g[108] == "failure" and g[107] == "success")
    g = got(nine + [pr(110, lab=["finish-list"]), pr(111, lab=["finish-list"])])
    ok("11 PRs, 2 on the finish list: both pass, 6 oldest others pass, #107-#109 fail",
       g[110] == g[111] == "success" and [g[n] for n in range(101, 110)].count("success") == 6 and g[107] == g[108] == g[109] == "failure")
    others = [pr(201, "qa: after-merge R1.5"), pr(202, "records: STATE"), pr(203, "pipeline: wip cap"), pr(204, "tooling: x"),
              pr(205, "runtime: LR-140 lab row"), pr(206, "screens: fix main red (P-214)"), pr(207, "Revert \"x\""),
              pr(208, draft=True), pr(209, ref="mergify/merge-queue/abc"), pr(210, ref="dependabot/npm/x"),
              pr(211, "QA: upper case"), pr(212, "Records: upper")]
    g = got(nine[:8] + others)
    ok("qa:, records:, pipeline/tooling/lab, P-214 and Revert fixes, dependabot: not counted, and pass (never stuck without a check)",
       set(prod(nine[:8] + others)) == set(range(101, 109)) and set(g.values()) == {"success"}
       and {201, 202, 203, 204, 205, 206, 207, 210, 211, 212} <= set(g))
    ok("drafts and merge-queue batches get no check", 208 not in g and 209 not in g)
    g = got(nine + [pr(401, "ship-security: SEC-3 headers"), pr(402, "cleanup: x")])
    ok("over the cap, a ship-security:/cleanup: PR still passes and is not counted", g[401] == g[402] == "success" and g[109] == "failure")
    fork = pr(301); fork["head"]["repo"]["full_name"] = "someone/fork"
    ok("a fork's PR is not counted", 301 not in got(nine[:8] + [fork]))
    base = pr(302); base["base"]["ref"] = "lead/x"
    ok("a PR to another base is not counted", 302 not in got([base]))
    g = got(nine, cap=5)
    ok("WIP_CAP 5: #106-#109 fail", [g[n] for n in range(101, 110)] == ["success"] * 5 + ["failure"] * 4)
    over = [s for p, c, s in decide(nine, 8, "o/r") if c == "failure"][0]
    ok("the failure says the count, the cap and the fix", "9 open product PRs (cap 8" in over and "finish-list.txt" in over)
    print("wip-cap self-test: %d failed" % fails)
    return 1 if fails else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["--self-test"]:
        sys.exit(selftest())
    if a == ["post"]:
        sys.exit(post())
    if len(a) == 3 and a[0] == "decide" and a[1] == "--prs":
        for p, c, s in decide(json.load(open(a[2], encoding="utf-8"))):
            print(json.dumps({"number": p["number"], "sha": (p.get("head") or {}).get("sha"), "conclusion": c, "title": p.get("title"), "summary": s}))
        sys.exit(0)
    print(__doc__); sys.exit(2)
