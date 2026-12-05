Title: qa: capability R1.118 — Partial, parts missing PF-118 parts 2 and 3; part 1 (Demo firm marker) green twice; QA-871

**qa capability R1.118 (platform analytics), the Demo firm marker: Partial, parts missing: PF-118 part 2 (nightly snapshot, usage events) and part 3 (Business and Usage tabs, audited CSV, Demo badge). Clauses 0/2. No score out of 10 (P-606).** Started by the desk for Lead 29. Main tested: 2b1e762692 (holds #4954, part 1). Report: `product/qa/reports/2026-12-05-capability-R1.118.md`.

* **Part 1 underneath, twice on fresh copies** (`run-suites.sh --only`): `check_pf118_demo_marker` 26/26, `check_pf4s_system_signin` 104/104, `check_pf16_billing_rules` 58/58, `check_pf17_console` 50/50, `check_pf28_system_reason` 5/5. ci on #4954's head: run 47495440831 green.
* **Part 1 live** (isolated copy, API: part 1 has no screen): Support, a firm's session and no session refused; a stray field, a long or blank reason refused 422 in words on the field; a paid-plan firm refused 409 in words naming its plan.
* **New QA-871 (Gap · Major):** main has no Internal ($0) plan and no screen or route makes one, so a person cannot mark any firm Demo on the product's own data. The suite proves the set path only by inserting a $0 plan into its scratch database. Check: `prototype/studio/tests/qa/qa_r118_demo_marker_probe.ts` (4 PASS, 1 FAIL today).
* Environment note: a first run was red because this cloud copy's Prisma client had been generated on an older branch; after `prisma generate` on main both runs are green. Not a product bug.

Changes: the R1.118 row in `qa/CAPABILITIES.md` (Not built → Partial); both R1.118 clauses stay `not` and now cite this report; the QA-871 row in `qa/BUGS.md`; the report; one qa check. Records and tests only.

Bugs: 0 Blocker · 0 Critical · 1 Major (QA-871) · 0 Minor.

Question for the tech lead: QA-871: seed an Internal (Sample) plan in PF-118 part 2, or a new row for our console to put a firm on an Internal plan?

Done when: the row is scored; `python3 product/tools/clauses.py check` exits 0; `ci` and `pr-rules` are green.

Duplicate check: no other open PR names R1.118 or PF-118 (searched 5 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPaVsytczHLkwmGGXs
