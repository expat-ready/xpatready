#!/usr/bin/env python3
"""Which Mergify queue a pull request joins, read from .mergify.yml itself (B119, P-376 (1); rewritten for the switch,
founder 3 Dec 2026: the merge gate is built-in checks).

It evaluates the queue_conditions the way Mergify does (the first queue, in file order, whose conditions all hold; on a
list such as files or check-success, "attr=x" holds when any item equals x and "-attr=x" when none does) on fixed PRs,
and checks what every queue keeps: base main, no draft, a head in this repository (a fork's PR never queues by itself),
and the checks ci, pr-rules, pr-suites (P-822) and Claude Approvals green. No label queues a PR, except the label "urgent"
into the queue "urgent", and the one priority rule is urgent's (pipeline control plan, Lead 7, founder yes, 13 Dec).
Order (P-861): urgent (the label "urgent" on app code: batch of one, product's checks; first), verdicts (a "qa:" title,
every file a record or under product/qa/ or the studio's tests/, gates green when one is not a record; P-664 and the
pipeline control plan), product
(at least one file outside the pipeline and records paths, none risky), product-alone (L-PIPE8 P2: a permission, money or
migration path under prototype/, batch_size 1; PIPE-247d: or an R1 proof PR, its title naming an R1 item), pipeline (every file a pipeline path or a record, at least
one not a record; P-717 (a), P-847), records (every file a record). Records are told by their files: each fixed PR
lists its files, tools/records-only.sh is-records (the one definition of a record) must agree with the case, and the
queues must route by the same answer, so the regex in .mergify.yml and the definition cannot drift apart. B170a: a
change to the XFA engine also needs the check xfa-engine. No queue interrupts running checks.
Then it breaks the configuration on purpose and expects each break to be caught, so the check is shown to fail, not only
to pass. Runs no suite, US$0. It does not replace Mergify's own validation (the "Configuration changed" check on the PR).
  python3 -I product/screens/B119/check-queue-rules.py [path/to/.mergify.yml]
tools/check-mergify-scopes.sh runs it on every PR and batch (ci.yml, job fast).
"""
import copy, os, re, subprocess, sys

try:
    import yaml
except ImportError:
    print("PyYAML is missing; nothing was checked"); sys.exit(2)

P = "ai-workers/problem-1-pathway-setup-and-form-filling"
R = f"{P}/product"
COND = re.compile(r"^(-)?([a-z][a-z-]*)\s*(?:(~=|=)\s*(.*))?$")
LISTS = {"files", "label", "check-success", "check-failure"}
REPO = "expat-ready/xpatready"
APPROVALS = "Claude Approvals"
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


ALL = ("ci", "pr-rules", "pr-suites", "gates", APPROVALS, "wip-cap")  # gates: product queues need it since #6060 (Lead 72/73, 8 Dec); wip-cap: P-1093
NOCAP = tuple(c for c in ALL if c != "wip-cap")


def case(what, files, record, want, title="evidence: something", checks=ALL, draft=False, base="main",
         head="claude/keen-maxwell-x1", repo=REPO, labels=(), failed=(), body=""):
    return {"what": what, "record": record, "want": want,
            "pr": {"files": list(files), "title": title, "label": list(labels), "check-success": list(checks), "check-failure": list(failed),
                   "draft": draft, "base": base, "head": head, "head-repo-full-name": repo, "body": body}}


A = f"{P}/prototype/studio"
X = ALL + ("xfa-engine",)
CASES = [  # what, files, a record by records-only.sh's definition?, the queue it must join
    case("the daily records PR: STATE, DECISIONS, BACKLOG, RULES", [f"{R}/STATE.md", f"{R}/DECISIONS.md", f"{R}/BACKLOG.md", f"{R}/RULES.md"], True, "records", "lead: records 6 Nov"),
    case("qa notes with screenshots, a run's text and a built note: verdicts (a qa: title)", [f"{R}/qa/BUGS.md", f"{R}/qa/walks/x/shot.png", f"{R}/qa/runs/out.txt", f"{R}/qa/built/C1.3.md"], True, "verdicts", "qa: after-merge"),
    case("the same qa notes without a qa: title: records", [f"{R}/qa/BUGS.md", f"{R}/qa/runs/out.txt"], True, "records", "lead: records"),
    case("a screen's notes and its HTML board", [f"{R}/screens/12/build-notes.md", f"{R}/screens/12/board.html"], True, "records"),
    case("the way of working (a record under product/)", [f"{R}/WAY-OF-WORKING.md"], True, "records"),
    # P-664: qa verdict records first; only those.
    case("a qa verdict (qa: title, CAPABILITIES.md): verdicts", [f"{R}/qa/CAPABILITIES.md", f"{R}/qa/BUGS.md"], True, "verdicts", "qa: capability R1 — R1.9 Works"),
    case("qa records without CAPABILITIES.md: verdicts (pipeline control plan)", [f"{R}/qa/BUGS.md", f"{R}/qa/runs/out.txt"], True, "verdicts", "qa: after-merge lane log"),
    case("a qa PR with its own check and a history note, gates green: verdicts", [f"{P}/prototype/studio/tests/qa/check_qa_1.ts", f"{R}/history/qa-bugs-closed.md"], False, "verdicts", "qa: milestone GJ re-walk"),
    case("a qa PR with a metrics.json and a walk under tests/, gates green: verdicts", [f"{R}/qa/reports/x/metrics.json", f"{P}/prototype/studio/tests/qa/ui/journeys.cjs"], False, "verdicts", "qa: milestone UI lane 2"),
    case("a qa PR with test code and no gates run: no queue", [f"{P}/prototype/studio/tests/qa/check_qa_1.ts"], False, None, "qa: capability x", checks=("ci", "pr-rules", "pr-suites", APPROVALS)),
    case("qa records only, no gates run (docs: gates skipped): verdicts", [f"{R}/qa/BUGS.md"], True, "verdicts", "qa: x", checks=("ci", "pr-rules", "pr-suites", APPROVALS)),
    case("a qa: title on a test helper outside tests/: product", [f"{P}/prototype/studio/tools/walk.ts"], False, "product", "qa: walk helper"),
    case("a qa: title on a tool: pipeline", [f"{R}/tools/x.sh"], False, "pipeline", "qa: tool"),
    case("non-qa records touching CAPABILITIES.md: records", [f"{R}/qa/CAPABILITIES.md", f"{R}/STATE.md"], True, "records", "lead: records 17 Nov"),
    case("a qa: title on code touching CAPABILITIES.md: product", [f"{R}/qa/CAPABILITIES.md", f"{A}/web/src/App.tsx"], False, "product", "qa: fix and verdict"),
    case("a qa verdict draft: no queue", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: capability x", draft=True),
    case("a qa verdict without Claude Approvals: no queue", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: capability x", checks=("ci", "pr-rules", "pr-suites")),
    case("a qa verdict with pr-rules missing: no queue", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: C1.1 Works", checks=("ci", "pr-suites", APPROVALS)),
    case("records plus one app file: product", [f"{R}/STATE.md", f"{A}/api/src/core.ts"], False, "product"),
    case("app code alone: product", [f"{A}/api/src/demo.ts"], False, "product", "runtime: C4.11 — x"),
    case("app code with pr-rules not green: no queue", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-suites", APPROVALS), failed=("pr-rules",)),
    case("app code with pr-suites red: no queue (P-822)", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", APPROVALS), failed=("pr-suites",)),
    case("app code with no pr-suites run on its head: no queue (P-822)", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", APPROVALS)),
    case("records with no pr-suites run: no queue (its job is green when no suite is picked)", [f"{R}/STATE.md"], True, None, checks=("ci", "pr-rules", APPROVALS)),
    case("a pipeline PR with pr-suites red: no queue", [".mergify.yml"], False, None, checks=("ci", "pr-rules", APPROVALS), failed=("pr-suites",)),
    case("app code with no gates run on its head: no queue (#6060, L-PIPE9 P7)", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", "pr-suites", APPROVALS)),
    case("app code with ci not green: no queue", [f"{A}/api/src/demo.ts"], False, None, checks=("pr-rules", "pr-suites", APPROVALS)),
    case("app code with Claude Approvals red (a risky path, Code Review not passed): no queue", [f"{A}/prisma/schema/platform.prisma"], False, None, checks=("ci", "pr-rules", "pr-suites"), failed=(APPROVALS,)),
    case("the label review: approved without Claude Approvals: no queue (no label queues a PR)", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", "pr-suites"), labels=("review: approved",)),
    case("a pipeline PR with the label review: approved and no Claude Approvals: no queue", [".mergify.yml"], False, None, checks=("ci", "pr-rules", "pr-suites"), labels=("review: approved",)),
    case("a records PR with the label review: approved and no Claude Approvals: no queue", [f"{R}/STATE.md"], True, None, checks=("ci", "pr-rules", "pr-suites"), labels=("review: approved",)),
    case("app code from a fork, every check green: no queue (a member takes it through review)", [f"{A}/api/src/demo.ts"], False, None, repo="someone/xpatready"),
    case("records from a fork, every check green: no queue", [f"{R}/STATE.md"], True, None, repo="someone/xpatready"),
    case("a workflow from a fork, every check green: no queue", [".github/workflows/ci.yml"], False, None, repo="someone/xpatready"),
    case("a qa verdict from a fork: no queue", [f"{R}/qa/CAPABILITIES.md"], True, None, "qa: x", repo="someone/xpatready"),
    case("a qa script (.cjs) is not a record: product", [f"{R}/qa/walks/x/walk.cjs"], False, "product"),
    case("a JSON file under screens/ is not a record: product", [f"{R}/screens/12/fixture.json"], False, "product"),
    case("a tool under product/tools/, even a .md: pipeline (P-717 (a))", [f"{R}/tools/typecheck-known.txt", f"{R}/tools/reviewer-test-runs.md"], False, "pipeline"),
    case("the merge queue file itself: pipeline", [".mergify.yml"], False, "pipeline"),
    case("a workflow: pipeline", [".github/workflows/ci.yml"], False, "pipeline"),
    case("a skill: pipeline", [".claude/skills/next/SKILL.md"], False, "pipeline"),
    case("agent rules and a git hook: pipeline", ["AGENTS.md", "CLAUDE.md", ".githooks/pre-push"], False, "pipeline"),
    case("a workflow plus app code: product (one non-pipeline file is enough)", [".github/workflows/ci.yml", f"{A}/api/src/core.ts"], False, "product"),
    case("a tool plus a record: pipeline (P-847), never product or records", [f"{R}/tools/x.sh", f"{R}/STATE.md"], False, "pipeline"),
    case("a tool, a record and app code: product (app code never in pipeline)", [f"{R}/tools/x.sh", f"{R}/STATE.md", f"{A}/web/src/App.tsx"], False, "product"),
    case("a look-alike pipeline path: tools/ outside product/: product", [f"{A}/tools/gate-b.mjs"], False, "product"),
    case("a look-alike name: STATE.md.bak: product", [f"{R}/STATE.md.bak"], False, "product"),
    case("a look-alike place: STATE.md outside product/: product", [f"{A}/STATE.md"], False, "product"),
    case("a pipeline PR with pr-rules red: no queue", [f"{R}/tools/x.sh"], False, None, checks=("ci", "pr-suites", APPROVALS), failed=("pr-rules",)),
    case("a pipeline PR with Claude Approvals red: no queue", [".github/workflows/ci.yml"], False, None, checks=("ci", "pr-rules", "pr-suites"), failed=(APPROVALS,)),
    case("a records PR with pr-rules red: no queue", [f"{R}/STATE.md"], True, None, checks=("ci", "pr-suites", APPROVALS), failed=("pr-rules",)),
    case("records with ci not green: no queue", [f"{R}/STATE.md"], True, None, checks=("pr-rules", "pr-suites", APPROVALS)),
    case("records against another base: no queue", [f"{R}/STATE.md"], True, None, base="lead/x"),
    case("a draft records PR: no queue", [f"{R}/STATE.md"], True, None, draft=True),
    case("a draft pipeline PR: no queue", [".mergify.yml"], False, None, draft=True),
    # B170a (#1545): a change to the XFA engine also needs the xfa-engine workflow's check green.
    case("an XFA engine change with xfa-engine green: product", ["packages/xfa-engine/src/x.ts"], False, "product", checks=X),
    case("an XFA engine change without the xfa-engine check: no queue", ["packages/xfa-engine/src/x.ts"], False, None),
    case("the xfa-engine workflow itself with its check: pipeline", [".github/workflows/xfa-engine.yml"], False, "pipeline", checks=X),
    case("the xfa-engine workflow itself without its check: no queue", [".github/workflows/xfa-engine.yml"], False, None),
    # L-PIPE8 P2 (Lead 56, 8 Dec): permission, money and migration paths under prototype/ batch alone.
    case("an auth path (platform/identity): product-alone, a batch of one", [f"{A}/api/src/platform/identity/guard.ts"], False, "product-alone", "runtime: x"),
    case("a permission screen: product-alone", [f"{A}/web/src/modules/platform/permissions/page.tsx"], False, "product-alone"),
    case("a migration folder: product-alone", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql", f"{A}/prisma/schema/cases.prisma"], False, "product-alone"),
    case("a money path with plain app code: product-alone", [f"{A}/api/src/client-money/ledger.ts", f"{A}/web/src/App.tsx"], False, "product-alone"),
    case("fees as a word: product-alone; coffee is not: product", [f"{A}/api/src/fees.ts"], False, "product-alone"),
    case("a file named coffee is not fees: product", [f"{A}/api/src/coffee.ts"], False, "product"),
    case("a run record whose hash holds fee is not fees (review N2): product", [f"{P}/prototype/p2/runs/studio-document-read-37fee456.json"], False, "product"),
    case("a record named for money: records, never product-alone", [f"{R}/screens/FO-7/money-notes.md"], True, "records"),
    case("a tool named for stripe: pipeline, never product-alone", [f"{R}/tools/stripe-check.sh"], False, "pipeline"),
    case("a migration with pr-suites red: no queue", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql"], False, None, checks=("ci", "pr-rules", APPROVALS), failed=("pr-suites",)),
    case("a draft migration: no queue", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql"], False, None, draft=True),
    case("a migration with an XFA engine change and no xfa-engine check: no queue (B170a)", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql", "packages/xfa-engine/src/x.ts"], False, None),
    case("a migration with an XFA engine change and xfa-engine green: product-alone", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql", "packages/xfa-engine/src/x.ts"], False, "product-alone", checks=X),
    # PIPE-247d (P-973 (d)): an R1 proof PR (its title names an R1 item) batches alone; a pipeline or records PR titled R1 keeps its queue.
    case("an R1 proof PR, plain app code, \"(R1.1)\" in the title: product-alone", [f"{A}/api/src/features/platform-integrations.ts"], False, "product-alone", "runtime: SES-SENDER (R1.1) — x"),
    case("an R1 proof PR, \"R1.52 —\" in the title: product-alone", [f"{A}/web/src/modules/platform/account-page.tsx", f"{R}/qa/reviews/x.pr-body.md"], False, "product-alone", "screens: R1.52 — PF-4bp part 4"),
    case("a title naming R1 with no item number is no proof: product", [f"{A}/api/src/demo.ts"], False, "product", "runtime: R1 polish"),
    case("R10.2 or XR1.3 is not R1: product", [f"{A}/api/src/demo.ts"], False, "product", "runtime: R10.2 and XR1.3 — x"),
    case("a pipeline PR titled R1.5: pipeline, never product-alone", [".github/workflows/ci.yml", f"{R}/tools/x.sh"], False, "pipeline", "tooling: R1.5 proof routing"),
    case("records titled R1.5: records", [f"{R}/STATE.md"], True, "records", "lead: R1.5 Proven"),
    case("a qa verdict on R1.9: verdicts", [f"{R}/qa/CAPABILITIES.md"], True, "verdicts", "qa: capability R1 — R1.9 Works"),
    case("an R1 proof PR with pr-rules red: no queue", [f"{A}/api/src/demo.ts"], False, None, "runtime: x (R1.3)", checks=("ci", "pr-suites", "gates", APPROVALS), failed=("pr-rules",)),
    case("a migration from a fork: no queue", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql"], False, None, repo="someone/xpatready"),
    # Pipeline control plan (Lead 7, founder yes, 13 Dec): the label "urgent" on app code: the queue urgent, a batch of one.
    case("app code labelled urgent: urgent", [f"{A}/api/src/demo.ts"], False, "urgent", "runtime: fix", labels=("urgent",)),
    case("a migration labelled urgent: urgent (alone either way)", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql"], False, "urgent", labels=("urgent",)),
    case("an R1 proof labelled urgent: urgent", [f"{A}/api/src/demo.ts"], False, "urgent", "runtime: x (R1.3)", labels=("urgent",)),
    case("app code labelled urgent without gates: no queue", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", "pr-suites", APPROVALS), labels=("urgent",)),
    case("app code labelled urgent with Claude Approvals red: no queue", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", "pr-suites", "gates"), failed=(APPROVALS,), labels=("urgent",)),
    case("a draft labelled urgent: no queue", [f"{A}/api/src/demo.ts"], False, None, draft=True, labels=("urgent",)),
    # P-1093: the label finish-list only orders (priority_rules); it routes nowhere and skips no check.
    case("app code labelled finish-list: product (the label orders, never routes)", [f"{A}/api/src/demo.ts"], False, "product", labels=("finish-list",)),
    case("a pipeline PR labelled finish-list: pipeline", [".mergify.yml"], False, "pipeline", labels=("finish-list",)),
    case("app code labelled finish-list without gates: no queue", [f"{A}/api/src/demo.ts"], False, None, checks=("ci", "pr-rules", "pr-suites", APPROVALS), labels=("finish-list",)),
    # P-1093 (finish-first, P-1090): product and product-alone need wip-cap green (wip-cap.yml, tools/wip-cap.py); an
    # urgent fix (P-214), qa, pipeline and records are outside the cap.
    case("app code with wip-cap red (over the 8-PR cap): no queue", [f"{A}/api/src/demo.ts"], False, None, checks=NOCAP, failed=("wip-cap",)),
    case("app code with no wip-cap on its head: no queue", [f"{A}/api/src/demo.ts"], False, None, checks=NOCAP),
    case("a migration with wip-cap red: no queue (product-alone counts too)", [f"{A}/prisma/migrations/20261208000000_cases__x/migration.sql"], False, None, checks=NOCAP, failed=("wip-cap",)),
    case("an R1 proof with wip-cap red: no queue", [f"{A}/api/src/demo.ts"], False, None, "runtime: x (R1.3)", checks=NOCAP, failed=("wip-cap",)),
    case("app code labelled urgent with no wip-cap: urgent (P-214, outside the cap)", [f"{A}/api/src/demo.ts"], False, "urgent", "runtime: fix", checks=NOCAP, labels=("urgent",)),
    case("app code titled ship-security: with wip-cap green (counted by its files now): product", [f"{A}/api/src/demo.ts"], False, "product", "ship-security: SEC-3 headers"),
    case("a pipeline PR with no wip-cap: pipeline", [".mergify.yml"], False, "pipeline", checks=NOCAP),
    case("records with no wip-cap: records", [f"{R}/STATE.md"], True, "records", checks=NOCAP),
    case("a qa verdict with no wip-cap: verdicts", [f"{R}/qa/CAPABILITIES.md"], True, "verdicts", "qa: C1.1 Works", checks=NOCAP),
    case("an urgent XFA engine change without xfa-engine: no queue", ["packages/xfa-engine/src/x.ts"], False, None, labels=("urgent",)),
    case("a pipeline PR labelled urgent: pipeline", [".github/workflows/ci.yml"], False, "pipeline", labels=("urgent",)),
    case("records labelled urgent: records", [f"{R}/STATE.md"], True, "records", labels=("urgent",)),
    case("a qa verdict labelled urgent: verdicts", [f"{R}/qa/CAPABILITIES.md"], True, "verdicts", "qa: x", labels=("urgent",)),
    case("app code labelled urgent from a fork: no queue", [f"{A}/api/src/demo.ts"], False, None, repo="someone/xpatready", labels=("urgent",)),
]
# PIPE-BATCH-1218: both control plans together: urgent (high), finish-list (2500, P-1093), records-first and
# pipeline-first (high, P-1117).
PRIORITY_NAMES = ["urgent", "finish-list", "records-first", "pipeline-first"]
FINISH_LIST_PRIORITY = {"name": "finish-list", "conditions": ["label = finish-list"], "priority": 2500, "allow_checks_interruption": False}


def priority_of(cfg, pr):
    """The first priority rule whose conditions hold, else Mergify's default, medium."""
    for r in cfg.get("priority_rules") or []:
        if all(holds(c, pr) for c in r.get("conditions", [])):
            return r.get("priority")
    return "medium"


# P-1117: what, files, title, labels, the priority it must get
PRIORITY_CASES = [
    ("a records-only PR (STATE, DECISIONS)", [f"{R}/STATE.md", f"{R}/DECISIONS.md"], "records: Lead 19", (), "high"),
    ("a qa records PR (verdicts queue) is records-only too", [f"{R}/qa/BUGS.md"], "qa: after-merge", (), "high"),
    ("a pipeline PR (a tool and its note)", [f"{R}/tools/wip-cap.py", f"{R}/STATE.md"], "pipeline: x", (), "high"),
    ("a pipeline PR (a workflow)", [".github/workflows/ci.yml"], "pipeline: x", (), "high"),
    ("a product PR stays medium", [f"{P}/prototype/studio/api/src/demo.ts"], "screens: x", (), "medium"),
    ("a product PR with a record stays medium", [f"{P}/prototype/studio/api/src/demo.ts", f"{R}/STATE.md"], "screens: x", (), "medium"),
    ("a product PR titled records: stays medium (files decide)", [f"{P}/prototype/studio/api/src/demo.ts"], "records: x", (), "medium"),
    ("a product PR labelled urgent is high", [f"{P}/prototype/studio/api/src/demo.ts"], "screens: fix", ("urgent",), "high"),
    ("a product test file stays medium", [f"{P}/prototype/studio/tests/x.spec.ts"], "tests: x", (), "medium"),
    ("a product PR on the finish list is 2500 (P-1093)", [f"{P}/prototype/studio/api/src/demo.ts"], "screens: x", ("finish-list",), 2500),
]
# P-1117: what, files, failed checks, does founder-click hold
FOUNDER_CLICK_CASES = [
    ("a workflow change", [".github/workflows/ci.yml"], (), True),
    (".mergify.yml", [".mergify.yml"], (), True),
    ("a nested .claude settings file", [f"{P}/.claude/settings.json"], (), True),
    ("a guard script (Claude Approvals blocks it)", [f"{R}/tools/revert-clean.sh"], (APPROVALS,), True),
    ("a product PR (Claude approves)", [f"{P}/prototype/studio/api/src/demo.ts"], (), False),
    ("a non-guard tool (Claude approves)", [f"{R}/tools/wip-cap.py"], (), False),
    ("a records PR", [f"{R}/STATE.md"], (), False),
]
URGENT_PRIORITY = [{"name": "urgent", "conditions": ["label = urgent"], "priority": "high", "allow_checks_interruption": False}]
ORDER = ["urgent", "verdicts", "pipeline", "records", "product", "product-alone"]   # P-1117: pipeline and records before product (were last, P-861)
NEED = ("base=main", "-draft", f"head-repo-full-name={REPO}", "check-success=ci", "check-success=pr-rules", "check-success=pr-suites", f"check-success={APPROVALS}".replace(" ", ""))


def flat(q):
    """A queue's top-level string conditions, spaces removed."""
    return [re.sub(r"\s+", "", c) for c in q.get("queue_conditions", []) if isinstance(c, str)]


def walk(x):
    if isinstance(x, dict):
        for k, v in x.items(): yield k; yield from walk(v)
    elif isinstance(x, list):
        for v in x: yield from walk(v)
    else: yield x


def problems(cfg):
    out = []
    for c in CASES:
        try:
            if c["record"] is not None and is_records(c["pr"]["files"]) != c["record"]:
                out.append(f"{c['what']}: records-only.sh says {'a record' if not c['record'] else 'not a record'}, the case expects the other"); continue
            got = queue_of(cfg, c["pr"])
        except ValueError as e:
            out.append(f"{c['what']}: {e}"); continue
        if got != c["want"]: out.append(f"{c['what']}: joins {got or 'no queue'}, expected {c['want'] or 'no queue'}")
    names = [q.get("name") for q in cfg.get("queue_rules", [])]
    if names != ORDER: out.append(f"queue order is {names}, expected {ORDER} (P-861, P-1117)")
    for q in cfg.get("queue_rules", []):
        f = flat(q)
        for need in NEED:
            if need not in f: out.append(f"queue {q.get('name')}: queue_conditions lack '{need}' at the top level")
        labels = [re.sub(r"\s+", "", s) for s in walk(q.get("queue_conditions", [])) if isinstance(s, str) and re.match(r"\s*-?label\b", s)]
        if labels != (["label=urgent"] if q.get("name") == "urgent" else []):
            out.append(f"queue {q.get('name')}: label conditions {labels} (no label queues a PR, but the label urgent into urgent)")
        if "check-success=ci" not in [re.sub(r"\s+", "", c) for c in q.get("merge_conditions", []) if isinstance(c, str)]:
            out.append(f"queue {q.get('name')}: merge_conditions lack 'check-success = ci' (the batch's own check)")
        if q.get("allow_checks_interruption"): out.append(f"queue {q.get('name')}: allow_checks_interruption is on (a queue never restarts a running batch)")
        if q.get("merge_method") != "merge": out.append(f"queue {q.get('name')}: merge_method is not merge")
    alone = next((q for q in cfg.get("queue_rules", []) if q.get("name") == "product-alone"), {})
    # PIPE-247d: product-alone's risky pattern sits in an "or" beside the R1 proof title (the one files~=^ai-workers string).
    deep = [re.sub(r"\s+", "", x) for x in walk(alone.get("queue_conditions", [])) if isinstance(x, str)]
    risky_a = [c[len("files~="):] for c in deep if c.startswith("files~=^ai-workers")]
    risky_p = [c[len("-files~="):] for q in cfg.get("queue_rules", []) if q.get("name") == "product" for c in flat(q) if c.startswith("-files~=^ai-workers")]
    if len(risky_a) != 1 or len(risky_p) != 1 or risky_a != risky_p:
        out.append("product's risky-path refusal is not product-alone's pattern (one list, two readers; L-PIPE8 P2, fresh review N1)")
    title_a = [c[len("title~="):] for c in deep if c.startswith("title~=")]
    title_p = [c[len("-title~="):] for q in cfg.get("queue_rules", []) if q.get("name") == "product" for c in flat(q) if c.startswith("-title~=")]
    if len(title_a) != 1 or title_a != title_p:
        out.append("product's R1 proof title refusal is not product-alone's title pattern (one list, two readers; PIPE-247d)")
    prod_files = [c for q in cfg.get("queue_rules", []) for c in flat(q) if q.get("name") == "product" and c.startswith("files~=^(?!(")]
    if [c for c in deep if c.startswith("files~=^(?!(")] != prod_files:
        out.append("product-alone's R1 branch lacks the product queue's own product-file pattern (PIPE-247d: a pipeline PR titled R1 keeps its queue)")
    if alone.get("batch_size") != 1: out.append(f"queue product-alone: batch_size is {alone.get('batch_size')}, not 1 (L-PIPE8 P2: a risky PR batches alone)")
    pr_rules = cfg.get("priority_rules") or []
    if [r.get("name") for r in pr_rules] != PRIORITY_NAMES or pr_rules[:1] != URGENT_PRIORITY or pr_rules[1] != FINISH_LIST_PRIORITY \
            or any(r.get("priority") != "high" or r.get("allow_checks_interruption") is not False for r in pr_rules if r.get("name") != "finish-list"):
        out.append("priority_rules are not urgent (high), finish-list (2500, P-1093), records-first, pipeline-first (high, P-1117), without interruption (pipeline control plan; a new one needs its own cases here)")
    else:
        for what, files, title, labels, want in PRIORITY_CASES:
            p = case(what, files, None, None, title, labels=labels)["pr"]
            got = priority_of(cfg, p)
            if got != want: out.append(f"priority: {what}: {got}, want {want}")
        rec_q = [c[len("-files~="):] for q in cfg.get("queue_rules", []) if q.get("name") == "records" for c in flat(q) if c.startswith("-files~=")]
        rec_p = [c[len("-files~="):] for c in (re.sub(r"\s+", "", x) for x in walk(pr_rules[2].get("conditions", [])) if isinstance(x, str))]
        if not rec_q or rec_p != rec_q[-1:]:
            out.append("priority records-first is not the queue records' own every-file-a-record pattern (P-1117: one list)")
    fc = cfg.get("pull_request_rules") or []
    if [r.get("name") for r in fc] != ["founder-click"] or (fc[0].get("actions") or {}) != {"label": {"toggle": ["founder-click"]}}:
        out.append("pull_request_rules are not founder-click's label toggle alone (P-1117; nothing else, no merge or queue action)")
    else:
        for what, files, failed, want in FOUNDER_CLICK_CASES:
            p = case(what, files, None, None, failed=failed, checks=tuple(c for c in ALL if c not in failed))["pr"]
            got = all(holds(c, p) for c in fc[0].get("conditions", []))
            if got != want: out.append(f"founder-click: {what}: label {got}, want {want}")
    urgent = next((q for q in cfg.get("queue_rules", []) if q.get("name") == "urgent"), {})
    if urgent.get("batch_size") != 1: out.append(f"queue urgent: batch_size is {urgent.get('batch_size')}, not 1")
    if [c for c in flat(urgent) if c.startswith("files~=^(?!(")] != prod_files:
        out.append("queue urgent lacks the product queue's own product-file pattern (urgent is for app code)")
    if urgent.get("merge_conditions") != next((q for q in cfg.get("queue_rules", []) if q.get("name") == "product"), {}).get("merge_conditions"):
        out.append("queue urgent's merge_conditions are not product's")
    pipe = [c for q in cfg.get("queue_rules", []) for c in flat(q) if q.get("name") == "pipeline" and c.startswith("-files~=^(?!(")]
    prod = [c for q in cfg.get("queue_rules", []) for c in flat(q) if q.get("name") == "product" and c.startswith("files~=^(?!(")]
    if len(pipe) != 1 or len(prod) != 1 or pipe[0][1:] != prod[0]:
        out.append("the product queue's pipeline-path pattern is not the pipeline queue's (one list, two readers; P-717 (a))")
    return out


def mutations(cfg):
    def m(fn):
        c = copy.deepcopy(cfg); fn({q["name"]: q for q in c["queue_rules"]}, c); return c
    def drop(name, test):
        def f(qs, c): qs[name]["queue_conditions"] = [x for x in qs[name]["queue_conditions"] if not (isinstance(x, str) and test(re.sub(r"\s+", "", x)))]
        return m(f)
    def drop_or(name, word):
        def f(qs, c): qs[name]["queue_conditions"] = [x for x in qs[name]["queue_conditions"] if not (isinstance(x, dict) and word in str(x))]
        return m(f)
    def label_alt(name):
        def f(qs, c):
            qc = qs[name]["queue_conditions"]; i = next(k for k, x in enumerate(qc) if isinstance(x, str) and APPROVALS in x)
            qc[i] = {"or": [qc[i], "label = review: approved"]}
        return m(f)
    out = []
    for n in ORDER:
        out += [(f"{n} takes a draft", drop(n, lambda x: x == "-draft")),
                (f"{n} takes any base", drop(n, lambda x: x == "base=main")),
                (f"{n} takes a fork's PR", drop(n, lambda x: x.startswith("head-repo-full-name"))),
                (f"{n} skips green ci", drop(n, lambda x: x == "check-success=ci")),
                (f"{n} skips pr-rules", drop(n, lambda x: x == "check-success=pr-rules")),
                (f"{n} skips pr-suites (P-822)", drop(n, lambda x: x == "check-success=pr-suites")),
                (f"{n} skips Claude Approvals", drop(n, lambda x: x == "check-success=ClaudeApprovals")),
                (f"{n} accepts the label review: approved in place of Claude Approvals", label_alt(n)),
                (f"{n} interrupts running checks", m(lambda qs, c, n=n: qs[n].update(allow_checks_interruption=True))),
                (f"{n}'s batch merges without its own ci", m(lambda qs, c, n=n: qs[n].update(merge_conditions=[])))]
    out += [
        ("records takes non-records too (its files condition gone)", drop("records", lambda x: x.startswith("-files"))),
        ("verdicts takes any record (its qa: title condition gone)", drop("verdicts", lambda x: x.startswith("title"))),
        ("verdicts takes qa test code without gates", drop_or("verdicts", "gates")),
        ("verdicts takes code with a qa: title (its every-file-a-record condition gone)", drop("verdicts", lambda x: x.startswith("-files"))),
        ("product takes pipeline-only and records-only PRs", drop("product", lambda x: x.startswith("files~=^(?!("))),
        ("pipeline takes PRs with app code (P-717 (a))", drop("pipeline", lambda x: x.startswith("-files~=^(?!("))),
        ("pipeline takes records-only PRs", drop("pipeline", lambda x: x.startswith("files~=^(?!"))),
        ("product no longer needs xfa-engine for an engine change (B170a)", drop_or("product", "xfa-engine")),
        ("pipeline no longer needs xfa-engine for its workflow (B170a)", drop_or("pipeline", "xfa-engine")),
        ("pipeline listed before product (P-861)", m(lambda qs, c: c.update(queue_rules=[c["queue_rules"][i] for i in (0, 1, 4, 2, 3, 5)]))),
        ("verdicts listed after records (P-664)", m(lambda qs, c: c.update(queue_rules=[c["queue_rules"][i] for i in (0, 2, 3, 4, 5, 1)]))),
        ("product-alone listed before product (L-PIPE8 P2 review N1: it would outrank product batches)", m(lambda qs, c: c.update(queue_rules=[c["queue_rules"][i] for i in (0, 1, 3, 2, 4, 5)]))),
        ("product takes risky PRs (its L-PIPE8 -files condition gone)", drop("product", lambda x: x.startswith("-files~=^ai-workers"))),
        ("product-alone takes any product PR (its risky-or-proof condition gone)", drop_or("product-alone", "title ~=")),
        ("product still batches R1 proof PRs (its -title condition gone, PIPE-247d)", drop("product", lambda x: x.startswith("-title~="))),
        ("product-alone's R1 branch takes pipeline PRs titled R1 (its product-file pattern gone)", m(lambda qs, c: [o["or"][1]["and"].pop() for o in qs["product-alone"]["queue_conditions"] if isinstance(o, dict) and "or" in o and "title ~=" in str(o)])),
        ("product-alone's title pattern differs from product's refusal (R1 becomes R2)", m(lambda qs, c: qs["product-alone"].update(queue_conditions=yaml.safe_load(yaml.safe_dump(qs["product-alone"]["queue_conditions"]).replace("R1\\.", "R2\\."))))),
        ("product-alone's pattern gains a word product does not refuse (fresh review N1)", m(lambda qs, c: qs["product-alone"].update(queue_conditions=yaml.safe_load(yaml.safe_dump(qs["product-alone"]["queue_conditions"]).replace("|[Ll]edger|", "|[Ll]edger|[Rr]efund|"))))),
        ("product-alone batches two (L-PIPE8 P2)", m(lambda qs, c: qs["product-alone"].update(batch_size=2))),
        ("product-alone no longer needs xfa-engine for an engine change (B170a)", drop_or("product-alone", "xfa-engine")),
        ("no verdicts queue (P-664)", m(lambda qs, c: c.update(queue_rules=[q for q in c["queue_rules"] if q["name"] != "verdicts"]))),
        ("a priority rule added with no case", m(lambda qs, c: c.update(priority_rules=c["priority_rules"] + [{"name": "x", "conditions": ["body ~= ."], "priority": "high"}]))),
        ("records-first counts a product file as a record (P-1117)", m(lambda qs, c: c["priority_rules"][2].update(conditions=["-files ~= ^(?!ai-workers/)"]))),
        ("pipeline-first loses its at-least-one-non-record clause (still matches records; harmless) or its pipeline clause (product goes high)", m(lambda qs, c: c["priority_rules"][3].update(conditions=c["priority_rules"][3]["conditions"][1:]))),
        ("records-first interrupts running batches (P-1117)", m(lambda qs, c: c["priority_rules"][2].update(allow_checks_interruption=True))),
        ("founder-click also queues (P-1117: a label only)", m(lambda qs, c: c["pull_request_rules"][0]["actions"].update(queue={}))),
        ("founder-click misses .github/ (P-1117)", m(lambda qs, c: c["pull_request_rules"][0].update(conditions=["base = main", "check-failure = Claude Approvals"]))),
        ("the urgent priority rule interrupts running batches", m(lambda qs, c: c["priority_rules"][0].update(allow_checks_interruption=True))),
        ("no urgent priority rule", m(lambda qs, c: c.pop("priority_rules"))),
        ("the finish-list rule outranks urgent (P-1093: a main-red fix still goes first)", m(lambda qs, c: c["priority_rules"][1].update(priority="high"))),
        ("the finish-list rule interrupts running batches", m(lambda qs, c: c["priority_rules"][1].update(allow_checks_interruption=True))),
        ("no finish-list priority rule (P-1093)", m(lambda qs, c: c.update(priority_rules=[r for r in c["priority_rules"] if r["name"] != "finish-list"]))),
        ("urgent takes any app code (its label condition gone)", drop("urgent", lambda x: x == "label=urgent")),
        ("urgent batches two", m(lambda qs, c: qs["urgent"].update(batch_size=2))),
        ("urgent skips gates", drop("urgent", lambda x: x == "check-success=gates")),
        ("urgent takes pipeline-only PRs (its product-file pattern gone)", drop("urgent", lambda x: x.startswith("files~=^(?!("))),
        ("urgent's batch merges without the skeleton proof", m(lambda qs, c: qs["urgent"].update(merge_conditions=["check-success = ci"]))),
        ("product takes the label urgent too", m(lambda qs, c: qs["product"]["queue_conditions"].append({"or": ["label = urgent", "base = main"]}))),
        ("urgent listed after product (an urgent app PR would batch in product)", m(lambda qs, c: c.update(queue_rules=[c["queue_rules"][i] for i in (1, 2, 0, 3, 4, 5)]))),
        ("product's pipeline-path pattern differs from pipeline's (P-717 (a))", m(lambda qs, c: qs["product"].update(queue_conditions=[x.replace("AGENTS", "AGENTZ") if isinstance(x, str) else x for x in qs["product"]["queue_conditions"]]))),
        ("the records pattern counts a .json as a record (differs from records-only.sh)", m(lambda qs, c: [q.update(queue_conditions=[x.replace("|txt|html)$)", "|txt|html|json)$)") if isinstance(x, str) else x for x in q["queue_conditions"]]) for q in qs.values()])),
        ("the records pattern counts product/tools/ as records", m(lambda qs, c: [q.update(queue_conditions=[x.replace("product/(?!tools/)", "product/") if isinstance(x, str) else x for x in q["queue_conditions"]]) for q in qs.values()])),
    ]
    return out


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, ".mergify.yml")
    with open(path) as f:
        cfg = yaml.safe_load(f)
    if not os.path.exists(IS_RECORDS):
        print(f"FAIL  {R}/tools/records-only.sh is missing: there is no definition of a record"); sys.exit(1)
    passed = failed = 0
    found = problems(cfg)
    for c in CASES:
        bad = [x for x in found if x.startswith(c["what"] + ":")]
        if bad: failed += 1; print(f"FAIL  {bad[0]}")
        else: passed += 1; print(f"PASS  {c['what']} → {c['want'] or 'no queue'}")
    rest = [x for x in found if not any(x.startswith(c["what"] + ":") for c in CASES)]
    for x in rest: failed += 1; print(f"FAIL  {x}")
    if not rest:
        passed += 1; print("PASS  order urgent, verdicts, pipeline, records, product, product-alone (P-1117); every queue keeps base main, no draft, a head in this repository, green ci, pr-rules, pr-suites and Claude Approvals; no label but urgent's, priority rules urgent, finish-list 2500 (P-1093), records-first, pipeline-first (P-1117), founder-click a label only, no interruption")
    for what, broken in mutations(cfg):   # caught = the break adds a problem the real configuration does not have
        if set(problems(broken)) - set(found): passed += 1; print(f"PASS  caught: {what}")
        else: failed += 1; print(f"FAIL  not caught: {what}")
    print(f"{passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
