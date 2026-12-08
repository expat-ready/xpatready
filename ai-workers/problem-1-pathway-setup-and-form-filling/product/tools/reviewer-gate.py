#!/usr/bin/env python3
"""The reviewer gate, one rule for every reader (PIPE-READER-ID part 1, P-964: founder 8 Dec, "You have my approval to
stop needing my approval lines. You can do it yourself or find a way").

A PR head counts as reviewed when EITHER holds:
  1. comment path (unchanged, the founder's own line still counts): the last "Reviewer:" verdict that can be about the
     head (it names the head, a prefix of it, or no SHA), in a comment by a writer (OWNER, MEMBER, COLLABORATOR; never
     a [bot] login; only logins in `who` when given), is "Reviewer: Approve <the full 40-hex head>";
  2. staged path (new, BOTH together, on the EXACT head of a PR whose head is in this repository):
     (a) the newest pull-request review by claude[bot] (the Claude Approvals app, .claude/approvals.yml; user type Bot)
         whose commit_id is the head is APPROVED;
     (b) product/qa/reviews/<branch, "/" -> "-">.pr-comments.md, read from the tree AT THE HEAD, has as its last
         verdict-looking line (staged_line(): anywhere, also indented, quoted, listed, fenced or in a comment) a column-0
         "Reviewer: Approve <full 40-hex>" outside fences and HTML comments, after a blank line and last in the file, no
         <style/<script/<textarea/<details/<?/<! block or footnote, naming the
         head, or naming the head's only parent when the head commit changes that file and nothing else (the commit
         that stages the line moves the head). Anything else in that commit: refused.
The fresh reviewer agent writes (b); this gate cannot see who typed it, so (a) on the same head is the second key.
Kept elsewhere, unchanged: the Lead's reads for money and migration paths (P-823, ready-opener.sh, lead-read-paths.txt),
Claude Code Review on risky paths (.claude/approvals.yml), the PR-author exclusion for after-reads (after-read-owed.sh).

Library (python3 -I callers load it with importlib from this folder):
  judge(head, branch, comments, get, repo, pr, who=None, head_repo=None) -> {"ok", "how", "why", "at"}   get(path) ->
      parsed JSON of a REST path (404: FileNotFoundError); gh_get and curl_get(api) are two such readers; the staged
      path refuses a head whose repository (head_repo, else read from the PR) is not `repo`
  comment_approve(comments, head, who=None) -> the approving comment or None   path 1 alone
  staged(head, branch, files_of_head, parents, text) -> (ok, why, named)       the (b) rule alone, any source
  staged_from_git(repo_dir, head, branch) -> (ok, why, named)                  (b) through git (lead-blockers.py)
CLI (US$0, GET only, never prints the token; GH_TOKEN or `gh auth token`; API default https://api.github.com):
  reviewer-gate.py --repo OWNER/NAME --pr N [--head SHA] [--who "login login"] [--via gh]
                                                     -> "OK <how>" exit 0 | "NO <why>" exit 1   (--via gh: reads through gh api)
  reviewer-gate.py --git DIR --head SHA --branch REF                             -> (b) only, same output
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
    return "%s/qa/reviews/%s.pr-comments.md" % (P, branch.replace("/", "-"))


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


LOOKS = re.compile(r"^(?:fresh\s+)?reviewer\s*:", re.I)   # a verdict-looking line, once norm() has stripped it
S_APPROVE = re.compile(r"^reviewer:\s*approve[sd]?\s+([0-9a-f]{40})\s*\.?\s*$", re.I)   # the one accepted line, column 0
FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")
# The file refuses: elements GitHub strips, collapses or shows as raw text (style, script, textarea, details), HTML
# blocks that run across blank lines (<? ... ?>, <![CDATA[, <!DECL), footnotes (shown at the end, out of file order).
HIDE = re.compile(r"<(?:style|script|textarea|details|\?|!\[|![A-Za-z])|\[\^", re.I)


def norm(raw):
    """A line as a reader may see it: backslashes and * _ ` dropped, then leading whitespace, '>' markers, list markers,
    heading marks, HTML tags and comment openers removed (the rule names one list marker; more only refuses more)."""
    s, prev = re.sub(r"[\\*_`]", "", raw), None
    while s != prev:
        prev = s
        s = re.sub(r"^(?:\s|>|#{1,6}|<!--|</?[A-Za-z][^<>]*>)+", "", s)
        s = re.sub(r"^(?:[-+]|\d{1,9}[.)])(?=\s|$)", "", s)
    return s


def staged_line(text):
    """The Lead's fail-closed rule for the staged file (Lead 69, 8 Dec). Returns the SHA when the LAST verdict-looking
    line of the file (norm() of it starts with "reviewer:" or "fresh reviewer:", wherever it sits: indented, quoted, in
    a list, inside a fence or an HTML comment) is a column-0 "Reviewer: Approve <full 40-hex>" line outside every fenced
    block and HTML comment; '' when the last verdict-looking line is anything else, or the file holds <style, <script
    or <textarea; None when there is no verdict-looking line. Fences are tracked line by line (a closer is the opener's
    character, at least as long, nothing after it; a fence left open hides the rest): a tracker out of step with
    Markdown can only hide an Approve, never a Changes, because hidden lines still count as verdicts.
    Round 5 review (fail closed): the Approve must also be the file's last non-blank line (nothing renders after it)
    and follow a blank line or start the file (no paragraph, link title, alt text or tag attribute can hold it)."""
    last, fence, comment = None, None, False
    lines = text.replace("\r", "").split("\n")
    for n, raw in enumerate(lines):
        hidden = bool(fence) or comment or "<!--" in raw or "-->" in raw
        for m in re.finditer(r"<!--|-->", raw):
            comment = m.group(0) == "<!--"
        m = FENCE.match(raw)
        if fence:
            if m and m.group(1)[0] == fence[0] and len(m.group(1)) >= len(fence) and not m.group(2).strip():
                fence = None
        elif m and not (m.group(1)[0] == "`" and "`" in m.group(2)):
            fence, hidden = m.group(1), True
        if LOOKS.match(norm(raw)):
            last = (raw, hidden, n)
    if last is None:
        return None
    n = last[2]
    alone = not any(l.strip() for l in lines[n + 1:]) and (n == 0 or not lines[n - 1].strip())
    m = S_APPROVE.match(re.sub(r"[*_`]", "", last[0]))
    return m.group(1).lower() if m and alone and not last[1] and not HIDE.search(text) else ""


def staged(head, branch, files_of_head, parents, text):
    """(b) -> (ok, why, the commit the staged Approve names or None). files_of_head: [(status, path, previous_path or None)] the head commit changes against its parent;
    parents: the head commit's parent SHAs; text: the staged file at the head, or None when absent."""
    head, path = head.lower(), staged_path(branch)
    if text is None:
        return False, "no staged file %s at the head" % path.rsplit("/", 1)[-1], None
    sha = staged_line(text)
    if sha is None:
        return False, "no 'Reviewer:' line in %s at the head" % path.rsplit("/", 1)[-1], None
    if sha == "":
        return False, "the last verdict-looking line in %s is not a column-0 'Reviewer: Approve <40-hex>', alone after a blank line, last in the file, outside fences and comments (or the file holds a refused element or footnote)" % path.rsplit("/", 1)[-1], None
    if sha == head:
        return True, "staged Approve names the head", head
    parents = [p.lower() for p in parents or []]
    if len(parents) != 1 or sha != parents[0]:
        return False, "staged Approve names %s, not the head %s or its parent" % (sha[:12], head[:12]), None
    other = [f for f in files_of_head or [] if f[1] != path or f[2] or f[0] not in ("A", "M", "added", "modified")]
    if other or not files_of_head:
        return False, "staged Approve names the parent %s but the head commit changes more than %s (%s)" % (
            sha[:12], path.rsplit("/", 1)[-1], ", ".join(f[1] for f in other[:3]) or "nothing"), None
    return True, "staged Approve names the parent; the head commit changes only the staged file", sha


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
    text = None
    if isinstance(doc, dict) and doc.get("encoding") == "base64":
        text = base64.b64decode(doc.get("content") or "").decode("utf-8", "replace")
    return staged(head, branch, files, parents, text)


def judge(head, branch, comments, get, repo, pr, who=None, head_repo=None):
    """Path 1, else path 2 (a)+(b). get(path) returns parsed JSON or raises FileNotFoundError (404) / Unread.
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
        return {"ok": False, "how": "", "at": None, "why": "the head is in another repository (%s): the staged path needs this one" % (head_repo or "none")}
    ok, why, named = staged_from_api(get, repo, head, branch)
    if not ok:
        return {"ok": False, "how": "", "why": "claude[bot] approved this head but " + why, "at": None}
    if named != head:
        c2, last2 = comment_verdict(comments, named, who)
        if last2 and c2 is None:
            return {"ok": False, "how": "", "at": None, "why": "the staged Approve names %s, where a writer's last verdict is not an Approve (last: %s)" % (named[:12], last2.strip()[:80])}
    return {"ok": True, "how": "claude[bot] APPROVED on %s and %s (P-964)" % (head, why), "why": "", "at": r.get("submitted_at")}


def staged_from_git(repo_dir, head, branch):
    """(b) through git -> (ok, why, the commit named or None)."""
    def git(*a):
        r = subprocess.run(["git", "-C", repo_dir, *a], capture_output=True, text=True)
        return r.stdout if r.returncode == 0 else None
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
    return staged(head, branch, files, parents, git("show", "%s:%s" % (head, staged_path(branch))))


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
        if argv[i] in ("--repo", "--pr", "--head", "--who", "--git", "--branch", "--via") and i + 1 < len(argv):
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
        get = gh_get if a.get("via") == "gh" else curl_get(os.environ.get("API", "https://api.github.com"))
        try:
            p = get("repos/%s/pulls/%s" % (repo, pr))
            head = (a.get("head") or p["head"]["sha"]).lower()
            if (p.get("head") or {}).get("sha", "").lower() != head:
                print("NO %s is not the head of #%s now" % (head[:12], pr)); return 1
            comments = get_pages(get, "repos/%s/issues/%s/comments" % (repo, pr), 20)
            who = [w for w in re.split(r"[\s,]+", a.get("who", "")) if w] or None
            v = judge(head, p["head"]["ref"], comments, get, repo, pr, who, ((p["head"].get("repo") or {}).get("full_name") or ""))
        finally:
            get.cleanup()
        print(("OK " + v["how"]) if v["ok"] else ("NO " + v["why"])); return 0 if v["ok"] else 1
    except (Unread, FileNotFoundError, KeyError, TypeError, subprocess.TimeoutExpired) as e:
        print("NO GitHub or git could not be read (%s)" % str(e)[:160]); return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
