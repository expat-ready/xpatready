Title: qa: capability R1.61 after #4722 — Partial, one part missing: FO-7c2b part 2 (the copy's pay page)

**What and why.** qa I, `/qa capability R1.61` for Lead 7 (15:1x IST, 3 Dec), after #4722 (FO-7c2b part 1, a card payment recorded from the processor's event) merged at 14:47 IST. R1.61 was walked on main bbec498e2 as a person and underneath, on an isolated copy with live AI off and the fake rail, US$0. **Verdict: Partial (unchanged), one part missing, no verdict (P-606).** Gaps, nearest first: (1) FO-7c2b part 2, the copy's own pay page. It is drafted in `design/backlog-drafts-S1-2026-12-02.md` but has no BACKLOG row and no PR. (2) Then j_61 W5-W7 green and a `walks.yml` run with j_61 on main's head (P-339). Report: `qa/reports/2026-12-03-capability-R1.61-qaI.md`; the row is in `qa/CAPABILITIES.md`, and clauses 1-3 are re-confirmed in `qa/clauses.tsv`.

**Plan.** Records only: the report, the R1.61 row, its three clause lines and this body. No app code, no tests.

**Checks and results** (each command and its exit code):
* `npx tsx studio/tests/journeys/j_61.ts qa61 4473`, twice: 17/20, exit 1. The same 3 FAIL as before #4722: W5 `{"payUrlHost":"none","paidBefore":"0"}`, because the fake rail keeps the card off (FO-7c2b part 2); W6 and W7 need W5's payment.
* `npx tsx studio/tests/qa/check_r161_pay_states.ts 4473 xr_studio_qa61`, twice: 22/22, exit 0
* `npx tsx studio/tests/check_fo7c2b_card_event.ts`, twice: 53/53, exit 0
* `python3 product/tools/clauses.py check`: 0 problems, exit 0

**Before and after:** nothing visible (records).

**On the demo:** nothing.

**Cost:** US$0; live AI off; no priced button clicked.

**Risk:** low: records only.

**How to revert:** revert this PR.

**Questions** (each with your recommendation):
1. FO-7c2b part 2 has no BACKLOG row and no PR. Move the drafted row to BACKLOG and start it in the runtime lane? Recommendation: yes. It is the only part between R1.61 and Works (about 250 lines, the draft's size).

**Done when:** R1.61 has a verdict with its exact gap list in `qa/CAPABILITIES.md`, with its evidence file.

Duplicate check: qa F's hand-over (`claude/qa-f-capability` 337396b74) left this exact re-walk; no other qa lane holds R1.61; no open PR names FO-7c2b or R1.61 (GitHub, 15:3x IST).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoMr2Kxd9bz2BBKtuP
