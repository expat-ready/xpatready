#!/usr/bin/env python3
"""One mutation per rule (LR-138's first instance, the tech lead's option 1 on #4198, 29 Nov). The finding reviewers
repeated on 20 PRs: "a rule's test does not fail when the rule is removed" (STANDARDS §7 [M]). A PR that changes app
code names, under its "Done when", the mutation that proves each rule's test: the rule removed, and the test that then
fails, with its exit code, one line per rule:
    Mutation: <the rule removed> -> <the test> fails (exit 1)
A change that adds or alters no rule (a rename, a refactor, copy only) says so, with its reason:
    Mutation: none: <why no rule changed>
App code: prototype/studio/{api/src,web/src,engine,prisma,contracts,ports,samples,packages} (app-code-prs.sh's list plus
ports/, where shared zod rules live). The exit code a Mutation line names is 1 or more.
Read from the "Done when" line to the next heading, bold field, "Duplicate check:" or "Explainer"; HTML comments and
fenced blocks are not read (the template's hints are not evidence). Evidence only: nothing is run here.
   ... | python3 -I product/tools/mutation-check.py --files <file with one changed path per line>   (the body on stdin)
Exit 0 ok or not an app-code PR, 1 missing or malformed, 2 when it cannot read its input (said, never "ok"): fails
closed (LR-043). Test: product/tools/check-pr-rules-closed.sh (7)."""
import argparse, re, sys

# app-code-prs.sh's folders plus ports/ (shared contracts with zod rules, money among them; review N-3 on #4216).
APP = re.compile(r"(^|/)ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/(api/src|web/src|engine|prisma|contracts|ports|samples|packages)/")
DONE = re.compile(r"^[\s>*_#-]*(?:\d+[.)]\s*)?[*_]*done when\b", re.I)
STOP = re.compile(r"^\s*(#|\*\*(?!\s*mutation)|duplicate check:|[*_]*explainer\b)", re.I)
LINE = re.compile(r"^[\s>*_-]*(?:\d+[.)]\s*)?[*_]*mutation[*_]*\s*:[*_]*\s*(.*)$", re.I)
PROOF = re.compile(r"\bfail(s|ed)?\b.*\bexit\s*[1-9]\d*\b", re.I)   # a test that "fails" with exit 0 proves nothing
NONE = re.compile(r"^none\s*[:—–-]\s*(\S+(\s+\S+){2,})", re.I)


def done_section(body):
    """The lines under "Done when" (the Done when line itself included), or None when there is no Done when."""
    body = re.sub(r"<!--.*?(-->|$)", "", body.replace("\r", ""), flags=re.S)
    out, on, fence = None, False, ""
    for l in body.split("\n"):   # one pass: a fenced block is an example, not evidence
        f = re.match(r"\s*(```|~~~)", l)
        if fence or f:
            fence = "" if (fence and f and f.group(1) == fence) else (fence or f.group(1))
            continue
        if not on:
            if DONE.match(l):
                on, out = True, [l.strip()]
            continue
        if STOP.match(l) and not LINE.match(l):
            break
        if l.strip():
            out.append(l.strip())
    return out


def judge(paths, body):
    """(exit code, message)."""
    app = [p for p in paths if APP.search(p)]
    if not app:
        return 0, "ok    mutation: not an app-code PR"
    sec = done_section(body)
    if sec is None:
        return 1, "MUTATION MISSING (LR-138): this PR changes app code and has no \"Done when\"; under it, one line per rule: \"Mutation: <the rule removed> -> <the test> fails (exit N)\""
    lines = [m.group(1).strip() for m in (LINE.match(l) for l in sec) if m]
    if not lines:
        return 1, ("MUTATION MISSING (LR-138): this PR changes app code (" + app[0] + (f" and {len(app) - 1} more" if len(app) > 1 else "")
                   + "); under \"Done when\" name one line per rule: \"Mutation: <the rule removed> -> <the test> fails (exit N)\", "
                   "or \"Mutation: none: <why no rule changed>\" (STANDARDS §7 [M]: a rule's test fails when the rule is removed)")
    bad = [l for l in lines if not (PROOF.search(l) or NONE.match(l))]
    if bad:
        return 1, ("MUTATION INCOMPLETE (LR-138): each Mutation line names the test that fails and its exit code (\"... fails (exit 1)\"), "
                   "or is \"none: <a reason of 3+ words>\"; not so: " + "; ".join(f'"{b[:80]}"' for b in bad))
    n = sum(1 for l in lines if not NONE.match(l))
    return 0, f"ok    mutation: {n} rule mutation(s) named" + (" (none: no rule changed)" if n == 0 else "")


def main():
    a = argparse.ArgumentParser(); a.add_argument("--files", required=True); o = a.parse_args()
    paths = [l.strip() for l in open(o.files, encoding="utf-8") if l.strip()]
    if not paths:
        raise ValueError("the list of changed files is empty")
    code, msg = judge(paths, sys.stdin.read())
    print(msg)
    return code


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:   # fail closed: say why, never "ok"
        print(f"::error title=Mutation (LR-138)::not checked ({type(e).__name__}: {e}), so this step fails (fail closed)")
        sys.exit(2)
