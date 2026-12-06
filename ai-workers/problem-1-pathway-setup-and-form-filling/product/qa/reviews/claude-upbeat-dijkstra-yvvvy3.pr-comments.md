# PR comments for expat-ready/xpatready#5275 (qa capability R1.22 R1.105, branch claude/upbeat-dijkstra-yvvvy3): Lead 37 posts these

Comment 1 (the review line; diff-only re-review of the conflict merge, a fresh reviewer with no earlier round on this PR):

Fresh reviewer: Approve cb2245391e

(0 Important, 2 Nit, both fixed in the records-only commit after cb2245391e: the report's verdict row names PF-11x and PF-5s-p3, and
the PR body drops the answered question. `git diff cb2245391e..HEAD --stat` shows only `product/qa/reports/2026-12-05-capability-R1.22-R1.105.md`
and `product/qa/reviews/`. Checked: nothing from main lost (only QA-886, the R1.22 and R1.105 rows, their clauses, and the PR's own files differ from main);
QA-886 unused on main; main's QA-877 (R1.118) kept; `clauses.py check` 0 problems; no personal names.)

Comment 2 (checks on cb2245391e, a merge of origin/main 4799daa8f; conflicts in qa/BUGS.md, qa/CAPABILITIES.md, qa/clauses.tsv, resolved by keeping main's rows and adding this PR's):
`clauses.py check` 0 problems (303 clauses); check-records-keep-facts 12/12; check-names-check 9/9; check-works-set 78/79, and the one FAIL
("a base with no acceptance pack … exit 2") also fails on plain origin/main 4799daa8f, so it was already there (not this PR). check-docs flags only main's STATE.md time (not this PR).
No app code changed, so no app suite reruns. tests/qa/check_r122_hold_banner.ts is unchanged since its runs on 5b02ea8fa.
P-270: this merge is allowed because of the conflict (Lead 37). The cloud lane did not label, mark ready or merge (P-911).

Comment 3 (Question for the tech lead): P-916 moves R1.22's "then closes" to R1.22-later. Does R1.105 clause 3's "closed at 90 days" follow it?
