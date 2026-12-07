Title: qa: capability R1.54 — Works: j_54 22/22 on the BoldSign sandbox on main ba9befcf5 (walks-boldsign 47851161044); QA-879, QA-888 closed

**qa capability R1.54 (Lead 52 brief Q-54; Lead 54 via Founder desk 4).** Records only, no app code. US$0, BoldSign sandbox only.

* **Verdict: Works (P-339).** walks-boldsign [47851161044](https://github.com/expat-ready/xpatready/actions/runs/47851161044) on main ba9befcf53 (after #5804, FO-6jb-f3), job j_54: **22 PASS · 0 FAIL · 0 HELD** on the BoldSign sandbox rail. Both clauses are confirmed in `qa/clauses.tsv`.
* **QA-879 closed** (#5747 and #5804 fixed the test; the proof is the run above). **QA-888 closed**: `check_fo6ds_r154_browser.ts` 43/43 on an isolated copy of ba9befcf5, plus W3 green on BoldSign. The `qa/built/FO-6ds-r154.md` marker is deleted. The closed rows are in `history/qa-bugs-closed-2026-12-07-r154.md`.
* `check-works-set.mjs`: 78 PASS, 1 FAIL ("a base with no acceptance pack … never an empty set"). It fails the same way on main ba9befcf5 without this change, so it was already failing.

Files: `qa/reports/2026-12-07-capability-r154-works.md`, `qa/CAPABILITIES.md` (R1.54 → Works), `qa/clauses.tsv`, `qa/BUGS.md`, `history/qa-bugs-closed-2026-12-07-r154.md`, `qa/built/FO-6ds-r154.md` (deleted).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouHHHxC6ri79gRyHxR
