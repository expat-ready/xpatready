Title: qa: after-merge 14 Dec — PASS, 42 merges (98/98 runs); R1.72 c2, R1.85 c3 confirmed

qa after-merge round on main ceed1f1e7 (47917b773..ceed1f1e7, 42 merges), plus the four rows #6855 left without a verdict (#6782, #6775, #6771, #6753) and the Answers Lead's answers there (13 Dec 14:58 UTC).

**Verdict: PASS.** 98 of 98 runs exit 0 (49 checks and journeys, each twice on fresh isolated copies). Every merge has a verdict: `qa/reports/after-merge-20261214.md`. No new bug (0 Blocker · 0 Critical · 0 Major · 0 Minor). QA-1131 is fixed on main by #6861.

Records only:
* `qa/clauses.tsv` and `qa/CAPABILITIES.md`: R1.72 clause 2 (case links), R1.85 clause 3 (human review), both confirmed this round.
* `qa/GRAPH.md` regenerated: G3 442, no new Gap.
* `qa/built/ADOPT-19.md` re-scored PASS and deleted.
* The report.

Question for the tech lead: main-smoke has sat queued on the last 12 main pushes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowEZ9Hk4HrAB6Fh7eA
