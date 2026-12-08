#!/usr/bin/env bash
# Test of reviewer-gate.py (PIPE-READER-ID part 1, P-964): the cases the brief names, on fixtures and on a real git
# history. Run by job ci's tools list. US$0, no network.
# Mutation (LR-138): drop the commit_id comparison in bot_approve() and case "(a) on an older commit" fails.
# Mutation (round 5): remove rule (2)'s "last" test in staged_line() (keep the last column-0 Approve instead of the last
#   verdict-looking line, and drop the "alone, last non-blank line" test) and case "refused (round 5): an indented
#   Reviewer: Changes after a column-0 Approve" fails (20 cases fail). Dropping only the verdict tracking is masked by
#   the "alone" test; dropping only "alone" fails "refused (round 5 review): an Approve in a multi-line image alt".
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
assert PATH.endswith("/qa/reviews/claude-x-y.pr-comments.md"), PATH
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

line = lambda sha: "# staged\n\nThe gate line:\n\nReviewer: Approve %s\n" % sha
only_staged = [{"status": "modified", "filename": PATH}]
case("accepted: (a)+(b) on the head", True, [], [review(HEAD)], line(HEAD))
case("refused: (a) missing", False, [], [], line(HEAD))
case("refused: (a) by another login", False, [], [review(HEAD, login="someone", typ="User")], line(HEAD))
case("refused: (a) CHANGES_REQUESTED after an APPROVED", False, [], [review(HEAD), review(HEAD, "CHANGES_REQUESTED", at="2026-12-08T11:00:00Z")], line(HEAD))
case("refused: (b) missing (no staged file)", False, [], [review(HEAD)], None)
case("refused: (b) missing (file without a Reviewer line)", False, [], [review(HEAD)], "notes only\n")
case("refused: (a) on an older commit", False, [], [review(OLD)], line(HEAD))
case("refused: (b) naming an older head", False, [], [review(HEAD)], line(OLD))
case("refused: (b) a short SHA", False, [], [review(HEAD)], line(HEAD[:12]))
case("refused: (b) a later Changes verdict", False, [], [review(HEAD)], line(HEAD) + "\nReviewer: Changes %s\n" % HEAD)
case("refused: (b) only inside a code block", False, [], [review(HEAD)], "```\nReviewer: Approve %s\n```\n" % HEAD)
case("refused: (b) only inside a ~~~ block left open", False, [], [review(HEAD)], "~~~\nReviewer: Approve %s\n" % HEAD)
F3 = "`" * 3
case("refused (round 3 I1): an Approve in a blockquoted fence after a Changes", False, [], [review(HEAD)],
     "Reviewer: Changes %s\n\n> %s\n> Reviewer: Approve %s\n> %s\n" % (HEAD, F3, HEAD, F3))
case("refused (round 3 I1): an Approve in a list-item fence after a Changes", False, [], [review(HEAD)],
     "Reviewer: Changes %s\n\n- %s\n  Reviewer: Approve %s\n  %s\n" % (HEAD, F3, HEAD, F3))
case("refused: an indented or quoted Approve line does not count", False, [], [review(HEAD)], "  Reviewer: Approve %s\n> Reviewer: Approve %s\n" % (HEAD, HEAD))
case("refused (round 3 nit 2): a fence line with text after it does not close the block", False, [], [review(HEAD)],
     "%s\n%stext\nReviewer: Approve %s\n%s\nReviewer: Changes %s\n" % (F3, F3, HEAD, F3, HEAD))
case("refused: a shorter fence does not close a longer one", False, [], [review(HEAD)], "````\n%s\nReviewer: Approve %s\n" % (F3, HEAD))
case("accepted: an Approve after a closed fence counts", True, [], [review(HEAD)], "%s\nReviewer: Changes %s\n%s\n%s" % (F3, HEAD, F3, line(HEAD)))
case("accepted: an inline ``` in prose does not hide a later line (round 3)", True, [], [review(HEAD)], "It strips ``` blocks first.\n\n" + line(HEAD))
# Round 5 (Lead 69's fail-closed rule): the last verdict-looking line anywhere must be the column-0 Approve.
A = "Reviewer: Approve %s\n\n" % HEAD
CH = "Reviewer: Changes %s" % HEAD
for name, text in (("an indented Reviewer: Changes after a column-0 Approve", A + "  " + CH + "\n"),
                   ("a quoted Reviewer: Changes after a column-0 Approve", A + "> " + CH + "\n"),
                   ("a list-item Reviewer: Changes after a column-0 Approve", A + "- " + CH + "\n"),
                   ("a numbered, bold, nested-quote Changes after the Approve", A + "> > 1. **" + CH + "**\n"),
                   ("a Changes inside a fence opened in a list item", A + "- a\n  %s\n%s\n%s\n" % (F3, CH, F3)),
                   ("a Changes after a fence inside an HTML block", A + "<div>\n%s\n</div>\n\n%s\n\n%s\n" % (F3, CH, F3)),
                   ("a Changes inside an HTML comment after the Approve", A + "<!--\n" + CH + "\n-->\n"),
                   ("an Approve inside <style> after a Changes", CH + "\n\n<style>\n" + A + "</style>\n"),
                   ("an Approve with a <script> anywhere in the file", "<script>x</script>\n\n" + A),
                   ("a <textarea> anywhere in the file", "<TEXTAREA>\n</textarea>\n\n" + A),
                   ("Reviewer\\: Changes after the Approve", A + "Reviewer\\: Changes %s\n" % HEAD),
                   ("a heading Changes after the Approve", A + "## " + CH + "\n"),
                   ("a 'Fresh reviewer: Changes' after the Approve", A + "Fresh reviewer: Changes %s\n" % HEAD),
                   ("the last Approve inside an HTML comment", "<!-- \n" + A + "-->\n"),
                   ("the last Approve on a line that opens an HTML comment", "Reviewer: Approve %s <!-- x -->\n" % HEAD),
                   ("an Approve with words after the SHA", "Reviewer: Approve %s but see below\n" % HEAD),
                   ("an Approve inside a fence opened in a list item", "- a\n  %s\n%s%s\n" % (F3, A, F3))):
    case("refused (round 5): " + name, False, [], [review(HEAD)], text)
case("accepted (round 5): Changes rounds earlier, the Approve last, a closed fence and a comment before it", True, [], [review(HEAD)],
     "## Round 1\n\n  > - " + CH + "\n\n%s\nReviewer: Changes x\n%s\n<!-- Reviewer: Changes -->\n\n**Reviewer: Approve %s**\n\n" % (F3, F3, HEAD))
# Round 5 review (fresh reviewer): an Approve a reader cannot see, footnotes out of file order, a later Changes norm() misses.
for name, text in (("prose after the Approve line", A + "Thanks.\n"),
                   ("an Approve in a multi-line link reference title", CH + "\n\n[x]: https://x \"t\n" + A.rstrip() + "\n\"\n"),
                   ("an Approve in a multi-line image alt", CH + "\n\n![\n" + A.rstrip() + "\n](x.png)\n"),
                   ("an Approve in a multi-line tag attribute", CH + "\n\n<span title=\"\n" + A.rstrip() + "\n\">ok</span>\n"),
                   ("an Approve in a processing-instruction block", CH + "\n\n<?x\n\n" + A + "?>\n"),
                   ("an Approve in a CDATA block", CH + "\n\n<![CDATA[\n\n" + A + "]]>\n"),
                   ("an Approve in a collapsed details element", CH + "\n\n<details>\n\n" + A + "</details>\n"),
                   ("a footnote before the Approve holding a Changes", "[^1]: note\n    " + CH + "\n\n" + A),
                   ("a Changes as link text after the Approve", A + "[" + CH + "](https://x)\n"),
                   ("a table-row Changes after the Approve", A + "| " + CH + " |\n"),
                   ("an entity-spelled Changes after the Approve", A + "&#82;eviewer&#58; Changes %s\n" % HEAD),
                   ("a Changes split by an empty tag after the Approve", A + "Re<span></span>viewer: Changes %s\n" % HEAD),
                   ("a zero-width space in a Changes after the Approve", A + "Reviewer\u200b: Changes %s\n" % HEAD),
                   ("a homoglyph Changes after the Approve", A + "Revi\u0435wer: Changes %s\n" % HEAD)):
    case("refused (round 5 review): " + name, False, [], [review(HEAD)], text)
case("accepted (round 5): the Approve with a trailing full stop", True, [], [review(HEAD)], "Reviewer: Approve %s.\n" % HEAD)
case("refused (Lead 69 round 5): the head is in a fork (read from the PR)", False, [], [review(HEAD)], line(HEAD), head_repo="fork/r")
case("refused (Lead 69 round 5): the head is in a fork (given by the caller)", False, [], [review(HEAD)], line(HEAD), given_repo="fork/r")
case("refused (Lead 69 round 5): the PR has no head repository (deleted fork)", False, [], [review(HEAD)], line(HEAD), head_repo=None)
case("accepted: the caller gives this repository as the head's", True, [], [review(HEAD)], line(HEAD), given_repo=REPO)
case("accepted: (b) names the parent, head commit changes only the staged file", True, [], [review(HEAD)], line(PARENT), files=only_staged)
case("refused: (b) names the parent, staged together with other changes", False, [], [review(HEAD)], line(PARENT),
     files=only_staged + [{"status": "modified", "filename": "app/x.ts"}])
case("refused: (b) names the parent, head is a merge commit", False, [], [review(HEAD)], line(PARENT), files=only_staged, parents=(PARENT, OLD))
case("refused: (b) names the parent, staged file renamed in", False, [], [review(HEAD)], line(PARENT),
     files=[{"status": "renamed", "filename": PATH, "previous_filename": "x.md"}])
case("refused: a line by a non-writer login in a comment", False, [comment("Reviewer: Approve " + HEAD, "stranger", "NONE")], [], None)
case("refused: a line by a bot in a comment", False, [comment("Reviewer: Approve " + HEAD, "claude[bot]", "MEMBER")], [], None)
case("refused: a line by a writer who is not a listed reviewer", False, [comment("Reviewer: Approve " + HEAD, "builder")], [], None, who=["owner-org", "lead"])
case("accepted: the founder's line alone (listed)", True, [comment("Reviewer: Approve " + HEAD, "lead", "OWNER")], [], None, who=["owner-org", "lead"])
case("accepted: the founder's line alone (any writer)", True, [comment("**Reviewer: Approve %s**" % HEAD, "lead", "OWNER")], [], None)
case("refused (review I1): a writer's Changes on the head, though claude[bot] approved and the line is staged", False,
     [comment("Reviewer: Changes " + HEAD, "lead", "OWNER")], [review(HEAD)], line(HEAD))
case("refused (review I1): a writer's Changes on the parent the staged Approve names", False,
     [comment("Reviewer: Changes " + PARENT, "lead", "OWNER")], [review(HEAD)], line(PARENT), files=only_staged)
case("accepted: a writer's Changes on an older commit does not veto (a)+(b) on the head", True,
     [comment("Reviewer: Changes " + OLD, "lead", "OWNER")], [review(HEAD)], line(HEAD))
case("refused (review nit 2): a quoted '> Reviewer: Approve' comment line", False, [comment("> Reviewer: Approve " + HEAD, "lead", "OWNER")], [], None)
case("refused: founder's Approve then a later Changes on the head", False,
     [comment("Reviewer: Approve " + HEAD, "lead"), comment("Reviewer: Changes " + HEAD[:9], "lead")], [], None)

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
