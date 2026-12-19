#!/usr/bin/env python3
"""WIP cap on APPROVED product PRs (P-1115, founder via Desk 6, 18 Dec 16:3x IST, "do whatever you recommend":
count only product PRs that are approved and unmerged; was P-1093 "Yes, finish-first": every open product PR, cap 8;
P-1090: enforced by a tool, not text). wip-cap.yml runs this on every PR open/ready/push/close/reopen/label and on a
schedule; it posts one check run named `wip-cap` on the head of every open, non-draft PR, and Mergify's product queues
require `check-success = wip-cap`.

Which PRs get a check: open, not a draft, base main, head branch in this repository, head not mergify/* (a batch).
Which of them are OUTSIDE the cap (never counted, always pass, summary starts "outside"):
  * no app-code file: every changed file is pipeline, records, qa or tests (product/qa/, prototype/studio/tests/), as
    Mergify routes (the product queue's own pattern, PRODUCT below). So qa PRs, review-only PRs (product/qa/reviews/)
    and test-only PRs are outside; a title alone never takes an app-code PR out (Lead 15 on #7690);
  * labelled `urgent` (the P-214 route; the urgent queue does not read wip-cap) or a dependabot branch;
  * NOT APPROVED (P-1115): no label `review: approved` and no "Reviewer: Approve <the full current head>" as the last
    Reviewer verdict on this head by a writer (reviewer-gate.py's comment rule, comment_approve()). Such a PR passes
    and is not counted, so an idle or unfinished PR never TAKES a slot (#6527, #7039 at 16:1x IST). Exception
    (review I1): a PR that already holds a slot (its head, or an earlier head of its own within FIXRED_DEPTH) keeps it
    while unapproved, "reserved": a comment Approve names one head, so every push or a Changes line would otherwise
    free the slot, hand it on, and on re-approval overflow the cap or dequeue a queued PR. The reservation lapses
    after WIP_RESERVE_HOURS (4) unapproved, counted from the later of the head's commit and the last Reviewer line
    naming the head by a writer (owner, member or collaborator; never a bot: no one else restarts the 4 hours) (review round 2: an abandoned PR must not hold a slot again). The label `review: approved`
    counts as approved until removed (the label guard takes it off a push with no Approve line, P-318 (1)).
A PR whose files or comments cannot be read fails closed (exit 1, nothing posted).
The decision for approved product PRs (cap 8, WIP_CAP overrides):
  1. a PR whose CURRENT head already has a wip-cap slot (a success that is not "outside") keeps it (Lead 15, minor (b):
     wip-cap is a queue condition, so a slot taken back would dequeue a queued PR);
  1b. fix-own-red (P-1115, rule 1 kept across a push): an approved PR whose new head was pushed on its own branch (its
     own lane) after an earlier head of it, among the last FIXRED_DEPTH commits, held a slot for THIS PR (the run's
     external_id is "pr-<N>": a run of another PR on a commit merged in from main never counts) keeps the slot;
  2. then the PRs labelled `finish-list` (finish-list.txt, P-1093's finish-first order), oldest first;
  3. then the other approved product PRs, oldest first (lowest PR number).
  Slots of 1 and 1b always pass; the first 8 of the order pass; the rest fail "over the WIP cap: N approved product
  PRs ...". A close, a merge, or a new head that is not fix-own-red frees a slot.
Usage:
  python3 -I wip-cap.py decide --prs <file.json>   the GitHub list-pulls JSON (a list), each PR with "files": [paths]
                                                   and optionally "prior" (the head's slot conclusion), "approved"
                                                   (bool; else read from labels and "comments") and "kept" (fix-own-red
                                                   sha); prints one JSON line per checked PR {number, sha, conclusion, title, summary}
  python3 -I wip-cap.py post [--dry]               reads open PRs, their files, comments and heads' wip-cap runs
                                                   (GITHUB_REPOSITORY, GITHUB_TOKEN; every page), posts the check runs
                                                   (--dry: prints the table, posts nothing); exit 1 when GitHub cannot
                                                   be read or a post fails
  python3 -I wip-cap.py --self-test                planted lists (9 approved: the 9th fails; 20 open, 3 approved: all
                                                   pass; fix-own-red keeps its slot; ...); exit 1 on FAIL
Token: checks: write, pull-requests: read (wip-cap.yml). No model, US$0.
Undo (P-1115): git revert of the PR that added "approved" here (back to every open product PR counted)."""
import importlib.util, json, os, re, sys, urllib.request

CAP = int(os.environ.get("WIP_CAP", "8"))
RESERVE_H = float(os.environ.get("WIP_RESERVE_HOURS", "4"))   # review round 2: a reserved slot lapses after this
FIXRED_DEPTH = 6   # fix-own-red: how many commits before the head are searched for this PR's earlier slot
LABEL = "finish-list"
APPROVED = "review: approved"
NAME = "wip-cap"
# The product queue's pattern in .mergify.yml, character for character (--self-test compares them when .mergify.yml is beside it).
PRODUCT = re.compile(r"^(?!(\.github/|\.githooks/|\.mergify\.yml$|\.claude/|AGENTS\.md$|CLAUDE\.md$|ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/|ai-workers/problem-1-pathway-setup-and-form-filling/product/([^/]+/)*[^/]+\.(md|png|jpe?g|gif|webp|svg|txt|html)$))")
QA_TESTS = re.compile(r"^ai-workers/problem-1-pathway-setup-and-form-filling/(product/qa/|prototype/studio/tests/)")


def _rg():
    """reviewer-gate.py beside this file (the one comment rule, P-964); wip-cap.yml checks out both. None if absent."""
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reviewer-gate.py")
    if not os.path.exists(p):
        return None
    spec = importlib.util.spec_from_file_location("reviewer_gate", p)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


RG = _rg()
WRITERS = getattr(RG, "WRITER", None) or ("OWNER", "MEMBER", "COLLABORATOR")   # who may restart the reserve clock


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


def approved(pr):
    """P-1115: label `review: approved`, or the last writer's Reviewer verdict on this head is "Reviewer: Approve
    <full head>" (reviewer-gate.py comment_approve). A precomputed "approved" wins (post() and tests set it)."""
    if "approved" in pr and pr["approved"] is not None:
        return bool(pr["approved"])
    if APPROVED in labels(pr):
        return True
    head = (pr.get("head") or {}).get("sha") or ""
    if not head or RG is None:
        return False
    return RG.comment_approve(pr.get("comments") or [], head) is not None


def own_slot(pr):
    """This PR already holds a slot: its head's run gave one (prior), or an earlier head of its own did (kept)."""
    if pr.get("reserve_expired") and not approved(pr):
        return False   # round 2: unapproved for over RESERVE_H hours -> the reservation lapses, the slot is freed
    return pr.get("prior") == "success" or bool(pr.get("kept"))


def _t(iso):
    import datetime
    return datetime.datetime.strptime(iso, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc).timestamp()


def unapproved_hours(commits, comments, head, now=None):
    """Hours since the later of the head commit's committer date and the newest writer "Reviewer:" line naming the head
    (a Changes after an Approve), i.e. how long this head has stood unapproved. Unreadable dates -> 0 (kept)."""
    import time
    try:
        t = _t(((commits[0].get("commit") or {}).get("committer") or {}).get("date"))
    except Exception:
        return 0.0
    for c in comments or []:   # a writer's line only (reviewer-gate.py's WRITER, no bot): anyone else cannot restart the clock
        if c.get("author_association") not in WRITERS or str((c.get("user") or {}).get("login") or "").endswith("[bot]"):
            continue
        if re.search(r"^\s*reviewer:.*\b" + head[:7], re.sub(r"[*_`]", "", c.get("body") or ""), re.I | re.M):
            try:
                t = max(t, _t(c.get("created_at")))
            except Exception:
                pass
    return ((now or time.time()) - t) / 3600.0


def kept_from(number, commits, runs_of, depth=None):
    """fix-own-red / reserve: walking the head and the FIXRED_DEPTH commits before it (newest first, as GET
    commits?sha=<head> lists them), THIS PR's newest own wip-cap run (external_id pr-<N>) decides: a slot -> that
    commit's sha; "outside" or a failure -> None, the slot is gone. Commits with no run of this PR (a new push not yet
    counted, or a commit merged in from main with another PR's run) are passed over. PIPE-BATCH-1218 (round 3 Important
    on #7754): only the head's predecessors were read, so a slot that lapsed on the head (reservation over 4 h) came back
    through an earlier head once the PR was re-approved or pushed, and 9 PRs held slots with a cap of 8."""
    for c in commits[:(depth or FIXRED_DEPTH) + 1]:
        runs = [r for r in runs_of(c["sha"]) or [] if r.get("external_id") == "pr-%s" % number]
        if runs:
            return c["sha"] if given(runs, number) else None
    return None


def outside(pr):
    """The reason a checked PR is outside the cap (not counted), or None for an approved product PR."""
    if ((pr.get("head") or {}).get("ref") or "").startswith("dependabot/"):
        return "a dependabot PR"
    if "urgent" in labels(pr):
        return "labelled urgent, the P-214 route"
    if not app_files(pr):
        return "no app-code file: pipeline, records, qa, review or tests only"
    if not approved(pr) and not own_slot(pr):
        return "not approved yet: no `review: approved` label and no \"Reviewer: Approve <this head>\"; P-1115 counts approved PRs only"
    return None


def is_product(pr, repo=None):
    return checked(pr, repo) and outside(pr) is None


def decide(prs, cap=CAP, repo=None):
    """[(pr, conclusion, summary)] for every checked PR, by PR number."""
    prs = sorted((p for p in prs if checked(p, repo)), key=lambda p: int(p["number"]))
    prod = [p for p in prs if outside(p) is None]
    n, f = len(prod), sum(1 for p in prod if LABEL in labels(p))
    r = sum(1 for p in prod if not approved(p))
    held = [p for p in prod if p.get("prior") == "success"]
    kept = [p for p in prod if p not in held and p.get("kept")]
    fin = [p for p in prod if p not in held and p not in kept and LABEL in labels(p)]
    rest = [p for p in prod if p not in held and p not in kept and p not in fin]
    order = held + kept + fin + rest
    slot = {int(p["number"]): i for i, p in enumerate(order)}
    head = "%d counted product PRs (%d approved, %d reserved), %d on the finish list (cap %d; finish-list PRs count; P-1115: unapproved PRs are not counted; a slot is reserved %g h at most)" % (n, n - r, r, f, cap, RESERVE_H)
    out = []
    for p in prs:
        why = outside(p)
        if why:
            out.append((p, "success", "outside the WIP cap (%s): %s" % (why, head))); continue
        i = slot[int(p["number"])]
        res = "" if approved(p) else "reserved while not approved on this head (approval withdrawn or a new push awaiting review); "
        if p in held:
            out.append((p, "success", "keeps its slot (this head already passed; %s): %s" % (res or "approved", head)))
        elif p in kept:
            out.append((p, "success", "keeps its slot (fix-own-red: its earlier head %s held it; %s): %s" % (str(p["kept"])[:12], res or "approved", head)))
        elif i < cap:
            out.append((p, "success", ("on the finish list, within the WIP cap: " if LABEL in labels(p) else "within the WIP cap: ") + head))
        else:
            out.append((p, "failure", "over the WIP cap: %s, P-1093/P-1115; slots go to PRs already holding one (fix-own-red "
                        "pushes included), then the finish list, then the oldest. Fix: finish or close an older approved "
                        "product PR, or the Lead adds this PR to product/finish-list.txt" % head))
    return out


def api(url, token, data=None, method="GET"):
    req = urllib.request.Request(url, method=method, data=None if data is None else json.dumps(data).encode())
    req.add_header("Authorization", "Bearer " + token)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def given(runs, number=None):
    """The newest wip-cap run, if it was GIVEN as a slot (success, not an "outside" pass, e.g. while unapproved or
    labelled urgent); with number, only a run posted for that PR (external_id "pr-<N>")."""
    if not runs:
        return None
    r = runs[0]
    if r.get("conclusion") != "success" or ((r.get("output") or {}).get("summary") or "").startswith("outside"):
        return None
    if number is not None and r.get("external_id") != "pr-%s" % number:
        return None
    return r


def post(dry=False):
    repo, token = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_TOKEN")
    if not repo or not token:
        print("wip-cap: GITHUB_REPOSITORY and GITHUB_TOKEN are needed; nothing was posted"); return 1
    if RG is None:
        print("wip-cap: reviewer-gate.py is not beside wip-cap.py (the approval rule); nothing was posted"); return 1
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
    def wip_runs(sha):
        return api("%s/repos/%s/commits/%s/check-runs?check_name=%s&filter=latest" % (root, repo, sha, NAME), token).get("check_runs") or []
    try:   # each checked PR's files (as Mergify routes), approval, and its head's latest wip-cap run (a slot kept, minor (b))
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
            runs = wip_runs(p["head"]["sha"])
            runs_by[p["number"]] = runs
            p["prior"] = "success" if given(runs) else None
            if not app_files(p) or "urgent" in labels(p) or p["head"]["ref"].startswith("dependabot/"):
                continue   # approval and fix-own-red matter only for a product PR
            comments = []
            if APPROVED in labels(p):
                p["approved"] = True
            else:
                comments = []
                for page in range(1, 31):
                    got = api("%s/repos/%s/issues/%s/comments?per_page=100&page=%d" % (root, repo, p["number"], page), token)
                    comments += got
                    if len(got) < 100:
                        break
                p["approved"] = RG.comment_approve(comments, p["head"]["sha"]) is not None
            if p["prior"] and p["approved"]:
                continue   # its head holds a slot and is approved (rule 1)
            back = api("%s/repos/%s/commits?sha=%s&per_page=%d" % (root, repo, p["head"]["sha"], FIXRED_DEPTH + 1), token)
            if not p["approved"]:   # round 2: how long unapproved (since the head's commit or the last Reviewer line on it)
                p["reserve_expired"] = unapproved_hours(back, comments, p["head"]["sha"]) > RESERVE_H
            if p["prior"]:
                continue
            # fix-own-red / reserve: an earlier head of this PR's own branch held a slot for this PR (approved or not:
            # a push awaiting its new Approve keeps the slot, so it is never given away and re-taken: review I1)
            p["kept"] = kept_from(p["number"], back, lambda sha, h=p["head"]["sha"], r=runs: r if sha == h else wip_runs(sha))
    except Exception as e:   # fail closed: no partial count is posted
        print("wip-cap: cannot read a PR's files, comments or checks (%s); nothing was posted" % e); return 1
    bad = 0
    rows = decide(prs, repo=repo)
    for p, concl, summary in rows:
        sha = p["head"]["sha"]
        if dry:
            print("#%s %s %s | %s" % (p["number"], concl, summary, (p.get("title") or "")[:70])); continue
        body = {"status": "completed", "conclusion": concl, "external_id": "pr-%s" % p["number"],
                "output": {"title": summary[:120], "summary": summary}}
        try:   # one wip-cap run per head, updated in place (reviewer-gate.py's way); unchanged -> no write
            have = runs_by.get(p["number"]) or []
            if have and have[0].get("conclusion") == concl and (have[0].get("output") or {}).get("summary") == summary \
                    and have[0].get("external_id") == body["external_id"]:
                print("#%s %s (unchanged)" % (p["number"], concl)); continue
            if have:
                api("%s/repos/%s/check-runs/%s" % (root, repo, have[0]["id"]), token, body, "PATCH")
            else:
                api("%s/repos/%s/check-runs" % (root, repo), token, dict(body, name=NAME, head_sha=sha), "POST")
            print("#%s %s %s" % (p["number"], concl, summary))
        except Exception as e:
            bad += 1; print("#%s: post failed (%s)" % (p["number"], e))
    print("wip-cap: %d checked PRs, %d approved product, %d over the cap, %d post failures%s" % (len(rows), sum(1 for r in rows if outside(r[0]) is None), sum(1 for r in rows if r[1] == "failure"), bad, " (dry: nothing posted)" if dry else ""))
    return 1 if bad else 0


def selftest():
    fails = 0
    APP = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/demo.ts"
    REC = "ai-workers/problem-1-pathway-setup-and-form-filling/product/STATE.md"
    def pr(n, title="screens: PL-11b part", draft=False, lab=(APPROVED,), ref=None, files=(APP,), prior=None, comments=None, kept=None):
        # approved by default (the label); lab=() and comments decide otherwise
        return {"number": n, "title": title, "draft": draft, "state": "open", "labels": [{"name": x} for x in lab],
                "base": {"ref": "main"}, "head": {"ref": ref or "claude/x-%d" % n, "sha": "%040x" % (0xabc0000 + n),
                "repo": {"full_name": "o/r"}}, "files": list(files), "prior": prior, "comments": comments, "kept": kept}
    FL = (APPROVED, "finish-list")
    def got(prs, cap=8):
        return {p["number"]: c for p, c, _ in decide(prs, cap, "o/r")}
    def prod(prs, cap=8):
        return {p["number"] for p, c, _ in decide(prs, cap, "o/r") if outside(p) is None}
    def ok(name, cond):
        nonlocal fails
        print(("PASS " if cond else "FAIL ") + name); fails += 0 if cond else 1
    nine = [pr(n) for n in range(101, 110)]
    g = got(nine)
    ok("9 approved product PRs: the 9th (#109) fails, the 8 older pass", g[109] == "failure" and all(g[n] == "success" for n in range(101, 109)))
    ok("8 product PRs: all pass", set(got(nine[:8]).values()) == {"success"})
    g = got(nine[:8] + [pr(109, lab=FL)])
    ok("9 PRs, the newest on the finish list: it passes, the newest other (#108) fails", g[109] == "success" and g[108] == "failure" and g[107] == "success")
    g = got(nine + [pr(110, lab=FL), pr(111, lab=FL)])
    ok("11 PRs, 2 on the finish list: both pass, 6 oldest others pass, #107-#109 fail",
       g[110] == g[111] == "success" and [g[n] for n in range(101, 110)].count("success") == 6 and g[107] == g[108] == g[109] == "failure")
    fl = [pr(n, lab=FL) for n in range(501, 511)]
    g = got(fl)
    ok("10 PRs all on the finish list: the 8 oldest pass, #509 #510 fail (finish-list PRs count, minor (a))",
       [g[n] for n in range(501, 511)] == ["success"] * 8 + ["failure"] * 2)
    s = [x for p, c, x in decide(fl, 8, "o/r") if c == "failure"][0]
    ok("the summary says finish-list PRs count", "10 on the finish list" in s and "finish-list PRs count" in s)
    held = [pr(n, prior="success") for n in range(601, 609)]
    ok("a head holding a slot that is no longer approved keeps it, reserved (review I1)", outside(pr(612, lab=(), prior="success")) is None)
    # review I1, scenario B: queued #601 holds a slot; "Reviewer: Changes" on the same head; then Approve again
    eight = [pr(n, prior="success") for n in range(601, 609)]
    g = got([pr(601, lab=(), prior="success")] + eight[1:] + [pr(609)])
    ok("I1-B: a slot holder's approval withdrawn: it passes (reserved), the waiting #609 still fails", g[601] == "success" and g[609] == "failure")
    rs = [x for p, c, x in decide([pr(601, lab=(), prior="success")] + eight[1:], 8, "o/r") if p["number"] == 601][0]
    ok("I1-B: its summary is a slot (not \"outside\"), says reserved", not rs.startswith("outside") and "reserved" in rs)
    g = got(eight + [pr(609)])
    ok("I1-B: re-approved on the same head: it still holds (held), #609 still fails (no dequeue, no overflow)", g[601] == "success" and g[609] == "failure")
    # review I1, scenario A: #608 pushes a fix; its new head is not approved yet
    g = got(eight[:7] + [pr(608, lab=(), kept="e" * 40), pr(609)])
    ok("I1-A: a push awaiting its new Approve keeps the slot (reserved); #609 still fails", g[608] == "success" and g[609] == "failure")
    g = got(eight[:7] + [pr(608, kept="e" * 40), pr(609)])
    ok("I1-A: re-approved, still exactly 8 pass (no 9th)", g[609] == "failure" and sum(1 for v in g.values() if v == "success") == 8)
    # review round 2: a reservation lapses after RESERVE_H hours unapproved
    g = got([pr(601, lab=(), prior="success", ) | {"reserve_expired": True}] + eight[1:] + [pr(609)])
    ok("round 2: unapproved past the limit -> outside, the slot goes to the waiting #609", g[601] == "success" and g[609] == "success"
       and outside(pr(601, lab=(), prior="success") | {"reserve_expired": True}) is not None)
    g = got(eight[:7] + [pr(608, lab=(), kept="e" * 40) | {"reserve_expired": True}, pr(609)])
    ok("round 2: a push left unapproved past the limit frees the slot too", g[609] == "success")
    ok("round 2: an approved PR never lapses (the flag reads only while unapproved)", outside(pr(610, prior="success") | {"reserve_expired": True}) is None)
    hh = "%040x" % 0xbeef
    T0 = _t("2026-12-18T00:00:00Z")
    cm = [{"commit": {"committer": {"date": "2026-12-18T00:00:00Z"}}}]
    ok("unapproved_hours: from the head commit", abs(unapproved_hours(cm, [], hh, T0 + 5 * 3600) - 5) < 0.01)
    ok("unapproved_hours: from a later writer's Reviewer line on the head (a Changes)", abs(unapproved_hours(cm, [{"body": "Reviewer: Changes " + hh, "created_at": "2026-12-18T03:00:00Z", "author_association": "OWNER", "user": {"login": "o"}}], hh, T0 + 5 * 3600) - 2) < 0.01)
    ok("unapproved_hours: a Reviewer line by a non-writer or a bot does not restart the clock (PIPE-BATCH-1218, round 3 nit)",
       all(abs(unapproved_hours(cm, [{"body": "Reviewer: Changes " + hh, "created_at": "2026-12-18T03:00:00Z", "author_association": a, "user": {"login": u}}], hh, T0 + 5 * 3600) - 5) < 0.01
           for a, u in (("NONE", "someone"), ("CONTRIBUTOR", "someone"), ("OWNER", "x[bot]"))))
    ok("unapproved_hours: an unreadable date keeps the slot (0 h)", unapproved_hours([{}], [], hh, T0) == 0.0)
    rs2 = [x for p, c, x in decide([pr(601, lab=(), prior="success")] + eight[1:], 8, "o/r") if p["number"] == 601][0]
    ok("round 2 nit: the summary says counted, approved and reserved", "8 counted product PRs (7 approved, 1 reserved)" in rs2)
    # the commit walk (review N1): newest first, head skipped, depth, a merged-in commit of another PR
    rr = {"c1": [{"conclusion": "success", "external_id": "pr-7", "output": {"summary": "within the WIP cap"}}],
          "m0": [{"conclusion": "success", "external_id": "pr-9", "output": {"summary": "within the WIP cap"}}],
          "h": [{"conclusion": "success", "external_id": "pr-7", "output": {"summary": "within"}}]}
    runs_of = lambda sha: rr.get(sha, [])
    cs = lambda *xs: [{"sha": x} for x in xs]
    ok("walk: a head with no run yet is passed over; the newest own earlier slot is found", kept_from(7, cs("new", "x", "c1"), runs_of) == "c1")
    ok("walk: the head's own run decides first (a slot there is that head)", kept_from(7, cs("h", "x", "c1"), runs_of) == "h")
    # PIPE-BATCH-1218 (round 3 Important on #7754): the newest own run decides; a lapsed ("outside") head blocks the walk.
    rr["B"] = [{"conclusion": "success", "external_id": "pr-7", "output": {"summary": "outside the WIP cap (not approved yet ...)"}}]
    rr["F"] = [{"conclusion": "failure", "external_id": "pr-7", "output": {"summary": "over the WIP cap"}}]
    ok("walk: the head's own run is outside (the reservation lapsed): no slot from an earlier head", kept_from(7, cs("B", "c1"), runs_of) is None)
    ok("walk: a push after the lapse (new head, no run yet): the lapsed run still decides, no slot", kept_from(7, cs("new", "B", "c1"), runs_of) is None)
    ok("walk: an own failure (over the cap) on a newer commit: no slot from an older one", kept_from(7, cs("new", "F", "c1"), runs_of) is None)
    ok("walk: a commit merged in from main with another PR's run is not this PR's slot", kept_from(7, cs("new", "m0"), runs_of) is None and kept_from(9, cs("new", "m0"), runs_of) == "m0")
    ok("walk: deeper than FIXRED_DEPTH is not searched", kept_from(7, cs("new", *["x"] * FIXRED_DEPTH, "c1"), runs_of) is None)
    # The lapse end to end (round 3): #601 held a slot on head A, pushed B, B stood unapproved over 4 h ("outside"), #609
    # took the slot; #601 is then re-approved on B, or pushes C. Its walk finds B's lapsed run first: no slot; never 9.
    A1, B1, C1 = "%040x" % 0xa1, "%040x" % 0xb1, "%040x" % 0xc1
    lap = {A1: [{"conclusion": "success", "external_id": "pr-601", "output": {"summary": "within the WIP cap"}}],
           B1: [{"conclusion": "success", "external_id": "pr-601", "output": {"summary": "outside the WIP cap (not approved yet)"}}]}
    lof = lambda sha: lap.get(sha, [])
    others = [pr(n, prior="success") for n in range(602, 610)]   # 602-608 and the new holder 609
    for what, walk in (("re-approved on B", [{"sha": B1}, {"sha": A1}]), ("pushed C", [{"sha": C1}, {"sha": B1}, {"sha": A1}])):
        p601 = pr(601, kept=kept_from(601, walk, lof))
        rows = decide([p601] + others, 8, "o/r")
        slots = sum(1 for p, c, _ in rows if c == "success" and outside(p) is None)
        ok("lapse, #609 takes the slot, #601 %s: #601 gets no slot back, %d slots held (never more than 8)" % (what, slots),
           p601["kept"] is None and slots == 8 and [c for p, c, _ in rows if p["number"] == 601] == ["failure"])
    g = got(held + [pr(700, lab=FL)])
    ok("8 PRs already passing keep their slots; a new finish-list PR waits (no dequeue, minor (b))",
       all(g[n] == "success" for n in range(601, 609)) and g[700] == "failure")
    g = got([pr(n, prior="failure") for n in range(601, 609)] + [pr(609), pr(700, lab=FL)])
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
              pr(306, lab=[APPROVED, "urgent"]), pr(307, ref="dependabot/npm/x")]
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
    ok("the failure says the count, the cap and the fix", "9 counted product PRs (9 approved" in over and "cap 8" in over and "finish-list.txt" in over)
    # P-1115: only approved product PRs count
    twenty = [pr(n, lab=() if n not in (803, 811, 819) else (APPROVED,)) for n in range(801, 821)]
    g = got(twenty)
    ok("20 open product PRs, 3 approved: all 20 pass, 3 counted", set(g.values()) == {"success"} and len(g) == 20 and prod(twenty) == {803, 811, 819})
    s20 = [x for p, c, x in decide(twenty, 8, "o/r") if p["number"] == 801][0]
    ok("an unapproved PR's summary starts \"outside\" (no slot given) and says why", s20.startswith("outside") and "not approved yet" in s20 and "3 counted product PRs" in s20)
    g = got(nine + [pr(n, lab=()) for n in range(150, 160)])
    ok("9 approved among 19 open: only the 9th approved (#109) fails; the 10 unapproved pass", g[109] == "failure" and all(g[n] == "success" for n in range(150, 160)))
    h = "%040x" % (0xabc0000 + 901)
    if RG is not None:
        cmt = lambda body, who="owner", assoc="OWNER": {"user": {"login": who}, "author_association": assoc, "body": body}
        ok("a \"Reviewer: Approve <full head>\" comment approves (no label)", approved(pr(901, lab=(), comments=[cmt("Reviewer: Approve " + h)])))
        ok("an Approve of an OLDER head does not approve the new head", not approved(pr(901, lab=(), comments=[cmt("Reviewer: Approve " + "1" * 40)])))
        ok("a later Changes on the head undoes the Approve", not approved(pr(901, lab=(), comments=[cmt("Reviewer: Approve " + h), cmt("Reviewer: Changes " + h)])))
        ok("a bot's Approve line does not approve", not approved(pr(901, lab=(), comments=[cmt("Reviewer: Approve " + h, "x[bot]", "NONE")])))
    else:
        ok("reviewer-gate.py beside wip-cap.py (the comment rule)", False)
    ok("no label and no comment: not approved", not approved(pr(902, lab=())))
    # fix-own-red (rule 1 kept across a push): the slot holder pushes a fix, the new head keeps the slot
    full = [pr(n, prior="success") for n in range(601, 608)] + [pr(608, kept="f" * 40)] + [pr(609, lab=FL), pr(610)]
    g = got(full)
    ok("fix-own-red: #608's new head keeps its slot over a finish-list PR (#609) and a newer one (#610)", g[608] == "success" and g[609] == g[610] == "failure")
    ks = [x for p, c, x in decide(full, 8, "o/r") if p["number"] == 608][0]
    ok("the fix-own-red summary names the earlier head", "fix-own-red" in ks and "ffffffffffff" in ks)
    ok("fix-own-red counts in the 8 (it keeps, not adds, a slot)", "10 counted product PRs" in ks)
    g = got([pr(n, prior="success") for n in range(601, 609)] + [pr(609, kept="f" * 40)])
    ok("fix-own-red always passes, even with 8 heads already holding slots", g[609] == "success")
    ok("given(): only this PR's own earlier slot counts (external_id pr-<N>), never an outside pass or another PR's run",
       given([{"conclusion": "success", "external_id": "pr-5", "output": {"summary": "within the WIP cap: x"}}], 5) is not None
       and given([{"conclusion": "success", "external_id": "pr-6", "output": {"summary": "within the WIP cap: x"}}], 5) is None
       and given([{"conclusion": "success", "output": {"summary": "within the WIP cap: x"}}], 5) is None
       and given([{"conclusion": "success", "external_id": "pr-5", "output": {"summary": "outside the WIP cap (x)"}}], 5) is None
       and given([{"conclusion": "failure", "external_id": "pr-5", "output": {"summary": "over the WIP cap"}}], 5) is None)
    # exempt whatever their approval: qa, review-only, tests, urgent, dependabot
    ex = [pr(951, "qa: after-merge", files=["ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/runs/x.json"]),
          pr(952, files=["ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/reviews/claude-x.pr-body.md"]),
          pr(953, files=["ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/x.spec.ts"]),
          pr(954, lab=[APPROVED, "urgent"]), pr(955, ref="dependabot/npm/x")]
    g = got(nine + ex)
    ok("approved qa, review-only, tests, urgent and dependabot PRs: outside, pass, not counted (9 approved product: only #109 fails)",
       all(g[n] == "success" for n in range(951, 956)) and g[109] == "failure" and prod(nine + ex) == set(range(101, 110)))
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
    if a in (["post"], ["post", "--dry"]):
        sys.exit(post(dry=a[-1] == "--dry"))
    if len(a) == 3 and a[0] == "decide" and a[1] == "--prs":
        for p, c, s in decide(json.load(open(a[2], encoding="utf-8"))):
            print(json.dumps({"number": p["number"], "sha": (p.get("head") or {}).get("sha"), "conclusion": c, "title": p.get("title"), "summary": s}))
        sys.exit(0)
    print(__doc__); sys.exit(2)
