#!/usr/bin/env python3
"""Which Mergify queue a pull request joins, read from .mergify.yml itself (B119, P-376 (1), 6 Nov).

Records never block code, by one route (Lead 21's ruling on #1147, 6 Nov): CI labels a records-only PR "records"
(tools/records-only.sh, from #1139: the one definition of a record), the queue "records", listed after
"product" so it has the lowest priority, takes the label, and product skips it (D1, P-416, 8 Nov: the m2 and m3 queues
became the one "product" queue). This script evaluates the
queue_conditions the way Mergify does (the first queue, in file order, whose conditions all hold; on a list such as
label, "attr=x" holds when any item equals x and "-attr=x" when none does) on fixed PRs, and checks the rules every
queue keeps (base main, the review label, green ci, refusing drafts, records last). P-664 (founder 17 Nov, "Yes,
verdicts first (Recommended)"): a queue "verdicts", listed first, takes only qa verdict records (label "records", title
starting "qa:", qa/CAPABILITIES.md changed); every other record still goes to "records", last. P-861 (founder, records
PR #4073; LR-172, 28 Nov) ends P-827's one-time "pipeline first" (25 Nov): the order is verdicts, product, pipeline,
records; product keeps a pipeline-only PR out by its own pipeline-path clause, so such a PR falls through to "pipeline",
which never sets allow_checks_interruption. Fast route (lab lane, 27 Nov; P-847): "pipeline" is the tooling
queue, and pipeline work plus records (product/ .md, images, .txt, .html) still joins it, never product. Each fixed PR lists its files;
its label comes from records-only.sh is-records and must agree with the case's expected label (so the definition and
the cases cannot drift apart), and the label name the queues use must be the one records-only.sh prints. A missing
records-only.sh fails the check. Then it breaks the configuration on purpose and expects each
break to be caught, so the check is shown to fail, not only to pass. Runs no suite, US$0. It does not replace Mergify's
own validation (the "Configuration changed" check on the PR). F2 and F4 (P-853, founder A446, 27 Nov): the top-level
priority rule "fixes-main" puts a PR whose body has a "Fixes main:" line first among the waiting PRs, never interrupting
a running batch, and the queue "pipeline" needs the aggregate check "guards" green whenever guards.yml runs on the PR
(its regex is compared with guards.yml's `paths` on every tracked file).
  python3 -I product/screens/B119/check-queue-rules.py [path/to/.mergify.yml]
It lives in B119's row folder because product/tools/ is the tech lead's; the PR proposes running it in CI.
"""
import copy, os, re, subprocess, sys

try:
    import yaml
except ImportError:
    print("PyYAML is missing; nothing was checked"); sys.exit(2)

P = "ai-workers/problem-1-pathway-setup-and-form-filling"
R = f"{P}/product"
COND = re.compile(r"^(-)?([a-z][a-z-]*)\s*(?:(~=|=)\s*(.*))?$")
LISTS = {"files", "label", "check-success", "check-failure", "approved-reviews-by"}
# P-893 (founder A578): the records and pipeline queues take the review label, or claude[bot]'s approval with the status
# claude-approve on the exact head (queue-gate.sh claudestatus); verdicts and product take the label alone.
CLAUDE_ROUTE = {"or": ["label = review: approved", {"and": ["approved-reviews-by = claude[bot]", "check-success = claude-approve"]}]}
CLA = "claude-approve"
BRAKE = "product-brake"   # P-863: the status product-brake.py posts; the pipeline queue needs it (or a Fixes main: line)
LABEL = "records"   # read from records-only.sh label in main()
ROOT = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip() or "."
IS_RECORDS = os.path.join(ROOT, R, "tools", "records-only.sh")


def holds(cond, pr):
    """One Mergify condition on one PR. Fails loudly on any form this script does not model."""
    if isinstance(cond, dict):
        (op, subs), = cond.items()
        if op == "and": return all(holds(c, pr) for c in subs)
        if op == "or": return any(holds(c, pr) for c in subs)
        if op == "not": return not holds(subs, pr)
        raise ValueError(f"unmodelled condition {cond!r}")
    m = COND.match(cond.strip())
    if not m: raise ValueError(f"unmodelled condition {cond!r}")
    neg, attr, op, val = m.groups()
    if attr not in pr: raise ValueError(f"unmodelled attribute {attr!r} in {cond!r}")
    v = pr[attr]
    if op is None:
        r = bool(v)
    else:
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'": val = val[1:-1]
        items = v if attr in LISTS else [v]
        r = any((re.search(val, i) is not None) if op == "~=" else (i == val) for i in items)
    return not r if neg else r


def queue_of(cfg, pr):
    for q in cfg["queue_rules"]:
        if all(holds(c, pr) for c in q.get("queue_conditions", [])):
            return q["name"]
    return None


_SEEN = {}


def is_records(files):
    """The one definition (#1139, tools/records-only.sh); each file list asked once (the breaks re-ask the same ones)."""
    key = tuple(files)
    if key not in _SEEN: _SEEN[key] = _is_records(files)
    return _SEEN[key]


def _is_records(files):
    r = subprocess.run(["bash", IS_RECORDS, "is-records", "--files"], input="\n".join(files) + "\n",
                       capture_output=True, text=True, cwd=ROOT)
    if r.returncode != 0 or r.stdout.strip() not in ("yes", "no"):
        raise ValueError(f"records-only.sh is-records failed: {r.stdout.strip()} {r.stderr.strip()}")
    return r.stdout.strip() == "yes"


# E6 (P-772): pr-rules runs on every PR, so a case has it green unless it says otherwise; P-863: the product brake off too.
def case(what, files, record, want, title="evidence: something", labels=("review: approved",), checks=("ci", "pr-rules", BRAKE),
         draft=False, base="main", head="claude/keen-maxwell-x1", failed=(), body="", approved=()):
    return {"what": what, "record": record, "want": want,
            "pr": {"files": list(files), "title": title, "label": list(labels), "check-success": list(checks), "check-failure": list(failed),
                   "draft": draft, "base": base, "head": head, "body": body, "approved-reviews-by": list(approved)}}


A = f"{P}/prototype/studio"
G = ("ci", "pr-rules", "guards", BRAKE)  # F4 (P-853): a pipeline PR on guards.yml's paths also needs guards green
F = ("ci", "queue-fresh", "pr-rules")  # B194: app code also needs the status queue-fresh (queue-gate.sh); E6 (P-772): and pr-rules
CASES = [  # what, files, a record by #1139's definition?, the queue it must join
    case("the daily records PR: STATE, DECISIONS, BACKLOG, RULES", [f"{R}/STATE.md", f"{R}/DECISIONS.md", f"{R}/BACKLOG.md", f"{R}/RULES.md"], True, "records", "lead: records 6 Nov"),
    case("qa notes with screenshots, a run's text and a built note", [f"{R}/qa/BUGS.md", f"{R}/qa/walks/x/shot.png", f"{R}/qa/runs/out.txt", f"{R}/qa/built/C1.3.md"], True, "records", "qa: after-merge"),
    case("a screen's notes and its HTML board", [f"{R}/screens/12/build-notes.md", f"{R}/screens/12/board.html"], True, "records"),
    case("the history folder", [f"{R}/history/lead20-handover.md", f"{R}/history/old/STATE-2026-11-05.txt"], True, "records"),
    case("the way of working (a record under product/)", [f"{R}/WAY-OF-WORKING.md"], True, "records"),
    # P-664: qa verdict records first; only those.
    case("a qa verdict (qa: title, CAPABILITIES.md): verdicts", [f"{R}/qa/CAPABILITIES.md", f"{R}/qa/BUGS.md"], True, "verdicts", "qa: capability R1 — R1.9 Works", head="claude/tender-einstein-wpko9j"),
    case("a qa verdict on a claude/qa- branch: verdicts", [f"{R}/qa/CAPABILITIES.md"], True, "verdicts", "qa: capability R1 re-score", head="claude/qa-r1-rescore-1115"),
    case("qa records without CAPABILITIES.md: records", [f"{R}/qa/BUGS.md", f"{R}/qa/runs/out.txt"], True, "records", "qa: after-merge lane log", head="claude/confident-allen-dt0td1"),
    case("non-qa records touching CAPABILITIES.md: records", [f"{R}/qa/CAPABILITIES.md", f"{R}/STATE.md"], True, "records", "lead: records 17 Nov", head="lead/2026-11-17-records"),
    case("a qa: title on code touching CAPABILITIES.md: product", [f"{R}/qa/CAPABILITIES.md", f"{A}/web/src/App.tsx"], False, "product", "qa: fix and verdict", checks=F),
    case("a qa verdict draft: no queue", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: capability x", draft=True),
    case("a qa verdict without the review label: no queue", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: capability x", labels=()),
    case("an M3 title on records only still goes to records", [f"{R}/qa/CAPABILITIES.md"], True, "records", "M3 qa: C7.3 scored"),
    case("records plus one app file: product", [f"{R}/STATE.md", f"{A}/api/src/core.ts"], False, "product", checks=F),
    case("records plus one app file, M3 title: product (no title routing)", [f"{R}/qa/built/C7.3.md", f"{A}/web/src/App.tsx"], False, "product", "forms: C7.3 — x", checks=F),
    case("an M3 title on code: product", [f"{A}/web/src/App.tsx"], False, "product", "M3 runtime: C7.5 — x", checks=F),
    case("app code alone: product", [f"{A}/api/src/demo.ts"], False, "product", "runtime: C4.11 — x", checks=F),
    case("app code with pr-rules not green: no queue (E6, P-772)", [f"{A}/api/src/demo.ts"], False, None, "runtime: C4.11 — x",
         checks=("ci", "queue-fresh")),
    case("a qa script (.cjs) is not a record", [f"{R}/qa/walks/x/walk.cjs"], False, "product"),
    case("a tool under product/tools/, even a .md: pipeline (P-717 (a))", [f"{R}/tools/README.md"], False, "pipeline", checks=G),
    case("this row's checker (.py under screens/)", [f"{R}/screens/B119/check-queue-rules.py"], False, "product"),
    case("a JSON file under screens/", [f"{R}/screens/12/fixture.json"], False, "product"),
    case("the merge queue file itself: pipeline (P-717 (a))", [".mergify.yml"], False, "pipeline", checks=G),
    case("a workflow: pipeline (P-717 (a))", [".github/workflows/ci.yml"], False, "pipeline", checks=G),   # lab A2: every workflow is on guards.yml's paths
    case("a skill: pipeline (P-717 (a))", [".claude/skills/next/SKILL.md"], False, "pipeline", checks=G),
    case("agent rules and a git hook: pipeline", ["AGENTS.md", "CLAUDE.md", ".githooks/pre-push"], False, "pipeline", checks=G),   # lab A2: AGENTS.md and CLAUDE.md are on guards.yml's paths
    case("a workflow plus app code: product (one non-pipeline file is enough)", [".github/workflows/ci.yml", f"{A}/api/src/core.ts"], False, "product", checks=F),
    # Fast route (lab lane, 27 Nov; P-847): pipeline work may carry records; the queue "pipeline" is the tooling queue.
    case("a tool plus a record: pipeline (fast route, P-847), never product or records", [f"{R}/tools/x.sh", f"{R}/STATE.md"], False, "pipeline", checks=G),
    case("a skill plus a design note and a screenshot: pipeline (P-847)", [".claude/skills/next/SKILL.md", f"{R}/design/lab-register-2026-11-27.md", f"{R}/design/x.png"], False, "pipeline", checks=G),
    case("a tool, a record and app code: product (app code never in pipeline)", [f"{R}/tools/x.sh", f"{R}/STATE.md", f"{A}/api/src/core.ts"], False, "product", checks=F),
    case("a workflow plus a JSON file under screens/: product (not a record)", [".github/workflows/guards.yml", f"{R}/screens/12/fixture.json"], False, "product"),
    case("records only, label missing (records-label.yml not run yet): pipeline, never product (P-847)", [f"{R}/STATE.md"], None, "pipeline"),
    case("records only, labelled: still records, not pipeline (P-847)", [f"{R}/STATE.md", f"{R}/design/x.md"], True, "records"),
    case("a look-alike pipeline path: tools/ outside product/", [f"{A}/tools/gate-b.mjs"], False, "product", checks=F),
    # F4 (P-853): guards.yml runs on the PR's files → its aggregate check "guards" must be green; it does not run → not held.
    case("a tool with guards not green: no queue (F4)", [f"{R}/tools/x.sh"], False, None),
    case("the merge queue file with guards not green: no queue (F4)", [".mergify.yml"], False, None),
    case("a guarded skill and a workflow, guards not green: no queue (F4)", [".claude/skills/lead/SKILL.md", ".github/workflows/ci.yml"], False, None),
    case("an unguarded .claude file (guards.yml does not run; skills are guarded since lab A2): pipeline without guards (F4)", [".claude/launch.json"], False, "pipeline"),
    case("a PR with no files: pipeline (every file of none is pipeline work; still needs the label and ci)", [], False, "pipeline"),
    case("pipeline work without the review label: no queue", [".github/workflows/ci.yml"], False, None, labels=()),
    # P-861 (LR-172): product is listed before pipeline, so only product's pipeline-path clause keeps these out of it.
    case("pipeline-only with every product check green too (pr-rules, queue-fresh, xfa-engine): pipeline (P-861)",
         [f"{R}/tools/x.sh", ".mergify.yml"], False, "pipeline", checks=("ci", "pr-rules", "guards", "queue-fresh", "xfa-engine", BRAKE)),
    case("pipeline work plus one app file, every check green: product (P-861)", [f"{R}/tools/x.sh", f"{A}/web/src/App.tsx"],
         False, "product", checks=("ci", "pr-rules", "guards", "queue-fresh", "xfa-engine")),
    # LR-181 (enforcement audit, P-214): pr-rules gates the pipeline, records and verdicts queues too.
    case("a pipeline PR with pr-rules red: no queue (LR-181)", [f"{R}/tools/x.sh"], False, None, checks=("ci", "guards"), failed=("pr-rules",)),
    case("a pipeline PR with no pr-rules run yet: no queue (LR-181)", [".mergify.yml"], False, None, checks=("ci", "guards")),
    case("a records PR with pr-rules green (its rule steps skipped): records (LR-181)", [f"{R}/STATE.md"], True, "records", checks=("ci", "pr-rules")),
    case("a records PR with pr-rules red: no queue (LR-181)", [f"{R}/STATE.md"], True, None, checks=("ci",), failed=("pr-rules",)),
    case("a qa verdict with pr-rules missing: no queue (LR-181)", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: C1.1 Works", checks=("ci",)),
    case("a look-alike name: STATE.md.bak", [f"{R}/STATE.md.bak"], False, "product"),
    case("a look-alike place: STATE.md outside product/", [f"{A}/STATE.md"], False, "product", checks=F),
    case("records without the review label: no queue", [f"{R}/STATE.md"], True, None, labels=()),
    case("records with ci not green: no queue", [f"{R}/STATE.md"], True, None, checks=()),
    case("records against another base: no queue", [f"{R}/STATE.md"], True, None, base="lead/x"),
    case("a draft records PR: no queue (a draft runs no check, #875)", [f"{R}/STATE.md"], True, None, draft=True),
    case("app code without queue-fresh (B194): no queue", [f"{A}/api/src/demo.ts"], False, None),
    case("code without the review label: no queue", [f"{A}/api/src/core.ts"], False, None, labels=()),
    # B170a (#1545): a change to the XFA engine also needs the xfa-engine workflow's check green (Lead 18, 11 Nov).
    case("an XFA engine change with xfa-engine green: product", ["packages/xfa-engine/src/x.ts"], False, "product",
         checks=("ci", "xfa-engine", "pr-rules")),
    case("an XFA engine change without the xfa-engine check: no queue", ["packages/xfa-engine/src/x.ts"], False, None),
    case("the xfa-engine workflow itself without its check: no queue", [".github/workflows/xfa-engine.yml"], False, None),
    # The label alone routes: a hand-added "records" on code joins records (lowest priority; its batch still runs ci,
    # and change-kind.sh calls it code, so every suite runs), never a product batch.
    case("a hand-added records label on code: records, behind every product PR", [f"{A}/api/src/core.ts"], None, "records",
         labels=("review: approved", "records")),
    case("ENF-782a: app code whose completes-ready failed (a part of its Completes: item missing) waits", [f"{A}/api/src/x.ts"], False, None, checks=F, failed=("completes-ready",)),
    # P-863 (founder A461): the product brake holds a pipeline (lab) PR, never a product one; a Fixes main: PR (P-214) passes.
    case("P-863: a pipeline PR while the product brake is on (product-brake failure): no queue", [f"{R}/tools/x.sh"], False, None,
         checks=("ci", "pr-rules", "guards"), failed=(BRAKE,)),
    case("P-863: a pipeline PR before product-brake has run: no queue (fails closed)", [".mergify.yml"], False, None, checks=("ci", "pr-rules", "guards")),
    case("P-863: a fix to the brake itself (a Fixes main: line and product-brake.py changed, P-214) passes the brake", [f"{R}/tools/product-brake.py"], False, "pipeline",
         checks=("ci", "pr-rules", "guards"), failed=(BRAKE,), body="Plan.\nFixes main: the brake reads no merges\nDone when: x"),
    case("P-863: a Fixes main: line on a PR that changes none of the brake or queue files does not pass the brake (review round 1)", [f"{R}/tools/x.sh"], False, None,
         checks=("ci", "pr-rules", "guards"), failed=(BRAKE,), body="Fixes main: guards part 1/8 red on main"),
    case("P-863: a change to .mergify.yml without a Fixes main: line does not pass the brake", [".mergify.yml"], False, None,
         checks=("ci", "pr-rules", "guards"), failed=(BRAKE,)),
    case("P-863: 'Fixes main: none' does not pass the brake", [".mergify.yml"], False, None,
         checks=("ci", "pr-rules", "guards"), failed=(BRAKE,), body="Fixes main: none"),
    case("P-863: a product PR while the brake is on: product (the brake never holds product)", [f"{A}/api/src/x.ts"], False, "product",
         checks=("ci", "queue-fresh", "pr-rules"), failed=(BRAKE,)),
    case("P-863: a lab-titled PR with one studio file while the brake is on: no queue (fresh review)", [f"{R}/tools/x.sh", f"{A}/tools/y.mjs"], False, None,
         "tooling: lab LR-200 — x", checks=("ci", "queue-fresh", "pr-rules"), failed=(BRAKE,)),
    case("P-863: the same lab PR with the brake off: product (behind product PRs there, lab-last)", [f"{R}/tools/x.sh", f"{A}/tools/y.mjs"], False, "product",
         "pipeline: P-857 — x", checks=("ci", "queue-fresh", "pr-rules", BRAKE)),
    # P-893 (founder A578): claude[bot]'s approval with the status claude-approve on the head stands in for the label in the
    # records and pipeline queues only; app code never takes it; an approval without the status (an older head) never.
    case("P-893: a tool PR with claude[bot]'s approval and claude-approve on the head, no label: pipeline", [f"{R}/tools/x.sh"], False, "pipeline",
         labels=(), checks=G + (CLA,), approved=("claude[bot]",)),
    case("P-893: a records PR with claude[bot]'s approval and claude-approve on the head, no label: records", [f"{R}/STATE.md"], True, "records",
         labels=(), checks=("ci", "pr-rules", CLA), approved=("claude[bot]",)),
    case("P-893: app code with only claude[bot]'s approval and claude-approve: no queue", [f"{A}/api/src/x.ts"], False, None,
         labels=(), checks=F + (CLA,), approved=("claude[bot]",)),
    case("P-893: a tool plus app code with only claude[bot]'s approval: no queue", [f"{R}/tools/x.sh", f"{A}/api/src/x.ts"], False, None,
         labels=(), checks=F + ("guards", CLA, BRAKE), approved=("claude[bot]",)),
    case("P-893: claude[bot]'s approval of an older head (no claude-approve on this head): no queue", [".mergify.yml"], False, None,
         labels=(), checks=G, approved=("claude[bot]",)),
    case("P-893: claude-approve without claude[bot]'s approval: no queue", [f"{R}/tools/x.sh"], False, None,
         labels=(), checks=G + (CLA,)),
    case("P-893: another account's approval with claude-approve: no queue", [f"{R}/STATE.md"], True, None,
         labels=(), checks=("ci", "pr-rules", CLA), approved=("someone",)),
]


def merge_order(cfg, prs):
    """P-863 (1): the order waiting PRs merge in, as Mergify takes them: by queue (the first listed first), then the PRs
    a top-level priority rule marks high, then the oldest first. Returns the PR numbers; a PR in no queue is left out."""
    qs = [q["name"] for q in cfg["queue_rules"]]; rules = cfg.get("priority_rules") or []
    def rank(pr):   # the first rule that holds sets the priority (high 0, medium 1, low 2); none: medium
        r = next((r for r in rules if all(holds(c, pr) for c in r.get("conditions") or [])), {})
        return {"high": 0, "low": 2}.get(r.get("priority"), 1)
    got = [(qs.index(q), rank(pr), pr["age"], pr["n"]) for pr in prs for q in [queue_of(cfg, pr)] if q]
    return [n for *_, n in sorted(got)]


def planted_order(cfg):
    """P-863 (1), planted: an old pipeline PR that even fixes main (high priority), an old lab PR with one studio file
    (it joins the product queue), a records PR and a newer product PR wait together, the brake off; the product PR merges
    first, the lab PR in the product queue next (low priority there), then the pipeline PR, the records PR last."""
    base = {"title": "x", "label": ["review: approved"], "check-failure": [], "draft": False, "base": "main", "head": "h", "approved-reviews-by": []}
    prs = [dict(base, n=1, age=1, files=[f"{R}/tools/x.sh"], body="Fixes main: guards red", **{"check-success": list(G)}),
           dict(base, n=2, age=2, files=[f"{R}/STATE.md"], body="", label=["review: approved", LABEL], **{"check-success": ["ci", "pr-rules"]}),
           dict(base, n=4, age=0, files=[f"{R}/tools/x.sh", f"{A}/tools/y.mjs"], body="", title="tooling: lab LR-200 — x",
                **{"check-success": list(F) + [BRAKE]}),
           dict(base, n=3, age=3, files=[f"{A}/api/src/x.ts"], body="", **{"check-success": list(F)})]
    try:
        got = merge_order(cfg, prs)
    except (ValueError, re.error, KeyError) as e:
        return [f"P-863 planted merge order cannot be worked out ({e})"]
    return [] if got == [3, 4, 1, 2] else [f"P-863 planted merge order is {got}: want the newer product PR #3 first, then the "
                                           "older lab PR #4 in the product queue, the older pipeline PR #1 (even with Fixes main), "
                                           "then records #2 (product before lab and pipeline)"]


def brake_rule(cfg):
    """P-863 (3): the pipeline queue needs the status product-brake, or a Fixes main: line; product never needs it."""
    out = []
    for q in cfg.get("queue_rules", []):
        has = any(BRAKE in str(c) for c in q.get("queue_conditions", []))
        if q.get("name") in ("pipeline", "product") and not has:
            out.append(f"queue {q.get('name')}: queue_conditions lack the product-brake condition (P-863)")
        if q.get("name") not in ("pipeline", "product") and has:
            out.append(f"queue {q.get('name')}: needs product-brake, which only holds lab and pipeline PRs (P-863)")
    if not any(r.get("name") == "lab-last" and r.get("priority") == "low" for r in cfg.get("priority_rules") or []):
        out.append("priority_rules: no low-priority 'lab-last' rule (a lab PR in the product queue waits behind product, P-863)")
    return out


def labelled(c, have_script):
    """The PR as Mergify sees it: with "records" when the definition calls its files records."""
    pr = copy.deepcopy(c["pr"])
    if c["record"] is None: return pr, None
    got = is_records(pr["files"]) if have_script else c["record"]
    note = None if got == c["record"] else f"records-only.sh is-records says {got}, the case expects {c['record']}"
    if got and LABEL not in pr["label"]: pr["label"].append(LABEL)
    return pr, note


def problems(cfg, have_script):
    """Every way this configuration breaks B119; an empty list means it holds."""
    out = []
    qs = cfg.get("queue_rules", [])
    names = [q.get("name") for q in qs]
    # P-861 (LR-172): product ahead of pipeline again (P-827's one-time "pipeline first" ended).
    if names != ["verdicts", "product", "pipeline", "records"]:
        out.append(f"queue order is {names}: want verdicts, product, pipeline, records (the first listed has the highest "
                   "priority; qa verdicts first (P-664), product ahead of pipeline (P-861), records last)")
    for q in qs:
        conds = [c.replace(" ", "") for c in q.get("queue_conditions", []) if isinstance(c, str)]
        # LR-181 (enforcement audit, P-214): pr-rules gates every queue, not only product.
        for need in ("base = main", "check-success = ci", "check-success = pr-rules"):
            if need.replace(" ", "") not in conds:
                out.append(f"queue {q.get('name')}: queue_conditions lack {need!r} (no gate removed)")
        # The review gate (P-893): the label alone in verdicts and product (app code: the reviewer agent's Approve, never
        # claude[bot]'s); in records and pipeline the label or, exactly, claude[bot]'s approval with the status claude-approve.
        allc = q.get("queue_conditions", [])
        if q.get("name") in ("records", "pipeline"):
            if CLAUDE_ROUTE not in allc:
                out.append(f"queue {q.get('name')}: queue_conditions lack the review gate {CLAUDE_ROUTE!r} (P-893)")
        elif "label=review:approved" not in conds:
            out.append(f"queue {q.get('name')}: queue_conditions lack 'label = review: approved' (no gate removed)")
        if q.get("name") not in ("records", "pipeline") and any(("claude[bot]" in str(c) or CLA in str(c)) for c in allc):
            out.append(f"queue {q.get('name')}: takes claude[bot]'s approval, which never counts outside records and pipeline (P-893 (2))")
        if "check-success = ci" not in [c.strip() for c in q.get("merge_conditions", []) if isinstance(c, str)]:
            out.append(f"queue {q.get('name')}: merge_conditions lack 'check-success = ci' (the batch is tested)")
        # Each queue carries its own label guard, not only by being listed after the others (defence in depth).
        want = "label=records" if q.get("name") in ("records", "verdicts") else "-label=records"
        if want not in conds:
            out.append(f"queue {q.get('name')}: queue_conditions lack {want!r}")
        if q.get("name") == "verdicts":   # P-664: only qa verdict records go first
            for need in ("title~=^qa:", r"files~=qa/CAPABILITIES\.md$"):
                if need not in conds:
                    out.append(f"queue verdicts: queue_conditions lack {need!r} (only qa verdict records go first)")
            if q.get("allow_checks_interruption"):
                out.append("queue verdicts: allow_checks_interruption set (a verdict must not restart a running batch)")
        if q.get("name") == "pipeline" and q.get("allow_checks_interruption"):   # P-827, P-861: never restarting a product batch
            out.append("queue pipeline: allow_checks_interruption set (a pipeline PR must not restart a running product batch)")
        if "-draft" not in conds:   # every queue refuses drafts (P-371 (1)); records alone before D1
            out.append(f"queue {q.get('name')}: queue_conditions lack '-draft'")
    # OS-50 (P-733, P-820): near-Proven product PRs first. The product queue's priority rule "near-proven" holds for a body
    # with a "Completes: R1.<n>" line (as item-proof.mjs reads it) and for no other body; it never restarts a running batch.
    out += near_proven(cfg)
    out += fixes_main(cfg)
    out += guards_required(cfg)
    out += planted_order(cfg) + brake_rule(cfg)
    # P-717 (a), P-861: with product listed before pipeline, product's own pipeline-path exclusion is what keeps a
    # pipeline-only PR out of a product batch; it is the same pattern pipeline selects with, so no PR falls between them.
    paths = {q.get("name"): [c.replace(" ", "") for c in q.get("queue_conditions", []) if isinstance(c, str)
                             and c.replace(" ", "").lstrip("-").startswith("files~=^(?!")] for q in qs}
    prod = [c[len("files~="):] for c in paths.get("product", []) if c.startswith("files~=")]
    pipe = [c[len("-files~="):] for c in paths.get("pipeline", []) if c.startswith("-files~=")]
    if not prod:
        out.append("queue product: queue_conditions lack the pipeline-path exclusion 'files ~= ^(?!(...))' (P-717 (a))")
    elif pipe and prod != pipe:
        out.append("queue product and pipeline: their pipeline-path patterns differ, so a PR can fall between them")
    for c in CASES:
        try:
            pr, note = labelled(c, have_script)
            got = queue_of(cfg, pr)
        except (ValueError, re.error) as e:
            out.append(f"{c['what']}: {e}"); continue
        if note: out.append(f"{c['what']}: {note}")
        elif got != c["want"]: out.append(f"{c['what']}: joins {got!r}, want {c['want']!r}")
    return out


FIXES = [("Fixes main: run 19912 red fast", True), ("**Fixes main:** guards red on main", True), ("- Fixes main: #3953", True),
         ("> Fixes main: fast", True), ("Plan.\nFixes main: red main 27 Nov\nDone when: x", True), ("fixes main: guards", True),
         ("Fixes main: none", False), ("Fixes main: n/a", False), ("Fixes main: No", False), ("Fixes main:", False),
         ("Fixes main:\nDone when: x", False), ("no such line", False), ("this PR fixes main: in prose", False),
         ("Completes: R1.5", False), ("1. Fixes main: fast red", True), ("Fixes main: no-op revert of #3950", True),
         ("**Fixes main:** none", False), ("**Fixes main:** n/a", False), ("Fixes main: **none**", False),
         ("Fixes main: `none`", False), ("Fixes main: _no_", False), ("Fixes main: **", False)]


def fixes_main(cfg):
    """F2 (P-853, P-214): the top-level priority rule fixes-main (Mergify refuses priority_rules inside a queue rule, #3825)."""
    out = [f"queue {q.get('name')}: has priority_rules, which Mergify refuses inside a queue rule (put them at the top level)"
           for q in cfg.get("queue_rules", []) if "priority_rules" in q]
    rules = [r for r in cfg.get("priority_rules") or [] if isinstance(r, dict) and r.get("name") == "fixes-main"]
    if not rules:
        return out + ["priority_rules: no rule 'fixes-main' at the top level (F2: a PR that fixes main goes first)"]
    r = rules[0]; conds = r.get("conditions") or []
    if r.get("priority") != "high":   # medium is Mergify's default: no priority at all
        out.append(f"priority rule fixes-main has priority {r.get('priority')!r}, not high")
    if r.get("allow_checks_interruption") is not False:
        out.append("priority rule fixes-main does not set allow_checks_interruption: false (it must not restart a running batch)")
    if not conds:
        return out + ["priority rule fixes-main has no conditions (every PR would go first)"]
    try:
        for body, want in FIXES:
            if all(holds(c, {"body": body, "label": ["review: approved"]}) for c in conds) != want:
                out.append(f"priority rule fixes-main {'misses' if want else 'takes'} the body {body!r}")
        if all(holds(c, {"body": "Fixes main: fast", "label": ["records"]}) for c in conds):
            out.append("priority rule fixes-main takes a records PR (it needs -label = records)")
    except (ValueError, re.error) as e:
        out.append(f"priority rule fixes-main cannot be read ({e})")
    return out


def _glob(g):
    """A GitHub Actions paths filter glob as a regex: ** any characters, * any but a slash."""
    o, i = "", 0
    while i < len(g):
        if g.startswith("**", i): o += ".*"; i += 2
        elif g[i] == "*": o += "[^/]*"; i += 1
        else: o += re.escape(g[i]); i += 1
    return re.compile(o + r"\Z")


def guards_required(cfg):
    """F4 (P-853): the queue pipeline needs the aggregate check guards whenever guards.yml runs on the PR."""
    pipe = next((q for q in cfg.get("queue_rules", []) if q.get("name") == "pipeline"), {})
    pats = []
    for c in pipe.get("queue_conditions", []):
        subs = c.get("or") if isinstance(c, dict) and list(c) == ["or"] else None
        if not isinstance(subs, list) or not all(isinstance(x, str) for x in subs): continue
        subs = [x.replace(" ", "") for x in subs]
        if "check-success=guards" in subs and len(subs) == 2:
            pats += [x[len("-files~="):] for x in subs if x.startswith("-files~=")]
    if len(pats) != 1:
        return ["queue pipeline: queue_conditions lack 'or: [check-success = guards, -files ~= <guards.yml paths>]' (F4)"]
    try:
        wf = yaml.safe_load(open(os.path.join(ROOT, ".github/workflows/guards.yml"), encoding="utf-8"))
        on = wf.get("on", wf.get(True)) or {}
        globs = on["pull_request"]["paths"]
        rx = re.compile(pats[0])
    except (OSError, KeyError, TypeError, AttributeError, yaml.YAMLError, re.error) as e:
        return [f"queue pipeline: the guards rule cannot be compared with guards.yml's paths ({e}) (F4)"]
    files = subprocess.run(["git", "-C", ROOT, "ls-files", "-z"], capture_output=True, text=True).stdout.split("\0")
    probes = {g.replace("**", "p/q.x").replace("*", "p") for g in globs}   # a glob with no tracked file under it (review m2)
    files = sorted({f for f in files if f} | probes | {"x/" + g for g in probes})   # "x/…": an unanchored regex takes it
    gx = [_glob(g) for g in globs]
    out = []
    for f in files:
        want, got = any(x.match(f) for x in gx), rx.search(f) is not None
        if want != got:
            out.append(f"queue pipeline: the guards rule {'misses' if want else 'takes'} {f} "
                       f"({'guards.yml runs on it' if want else 'guards.yml does not run on it'}) (F4)")
            if len(out) >= 5: break
    return out


NEAR = [("Completes: R1.10", True), ("**Completes:** R1.5, R1.6", True), ("- Completes: R1.3", True),
        ("> Completes: R1.42", True), ("Plan.\nCompletes: R1.77\nDone when: x", True),
        ("Completes: none", False), ("no completes line", False), ("Completes R1.4 (no colon)", False),
        ("the PR says Completes: R1.4 in prose", False), ("Completes: OS-50", False)]


def near_proven(cfg):
    """OS-50: the top-level priority rule near-proven (Mergify refuses priority_rules inside a queue rule, #3825)."""
    out = [f"queue {q.get('name')}: has priority_rules, which Mergify refuses inside a queue rule (put them at the top level)"
           for q in cfg.get("queue_rules", []) if "priority_rules" in q]
    rules = [r for r in cfg.get("priority_rules") or [] if r.get("name") == "near-proven"]
    if not rules:
        return out + ["priority_rules: no rule 'near-proven' at the top level (OS-50: a PR that completes an R1 item goes first)"]
    r = rules[0]
    if r.get("priority") != "high":   # medium is Mergify's default: no priority at all (round 1 m2 of #3825)
        out.append(f"queue product: priority rule near-proven has priority {r.get('priority')!r}, not high")
    if r.get("allow_checks_interruption") is not False:
        out.append("queue product: priority rule near-proven does not set allow_checks_interruption: false (it must not restart a running batch)")
    for body, want in NEAR:
        try:
            got = all(holds(c, {"body": body, "label": ["review: approved"]}) for c in r.get("conditions") or [])
        except (ValueError, re.error) as e:
            out.append(f"queue product: priority rule near-proven cannot be read ({e})"); break
        if not r.get("conditions"):
            out.append("queue product: priority rule near-proven has no conditions (every PR would go first)"); break
        if got != want:
            out.append(f"queue product: priority rule near-proven {'misses' if want else 'takes'} the body {body!r}")
    try:
        if all(holds(c, {"body": "Completes: R1.10", "label": ["records"]}) for c in r.get("conditions") or []):
            out.append("queue product: priority rule near-proven takes a records PR (it needs -label = records)")
    except (ValueError, re.error) as e:
        out.append(f"queue product: priority rule near-proven cannot be read ({e})")
    return out


def mutations(cfg):
    """Broken copies of the configuration, each of which the check must refuse."""
    def drop(qname, test):
        c = copy.deepcopy(cfg)
        for q in c["queue_rules"]:
            if q["name"] == qname:
                q["queue_conditions"] = [x for x in q["queue_conditions"] if not (isinstance(x, str) and test(x.replace(" ", "")))]
        return c
    def reorder(c):
        c = copy.deepcopy(c); c["queue_rules"] = c["queue_rules"][-1:] + c["queue_rules"][:-1]; return c
    def no_records(c):
        c = copy.deepcopy(c); c["queue_rules"] = [q for q in c["queue_rules"] if q["name"] != "records"]; return c
    def flip(c):   # records takes the unlabelled PRs and the product queues the labelled ones
        c = copy.deepcopy(c)
        for q in c["queue_rules"]:
            q["queue_conditions"] = [("-label=records" if x.replace(" ", "") == "label=records" else "label = records")
                                     if isinstance(x, str) and x.replace(" ", "") in ("label=records", "-label=records") else x
                                     for x in q["queue_conditions"]]
        return c
    def no_xfa(c):   # B170a: an engine change no longer needs the engine's own check
        c = copy.deepcopy(c)
        for q in c["queue_rules"]:
            q["queue_conditions"] = [x for x in q["queue_conditions"] if not (isinstance(x, dict) and "xfa-engine" in str(x))]
        return c
    def interrupt(c, name="verdicts"):
        c = copy.deepcopy(c)
        for q in c["queue_rules"]:
            if q["name"] == name: q["allow_checks_interruption"] = True
        return c
    def other_paths(c):   # product's pipeline exclusion drifts from pipeline's pattern
        c = copy.deepcopy(c)
        for q in c["queue_rules"]:
            if q["name"] == "product":
                q["queue_conditions"] = [x.replace("AGENTS", "AGENTZ") if isinstance(x, str) and x.replace(" ", "").startswith("files~=^(?!") else x
                                         for x in q["queue_conditions"]]
        return c
    def swap01(c):
        c = copy.deepcopy(c); c["queue_rules"][0], c["queue_rules"][1] = c["queue_rules"][1], c["queue_rules"][0]; return c
    def swap12(c):
        c = copy.deepcopy(c); c["queue_rules"][1], c["queue_rules"][2] = c["queue_rules"][2], c["queue_rules"][1]; return c
    def prio(c, fn):   # OS-50: a changed near-proven rule (top level)
        c = copy.deepcopy(c); fn(c); return c
    def inqueue(c):   # the rule moved back inside the product queue, where Mergify refuses it (#3825)
        c = copy.deepcopy(c)
        for q in c["queue_rules"]:
            if q["name"] == "product": q["priority_rules"] = c.pop("priority_rules")
        return c
    def fm_change(c, fn):   # F2: a changed fixes-main rule (top level); not named prio (#3825's helper)
        c = copy.deepcopy(c); fn(next(r for r in c["priority_rules"] if r["name"] == "fixes-main")); return c
    def fm_drop(c):
        c = copy.deepcopy(c); c["priority_rules"] = [r for r in c["priority_rules"] if r["name"] != "fixes-main"]; return c
    def fm_inqueue(c):   # the rule moved inside the pipeline queue, where Mergify refuses it (#3825)
        c = copy.deepcopy(c); r = next(r for r in c["priority_rules"] if r["name"] == "fixes-main")
        c["priority_rules"].remove(r)
        next(q for q in c["queue_rules"] if q["name"] == "pipeline")["priority_rules"] = [r]
        return c
    def guards_or(c, fn):   # F4: the pipeline queue's guards condition changed
        c = copy.deepcopy(c)
        q = next(q for q in c["queue_rules"] if q["name"] == "pipeline")
        q["queue_conditions"] = [y for y in (fn(x) if isinstance(x, dict) and "check-success=guards" in str(x).replace(" ", "") else x
                                             for x in q["queue_conditions"]) if y is not None]
        return c
    def narrow(x):   # guards required only for .mergify.yml
        return {"or": [s if s.startswith("check") else "-files ~= ^\\.mergify\\.yml$" for s in x["or"]]}
    def brake(c, fn):   # P-863: the pipeline queue's product-brake condition changed
        c = copy.deepcopy(c)
        q = next(q for q in c["queue_rules"] if q["name"] == "pipeline")
        q["queue_conditions"] = [y for y in (fn(x) if BRAKE in str(x) else x for x in q["queue_conditions"]) if y is not None]
        return c
    def product_brake(c):   # the product queue's lab-title brake clause removed
        c = copy.deepcopy(c); q = next(q for q in c["queue_rules"] if q["name"] == "product")
        q["queue_conditions"] = [x for x in q["queue_conditions"] if BRAKE not in str(x)]; return c
    def no_lab_last(c):
        c = copy.deepcopy(c); c["priority_rules"] = [r for r in c["priority_rules"] if r["name"] != "lab-last"]; return c
    def review_gate(c, name, fn):   # P-893: the review gate of one queue changed (string or the claude[bot] route)
        c = copy.deepcopy(c); q = next(q for q in c["queue_rules"] if q["name"] == name)
        q["queue_conditions"] = [y for y in (fn(x) if (x == CLAUDE_ROUTE or (isinstance(x, str) and x.replace(" ", "") == "label=review:approved")) else x
                                             for x in q["queue_conditions"]) if y is not None]
        return c
    def no_verdicts(c):
        c = copy.deepcopy(c); c["queue_rules"] = [q for q in c["queue_rules"] if q["name"] != "verdicts"]; return c
    return [
        ("product lets records in (-label=records removed)", drop("product", lambda x: x == "-label=records")),
        ("records lets unlabelled PRs in (label = records removed)", drop("records", lambda x: x == "label=records")),
        ("records skips green ci", drop("records", lambda x: x.startswith("check-success"))),
        ("records skips the review label", review_gate(cfg, "records", lambda x: None)),
        ("pipeline skips the review label (P-893)", review_gate(cfg, "pipeline", lambda x: None)),
        ("P-893: product takes claude[bot]'s approval (app code)", review_gate(cfg, "product", lambda x: copy.deepcopy(CLAUDE_ROUTE))),
        ("P-893: verdicts takes claude[bot]'s approval", review_gate(cfg, "verdicts", lambda x: copy.deepcopy(CLAUDE_ROUTE))),
        ("P-893: records' claude[bot] route drops the exact-head status", review_gate(cfg, "records", lambda x: {"or": ["label = review: approved", "approved-reviews-by = claude[bot]"]})),
        ("P-893: pipeline's claude[bot] route drops approved-reviews-by", review_gate(cfg, "pipeline", lambda x: {"or": ["label = review: approved", "check-success = claude-approve"]})),
        ("P-893: pipeline's claude[bot] route takes anyone's approval", review_gate(cfg, "pipeline", lambda x: {"or": ["label = review: approved", {"and": ["approved-reviews-by ~= .", "check-success = claude-approve"]}]})),
        ("records accepts drafts", drop("records", lambda x: x == "-draft")),
        ("product accepts drafts", drop("product", lambda x: x == "-draft")),
        ("product drops base = main", drop("product", lambda x: x == "base=main")),
        ("product skips green ci", drop("product", lambda x: x.startswith("check-success"))),
        ("product skips the review label", drop("product", lambda x: x.startswith("label=review"))),
        ("records drops base = main", drop("records", lambda x: x == "base=main")),
        ("the label conditions are flipped", flip(cfg)),
        ("records listed first (higher priority than product)", reorder(cfg)),
        ("no records queue", no_records(cfg)),
        ("product drops the xfa-engine gate", no_xfa(cfg)),
        ("verdicts drops label = records (P-664)", drop("verdicts", lambda x: x == "label=records")),
        ("verdicts drops the qa: title condition (P-664)", drop("verdicts", lambda x: x.startswith("title"))),
        ("verdicts drops the CAPABILITIES.md condition (P-664)", drop("verdicts", lambda x: x.startswith("files"))),
        ("verdicts accepts drafts (P-664)", drop("verdicts", lambda x: x == "-draft")),
        ("verdicts interrupts running checks (P-664)", interrupt(cfg)),
        ("product takes pipeline-only PRs (P-717 (a))", drop("product", lambda x: x.startswith("files~="))),
        ("pipeline takes PRs with app code (P-717 (a))", drop("pipeline", lambda x: x.startswith("-files~=^(?!"))),
        ("pipeline skips green ci", drop("pipeline", lambda x: x.startswith("check-success"))),
        ("pipeline skips pr-rules (LR-181)", drop("pipeline", lambda x: x == "check-success=pr-rules")),
        ("records skips pr-rules (LR-181)", drop("records", lambda x: x == "check-success=pr-rules")),
        ("verdicts skips pr-rules (LR-181)", drop("verdicts", lambda x: x == "check-success=pr-rules")),
        ("pipeline listed before product (P-861)", swap12(cfg)),
        ("product's pipeline-path pattern differs from pipeline's (P-717 (a))", other_paths(cfg)),
        ("pipeline interrupts running checks (P-827)", interrupt(cfg, "pipeline")),
        ("verdicts listed after product (P-664)", swap01(cfg)),
        ("no verdicts queue (P-664)", no_verdicts(cfg)),
        ("no top-level near-proven priority rule (OS-50)", prio(cfg, lambda q: q.pop("priority_rules", None))),
        ("near-proven inside the product queue, where Mergify refuses it (#3825)", inqueue(cfg)),
        ("near-proven takes records PRs (OS-50)", prio(cfg, lambda q: q["priority_rules"][0].update({"conditions": [q["priority_rules"][0]["conditions"][0]]}))),
        ("near-proven interrupts running checks (OS-50)", prio(cfg, lambda q: q["priority_rules"][0].update({"allow_checks_interruption": True}))),
        ("near-proven matches any body (OS-50)", prio(cfg, lambda q: q["priority_rules"][0].update({"conditions": ["body ~= ."]}))),
        ("near-proven matches Completes anywhere in prose (OS-50)", prio(cfg, lambda q: q["priority_rules"][0].update({"conditions": ["body ~= Completes:\\s*R1"]}))),
        ("near-proven at low priority (OS-50)", prio(cfg, lambda q: q["priority_rules"][0].update({"priority": "low"}))),
        ("no top-level fixes-main priority rule (F2)", fm_drop(cfg)),
        ("fixes-main inside the pipeline queue, where Mergify refuses it (F2, #3825)", fm_inqueue(cfg)),
        ("fixes-main interrupts running checks (F2)", fm_change(cfg, lambda r: r.update({"allow_checks_interruption": True}))),
        ("fixes-main without allow_checks_interruption: false (F2)", fm_change(cfg, lambda r: r.pop("allow_checks_interruption"))),
        ("fixes-main matches every PR (F2)", fm_change(cfg, lambda r: r.update({"conditions": ["body ~= ."]}))),
        ("fixes-main has no conditions (F2)", fm_change(cfg, lambda r: r.update({"conditions": []}))),
        ("fixes-main matches 'Fixes main' anywhere in prose (F2)", fm_change(cfg, lambda r: r.update({"conditions": ["body ~= (?i)Fixes main:\\s*\\S", "-label = records"]}))),
        ("fixes-main counts 'Fixes main: none' (F2)", fm_change(cfg, lambda r: r.update({"conditions": ["body ~= (?im)^[\\s>*-]*(\\*\\*|__)?Fixes main(\\*\\*|__)?\\s*:(\\*\\*|__)?[ \\t]*\\S", "-label = records"]}))),
        ("fixes-main takes records PRs (F2)", fm_change(cfg, lambda r: r.update({"conditions": [x for x in r["conditions"] if "records" not in x]}))),
        ("fixes-main at medium priority, Mergify's default (F2)", fm_change(cfg, lambda r: r.update({"priority": "medium"}))),
        ("pipeline drops the guards condition (F4)", guards_or(cfg, lambda x: None)),
        ("pipeline needs guards only for .mergify.yml (F4)", guards_or(cfg, narrow)),
        ("pipeline's guards condition needs ci instead of guards (F4)", guards_or(cfg, lambda x: {"or": [s.replace("guards", "ci") if s.startswith("check") else s for s in x["or"]]})),
        ("P-863: pipeline drops the product-brake condition", brake(cfg, lambda x: None)),
        ("P-863: the brake's exception lets every body through", brake(cfg, lambda x: {"or": [s if isinstance(s, str) else {"and": ["body ~= ."] + [c for c in s["and"] if c.startswith("files")]} for s in x["or"]]})),
        ("P-863: the brake's exception drops the brake-and-queue-files condition", brake(cfg, lambda x: {"or": [s if isinstance(s, str) else {"and": [c for c in s["and"] if c.startswith("body")]} for s in x["or"]]})),
        ("P-863: the brake has no exception (a Fixes main: PR waits too)", brake(cfg, lambda x: "check-success = product-brake")),
        ("P-863: the product queue drops the lab-title brake clause", product_brake(cfg)),
        ("P-863: no lab-last priority rule (a lab PR in the product queue goes ahead of older product PRs)", no_lab_last(cfg)),
        ("pipeline never needs guards (the files branch matches nothing) (F4)", guards_or(cfg, lambda x: {"or": [s if s.startswith("check") else "-files ~= ^$x" for s in x["or"]]})),
    ]


def main():
    global LABEL
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".mergify.yml")
    with open(path) as f:
        cfg = yaml.safe_load(f)
    have = True
    if not os.path.exists(IS_RECORDS):
        print(f"FAIL  {R}/tools/records-only.sh is missing: there is no definition of a record"); sys.exit(1)
    LABEL = subprocess.run(["bash", IS_RECORDS, "label"], capture_output=True, text=True, cwd=ROOT).stdout.strip()
    if LABEL != "records":
        print(f"FAIL  records-only.sh label prints {LABEL!r}; the queues select 'records'"); sys.exit(1)
    passed = failed = 0
    found = problems(cfg, have)
    for c in CASES:
        bad = [x for x in found if x.startswith(c["what"] + ":")]
        if bad: failed += 1; print(f"FAIL  {bad[0]}")
        else: passed += 1; print(f"PASS  {c['what']} → {c['want'] or 'no queue'}")
    rest = [x for x in found if not any(x.startswith(c["what"] + ":") for c in CASES)]
    for x in rest: failed += 1; print(f"FAIL  {x}")
    if not rest:
        passed += 1; print("PASS  order verdicts, product, pipeline, records (P-861); verdicts only qa verdict records; every queue keeps base main, the review label, green ci and green pr-rules (LR-181); the label guards; every queue refuses drafts; fixes-main PRs first, never interrupting (F2); pipeline needs guards on guards.yml's paths (F4); near-proven product PRs first, never interrupting (OS-50)")
    for what, broken in mutations(cfg):   # caught = the break adds a problem the real configuration does not have
        if set(problems(broken, have)) - set(found): passed += 1; print(f"PASS  caught: {what}")
        else: failed += 1; print(f"FAIL  not caught: {what}")
    print(f"{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
