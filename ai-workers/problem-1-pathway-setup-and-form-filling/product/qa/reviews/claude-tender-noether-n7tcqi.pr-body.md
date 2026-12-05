## qa: capability R1.34 — Partial (all clauses confirmed; client record action and j_34 missing), main 25531258a

Lead 30's ask (5 Dec). Records only plus one qa check (`tests/qa/qa_r134_walk.ts`); no app code.

**Verdict: Partial.** An Owner exports one person's data from the lead or prospect header; the file holds all six modules' parts; the export is logged with who and why; a Billing person sees no action and the API refuses in words (403 "Not allowed"). Walked twice on fresh isolated copies at 400/1024/1440 (26/26 × 6), plus API probes.

Asked-about parts, now on main: PF-26s for leads and prospects (#5039), CS-X1 and the front-office.services and client-money exporters (#4936), PF-26u (#4937), PF-21m (#4934).

**Missing (QA-838, updated, no rows):** (1) the action on the client and past-client record (`/clients/:id`, CS-K1s); (2) `tests/journeys/j_34.ts` and its recorded walk (P-700).

Changes: `qa/CAPABILITIES.md` R1.34, `qa/clauses.tsv` R1.34 clauses 1-3 confirmed, `qa/BUGS.md` QA-838, report `qa/reports/2026-12-05-capability-R1.34.md`, `prototype/studio/tests/qa/qa_r134_walk.ts`.

Underneath: `check_pf26s_export_browser` 60/60 on both copies; `check_pf26_person_export` 64/64, `_port` 23/23, `check_csx1_export` 13/13, `check_pf26_services_money_export` 19/19, twice each. Live AI off, US$0.

Question for the tech lead: who takes the client-record action (a PF-26s part 2 row) and `j_34`?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPiYKDM2DvGKpuZoHY
