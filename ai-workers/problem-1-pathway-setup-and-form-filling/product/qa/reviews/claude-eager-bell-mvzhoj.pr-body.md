Title: qa: capability R1.34 — Works: j_34 19/19 on main (walks 47600514207); QA-838 closed

Records only (plus one qa-owned check fix). `/qa capability R1.34` for Lead 36, on main fb0f945a2. Live AI off, US$0.

- **R1.34 → Works (P-339).** walks.yml run [47600514207](https://github.com/expat-ready/xpatready/actions/runs/47600514207) on main b47b747bd (#5215), job "walk j_34" 19 PASS 0 FAIL, ending at the next capability's first step. Main since then changes only calendar code.
- Here on fresh isolated copies: j_34 19/19 twice, pf26s browser 66/66 twice, `qa_r134_walk` 26/26 at 400/1024/1440, API packs 64/23/13/19.
- `qa/clauses.tsv`: R1.34's 3 clauses confirmed on fb0f945a.
- QA-838 closed → `history/qa-bugs-closed-2026-12-06-r134.md`; `qa/built/R1.34.md` removed.
- `tests/qa/qa_r134_walk.ts`: quoting error at line 192 fixed (it did not compile). No assertion changed.
- Report: `qa/reports/2026-12-06-capability-R1.34.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiS8Mqyyr7TweUkN3S2
