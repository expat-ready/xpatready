Title: qa: after-merge 18 Dec round 6 — #7485's rows: QA-1111, QA-1122, QA-394, QA-292, QA-1130 closed; QA-334 narrowed

Records and qa paths only. Cloud qa lane; round asked by Lead 21. Live AI off, US$0. Tested on main b63db5fccb, with the web rebuilt for it.

## What
* `qa/reports/after-merge-2026-12-18-2005.md`, round 6:
  * `check_minor_batch_h_browser.cjs` 35/35, exit 0.
  * New `tests/qa/check_qa1111_1122_named_buttons.ts` 13/13, exit 0. Every button QA-1111 and QA-1122 name measures 44 px at 375 x 812, the sign page's 3 buttons and "Invite people" included. The 1440 px fail side measures 36.
* `qa/BUGS.md`: QA-1111, QA-1122, QA-394, QA-292 and QA-1130 removed. QA-334 is narrowed to its 2 faults left: the drawer's "Provided by" next to "Who provides it when shared", and the cut-off release line.
* `qa/BUGS-CLOSED.md`: the 5 rows, each with sha, command and date.

## Counts
0 new bugs, 5 closed (all Minor), 1 narrowed. No FILM-1-READY line moves: none of these rows is film-path.

## Question for the tech lead
QA-334 (2) and (3): a fix row, or is (2) as designed? (report)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
