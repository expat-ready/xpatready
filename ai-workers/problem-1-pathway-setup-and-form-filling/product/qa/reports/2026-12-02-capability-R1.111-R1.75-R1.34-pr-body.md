Title: qa: capability R1.111 R1.75 R1.34 — R1.111 Works on main e298580f5; R1.75 Partial (PF-29e, PF-29f); R1.34 Partial (closed by design, 3 exporters missing)
Head: claude/wizardly-feynman-kc1u9n · Base: main

qa lane A, capability mode, on main **e298580f5** (founder "go full power", routed by Lead 18). Isolated copies only, live AI off, US$0. Records and one qa check only, no app code.

| Row | Status | Evidence |
|---|---|---|
| **R1.111** statement and period exports | **Works** (was Partial) | j_111 recorded walk: [walks run 46804986899](https://github.com/expat-ready/xpatready/actions/runs/46804986899), job 143200733749, 18 PASS 0 FAIL, ends at the next capability's first step (Money › Invoices); artifact `walk-j_111-ca9bdb6…`. Packs green on main's head tree (f8cf38415) in [merge-queue run 46818835796](https://github.com/expat-ready/xpatready/actions/runs/46818835796): fo7r_statement 46/46, fo7r3_exports 49/49, fo7r_statement_send 43/43, fo7s5_statements_browser 30/30. Here on e298580f5: j_111 18/18 twice, qa_r111_walk 24/24 (3 widths, axe). |
| **R1.75** Tasks | **Partial**: parts missing PF-29e, PF-29f | API only (no web screen calls `/api/platform/tasks`). Packs tk1 42/42, tk3 32/32, tk3c 27/27 (same run). New qa probe P1–P9 twice, all pass (field validation, non-English, Idempotency-Key double submit, two people taking, stale version, audit). |
| **R1.34** one person's export | **Partial**: parts missing PF-26s, CS-X1, client-money and front-office.services exporters, PF-26u | The running app answers **503 "Not available yet"** on every export route until all 6 REQUIRED_MODULES register (3 of 6 today), by design. Probe E1–E5 twice: the gate in plain words, Billing 403 before the gate (clause "others refused" confirmed), nothing stored or logged. Packs pf26 42/42, pf26_port 23/23 (same run). |

Report: `product/qa/reports/2026-12-02-capability-R1.111-R1.75-R1.34.md`. New check: `prototype/studio/tests/qa/qa_r175_r134_probe.ts`. Clauses updated (`clauses.py check`: 0 problems).

Not done this round (stated in the report): c8 coverage, graph, decision-impact, headed walk, read-only demo walk.

Bugs: 0 new. QA-813 (UX Minor, R1.111) stays open.

Question for the tech lead: is any BACKLOG row carrying R1.34's `client-money` and `front-office.services` exporters? Without them the export never opens; the checklist row names PF-26, PF-26s, CS-X1 only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda7V6g9ZMHyYsT5BVwR
