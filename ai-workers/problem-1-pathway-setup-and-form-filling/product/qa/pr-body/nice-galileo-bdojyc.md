**What and why.** `/qa capability R1.105`, re-scored on Lead 44's ruling A601 (clause 3's 90-day close follows P-916 to R1.22-later), on main bc0cb3d2a. Records and qa's own journey only, no app code, live AI off, US$0, no dispatch.
Completes: R1.105

The line above is there so this merge's item-proof and walks run the new j_105 on main's head on GitHub's runners (P-339). qa then moves the row to Works.

**Verdict.** R1.105 stays Partial; **all 3 clauses are confirmed** on the narrowed text (was 1 of 3). Works is held for P-339 only.

**The Lead's three parts.** QA-801 is closed: W2 now drives PF-21d's real erasure, the activity-log lines are KEPT by their 7-year floor, and the request ends HELD. PF-11c part 2 no longer blocks: it is R1.22-later by A601, and W5's close is printed HELD. PF-11x is on main: `check_pf11_firm_export` is 82/82. None of the three blocks Works now.

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_105` before the change: 20/22 (exit 1: W2, W5 close).
- After the change: `walk.mjs j_105` 22/22 + 1 HELD (exit 0), and `HEADED=1 xvfb-run -a … walk.mjs j_105` 22/22 + 1 HELD (exit 0).
- `run-suites.sh --only "check_aud5_keep_periods.ts check_pf11_firm_export.ts check_pf21d_fo_eraser.ts"` twice: exit 0 (57, 82 and 84 passed, 0 failed, each time).
- `python3 product/tools/clauses.py seed`, then `check`: 0 problems (exit 0). `item-proof.mjs plan R1.105`: journey exists.

**Questions for the tech lead.** (1) A601 as a P- row in DECISIONS.md? (2) W2's reading of "deleting inside it refused" (the floor records kept, the request HELD, the name cleared): agreed?

Report: `product/qa/reports/2026-12-07-capability-R1.105-A601.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
