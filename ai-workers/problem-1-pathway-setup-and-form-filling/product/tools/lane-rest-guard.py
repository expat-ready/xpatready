#!/usr/bin/env python3
"""Lanes' narrow GitHub REST writes (P-911, founder "Yes, allow REST", 4 Dec 16:5x IST; his yes to the PR typed to Lead 17).
PreToolUse hook on Bash for every `gh api` call (.claude/settings.json). Cloud lanes get GraphQL 403 on `gh pr create`,
`gh pr comment` and `gh pr ready`, so P-911 lets them do exactly two writes over REST, nothing else:

  A. open their own DRAFT pull request:
     gh api -X POST repos/expat-ready/xpatready/pulls -f title=<t> -f head=claude/<branch> -f base=main -F draft=true -F body=@<file>
  B. comment on a pull request:
     gh api -X POST repos/expat-ready/xpatready/issues/<n>/comments -F body=@<file>
  C. dispatch one of three staging-only proof workflows, dry run first (STAGING-DISPATCH-ALLOW, P-911):
     gh api -X POST repos/expat-ready/xpatready/actions/workflows/<file>/dispatches -f ref=main -f 'inputs[dry_run]=true'
     <file> is exactly staging-wall-user.yml, load-sec3.yml or zap-baseline.yml (load-sec3 may add inputs[firms_today]=<1-999>);
     ref is main; any other input, or a value naming production, is refused. A real run (inputs[dry_run]=false) needs a
     green dry run of the same workflow on main's current SHA: a completed, successful workflow_dispatch run on that SHA
     whose title says "dry run: true" (the workflow's run-name; no run-name, no proof, refused). load-sec3 and
     zap-baseline never run together (Lead 11): either is refused while the other has a run not completed.
     C reads GitHub (the runs list and main's SHA, `gh api` reads, 6 s in all); a read that fails or is slow refuses (fail
     closed). Under --check only, tests give that state with LRG_STATE=<json file> instead: {"main_sha": s, "open": {wf: n}, "green_dry": {wf: [sha]}}.

Every other write with `gh api` is refused here (and the settings deny list refuses most of them before this runs); attached flag forms
(-fref=main, -XPOST, --field=k=v, --input=x) are read as the plain ones, and combined short flags (-if) are refused in every shell segment but a plain read filter's (`| head -30`):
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
  python3 -I lane-rest-guard.py --runs <runs.json>   (tests: what C reads from one workflow's runs list)
Test: check-lane-rest-guard.sh. US$0, no network (C's reads are stood in by LRG_STATE there).
"""
import json
import os
import re
import shlex
import sys

REPO = "repos/expat-ready/xpatready/"
PULLS = re.compile(r"^repos/expat-ready/xpatready/pulls$")
DISPATCH = re.compile(r"^repos/expat-ready/xpatready/actions/workflows/([^/]+)/dispatches$")
STAGING_WORKFLOWS = {"staging-wall-user.yml": {"dry_run"}, "load-sec3.yml": {"dry_run", "firms_today"},
                     "zap-baseline.yml": {"dry_run"}}
NEVER_TOGETHER = {"load-sec3.yml": "zap-baseline.yml", "zap-baseline.yml": "load-sec3.yml"}
PROD = re.compile(r"prod", re.I)
DRY_TITLE = re.compile(r"dry[ _-]?run\s*[:=]\s*true", re.I)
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


ATTACHED_SHORT = re.compile(r"^-([fFXHqtp])(.+)$")
ATTACHED_LONG = re.compile(r"^(--(?:field|raw-field|method|input|header|jq|template|preview))=(.*)$", re.S)


def normalise(toks):
    """gh (pflag) also takes -fref=main, -XPOST, --field=ref=main, --input=x: split each into flag and value, so
    every later check sees the same words as the plain form (review Important 1, f468f73aae)."""
    out = []
    for t in toks:
        m = ATTACHED_LONG.match(t) or ATTACHED_SHORT.match(t)
        out += [m.group(1) if m.re is ATTACHED_LONG else "-" + m.group(1), m.group(2)] if m else [t]
    return out


READ_FILTERS = {"head", "tail", "grep", "jq", "sort", "uniq", "wc", "cut", "tr", "cat", "column"}


def gh_api_words(cmd):
    """The words the combined-flag refusal checks. With a backtick, `$`, a backslash or a newline anywhere (gh can hide
    behind `cmd`, $(…), $G or a newline), every word, split as the shell does (quotes removed), as before 17 Dec.
    Otherwise every word of every shell segment (split at ; & | ( ) < >) except a segment whose first word is a plain
    read filter (head, tail, grep, jq, sort, uniq, wc, cut, tr, cat, column): their flags (`| head -30`, `; grep -rn x`)
    are not gh's and refused ordinary reads (17 Dec). gh is not matched by name, so a copy or link of it (./g, gh.exe)
    is still checked (fresh review Important 1, rounds 1-2). Unparsable: every word, quotes kept."""
    try:
        if re.search(r"[`$\\\n]", cmd):
            return normalise(shlex.split(cmd))
        lex = shlex.shlex(cmd, posix=True, punctuation_chars=True)
        lex.whitespace_split = True
        words = list(lex)
    except ValueError:
        return shlex.split(cmd, posix=False)
    out, seg = [], []
    for w in words + [";"]:
        if w and all(c in "();<>|&" for c in w):
            if seg and seg[0] not in READ_FILTERS:
                out += normalise(seg[1:])
            seg = []
        else:
            seg.append(w)
    return out


def verdict(cmd, cwd="."):
    """-> the refusal JSON, or None when the command may run."""
    stripped = cmd.strip()
    if not re.match(r"^gh\s+api\b", stripped):
        return None
    try:
        toks = normalise(shlex.split(stripped))
    except ValueError:
        return deny("the command cannot be parsed.", FIX)
    if any(t.startswith("-") and not t.startswith("--") and len(t) > 2 for t in gh_api_words(stripped)):
        return deny("a combined short flag (such as -if) cannot be checked; give each flag on its own.", FIX)
    write = any(t in ("-X", "--method") or t.startswith("--method=") or (t.startswith("-X") and len(t) > 2) for t in toks[2:]) \
        or any(t in FIELD_FLAGS or t in ("--input",) for t in toks[2:])
    if not write:
        return None   # a read
    if COMPOUND.search(stripped):
        return deny("a `gh api` write must be one plain command (no ; && || | ` $( > < or newline).", FIX)
    if len(toks) < 5 or toks[2:4] != ["-X", "POST"]:
        return deny("only `gh api -X POST <path> ...` is allowed for a write (no --method, PUT, PATCH, DELETE).", FIX)
    path = toks[4]
    kind = "pulls" if PULLS.match(path) else "comments" if COMMENTS.match(path) else \
        "dispatch" if DISPATCH.match(path) else None
    if kind is None:
        return deny("`%s` is not one of the allowed paths (%spulls, %sissues/<n>/comments, "
                    "%sactions/workflows/<staging proof>/dispatches)." % (path, REPO, REPO, REPO), FIX)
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
    if kind == "dispatch":
        return dispatch_verdict(DISPATCH.match(path).group(1), fields)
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


DFIX = ("a lane dispatches only staging-wall-user.yml, load-sec3.yml or zap-baseline.yml, from main, dry run first: "
        "`gh api -X POST repos/expat-ready/xpatready/actions/workflows/<file>/dispatches -f ref=main -F "
        "'inputs[dry_run]=true'`; a real run after a green dry run on main's SHA; never production, never another workflow.")


READ_BUDGET = 6.0   # seconds for all of C's reads together: well under the hook's 10 s timeout (review Important 2)
TEST_STATE = {"on": False}   # LRG_STATE is read only under --check (review Nit 7)


def gh_read(args, deadline):
    import subprocess
    import time
    left = deadline - time.monotonic()
    if left <= 0.2:
        raise RuntimeError("GitHub reads took longer than %.0f s" % READ_BUDGET)
    r = subprocess.run(["gh", "api"] + args, capture_output=True, text=True, timeout=left)
    if r.returncode != 0:
        raise RuntimeError((r.stderr or r.stdout).strip()[:120] or "gh api exit %d" % r.returncode)
    return r.stdout


def staging_state(workflows):
    """-> {"main_sha", "open": {wf: n}, "green_dry": {wf: [sha]}} from LRG_STATE (tests) or GitHub (reads only)."""
    import time
    deadline = time.monotonic() + READ_BUDGET
    f = os.environ.get("LRG_STATE") if TEST_STATE["on"] else None
    if f:
        with open(f, encoding="utf-8") as fh:
            return json.load(fh)
    st = {"main_sha": gh_read([REPO + "commits/main", "--jq", ".sha"], deadline).strip(), "open": {}, "green_dry": {}}
    for wf in workflows:
        runs = json.loads(gh_read([REPO + "actions/workflows/%s/runs?per_page=50" % wf], deadline))["workflow_runs"]
        st["open"][wf], st["green_dry"][wf] = runs_summary(runs)
    return st


def runs_summary(runs):
    """-> (runs not completed, sorted SHAs of green dry runs dispatched from main) for one workflow's runs list."""
    open_n = sum(1 for r in runs if r.get("status") != "completed")
    green = sorted({r.get("head_sha") for r in runs
                    if r.get("event") == "workflow_dispatch" and r.get("status") == "completed"
                    and r.get("conclusion") == "success" and r.get("head_branch") == "main"
                    and DRY_TITLE.search(r.get("display_title") or "")})
    return open_n, green


def dispatch_verdict(wf, fields):
    if wf not in STAGING_WORKFLOWS:
        return deny("`%s` is not one of the three staging proof workflows (exact file name)." % wf, DFIX)
    if fields.get("ref", ("", ""))[1] != "main":
        return deny("a staging proof is dispatched from ref main only.", DFIX)
    inputs = {}
    for k, (_, v) in fields.items():
        if k == "ref":
            continue
        m = re.match(r"^inputs\[([a-z_]+)\]$", k)
        if not m:
            return deny("field `%s` is not allowed for a dispatch (only ref and inputs[...])." % k, DFIX)
        inputs[m.group(1)] = v
    for k, v in inputs.items():
        if PROD.search(k) or PROD.search(v):
            return deny("input `%s=%s` names production: staging only, never production." % (k, v), DFIX)
    extra = sorted(set(inputs) - STAGING_WORKFLOWS[wf])
    if extra:
        return deny("input(s) %s not allowed for %s." % (", ".join(extra), wf), DFIX)
    if "firms_today" in inputs and not re.match(r"^[1-9][0-9]{0,2}$", inputs["firms_today"]):
        return deny("firms_today must be a whole number 1-999.", DFIX)
    dry = inputs.get("dry_run")
    if dry not in ("true", "false"):
        return deny("inputs[dry_run] must be given, true or false (the first dispatch is a dry run).", DFIX)
    try:
        st = staging_state([wf] + ([NEVER_TOGETHER[wf]] if wf in NEVER_TOGETHER else []))
    except Exception as e:  # fail closed
        return deny("GitHub's state cannot be read (%s), so the dispatch is refused." % e, DFIX)
    other = NEVER_TOGETHER.get(wf)
    if other and (st.get("open") or {}).get(other, 0):
        return deny("%s has a run not completed: load-sec3 and zap-baseline never run together (Lead 11)." % other,
                    "wait until that run completes, then dispatch again.")
    if dry == "false":
        sha = st.get("main_sha") or ""
        if not sha or sha not in (st.get("green_dry") or {}).get(wf, []):
            return deny("a real run of %s needs a green dry run of it on main's current SHA %s first." % (wf, sha[:10]),
                        "dispatch it with inputs[dry_run]=true, wait for it to pass, then the real run.")
    return None


def main(argv):
    if len(argv) >= 2 and argv[1] == "--hook":
        try:
            ev = json.load(sys.stdin)
        except ValueError:
            return 0
        cmd = ((ev or {}).get("tool_input") or {}).get("command") or ""
        try:
            v = verdict(cmd, (ev or {}).get("cwd") or os.getcwd())
        except Exception as e:  # a crash must not let a write through (a non-2 exit does not block)
            v = None if not re.match(r"^\s*gh\s+api\b", cmd) else deny("the guard failed (%s)." % type(e).__name__, FIX)
        if v:
            print(json.dumps(v))
        return 0
    if len(argv) >= 3 and argv[1] == "--check":
        TEST_STATE["on"] = True
        v = verdict(argv[2], argv[3] if len(argv) > 3 else ".")
        print("DENY " + v["hookSpecificOutput"]["permissionDecisionReason"] if v else "ALLOW")
        return 0
    if len(argv) >= 3 and argv[1] == "--runs":
        with open(argv[2], encoding="utf-8") as fh:
            print(json.dumps(runs_summary(json.load(fh)["workflow_runs"])))
        return 0
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
