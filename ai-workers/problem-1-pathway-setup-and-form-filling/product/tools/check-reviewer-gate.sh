#!/usr/bin/env bash
# Test of reviewer-gate.py (PIPE-READER-ID part 1, P-964): the cases the brief names, on fixtures and on a real git
# history. Run by job ci's tools list. US$0, no network.
# Mutation (LR-138): drop the commit_id comparison in bot_approve() and case "(a) on an older commit" fails.
# Mutation (PIPE-GATE-BOT): drop the head_repo comparison in judge() and the three fork cases fail; drop the writer
#   veto and case "refused (review I1): a writer's Changes on the head" fails. staged_line()'s exact form is still
#   tested through staged_from_git below (lead-blockers.py's library).
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T=$(mktemp -d "${TMPDIR:-/tmp}/check-reviewer-gate.XXXXXX"); trap 'rm -rf "$T"' EXIT
python3 -I - "$HERE/reviewer-gate.py" "$T" <<'PY'
import base64, importlib.util, os, subprocess, sys
spec = importlib.util.spec_from_file_location("reviewer_gate", sys.argv[1]); g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
tmp = sys.argv[2]
REPO, PR, BR = "o/r", "7", "claude/x-y"
HEAD, PARENT, OLD = "a" * 39 + "1", "b" * 39 + "2", "c" * 39 + "3"
PATH = g.staged_path(BR)
assert PATH.endswith("/qa/reviews/claude-x-y.approve"), PATH
fails = []

def review(sha, state="APPROVED", login="claude[bot]", typ="Bot", at="2026-12-08T10:00:00Z"):
    return {"user": {"login": login, "type": typ}, "state": state, "commit_id": sha, "submitted_at": at}

def comment(body, login="someone", assoc="MEMBER"):
    return {"user": {"login": login, "type": "User"}, "author_association": assoc, "body": body, "created_at": "2026-12-08T09:00:00Z"}

def getter(reviews, staged_text, files=None, parents=(PARENT,), head_repo=REPO):
    files = files if files is not None else [{"status": "modified", "filename": "app/x.ts"}]
    def get(path):
        base = path.split("?")[0]
        if base == "repos/%s/pulls/%s" % (REPO, PR):
            return {"head": {"sha": HEAD, "ref": BR, "repo": {"full_name": head_repo}}}
        if base == "repos/%s/pulls/%s/reviews" % (REPO, PR):
            return reviews if "page=1" in path else []
        if base == "repos/%s/commits/%s" % (REPO, HEAD):
            return {"files": files, "parents": [{"sha": p} for p in parents]}
        if base.startswith("repos/%s/contents/" % REPO):
            if staged_text is None:
                raise FileNotFoundError(path)
            assert "ref=" + HEAD in path, path
            return {"encoding": "base64", "content": base64.b64encode(staged_text.encode()).decode()}
        raise AssertionError("unexpected read " + path)
    return get

def case(name, want, comments, reviews, text, who=None, given_repo=None, **kw):
    v = g.judge(HEAD, BR, comments, getter(reviews, text, **kw), REPO, PR, who, given_repo)
    ok = "ok" if v["ok"] == want else "FAIL"
    print("%-4s %s -> %s" % (ok, name, v["how"] or v["why"]))
    if v["ok"] != want:
        fails.append(name)

line = lambda sha: "Reviewer: Approve %s\n" % sha   # the whole .approve file (Lead 69's ruling)
CPATH = g.comments_path(BR)
only_staged = [{"status": "modified", "filename": PATH}]
both_staged = [{"status": "added", "filename": PATH}, {"status": "modified", "filename": CPATH}]
# PIPE-GATE-BOT (founder 12 Dec, option (b)): claude[bot]'s APPROVED review on the exact head of a PR in this repository
# passes alone; the .approve file is not read, whatever it holds.
case("accepted: claude[bot] APPROVED on the head, no .approve file", True, [], [review(HEAD)], None)
case("accepted: claude[bot] APPROVED on the head, a stale .approve naming an older head is ignored", True, [], [review(HEAD)], line(OLD))
case("accepted: claude[bot] APPROVED on the head, a malformed .approve is ignored", True, [], [review(HEAD)], "**Reviewer: Changes %s**\n" % HEAD)
case("refused: (a) missing (an .approve file alone never passes)", False, [], [], line(HEAD))
case("refused: (a) by another login", False, [], [review(HEAD, login="someone", typ="User")], None)
case("refused: (a) by claude[bot] typed User", False, [], [review(HEAD, typ="User")], None)
case("refused: (a) COMMENTED, not APPROVED", False, [], [review(HEAD, "COMMENTED")], None)
case("refused: (a) CHANGES_REQUESTED after an APPROVED", False, [], [review(HEAD), review(HEAD, "CHANGES_REQUESTED", at="2026-12-08T11:00:00Z")], None)
case("refused: (a) on an older commit", False, [], [review(OLD)], line(HEAD))
case("refused: (a) on the parent, not the head", False, [], [review(PARENT)], line(PARENT), files=only_staged)
case("refused: the head is in a fork (read from the PR)", False, [], [review(HEAD)], None, head_repo="fork/r")
case("refused: the head is in a fork (given by the caller)", False, [], [review(HEAD)], None, given_repo="fork/r")
case("refused: the PR has no head repository (deleted fork)", False, [], [review(HEAD)], None, head_repo=None)
case("accepted: the caller gives this repository as the head's", True, [], [review(HEAD)], None, given_repo=REPO)
case("refused: a line by a non-writer login in a comment", False, [comment("Reviewer: Approve " + HEAD, "stranger", "NONE")], [], None)
case("refused: a line by a bot in a comment", False, [comment("Reviewer: Approve " + HEAD, "claude[bot]", "MEMBER")], [], None)
case("refused: a line by a writer who is not a listed reviewer", False, [comment("Reviewer: Approve " + HEAD, "builder")], [], None, who=["owner-org", "lead"])
case("accepted: the founder's line alone (listed)", True, [comment("Reviewer: Approve " + HEAD, "lead", "OWNER")], [], None, who=["owner-org", "lead"])
case("accepted: the founder's line alone (any writer)", True, [comment("**Reviewer: Approve %s**" % HEAD, "lead", "OWNER")], [], None)
case("refused (review I1): a writer's Changes on the head, though claude[bot] approved", False,
     [comment("Reviewer: Changes " + HEAD, "lead", "OWNER")], [review(HEAD)], None)
case("refused (review I1): a writer's Changes on a prefix of the head, though claude[bot] approved", False,
     [comment("Reviewer: Changes " + HEAD[:9], "lead", "OWNER")], [review(HEAD)], None)
case("accepted: a writer's Changes on an older commit does not veto claude[bot]'s Approve on the head", True,
     [comment("Reviewer: Changes " + OLD, "lead", "OWNER")], [review(HEAD)], None)
case("refused (review nit 2): a quoted '> Reviewer: Approve' comment line", False, [comment("> Reviewer: Approve " + HEAD, "lead", "OWNER")], [], None)
case("refused: founder's Approve then a later Changes on the head", False,
     [comment("Reviewer: Approve " + HEAD, "lead"), comment("Reviewer: Changes " + HEAD[:9], "lead")], [], None)

# staged_line(): the .approve file's one accepted form, byte for byte (Lead 69's ruling; library for lead-blockers.py).
for name, text, want in (("the exact line", line(HEAD), HEAD), ("without its newline", line(HEAD).rstrip("\n"), HEAD),
                         ("a trailing space", "Reviewer: Approve %s \n" % HEAD, None), ("a second line", line(HEAD) + "x\n", None),
                         ("CRLF", "Reviewer: Approve %s\r\n" % HEAD, None), ("uppercase hex", line(HEAD.upper()), None),
                         ("a short SHA", line(HEAD[:12]), None), ("bold", "**Reviewer: Approve %s**\n" % HEAD, None)):
    got = g.staged_line(text.encode())
    print("%-4s staged_line %s -> %s" % ("ok" if got == want else "FAIL", name, got)); got == want or fails.append("staged_line " + name)

# The same (b) rule through git (lead-blockers.py's source).
r = os.path.join(tmp, "repo")
def git(*a):
    return subprocess.run(["git", "-C", r, "-c", "user.name=t", "-c", "user.email=t@t", *a], check=True, capture_output=True, text=True).stdout.strip()
os.makedirs(os.path.join(r, os.path.dirname(PATH)))
git("init", "-q")
open(os.path.join(r, "app.txt"), "w").write("1\n"); git("add", "."); git("commit", "-qm", "code")
code = git("rev-parse", "HEAD")
open(os.path.join(r, PATH), "w").write(line(code)); git("add", "."); git("commit", "-qm", "records: stage")
staged_head = git("rev-parse", "HEAD")
for name, want, h in (("git accepted: staged commit names its parent", True, staged_head),):
    ok, why, _ = g.staged_from_git(r, h, BR); print("%-4s %s -> %s" % ("ok" if ok == want else "FAIL", name, why)); ok == want or fails.append(name)
open(os.path.join(r, PATH), "w").write(line(staged_head)); open(os.path.join(r, "app.txt"), "a").write("2\n"); git("add", "."); git("commit", "-qm", "both")
mixed = git("rev-parse", "HEAD")
open(os.path.join(r, PATH), "w").write(line(mixed)); git("add", "."); git("commit", "-qm", "re-stage")
git("commit", "-q", "--allow-empty", "-m", "empty")
for name, want, h in (("git refused: staged with other changes (names its parent)", False, mixed),
                      ("git refused: names the grandparent", False, git("rev-parse", "HEAD"))):
    ok, why, _ = g.staged_from_git(r, h, BR); print("%-4s %s -> %s" % ("ok" if ok == want else "FAIL", name, why)); ok == want or fails.append(name)

cli = subprocess.run([sys.executable, "-I", sys.argv[1], "--git", r, "--head", staged_head, "--branch", BR], capture_output=True, text=True)
name = "CLI --git: OK and exit 0 on the staging-only commit (review round 2, nit 1)"
good = cli.returncode == 0 and cli.stdout.startswith("OK ")
print("%-4s %s -> %s" % ("ok" if good else "FAIL", name, (cli.stdout + cli.stderr).strip()[-120:])); good or fails.append(name)
print("check-reviewer-gate: %s" % ("PASS" if not fails else "FAIL (%s)" % "; ".join(fails)))
sys.exit(1 if fails else 0)
PY
