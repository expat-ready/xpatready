Title: qa: capability R1.120 — Not built → Partial, both clauses confirmed on 00a09e699 (P-916 text); Works held for P-339; new j_120 gate A walk

**What and why.** `/qa capability R1.120` (our global templates, narrowed by P-916) for Lead 43, after #5512 (PF-120 part 3b) merged at 04:31 IST 7 Dec. Isolated copies only, live AI off, US$0. Records and a qa journey only, no app code.
Completes: R1.120

The line above is there so that, when this PR merges, item-proof walks R1.120's journey on main's head on GitHub's runners (P-339). #5512's merge proved nothing: its body had no `Completes:` line (item-proof 47713655684 skipped prove), and no `tests/journeys/j_120.ts` existed (walks 47713655715 walked nothing).

**Plan (done).**
1. Parts: PF-120 parts 1 (#5276), 3a (#5446) and 3b (#5512) are on main. Parts 2 and 4 (the 7-day notice) are R1.120-later by P-916.
2. Run the two PF-120 suites twice, each on fresh isolated copies.
3. Write `tests/journeys/j_120.ts`, a by-screens walk of both clauses with the walls, checked underneath. It ends at the next capability's first step: a firm reads the ExpatReady email just published.
4. Walk it three times with `walk.mjs`, one of them headed.
5. Records: apply P-916's text to the row, rescore it and its clauses, write the report.

**Checks and results** (each command and its exit code):
- `bash product/tools/run-suites.sh --only "check_pf120_templates.ts check_pf120_templates_browser.ts"` twice: exit 0 both times (38/38 and 40/40 each time).
- `node studio/tests/journeys/walk.mjs j_120`: 19/19 twice (exit 0).
- `HEADED=1 xvfb-run -a node studio/tests/journeys/walk.mjs j_120`: 19/19 (exit 0).
- `node studio/tools/item-proof.mjs plan R1.120`: journey `tests/journeys/j_120.ts`, journeyExists true.
- `python3 product/tools/clauses.py seed` re-split R1.120 to the P-916 text; `clauses.py check`: 0 problems (exit 0).

**Verdict.** R1.120 Not built → **Partial**: both narrowed clauses are confirmed on screen. Works is held only for P-339, which this PR's merge supplies. qa moves the row to Works after reading that verdict. Bugs: none new.

**Question for the tech lead.**
1. Is this the route you want? #5512's own question 1 asked you to add `Completes: R1.120`, and this PR carries it with the new journey. The alternative is a by-hand item-proof on #5512 once `j_120` is on main.

Report: `product/qa/reports/2026-12-07-capability-R1.120.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
