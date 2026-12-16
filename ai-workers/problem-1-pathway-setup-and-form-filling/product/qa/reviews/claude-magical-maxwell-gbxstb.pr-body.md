Title: qa: capability R1.3 — Partial, not Works: j_3 34/34 on walks 48072896906, but party is not walled (new QA-933); QA-897 closed

Records plus one qa check (tests only). Lead 70's night plan row 1, started by Founder desk 11, after #5865 (CS-W4 part 3b) merged.

* **GitHub:** walks 48072896906 on main 9f0d8ae9 (#5865's merge), j_3 34 PASS, 0 FAIL. Merge batch 48064575200 green.
* **Local on 9f0d8ae9:** j_3 34/34 on three copies. check_csw4_walls 64/64 · check_pf12_walls 111/111 · check_csw3_firm_scope 164/164.
* **Not Works:** clause 1 needs every case-side table with a row walled. `party` is still unforced (check_csw4_walls `NEXT = ["party"]`, waiting on BACKLOG CS-W3-r1). As the app role with firm B set, firm A's party row reads 1, and a delete of it deletes 1 (rolled back). j_3 does not test party. New QA-933 (Gap · Major), with `tests/qa/check_qa933_party_wall.ts` (fails today, passes when party is walled).
* **QA-897 closed:** runtime_case reads 0 across firms; every table it named is forced except party, which is now QA-933 (`history/qa-bugs-closed-2026-12-08-r13.md`).
* R1.3 stays Partial: clause 2 confirmed, clause 1 not (`clauses.py check`: 0 problems). Report: `qa/reports/2026-12-08-capability-R1.3.md`, with two questions for the tech lead.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoud6QYSqvZpWh8X6wo
