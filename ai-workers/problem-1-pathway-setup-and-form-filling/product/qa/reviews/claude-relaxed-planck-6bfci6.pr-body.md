**qa capability R1.66 (and QA-860 retest)** on main 4b96ed1bce, for Lead 31 (desk). Report: `qa/reports/2026-12-05-capability-R1.66.md`.

**R1.66 Virus scan: Partial (unchanged), both clauses now confirmed locally** (clause 2 was `not`). On the stand-in scanner: a clean file is CLEAN and served (200). The EICAR test file is QUARANTINED, answers 410 "Removed: unsafe file", and the case page reads "Removed — infected file" beside it (screenshot in the report folder). All PF-F3 code parts are merged, the GuardDuty adapter (#5053) included. Missing:
1. journey j_66 and its green GitHub walks run (P-339);
2. the live AWS half, as #5053 named it: GuardDutyScan deployed to staging, with a clean file CLEAN and EICAR QUARANTINED read through the app.

**QA-860 (R1.102): Fixed, closed.** `check_qa860_find_slash_after_nav.ts` passes 3/3 twice on a fresh copy, and j_102 passes 20/20 on GitHub (walks 47559810567, main 4d8d0b5d2). R1.102 stays Works.

Checks on main 4b96ed1bce: new `tests/qa/check_r166_infected_held_named.ts` 6/6 twice · check_qa818 4/4 · check_pff3_guardduty 58/58 · _scan 51/51 · _gate 57/57 · _scanner_down 27/27 · _quarantine_notice 23/23 · _state 21/21 · check_qa860_find_slash_tabs 6/6.

Bugs: 0 new; closed QA-860. Records: CAPABILITIES (R1.66, R1.102), clauses.tsv (R1.66 1-2), BUGS.md and BUGS-CLOSED.md. No app code.

Questions for the tech lead (in the report): who writes j_66 (recommendation: the runtime lane, from the new qa check), and when the staging run through the app happens.

Cost: US$0, live AI off, no AWS call.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSWfH3iaXu4KQaXz6V
