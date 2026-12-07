Title: qa: capability R1.105 — Works: walks 47817495824 j_105 22/22 on main 5c16542363 (#5609's merge); A601 text

**What and why.** `/qa capability R1.105` after #5609 (PF-11c part 2) merged at 17:41 IST, as Lead 49 asked (through Founder desk 3): R1.105 was parked until #5609 merged and j_105 was green on main. Records only, no app code, live AI off, US$0, no dispatch.
Completes: R1.105

**Verdict.** R1.105 Partial → **Works**, all 3 clauses on the A601 text.

**P-339.** walks run [47817495824](https://github.com/expat-ready/xpatready/actions/runs/47817495824) on main 5c16542363, `walk j_105`: 22 PASS, 0 FAIL, 1 HELD (the close, R1.22-later). Earlier, item-proof 47771399208 had `prove (R1.105)` success on 6cc691a427. Item-proof on #5609's merge skipped `prove`: #5609's body has no `Completes:` line.

**Checks and results** (each command and its exit code):
- `node studio/tests/journeys/walk.mjs j_105` twice on main fb6e4d0186: 22/22 plus 1 HELD each time (exit 0).
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).

**Question for the tech lead.** The close is built now (#5609). Should it be walked in R1.22-later's journey (recommended) or in j_105?

Report: `product/qa/reports/2026-12-07-capability-R1.105-works.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
