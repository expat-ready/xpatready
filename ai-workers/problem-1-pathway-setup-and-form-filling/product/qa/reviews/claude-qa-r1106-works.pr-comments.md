<!-- R1.106 Works (branch claude/qa-r1106-works, PR #5793), Q-106 for Lead 52 (Founder desk 3). A lane's PATCH and gate lines are refused by hook P-911, so they are staged here for the Lead. -->

0. Title: the opener took it from the last commit. Set it to the first line of `product/qa/pr-body/qa-r1106-works.md`: `qa: capability R1.106 — Works: j_106 11/11 on main's head 38064eb3a (walks 47824650786), clauses 1-2 confirmed`. The opener also used the commit messages as the body (the body file was only under qa/reviews at that commit). Replace the body with that file's text.

1. Review: a fresh reviewer read the diff and checked run 47824650786 and job 146648376995 itself (0 Important, 1 Nit, answered in the body). Every commit after bc8a27f4f changes only the body and comment files. Post:

Reviewer: Approve bc8a27f4fa6d24178d349eab5fcb4b9881fe4bf8

2. Then label `review: approved` (records only).
