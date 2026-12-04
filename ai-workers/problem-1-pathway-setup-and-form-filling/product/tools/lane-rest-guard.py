#!/usr/bin/env python3
"""Lanes' narrow GitHub REST writes (P-911, founder "Yes, allow REST", 4 Dec 16:5x IST; his yes to the PR typed to Lead 17).
PreToolUse hook on Bash for every `gh api` call (.claude/settings.json). Cloud lanes get GraphQL 403 on `gh pr create`,
`gh pr comment` and `gh pr ready`, so P-911 lets them do exactly two writes over REST, nothing else:

  A. open their own DRAFT pull request:
     gh api -X POST repos/expat-ready/xpatready/pulls -f title=<t> -f head=claude/<branch> -f base=main -F draft=true -F body=@<file>
  B. comment on a pull request:
     gh api -X POST repos/expat-ready/xpatready/issues/<n>/comments -F body=@<file>

Every other write with `gh api` is refused here (and the settings deny list refuses most of them before this runs):
labels, ready, merge, reviews, PATCH, refs, workflow runs, any other repository, `--method`, `--input`, `-H`, a second
`-X`, and compound commands (; && || | ` $( > <), so nothing can ride along.
Gate lines stay the Lead's (the comments post as the same GitHub login the gates trust): a body with a line starting
"Lead read the diff", "Lead allows round", "Reviewer:", "Fresh reviewer:", "Batch failures covered:", "@mergifyio" or
"/run" (markdown * _ ` > - and list numbers ignored, any case) is refused; lanes keep those lines in their comments file
for the Lead to post after reading (as before P-911).
Reads (`gh api` with no -X, or -X GET) pass untouched.
Exit 0 on every input (never 2); a refusal is the PreToolUse "deny" JSON on stdout (LR-051: rule id, reason, fix).
  python3 -I lane-rest-guard.py --hook   < the PreToolUse event
  python3 -I lane-rest-guard.py --check '<command>' [body file dir]   (tests)
Test: check-lane-rest-guard.sh. US$0, no network.
"""
import json
import os
import re
import shlex
import sys

REPO = "repos/expat-ready/xpatready/"
PULLS = re.compile(r"^repos/expat-ready/xpatready/pulls$")
COMMENTS = re.compile(r"^repos/expat-ready/xpatready/issues/[1-9][0-9]{0,6}/comments$")
GATE = re.compile(r"^(lead read the diff|lead allows round|reviewer\s*:|fresh reviewer\s*:|batch failures covered\s*:|@mergifyio|/run\b)", re.I)
COMPOUND = re.compile(r"[;&|`<>\n]|\$\(")
FIELD_FLAGS = {"-f", "-F", "--field", "--raw-field"}
READ_ONLY_FLAGS = {"--jq", "-q", "--silent"}


def deny(why, fix):
    return {"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
            "permissionDecisionReason": "Rule P-911 (lane REST): %s Fix: %s" % (why, fix)}}


FIX = ("lanes may only open their own draft PR (`gh api -X POST repos/expat-ready/xpatready/pulls -f title=... "
       "-f head=claude/<branch> -f base=main -F draft=true -F body=@<file>`) or comment (`gh api -X POST "
       "repos/expat-ready/xpatready/issues/<n>/comments -F body=@<file>`); everything else (labels, ready, merge, gate "
       "lines) goes in the comments file for the Lead (product/qa/reviews/<branch>.pr-comments.md).")


def gate_lines(text):
    out = []
    for line in text.splitlines():
        s = re.sub(r"^[\s>*_`#-]*(?:\d+[.)]\s*)?[\s*_`]*", "", line)
        if GATE.match(s):
            out.append(line.strip()[:80])
    return out


def body_text(value, cwd):
    if value.startswith("@"):
        path = value[1:]
        if not path or path == "-":
            return None, "a body from standard input cannot be checked."
        path = os.path.join(cwd, path) if not os.path.isabs(path) else path
        try:
            with open(path, encoding="utf-8") as fh:
                return fh.read(), None
        except OSError as e:
            return None, "the body file %s cannot be read (%s)." % (value[1:], e.strerror)
    return value, None


def verdict(cmd, cwd="."):
    """-> the refusal JSON, or None when the command may run."""
    stripped = cmd.strip()
    if not re.match(r"^gh\s+api\b", stripped):
        return None
    try:
        toks = shlex.split(stripped)
    except ValueError:
        return deny("the command cannot be parsed.", FIX)
    write = any(t in ("-X", "--method") or t.startswith("--method=") or (t.startswith("-X") and len(t) > 2) for t in toks[2:]) \
        or any(t in FIELD_FLAGS or t in ("--input",) for t in toks[2:])
    if not write:
        return None   # a read
    if COMPOUND.search(stripped):
        return deny("a `gh api` write must be one plain command (no ; && || | ` $( > < or newline).", FIX)
    if len(toks) < 5 or toks[2:4] != ["-X", "POST"]:
        return deny("only `gh api -X POST <path> ...` is allowed for a write (no --method, PUT, PATCH, DELETE).", FIX)
    path = toks[4]
    kind = "pulls" if PULLS.match(path) else "comments" if COMMENTS.match(path) else None
    if kind is None:
        return deny("`%s` is not one of the two allowed paths (%spulls, %sissues/<n>/comments)." % (path, REPO, REPO), FIX)
    fields, i, rest = {}, 5, toks[5:]
    while i < len(toks):
        t = toks[i]
        if t in READ_ONLY_FLAGS:
            i += 2 if t in ("--jq", "-q") else 1
            continue
        if t in FIELD_FLAGS and i + 1 < len(toks) and "=" in toks[i + 1]:
            k, v = toks[i + 1].split("=", 1)
            if k in fields:
                return deny("the field `%s` is given twice." % k, FIX)
            fields[k] = (t, v)
            i += 2
            continue
        return deny("`%s` is not allowed here (only -f/-F fields, --jq, --silent)." % t, FIX)
    allowed = {"pulls": {"title", "head", "base", "body", "draft"}, "comments": {"body"}}[kind]
    extra = sorted(set(fields) - allowed)
    if extra:
        return deny("field(s) %s not allowed for %s." % (", ".join(extra), kind), FIX)
    if kind == "pulls":
        if fields.get("draft", ("", ""))[1] != "true" or fields["draft"][0] not in ("-F", "--field"):
            return deny("a lane opens a pull request as a draft only (`-F draft=true`).", FIX)
        if not fields.get("head", ("", ""))[1].startswith("claude/"):
            return deny("the head must be the lane's own claude/<branch>.", FIX)
        if fields.get("base", ("", ""))[1] != "main":
            return deny("the base must be main.", FIX)
        if not fields.get("title", ("", ""))[1].strip():
            return deny("a title is required.", FIX)
    if "body" not in fields:
        return deny("a body is required (`-F body=@<file>`).", FIX)
    flag, value = fields["body"]
    if flag in ("-f", "--raw-field"):
        text, err = value, None
    else:
        text, err = body_text(value, cwd)
    if err:
        return deny(err, FIX)
    for field in ("title",):
        if field in fields and gate_lines(fields[field][1]):
            return deny("the title starts with a gate word.", FIX)
    bad = gate_lines(text)
    if bad:
        return deny("the body holds gate line(s) the Lead posts, not a lane: %s." % "; ".join(repr(b) for b in bad[:3]),
                    "keep those lines in product/qa/reviews/<branch>.pr-comments.md for the Lead; post the rest.")
    return None


def main(argv):
    if len(argv) >= 2 and argv[1] == "--hook":
        try:
            ev = json.load(sys.stdin)
        except ValueError:
            return 0
        cmd = ((ev or {}).get("tool_input") or {}).get("command") or ""
        v = verdict(cmd, (ev or {}).get("cwd") or os.getcwd())
        if v:
            print(json.dumps(v))
        return 0
    if len(argv) >= 3 and argv[1] == "--check":
        v = verdict(argv[2], argv[3] if len(argv) > 3 else ".")
        print("DENY " + v["hookSpecificOutput"]["permissionDecisionReason"] if v else "ALLOW")
        return 0
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
