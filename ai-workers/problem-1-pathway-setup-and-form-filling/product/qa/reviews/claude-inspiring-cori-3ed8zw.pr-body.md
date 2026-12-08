Title: qa: capability R1.105 — after #5861 and #5716 on main aca33ad88f: Works unchanged, j_105 22/22 three times; #5861's merge walks 47951702393

**What and why.** Lead 62's brief: lead-watch saw R1.105 merged in #5861 with no qa proof PR (P-728). `/qa capability R1.105` on main aca33ad88f (after #5861 and #5716), on fresh isolated copies. Records only, live AI off, US$0, no dispatch.
Completes: R1.105

**Verdict.** R1.105 **Works**, unchanged: j_105 22/22 three times (1 HELD each, the 90-day close, R1.22-later by A601) on main aca33ad88f; GitHub run on #5861's merge: walks [47951702393](https://github.com/expat-ready/xpatready/actions/runs/47951702393) j_105 success. Bugs: 0 new.

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_105` twice: 22 PASS, 0 FAIL, 1 HELD each (exit 0).
- `HEADED=1 xvfb-run -a node studio/tests/journeys/walk.mjs j_105`: 22 PASS, 0 FAIL, 1 HELD (exit 0).
- `run-suites.sh --only "check_aud5_keep_periods.ts check_pf11_firm_export.ts check_pf11c_close.ts check_pf21d_fo_eraser.ts"`: 57, 82, 48, 85 passed, 0 failed (exit 0).
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).
- GitHub's runners on #5861's merge b2c26c428c: walks [47951702393](https://github.com/expat-ready/xpatready/actions/runs/47951702393) walk j_105 success; item-proof [47951702174](https://github.com/expat-ready/xpatready/actions/runs/47951702174) prove (R1.105) success. Main's head walks 47981979747 planned no j_105 (no R1.105 file changed since b2c26c428c; only #5716's mailbox code and tests).

**Questions for the tech lead.** None.

Report: `product/qa/reports/2026-12-08-capability-R1.105-after5861.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowMmUDC1fftgoJuho8
