#!/usr/bin/env python3
"""WIP cap on open product PRs (P-1093 "Yes, finish-first": at most 8 open product PRs; P-1090: enforced by a tool, not
text). wip-cap.yml runs this on every PR open/ready/push/close/reopen and on a schedule; it posts one check run named
`wip-cap` on the head of every open, non-draft PR, and Mergify's product queues require `check-success = wip-cap`.

Which PRs count: by the FILES changed, as Mergify routes (Lead 15 on #7690: a title alone must not take a PR out):
  * open, not a draft, base main, head branch in this repository, head not mergify/* (a merge-queue batch);
  * at least one changed file matches the product queue's own pattern (PRODUCT below, .mergify.yml's product queue:
    outside the pipeline and records paths) and is not a qa or test file (product/qa/, prototype/studio/tests/: the
    verdicts queue's paths). So pipeline, records, qa and test-only PRs are outside the cap whatever their title, and
    an app-code PR is counted whatever its title. Also outside: a PR labelled `urgent` (the P-214 main-red route; the
    urgent queue does not read wip-cap) and a dependabot branch. A PR whose files cannot be read fails closed (exit 1,
    nothing posted).
The decision (cap 8, WIP_CAP overrides). Every product PR, finish-list ones included, takes one of the 8 slots:
  1. a PR whose CURRENT head already has wip-cap success keeps its slot (Lead 15, minor (b): wip-cap is a queue
     condition, so a slot taken back would dequeue a queued PR; a new push, a close or a merge frees the slot);
  2. then the PRs labelled `finish-list` (finish-list.txt, P-1093's finish-first order), oldest first;
  3. then the other product PRs, oldest first (lowest PR number).
  The first 8 pass; the rest fail with "over the WIP cap: N open product PRs, F on the finish list (cap 8)". So more
  than 8 finish-list PRs do not all pass (Lead 15, minor (a)): the cap stays 8.
  A checked PR outside the cap gets success "outside the WIP cap (<reason>)" (never left without the check).
Usage:
  python3 -I wip-cap.py decide --prs <file.json>   the GitHub list-pulls JSON (a list), each PR with "files": [paths]
                                                   and optionally "prior": the head's wip-cap conclusion; prints one
                                                   JSON line per checked PR {number, sha, conclusion, title, summary}
  python3 -I wip-cap.py post                       reads open PRs, their files and their heads' wip-cap runs
                                                   (GITHUB_REPOSITORY, GITHUB_TOKEN; every page), posts the check runs;
                                                   exit 1 when GitHub cannot be read or a post fails
  python3 -I wip-cap.py --self-test                planted lists (9 PRs: the newest non-finish one fails, ...); exit 1 on FAIL
Token: checks: write, pull-requests: read (wip-cap.yml). No model, US$0."""
import json, os, re, sys, urllib.request

CAP = int(os.environ.get("WIP_CAP", "8"))
LABEL = "finish-list"
NAME = "wip-cap"
# The product queue's pattern in .mergify.yml, character for character (--self-test compares them when .mergify.yml is beside it).
PRODUCT = re.compile(r"^(?!(\.github/|\.githooks/|\.mergify\.yml$|\.claude/|AGENTS\.md$|CLAUDE\.md$|ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/|ai-workers/problem-1-pathway-setup-and-form-filling/product/([^/]+/)*[^/]+\.(md|png|jpe?g|gif|webp|svg|txt|html)$))")
QA_TESTS = re.compile(r"^ai-workers/problem-1-pathway-setup-and-form-filling/(product/qa/|prototype/studio/tests/)")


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


def app_files(pr):
    """The changed files that make a PR a product PR (product pattern, not qa or tests). No file list: counted."""
    files = pr.get("files")
    if files is None:
        return ["(files not read)"]
    return [f for f in files if PRODUCT.search(f) and not QA_TESTS.search(f)]


def outside(pr):
    """The reason a checked PR is outside the cap (not counted), or None for a product PR."""
    if ((pr.get("head") or {}).get("ref") or "").startswith("dependabot/"):
        return "a dependabot PR"
    if "urgent" in labels(pr):
        return "labelled urgent, the P-214 route"
    if not app_files(pr):
        return "no app-code file: pipeline, records, qa or tests only"
    return None


def is_product(pr, repo=None):
    return checked(pr, repo) and outside(pr) is None


def decide(prs, cap=CAP, repo=None):
    """[(pr, conclusion, summary)] for every checked PR, by PR number."""
    prs = sorted((p for p in prs if checked(p, repo)), key=lambda p: int(p["number"]))
    prod = [p for p in prs if outside(p) is None]
    n, f = len(prod), sum(1 for p in prod if LABEL in labels(p))
    held = [p for p in prod if p.get("prior") == "success"]
    fin = [p for p in prod if p not in held and LABEL in labels(p)]
    rest = [p for p in prod if p not in held and p not in fin]
    order = held + fin + rest
    slot = {int(p["number"]): i for i, p in enumerate(order)}
    head = "%d open product PRs, %d on the finish list (cap %d; finish-list PRs count)" % (n, f, cap)
    out = []
    for p in prs:
        why = outside(p)
        if why:
            out.append((p, "success", "outside the WIP cap (%s): %s" % (why, head))); continue
        i = slot[int(p["number"])]
        if p in held:
            out.append((p, "success", "keeps its slot (this head already passed): " + head))
        elif i < cap:
            out.append((p, "success", ("on the finish list, within the WIP cap: " if LABEL in labels(p) else "within the WIP cap: ") + head))
        else:
            out.append((p, "failure", "over the WIP cap: %s, P-1093; slots go to PRs already passing, then the finish "
                        "list, then the oldest. Fix: finish or close an older product PR, or the Lead adds this PR to "
                        "product/finish-list.txt" % head))
    return out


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
    runs_by = {}
    try:   # each checked PR's files (as Mergify routes) and its head's latest wip-cap run (a slot kept, minor (b))
        for p in prs:
            if not checked(p, repo):
                continue
            files = []
            for page in range(1, 31):   # GitHub lists at most 3,000 files
                got = api("%s/repos/%s/pulls/%s/files?per_page=100&page=%d" % (root, repo, p["number"], page), token)
                files += [x.get("filename") or "" for x in got]
                if len(got) < 100:
                    break
            else:
                files.append("(over 3,000 files: counted)")
            p["files"] = files
            runs = api("%s/repos/%s/commits/%s/check-runs?check_name=%s&filter=latest" % (root, repo, p["head"]["sha"], NAME), token).get("check_runs") or []
            runs_by[p["number"]] = runs
            # a slot is kept only if it was GIVEN as a slot (an "outside" pass, e.g. while labelled urgent, is not one)
            given = runs and not ((runs[0].get("output") or {}).get("summary") or "").startswith("outside")
            p["prior"] = runs[0].get("conclusion") if given else None
    except Exception as e:   # fail closed: no partial count is posted
        print("wip-cap: cannot read a PR's files or checks (%s); nothing was posted" % e); return 1
    bad = 0
    rows = decide(prs, repo=repo)
    for p, concl, summary in rows:
        sha = p["head"]["sha"]
        body = {"status": "completed", "conclusion": concl, "output": {"title": summary[:120], "summary": summary}}
        try:   # one wip-cap run per head, updated in place (reviewer-gate.py's way); unchanged -> no write
            have = runs_by.get(p["number"]) or []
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
    APP = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/demo.ts"
    REC = "ai-workers/problem-1-pathway-setup-and-form-filling/product/STATE.md"
    def pr(n, title="screens: PL-11b part", draft=False, lab=(), ref=None, files=(APP,), prior=None):
        return {"number": n, "title": title, "draft": draft, "state": "open", "labels": [{"name": x} for x in lab],
                "base": {"ref": "main"}, "head": {"ref": ref or "claude/x-%d" % n, "sha": "%040d" % n,
                "repo": {"full_name": "o/r"}}, "files": list(files), "prior": prior}
    def got(prs, cap=8):
        return {p["number"]: c for p, c, _ in decide(prs, cap, "o/r")}
    def prod(prs, cap=8):
        return {p["number"] for p, c, _ in decide(prs, cap, "o/r") if outside(p) is None}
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
    fl = [pr(n, lab=["finish-list"]) for n in range(501, 511)]
    g = got(fl)
    ok("10 PRs all on the finish list: the 8 oldest pass, #509 #510 fail (finish-list PRs count, minor (a))",
       [g[n] for n in range(501, 511)] == ["success"] * 8 + ["failure"] * 2)
    s = [x for p, c, x in decide(fl, 8, "o/r") if c == "failure"][0]
    ok("the summary says finish-list PRs count", "10 on the finish list" in s and "finish-list PRs count" in s)
    held = [pr(n, prior="success") for n in range(601, 609)]
    g = got(held + [pr(700, lab=["finish-list"])])
    ok("8 PRs already passing keep their slots; a new finish-list PR waits (no dequeue, minor (b))",
       all(g[n] == "success" for n in range(601, 609)) and g[700] == "failure")
    g = got([pr(n, prior="failure") for n in range(601, 609)] + [pr(609), pr(700, lab=["finish-list"])])
    ok("PRs that failed before hold no slot: the finish-list PR goes first, the newest other (#609) fails", g[700] == "success" and g[609] == "failure")
    # Lead 15's Major: a title takes nothing out; the files decide (as Mergify routes)
    titled = [pr(201, "pipeline: x"), pr(202, "tooling: x"), pr(203, "runtime: LR-140 lab row"), pr(204, "screens: fix (P-214)"),
              pr(205, "Revert \"x\""), pr(206, "qa: x"), pr(207, "records: x"), pr(208, "ship-security: x"), pr(209, "cleanup: x")]
    ok("an app-code PR is counted whatever its title (pipeline:, tooling:, lab, LR-, P-214, Revert, qa:, records:, ship-security:, cleanup:)",
       prod(titled) == set(range(201, 210)))
    others = [pr(301, files=[REC]), pr(302, files=[".github/workflows/x.yml", ".mergify.yml"]),
              pr(303, files=["ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/x.py"]),
              pr(304, files=["ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/runs/x.json"]),
              pr(305, files=["ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/x.spec.ts"]),
              pr(306, lab=["urgent"]), pr(307, ref="dependabot/npm/x")]
    g = got(nine[:8] + others)
    ok("records, pipeline, tools, qa and test-only PRs, urgent and dependabot: outside, and pass (never stuck)",
       prod(nine[:8] + others) == set(range(101, 109)) and set(g.values()) == {"success"} and set(range(301, 308)) <= set(g))
    ok("one app file among records counts the PR", outside(pr(310, files=[REC, APP])) is None)
    ok("a PR whose files were not read is counted", outside(dict(pr(311), files=None)) is None)
    g = got(nine + [pr(401, draft=True), pr(402, ref="mergify/merge-queue/abc")])
    ok("drafts and merge-queue batches get no check", 401 not in g and 402 not in g)
    fork = pr(403); fork["head"]["repo"]["full_name"] = "someone/fork"
    ok("a fork's PR is not counted", 403 not in got(nine[:8] + [fork]))
    base = pr(404); base["base"]["ref"] = "lead/x"
    ok("a PR to another base is not counted", 404 not in got([base]))
    g = got(nine, cap=5)
    ok("WIP_CAP 5: #106-#109 fail", [g[n] for n in range(101, 110)] == ["success"] * 5 + ["failure"] * 4)
    over = [s for p, c, s in decide(nine, 8, "o/r") if c == "failure"][0]
    ok("the failure says the count, the cap and the fix", "9 open product PRs" in over and "cap 8" in over and "finish-list.txt" in over)
    mfy = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", ".mergify.yml")
    if os.path.exists(mfy):
        ok("PRODUCT is the product queue's pattern in .mergify.yml, character for character",
           ("files ~= " + PRODUCT.pattern) in open(mfy, encoding="utf-8").read())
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
