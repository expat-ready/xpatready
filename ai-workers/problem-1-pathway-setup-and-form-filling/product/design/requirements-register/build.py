#!/usr/bin/env python3
"""Build the outcome-based requirements register (R1.REQ-REG, P-998).

Reads: triage.csv (the id list only; no team wording is copied (founder, 11 Dec: the repository is public); its built? column is never read), verdicts.py (one verdict per
line), evidence.py (code path and check per capability), qa/CAPABILITIES.md (status and tested-on), runs.tsv (this
lane's check exit codes on MAIN_SHA). Writes register.csv, one <module>.md per module, and the counts block in
README.md between its markers. Run: python3 build.py (from any folder). Exits 1 if a line has no verdict or two, or a delivered line's check is
missing, red or not on RUN_SHA (proof_problems).
"""
import csv, re, sys
from collections import Counter, OrderedDict
from pathlib import Path

HERE = Path(__file__).resolve().parent
P = HERE.parents[1]  # product/
sys.path.insert(0, str(HERE))
import verdicts as V  # noqa: E402
from evidence import EV  # noqa: E402

MAIN_SHA = "bdeedb446c"   # main's head; every check ran on its code (the runner stamped the PR head, which adds records only)
RUN_SHA = "bdeedb446c"
MODULES = OrderedDict([("SA-1B", V.SA1B), ("AG-7", V.AG7), ("AG-9", V.AG9), ("CP-1", V.CP1)])
NAMES = {"SA-1B": "Pathway set-up (content team)", "AG-7": "Case core", "AG-9": "Documents", "CP-1": "Client portal"}
DOCS = {"SA-1B": "SA-01B v2.8 (19 Nov)", "AG-7": "AG-07 v3.16", "AG-9": "AG-09 v2.1 (18 Nov)", "CP-1": "CP-01 v0.16 (18 Nov) §4"}
WORD = {"D": "Delivered", "AI": "Delivered by AI", "BD": "Delivered by design", "C": "Cut"}
PROPOSED = "proposed cut"
HELD = {"C6.6", "R1.5"}   # Partial on the board: tech lead, 11 Dec on #6395


def capabilities():
    st = {}
    words = ("Works", "Partial", "Broken", "Not built", "Not tested", "Built")
    for line in (P / "qa" / "CAPABILITIES.md").read_text().splitlines():
        cells = [c.strip() for c in line.split("|")[1:-1]]
        if not cells or not re.match(r"^(C\d+\.\d+|R1\.\d+)$", cells[0]):
            continue
        for i, c in enumerate(cells[1:], 1):
            if c.startswith(words):
                st[cells[0]] = (c.split(",")[0][:30], cells[i + 1][:20] if i + 1 < len(cells) else "")
                break
    return st


def runs():
    """check -> (exit, result, sha) from runs.tsv; an empty dict when it is missing (then every proof check fails)."""
    out = {}
    f = HERE / "runs.tsv"
    if f.exists():
        for r in csv.DictReader(f.open(), delimiter="\t"):
            out[r["check"]] = (r["exit"], r["result"], r["sha"])
    return out


def proof_problems(rid, verdict, caps, rn):
    """A Delivered, by-AI or by-design line must rest on green runs on RUN_SHA: each check its capabilities name in
    evidence.py is in runs.tsv, ran on RUN_SHA and exited 0. A held line (HELD) may cite a red or unavailable check,
    since its verdict waits for the qa re-score; a capability or row whose evidence is not a check script (a merged
    row, a screen walk, R1.1's deploy run named on the board) is not tested here."""
    if verdict not in ("D", "AI", "BD"):
        return []
    held = HELD & set(caps.split())
    out = []
    for c in caps.split():
        if c not in EV or not EV[c][1].startswith("check_"):
            continue   # evidence that is not a check script (R1.1: the deploy run named on the board)
        check = EV[c][1]
        if check not in rn:
            out.append(f"{rid}: {c} cites {check}, which has no run in runs.tsv")
        elif rn[check][2] != RUN_SHA:
            out.append(f"{rid}: {check} ran on {rn[check][2]}, not {RUN_SHA}")
        elif rn[check][0] != "0" and not held:
            out.append(f"{rid}: {check} is not green (exit {rn[check][0]}: {rn[check][1]})")
    return out


def evidence(caps, st, rn):
    parts = []
    for c in caps.split():
        bits = [c]
        if c in st:
            bits.append(f"board {st[c][0]} {st[c][1]}".strip())
        elif not c.startswith(("C", "R1.")) or c.startswith("CS-"):
            bits.append("merged row")
        if c in EV:
            code, check = EV[c]
            bits.append(f"code {code}")
            if check in rn:
                bits.append(f"test {check} exit {rn[check][0]} ({rn[check][1]}) on {RUN_SHA}")
            else:
                bits.append(f"test {check}")
        parts.append(": ".join([bits[0], "; ".join(bits[1:])]) if len(bits) > 1 else c)
    return " | ".join(parts)


def team_text():
    """id -> the team's text, read from the newest requirements copy (only to check our words differ; never written)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("trace", P / "tools" / "trace-requirements.py")
    t = importlib.util.module_from_spec(spec); spec.loader.exec_module(t)
    d = t.newest_requirements()
    reqs, _ = t.load_snapshot(d)
    out = {k: q.text for k, q in reqs.items()}
    cur = None
    for f in d.rglob("CP-01-*.md"):
        for line in f.read_text().splitlines():
            m = re.match(r"^- \*\*(CP-1-\d+)\*\*(.*)", line)
            if m:
                cur = m.group(1); out[cur] = m.group(2)
            elif cur and line.startswith("  "):
                out[cur] += " " + line
            else:
                cur = None
    return out


STOP = set("a an the and or of to in on for with by from at as is are be its it this that each every one any all no not only their his her our we they who what when once than then so if into per".split())


def wording_check(rows):
    """Founder, 11 Dec (the repository is public): no team wording. A reason whose word triplets share 30% or more with
    its line's team text, or 35% of its content-word pairs (common words left out, so a paraphrase is caught), or a run
    of 5 words with it, fails; so does a gap title sharing 5 words with any
    of its lines."""
    team = team_text()
    words = lambda s: re.findall(r"[a-z0-9]+", s.lower())
    grams = lambda w, n: {tuple(w[i:i + n]) for i in range(len(w) - n + 1)}
    bad = []
    for r in rows:
        tw = words(team.get(r["id"], ""))
        if not tw:
            continue
        for field in ("reason",) + (("our capability or row",) if r["verdict"] == "Gap" else ()):
            rw = words(r[field].split(" (row:")[0])
            if len(rw) < 4:
                continue
            g3 = grams(rw, 3)
            share = len(g3 & grams(tw, 3)) / max(1, len(g3))
            cw, ct = [w for w in rw if w not in STOP], [w for w in tw if w not in STOP]
            pairs = grams(cw, 2)
            pshare = len(pairs & grams(ct, 2)) / max(1, len(pairs))
            if (field == "reason" and (share >= 0.3 or (len(pairs) >= 3 and pshare >= 0.35))) or grams(rw, 5) & grams(tw, 5):
                bad.append(f"{r['id']} {field}: too close to the team's text ({share:.0%} of triplets, {pshare:.0%} of content-word pairs shared)")
    return bad


def wording_watch(rows):
    """Not a failure (round 3 review): each reason's share of content words that also appear in its line's title and
    outcome sentence, for a person to review. Writes ids and scores only (wording-watch.tsv), never team text."""
    team = team_text()
    words = lambda s: [w for w in re.findall(r"[a-z0-9]+", s.lower()) if w not in STOP and len(w) > 2]
    out = ["id\tshare\tcontent words"]
    for r in rows:
        t = team.get(r["id"], "")
        m = re.search(r"1\. Outcome\.\*\*(.*?)(?:- \*\*2\.|$)", t, flags=re.S)
        head = (t[:200] + " " + (m.group(1) if m else t[:400]))
        rw, tw = words(r["reason"]), set(words(head))
        if len(rw) >= 6:
            share = sum(w in tw for w in rw) / len(rw)
            if share >= 0.6:
                out.append(f"{r['id']}\t{share:.0%}\t{len(rw)}")
    (HERE / "wording-watch.tsv").write_text("\n".join(out) + "\n")
    return len(out) - 1


def main():
    titles, order = {}, {}
    for r in csv.DictReader((P / "design/requirements-triage-2026-12-08/triage.csv").open()):
        if r["module"] in MODULES:
            titles[r["id"]] = DOCS[r["module"]]
            order.setdefault(r["module"], []).append(r["id"])
    st, rn = capabilities(), runs()
    rows, bad = [], []
    for mod, entries in MODULES.items():
        seen = {}
        for ids, verdict, caps, rule, reason in entries:
            for i in ids.split():
                rid = f"{mod}-{i}"
                if rid in seen:
                    bad.append(f"{rid} has two verdicts")
                seen[rid] = (verdict, caps, rule, reason)
        for rid in order[mod]:
            if rid not in seen:
                bad.append(f"{rid} has no verdict")
                continue
            verdict, caps, rule, reason = seen[rid]
            size = ""
            if verdict.startswith("G:"):
                key = verdict[2:]
                title, rule, size, named = V.GAPS[key]
                word = "Gap"
                cap_col = f"{key}: {title} (row: {named}); on main today: {caps or 'nothing'}"
                ev = evidence(caps, st, rn) if caps else ""
            else:
                word = WORD[verdict]
                if verdict in ("D", "AI", "BD") and HELD & set(caps.split()):
                    word = "Delivered (held: qa re-score)"
                cap_col = caps
                ev = evidence(caps, st, rn) if caps else ""
                bad += proof_problems(rid, verdict, caps, rn)
                if verdict == "C" and PROPOSED in rule:
                    word = "Cut (proposed, founder decides)"
            rows.append({"id": rid, "module": mod, "team document": titles[rid], "verdict": word,
                         "our capability or row": cap_col, "evidence": ev, "golden journey or rule": rule,
                         "size": size, "reason": reason, "main sha": MAIN_SHA})
        extra = set(seen) - set(order[mod])
        bad += [f"{x} is not in the id list" for x in sorted(extra)]
    bad += wording_check(rows)
    watch = wording_watch(rows)
    if bad:
        print("\n".join(bad))
        sys.exit(1)

    cols = ["id", "module", "team document", "verdict", "our capability or row", "evidence", "golden journey or rule",
            "size", "reason", "main sha"]
    with (HERE / "register.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)

    # Counts per module
    kinds = ["Delivered", "Delivered by AI", "Delivered by design", "Delivered (held: qa re-score)", "Gap", "Cut", "Cut (proposed, founder decides)"]
    table = ["| Module | Lines | Delivered | by AI | by design | Held (qa re-score) | Gap | Cut | Cut proposed (founder decides) |",
             "|---|---|---|---|---|---|---|---|---|"]
    tot = Counter()
    for mod in MODULES:
        c = Counter(r["verdict"] for r in rows if r["module"] == mod)
        n = sum(c.values())
        assert n == sum(c[k] for k in kinds) == len(order[mod])
        tot.update(c)
        tot["lines"] += n
        table.append(f"| {mod} {NAMES[mod]} | {n} | " + " | ".join(str(c[k]) for k in kinds) + " |")
    table.append(f"| **All four** | **{tot['lines']}** | " + " | ".join(f"**{tot[k]}**" for k in kinds) + " |")
    gaps = Counter((r["our capability or row"].split(":")[0]) for r in rows if r["verdict"] == "Gap")
    block = "\n".join(table) + f"\n\nEvery line has one verdict on main `{MAIN_SHA}` ({tot['lines']} lines; " \
        f"{tot['Delivered'] + tot['Delivered by AI'] + tot['Delivered by design']} delivered and {tot['Delivered (held: qa re-score)']} held, {tot['Gap']} gap lines in " \
        f"{len(gaps)} proposed rows, {tot['Cut'] + tot['Cut (proposed, founder decides)']} cut).\n"
    # Gap rows for the Lead to shape, largest first, then by journey
    lines_of = OrderedDict((k, []) for k in V.GAPS)
    for r in rows:
        if r["verdict"] == "Gap":
            lines_of[r["our capability or row"].split(":")[0]].append(r["id"])
    rank = {"L": 0, "M": 1, "S": 2}
    gtab = ["| Proposed row | What a firm gets | Size | Journey or rule | Lines | Row today |", "|---|---|---|---|---|---|"]
    for k in sorted(lines_of, key=lambda k: (rank[V.GAPS[k][2]], V.GAPS[k][1])):
        if lines_of[k]:
            t, rule, size, named = V.GAPS[k]
            gtab.append(f"| {k} | {t} | {size} | {rule} | {', '.join(lines_of[k])} ({len(lines_of[k])}) | {named} |")
    unused = [k for k, v in lines_of.items() if not v]
    assert not unused, unused
    readme = HERE / "README.md"
    if readme.exists():
        text = readme.read_text()
        text = re.sub(r"(<!-- counts -->\n).*?(<!-- /counts -->)", lambda m: m.group(1) + block + m.group(2), text, flags=re.S)
        text = re.sub(r"(<!-- gaps -->\n).*?(<!-- /gaps -->)", lambda m: m.group(1) + "\n".join(gtab) + "\n" + m.group(2), text, flags=re.S)
        readme.write_text(text)

    # One page per module
    for mod in MODULES:
        mine = [r for r in rows if r["module"] == mod]
        c = Counter(r["verdict"] for r in mine)
        out = [f"# {mod} {NAMES[mod]}: one verdict per line", "",
               f"Generated by `build.py` from `verdicts.py` on main `{MAIN_SHA}`; the full row (evidence, sha) is in `register.csv`. "
               f"Method and the gap rows: `README.md`.", "",
               "| " + " | ".join(kinds) + " |", "|" + "---|" * len(kinds),
               "| " + " | ".join(str(c[k]) for k in kinds) + " |", ""]
        for k in kinds:
            sel = [r for r in mine if r["verdict"] == k]
            if not sel:
                continue
            out += [f"## {k} ({len(sel)})", ""]
            if k == "Gap":
                out += ["| Id | Proposed row | Size | Journey or rule | On main today |", "|---|---|---|---|---|"]
                for r in sel:
                    key = r["our capability or row"].split(":")[0]
                    out.append(f"| {r['id']} | {key} | {r['size']} | {r['golden journey or rule']} | {r['reason']} |")
            elif k.startswith("Cut"):
                out += ["| Id | Ruling | Reason |", "|---|---|---|"]
                for r in sel:
                    out.append(f"| {r['id']} | {r['golden journey or rule']} | {r['reason']} |")
            else:
                out += ["| Id | Capability | Journey | Why the outcome is met |", "|---|---|---|---|"]
                for r in sel:
                    out.append(f"| {r['id']} | {r['our capability or row']} | {r['golden journey or rule']} | {r['reason']} |")
            out.append("")
        (HERE / f"{mod}.md").write_text("\n".join(x.replace("\n", " ") if x.startswith("|") else x for x in out))
    print(block)
    print(f"wording-watch.tsv: {watch} reasons for a person to review (60%+ of content words also in the line's title and outcome)")


if __name__ == "__main__":
    main()
