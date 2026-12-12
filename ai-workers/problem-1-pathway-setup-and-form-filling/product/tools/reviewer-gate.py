#!/usr/bin/env python3
"""The reviewer gate, one rule for every reader (PIPE-READER-ID part 1, P-964: founder 8 Dec, "You have my approval to
stop needing my approval lines. You can do it yourself or find a way").

A PR head counts as reviewed when EITHER holds:
  1. comment path (unchanged, the founder's own line still counts): the last "Reviewer:" verdict that can be about the
     head (it names the head, a prefix of it, or no SHA), in a comment by a writer (OWNER, MEMBER, COLLABORATOR; never
     a [bot] login; only logins in `who` when given), is "Reviewer: Approve <the full 40-hex head>";
  2. bot path (PIPE-GATE-BOT, founder 12 Dec through the Founder desk: "I'll follow your recommendation", option (b)):
     the newest pull-request review by claude[bot] (the Claude Approvals app, .claude/approvals.yml; user type Bot)
     whose commit_id is the EXACT head is APPROVED, the PR's head is in this repository, and no writer's last
     "Reviewer:" verdict on the head is other than an Approve (a writer's Changes still vetoes). The lane no longer
     stages product/qa/reviews/<branch>.approve: the gate does not read it (before 12 Dec it was the second key,
     P-964; a classifier refused lanes and the Lead that step, stalling IR-4, PL-13, STAGING-SEED and #6527).
     staged(), staged_line(), staged_from_api() and staged_from_git() stay as a library for lead-blockers.py.
Risky paths keep their own keys: Claude Code Review (.claude/approvals.yml), the Lead's read for money and migration
paths (rule 3 below) and the founder's merge for pipeline, policy and agent-settings files.
The Lead's reads for money and migration paths (P-823, lead-read-paths.txt) are judge_pr()'s rule 3. Kept elsewhere:
Claude Code Review on risky paths (.claude/approvals.yml), the PR-author exclusion for after-reads (after-read-owed.sh).

Library (python3 -I callers load it with importlib from this folder):
  judge(head, branch, comments, get, repo, pr, who=None, head_repo=None) -> {"ok", "how", "why", "at"}   get(path) ->
      parsed JSON of a REST path (404: FileNotFoundError); gh_get and curl_get(api) are two such readers; the staged
      path refuses a head whose repository (head_repo, else read from the PR) is not `repo`
  comment_approve(comments, head, who=None) -> the approving comment or None   path 1 alone
  staged_line(data) -> the SHA, or None                                       the .approve file's one accepted form
  staged(head, branch, files_of_head, parents, data) -> (ok, why, named)       the (b) rule alone, any source
  staged_from_git(repo_dir, head, branch) -> (ok, why, named)                  (b) through git (lead-blockers.py)
  main_merge_parent(get, repo, head, base_ref) -> (parent or None, why)       PIPE-247c: the head only merges the
      base branch into its parent (judge_pr then judges the parent; judge() itself is unchanged)
  records_tail(get, repo, head, branch, comments) -> (A or None, k, why)   READY-RECORDS-TAIL: the newest writer
      Approve names A and every commit from A to the head changes only product/qa/reviews/<branch>.* (tail_file())
  judge_pr(get, repo, pr, p, comments, files) -> {"ok", "how", "why", "head", "approved"[, "tail"]}   the whole gate:
      judge(), else the PIPE-247c parent, else the records tail, then the Lead-read rule (P-823; after a records tail
      the Lead read must name the head itself); ready-opener.sh and the check both use it
CLI (US$0, GET only, never prints the token; GH_TOKEN or `gh auth token`; API default https://api.github.com):
  reviewer-gate.py --repo OWNER/NAME --pr N [--via gh]   -> judge_pr(), the whole gate ready-opener.sh uses (records
      tail and Lead read included): "OK <how>" exit 0 | "NO <why>" exit 1   (--via gh: reads through gh api)
  reviewer-gate.py --repo OWNER/NAME --pr N --head SHA [--who "login login"] [--via gh]
                                                     -> judge() alone on that head (ci.yml, pr-suites.yml), same output
  reviewer-gate.py --git DIR --head SHA --branch REF                             -> (b) only, same output
  reviewer-gate.py --repo OWNER/NAME --pr N --post-check   (APP_ID, GH_TOKEN: the qa PR opener App's token)
      -> judge_pr() and ONE check run "reviewer-gate" on the head, created or updated (reviewer-gate.yml, LAB-AUT-1
         step A, observe only); a read error posts failure, never success
  exit 2: GitHub or git could not be read (callers fail closed).
Test: check-reviewer-gate.sh (CI, job ci's tools list).
"""
import base64, json, os, re, subprocess, sys, tempfile, urllib.parse

P = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
BOT = "claude[bot]"
WRITER = ("OWNER", "MEMBER", "COLLABORATOR")
HEX40 = re.compile(r"^[0-9a-f]{40}$")
SHA = re.compile(r"\b[0-9a-f]{7,40}\b", re.I)
C_VERDICT = re.compile(r"^\s*reviewer:", re.I)   # the comment path: the line rule the readers had (no quote, no "fresh")
C_APPROVE = re.compile(r"^\s*reviewer:\s*approve[sd]?\s+([0-9a-f]{40})\b", re.I)


class Unread(Exception):
    pass


def staged_path(branch):
    return "%s/qa/reviews/%s.approve" % (P, branch.replace("/", "-"))


def comment_approve(comments, head, who=None):
    """Path 1. Returns the first comment whose Approve names the head when the last verdict about the head is that
    Approve, else None (queue-gate.sh's rule, as queue-blocked.py and proof-read-watch.py read it)."""
    return comment_verdict(comments, head, who)[0]


def comment_verdict(comments, head, who=None):
    """(first approving comment or None, the last verdict line about the head or None)."""
    head = head.lower()
    allow = None if not who else {w.lower() for w in who}
    last, first = None, None
    for c in comments or []:
        login = str((c.get("user") or {}).get("login") or "")
        if c.get("author_association") not in WRITER or login.endswith("[bot]") or (allow is not None and login.lower() not in allow):
            continue
        for line in re.sub(r"[*_`]", "", c.get("body") or "").splitlines():
            if not C_VERDICT.match(line):
                continue
            shas = [x.lower() for x in SHA.findall(line) if re.search(r"\d", x) and re.search(r"[a-f]", x, re.I)]
            if shas and not any(head.startswith(x) for x in shas):
                continue
            last = line
            m = C_APPROVE.match(line)
            if m and m.group(1).lower() == head and first is None:
                first = c
    m = C_APPROVE.match(last or "")
    return (first if m and m.group(1).lower() == head else None), last


def bot_approve(reviews, head):
    """(a): the newest claude[bot] review on exactly this head is APPROVED. Returns it, else None."""
    mine = [r for r in reviews or [] if (r.get("user") or {}).get("login") == BOT and (r.get("user") or {}).get("type") == "Bot"
            and str(r.get("commit_id") or "").lower() == head.lower()]
    if not mine:
        return None
    r = max(enumerate(mine), key=lambda t: (t[1].get("submitted_at") or "", t[0]))[1]
    return r if r.get("state") == "APPROVED" else None


S_LINE = re.compile(rb"Reviewer: Approve ([0-9a-f]{40})\n?")   # the whole .approve file (fullmatch, bytes)


def comments_path(branch):
    return "%s/qa/reviews/%s.pr-comments.md" % (P, branch.replace("/", "-"))


def staged_line(data):
    """The SHA the .approve file approves when the WHOLE content is exactly "Reviewer: Approve <40 lowercase hex>" and
    at most one "\n"; None for anything else (str is read as UTF-8 bytes, so a BOM or any other character refuses)."""
    if isinstance(data, str):
        data = data.encode("utf-8")
    m = S_LINE.fullmatch(data) if isinstance(data, bytes) else None
    return m.group(1).decode("ascii") if m else None


def staged(head, branch, files_of_head, parents, data):
    """(b) -> (ok, why, the commit the staged Approve names or None). files_of_head: [(status, path, previous_path or
    None)] the head commit changes against its parent; parents: the head commit's parent SHAs; data: the .approve file
    at the head (bytes or str), or None when absent."""
    head, path = head.lower(), staged_path(branch)
    name = path.rsplit("/", 1)[-1]
    if data is None:
        return False, "no staged file %s at the head" % name, None
    sha = staged_line(data)
    if sha is None:
        return False, "%s is not exactly one line 'Reviewer: Approve <40 lowercase hex>'" % name, None
    if sha == head:
        return True, "staged Approve names the head", head
    parents = [p.lower() for p in parents or []]
    if len(parents) != 1 or sha != parents[0]:
        return False, "staged Approve names %s, not the head %s or its parent" % (sha[:12], head[:12]), None
    review = (path, comments_path(branch))
    other = [f for f in files_of_head or [] if f[1] not in review or f[2] or f[0] not in ("A", "M", "added", "modified")]
    if other or not files_of_head:
        return False, "staged Approve names the parent %s but the head commit changes more than the review files (%s)" % (
            sha[:12], ", ".join(f[1] for f in other[:3]) or "nothing"), None
    return True, "staged Approve names the parent; the head commit changes only the review files", sha


def get_pages(get, path, cap=10):
    out = []
    for n in range(1, cap + 1):
        page = get("%s%sper_page=100&page=%d" % (path, "&" if "?" in path else "?", n))
        if not isinstance(page, list):
            raise Unread("%s: not a list" % path)
        out += page
        if len(page) < 100:
            return out
    raise Unread("%s: more than %d pages" % (path, cap))


def staged_from_api(get, repo, head, branch):
    c = get("repos/%s/commits/%s" % (repo, head))
    if not isinstance(c, dict) or not isinstance(c.get("files"), list):
        raise Unread("commit %s unreadable" % head[:12])
    files = [(f.get("status"), f.get("filename"), f.get("previous_filename")) for f in c["files"]]
    parents = [p.get("sha", "") for p in c.get("parents") or []]
    try:
        doc = get("repos/%s/contents/%s?ref=%s" % (repo, urllib.parse.quote(staged_path(branch)), head))
    except FileNotFoundError:
        doc = None
    data = None
    if isinstance(doc, dict) and doc.get("encoding") == "base64":
        data = base64.b64decode(doc.get("content") or "")
    elif doc is not None:
        raise Unread("%s unreadable" % staged_path(branch).rsplit("/", 1)[-1])
    return staged(head, branch, files, parents, data)


def judge(head, branch, comments, get, repo, pr, who=None, head_repo=None):
    """Path 1, else path 2 (claude[bot] APPROVED on the exact head of a PR in this repository; no .approve file). get(path) returns parsed JSON or raises FileNotFoundError (404) / Unread.
    head_repo: the PR's head.repo.full_name when the caller has it, else read here; the staged path needs it to be
    this repository (a fork author could stage the line in the fork; Lead 69 round 5)."""
    head = (head or "").lower()
    if not HEX40.match(head):
        return {"ok": False, "how": "", "why": "the head is not a 40-hex commit id", "at": None}
    c, last = comment_verdict(comments, head, who)
    tail = (" (last: %s)" % last.strip()[:80]) if last else ""
    if c is not None:
        return {"ok": True, "how": "comment 'Reviewer: Approve %s' by %s" % (head, (c.get("user") or {}).get("login")),
                "why": "", "at": c.get("created_at")}
    if last:   # a writer's own later verdict on the head that is not an Approve is a veto: the staged path never overrides it
        return {"ok": False, "how": "", "at": None, "why": "a writer's last verdict on this head is not an Approve%s" % tail}
    r = bot_approve(get_pages(get, "repos/%s/pulls/%s/reviews" % (repo, pr)), head)
    if r is None:
        return {"ok": False, "how": "", "at": None,
                "why": "no 'Reviewer: Approve %s' comment%s, and no APPROVED claude[bot] review on this head" % (head, tail)}
    if head_repo is None:
        p = get("repos/%s/pulls/%s" % (repo, pr))
        head_repo = ((p.get("head") or {}).get("repo") or {}).get("full_name") if isinstance(p, dict) else None
    if str(head_repo or "").lower() != repo.lower():
        return {"ok": False, "how": "", "at": None, "why": "the head is in another repository (%s): the bot path needs this one" % (head_repo or "none")}
    return {"ok": True, "how": "claude[bot] APPROVED on %s (P-964, PIPE-GATE-BOT)" % head, "why": "", "at": r.get("submitted_at")}


CMP_CAP = 300   # GitHub's compare lists at most 300 files: a list that long may be cut, so it proves nothing


def main_merge_parent(get, repo, head, base_ref):
    """PIPE-247c (P-973 (c)): is the head ONLY a merge of the base branch into the reviewed parent? -> (parent or None,
    why). Holds when all of these do (read through the API, as data; nothing is checked out):
      1. the head commit has exactly two parents [A, M] in that order (what `git merge origin/main` and GitHub's
         "Update branch" make): A is the PR's previous head, M the base branch's commit;
      2. M is the base branch's tip or an ancestor of it (compare M...base_ref: identical or ahead);
      3. no path is changed both by the PR (merge-base(A, M) -> A) and by main (merge-base -> M), either side of a
         rename: such a path needed a resolution nobody reviewed;
      4. the merge's own diff (A -> head) is exactly main's diff (merge-base -> M): same paths, statuses and blob ids,
         nothing more and nothing dropped.
    Any compare listing CMP_CAP files or more refuses (it may be cut). The caller then judges A with judge()."""
    c = get("repos/%s/commits/%s" % (repo, head))
    if not isinstance(c, dict):
        raise Unread("commit %s unreadable" % head[:12])
    parents = [str(p.get("sha") or "").lower() for p in c.get("parents") or []]
    if len(parents) != 2 or not all(HEX40.match(p) for p in parents):
        return None, "the head is not a merge commit (%d parent(s))" % len(parents)
    a, m = parents

    def cmp(x, y):
        d = get("repos/%s/compare/%s...%s" % (repo, x, urllib.parse.quote(y, safe="")))
        if not isinstance(d, dict) or not isinstance(d.get("files", []), list):
            raise Unread("compare %s...%s unreadable" % (x[:12], y[:12]))
        return d
    on_main = cmp(m, base_ref)
    if on_main.get("status") not in ("identical", "ahead"):
        return None, "its second parent %s is not on %s (compare: %s)" % (m[:12], base_ref, on_main.get("status"))
    mb = str((cmp(a, m).get("merge_base_commit") or {}).get("sha") or "").lower()
    if not HEX40.match(mb):
        raise Unread("no merge base of %s and %s" % (a[:12], m[:12]))
    lists = {k: (cmp(x, y).get("files") or []) for k, (x, y) in {"pr": (mb, a), "main": (mb, m), "merge": (a, head)}.items()}
    big = [k for k, v in lists.items() if len(v) >= CMP_CAP]
    if big:
        return None, "the %s diff lists %d+ files, too many to prove" % (big[0], CMP_CAP)
    key = lambda f: (f.get("filename"), f.get("status"), f.get("sha"), f.get("previous_filename"))
    pr_paths = {x for f in lists["pr"] for x in (f.get("filename"), f.get("previous_filename")) if x}
    both = sorted({x for f in lists["main"] for x in (f.get("filename"), f.get("previous_filename")) if x} & pr_paths)
    if both:
        return None, "the PR and %s both change %s" % (base_ref, ", ".join(both[:3]))
    extra = sorted({key(f) for f in lists["merge"]} ^ {key(f) for f in lists["main"]}, key=str)
    if extra:
        return None, "the merge commit is not main's change alone (%s)" % ", ".join(str(e[0]) for e in extra[:3])
    return a, "the head merges %s (%s) into the parent %s and changes nothing else" % (base_ref, m[:12], a[:12])


TAIL_CAP = 20   # READY-RECORDS-TAIL: at most this many records commits after the approved one (one GET each)
TAIL_SUFFIX = re.compile(r"[A-Za-z0-9_-]+(\.(md|txt|json))?")   # pr-body.md, review-r2.md, approve, ...: one name, one extension


def tail_file(path, branch):
    """READY-RECORDS-TAIL: is `path` one of this branch's own records files, product/qa/reviews/<branch, / as ->.<suffix>?
    The suffix is one name and at most one of the extensions md, txt, json, so "<slug>.y.pr-body.md" (branch <slug>.y)
    does not count as <slug>'s."""
    pre = "%s/qa/reviews/%s." % (P, branch.replace("/", "-"))
    return isinstance(path, str) and path.startswith(pre) and TAIL_SUFFIX.fullmatch(path[len(pre):]) is not None


def records_tail(get, repo, head, branch, comments):
    """READY-RECORDS-TAIL (founder via Desk 26, 12 Dec: "Yes, build it") -> (A or None, k commits, why). Holds when:
      1. the newest writer line "Reviewer: Approve <full sha>" names A (not the head), and it is the last writer
         "Reviewer:" verdict of all (a Changes or any other verdict after it, on any commit, refuses);
      2. walking back from the head, every commit has exactly one parent (a merge in the tail refuses) and changes only
         this branch's own records files (tail_file(), both sides of a rename; a commit listing 300+ files refuses);
      3. the walk reaches A within TAIL_CAP commits (A is an ancestor of the head on this branch).
    Then the code in the head is exactly the code reviewed at A. Read through the API, as data."""
    last_sha, last_line = None, None
    for c in comments or []:
        login = str((c.get("user") or {}).get("login") or "")
        if c.get("author_association") not in WRITER or login.endswith("[bot]"):
            continue
        for line in re.sub(r"[*_`]", "", c.get("body") or "").splitlines():
            if C_VERDICT.match(line):
                m = C_APPROVE.match(line)
                last_line, last_sha = line, (m.group(1).lower() if m else None)
    if last_line is None:
        return None, 0, "no writer verdict to carry"
    if last_sha is None:
        return None, 0, "the last writer verdict is not an Approve of a full SHA (%s)" % last_line.strip()[:60]
    if last_sha == head:
        return None, 0, "the last Approve names the head itself"
    sha = head
    for k in range(1, TAIL_CAP + 1):
        c = get("repos/%s/commits/%s" % (repo, sha))
        if not isinstance(c, dict) or not isinstance(c.get("files"), list):
            raise Unread("commit %s unreadable" % sha[:12])
        parents = [str(p.get("sha") or "").lower() for p in c.get("parents") or []]
        if len(parents) != 1 or not HEX40.match(parents[0]):
            return None, k, "commit %s in the tail has %d parents (a merge, or the root)" % (sha[:12], len(parents))
        if len(c["files"]) >= CMP_CAP:
            return None, k, "commit %s lists %d+ files, too many to prove" % (sha[:12], CMP_CAP)
        other = [x for f in c["files"] for x in (f.get("filename"), f.get("previous_filename")) if x and not tail_file(x, branch)]
        if other or not c["files"]:
            return None, k, "commit %s changes more than this branch's qa/reviews files (%s)" % (sha[:12], ", ".join(other[:3]) or "nothing")
        if parents[0] == last_sha:
            return last_sha, k, "the %d commit(s) after %s change only this branch's qa/reviews files" % (k, last_sha[:12])
        sha = parents[0]
    return None, TAIL_CAP, "the Approve on %s is not within %d records commits of the head" % (last_sha[:12], TAIL_CAP)


def read_paths(path):
    """lead-read-paths.txt's read-first lines (before "# --- read-after public"), as proof-read-watch.py reads them."""
    out = []
    for l in open(path):
        if l.startswith("# --- read-after public"):
            break
        if l.strip() and not l.lstrip().startswith("#"):
            out.append(re.compile(l.strip(), re.I))
    return out


LEAD_READ = re.compile(r"^[ \t\v\f]*lead read(?:: *ok| the diff:?)[ \t\v\f]+([0-9a-f]{40})[ \t\v\f]*\.?[ \t\v\f]*$", re.I | re.A)
DROP = [re.compile(r"<!--[\s\S]*?(?:-->|\Z)"), re.compile(r"```[\s\S]*?(?:```|\Z)"), re.compile(r"~~~[\s\S]*?(?:~~~|\Z)")]


def lead_read(comments, shas):
    """queue-blocked.py lead_read() (no LEAD_LOGINS): a writer's never-edited comment has "Lead read the diff: <sha>" (or
    "Lead read: OK <sha>") on a line of its own, outside code blocks and HTML comments, naming one of `shas`."""
    counted = [c.get("body") or "" for c in comments or [] if c.get("author_association") in WRITER and c.get("created_at")
               and (c.get("updated_at") is None or c.get("updated_at") == c.get("created_at"))]
    if any("\x00" in b for b in counted):
        return False
    for body in counted:
        for d in DROP:
            body = d.sub("", body)
        for line in re.sub(r"[*_`\r]", "", body).split("\n"):
            m = None if line.startswith(("    ", "\t")) else LEAD_READ.match(line)
            if m and m.group(1).lower() in shas:
                return True
    return False


def judge_pr(get, repo, pr, p=None, comments=None, files=None, paths_file=None):
    """The whole reviewer gate for one PR (ready-opener.sh rules 2 and 4; reviewer-gate.yml's check, LAB-AUT-1 step A)
    -> {"ok", "how", "why", "head", "approved"}. Reads what the caller did not pass (p: the PR; comments; files).
      1. judge() on the head;
      2. PIPE-247c (P-973 (c)): else a head that ONLY merges main into a parent that passes 1 keeps that Approve
         (main_merge_parent; only for a PR whose base is main: a base can be retargeted, so main is pinned; never when a
         writer's verdict names the head itself, nor when claude[bot]'s newest review on the head requests changes; one
         level: the parent is judged by judge());
      3. READY-RECORDS-TAIL: else, when no writer verdict names the head and claude[bot]'s newest review on it does not
         request changes, records_tail(): the head is judged as A, the commit the newest writer Approve names, when
         every commit after A changes only this branch's own qa/reviews files;
      4. a changed path (either side of a rename) matching lead-read-paths.txt's read-first lines needs a Lead read
         naming the head or the parent whose Approve it keeps (P-823); after a records tail, the head only.
    Raises Unread / FileNotFoundError when GitHub cannot be read (callers fail closed)."""
    p = p if p is not None else get("repos/%s/pulls/%s" % (repo, pr))
    head, branch, bref = str(p["head"]["sha"]).lower(), p["head"]["ref"], (p.get("base") or {}).get("ref") or ""
    res = lambda ok, how="", why="", approved=None: {"ok": ok, "how": how, "why": why, "head": head, "approved": approved}
    comments = [c for c in (comments if comments is not None else get_pages(get, "repos/%s/issues/%s/comments" % (repo, pr), 20))
                if c.get("author_association") in WRITER]
    files = files if files is not None else get_pages(get, "repos/%s/pulls/%s/files" % (repo, pr), 30)
    if not files:
        return res(False, why="it changes no file")
    if len(files) != p.get("changed_files"):
        return res(False, why="only %d of %s changed files could be read (GitHub lists at most 3000)" % (len(files), p.get("changed_files")))
    head_repo = ((p.get("head") or {}).get("repo") or {}).get("full_name") or ""
    v, approved = judge(head, branch, comments, get, repo, pr, head_repo=head_repo), head
    if not v["ok"] and comment_verdict(comments, head)[1] is None:
        mine = [r for r in get_pages(get, "repos/%s/pulls/%s/reviews" % (repo, pr)) if (r.get("user") or {}).get("login") == BOT
                and str(r.get("commit_id") or "").lower() == head] if bref == "main" else []
        if bref != "main":
            v["why"] += "; not kept from the parent: the PR's base is %s, not main (PIPE-247c pins main)" % bref[:80]
        elif mine and max(enumerate(mine), key=lambda t: (t[1].get("submitted_at") or "", t[0]))[1].get("state") == "CHANGES_REQUESTED":
            v["why"] += "; not kept from the parent: claude[bot] requested changes on this head"
        else:
            par, mwhy = main_merge_parent(get, repo, head, "main")
            vp = judge(par, branch, comments, get, repo, pr, head_repo=head_repo) if par else None
            if par is None:
                v["why"] += "; not kept from the parent: %s" % mwhy
            elif vp["ok"]:
                v, approved = {"ok": True, "how": "%s, kept because %s (PIPE-247c)" % (vp["how"], mwhy)}, par
            else:
                v["why"] += "; the parent %s is not approved either: %s" % (par[:12], vp["why"])
    tail = None
    if not v["ok"] and comment_verdict(comments, head)[1] is None:
        mine = [r for r in get_pages(get, "repos/%s/pulls/%s/reviews" % (repo, pr)) if (r.get("user") or {}).get("login") == BOT
                and str(r.get("commit_id") or "").lower() == head]
        if mine and max(enumerate(mine), key=lambda t: (t[1].get("submitted_at") or "", t[0]))[1].get("state") == "CHANGES_REQUESTED":
            v["why"] += "; no records tail: claude[bot] requested changes on this head"
        else:
            a, k, twhy = records_tail(get, repo, head, branch, comments)
            if a is None:
                v["why"] += "; no records tail: %s" % twhy
            else:
                v, approved, tail = {"ok": True, "how": "comment 'Reviewer: Approve %s', judged at %s via records tail (%d commits): %s (READY-RECORDS-TAIL)" % (a, a, k, twhy)}, a, k
    if not v["ok"]:
        return res(False, why=v["why"])
    names = [x for f in files for x in (f.get("filename"), f.get("previous_filename")) if x]
    pats = read_paths(paths_file or os.path.join(os.path.dirname(os.path.abspath(__file__)), "lead-read-paths.txt"))
    hit = [n for n in names if any(r.search(n) for r in pats)]
    if hit and not lead_read(comments, {head} if tail else {head, approved}):
        return res(False, why="it touches a Lead-read path (%s) and has no 'Lead read the diff: %s'" % (", ".join(hit[:3]), head))
    r = res(True, "approved on %s by %s%s" % (approved, v["how"], (", Lead read (%s)" % ", ".join(hit[:3])) if hit else ""), approved=approved)
    r["tail"] = tail
    return r


CHECK = "reviewer-gate"


def post_check(repo, pr, app_id):
    """reviewer-gate.yml (LAB-AUT-1 step A, observe only: nothing requires it yet): judge_pr() on the PR's head, then ONE
    check run named reviewer-gate on that head, signed by the token's App: the App's existing run there is updated
    (PATCH), else one is created. A read error posts failure ("re-run"), never success. Writes through `gh api`.
    Only a claude/ branch of this repository is judged: any other head (a fork, dependabot/, a person's own branch,
    reached through issue_comment, workflow_run, check_run or workflow_dispatch) posts nothing and returns "skipped"."""
    get = gh_get
    p = get("repos/%s/pulls/%s" % (repo, pr))   # a read error here fails the run red: nothing is posted
    hd = (p or {}).get("head") or {}
    if not str(hd.get("ref") or "").startswith("claude/") or ((hd.get("repo") or {}).get("full_name") or "") != repo:
        return "#%s skipped: head %s of %s is not a claude/ branch of %s, nothing posted" % (
            pr, str(hd.get("ref"))[:80], str((hd.get("repo") or {}).get("full_name"))[:80], repo)
    try:
        v = judge_pr(get, repo, pr, p=p)
        head, concl = v["head"], ("success" if v["ok"] else "failure")
        title, text = ("Reviewed" if v["ok"] else "Not reviewed"), (v["how"] if v["ok"] else v["why"])
    except (Unread, FileNotFoundError, KeyError, TypeError) as e:
        p = get("repos/%s/pulls/%s" % (repo, pr))   # a second read error here fails the run red: nothing is posted
        head, concl, title = str(p["head"]["sha"]).lower(), "failure", "GitHub could not be read: re-run"
        text = str(e)[:300]
        if not isinstance(e, (Unread, FileNotFoundError)):   # a code bug, not GitHub: keep the traceback in the job log
            import traceback; traceback.print_exc()
    if not HEX40.match(head):
        raise Unread("the head is not a 40-hex commit id")
    runs = get("repos/%s/commits/%s/check-runs?check_name=%s&app_id=%s&filter=latest" % (repo, head, CHECK, app_id))
    mine = [r for r in (runs or {}).get("check_runs") or [] if str((r.get("app") or {}).get("id")) == str(app_id)]
    body = {"status": "completed", "conclusion": concl, "output": {"title": title, "summary": "%s\n\nObserve only (LAB-AUT-1 step A): no queue requires this check yet." % text[:60000]}}
    if mine:
        method, path = "PATCH", "repos/%s/check-runs/%s" % (repo, mine[0]["id"])
    else:
        method, path, body = "POST", "repos/%s/check-runs" % repo, dict(body, name=CHECK, head_sha=head)
    r = subprocess.run(["gh", "api", "-X", method, path, "--input", "-"], input=json.dumps(body), capture_output=True, text=True, timeout=60)
    if r.returncode != 0:
        raise Unread("%s %s: %s" % (method, path, ((r.stderr or r.stdout).strip().splitlines() or ["exit %d" % r.returncode])[-1][:160]))
    return "#%s %s: %s %s — %s" % (pr, head[:12], "updated" if method == "PATCH" else "posted", concl, text[:200])


def staged_from_git(repo_dir, head, branch):
    """(b) through git -> (ok, why, the commit named or None)."""
    def git(*a, raw=False):
        r = subprocess.run(["git", "-C", repo_dir, *a], capture_output=True)
        return (r.stdout if raw else r.stdout.decode("utf-8", "replace")) if r.returncode == 0 else None
    line = git("rev-list", "--parents", "-n", "1", head)
    if line is None:
        raise Unread("git cannot read %s" % head[:12])
    parents = line.split()[1:]
    files = []
    if len(parents) == 1:
        out = git("diff-tree", "--no-commit-id", "-r", "-M", "--name-status", head)
        if out is None:
            raise Unread("git cannot diff %s" % head[:12])
        for l in out.splitlines():
            parts = l.split("\t")
            st = parts[0][:1]
            files.append((st, parts[-1], parts[1] if len(parts) == 3 else None))
    return staged(head, branch, files, parents, git("show", "%s:%s" % (head, staged_path(branch)), raw=True))


def gh_get(path):
    """get() through `gh api` (GitHub Actions, and the tests' stand-in gh)."""
    try:
        r = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise Unread(str(e)[:120])
    if r.returncode != 0:
        err = (r.stderr or r.stdout or "").strip()
        if re.search(r"HTTP 404|Not Found", err):
            raise FileNotFoundError(path)
        raise Unread("gh api %s: %s" % (path.split("?")[0], (err.splitlines() or ["exit %d" % r.returncode])[-1][:120]))
    try:
        return json.loads(r.stdout)
    except ValueError:
        raise Unread("not JSON: %s" % path.split("?")[0])


gh_get.cleanup = lambda: None


def curl_get(api):
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if not token:
        r = subprocess.run(["gh", "auth", "token"], capture_output=True, text=True)
        token = r.stdout.strip() if r.returncode == 0 else ""
    if not token:
        raise Unread("no GH_TOKEN and no gh auth token")
    fd, hdr = tempfile.mkstemp()
    with os.fdopen(fd, "w") as f:   # the token in a file, never on curl's command line (seen by ps)
        f.write("Authorization: Bearer %s\nAccept: application/vnd.github+json\n" % token)

    def get(path):
        r = subprocess.run(["curl", "-sS", "-H", "@" + hdr, "-w", "\n%{http_code}", "%s/%s" % (api, path)],
                           capture_output=True, text=True, timeout=60)
        body, _, code = r.stdout.rpartition("\n")
        if r.returncode != 0:
            raise Unread("curl %s exit %d" % (path.split("?")[0], r.returncode))
        if code == "404":
            raise FileNotFoundError(path)
        if not code.startswith("2"):
            raise Unread("HTTP %s on %s" % (code, path.split("?")[0]))
        try:
            return json.loads(body)
        except ValueError:
            raise Unread("not JSON: %s" % path.split("?")[0])
    get.cleanup = lambda: os.path.exists(hdr) and os.remove(hdr)
    return get


def main(argv):
    a = {}
    i = 0
    while i < len(argv):
        if argv[i] == "--post-check":
            a["post"] = "1"; i += 1
        elif argv[i] in ("--repo", "--pr", "--head", "--who", "--git", "--branch", "--via") and i + 1 < len(argv):
            a[argv[i][2:]] = argv[i + 1]; i += 2
        else:
            print("NO usage: see the header of reviewer-gate.py"); return 2
    try:
        if "git" in a:
            ok, why, _ = staged_from_git(a["git"], a.get("head", ""), a.get("branch", ""))
            print(("OK " if ok else "NO ") + why); return 0 if ok else 1
        repo, pr = a.get("repo", ""), a.get("pr", "")
        if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo) or not re.fullmatch(r"[1-9][0-9]{0,8}", pr):
            print("NO --repo OWNER/NAME and --pr N are needed"); return 2
        if "post" in a:
            app_id = os.environ.get("APP_ID", "")
            if not re.fullmatch(r"[1-9][0-9]{0,12}", app_id):
                print("NO APP_ID (the qa PR opener App's id) is needed"); return 2
            print("reviewer-gate: " + post_check(repo, pr, app_id)); return 0
        get = gh_get if a.get("via") == "gh" else curl_get(os.environ.get("API", "https://api.github.com"))
        try:
            p = get("repos/%s/pulls/%s" % (repo, pr))
            head = (a.get("head") or p["head"]["sha"]).lower()
            if (p.get("head") or {}).get("sha", "").lower() != head:
                print("NO %s is not the head of #%s now" % (head[:12], pr)); return 1
            comments = get_pages(get, "repos/%s/issues/%s/comments" % (repo, pr), 20)
            if "head" not in a and "who" not in a:   # READY-RECORDS-TAIL: the whole gate, as ready-opener.sh judges it
                v = judge_pr(get, repo, pr, p=p, comments=comments)
                print(("OK " + v["how"]) if v["ok"] else ("NO " + v["why"])); return 0 if v["ok"] else 1
            who = [w for w in re.split(r"[\s,]+", a.get("who", "")) if w] or None
            v = judge(head, p["head"]["ref"], comments, get, repo, pr, who, ((p["head"].get("repo") or {}).get("full_name") or ""))
        finally:
            get.cleanup()
        print(("OK " + v["how"]) if v["ok"] else ("NO " + v["why"])); return 0 if v["ok"] else 1
    except (Unread, FileNotFoundError, KeyError, TypeError, subprocess.TimeoutExpired) as e:
        print("NO GitHub or git could not be read (%s)" % str(e)[:160]); return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
