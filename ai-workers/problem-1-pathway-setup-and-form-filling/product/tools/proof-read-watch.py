#!/usr/bin/env python3
"""Proof and Lead-read watch (founder, 20 Nov 23:1x IST, typed to Lead 4: "make them as a enforced rules and make them live";
STATE hand-over Lead 4 -> Lead 5 item (3); built by Lead 5 (series 3)). Two lessons of 20 Nov, now ACT lines in lead-watch:

 (a) proof: a PR merged in the last 24 h with a "Completes: R1.<n>" line and no qa PR naming that capability opened after
     the merge, once 30 min have passed -> ACT "type /qa capability R1.<n> into its qa lane" (qa lanes wait for a typed
     command after a merge; P-728 proof at the last merge).
 (b) read: an open, ready, unlabelled PR whose head carries "Reviewer: Approve <head sha>" but touches a path of
     lead-read-paths.txt with no "Lead read the diff: <head sha>" comment -> ACT with its age (three approved PRs waited
     hours on the Lead's P-423 read, 20 Nov).

Read-only, US$0. GitHub through gh.sh (TLS fallback to curl, P-363). Test: check-proof-read-watch.sh (fixtures, no network).
Usage: python3 -I proof-read-watch.py [--fixture DIR] [--now 2026-11-20T18:00:00Z]
Exit code: number of ACT lines (capped at 100).
"""
import json, os, re, subprocess, sys
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = "expat-ready/xpatready"
PROOF_WAIT = timedelta(minutes=30)
WINDOW = timedelta(hours=24)
STALE_MIN = 24 * 60
LABEL = "review: approved"
# The "Completes:" line as CI's item-proof.mjs detect() reads it: optionally a list item, quote or bold; R1 ids only;
# lines inside ``` fences are examples (review m2).
COMPLETES = re.compile(r"^[\s>*-]*(?:\*\*|__)?Completes(?:\*\*|__)?\s*:(?:\*\*|__)?\s*(.*)$")
ITEM = re.compile(r"^R1\.\d+$")
QA_TITLE = re.compile(r"(?i)^qa:")   # "qa: capability R1.16 Works ..."; never "QA-610: ..." (a builder's fix, review m4)
WRITER = ("OWNER", "MEMBER", "COLLABORATOR")   # as queue-gate.sh (and the retired lead-read-guard.sh) count a comment (review m3)
SHA = re.compile(r"\b[0-9a-f]{7,40}\b")
VERDICT = re.compile(r"^\s*reviewer:", re.I)
LEAD_READ = re.compile(r"(?i)Lead read the diff:? +([0-9a-f]{7,40})\b")
PER_PAGE = int(os.environ.get("PRW_PER_PAGE", "100"))
MAX_PAGES = 30   # GitHub lists at most 3000 files or comments; past that the read is incomplete and says so


def ts(s):
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


def ist(d):
    return (d + timedelta(hours=5, minutes=30)).strftime("%H:%M IST")


class Source:
    """Live reads through gh.sh, or fixture files: closed.json, open.json, comments_<n>.json, files_<n>.json."""

    def __init__(self, fixture, gql=None):
        self.fixture, self.gql, self.cache, self.github = fixture, gql, {}, None

    def prefetch(self, numbers):
        """LR-098 (P-860): the candidates' comments and files in a few GraphQL queries (gh_graphql.py) instead of two REST
        reads each. A PR whose comments were not all read, or whose files have a rename (no previous path in GraphQL),
        keeps its REST reads; any GraphQL failure leaves every read on REST. Live only, unless a test passes gql."""
        if self.fixture and not self.gql:
            return
        try:
            g = self.gql
            if g is None:
                import importlib.util
                spec = importlib.util.spec_from_file_location("gh_graphql", os.path.join(HERE, "gh_graphql.py"))
                g = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(g)
            bundle = g.pr_bundle(REPO, numbers, comments=True, files=True)
        except Exception as e:
            self.github = "REST: GraphQL not used (%s)" % str(e)[:120]
            return
        for n, e in bundle.items():
            if e.get("comments_complete"):
                self.cache["comments_%d" % n] = e["comments"]
            if e.get("files") is not None:
                self.cache["files_%d" % n] = [{"filename": f} for f in e["files"]]
        self.github = "graphql: %d PRs in %d queries; REST for %d comment and %d file reads" % (
            len(numbers), -(-len(numbers) // g.PR_BATCH), sum(1 for n in numbers if "comments_%d" % n not in self.cache),
            sum(1 for n in numbers if "files_%d" % n not in self.cache))

    def page(self, name, path, n):
        if self.fixture:
            f = os.path.join(self.fixture, "%s%s.json" % (name, "" if n == 1 else "_p%d" % n))
            if not os.path.exists(f):
                return []
            with open(f) as fh:
                data = json.load(fh)
        else:
            sep = "&" if "?" in path else "?"
            r = subprocess.run(["bash", os.path.join(HERE, "gh.sh"), "api", "%s%sper_page=%d&page=%d" % (path, sep, PER_PAGE, n)],
                               capture_output=True, text=True)
            if r.returncode != 0:
                raise RuntimeError("gh api %s: exit %d %s" % (path, r.returncode, r.stderr.strip()[:120]))
            data = json.loads(r.stdout)
        if not isinstance(data, list):
            raise RuntimeError("gh api %s: not a list" % path)
        return data

    def one(self, path):
        """One REST read for reviewer-gate.py (P-964): a fixture file gate_<path, non-word characters as _>.json, or
        gh.sh live. A missing fixture or a 404 is FileNotFoundError."""
        if self.fixture:
            f = os.path.join(self.fixture, "gate_%s.json" % re.sub(r"\W", "_", path))
            if not os.path.exists(f):
                raise FileNotFoundError(path)
            with open(f) as fh:
                return json.load(fh)
        r = subprocess.run(["bash", os.path.join(HERE, "gh.sh"), "api", path], capture_output=True, text=True)
        if r.returncode != 0:
            if re.search(r"HTTP 404|Not Found", r.stderr or ""):
                raise FileNotFoundError(path)
            raise RuntimeError("gh api %s: exit %d" % (path.split("?")[0], r.returncode))
        try:
            return json.loads(r.stdout)
        except ValueError:
            raise RuntimeError("gh api %s: not JSON" % path.split("?")[0])

    def get(self, name, path, stop=None):
        """Every page (review M1: one page of closed PRs covered ~8.5 h of the 24 h window). stop(page) ends early once
        the rest is outside the window; running out of pages is an error, never a silent cut."""
        if name in self.cache:
            return self.cache[name]
        out = []
        for n in range(1, MAX_PAGES + 1):
            pg = self.page(name, path, n)
            out += pg
            if len(pg) < PER_PAGE or (stop and stop(pg)):
                return out
        raise RuntimeError("%s: more than %d pages, the read is incomplete" % (path, MAX_PAGES))


def _rg():
    """reviewer-gate.py, the one reviewer rule (P-964), loaded by path (python3 -I leaves this folder off sys.path)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("reviewer_gate", os.path.join(HERE, "reviewer-gate.py"))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


RG = _rg()


def read_paths():
    out = []
    with open(os.path.join(HERE, "lead-read-paths.txt")) as fh:
        for l in fh:
            if l.startswith("# --- read-after public"):   # P-823: queue-gate.sh's after-read only, never a read before the label
                break
            if l.strip() and not l.lstrip().startswith("#"):
                out.append(re.compile(l.strip(), re.I))
    return out


def proof(closed, openp, now):
    acts, says = [], []
    allp = closed + openp
    for p in closed:
        if not p.get("merged_at"):
            continue
        merged = ts(p["merged_at"])
        if now - merged > WINDOW:
            continue
        caps, fence = [], False
        for raw in (p.get("body") or "").splitlines():
            if re.match(r"^\s*(```|~~~)", raw):
                fence = not fence
                continue
            m = None if fence else COMPLETES.match(raw)
            if not m:
                continue
            toks = [t for t in re.split(r"\s*,\s*|\s+and\s+|\s+", re.sub(r"[.;]\s*$", "", m.group(1))) if t]
            if toks and all(ITEM.match(t) for t in toks):   # item-proof calls any other line unreadable, never a claim
                caps += [t for t in toks if t not in caps]
        for cap in caps:
            word = re.compile(re.escape(cap) + r"(?![\d.]*\d)")
            done = [q["number"] for q in allp if QA_TITLE.match(q.get("title") or "")
                    and word.search(q["title"]) and ts(q["created_at"]) >= merged]
            if done:
                says.append("proof %s: qa PR #%d after merge #%d" % (cap, done[0], p["number"]))
            elif now - merged < PROOF_WAIT:
                says.append("proof %s: #%d merged %s, qa has until %s" % (cap, p["number"], ist(merged), ist(merged + PROOF_WAIT)))
            else:
                acts.append('%s merged in #%d at %s, no qa proof PR after %d min: type "/qa capability %s" into its qa lane (P-728)'
                            % (cap, p["number"], ist(merged), int((now - merged).total_seconds() // 60), cap))
    return acts, says


def read_wait(src, openp, now, paths):
    acts, stale = [], []
    for p in openp:
        if p.get("draft") or p["head"]["ref"].startswith("mergify/") or LABEL in [l["name"] for l in p.get("labels", [])]:
            continue
        n, head = p["number"], p["head"]["sha"].lower()
        comments = [c for c in src.get("comments_%d" % n, "repos/%s/issues/%d/comments" % (REPO, n))
                    if c.get("author_association") in WRITER]
        # reviewer-gate.py's rule (P-964): the last "Reviewer:" verdict that can be about this head is an Approve naming
        # the full head, or claude[bot]'s APPROVED review on this head together with the line staged at this head.
        first_ok = RG.comment_approve(comments, head)
        since = first_ok.get("created_at") if first_ok else None
        if first_ok is None:
            try:
                v = RG.judge(head, p["head"]["ref"], comments, src.one, REPO, n, None, (p["head"].get("repo") or {}).get("full_name"))
            except (RG.Unread, FileNotFoundError, RuntimeError):
                continue   # unreadable: not counted as approved (the gate itself fails closed too)
            if not v["ok"] or not v["at"]:
                continue
            since = v["at"]
        if any(head.startswith(m.lower()) for c in comments for m in LEAD_READ.findall(c.get("body") or "")):
            continue
        files = src.get("files_%d" % n, "repos/%s/pulls/%d/files" % (REPO, n))
        # Every changed path, .md included, and a rename's old path: as queue-gate.sh matches them (review round 2 M1, m2).
        names = [x for f in files for x in (f["filename"], f.get("previous_filename")) if x]
        hit = [x for x in names if any(r.search(x) for r in paths)]
        if not hit:
            continue
        age = int((now - ts(since)).total_seconds() // 60)   # the first Approve on the head (or claude[bot]'s): the true wait
        if age >= STALE_MIN:
            stale.append("#%d (%d h)" % (n, age // 60))
            continue
        acts.append("#%d approved at %s %d min ago, unlabelled: waits on the Lead's P-423 read (%s): read the diff, then "
                    "comment \"Lead read the diff: %s\" (%s)" % (n, head[:9], age, ", ".join(os.path.basename(h) for h in hit[:3]),
                                                                head[:9], (p.get("title") or "")[:40]))
    if stale:  # one line, so a backlog of old approvals never buries tonight's
        acts.append("%d approved PR(s) waiting over 24 h on the Lead's P-423 read: %s: read each diff, or close it if superseded"
                    % (len(stale), ", ".join(stale)))
    return acts


def main(argv):
    fixture = argv[argv.index("--fixture") + 1] if "--fixture" in argv else None
    now = ts(argv[argv.index("--now") + 1]) if "--now" in argv else datetime.now(timezone.utc).replace(microsecond=0)
    src = Source(fixture)
    try:
        cutoff = now - WINDOW
        closed = src.get("closed", "repos/%s/pulls?state=closed&sort=updated&direction=desc" % REPO,
                         stop=lambda pg: ts(pg[-1]["updated_at"]) < cutoff)
        openp = src.get("open", "repos/%s/pulls?state=open" % REPO)
        src.prefetch([p["number"] for p in openp if not p.get("draft") and not p["head"]["ref"].startswith("mergify/")
                      and LABEL not in [l["name"] for l in p.get("labels", [])]])
        a1, says = proof(closed, openp, now)
        a2 = read_wait(src, openp, now, read_paths())
    except Exception as e:  # a failed read is an ACT, never a silent pass
        print("ACT   proof/read watch could not run: %s" % str(e)[:160])
        return 1
    if src.github:   # LR-098: which path read the comments and files
        print("github " + src.github)
    for s in says:
        print(s)
    for a in a1 + a2:
        print("ACT   " + a)
    if not a1 + a2:
        print("proof every merged Completes: row has its qa PR; no approved PR waits on the Lead's read")
    return min(len(a1 + a2), 100)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
