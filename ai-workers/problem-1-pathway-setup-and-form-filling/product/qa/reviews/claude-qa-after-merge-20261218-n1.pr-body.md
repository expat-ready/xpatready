Title: qa: after-merge 18 Dec (W1-1) round 5 — QA-1343 closed after #7627; #7634 and #7766 PASS

Records and qa paths only. Cloud qa lane, brief W1-1, rounds asked by Lead 21 and Desk 7. Live AI off, US$0. Rounds 1-4 merged as https://github.com/expat-ready/xpatready/pull/7761 and https://github.com/expat-ready/xpatready/pull/7774.

## What
* `qa/reports/after-merge-2026-12-18-1941.md`, round 5:
  * #7766 (c75 race, tests): PASS, 37/37 twice.
  * #7634 (UI-6 case header): PASS. 7 suites exit 0, and the qa GJ14 checks 29/29 and 26/26.
  * #7627: PASS, and **QA-1343 (Major, film path) closed**. Its check is 33/33. The 659-address replay counts 0 addresses for QA-1343, and COUNTED is 0, exit 0.
* `qa/BUGS.md`: QA-1343 removed; the dated summary line extended.
* `qa/BUGS-CLOSED.md`: QA-1343 added, with main's sha (bbc37be7b9), the commands and the date.

## Counts
0 new bugs. 1 closed (QA-1343); with QA-1342 in round 2, both stray-address Majors the replay counts are now 0. No FILM-1-READY line changes colour: line 1 still has QA-1340, QA-1341 and QA-1363 open.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
