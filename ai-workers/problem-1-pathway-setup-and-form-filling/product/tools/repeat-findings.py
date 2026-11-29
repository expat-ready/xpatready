#!/usr/bin/env python3
"""Repeated review findings (lab register LR-138, A426: "a finding repeated on 3 PRs becomes a REVIEW.md line, a lint
or a check: system, not instance"). Reads reviewer findings across PRs, groups the ones that say the same thing, and
lists every group seen on 3 or more PRs that no system fix covers yet.

Where findings are read:
  * the repository: product/screens/<item>/review.md and break-report.md (each folder is one PR's or item's review);
  * GitHub (--github <days>): the issue comments on this repository's PRs in that many days (REST, read only), each PR
    one source.
What a finding is: a line whose first word, after list or emphasis marks and an optional id (M1, R3-3, I-1.), is a severity tag
(Important, Nit, Pre-existing, Blocker, Major, Minor, Must, Should; REVIEW.md §3 and its older words), a table row
"| F4 | Minor | text |", or a line that names a "bug class: ..." (REVIEW.md §3 asks every finding for one). Its title is
the text after the tag. A screens folder and the #PR numbers its review names count as one PR.
How findings are grouped: by the bug class when the finding names one (normalised: lower case, plain words); else by
the words of the title (lower case; code spans, paths, numbers, hashes and common words dropped): two titles with at
least 3 shared words at a Jaccard overlap of 0.3, or 4 at 0.25, are one group (single link). A group counts distinct
sources.
What is already covered: repeat-findings-handled.tsv beside this file, one line per group "<key words>\t<where the
system fix lives>" (a REVIEW.md line, a lint, a check); a group whose words include all of a line's key words is
covered when the group shares every key word across 2+ sources. A handled line needs 3+ key words and its "where".

  python3 product/tools/repeat-findings.py                 report the repository's repeated findings (exit 0)
  python3 product/tools/repeat-findings.py --check         exit 1 when an uncovered group has 3 or more sources
  python3 product/tools/repeat-findings.py --github 14     also read the last 14 days of PR comments (needs gh)
  python3 product/tools/repeat-findings.py --min 3 --top 20 --json
  python3 product/tools/repeat-findings.py --self-test     planted findings; exit 0 when each is grouped right
US$0, no model call. Exit 2 when it cannot read its input (said, never "ok").
"""
import argparse, json, os, re, subprocess, sys
from datetime import datetime, timedelta, timezone
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
PRODUCT = os.path.dirname(HERE)
HANDLED = os.path.join(HERE, "repeat-findings-handled.tsv")
TAGS = r"(important|nit|pre-existing|blocker|major|minor|must|should)"
# An optional id before the tag (M1, m3, S1, R3-3, B1., I-1.) and an opening parenthesis: "**M1 (Major): ...**",
# "**R3-3 Minor: ...**", "### R1 (Major, test only): ..." (review I-1 on #4198: most of this repository's findings).
TAG = re.compile(r"^[\s>*_#\-\d.)(]*\**\s*(?:[A-Za-z]{1,3}-?\d[\w-]*[.:]?\s*)?\(?\s*" + TAGS + r"\b[^:—–-]{0,40}?[:—–-]\s*(.+)$", re.I)
ROW = re.compile(r"^\|\s*[\w.-]{1,12}\s*\|\s*\**" + TAGS + r"\**\s*\|\s*(.+?)\s*\|", re.I)   # | F4 | Minor | text |
PRNUM = re.compile(r"(?<![\w/])#(\d{3,5})\b")
CLASS = re.compile(r"bug class:\s*([^);.\n]{3,60})", re.I)
STOP = set("""a an the and or of to in on for with without by is are was were be been it its this that these those as at from
not no nor but if then than so such into onto over under only also any all each every one two three can could would should
must may might will shall does did do done has have had their there they them we our you your which who whom what when
where why how same more most less least very still yet just own both either neither other another about after before per
via""".split())

def words(text):
    t = re.sub(r"`[^`]*`", " ", text.lower())
    t = re.sub(r"\S+/\S+|\b[0-9a-f]{7,40}\b|\b\d[\w.:-]*\b|https?://\S+", " ", t)
    return {w for w in re.findall(r"[a-z][a-z'-]{2,}", t) if w not in STOP}

def findings_in(text, source):
    out = []
    for line in text.splitlines():
        m, c = TAG.match(line) or ROW.match(line), CLASS.search(line)
        if not m and not c: continue
        title = (m.group(2) if m else line).strip().strip("*_ ")[:300]
        cls = " ".join(sorted(words(c.group(1)))) if c else ""
        w = words(title)
        if cls or len(w) >= 3: out.append({"source": source, "title": title, "class": cls, "words": w})
    return out

ALIASES = defaultdict(set)   # screens/<item> -> the PR numbers its review files name (review I-2 on #4198)

def repo_findings(product):
    found, screens = [], os.path.join(product, "screens")
    if not os.path.isdir(screens): raise FileNotFoundError(screens)
    for item in sorted(os.listdir(screens)):
        for name in ("review.md", "break-report.md"):
            p = os.path.join(screens, item, name)
            if os.path.isfile(p):
                text = open(p, encoding="utf-8", errors="replace").read()
                found += findings_in(text, f"screens/{item}")
                ALIASES[f"screens/{item}"] |= {f"#{n}" for n in PRNUM.findall(text)}
    return found

def github_findings(days):
    since = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")   # no GNU date (the Mac)
    r = subprocess.run(["gh", "api", f"repos/expat-ready/xpatready/issues/comments?since={since}&per_page=100", "--paginate",
                        "--jq", '.[]|{n:(.issue_url|split("/")|last), b:.body}'], capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr.strip()[:200] or "gh failed")
    found = []
    for line in r.stdout.splitlines():
        c = json.loads(line); found += findings_in(c["b"], f"#{c['n']}")
    return found

def group(found):
    """Single-link groups: same class, or >= 3 shared words at Jaccard >= 0.3, or >= 4 at >= 0.25 (an inverted index
    limits the pairs). Tuned on the repository's 1,117 findings (28 Nov): 0.5 grouped nothing, these group the repeated
    "a rule's test does not fail when the rule is removed" without false matches in the groups read by hand."""
    parent = list(range(len(found)))
    def root(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    by_class, index = defaultdict(list), defaultdict(list)
    for i, f in enumerate(found):
        if f["class"]: by_class[f["class"]].append(i)
        for w in f["words"]: index[w].append(i)
    for ids in by_class.values():
        for j in ids[1:]: parent[root(j)] = root(ids[0])
    for i, f in enumerate(found):
        seen = defaultdict(int)
        for w in f["words"]:
            if len(index[w]) > 400: continue   # a word on hundreds of findings says nothing about sameness
            for j in index[w]:
                if j > i: seen[j] += 1
        for j, shared in seen.items():
            jac = shared / len(f["words"] | found[j]["words"])
            if (shared >= 3 and jac >= 0.3) or (shared >= 4 and jac >= 0.25): parent[root(j)] = root(i)
    groups = defaultdict(list)
    for i in range(len(found)): groups[root(i)].append(found[i])
    return list(groups.values())

def read_handled(path):
    rows, errors = [], []
    if not os.path.isfile(path): return rows, errors
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"): continue
        key, _, where = line.partition("\t")
        if not where.strip() or len(words(key)) < 3: errors.append(f"repeat-findings-handled.tsv line {n}: needs '<key words>\\t<where the fix lives>'")
        else: rows.append((words(key), where.strip()))
    return rows, errors

def identities(sources, aliases):
    """Distinct PRs among sources: a screens folder and a #N its review names are one PR (review I-2 on #4198)."""
    parent = {s: s for s in sources}
    def root(s):
        while parent[s] != s: s = parent[s]
        return s
    for s in sources:
        for n in aliases.get(s, ()):
            if n in parent: parent[root(n)] = root(s)
    return len({root(s) for s in sources})

def summarise(groups, handled, minimum, aliases=None):
    aliases = ALIASES if aliases is None else aliases
    out = []
    for g in groups:
        sources = sorted({f["source"] for f in g})
        if identities(sources, aliases) < minimum: continue
        # A handled key matches only words the group shares across 2+ sources (review N-2: the union of a large
        # group's words would let a short key cover an unrelated group).
        per = defaultdict(set)
        for f in g:
            for w in f["words"] | set(f["class"].split()): per[w].add(f["source"])
        shared = {w for w, s in per.items() if len(s) >= 2}
        covered = next((where for key, where in handled if key <= shared), None)
        common = defaultdict(int)
        for f in g:
            for w in f["words"]: common[w] += 1
        label = next((f["class"] for f in g if f["class"]), "") or " ".join(w for w, _ in sorted(common.items(), key=lambda x: (-x[1], x[0]))[:5])
        out.append({"sources": identities(sources, aliases), "label": label, "covered": covered, "examples": [f"{f['source']}: {f['title'][:140]}" for f in g[:3]], "all_sources": sources})
    return sorted(out, key=lambda x: (-x["sources"], x["label"]))

def self_test():
    planted = {
        "screens/A": "**Major 1 (Must): the route has no permission check on the write path.**\n* Nit: rename the helper.\n",
        "screens/B": "**Major 2 (Must): no permission check on the write path for this route.**\n",
        "#11": "1. **Important (bug class: test proves nothing):** the case passes even with the guard removed.\n",
        "#12": "- Important: a fixture that never fails (bug class: test proves nothing)\n",
        "#13": "**I-1. Important: the check would pass without the change** (bug class: Test proves nothing)\n",
        "screens/C": "**Minor 1 (Should): permission check missing on the write path of the route.**\n",
        "screens/D": "Nothing here: reviewer prose describes routing permission changes.\n",
        "screens/E": "**M1 (Major): the export writes unescaped spreadsheet formulas.**\n| F4 | Minor | the export writes unescaped spreadsheet formulas again |\n",
        "screens/F": "**m1 (Minor): a lone extra finding about calendar timezone rounding.**\n",
    }
    found = [f for s, t in planted.items() for f in findings_in(t, s)]
    rows = summarise(group(found), [], 3)
    by = {r["label"]: r for r in rows}
    perm = next((r for r in rows if "permission" in r["label"]), None)
    cases = [
        ("a severity line and a bug-class line are both read", any(f["class"] for f in found) and any(f["source"] == "screens/C" for f in found)),
        ("an id before the tag and a table row are read (M1 (Major), | F4 | Minor |)", sum(f["source"] == "screens/E" for f in found) == 2),
        ("the same bug class on 3 PRs is one group of 3", by.get("nothing proves test", {}).get("sources") == 3),
        ("three titles saying the same thing in other words are one group of 3", perm is not None and perm["sources"] == 3),
        ("a one-off finding is not listed", any(f["source"] == "screens/F" for f in found) and not any("calendar" in r["label"] for r in rows)),
        ("prose without a tag is not a finding", not any(f["source"] == "screens/D" for f in found)),
        ("a handled line covers its group", summarise(group(found), [(words("test proves nothing"), "REVIEW.md §1")], 3)[0]["covered"] is not None
            or any(r["covered"] for r in summarise(group(found), [(words("test proves nothing"), "REVIEW.md §1")], 3))),
        ("a handled key not shared by the group does not cover it", not any(r["covered"] for r in summarise(group(found), [(words("calendar timezone rounding"), "x")], 3))),
        ("a screens folder and the PR its review names count as one PR", summarise(group(findings_in("Major: no permission check on the write path route\n", "screens/X") + findings_in("Major: no permission check on the write path route\n", "#77") + findings_in("Major: no permission check on the write path route\n", "#78")), [], 3, {"screens/X": {"#77"}}) == []),
        ("a handled key word only one PR of the group uses does not cover it (shared across 2+ PRs only)",
            not any(r["covered"] for r in summarise(group(found), [(words("missing permission check"), "x")], 3) if "permission" in r["label"])
            and any(r["covered"] for r in summarise(group(found), [(words("permission check write"), "x")], 3) if "permission" in r["label"])),
        ("a two-word handled key is refused even with a where", read_handled_text("permission check\tREVIEW.md §1\n")[1] != []),
        ("a handled line without a where is refused", read_handled_text("test proves nothing\n")[1] != []),
        ("two findings in one source count once", summarise(group(findings_in("Major: no permission check on the write path route\nMinor: permission check missing on the write path route\n", "#9")), [], 2) == []),
    ]
    bad = 0
    for name, ok in cases:
        print(("ok    " if ok else "FAIL  ") + name); bad += not ok
    print(f"FAIL  {bad} self-test case(s)" if bad else f"PASS  repeat-findings self-test, {len(cases)} cases")
    return 1 if bad else 0

def read_handled_text(text):
    import tempfile
    with tempfile.NamedTemporaryFile("w", suffix=".tsv", delete=False) as t: t.write(text)
    try: return read_handled(t.name)
    finally: os.unlink(t.name)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self-test", action="store_true"); ap.add_argument("--check", action="store_true")
    ap.add_argument("--github", type=int, default=0); ap.add_argument("--min", type=int, default=3)
    ap.add_argument("--top", type=int, default=15); ap.add_argument("--json", action="store_true")
    ap.add_argument("--product", default=PRODUCT)
    a = ap.parse_args()
    if a.self_test: return self_test()
    try:
        found = repo_findings(a.product) + (github_findings(a.github) if a.github else [])
    except Exception as e:
        print(f"repeat-findings: findings could not be read ({type(e).__name__}: {e}); nothing was checked"); return 2
    if not found: print("repeat-findings: no findings were read; nothing was checked"); return 2
    handled, errors = read_handled(HANDLED)
    for e in errors: print("FAIL  " + e)
    rows = summarise(group(found), handled, a.min)
    open_rows = [r for r in rows if not r["covered"]]
    if a.json: print(json.dumps({"findings": len(found), "groups": rows}, indent=1)); return 1 if (a.check and (open_rows or errors)) else 0
    print(f"repeat-findings: {len(found)} findings from {len({f['source'] for f in found})} sources; {len(rows)} group(s) on {a.min}+ sources, {len(open_rows)} not covered by a system fix")
    for r in rows[: a.top]:
        print(f"{'covered' if r['covered'] else 'OPEN   '} {r['sources']:>3} sources  {r['label']}" + (f"  -> {r['covered']}" if r["covered"] else ""))
        for e in r["examples"]: print(f"        {e}")
    return 1 if (a.check and (open_rows or errors)) else 0

if __name__ == "__main__":
    sys.exit(main())
