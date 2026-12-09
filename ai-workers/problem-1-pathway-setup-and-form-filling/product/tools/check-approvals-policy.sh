#!/usr/bin/env bash
# Claude Approvals policy check (lab register LR-144; P-849; schema read 28 Nov 2026 from code.claude.com/docs/en/
# approvals-policy). Since the founder's decision of 3 Dec 2026 (review cost) paid Claude Code Review is on request
# only: every change is approved on the catch-all. P-985 (founder, 9 Dec 2026): the gate's own files are blocked until
# Claude Code Review passes, then Claude approves; the agents' settings (**/.claude/**) still wait for a person. This
# checks the file:
#   A0  .claude/approvals.yml parses; version 1; only the documented keys (an unknown key makes Approvals refuse the
#       file); each rule has purpose, paths and a verdict, advisory, findings or reuse.
#   A1  enforcing (founder 3 Dec, lab audit step 3): no mode line, or mode: enforce; observe fails.
#   A2  a "**" rule with a verdict: no changed file is left uncovered (an uncovered file "counts as passing").
#   A3  no "!pr/authors" set and no seat for people: P-849 (every PR is the founder's; such a seat never fills).
#   A4  claude/code_review is named only in a gate rule's one override, exactly
#       { if: "claude/code_review = pass", verdict: { claude: approves, seats: 0 } } on a rule whose own verdict is
#       claude: blocks, whose paths hold no "**" and cover a gate path (P-985); nowhere else, and in no local (naming it can bill a review
#       when a pull request opens and at each push). Bringing automatic review to another path is a change to this check
#       in the same PR.
#   A5  each gate path (the workflows, the merge rules, the hooks, the agents' own files and settings, this policy)
#       is covered by a rule that applies (no rule `if`, no rule `mode`; a "!" item takes the path out) and is strict:
#       its verdict is claude: blocks (the check "Claude Approvals" is the merge gate, and with claude: comments that
#       check passes) and its only override, if any, is A4's `claude/code_review = pass` one (P-985: a failed review,
#       an error or no review keeps the block). The paths in PERSON_ONLY (the agents' settings and this policy) take
#       no override at all: a person merges them until the founder opens them. Each gate path must exist in the checkout.
#   A6  verdict and override keys and values are the documented ones (claude: approves|comments|blocks).
#   A7  no reuse (LR-148): no rule, override or local carries `reuse` (the catch-all has nothing to keep; a gate rule
#       has no approval to keep), and no `same_intent` anywhere. Widening this is the tech lead's written call, with
#       this check changed in the same PR.
#   (Removed on 3 Dec 2026 with the founder's decision: the money, permission, schema, deploy and guard-script paths
#       of A5 and A8, the no-sign-in door files. Those changes fall to the catch-all; ci and pr-suites, the lane's own
#       review and Copilot's review as comments are their checks.)
#   Patterns with {a,b} or [ab] are refused (this check does not read them, so it cannot vouch for them).
# First proves on fixtures that each rule fails when broken, then checks this checkout. Runs in ci (the tools step).
#   bash product/tools/check-approvals-policy.sh [repo-root]
# US$0, no network.
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="${1:-$(cd "$TOOLS/../../../.." && pwd)}"
python3 -c 'import yaml' 2>/dev/null || { echo "PyYAML is missing; nothing was checked"; exit 2; }
python3 -I - "$ROOTD" <<'PY'
import copy, os, re, sys, yaml
F = ".claude/approvals.yml"
TOP = {"version", "rules", "mode", "nested", "run", "locals"}
RULE = {"purpose", "paths", "if", "verdict", "override", "advisory", "reuse", "findings", "use", "mode", "nested", "run"}
# The gate's own files; real ones (A5 also fails when one is gone, so the list cannot go stale).
PROTECTED = [".github/workflows/ci.yml", ".mergify.yml", ".githooks/pre-push", "CLAUDE.md", "AGENTS.md", "REVIEW.md",
             ".claude/approvals.yml", ".claude/settings.json",
             "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-approvals-policy.sh", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/push-guard.sh", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/change-kind.sh", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/change-route.sh",
             "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/pr-suites-plan.sh", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/run-suites.sh", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/select-suites.mjs", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/migration-slots.py",
             "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/qa-pr-opener.sh", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/ready-opener.sh"]
VERDICT = {"claude", "seats", "max_age"}
OVERRIDE = {"if", "verdict", "reuse", "findings", "purpose", "use"}
REVIEW = "claude/code_review"
# P-985: the one override a gate rule may carry; the rule's own verdict stays claude: blocks, so a fail, an error or no
# review keeps the block ("No result falls back to the rule's verdict").
PASS_OVERRIDE = {"if": REVIEW + " = pass", "verdict": {"claude": "approves", "seats": 0}}
# Still no override at all (P-985 not applied to **/.claude/** in its first PR; the founder decides that edit).
PERSON_ONLY = {".claude/approvals.yml", ".claude/settings.json"}
def rx(g):
    out, i = "", 0
    while i < len(g):
        if g.startswith("**/", i): out += "(?:.*/)?"; i += 3
        elif g.startswith("**", i): out += ".*"; i += 2
        elif g[i] == "*": out += "[^/]*"; i += 1
        elif g[i] == "?": out += "[^/]"; i += 1
        else: out += re.escape(g[i]); i += 1
    return re.compile("^" + out + "$")
def covers(rule, path):
    """GitHub-style: a positive item matches and no "!" item takes the path out; a rule with its own `if` or `mode`
    may not apply ("While the if is false, the rule ... doesn't apply"; a rule-level observe "neither applies nor covers")."""
    if rule.get("if", True) not in (True, "true") or "mode" in rule: return False
    pats = [str(g) for g in rule.get("paths") or []]
    return any(rx(g).match(path) for g in pats if not g.startswith("!")) and not any(rx(g[1:]).match(path) for g in pats if g.startswith("!"))
def strict(rule):
    v = rule.get("verdict") or {}
    if v.get("claude") != "blocks": return False
    return not (rule.get("override") or [])   # NO override: `claude: comments` would make the check pass too
def gated(rule):
    """P-985: claude: blocks, opened only by Code Review's pass (A4's exact override)."""
    v = rule.get("verdict") or {}
    if v.get("claude") != "blocks" or "seats" in v: return False
    return all(o == PASS_OVERRIDE for o in rule.get("override") or [])

def check(p):
    errs = []
    if not isinstance(p, dict): return ["A0 the file is not a YAML mapping"]
    if p.get("version") != 1: errs.append("A0 version is not 1")
    for k in set(p) - TOP: errs.append(f"A0 unknown top-level key `{k}` (Approvals refuses the file)")
    rules = p.get("rules")
    if not isinstance(rules, list) or not rules: return errs + ["A0 no rules list"]
    for i, r in enumerate(rules, 1):
        if not isinstance(r, dict): errs.append(f"A0 rule {i} is not a mapping"); continue
        for k in set(r) - RULE: errs.append(f"A0 rule {i}: unknown key `{k}`")
        if not r.get("purpose") or not r.get("paths"): errs.append(f"A0 rule {i}: needs purpose and paths")
        if not any(k in r for k in ("verdict", "advisory", "findings", "reuse")): errs.append(f"A0 rule {i}: no verdict, advisory, findings or reuse")
        if any(c in str(g) for g in r.get("paths") or [] for c in "{["): errs.append(f"A0 rule {i}: a {{a,b}} or [ab] pattern this check cannot read")
        for v in [r.get("verdict")] + [o.get("verdict") for o in r.get("override") or [] if isinstance(o, dict)]:
            if v is None: continue
            if not isinstance(v, dict): errs.append(f"A6 rule {i}: a verdict that is not a mapping"); continue
            for k in set(v) - VERDICT: errs.append(f"A6 rule {i}: unknown verdict key `{k}`")
            if v.get("claude") not in (None, "approves", "comments", "blocks"): errs.append(f"A6 rule {i}: claude: {v.get('claude')} is not approves, comments or blocks")
        for o in r.get("override") or []:
            for k in set(o if isinstance(o, dict) else {}) - OVERRIDE: errs.append(f"A6 rule {i}: unknown override key `{k}`")
    if p.get("mode", "enforce") != "enforce": errs.append("A1 mode is not enforce (delete the mode line)")
    if not any("**" in (r.get("paths") or []) and "verdict" in r for r in rules if isinstance(r, dict)):
        errs.append('A2 no "**" rule with a verdict: a file no rule covers counts as passing')
    text = yaml.safe_dump(p)
    if "!pr/authors" in text: errs.append('A3 a "!pr/authors" set: no person can fill it (P-849)')
    for i, r in enumerate(rules, 1):
        for v in [r.get("verdict") or {}] + [o.get("verdict") or {} for o in r.get("override") or []]:
            if v.get("seats") not in (None, 0): errs.append(f"A3 rule {i}: a seat for people (seats {v.get('seats')}), none can fill it (P-849)")
        rest = {k: x for k, x in r.items() if k != "override"}
        if REVIEW in yaml.safe_dump(rest): errs.append(f"A4 rule {i} names {REVIEW} outside an override: it can bill a review at every push (paid review is on request only)")
        for o in r.get("override") or []:
            if REVIEW in yaml.safe_dump(o) and not (o == PASS_OVERRIDE and gated(r) and "**" not in (r.get("paths") or []) and any(covers(r, g) for g in PROTECTED)):
                errs.append(f"A4 rule {i} names {REVIEW} other than in a gate rule's one `= pass` override (P-985)")
    if REVIEW in yaml.safe_dump(p.get("locals") or {}): errs.append(f"A4 {REVIEW} inside locals, which `use` copies into a rule")
    for i, r in enumerate(rules, 1):
        if not isinstance(r, dict): continue
        if "reuse" in r: errs.append(f"A7 rule {i}: reuse (LR-148: nothing to keep on the catch-all or on a gate rule)")
        if any(isinstance(o, dict) and "reuse" in o for o in r.get("override") or []): errs.append(f"A7 rule {i}: reuse in an override (LR-148)")
    if "reuse" in yaml.safe_dump(p.get("locals") or {}): errs.append("A7 reuse inside locals, which `use` copies into a rule (LR-148)")
    if "same_intent" in text: errs.append("A7 same_intent before the observe week's read (LR-148)")
    for path in PROTECTED:
        if not os.path.isfile(os.path.join(ROOT, path)):
            errs.append(f"A5 {path} is not in this checkout: the gate list (check-approvals-policy.sh) is stale"); continue
        ok = strict if path in PERSON_ONLY else (lambda r: strict(r) or gated(r))
        if not any(covers(r, path) and ok(r) for r in rules if isinstance(r, dict)):
            errs.append(f"A5 {path}: no rule gives it a strict verdict (claude: blocks, " + ("no override at all)" if path in PERSON_ONLY else "opened only by Code Review's pass)"))
    return errs

root = ROOT = sys.argv[1]
fp = os.path.join(root, F)
if not os.path.isfile(fp): print(f"FAIL  A0 {F} is missing"); sys.exit(1)
try: real = yaml.safe_load(open(fp, encoding="utf-8"))
except yaml.YAMLError as e: print(f"FAIL  A0 {F} does not parse: {str(e).splitlines()[0]}"); sys.exit(1)
errs = check(real)
for e in errs: print("FAIL  " + e)
if errs: sys.exit(1)
def m(fn):
    p = copy.deepcopy(real); fn(p); return p
def gate(p): return [r for r in p["rules"] if "**" not in r["paths"]]   # [0] the named gate files, [1] **/.claude/**
APPROVE = {"claude": "approves", "seats": 0}
fixtures = [
    ("an unknown key", m(lambda p: p.update(extra=1)), "A0"),
    ("a brace pattern", m(lambda p: gate(p)[0]["paths"].append("**/{a,b}.ts")), "A0"),
    ("observe mode", m(lambda p: p.update(mode="observe")), "A1"),
    ('no "**" rule', m(lambda p: p.update(rules=gate(p))), "A2"),
    ("a !pr/authors seat", m(lambda p: p["rules"][0]["verdict"].update(seats=[{"count": 1, "from": ["humans", "!pr/authors"]}])), "A3"),
    ("a seat for one person on the catch-all", m(lambda p: p["rules"][0]["verdict"].update(seats=1)), "A3"),
    ("Code Review as advisory on the catch-all", m(lambda p: p["rules"][0].update(advisory=[REVIEW])), "A4"),
    ("a gate rule given an override that only comments (the check would pass)", m(lambda p: gate(p)[0].update(override=[{"if": "true", "verdict": {"claude": "comments"}}])), "A5"),
    ("the guard-scripts rule removed", m(lambda p: p.update(rules=[r for r in p["rules"] if not any("check-approvals-policy.sh" in str(g) for g in r["paths"])])), "A5"),
    ("a new rule whose override names Code Review", m(lambda p: p["rules"].append({"purpose": "x", "paths": ["**/client-money/**"], "verdict": {"claude": "blocks"}, "override": [{"if": REVIEW + " = pass", "verdict": dict(APPROVE)}]})), "A4"),
    ("Code Review through locals and use", m(lambda p: (p.update(locals={"rev": {"advisory": [REVIEW]}}), p["rules"][0].update(use=["@rev"]))), "A4"),
    ("a new rule that blocks with no override and names no review (allowed)", m(lambda p: p["rules"].append({"purpose": "x", "paths": ["**/client-money/**"], "verdict": {"claude": "blocks"}})), None),
    ("the named gate rule given an override that approves", m(lambda p: gate(p)[0].update(override=[{"if": "true", "verdict": dict(APPROVE)}])), "A5"),
    ("the .claude gate rule given an override that approves after Code Review", m(lambda p: gate(p)[1].update(override=[{"if": REVIEW + " = pass", "verdict": dict(APPROVE)}])), "A5"),
    ("the named gate rule set to approves", m(lambda p: gate(p)[0]["verdict"].update(claude="approves")), "A5"),
    ("the .claude gate rule set back to comments (the check would pass)", m(lambda p: gate(p)[1]["verdict"].update(claude="comments")), "A5"),
    ('a "!" item takes .mergify.yml out', m(lambda p: gate(p)[0]["paths"].append("!.mergify.yml")), "A5"),
    ('a "!" item takes the agent settings out', m(lambda p: gate(p)[1]["paths"].append("!**/.claude/settings.json")), "A5"),
    ("the .claude gate rule removed", m(lambda p: p.update(rules=[r for r in p["rules"] if r is not gate(p)[1]])), "A5"),
    ("a gate rule switched off by its own if", m(lambda p: gate(p)[0].update({"if": "false"})), "A5"),
    ("a gate rule in its own observe mode", m(lambda p: gate(p)[1].update(mode="observe")), "A5"),
    ("the named gate rule opened on a review error (P-985: an error keeps the block)", m(lambda p: gate(p)[0].update(override=[{"if": REVIEW + " = error", "verdict": dict(APPROVE)}])), "A5"),
    ("the named gate rule opened on a pass OR a small diff", m(lambda p: gate(p)[0].update(override=[{"if": REVIEW + " = pass OR pr/diff_lines < 10", "verdict": dict(APPROVE)}])), "A5"),
    ("the guard-scripts rule's pass override with a second override that comments", m(lambda p: gate(p)[2]["override"].append({"if": "true", "verdict": {"claude": "comments", "seats": 0}})), "A5"),
    ("the catch-all given the pass override (a billed review on every PR)", m(lambda p: p["rules"][0].update(override=[dict(PASS_OVERRIDE)])), "A4"),
    ("the named gate rule without its pass override (stricter: allowed)", m(lambda p: gate(p)[0].pop("override")), None),
    ("a misspelt verdict", m(lambda p: p["rules"][0]["verdict"].update(claude="aproves")), "A6"),
    ("an unknown override key", m(lambda p: gate(p)[0].update(override=[{"when": "true", "verdict": {"claude": "comments"}}])), "A6"),
    ("reuse on the catch-all", m(lambda p: p["rules"][0].update(reuse="claude/diff <= trivial")), "A7"),
    ("reuse as a seats map", m(lambda p: p["rules"][0].update(reuse={"seats": "claude/diff <= trivial"})), "A7"),
    ("reuse on a gate rule", m(lambda p: gate(p)[0].update(reuse="claude/diff <= trivial")), "A7"),
    ("reuse in an override", m(lambda p: gate(p)[0].update(override=[{"if": "true", "verdict": {"claude": "comments"}, "reuse": "claude/diff <= trivial"}])), "A7"),
    ("reuse through locals and use", m(lambda p: (p.update(locals={"keep": {"reuse": "claude/diff <= different"}}), gate(p)[0].update(use=["@keep"]))), "A7"),
    ("same_intent in a condition", m(lambda p: gate(p)[0].update({"if": "claude/diff <= same_intent"})), "A7"),
]
bad = 0
for name, p, want in fixtures:
    got = sorted({e[:2] for e in check(p)})
    ok = (got == []) if want is None else (want in got)
    print(("ok    " if ok else "FAIL  ") + f"fixture: {name} -> {got or 'clean'}"); bad += not ok
if bad: print(f"FAIL  {bad} self-test fixture(s): the check cannot be trusted"); sys.exit(1)
print(f"PASS  {F}: enforcing, a catch-all rule, no seat for people, Code Review named only in gate rules' pass override, {len(PROTECTED)} gate paths blocked ({len(PERSON_ONLY)} with no override, the rest until Code Review passes), no reuse")
PY
