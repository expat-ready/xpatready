# qa: GJ3 passes on main after #7152 (12/15): j_23 and j_35 pass twice each

The tech lead asked for this check: after #7152 merged, re-run j_23 and j_35 twice each on current main, each time in a fresh isolated copy, and record GJ3.

- Main: 7199656611. Each `walk.mjs` run started and stopped its own isolated copy.
- j_23: 15/15 and 15/15. j_35: 21/21 and 21/21.
- GJ3 counts as **pass**; the score is **12/15**: GJ1, GJ2, GJ3, GJ4, GJ5, GJ6, GJ8, GJ9, GJ11, GJ12, GJ13, GJ15.
- Open: QA-1264 (UX · Minor, Cases search). It does not hold GJ3, per the tech lead's answer to question 2.
- Still waiting: GJ10 (QA-1265 + CP1-PORTAL-SIGN #6838 + CP1-PORTAL-PAY) and GJ14 (GJ14-FIX).

Records only. Files: `product/qa/golden-journeys-2026-12-14b.md` (batch 9 and the hand-over line) and this body.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKL4tn5MQ4iUmCZLNDY
