Title: qa: capability R1.54 — walks-boldsign 47825035106 on main 38064eb3a: W2 now green, W3 (second signer) red; Partial, clause 1 waits on FO-6jb-f3

**qa capability R1.54 (Lead 52, brief Q-54).** Records only, no app code. Cloud qa, isolated copies, live AI off, US$0.

* **Verdict: Partial, unchanged; no Works (P-339).**
* Stand-in rail green: walks [47806273934](https://github.com/expat-ready/xpatready/actions/runs/47806273934) j_54 22/22 on #5747's merge f341ee87d; locally 22/22 twice on 0a742972a. Clause 2 re-confirmed.
* **Waiting clause: clause 1, signing in the vendor's sandbox.** Its fix FO-6jb-f2 = #5747 is on main, but no `walks-boldsign` run has walked it since (last: 47772380258 on 6f715a4c0, red, before the fix). Run 47796989842 is `walks` (stand-in rail) on ccb460418, before #5747, so it does not prove clause 1.
* **Update: walks-boldsign [47825035106](https://github.com/expat-ready/xpatready/actions/runs/47825035106) on main 38064eb3a (Desk 3 dispatch): 11 PASS · 10 FAIL · 1 HELD.** W2 (client signs on BoldSign) now PASSES: #5747 works. W3 FAILS: the second signer (the firm; also W7 signer C) never gets BoldSign's signature dialog. Clause 1 waits on proposed fix row FO-6jb-f3 (runtime lane: replay W3 in artifact 16062198451), then another walks-boldsign. QA-879 updated. Attempt 2 ([attempts/2](https://github.com/expat-ready/xpatready/actions/runs/47825035106/attempts/2), the founder's re-run, job 146668495712) failed the same way (11/21, W3 first), so it is not a flake. The recording (traces 2 and 4) shows the cause: a second signer's page shows the first signer's signed box ("Required Signature Applied") first, and the test clicks it instead of its own "Fill Required Signature Field". FO-6jb-f3 is pushed on claude/fo-6jb-f3-second-signer (test-only; walks-boldsign runs on main only, so it needs a merge, then a dispatch on main).

Files: `qa/reports/2026-12-07-capability-r154-rewalk.md`, `qa/CAPABILITIES.md` R1.54 row, `qa/clauses.tsv` clause 2, `qa/BUGS.md` QA-879.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouHHHxC6ri79gRyHxR
