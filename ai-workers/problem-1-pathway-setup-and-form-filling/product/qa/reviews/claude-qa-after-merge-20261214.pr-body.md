Title: qa: after-merge 14 Dec — in progress (main ceed1f1e7)

qa after-merge round on main ceed1f1e7 (47917b773..ceed1f1e7, 42 merges). **Interim, pushed before the account switch:** 42 of 42 runs green (21 checks ×2); R1.85 clause 3 confirmed; QA-1131 fixed on main by #6861 (queue-only-merge green on every push since); graph G3 442, no new Gap. Report: `qa/reports/after-merge-20261214.md`.

**To resume (Handover, P-218):** on this branch, rerun the checks the report lists as pending, each twice on a fresh isolated copy with its usage-line settings. Then add R1.72 clause 2 if `check_case_rq07b_links_page*.ts` pass (the Answers Lead's wording on #6855, 13 Dec 14:58 UTC), delete `qa/built/ADOPT-19.md` if `check_adopt19_no_access_browser.ts` passes, and replace this body with the final verdict table.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowEZ9Hk4HrAB6Fh7eA
