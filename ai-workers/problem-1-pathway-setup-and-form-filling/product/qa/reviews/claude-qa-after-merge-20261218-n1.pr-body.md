Title: qa: after-merge 18 Dec rounds 7–8 — QA-1421 and QA-1420 closed; QA-1490 (check_csd1_part3 DW9, flaky) logged

Records only (qa paths). Cloud qa lane; rounds asked by Lead 21. Live AI off, US$0. Each retest ran on fresh isolated copies, with web rebuilt for the main tested.

## What
* `qa/reports/after-merge-2026-12-18-2225.md`, round 7:
  * **A. Main part 18** (run 50323549043, main 62d5e9288f): `check_csd1_part3.ts` DW9 failed twice. The EICAR file was still SCANNING after the 60 s wait (409, not 410). Local reruns: 22/22 on d20ae89efa (twice) and on 05a5c7bc13. No merge touches scanning.
  * **B. QA-1421**, after #7736, on main ec1e19bec3: `check_qa1421_portal_timeout.ts` 38/38, twice.
  * **C. Run 50329480511** (main 4d0c12d704): part 18 `check_csd1_part3.ts` PASS 22/22 and part 21 `check_se2_picker_session_browser.ts` PASS 7 of 7, both with no retry.
  * **D.** The text of the "Main part 18:" comment for #7799, which was refused (see the question below).
* `qa/reports/after-merge-2026-12-18-2249.md`, round 8. QA-1420, after #7741, on main 6182d114fe: `check_qa1420_change_password.ts` 38/38 and `check_qa1420_change_password_browser.ts` 22/22, twice, exit 0. Shots at 1440 and 390 px looked at.
* `qa/BUGS.md`: QA-1421 and QA-1420 removed. New row: QA-1490 (Minor, a test that fails now and then, not changed or quarantined).
* `qa/BUGS-CLOSED.md`: QA-1421 and QA-1420, each with sha, command and date.

## Counts
1 new bug (Minor, a test that fails now and then), 2 closed (both Major). No FILM-1-READY line moves: none is film-path.

## Question for the tech lead
QA-1490: does the CS-D1 owner widen DW9's scan wait, or make its lateness a separate failing line? (report 2225 §A)

My "Main part 18:" answer on #7799 was refused with: "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Undermining Oversight]." Its text is in §D of report 2225.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
