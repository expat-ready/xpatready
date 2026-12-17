Title: qa: milestone GJ7 — FAIL, 0 of 4 LMIA steps on screen; QA-1072 stays Open; fix row CS-98s1a (main 1df4b53f6c)

**W1-3 QA-GJ7-R198** (FULL POWER night, P-1082, Lead 10). Records only; no app code changed, no DB edit.

* **GJ7 Employer and LMIA: FAIL.** j_98 12/12 (three fresh isolated copies), then the four LMIA steps by screens at 1440/1024/400 px, twice: recruitment evidence bundle, signed offer, worker hand-off and employer summaries are all missing on screen. First failing step: recruitment.
* **Days of waiting:** cannot be walked. No screen shows the advertising clock, and a running copy has no clock control (`RECRUITMENT_CLOCK` is `systemClock`).
* **R1.98:** Works kept for its two scored clauses (P-916); the LMIA part fails (QA-1072, Gap · Major, Open).
* **Smallest fix row:** `CS-98s1a` in `BACKLOG.md`: open the LMIA file from the company client, the Recruitment step, and a copy-only clock fixture. Done when: j_98 W7-W9 by screens, with fails. The Lead starts the builder.

Files: `qa/reports/2026-12-17-milestone-gj7-r198.md`, `qa/golden-journeys-2026-12-17.md`, `qa/BUGS.md` (QA-1072), `qa/CAPABILITIES.md` (R1.98 note), `qa/clauses.tsv` (R1.98 1-2 re-confirmed), `BACKLOG.md` (CS-98s1a).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpwKw8Fvvyk3ow5WSG
