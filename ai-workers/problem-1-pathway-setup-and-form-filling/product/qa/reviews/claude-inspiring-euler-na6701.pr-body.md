qa: capability R1.57 — Partial on 25531258a: only part 5 (test-mode proof, R1.57-j57a, #5086) missing

**Run:** `/qa capability R1.57` for Lead 30. Main 25531258a; isolated copy; live AI off; no Stripe key; US$0.

**Verdict: Partial, 2 of 3 clauses confirmed.** j_57 in fake-rail mode scored **24/26 twice**. The only FAILs are W1 (the account read from Stripe) and W4 (Stripe's hosted page in test mode). Both are part 5, which waits on the keyed walk #5086, still open for the founder's merge.

- FO-7c (the API): on main for R1.57's scope (#2938, #3633, #4722, #4798). Part 3, card refunds, is outside R1.57.
- FO-7s2 pay links on the invoice: "Copy pay link" is on main (#5084). "Send pay link" and the break alert moved to R1.57-later (P-916).
- FO-7s2 the client's public pay page: on main (#5084).
- Clauses: 2 (operating, never trust) and 3 (failed card unpaid with its reason) confirmed. Clause 1 (test mode) is not, pending #5086.

Bugs: none new. Records only: CAPABILITIES R1.57, clauses.tsv, report `qa/reports/2026-12-05-capability-R1.57.md` and its four screenshots.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ8NXZFR5FJMqFG2yW
