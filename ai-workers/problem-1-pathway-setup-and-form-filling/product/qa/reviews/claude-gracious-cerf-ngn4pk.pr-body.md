Title: qa: capability R1.121 — Works on walks 47509957062 (j_121 12/12 on #5148's merge, main's code); depth walk; QA-848 closed (founder: split it); QA-869, QA-870 Minor

**Re-score (for Lead 28): Works (P-339).**
* j_121 passed 12/12 on GitHub's runners: walks run 47509957062, job 145642823724, on da038ba40d, the merge of #5148, on the configured checkpoint.
* From that commit to main 0728a9c1b, only qa records changed.
* Clauses: 3 of 3 confirmed.
* QA-848 is closed by the founder's decision (#5154).
* Main's report for this capability (from the parallel round, which wrote j_121) stays as written. This round's report is `qa/reports/2026-12-05-capability-R1.121-qa-depth.md`.
* Bugs renumbered: QA-852 and QA-853 are now QA-869 and QA-870, because main uses QA-852 and QA-853 for R1.55.

**What and why (the depth round).** `/qa capability R1.121` (firm capability switches: Escalation, At-risk marks), started by the desk for Lead 26 after both parts of PF-121 merged ([#4743](https://github.com/expat-ready/xpatready/pull/4743) schema and runtime, [#4928](https://github.com/expat-ready/xpatready/pull/4928) screens). Walked on main 1921de594 as a person (Owner, an Admin made through the Team API, a Case Officer) and underneath (API, database, audit), on an isolated copy, live AI off, US$0. Main's head e9c9fd641 changes no PF-121 file.

**Verdict: Partial, 2 of 3 clauses (not Works).**
* Clauses 1 and 3 are confirmed: an Owner or an Admin changes both switches, one audit line per change; a Case Officer sees them read-only and gets 403.
* Clause 2 is confirmed for At-risk marks only. With it off, the filter and the marks are gone, the API answers 409 FEATURE_OFF, no new mark is made, and the history is kept.
* Escalation has no effect on main, because AG-11's routing is not built: the BACKLOG row's Question 2.
* There is no j_121 recorded walk, so there is no GitHub run id (P-339).

Report: `qa/reports/2026-12-05-capability-R1.121.md`.

**Plan.** Records and one qa check only, no app code:
* the report;
* the R1.121 row in `qa/CAPABILITIES.md`;
* three clause lines in `qa/clauses.tsv`;
* QA-869 and QA-870 in `qa/BUGS.md` (numbers self-assigned after the open qa PRs' QA-851);
* `studio/tests/qa/check_qa_r1_121_walk.ts`. Its two failing lines replay QA-869 and QA-870.

**Checks and results** (each command and its exit code; isolated copy `qa121` on :4471):
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf121_switches.ts`: 37/37, exit 0.
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf121_switches_browser.ts 4471 xr_studio_qa121`, three runs: 34/35 (exit 1), 35/35 (exit 0), 35/35 (exit 0). Run 1 failed W5 because its wait accepts an intermediate debounced search; the cause is in the test, not the product (report, S3).
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r1_121_walk.ts 4471 xr_studio_qa121`, on main 46024cb2f, run twice: 44/44, exit 0 each time, plus 2 HELD lines for the open Minor bugs QA-869 and QA-870 (the HELD convention of `j_91`: never green, never a FAIL). Any other FAIL exits 1 (`process.exitCode = summary() ? 1 : 0`, B160). No fixed waits (LR-151): each wait is on a condition.
* `python3 product/tools/clauses.py check`: 302 clauses, 0 problems, exit 0.
* CI on the merged PRs: #4743 ci run 47121927864 success; #4928 ci run 47470464502 success.

**Not done this round.**
* `graph.mjs`, c8 coverage and `run-suites.sh`: out of scope for one capability; the CI runs above stand in (P-85).
* The read-only walk on :4400: the demo does not run in this cloud copy.

**Questions for the tech lead.**
1. Question 2: can R1.121 be Works with Escalation inert? Recommendation: split it. R1.121 becomes Works without Escalation's "hidden and refused", and that clause moves to AG-11's row.
2. A j_121 journey, as the next screens item?

Card unchanged: records and a qa check only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPjnE8ToNWx5iTtFCN
