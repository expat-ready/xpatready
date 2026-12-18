Title: qa: after-merge 18 Dec (W1-1) — round 1 batch 5 of 5 PASS; QA-1342 closed after #7630

Records and qa paths only. Cloud qa lane, brief W1-1 (Lead 20). Live AI off, US$0. Tested on main 05cf50c940; #7731 (main 0b179b17fe, tests only) was judged from its CI.

## What
* `qa/reports/after-merge-2026-12-18-1710.md` (round 1): #7681, #7674, #7572, #7708 and #7714 each PASS. Their PR bodies name no QA- rows.
  * 10 suites: `run-suites.sh --only …`, exit 0.
  * A walk by screens at 1440 and 390 px: `tests/qa/walk_after_merge_1218.ts`, 27/27, exit 0.
  * screen01_api 135/135, twice.
* `qa/reports/after-merge-2026-12-18-1744.md` (round 2): **QA-1342 (Major, film path) PASS, closed.**
  * Its own check plus 4 neighbouring suites: exit 0 (59/59, 99/99, 48/48, 22/22, 17/17).
  * The 659-address replay counts 0 of QA-1342's 114 addresses. It exits 1 only for QA-1343's 2 known addresses.
* `qa/BUGS.md`: QA-1342 removed; one dated summary line added.
* `qa/BUGS-CLOSED.md`: QA-1342 added, with main's sha, the commands and the date.
* `prototype/studio/tests/qa/walk_after_merge_1218.ts`: the walk, replayable.

## Counts
0 new bugs (0 Blocker · 0 Critical · 0 Major · 0 Minor). 1 closed (QA-1342). Round 3 (`qa/reports/after-merge-2026-12-18-1818.md`, main 69cecc30d2): #7659 PASS (j_98 26/26 twice, 6 suites exit 0); QA-1072 stays Open, 1 of 4 steps now on screen; #7750 records, read. No FILM-1-READY line changes colour:
* Line 1: QA-1340, 1341, 1343 and 1363 are still open.
* Lines 3, 6, 13, 23 and 27: each still lacks its run evidence.
* #7731's walk j_52 FAIL (the lead page's Messages card names WhatsApp, P-987) is NIGHTLY-RED-1218 J-52. Its fix is open in https://github.com/expat-ready/xpatready/pull/7682, so it is not logged again.

## Questions for the tech lead
1. QA-1344 counts 53 addresses in the replay (16 Dec: 14): is that a real rise, or the same addresses marked twice? (round 2 report)
2. check_screen01_api's QUARANTINE entry: start the 5-green count? (round 1 report)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
