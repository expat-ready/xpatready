<!-- qa capability R1.98 (branch claude/intelligent-babbage-n7q0f7): lines for the Lead (Lead 51) or the Founder desk to post, each as its own PR comment, in this order. Hook P-911 refuses these from a lane. -->

0. First, PR #5761's title: the opener took it from the branch's first commit ("qa: capability R1.98 — run 1: …"). Set it to the body file's first line: `qa: capability R1.98 — Works, both P-916 clauses: j_98 12/12 ×3 with FO-98c's W6, QA-905 re-test 5/5, walks 47753619776; QA-905 closed`.

1. On #5592 (or this PR), for P-339 on main's head:

/run walks j_98

2. Review: a fresh reviewer (general-purpose, read-only, its own context). Round 1 on a431fbfce8: Request changes (this file was missing; nits: the R1.98 row's Before line, check C2 read from the whole page). Round 2 on f0f1e1cae4: all three fixed, 0 Important, 0 Nits; it re-verified run 3's outputs, `clauses.py check` (0 problems), job 146412004174's log (j_98 12 PASS 0 FAIL) and run 47753619776 (push on main c9c5bcc603). Every commit after f0f1e1cae4 touches only this file: check that `git diff f0f1e1cae4cafde6e2e772c9637a5f5e55a1d643..<PR head> --stat` shows only this file, then post:

Reviewer: Approve f0f1e1cae4cafde6e2e772c9637a5f5e55a1d643

Then: label `review: approved` (records and qa's own check only).
