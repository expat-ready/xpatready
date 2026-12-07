Title: qa: capability R1.54 — re-walk on main 0a742972a: Partial; clause 1 (vendor sandbox) waits on a walks-boldsign run after #5747

**qa capability R1.54 (Lead 52, brief Q-54).** Records only, no app code. Cloud qa, isolated copies, live AI off, US$0.

* **Verdict: Partial, unchanged; no Works (P-339).**
* Stand-in rail green: walks [47806273934](https://github.com/expat-ready/xpatready/actions/runs/47806273934) j_54 22/22 on #5747's merge f341ee87d; locally 22/22 twice on 0a742972a. Clause 2 re-confirmed.
* **Waiting clause: clause 1, signing in the vendor's sandbox.** Its fix FO-6jb-f2 = #5747 is on main, but no `walks-boldsign` run has walked it since (last: 47772380258 on 6f715a4c0, red, before the fix). Run 47796989842 is `walks` (stand-in rail) on ccb460418, before #5747, so it does not prove clause 1.
* Next: the Lead dispatches walks-boldsign on main; on green qa scores Works and closes QA-879.

Files: `qa/reports/2026-12-07-capability-r154-rewalk.md` (+ 5 screenshots), `qa/CAPABILITIES.md` R1.54 row, `qa/clauses.tsv` clause 2.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouHHHxC6ri79gRyHxR
