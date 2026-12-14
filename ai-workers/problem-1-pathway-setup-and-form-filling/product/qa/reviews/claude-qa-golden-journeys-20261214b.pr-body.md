Title: qa: golden journeys 14 Dec (b) — GJ14 re-walk on main 4874715276, then GJ3 (#6661) and GJ10 (#6805) as they merge

Records only (R1.GJ, qa milestone, lane "GJ re-walk"; previous scorecard `product/qa/golden-journeys-2026-12-14a.md`, 11/15). New scorecard `product/qa/golden-journeys-2026-12-14b.md`, updated one batch at a time; qa's own checks under `prototype/studio/tests/qa/`. Nothing in the app is changed. Live AI off, US$0.

* **GJ14 walked by screens on main 4874715276: fail** (score stays 11/15). `check_qa_gj14_renewal_screens.ts` 25/27, twice: decision, the step with its four reminders, "New case from this case" (re-application of), the link both ways, axe and widths all pass.
* **QA-1210 (Bug · Critical, runtime):** `POST …/milestones/status-expiry` refuses every decision recorded through the app with 409 `DECISION_SUPERSEDED` (microsecond `recorded_at` vs a millisecond Date, `case-status-expiry.ts:55`); proven by truncating one test row's stamp.
* **QA-1211 (Gap · Major, screens):** no screen records the status expiry (#6741 is API only).
* GJ3 (#6661) and GJ10 (#6805) follow as they merge.

Questions for the tech lead: one, at the end of the scorecard (QA-1211's row and lane). The last PR comment is the hand-over line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
