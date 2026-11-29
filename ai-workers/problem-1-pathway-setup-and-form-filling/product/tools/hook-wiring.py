#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2; P-611a): a tool built as a hook is wired, or says why not.
The audit found five hooks built, tested and never wired (ist-time-guard, wip-guard, queued-push-guard, lead-read-guard,
lead-act-check): their tests passed, so nobody saw that they never ran. This check reads the header (first 10 lines) of
every product/tools/*.sh and *.py except the tests (check-*); a header naming a hook event ("PreToolUse hook", "Stop
hook", "Hook (PreToolUse", ...) declares a hook. Each declared hook must be wired: named in .claude/settings.json, or
called by a wired tool in its code, not a comment or docstring (stop-check.sh runs founder-click-guard.sh, and so on,
to any depth). Otherwise it is listed in
hook-unwired.tsv beside this file with the reason and a rule or row ID (wiring needs the founder's OK, P-387). A listed
tool that is now wired, or gone, fails too, so the list stays true.
Exit 0 holds; 1 a problem, each line "Rule P-611a: ... Fix: ..." (LR-051); 2 a file cannot be read (fails closed).
pr-rules runs it on every PR, records-only included. ROOT env overrides the repository root (the test's planted copies).
Usage: python3 -I product/tools/hook-wiring.py [--list]      Test: check-hook-wiring.sh. US$0, no network."""
import glob, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.environ.get("ROOT") or os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
TOOLS = os.path.join(ROOT, "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools")
EVENTS = r"(?:PreToolUse|PostToolUse|SessionStart|StopFailure|UserPromptSubmit|SubagentStop|PreCompact|Notification|Stop)"
DECLARE = re.compile(r"\b" + EVENTS + r"[ -]hook\b|\bHook \(" + EVENTS + r"\b")
RULE_ID = re.compile(r"\b(?:P|LR|OS|A|G)-\d+")


def read(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError as e:
        print(f"Rule P-611a: hook-wiring cannot read {os.path.relpath(path, ROOT)} ({type(e).__name__}), so no hook was "
              "checked (fails closed). Fix: restore the file.")
        sys.exit(2)


def code_only(t):
    """The text without # comments (a whole line, or after a space) and Python docstrings / triple-quoted blocks."""
    t = re.sub(r'(?s)"""(.*?)"""', " ", t)
    return "\n".join(re.sub(r"(^|\s)#.*$", r"\1", l) for l in t.split("\n"))


def main():
    settings = read(os.path.join(ROOT, ".claude/settings.json"))
    tools = sorted(p for p in glob.glob(os.path.join(TOOLS, "*.sh")) + glob.glob(os.path.join(TOOLS, "*.py"))
                   if os.path.basename(p) != "hook-wiring.py")
    if not tools:
        print(f"Rule P-611a: hook-wiring found no tools under {os.path.relpath(TOOLS, ROOT)} (fails closed). Fix: run it from a full checkout.")
        return 2
    text = {os.path.basename(p): read(p) for p in tools}
    # Tests (check-*, test_*, test-*) never declare a hook, but stay callers: stop-check.sh runs check-docs.sh, which runs
    # stays-public.sh (a test file is wired only if a wired tool's code runs it).
    test = lambda n: n.startswith(("check-", "test_", "test-"))
    declared = {n for n, t in text.items() if not test(n) and DECLARE.search("\n".join(t.split("\n")[:10]))}
    code = {n: code_only(t) for n, t in text.items()}
    called = lambda n, body: re.search(r"(?<![\w.-])" + re.escape(n) + r"(?![\w.-])", body)
    wired = {n for n in text if called(n, settings)}
    grew = True
    while grew:   # a tool a wired tool calls runs when it runs; a name only in a comment or docstring is no call
        new = {n for n in text if n not in wired and any(called(n, code[w]) for w in wired if w != n)}
        grew = bool(new); wired |= new
    listed, out = {}, []
    tsv = os.path.join(TOOLS, "hook-unwired.tsv")
    for i, l in enumerate(read(tsv).split("\n"), 1) if os.path.exists(tsv) else []:
        if not l.strip() or l.startswith("#"):
            continue
        f = l.split("\t")
        if len(f) != 2 or not f[1].strip():
            out.append(f"Rule P-611a: hook-unwired.tsv line {i} needs two tab-separated fields (tool, reason). Fix: write \"<tool>\\t<reason with its rule ID>\".")
            continue
        listed[f[0].strip()] = (i, f[1].strip())
    if "--list" in sys.argv:
        for n in sorted(declared):
            print(("wired    " if n in wired else "listed   " if n in listed else "UNWIRED  ") + n)
    for n in sorted(declared - wired - set(listed)):
        out.append(f"Rule P-611a: {n} declares a hook in its header but nothing runs it: not in .claude/settings.json and "
                   "no wired tool calls it (audit 27 Nov, top 15 no. 2). Fix: wire it in .claude/settings.json (the founder's "
                   "OK, P-387), call it from a wired hook, or add it to hook-unwired.tsv with the reason and its rule ID.")
    for n, (i, why) in sorted(listed.items()):
        if n not in text:
            out.append(f"Rule P-611a: hook-unwired.tsv line {i} lists {n}, which is not in product/tools/. Fix: delete the line.")
        elif n in wired:
            out.append(f"Rule P-611a: hook-unwired.tsv line {i} lists {n}, but it is wired now. Fix: delete the line.")
        elif n not in declared:
            out.append(f"Rule P-611a: hook-unwired.tsv line {i} lists {n}, whose header declares no hook. Fix: delete the line.")
        elif not RULE_ID.search(why):
            out.append(f"Rule P-611a: hook-unwired.tsv line {i} gives {n} a reason with no rule or row ID. Fix: name the decision or row (P-, LR-, OS-, A-) that keeps it unwired.")
    for l in out:
        print(l)
    if not out:
        print(f"hook-wiring: {len(declared)} declared hooks, {len(declared & wired)} wired, {len(declared - wired)} listed with a reason")
    return 1 if out else 0


if __name__ == "__main__":
    sys.exit(main())
