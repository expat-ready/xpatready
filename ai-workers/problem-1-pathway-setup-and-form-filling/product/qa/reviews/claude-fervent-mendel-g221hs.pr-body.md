qa: capability R1.64 R1.66 R1.3 — all Partial (parts missing); j_64 W2 red on main fixed (QA-817, test only); case documents served while scanning or quarantined (QA-818)

**qa E, capability R1.64 R1.66 R1.3** on main c4f09d6d2 (started by Lead 4 on the founder's A581; reported to Lead 5). Opus 5.5 medium, live AI off, US$0. Report: `product/qa/reports/2026-12-03-capability-R1.64-R1.66-R1.3.md`.

**Verdicts (none moves to Works; P-606):**
* **R1.64 Partial** — parts missing: CS-D1 part 3 (`checklist.tsx`, `link-page.tsx` on the resumable rail). #4484 (part 2) doors pass by API (j_64 W7, W8).
* **R1.66 Partial** — parts missing: CS-D1 part 1 readers through the gate, PF-F3 (4)-(6), the real adapter, DW9. **New QA-818 (Gap, Major):** a case document is served (200) while its file is SCANNING and after the scan QUARANTINED the EICAR test file. Replayable: `tests/qa/check_qa818_case_document_scan_gate.ts` (2/4 today).
* **R1.3 Partial** — parts missing: CS-W2 cases 3b and later, CS-W3 later parts, CS-W4. Walls suites green twice (110/110, 21/21, 48/48). None of the 33 case_id tables has row-level security.

**Red on main (QA-817, Major):** walks j_64 on d7f20625a ([47008894519](https://github.com/expat-ready/xpatready/actions/runs/47008894519)) 19/20. W2 expected SCANNING, but PF-F3's scan job sometimes judges the file CLEAN first (a race: 19/20 then 20/20 on two fresh copies). The fix in this PR is test only: `tests/journeys/j_64.ts` W2 accepts SCANNING or CLEAN with the original's sha256. 20/20 twice (read CLEAN once, SCANNING once).

**Changed:** `product/qa/CAPABILITIES.md` (3 rows), `product/qa/BUGS.md` (QA-817, QA-818), `product/qa/clauses.tsv` (6 clauses re-stamped), the report and its run logs, `prototype/studio/tests/journeys/j_64.ts` (W2 only), `prototype/studio/tests/qa/check_qa818_case_document_scan_gate.ts` (new; fails today by design, not in any suite).

**Asks:** run walks j_64 on main after merge (P-339). QA-818: is CS-D1 part 1 (the readers) next?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqrCtbx5hhCV5BKSFY
