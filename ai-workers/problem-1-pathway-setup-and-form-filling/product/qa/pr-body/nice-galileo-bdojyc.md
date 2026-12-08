Title: qa: capability R1.105 — re-walk on main 471857333f: Works unchanged, j_105 22/22 twice; #5780's merge proved R1.105

**What and why.** Lead 57 asked for a re-walk of R1.105 on main and a qa proof PR (P-728). The proof PR already exists: #5780, this lane's, merged 19:53 IST 7 Dec. Its merge's item-proof [47841406399](https://github.com/expat-ready/xpatready/actions/runs/47841406399) gave `prove (R1.105)` success, and walks [47841406229](https://github.com/expat-ready/xpatready/actions/runs/47841406229) gave j_105 success. This PR adds the re-walk on today's main. Records only, live AI off, US$0, no dispatch.
Completes: R1.105

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_105` twice on main 471857333f: 22/22 plus 1 HELD each time (exit 0). The HELD step is the 90-day close, R1.22-later by A601.
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).

**Verdict.** R1.105 Works, unchanged. Bugs: 0 new.

Report: `product/qa/reports/2026-12-08-capability-R1.105-rewalk.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
