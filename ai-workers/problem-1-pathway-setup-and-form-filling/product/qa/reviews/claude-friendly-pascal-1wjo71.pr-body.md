qa: capability R1.118 — Partial (part 3 missing); QA-871 Fixed; new QA-877 (Major)

**qa capability R1.118 (platform analytics) re-score after #5200, for Lead 31 (started by the desk, 6 Dec).** Main tested: **25c548b456** (merge of #5200, PF-118 part 2 + QA-871's Internal (Sample) plan; part 1 #4954 earlier). Isolated copies, live AI off, US$0, :4400 untouched. Report: `product/qa/reports/2026-12-06-capability-R1.118.md`.

* **R1.118: Partial, parts missing: PF-118 part 3** (Business and Usage tabs, audited CSV, `system/analytics:view`, Demo badge). No verdict (P-606). Clauses 0/2 (`clauses.tsv` updated to this round): the nightly counting works underneath; "against last month", the usage table and the CSV are part 3's screens.
* **Part 2 underneath:** `check_pf118_snapshot` 45/45, `check_pf118_demo_marker` 26/26, `check_bypass_uses` 52/52, `check_pf16_billing_rules` 58/58, `check_pf17_console` 50/50, each twice on fresh copies; ci [47571819889](https://github.com/expat-ready/xpatready/actions/runs/47571819889) green on #5200's head.
* **By screens** (Platform Owner (Sample), 400/1024/1440 px, twice): Integrations lists "Nightly Business numbers"; Firms lists the demo firm but no Demo badge; `/system/analytics` is still the placeholder.
* **QA-871: Fixed, closed** (moved to `qa/BUGS-CLOSED.md`): `tests/qa/qa_r118_demo_marker_probe.ts` 5/5 twice (its QA-871 line was FAIL on 2b1e762692). Only the Internal-plan firm can be marked; the paid firms are refused 409 in words.
* **New QA-877 (Gap · Major, runtime):** nothing calls `FeatureUsage.used`, so the Usage tab would always be empty (#5200's Question 2 is still open).
* **New check:** `prototype/studio/tests/qa/qa_r118_part2_walk.ts`. It walks the screens and probes underneath. Its "part 3" lines fail today (10 PASS, 8 FAIL, the same on both runs) and pass once part 3 merges.

Bugs: 0 Blocker · 0 Critical · 1 Major (QA-877, new) · 0 Minor; 1 closed (QA-871).

**Questions for the tech lead** (also posted as PR comments):
1. QA-877: which features count as "plan-gated" for SA-9-8? Recommendation: the five SA-9-9 modules, wired now.
2. Should part 3's pack mark `sample-demo` and check the Demo badge and the "demo firms left out" rule on screen? Recommendation: yes.

Records only: qa/CAPABILITIES.md, qa/BUGS.md, qa/BUGS-CLOSED.md, qa/clauses.tsv, the report, one qa check.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPcMVzfFfrMcDVrUze
