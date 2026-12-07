<!-- qa capability R1.98 (branch claude/intelligent-babbage-n7q0f7, PR #5761): lines for the Lead (Lead 52) or the Founder desk to post, each as its own PR comment, in this order. Hook P-911 refuses these from a lane. -->

0. Title: done by Lead 52 (7 Dec).

1. Walk on main's head: the `/run walks` trigger is retired (since 3 Dec); Lead 52 adds j_98 to the founder's walks.yml list. A red result sends R1.98 to `qa/REGRESSION-HELD.md`.

2. Review: a fresh reviewer (general-purpose, read-only, its own context). Round 1 on a431fbfce8: Request changes (this file missing; nits: the R1.98 Before line, check C2 read from the whole page). Round 2 on f0f1e1cae4: Approve, 0 Important, 0 Nits. Round 3 (diff-only, after merging origin/main for P-270's conflict in `prototype/studio/tests/qa/README.md`, both index lines kept) on ca01704ca4: Approve, 0 Important, 0 Nits; the branch's diff over main is the round-2 files plus this file, main's side unchanged, `clauses.py check` 0 problems. Every commit after ca01704ca4 touches only this file: check that `git diff ca01704ca4e2a3e549dd5e3296a0a459c37ac899..<PR head> --stat` shows only it, then post:

Reviewer: Approve ca01704ca4e2a3e549dd5e3296a0a459c37ac899

Then: label `review: approved` (records and qa's own check only).
