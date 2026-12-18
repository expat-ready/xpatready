#!/usr/bin/env python3
"""Queue blocked by checks (ENF-758, P-757, P-758): the check-only fix the Lead reads, then merges in the browser at once.

20 Nov 09:0x-13:1x IST the merge queue stood about 4 h on #2435 (a test hold) and #2438 (a Mergify scope), each red
without the other, and no check told the Lead to merge them by hand. P-758: at the first check that sees checks holding
the queue, the Lead merges the approved check-only fix in the built-in browser that same check. This prints its ACT line.

The queue is held by checks when main's guards are red, or a merge-queue batch's ci failed in the last WINDOW_H hours,
or a PR got the `dequeued` label in that time. guards.yml runs on pull requests only (20 Nov), so "main's guards" are its
finished runs on main or on a Mergify batch branch (main plus the batch), cancelled and skipped ones left out: red when
the newest is red, or when any in the last WINDOW_H hours is red (parallel queue scopes: a green batch in one scope does
not clear a red one in another). When none is in the newest 100 runs, a "guards" line says it was not measured and the
other two signals decide. Then every open PR (not a draft, not a Mergify batch)
that touches only check paths (CHECK_ONLY), is approved on its head (`review: approved`, or the last "Reviewer:" verdict
naming the head from the repository owner's account or a login in REVIEWERS, with write access, is
"Reviewer: Approve <head>", queue-gate.sh's rule) and has a green `ci` on its head gets:
  ACT   queue blocked by checks: #N (<title>) is a check-only fix, approved, ci green: read its diff first (P-423), then post
        "Lead read the diff: <head>"; the next check offers the merge (P-757, P-758)
and only once that line is on the PR (alone on its line, the full head, by someone with write access, never edited, as
lead-read-gate.sh reads it; Lead 4, 23 Nov: never a browser merge without the Lead's read of the diff):
  ACT   queue blocked by checks: #N (<title>) is a check-only fix, approved, ci green, the Lead's read on head <head>: merge it
        in the browser now, only while its head is still <head> (P-757, P-758)
Not held: one "checks" line, and no per-PR read. A reading that fails is said on a warn line, never a silent pass: the
queue then counts as possibly held, so a waiting check-only fix is still shown.

Main red (PIPE-MAIN-SMOKE, recovery b, 8 Dec: #5900 left main red 6+ hours with nobody told): pr-suites.yml also runs
on every push to main. When its newest red push run on main (cancelled and skipped left out) has neither turned green on
a re-run nor been followed by a green run CREATED AFTER IT FINISHED, an ACT line says so first (review round 1 on #6016:
a quick green run that started while the red one was still running, as #5941's beside #5900's on 8 Dec, never clears
it), with the run and the commit, whatever else holds the queue: the Enforcer's C09 then goes red, so the
current Lead gets it and the founder a push within 15 min. QB_SMOKE_BRANCH names another branch (main-smoke/<replay>)
for the dry run only. No finished push run yet: a note line, not measured. MAIN-GREEN-3 (revert first): when an open PR
from claude/main-green-revert-* exists (main-revert.yml opened it), the ACT line names that PR instead of asking for a revert.
GitHub is read through gh.sh (the helper lead-watch.sh uses; QB_GH replaces it in the test). Read-only, US$0.
  [REVIEWERS="login ..."] python3 product/tools/queue-blocked.py [--repo OWNER/NAME] [--now ISO]
Test: check-queue-blocked.sh (fake GitHub answers, no network).
"""
import json, os, re, shlex, subprocess, sys
from datetime import datetime, timedelta, timezone

TOOLS = os.path.dirname(os.path.abspath(__file__))
WINDOW_H = 2   # a failed batch or a dequeue this recent still holds the queue
# Check paths (P-757: tests, CI, Mergify, guard tools; no product code). Matched against each changed path.
CHECK_ONLY = [re.compile(x) for x in (
    r"(^|/)prototype/studio/tests/", r"^tests/", r"^\.github/", r"^\.mergify\.yml$", r"(^|/)run-suites\.sh$",
    r"(^|/)product/tools/check-[^/]+\.sh$", r"(^|/)product/tools/[^/]*guard[^/]*$", r"(^|/)product/tools/fixtures/")]
TRUSTED = ("OWNER", "MEMBER", "COLLABORATOR")
PAGES = {"events": 5, "files": 30, "comments": 10}   # page caps; past one, a warn line, never a silent pass
SHA = re.compile(r"\b[0-9a-f]{7,40}\b", re.I)


class Unread(Exception):
    notfound = False   # gh's own 404 forms, judged on the whole error text before it is cut to one short line


NOTFOUND = re.compile(r"\(HTTP 404\)|^HTTP 404:|returned error: 404\b", re.M)


def gh(*args):
    cmd = shlex.split(os.environ["QB_GH"]) if os.environ.get("QB_GH") else ["bash", os.path.join(TOOLS, "gh.sh")]
    try:
        r = subprocess.run(cmd + list(args), capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise Unread(str(e))
    if r.returncode != 0:
        text = (r.stderr or r.stdout).strip()
        e = Unread((text.splitlines() or ["exit %d" % r.returncode])[-1][:120])
        e.notfound = bool(NOTFOUND.search(text))
        raise e
    return r.stdout


def api(path, kind):
    try:
        doc = json.loads(gh("api", path))
    except ValueError:
        raise Unread("not JSON")
    if not isinstance(doc, kind):
        raise Unread(str((doc or {}).get("message", "unexpected answer")) if isinstance(doc, dict) else "unexpected answer")
    return doc


def pages(path, cap, enough=lambda page: False):
    """Every page of a list answer (100 a page) until a short page, or enough(page) says the rest is not needed."""
    out = []
    for n in range(1, cap + 1):
        page = api("%s&page=%d" % (path, n), list)
        out += page
        if len(page) < 100 or enough(page):
            return out
    raise Unread("more than %d pages" % cap)


def when(s):
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None


def check_only(files):
    """files: every changed path, both sides of a rename."""
    return bool(files) and all(any(r.search(f) for r in CHECK_ONLY) for f in files)


# The Lead's read exactly as lead-read-gate.sh on main reads it (breaker and reviewer, 23 Nov): HTML comments, ``` and
# ~~~ blocks dropped, then * _ ` and CR; a line indented by 4 spaces or a tab is code; ASCII blanks only (a no-break space
# is not one); "Lead read the diff:" (colon optional) or "Lead read: OK", the full head, an optional full stop.
LEAD_READ = re.compile(r"^[ \t\v\f]*lead read(?:: *ok| the diff:?)[ \t\v\f]+([0-9a-f]{40})[ \t\v\f]*\.?[ \t\v\f]*$", re.I | re.A)   # grep -i folds ASCII only
DROP = [re.compile(r"<!--[\s\S]*?(?:-->|\Z)"), re.compile(r"```[\s\S]*?(?:```|\Z)"), re.compile(r"~~~[\s\S]*?(?:~~~|\Z)")]


def lead_logins(repo):
    """LEAD_LOGINS: the Actions variable lead_read() below judges by (unset on GitHub = any writer); None when unreadable, which
    offers no merge at all (fails safe), said on a warn line. vars.LEAD_LOGINS is also filled by an organization
    variable: a 404 on the repository's own reads the organization variables this repository sees
    (repos/<repo>/actions/organization-variables, readable with the repository's own rights; the orgs/ path needs
    admin:org and answered 403, so the check said "unreadable", ENF-C13-AUTHOR); absent from both is unset ("").
    QB_LEAD_LOGINS is the test's stand-in (the gate reads only vars.LEAD_LOGINS, never the Lead's shell)."""
    ll = os.environ.get("QB_LEAD_LOGINS") or None
    if ll is not None:
        return ll
    try:
        return gh("api", "repos/%s/actions/variables/LEAD_LOGINS" % repo, "-q", ".value")
    except Unread as e:
        if not e.notfound:
            print("warn  queue blocked by checks: LEAD_LOGINS unreadable (%s): no merge is offered this check" % e)
            return None
    # per_page at most 30 (GitHub's REST description, variables-per-page, read 12 Dec): page until a short page
    for page in range(1, 11):
        try:
            got = gh("api", "repos/%s/actions/organization-variables?per_page=30&page=%d" % (repo, page),
                     "-q", '(.variables | length | tostring), (.variables[]? | select(.name == "LEAD_LOGINS") | .value)')
        except Unread as e:
            if e.notfound:
                return ""
            print("warn  queue blocked by checks: LEAD_LOGINS unreadable (%s): no merge is offered this check" % e)
            return None
        n, _, value = got.partition("\n")
        if value.strip():
            return value
        if not n.strip().isdigit() or int(n) < 30:
            return ""
    print("warn  queue blocked by checks: LEAD_LOGINS unreadable (over 300 organization variables): no merge is offered this check")
    return None


def asc(x):
    """Lower-case ASCII letters only, as jq's ascii_downcase (logins are ASCII)."""
    return re.sub(r"[A-Z]", lambda m: m.group().lower(), x)


def lead_read(comments, head, author="", leads=()):
    """The Lead's read of this head, as lead-read-gate.sh judges it: a comment by someone with write access, never
    edited, and, when LEAD_LOGINS names logins, by one of them and never the PR's author; a line alone (above)."""
    leads = [asc(x) for x in leads]
    counted = []
    for c in comments:
        if c.get("author_association") not in TRUSTED or not c.get("created_at"):
            continue
        u = c.get("updated_at")
        if (c.get("created_at") if u is None else u) != c.get("created_at"):   # jq's //: only null falls back
            continue
        login = asc(str((c.get("user") or {}).get("login") or ""))
        if leads and (login not in leads or login == asc(str(author or ""))):
            continue
        counted.append(c.get("body") or "")
    if any("\x00" in b for b in counted):   # the gate's grep reads the counted comments as binary and finds no line
        return False
    for body in counted:
        for d in DROP:
            body = d.sub("", body)
        for line in re.sub(r"[*_`\r]", "", body).split("\n"):
            if line.startswith("    ") or line.startswith("\t"):
                continue
            m = LEAD_READ.match(line)
            if m and m.group(1).lower() == head.lower():
                return True
    return False


def _rg():
    """reviewer-gate.py, the one reviewer rule (P-964), loaded by path (python3 -I leaves this folder off sys.path)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("reviewer_gate", os.path.join(TOOLS, "reviewer-gate.py"))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


RG = _rg()


def gate_get(path):
    try:
        return json.loads(gh("api", path))
    except ValueError:
        raise Unread("not JSON")
    except Unread as e:
        if e.notfound:
            raise FileNotFoundError(path)
        raise


def approved_by_comment(comments, head, who, repo=None, pr=None):
    """reviewer-gate.py's rule (P-964): the last "Reviewer:" verdict about this head by a listed writer is an Approve
    naming the full head (queue-gate.sh's rule), or, given the PR, claude[bot]'s APPROVED review on this head together
    with the fresh reviewer's line staged at this head."""
    if RG.comment_approve(comments, head, who) is not None:
        return True
    if not pr:
        return False
    try:
        return RG.judge(head, (pr.get("head") or {}).get("ref") or "", comments, gate_get, repo, pr.get("number"), who,
                        ((pr.get("head") or {}).get("repo") or {}).get("full_name"))["ok"]
    except (RG.Unread, FileNotFoundError) as e:
        raise Unread("reviewer gate: %s" % str(e)[:120])


def ci_green(runs):
    """The newest finished `ci` run on the head (by GitHub Actions) is a success, and none is still running."""
    mine = [r for r in runs if r.get("name") == "ci" and (r.get("app") or {}).get("slug", "github-actions") == "github-actions"]
    if not mine or any(r.get("status") != "completed" for r in mine):
        return False
    return max(mine, key=lambda r: r.get("completed_at") or "").get("conclusion") == "success"


def main_smoke(repo, branch):
    """(act, note): the ACT line when the newest finished pr-suites push run on the branch is red (PIPE-MAIN-SMOKE)."""
    runs = [r for r in api("repos/%s/actions/workflows/pr-suites.yml/runs?event=push&branch=%s&per_page=30" % (repo, branch), dict).get("workflow_runs") or []
            if r.get("status") == "completed" and r.get("conclusion") not in ("cancelled", "skipped") and r.get("head_branch") == branch]
    if not runs:
        return None, "main smoke: no finished pr-suites push run on %s in the newest 30: not measured" % branch
    bad = [r for r in runs if r.get("conclusion") in ("failure", "timed_out", "startup_failure", "action_required")]
    last = max(runs, key=lambda r: r.get("created_at") or "")
    if bad:
        red = max(bad, key=lambda r: r.get("created_at") or "")
        done = red.get("updated_at") or red.get("created_at") or ""
        if not [r for r in runs if r.get("conclusion") == "success" and (r.get("created_at") or "") >= done]:
            head = "main red: pr-suites on %s %s failed (run %s, %s)" % (branch, str(red.get("head_sha") or "")[:12], red.get("id"), red.get("html_url") or "")
            ok_before = [r.get("created_at") or "" for r in runs if r.get("conclusion") == "success" and (r.get("created_at") or "") < (red.get("created_at") or "")]
            streak = min(r.get("created_at") or "" for r in bad if (r.get("created_at") or "") > max(ok_before or [""]))
            rv = revert_pr(repo, streak)
            if rv:   # MAIN-GREEN-3 revert first: main-revert.yml opened it; C09 points at it instead of asking the Lead
                return head + ": revert PR #%s is open (%s, urgent): it merges on its four checks once a reviewer approves its head" % (rv.get("number"), (rv.get("head") or {}).get("ref")), None
            return head + ": open a plain git revert of the merge that broke it within 30 min (PIPE-CLEAN-REVERT), re-run only a flaky suite", None
    return None, "main smoke: pr-suites on %s %s %s" % (branch, str(last.get("head_sha") or "")[:12], last.get("conclusion"))


def revert_pr(repo, since):
    """MAIN-GREEN-3: the newest open revert PR main-revert.yml opened (branch claude/main-green-revert-*) during this red
    streak (created at or after its first red run, `since`), or None: an older one left open never stands for today's red.
    Unreadable: None, so the ACT line asks the Lead for the revert as before (never a silent pass)."""
    try:
        prs = api("repos/%s/pulls?state=open&per_page=100" % repo, list)
    except Unread:
        return None
    rv = [p for p in prs if str((p.get("head") or {}).get("ref") or "").startswith("claude/main-green-revert-")
          and (p.get("created_at") or "") >= since]
    return max(rv, key=lambda p: p.get("number") or 0) if rv else None


def held(repo, now):
    """(reasons, warnings, notes, acts): why checks hold the queue now."""
    why, warn, note, act, since = [], [], [], [], now - timedelta(hours=WINDOW_H)
    info = []
    try:
        a, n = main_smoke(repo, os.environ.get("QB_SMOKE_BRANCH") or "main")
        if a:
            act.append(a); why.append("main red (pr-suites on main)")
        if n:
            info.append(n)
    except Unread as e:
        warn.append("main smoke runs unreadable (%s)" % e)
    try:
        g = [r for r in api("repos/%s/actions/workflows/guards.yml/runs?per_page=100" % repo, dict).get("workflow_runs") or []
             if r.get("status") == "completed" and r.get("conclusion") not in ("cancelled", "skipped") and main_like(r.get("head_branch"))]
        if g:
            last = max(g, key=lambda r: r.get("created_at") or "")
            red = [r for r in g if r.get("conclusion") in ("failure", "timed_out") and (r is last or (when(r.get("created_at")) or now) >= since)]
            if red:
                r = max(red, key=lambda r: r.get("created_at") or "")
                why.append("guards red on %s (run %s)" % ("main" if r.get("head_branch") == "main" else "a merge batch", r.get("id")))
        else:
            note.append("guards: no finished run on main or a merge batch in the newest 100 (guards.yml runs on pull requests only): not measured")
    except Unread as e:
        warn.append("main's guards runs unreadable (%s)" % e)
    try:
        b = [r for r in api("repos/%s/actions/workflows/ci.yml/runs?per_page=100" % repo, dict).get("workflow_runs") or []
             if str(r.get("head_branch") or "").startswith("mergify/merge-queue/") and r.get("conclusion") in ("failure", "timed_out")
             and (when(r.get("updated_at")) or now) >= since]
        if b:
            why.append("merge batch failed in %d h (run %s)" % (WINDOW_H, " ".join(str(r.get("id")) for r in b[:3])))
    except Unread as e:
        warn.append("merge batch runs unreadable (%s)" % e)
    try:
        old = lambda page: any((when(e.get("created_at")) or now) < since for e in page)
        d = sorted({e.get("issue", {}).get("number") for e in pages("repos/%s/issues/events?per_page=100" % repo, PAGES["events"], old)
                    if e.get("event") == "labeled" and (e.get("label") or {}).get("name") == "dequeued"
                    and (when(e.get("created_at")) or now) >= since} - {None})
        if d:
            why.append("dequeued in %d h: %s" % (WINDOW_H, " ".join("#%s" % n for n in d)))
    except Unread as e:
        warn.append("dequeue events unreadable (%s)" % e)
    return why, warn, note, act, info


def main_like(branch):
    return branch == "main" or str(branch or "").startswith("mergify/merge-queue/")


def main(argv):
    repo, now = None, datetime.now(timezone.utc)
    for i, a in enumerate(argv):
        if a == "--repo": repo = argv[i + 1]
        if a == "--now": now = when(argv[i + 1]) or now
    try:
        repo = repo or gh("repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner").strip()
    except Unread as e:
        print("warn  queue blocked by checks: not measured (repository unreadable: %s)" % e); return 0
    why, warn, note, act, info = held(repo, now)
    for x in info:
        print(x)
    for a in act:
        print("ACT   %s" % a)
    # REVIEWERS: the repository variable queue-gate.yml reads; on the Lead's Mac it is read through gh.sh (unreadable: owner only)
    rv = os.environ.get("REVIEWERS")
    if rv is None:
        try:
            rv = gh("api", "repos/%s/actions/variables/REVIEWERS" % repo, "-q", ".value")
        except Unread:
            rv = ""
    who = [repo.split("/")[0]] + rv.split()
    ll = lead_logins(repo)
    leads = None if ll is None else [x for x in re.split(r"(?:[^\S\x1c-\x1f]|,)+", ll) if x]   # jq's [\s,]+
    for x in note:
        print(x)
    for w in warn:
        print("warn  queue blocked by checks: %s; counted as possibly held" % w)
    if not why and not warn:
        print("checks %sno failed merge batch or dequeue in %d h: the queue is not held by checks" % ("" if note else "main's guards green, ", WINDOW_H)); return 0
    try:
        prs = api("repos/%s/pulls?state=open&per_page=100" % repo, list)
    except Unread as e:
        print("warn  queue blocked by checks: open PRs unreadable (%s)" % e); return 0
    hits = 0
    for p in prs:
        n, head = p.get("number"), (p.get("head") or {}).get("sha") or ""
        if p.get("draft") or str((p.get("head") or {}).get("ref") or "").startswith("mergify/") or not head:
            continue
        try:
            files = [x for f in pages("repos/%s/pulls/%s/files?per_page=100" % (repo, n), PAGES["files"])
                     for x in (f.get("filename"), f.get("previous_filename")) if x]
            if not check_only(files):
                continue
            labels = [l.get("name") for l in p.get("labels") or []]
            comments = None
            if "review: approved" not in labels:
                comments = pages("repos/%s/issues/%s/comments?per_page=100" % (repo, n), PAGES["comments"])
                if not approved_by_comment(comments, head, who, repo, p):
                    continue
            if not ci_green(api("repos/%s/commits/%s/check-runs?check_name=ci&filter=latest&per_page=100" % (repo, head), dict).get("check_runs") or []):
                continue
            if comments is None:
                comments = pages("repos/%s/issues/%s/comments?per_page=100" % (repo, n), PAGES["comments"])
            read = leads is not None and lead_read(comments, head, (p.get("user") or {}).get("login"), leads)
        except Unread as e:
            print("warn  queue blocked by checks: #%s unreadable (%s)" % (n, e)); continue
        hits += 1
        title = (p.get("title") or "")[:60]
        # Lead 4 (23 Nov): never a browser merge without the Lead's read of the diff (P-423); check paths keep that read.
        if read:
            # F2: the full head judged, so a push between this check and the click is seen
            print("ACT   queue blocked by checks: #%s (%s) is a check-only fix, approved, ci green, the Lead's read on head %s: merge it in the browser now, only while its head is still %s (P-757, P-758)"
                  % (n, title, head, head))
        else:
            print("ACT   queue blocked by checks: #%s (%s) is a check-only fix, approved, ci green: read its diff first (P-423), then post \"Lead read the diff: %s\"; the next check offers the merge (P-757, P-758)"
                  % (n, title, head))
    print("checks queue held by checks (%s): %d approved green check-only fix(es) open" % ("; ".join(why) or "possibly", hits))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
