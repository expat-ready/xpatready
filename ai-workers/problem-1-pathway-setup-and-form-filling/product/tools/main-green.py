#!/usr/bin/env python3
"""MAIN-GREEN-3 (P-1099, P-214): main's reds stop blocking PRs that did not cause them, without weakening any test.

One tool, four uses (stdlib only, reads files, no network, US$0):
  verdict   pr-suites.yml's job "pr-suites" on a PR (never on a push to main): each suite red on the PR is judged
            1. never relaxed: a suite of risk-suites.tsv (walls and permissions, two-step sign-in, migrations and schema,
               money), or ANY red when the PR changes a path on a risk-suites.tsv line: blocks;
            2. quarantined: on pr-suites-quarantine.txt (main's copy) and not expired: shown, does not block; expired: blocks;
            3. baseline: the newest of main's finished pr-suites push runs that ran the suite (its rows artifacts):
               red there too -> "red on main too", does not block; green there, or never ran there -> blocks (a new red).
            A part whose set-up failed, a part the plan dealt that left no rows (--expect), or a row that is no suite (the script's own FAIL lines) blocks.
            Exit 0 green, 1 red, 2 could not judge (red too: fails closed).
  quarantine  one line per entry of the list (the Enforcer prints them); with --old (main's copy), an entry the PR adds or
            changes must expire within 24 h of now. Exit = number of bad entries.
  revert-plan  revert-first (main-revert.yml): the suites red on a push run of main that were green (or never ran) in
            main's runs before it, and the one merge in the run's range whose own pick holds one of them. Prints
            revert=<sha> or revert= and why=<text>. Exit 0.
  --self-test  every rule above on made-up rows. Test: bash product/tools/check-main-green.sh

Rows: a folder per part (pr-suites-rows-<i>), each with status.txt ("setup=<outcome> suites=<outcome>") and suites.md
(run-suites.sh's table). Baseline: a folder per run, named so that sorting puts the newest last (<created_at>_<run id>).
Quarantine line: <suite>|<owner row>|<expires, UTC, yyyy-mm-ddThh:mmZ>|<reviewer>|<reason>.
"""
import argparse, os, re, sys, tempfile
from datetime import datetime, timedelta, timezone

SUITE = re.compile(r"^check_[A-Za-z0-9_.-]+\.(ts|cjs)$")
RED = {"FAIL", "failed twice"}
GREEN = {"PASS", "passed on retry"}
MAX_Q = timedelta(hours=24)


def utc(s):
    try:
        d = datetime.fromisoformat(str(s).strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else None


def rows_of(md):
    """{suite: status} from run-suites.sh's table (| suite | status | time | last line |)."""
    out = {}
    for line in md.splitlines():
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) >= 2 and line.startswith("|") and c[0] not in ("Suite", "---", "") and not c[0].startswith("-"):
            out[c[0]] = c[1]
    return out


def read_parts(d):
    """[(part, setup, suites, {suite: status} or None)] for a run's rows folder."""
    parts = []
    if os.path.exists(os.path.join(d, "status.txt")):   # one part downloaded straight into the folder
        d, only = os.path.dirname(d.rstrip("/")), os.path.basename(d.rstrip("/"))
    else:
        only = None
    for name in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if only and name != only:
            continue
        p = os.path.join(d, name)
        if not os.path.isdir(p):
            continue
        st = open(os.path.join(p, "status.txt"), encoding="utf-8").read() if os.path.exists(os.path.join(p, "status.txt")) else ""
        setup = (re.search(r"setup=(\S+)", st) or [None, "unknown"])[1]
        suites = (re.search(r"suites=(\S+)", st) or [None, "unknown"])[1]
        md = os.path.join(p, "suites.md")
        parts.append((name, setup, suites, rows_of(open(md, encoding="utf-8").read()) if os.path.exists(md) else None))
    return parts


def baseline(d):
    """{suite: (status, run)}: each suite's row in the newest run that ran it (green or red), runs sorted by folder name."""
    seen = {}
    for run in sorted(os.listdir(d)) if d and os.path.isdir(d) else []:
        for _, _, _, rows in read_parts(os.path.join(d, run)):
            for s, st in (rows or {}).items():
                if st in RED or st in GREEN:
                    seen[s] = (st, run)
    return seen


def risk(path):
    """[(class, regex, {suites})] from risk-suites.tsv (its own format; risk-suites.py --check proves the file)."""
    out = []
    for raw in open(path, encoding="utf-8"):
        line = raw.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        c = line.split("\t")
        if len(c) not in (3, 4):
            raise ValueError("risk-suites.tsv: a line is not <class>\\t<regex>\\t<suites>[\\tfull]")
        out.append((c[0], re.compile(c[1], re.I), set(c[2].split())))
    if not out:
        raise ValueError("risk-suites.tsv: no line")
    return out


def quarantine(path):
    """(entries {suite: dict}, errors [text]). A missing file is an empty list."""
    ents, errs = {}, []
    if not path or not os.path.exists(path):
        return ents, errs
    for n, raw in enumerate(open(path, encoding="utf-8"), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        c = [x.strip() for x in line.split("|", 4)]
        if len(c) != 5:
            errs.append("line %d: not <suite>|<owner row>|<expires>|<reviewer>|<reason>" % n); continue
        s, row, exp, rev, why = c
        e = utc(exp)
        if not SUITE.match(s) or not re.match(r"^[A-Za-z0-9][A-Za-z0-9._-]*$", row) or e is None or not rev or not why:
            errs.append("line %d (%s): a bad suite, owner row, expiry (UTC, e.g. 2026-12-19T03:30Z), reviewer or reason" % (n, s)); continue
        ents[s] = {"suite": s, "row": row, "expires": e, "reviewer": rev, "reason": why, "line": line}
    return ents, errs


def judge(parts, base, q, qerrs, rk, changed, now, expect=None):
    """(blocks, lines): the verdict on a PR's parts. expect: the plan's part numbers; each one with no rows blocks."""
    lines, blocks = [], 0
    have = {n.rsplit("-", 1)[-1] for n, _, _, _ in parts}
    for i in sorted(set(expect or []) - have, key=lambda x: int(x) if x.isdigit() else 0):
        blocks += 1; lines.append(f"BLOCK  part {i}: the plan dealt it, but it left no rows (lost runner or upload): fails closed")
    hot = sorted({f"{cls} ({f})" for f in changed for cls, rx, _ in rk if rx.search(f)})
    never = {s: cls for cls, _, ss in rk for s in ss}
    if hot:
        lines.append("never relaxed: the PR changes a risk path: " + ", ".join(hot[:5]) + ": every red blocks")
    for e in qerrs:
        lines.append("quarantine list: " + e + " (that line counts for nothing)")
    if not parts:
        return 1, lines + ["BLOCK  no part left rows: nothing to judge (fails closed)"]
    for name, setup, suites, rows in parts:
        if setup != "success":
            blocks += 1; lines.append(f"BLOCK  {name}: set-up {setup}: no suite verdict (fails closed)"); continue
        if rows is None:
            blocks += 1; lines.append(f"BLOCK  {name}: no suites table (fails closed)"); continue
        reds = {s: st for s, st in rows.items() if st in RED}
        if suites != "success" and not reds:
            blocks += 1; lines.append(f"BLOCK  {name}: suites {suites} with no red suite row (fails closed)"); continue
        for s in sorted(reds):
            if not SUITE.match(s):
                blocks += 1; lines.append(f"BLOCK  {s}: {name}'s own fault line, not a suite"); continue
            if s in never or hot:
                blocks += 1; lines.append(f"BLOCK  {s}: red; never relaxed ({never.get(s) or 'risk path changed'})"); continue
            if s in q:
                e = q[s]
                if now < e["expires"]:
                    lines.append(f"quarantined  {s}: red, quarantined until {e['expires']:%Y-%m-%dT%H:%MZ} (owner {e['row']}, reviewer {e['reviewer']}: {e['reason']}): does not block"); continue
                blocks += 1; lines.append(f"BLOCK  {s}: red; its quarantine expired {e['expires']:%Y-%m-%dT%H:%MZ} (owner {e['row']}): blocks again"); continue
            b = base.get(s)
            if b and b[0] in RED:
                lines.append(f"red on main too  {s}: red here and in main's run {b[1]}: does not block"); continue
            blocks += 1
            lines.append(f"BLOCK  {s}: red here, " + (f"green in main's run {b[1]}: a new red" if b else "not run in main's recent runs: no baseline, a new red"))
    return blocks, lines


def q_lines(q, errs, now, old=None):
    """(bad, lines): one line per entry; with old (main's entries), an added or changed one must expire within 24 h."""
    bad, out = len(errs), ["quarantine unreadable line: " + e for e in errs]
    for s in sorted(q):
        e = q[s]; left = (e["expires"] - now).total_seconds() / 3600
        state = f"expires in {left:.1f} h" if left > 0 else f"EXPIRED {-left:.1f} h ago: blocks again"
        if old is not None and (s not in old or old[s]["line"] != e["line"]) and e["expires"] - now > MAX_Q:
            bad += 1; state += f": REFUSED, a new or changed entry may last at most 24 h (expiry by {now + MAX_Q:%Y-%m-%dT%H:%MZ})"
        out.append(f"quarantine {s}: owner {e['row']}, reviewer {e['reviewer']}, {state}: {e['reason']}")
    if not q and not errs:
        out.append("quarantine: no entry")
    return bad, out


def revert_plan(parts, base, cands):
    """(sha, why): the one merge to revert. cands: [(sha, {suites its own change picks})], newest first."""
    red = sorted({s for _, _, _, rows in parts for s, st in (rows or {}).items() if st in RED and SUITE.match(s)})
    new = [s for s in red if not (base.get(s) and base[s][0] in RED)]
    if not red:
        return "", "no red suite row in the run (a set-up or script fault): re-run it, nothing to revert"
    if not new:
        return "", "every red suite was red on main before (%s): an earlier merge broke it, nothing new to revert" % " ".join(red[:5])
    hit = [(c, sorted(set(ss) & set(new))) for c, ss in cands if set(ss) & set(new)]
    if len(hit) == 1:
        return hit[0][0], "new reds %s; the one merge in range whose change picks them" % " ".join(hit[0][1][:5])
    if not hit:
        return "", "new reds %s, but no merge in range picks them (flaky or outside the pick): the Lead decides" % " ".join(new[:5])
    return "", "new reds %s picked by %d merges (%s): the Lead decides" % (" ".join(new[:5]), len(hit), " ".join(c[:12] for c, _ in hit))


def read_cands(path):
    out = []
    for line in open(path, encoding="utf-8"):
        c = line.rstrip("\n").split("\t")
        if c and re.match(r"^[0-9a-f]{40}$", c[0]):
            out.append((c[0], (c[1] if len(c) > 1 else "").split()))
    return out


def self_test():
    T = tempfile.mkdtemp(prefix="mg.")
    now = datetime(2026, 12, 18, 4, 0, tzinfo=timezone.utc)
    bad = []

    def part(root, name, setup, suites, rows):
        p = os.path.join(T, root, name); os.makedirs(p, exist_ok=True)
        open(os.path.join(p, "status.txt"), "w").write(f"setup={setup} suites={suites}\n")
        if rows is not None:
            open(os.path.join(p, "suites.md"), "w").write("| Suite | Result | Time | Last line |\n|---|---|---|---|\n"
                                                         + "".join(f"| {s} | {st} | 1 s | x |\n" for s, st in rows.items()))
        return os.path.join(T, root)

    def ok(name, cond, got=""):
        print(("ok      " if cond else "FAILED  ") + name + ("" if cond else f": {got}"))
        cond or bad.append(name)

    rk_path = os.path.join(T, "risk.tsv")
    open(rk_path, "w").write("# x\nmoney\t/api/src/client-money/\tcheck_money.ts\nmigration\t/prisma/(migrations|schema)/\tcheck_schema.ts\tfull\n")
    rk = risk(rk_path)
    b = part("main/2026-12-18T01:00:00Z_1", "pr-suites-rows-1", "success", "failure",
             {"check_a.ts": "FAIL", "check_b.ts": "PASS", "check_money.ts": "FAIL", "check_q.ts": "PASS", "check_old.ts": "FAIL"})
    part("main/2026-12-18T02:00:00Z_2", "pr-suites-rows-1", "success", "success", {"check_old.ts": "passed on retry"})
    base = baseline(os.path.join(T, "main"))
    ok("baseline: the newest run that ran a suite wins (red then green on retry: green)", base.get("check_old.ts", ("",))[0] == "passed on retry", base)

    def v(rows, changed=(), qtext="", setup="success", suites="failure", expect=("1",)):
        root = f"pr{len(os.listdir(T))}"
        part(root, "pr-suites-rows-1", setup, suites, rows)
        qp = os.path.join(T, root + ".q"); open(qp, "w").write(qtext)
        q, qe = quarantine(qp)
        return judge(read_parts(os.path.join(T, root)), base, q, qe, rk, list(changed), now, expect)

    n, L = v({"check_a.ts": "FAIL", "check_b.ts": "PASS"})
    ok("a main-only red (red on main too) does not block", n == 0 and any(l.startswith("red on main too  check_a.ts") for l in L), L)
    n, L = v({"check_b.ts": "failed twice"})
    ok("a new red (green on main) blocks", n == 1 and any("check_b.ts: red here, green in main's run" in l for l in L), L)
    n, L = v({"check_new.ts": "FAIL"})
    ok("a red with no baseline blocks (fails closed)", n == 1 and any("no baseline" in l for l in L), L)
    n, L = v({"check_money.ts": "FAIL"})
    ok("a never-relaxed suite red on main still blocks", n == 1 and any("check_money.ts: red; never relaxed (money)" in l for l in L), L)
    n, L = v({"check_a.ts": "FAIL"}, changed=["x/prisma/schema/a.prisma"])
    ok("a PR on a risk path: a red on main too still blocks", n == 1 and any("never relaxed (risk path changed)" in l for l in L), L)
    n, L = v({"check_q.ts": "FAIL"}, qtext="check_q.ts|ROW-1|2026-12-18T20:00Z|reviewer-agent|flaky wait\n")
    ok("a quarantined red before its expiry: shown, does not block", n == 0 and any(l.startswith("quarantined  check_q.ts") for l in L), L)
    n, L = v({"check_q.ts": "FAIL"}, qtext="check_q.ts|ROW-1|2026-12-18T03:59Z|reviewer-agent|flaky wait\n")
    ok("an expired quarantine blocks", n == 1 and any("quarantine expired" in l for l in L), L)
    n, L = v({"check_money.ts": "FAIL"}, qtext="check_money.ts|ROW-1|2026-12-18T20:00Z|reviewer-agent|x\n")
    ok("a never-relaxed suite cannot be quarantined", n == 1, L)
    n, L = v({"check_q.ts": "FAIL"}, qtext="check_q.ts|ROW-1|tomorrow|reviewer-agent|x\n")
    ok("a malformed quarantine line counts for nothing (the red blocks)", n == 1 and any("quarantine list: line 1" in l for l in L), L)
    n, L = v({}, setup="failure", suites="skipped")
    ok("a part whose set-up failed blocks", n == 1, L)
    n, L = v({"(none)": "FAIL"})
    ok("the script's own FAIL row blocks", n == 1, L)
    n, L = v({"check_b.ts": "PASS"}, suites="failure")
    ok("suites failed with no red row blocks", n == 1, L)
    n, L = v({"check_a.ts": "FAIL"}, expect=("1", "2"))
    ok("a part the plan dealt that left no rows blocks (red on main too elsewhere)", n == 1 and any("part 2: the plan dealt it" in l for l in L), L)

    qp = os.path.join(T, "q.txt")
    open(qp, "w").write("check_q.ts|ROW-1|2026-12-18T20:00Z|reviewer-agent|flaky wait\ncheck_z.ts|ROW-2|2026-12-18T03:00Z|lead|y\n")
    q, qe = quarantine(qp)
    nb, L = q_lines(q, qe, now)
    ok("the Enforcer's lines: one per entry, the expired one says it blocks", nb == 0 and len(L) == 2 and "EXPIRED" in L[1] and "expires in 16.0 h" in L[0], L)
    open(qp, "w").write("check_q.ts|ROW-1|2026-12-19T05:00Z|reviewer-agent|flaky wait\n")
    q, qe = quarantine(qp)
    nb, L = q_lines(q, qe, now, old={})
    ok("a new entry over 24 h is refused", nb == 1 and "REFUSED" in L[0], L)
    nb, L = q_lines(q, qe, now, old=dict(q))
    ok("an unchanged entry is not judged for length again", nb == 0, L)

    cands = [("c" * 40, ["check_b.ts", "check_x.ts"]), ("d" * 40, ["check_y.ts"])]
    r = part("red", "pr-suites-rows-1", "success", "failure", {"check_b.ts": "FAIL", "check_a.ts": "FAIL"})
    sha, why = revert_plan(read_parts(r), base, cands)
    ok("revert-plan: the one merge that picks the new red is reverted", sha == "c" * 40, why)
    r = part("red2", "pr-suites-rows-1", "success", "failure", {"check_a.ts": "FAIL"})
    sha, why = revert_plan(read_parts(r), base, cands)
    ok("revert-plan: a red already on main reverts nothing", sha == "" and "red on main before" in why, why)
    sha, why = revert_plan(read_parts(os.path.join(T, "red")), base, cands + [("e" * 40, ["check_b.ts"])])
    ok("revert-plan: two merges pick it: none reverted, the Lead decides", sha == "" and "2 merges" in why, why)
    print(f"{'FAILED' if bad else 'ok'}: main-green self-test, {len(bad)} failed")
    return 1 if bad else 0


def main(argv):
    if argv[1:] == ["--self-test"]:
        return self_test()
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["verdict", "quarantine", "revert-plan"])
    ap.add_argument("--rows"); ap.add_argument("--baseline"); ap.add_argument("--quarantine"); ap.add_argument("--old")
    ap.add_argument("--risk"); ap.add_argument("--changed"); ap.add_argument("--candidates"); ap.add_argument("--now")
    ap.add_argument("--expect", help="the plan's shards, e.g. [1,2,3]: each part with no rows blocks")
    a = ap.parse_args(argv[1:])
    now = utc(a.now) if a.now else datetime.now(timezone.utc)
    if now is None:
        print("main-green: --now is not an ISO time with a zone"); return 2
    try:
        if a.cmd == "quarantine":
            q, e = quarantine(a.quarantine)
            old = quarantine(a.old)[0] if a.old is not None else None
            nb, L = q_lines(q, e, now, old)
            print("\n".join(L)); return min(nb, 100)
        parts = read_parts(a.rows)
        base = baseline(a.baseline)
        if a.cmd == "revert-plan":
            sha, why = revert_plan(parts, base, read_cands(a.candidates))
            print(f"revert={sha}\nwhy={why}"); return 0
        q, qe = quarantine(a.quarantine)
        changed = [l.strip() for l in open(a.changed, encoding="utf-8")] if a.changed else []
        expect = re.findall(r"\d+", a.expect) if a.expect is not None else None
        if a.expect is not None and not expect:
            raise ValueError("--expect names no part")
        n, L = judge(parts, base, q, qe, risk(a.risk), [c for c in changed if c], now, expect)
    except (OSError, ValueError) as e:
        print(f"main-green: could not judge ({e}): fails closed"); return 2
    print("\n".join(L))
    print(f"main-green: {n} blocking" + ("" if n else ": green (every red is red on main too or quarantined)"))
    return 1 if n else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
