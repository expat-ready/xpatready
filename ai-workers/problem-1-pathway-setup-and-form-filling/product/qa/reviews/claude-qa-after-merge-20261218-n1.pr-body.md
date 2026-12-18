Title: qa: after-merge 18 Dec (W1-1) rounds 2-4 — QA-1342 closed after #7630; #7659 and #7678 PASS; QA-1072 narrowed

Records and qa paths only. Cloud qa lane, brief W1-1 (Lead 20; rounds 3 and 4 asked by Lead 21 and Desk 7). Live AI off, US$0. Round 1 (#7681, #7674, #7572, #7708, #7714: 5 of 5 PASS) merged as https://github.com/expat-ready/xpatready/pull/7761.

## What
* `qa/reports/after-merge-2026-12-18-1744.md`, round 2 (main 05cf50c940): **QA-1342 (Major, film path) PASS, closed.**
  * `run-suites.sh --only` on check_qa1342_picker_session_browser plus 4 neighbours: exit 0 (59/59, 99/99, 48/48, 22/22, 17/17).
  * The 659-address replay `tests/qa/check_stray_addresses_1216.cjs` counts 0 of QA-1342's 114 addresses (exit 1 only for QA-1343's 2 known addresses).
  * #7731 (tests only): required checks green. Its j_52 FAIL is NIGHTLY-RED-1218 J-52, with its fix open in https://github.com/expat-ready/xpatready/pull/7682, so it is not logged again.
* `qa/reports/after-merge-2026-12-18-1818.md`:
  * **Round 3** (main 69cecc30d2): #7659 CS-98s1a PASS (j_98 26/26 twice on CLOCK_FIXTURE copies; 6 suites exit 0). #7750 records only, read.
  * **Round 4** (main cf069fdc86): #7678 SHOW-PASSWORD PASS (6 suites exit 0; show_password 52/52).
  * It also holds the refused #7761 comment, word for word.
* `qa/BUGS.md`:
  * QA-1342 removed.
  * One dated summary line added.
  * QA-1072 gets a dated note: still Open, 1 of 4 steps now on screen (recruitment evidence).
* `qa/BUGS-CLOSED.md`: QA-1342 added, with main's sha, the commands and the date.

## Counts
* 0 new bugs (0 Blocker · 0 Critical · 0 Major · 0 Minor); 1 closed (QA-1342).
* No FILM-1-READY line changes colour.
* Line 1 still red: QA-1340, 1341, 1343 and 1363 are open.

## Questions for the tech lead
None open. Lead 21 answered the earlier three (QA-1344 after #7749; the screen01 quarantine count started; branch).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
