## 0. Requirements source and freshness (Drive read 10 Dec 2026 ~05:3x IST, read-only)

* **Baseline:** snapshot `sources/drive-snapshot-2026-12-08-0719` (captured 8 Dec 07:19 IST; name-free copy `domain/requirements-2026-12-08/`). The triage, cut list and P-967 re-sort rows in this register all come from it. The newest module requirement file on Drive is still dated 19 Nov (AG-02 v2.10, AG-07 v3.16 and the rest). **No requirement module changed after the snapshot.**
* **Not yet synced** (on Drive, not in that snapshot; the Mac refresh is `tools/sync-requirements.sh`). Each one becomes row DRIVE-SYNC:

| Drive item | Modified (UTC) | What it is | Effect on this register |
|---|---|---|---|
| FINAL-Agent-FR / MINI-EPICS: INDEX.md + 14 mini-epics (AG02-ME1..ME7, AG07-ME1..ME7) + their JSON | 19 Nov 2026 15:45 | **The team's build orders.** Generated packets cut from AG-02 v2.10 and AG-07 v3.16, each with "works at the end" and a round number (same round = built in parallel, one per developer). 12 of 14 are marked Ready. Two wait on the team's messaging and automation (AG-10, AG-11) on their dev line. | They add **no new requirement ids**: both source files are in the snapshot. They do set the team's build order (rounds 1–6). Row BUILD-ORDERS maps each mini-epic to our rows. |
| Program-management sheet "Full Build in Two Sprints" | 9 Dec 2026 22:33 | The team's sprint plan with dated estimates and actuals, plus an end-of-sprint QA report (372 cases, 356 passed, for SA-02/03/04 only) | Comparison data (§5, M3 and M7), as **their claim**. No requirement change. |
| Program-management sheet "DEV-TEAM-WAVE1" (29 Nov list, edited 8 Dec 18:26) | 8 Dec 2026 18:26 | The team's engineering-health list: 16 items in five outcomes. 1 of 16 verified. Notes say the frontend has no CI, lint crashes and 18 test suites cannot load. | Comparison data (§5, M7), as **their own record**. No requirement change. |
| Action item tracker (xlsx) | 9 Dec 2026 14:54 | The team's running action list | Not read this run (not requirements). Comparison context only. |

* People: these sheets name individuals. Following AGENTS.md rule 5 and the cto-review rule, this register copies **team-level totals only**.
