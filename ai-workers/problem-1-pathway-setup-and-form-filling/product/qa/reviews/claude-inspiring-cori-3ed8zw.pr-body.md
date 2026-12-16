Title: qa: capability R1.105 — re-walk on main f4e7d47579: Works unchanged, j_105 22/22 three times; #5934's merge walks 48014144069

**What and why.** `/qa capability R1.105` again, after this lane's proof PR #5934 merged, on main f4e7d47579 (31 commits after aca33ad88f; the nearest changes are the platform frame and header, IR-3 and IR-7). Fresh isolated copies. Records only, live AI off, US$0, no dispatch.
Completes: R1.105

**Verdict.** R1.105 **Works**, unchanged: j_105 22/22 three times (1 HELD each, the 90-day close, R1.22-later by A601) on main f4e7d47579. GitHub run on #5934's merge: walks [48014144069](https://github.com/expat-ready/xpatready/actions/runs/48014144069) j_105 success. Bugs: 0 new.

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_105` twice: 22 PASS, 0 FAIL, 1 HELD each (exit 0).
- `HEADED=1 xvfb-run -a node studio/tests/journeys/walk.mjs j_105`: 22 PASS, 0 FAIL, 1 HELD (exit 0).
- `run-suites.sh --only "check_aud5_keep_periods.ts check_pf11_firm_export.ts check_pf11c_close.ts check_pf21d_fo_eraser.ts"`: 57, 82, 48, 85 passed, 0 failed (exit 0).
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).
- GitHub's runners on #5934's merge 8ec890fd92: walks [48014144069](https://github.com/expat-ready/xpatready/actions/runs/48014144069) walk j_105 success; item-proof [48014143929](https://github.com/expat-ready/xpatready/actions/runs/48014143929) prove (R1.105) success. Main's head walks 48063490963 success (no j_105 planned: no R1.105 file changed).

**Questions for the tech lead.** None.

Report: `product/qa/reports/2026-12-08-capability-R1.105-f4e7d47.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowMmUDC1fftgoJuho8
