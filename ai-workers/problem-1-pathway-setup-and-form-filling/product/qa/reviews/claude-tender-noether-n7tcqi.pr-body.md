## qa: capability R1.34 — Partial (all clauses confirmed; missing PF-26s part 2: the client-record export action), main 25531258a

Lead 30's ask (5 Dec). Records only plus one qa check (`tests/qa/qa_r134_walk.ts`); no app code.

**Verdict: Partial.** An Owner exports one person's data from the lead or prospect header; the file holds all six modules' parts; the export is logged with who and why; a Billing person sees no action and the API refuses in words (403 "Not allowed"). Walked twice on fresh isolated copies at 400/1024/1440 (26/26 × 6), plus API probes.

Asked-about parts, now on main: PF-26s for leads and prospects (#5039), CS-X1 and the front-office.services and client-money exporters (#4936), PF-26u (#4937), PF-21m (#4934).

**Missing (Lead 30's naming; QA-838 updated):** PF-26s part 2: the client-record export action (`/clients/:id`, CS-K1s). The Lead shapes its row and builder lane; that builder writes j_34 first, starting from `tests/qa/qa_r134_walk.ts` (kept here).

Changes: `qa/CAPABILITIES.md` R1.34, `qa/clauses.tsv` R1.34 clauses 1-3 confirmed, `qa/BUGS.md` QA-838, report `qa/reports/2026-12-05-capability-R1.34.md`, `prototype/studio/tests/qa/qa_r134_walk.ts`.

Underneath: `check_pf26s_export_browser` 60/60 on both copies; `check_pf26_person_export` 64/64, `_port` 23/23, `check_csx1_export` 13/13, `check_pf26_services_money_export` 19/19, twice each. Live AI off, US$0.

Lead 30 answered qa's question (19:5x IST): PF-26s part 2 and j_34 go to that row's builder; qa builds nothing.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPiYKDM2DvGKpuZoHY
