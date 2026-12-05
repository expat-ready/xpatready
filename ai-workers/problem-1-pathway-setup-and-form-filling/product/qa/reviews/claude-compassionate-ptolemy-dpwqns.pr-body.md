Title: qa: capability R1.3 — Partial (unchanged), ALLOW 25, CS-W4 not on main

Records only (qa, P-911 route 2). Started by the desk for Lead 27, 5 Dec.

**Run:** `/qa capability R1.3` on main e892863384 (holds f73840e383, #5109). Fresh isolated copies through `run-suites.sh --only`, two Sample firms, twice. US$0, live AI off, :4400 not touched.

**Verdict: Partial (unchanged), parts missing; no verdict (P-606).**
* PF/FO side holds: check_pf12_walls 110/110 twice; every family table forced; a merge-queue gate.
* Case side is not walled at the database: 52 firm_id tables are not forced (50 case-side tables + audit_event, module_event). #5109's walls are a scratch-copy test fixture ("never a migration"); CS-W4 is not built (draft #5094).
* **ALLOW: 25** (#5094's 33, less #5097 and #5109). The builder's next parts by area: money 5 (#5139 in flight), documents 5, clients 3, export/reports/search 3, access/tasks/count 3, Studio-wide 6. CS-W2 `evidence` (4 tables) has no firm_id.
* Suites, both rounds: check_csw2_cases 21/21, check_csw2_cases_3b 27/27, check_csw2_answers 26/26, check_csw3_firm_scope 96/96. There is no CS-W4 suite on main.

**Files:** `qa/CAPABILITIES.md` (row R1.3), `qa/clauses.tsv` (R1.3 c1, c2: not, on e892863384), `qa/reports/2026-12-05-capability-R1.3.md` + evidence folder.

**Bugs:** 0 new.

Checks: `tools/clauses.py check` 0 problems.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS7UGJuDuJSKJMABAR
