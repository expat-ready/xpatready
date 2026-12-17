#!/usr/bin/env python3
"""UI-BAR-ENFORCE item 4 (R1.80; founder via desk 3, 17 Dec 08:56 IST: "make sure all agents are aware … enforced in
upcoming sessions … don't silently drop"). A lane brief for a screens or UI row must cite the UI bar, so no session
starts a look or copy change without it: product/EXPERIENCE.md, design/TEAM-PATTERNS.md,
design/production-look-patterns-2026-12.md, P-993 (in-app links open in the same tab) and P-1052 (the founder's look-OK:
a screens row that changes the look reaches Ready only with a founder look-OK line on the PR naming before and after
pictures; several screens may share one line). Reads the brief on stdin; exit 0 when it passes; exit 1 with one line
"UI BRIEF REFUSED: ..." naming what is missing and why. Run by lane-preflight.sh --hook beside focus-check.py, on the
same path (no hook or settings change, P-387). Test: check-ui-brief.sh.

A brief is for a screens or UI row when any holds:
  * it says "/next screens", or its "/next <area> <ROW>" or "Row <ROW>" row is a UI- row or has the screens area in
    BACKLOG*.md (first cell the row, second its area);
  * it names a file a person sees: a .tsx, .jsx or .css path under web/src, or the token file (tokens.tokens.json).
Not a builder brief, so it passes untouched: /qa or /lead as a command, "qa <mode>", "Records only", "You are … Lead",
the strategy desk (the same NOT_BUILDER pattern as focus-check.py; check-ui-brief.sh fails if the two differ).
A UI- row whose BACKLOG area is tooling, pipeline, records, qa or Lead is not a screens row (UI-FAST-LANE is CI work).
  python3 -I product/tools/ui-brief-check.py < brief.txt       UI_BRIEF_BACKLOG_DIR: another BACKLOG folder (tests)
"""
import glob, os, re, sys

PH = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKLOG_DIR = os.environ.get("UI_BRIEF_BACKLOG_DIR") or PH
ROW = r"(?:[A-Z]{1,6}(?:-[0-9A-Za-z]+)+|B[0-9]+[a-z]?)"
OWN = re.compile(r"(?:/next [a-z]+|(?<![A-Za-z])Row:?) +(" + ROW + r")(?![0-9A-Za-z-])")
SEEN_FILE = re.compile(r"web/src/\S*\.(?:tsx|jsx|css)\b|tokens\.tokens\.json\b")
NOT_BUILDER = re.compile(r"(?:^[\s>*`-]*|[Rr]un\s+`?)/(?:qa|lead)(?![A-Za-z0-9-])|^[\s>*`-]*(?:(?:[Rr]un\s+)?qa (?:after-merge|milestone|capability|explore|with-me)\b"
                         r"|[Rr]ecords only\b|[Yy]ou are (?:the |a |now )?(?:[A-Za-z]+ )?(?:tech )?[Ll]ead\b)|strategy[- ]desk", re.M)
# The bar a UI brief cites: (what to find, how to name it in the refusal).
BAR = [
    (re.compile(r"EXPERIENCE\.md"), "EXPERIENCE.md (the experience bar)"),
    (re.compile(r"TEAM-PATTERNS\.md"), "design/TEAM-PATTERNS.md (the team's patterns)"),
    (re.compile(r"production-look-patterns-2026-12\.md"), "design/production-look-patterns-2026-12.md (the production look)"),
    (re.compile(r"(?<![0-9A-Za-z-])P-993(?![0-9])"), "P-993 (in-app links open in the same tab; a new tab only with its // new-tab: reason)"),
    (re.compile(r"(?<![0-9A-Za-z-])P-1052(?![0-9])"), "P-1052 (a screens row that changes the look reaches Ready only with the founder's look-OK line "
                                                       "on the PR, naming the before and after pictures)"),
]


def backlog_area():
    area = {}
    for f in sorted(glob.glob(os.path.join(BACKLOG_DIR, "BACKLOG*.md"))):
        for l in open(f, encoding="utf-8").read().split("\n"):
            c = l.split("|")
            if len(c) > 3 and re.fullmatch(ROW, c[1].strip()):
                area.setdefault(c[1].strip(), c[2].strip())
    return area


def why_ui(brief):
    if re.search(r"/next screens\b", brief):
        return "it starts /next screens"
    own = OWN.search(brief)
    if own:
        row = own.group(1)
        a = backlog_area().get(row, "")
        if row.startswith("UI-") and not re.match(r"(?:tooling|pipeline|records|qa|lead|tech lead)\b", a, re.I):
            return f"its row {row} is a UI row"
        if re.match(r"screens\b", a, re.I):
            return f"its row {row} is a screens row in BACKLOG"
    m = SEEN_FILE.search(brief)
    if m:
        return f"it changes {m.group(0)}, which a person sees"
    return None


def main():
    brief = sys.stdin.read().replace("\r", "")
    if NOT_BUILDER.search(brief):
        return 0
    why = why_ui(brief)
    if not why:
        return 0
    missing = [name for rx, name in BAR if not rx.search(brief)]
    if not missing:
        return 0
    print(f"UI BRIEF REFUSED: this brief is for a screens or UI row ({why}) but does not cite {'; '.join(missing)}. "
          "Every UI brief names the bar so no session drops it (founder, 17 Dec; UI-BAR-ENFORCE). Add the missing lines and start again.")
    return 1


sys.exit(main())
