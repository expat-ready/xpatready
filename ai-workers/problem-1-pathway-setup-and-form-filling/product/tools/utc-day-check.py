#!/usr/bin/env python3
""""Today" is not the UTC day (LR-138's second instance; Lead 15, 29 Nov). Reviewers found it on 5 PRs (screens/CS-D7,
FO-7t-3, PF-15, R1.79-part1, r1-96-p2): a calendar day made by cutting an ISO timestamp, `new Date().toISOString()
.slice(0, 10)`, is the UTC date, so from the evening on (Toronto, Vancouver) "today" is already tomorrow (P-607: the
firm's day, from the clock port). The code already has the right helper: `localDate(zone, clock.now())`
(api/src/platform/calendar/working-days.ts), with the firm's zone as `deadlineDay` (api/src/case-stages.ts) reads it.

A line a PR ADDS to app code (prototype/studio/{api/src,web/src,engine,prisma,contracts,ports,samples,packages}) that
cuts an ISO timestamp to a date fails, unless the same line says why the UTC date is meant:
    toISOString().slice(0, 10) / .substring(0, 10) / .substr(0, 10) / .split("T")[0], and the same after toJSON()
    ... // utc-day: <why the UTC date is right here>      (a file name, a UTC-stamped record, a SQL day in UTC)
Only added lines are read (88 such lines were on main on 29 Nov, many correct), so nothing old turns red.
Also read (review I1 on #4229): an added line calling one of main's nine UTC-day helpers (dayOf, day, isoDay; each
cuts internally) on the clock, on `now` or on `new Date()`: `dayOf(clock.now())` is the same UTC "today".
Known limits (not seen): a day cut in SQL (`at time zone 'UTC'`, R1.79-part1's form; .sql is not read), an ISO string
held in a variable and sliced later (`createdAt.slice(0, 10)`), days built with getUTC* or Date.UTC, a cut split
across lines or with a computed length, a helper under another name. toLocaleDateString without a timeZone is another
bug (the browser's zone, not UTC).
   python3 product/tools/utc-day-check.py <base>[..<head>]     the PR's diff (ci: "${RANGE%%..*}")
   python3 product/tools/utc-day-check.py --self-test          planted diffs; exit 0 when each is judged right
Exit 0 ok, 1 a new UTC day, 2 when the diff cannot be read (said, never "ok"). US$0, no network."""
import re, subprocess, sys

APP = re.compile(r"^ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/(api/src|web/src|engine|prisma|contracts|ports|samples|packages)/.*\.(ts|tsx|js|mjs|cjs)$")
CUT = re.compile(r"\.to(?:ISOString|JSON)\(\s*\)\s*\.\s*(?:(?:slice|substring|substr)\(\s*0\s*,\s*10\s*\)|split\(\s*[\"'`]T[\"'`]\s*\)\s*\[\s*0\s*\])")
# Review I1 on #4229: two of the five findings (FO-7t-3, r1-96-p2) came from a helper that cuts internally, called on the
# clock: `dayOf(clock.now())`. Main has nine such helpers (dayOf, day, isoDay, each `d.toISOString().slice(0, 10)`).
# An added line calling one of them on the clock, on `now` or on `new Date()` is the same UTC "today".
# The call must close right after its one argument: a dayOf(at, zone) that takes a zone is the right kind (web calendar).
HELPER = re.compile(r"\b(?:dayOf|isoDay|day)\(\s*(?:(?:this\.)?(?:\w+\.)?clock\.now\(\s*\)|(?:[\w.]+\.)?now\(\s*\)|now|new Date\(\s*\))\s*\)")
WHY = re.compile(r"utc-day:\s*\S+(\s+\S+){1,}", re.I)
HELP = ("the firm's day comes from the clock port in the firm's zone: localDate(zone, clock.now()) "
        "(api/src/platform/calendar/working-days.ts; deadlineDay in api/src/case-stages.ts reads the zone). "
        "If the UTC date is meant (a file name, a UTC-stamped record), say so on the line: // utc-day: <why>")


def judge(diff):
    """[(file, line number, text)] of added app-code lines that cut a timestamp to a day with no utc-day reason."""
    bad, path, n, header = [], None, 0, False
    for l in diff.splitlines():
        if l.startswith("diff --git "):
            header, path = True, None; continue
        if header and l.startswith("+++ "):   # a "+++" line is the file header only before the first hunk (review N2)
            p = l[4:].strip()
            path = p[2:] if p.startswith("b/") else (None if p == "/dev/null" else p)
            continue
        if header and not l.startswith("@@"):
            continue
        m = re.match(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@", l)
        if m:
            n, header = int(m.group(1)), False; continue
        if l.startswith("+"):
            if path and APP.match(path) and (CUT.search(l) or HELPER.search(l)) and not WHY.search(l):
                bad.append((path, n, l[1:].strip()))
            n += 1
        elif l.startswith(" "):
            n += 1
    return bad


def self_test():
    A = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/x.ts"
    def d(path, *added):
        return f"diff --git a/{path} b/{path}\n--- a/{path}\n+++ b/{path}\n@@ -1,0 +5,{len(added)} @@\n" + "".join(f"+{a}\n" for a in added)
    cases = [
        ("an added toISOString().slice(0, 10) in app code fails", len(judge(d(A, "const today = new Date().toISOString().slice(0, 10);"))) == 1),
        ("the line number is the new file's", judge(d(A, "const today = new Date().toISOString().slice(0,10);"))[0][1] == 5),
        ("split('T')[0] and substring(0, 10) and toJSON() fail too", len(judge(d(A, "a = d.toISOString().split('T')[0];", "b = d.toISOString().substring(0, 10);", "c = d.toJSON().slice(0, 10);"))) == 3),
        ("a line with a utc-day reason passes", judge(d(A, "const name = `report-${now.toISOString().slice(0, 10)}.csv`; // utc-day: a file name, UTC on purpose")) == []),
        ("a bare utc-day marker with no reason does not pass", len(judge(d(A, "x = d.toISOString().slice(0, 10); // utc-day:"))) == 1),
        ("the right helper passes", judge(d(A, "const today = localDate(cal.zone, clock.now());")) == []),
        ("a full timestamp (no cut) passes", judge(d(A, "const at = new Date().toISOString();", "y = d.toISOString().slice(0, 19);")) == []),
        ("a test file is not app code", judge(d("ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_x.ts", "t = new Date().toISOString().slice(0, 10);")) == []),
        ("a removed or unchanged line is not read", judge(f"+++ b/{A}\n@@ -1,2 +1,1 @@\n-x = d.toISOString().slice(0, 10);\n y = d.toISOString().slice(0, 10);\n") == []),
        ("a helper that cuts internally, called on the clock, fails (dayOf(clock.now()), day(now), isoDay(new Date()))", len(judge(d(A, "const today = dayOf(this.clock.now());", "const t = day(now);", "x = isoDay(new Date());"))) == 3),
        ("the same helper on a stored date passes (not today)", judge(d(A, "const due = dayOf(row.dueAt);")) == []),
        ("a day helper that takes a zone passes (dayOf(Date.now(), zone))", judge(d(A, "const today = dayOf(Date.now(), zoneSeen);")) == []),
        ("a one-word utc-day reason does not pass", len(judge(d(A, "x = d.toISOString().slice(0, 10); // utc-day: x"))) == 1),
        ("toISOString( ) with a space inside is caught", len(judge(d(A, "x = d.toISOString( ).slice(0, 10);"))) == 1),
        ("a '+++' line inside a hunk is content, not a file header", len(judge(d(A, "y = 1;") + "+++ x = d.toISOString().slice(0, 10);\n")) == 1),
        ("an unreadable diff fails closed (exit 2)", main(["refs/heads/lr138-no-such-ref-for-the-self-test"]) == 2),
        ("an empty base is refused (exit 2)", main([""]) == 2),
        ("a web tsx file is app code", len(judge(d(A.replace("api/src/x.ts", "web/src/pages/a.tsx"), "const t = new Date().toISOString().slice(0, 10);"))) == 1),
    ]
    bad = 0
    for name, ok in cases:
        print(("ok    " if ok else "FAIL  ") + name); bad += not ok
    print(f"FAIL  {bad} self-test case(s)" if bad else f"PASS  utc-day-check self-test, {len(cases)} cases")
    return 1 if bad else 0


def main(argv):
    if argv[:1] == ["--self-test"]:
        return self_test()
    if len(argv) != 1 or not argv[0].strip() or argv[0].startswith(".."):
        print("usage: utc-day-check.py <base>[..<head>] | --self-test (an empty base reads nothing: refused, review N2)"); return 2
    rng = argv[0] if ".." in argv[0] else f"{argv[0]}..HEAD"
    try:
        diff = subprocess.run(["git", "-c", "diff.noprefix=false", "-c", "diff.mnemonicPrefix=false", "diff", "--no-color", "--unified=0", "--src-prefix=a/", "--dst-prefix=b/", rng, "--"], capture_output=True, text=True, check=True).stdout
    except Exception as e:
        print(f"::error title=UTC day (LR-138)::the diff {rng} could not be read ({type(e).__name__}), so nothing was checked (fail closed)"); return 2
    bad = judge(diff)
    for f, n, text in bad:
        print(f"::error file={f},line={n},title=\"today\" is not the UTC day (LR-138)::{text[:160]} | {HELP}")
    if bad:
        print(f"UTC DAY (LR-138): {len(bad)} added line(s) cut a timestamp to a calendar day. {HELP}"); return 1
    print(f"ok    utc-day: no added app-code line cuts a timestamp to a day ({rng})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
