Title: qa: after-merge 17 Dec — 25 of 25 app merges pass, 4 bugs closed, QA-1343 narrowed to 2 addresses, no new bug (main 33580de4e)

**What and why.** The scheduled qa after-merge round (qa-due.sh DUE on main 33580de4e, #7442 GOLDEN-PRIYA-WON) tested 0d4567bdf..33580de4e: 44 merges, 25 with app or check changes. A second qa session (the night list's row 1) added retests of the serious fixes on main 492972bc0c to the same PR. Report: `product/qa/reports/after-merge-20261216-2309.md`.

**Plan.** /qa after-merge: run the range's own checks twice on fresh isolated copies, the all-screens sweep, the qa/ and runtime/ checks, the Film 1 recorder (12 scenes), the graph, clauses and decision-impact; re-score the six qa/built rows; retest the open bugs whose fixes merged.

**Checks and results** (each command and its exit code):
* `run-suites.sh --only` with the range's 51 suites: 50 local suites PASS, 0 FAIL lines (run 1 plus run 1b); r15_staging_walk runs on staging only, and it is green on GitHub (run 49921343232).
* `run-suites.sh --only` again on 12 suites (the DUE merge, the built rows, the fixes): exit 0, 12/12.
* `tests/demo/capture-demo.ts name=qa_film port=4477`: exit 0, 12 of 12 scenes.
* runtime_r1c 148/148 (alone); qa1321_retest 11/12 (its known FAIL, recorded by #7455); qa1363 11/12 (QA-1363 still open); stray_addresses_1216: QA-1343 down from 16 addresses to 2.
* `clauses.py check`: 0 problems. `graph.mjs --write`: G3 500, G6 30, no new Gap.
* main 33580de4e on GitHub: item-proof, deploy, demo-update, main-smoke, walks and CodeQL are all success.

**Before and after:** nothing visible (records only)

**On the demo:** nothing

**Cost:** US$0

**Risk:** low: records only (report, BUGS rows, the history file, qa/built deletions, GRAPH.md).

**How to revert:** revert this PR

**Questions** (each with your recommendation): in the report's "Questions for the tech lead". (1) Merge #7379 first, then close #7294 and #7022. (2) The retitle and label: the steps file. (3) QA-1343's 2 remaining addresses: keep them on the row.

**Done when:** the Lead labels it and it merges.

Duplicate check: one after-merge PR per DUE round (qa-due.sh); the night-list retests joined this PR rather than opening a second one.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSNiJBeH3TXsE7UVxX
