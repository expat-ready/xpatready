Title: qa: capability R1.105 — Partial unchanged (j_105 20/22 twice, was 19/22: the hold page's download now passes); parts missing PF-11c part 2, AUD-2c, PF-11x, QA-801

**What and why.** `/qa capability R1.105` (keep periods; a leaving firm is closed, not deleted) for Lead 43, started by Founder desk 2, on origin/main bf5a63b105. The desk named #5275; that PR is the previous qa records PR, so the re-walk covers the app parts merged since the last score (5b02ea8fa): PF-11s (#5221) and PF-11 part 2b. Isolated copies only, live AI off, US$0. Records only, no app code.

**Plan (done).**
1. Walk j_105 twice, each on a fresh isolated copy (qa105_1 :4475, qa105_2 :4476), started and stopped in one command.
2. Rescore the R1.105 row and its clauses; write the report.

**Checks and results** (each command and its exit code):
- `tsx studio/tests/journeys/j_105.ts qa105_1 4475`: 20/22 (exit 1: W2, W5 close FAIL, as expected).
- `tsx studio/tests/journeys/j_105.ts qa105_2 4476`: 20/22, the same two FAIL (exit 1).
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).

**Verdict.** Partial, unchanged; 1 of 3 clauses. No verdict (P-606): parts missing PF-11c part 2, AUD-2c, PF-11x, QA-801's deleter callers. New: W4's screen step passes (the hold page offers the firm's data download). No regression, no new bug.

**P-339.** No walks run of j_105 on main on GitHub's runners (main's walks runs ran only j_91). This lane's `walks.yml` dispatch was refused by its session permissions.

**Question for the tech lead.**
1. Does R1.105 clause 3 follow P-916 (the 90-day close moves to R1.22-later), or does the close stay in Release 1? (open since 5 Dec)
2. Please dispatch `walks.yml` journeys `j_105` on main (P-339).

Report: `product/qa/reports/2026-12-07-capability-R1.105.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
