qa: capability R1.60 re-walk — Works: j_60 23/23 from a fresh firm on walks 47791392768; QA-918 closed

**qa capability R1.60 re-walk, 7 Dec (cloud qa, for Lead 50), main 735c64b6d (L-60 #5693's merge).** Records plus one qa check generator; no app code.

## Verdict
* **R1.60 Partial → Works.** Walks run [47791392768](https://github.com/expat-ready/xpatready/actions/runs/47791392768), job 146534388478: j_60 **23/23** on 735c64b6d. Both firms start with **no** `money_payment_settings` row (asserted). Firm A's Owner sets up payments and answers trust Yes on Money › Getting paid by screen; firm B sets up on L-60's route. Clauses c1 and c2 confirmed in `qa/clauses.tsv`.
* **QA-918 closed** (moved to `history/qa-bugs-closed-2026-12-07-r160.md`); `qa/built/L-60.md` deleted (re-scored).
* **R1.56, R1.57, R1.59 re-scored from a fresh firm, stay Works.** These are local runs, twice each, of variants of their journeys with the SQL insert replaced by L-60's route: j_56 18/18, j_59 16/16, j_57 28/30 on the fake rail (the same 2 Stripe test-mode FAILs as the unchanged j_57: 27/29). Each row notes it; their GitHub run ids are unchanged.

## Files
* `product/qa/CAPABILITIES.md`: R1.60, R1.56, R1.57, R1.59.
* `product/qa/clauses.tsv`: R1.60 c1, c2 confirmed.
* `product/qa/BUGS.md`, `product/history/qa-bugs-closed-2026-12-07-r160.md`, `product/qa/built/L-60.md` (deleted).
* `product/qa/reports/2026-12-07-capability-R1.60-rewalk.md`.
* `prototype/studio/tests/qa/qa918_fresh_firm_variants.mjs`: writes the fresh-firm variants (not committed; they are regenerated).

## Questions for the Lead
1. Concept gap G1: tax registration and trust/operating details have no write route, so a real fresh firm cannot **send** a deposit request or charge tax. Log a Gap row? Recommendation: yes.
2. Should j_56, j_57 and j_59 drop their SQL insert the way j_60 did? Recommendation: yes, by the owning lane.

## Checks
`clauses.py check`: 0 problems. `check-docs.sh`: docs OK.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowtB5bT5Ch7Ds9FdfU
