Title: qa: R1.3 scored on GitHub's j_3 walk 47843943532 — Partial, clause 1 not (QA-897)

Records only. Follow-up to #5794 (merged), as Lead 53 asked: score R1.3 on a GitHub walk with its run id (P-339).

* Walks run 47843943532 (push on main 2abbc6c5, #5794's merge), job `walk j_3`: 33 passed, 1 failed. The FAIL is W4 clause 1: firm A's `runtime_case` row reads 1 for firm B at the database (QA-897). PR walk 47829173883 on 74b66d7e gave the same lines.
* R1.3 stays Partial. Run id in `qa/CAPABILITIES.md`. Clause 1 is `not`, now on 2abbc6c5, and clause 2 stays confirmed (`clauses.py check`: 0 problems). The report has a "GitHub run of j_3" section.
* It turns Works on a green j_3 walk after CS-W4 part 3 (#5606, #5721).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoud6QYSqvZpWh8X6wo
