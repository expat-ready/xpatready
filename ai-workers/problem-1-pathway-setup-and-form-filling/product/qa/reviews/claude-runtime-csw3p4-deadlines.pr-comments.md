# PR #5109: gate lines for the Lead to post (lanes may not post them, P-911)

Reviewer: Changes 75d565e6113fc56fb081064580ed69f9b6e18f5c

(Round 1: the reviewer's Changes and the breaker's Changes on 75d565e611; the worse of the two is Changes.)

Reviewer: Approve cb299a426d646fd82f2cf2465eef19179ec4e560

(Round 2, the last allowed (P-916): the reviewer approves cb299a426d with 0 Important and 1 Nit (Nit 6: the at-risk skip-and-fail path has no test line). The breaker's round-1 Changes were F1 and F2, both fixed and checked by the round-2 reviewer; F3 and F4 are questions for the Lead, not blockers. The breaker was not run again: the Lead decides whether that is enough.)

Reviewer: Approve 4e0ffc75bfbf39b75d786ab472369b3fb02cd71f

(Merge of origin/main, 5 Dec 13:3x IST, at the Lead's request: the conflict in api/src/features/case-at-risk.ts kept main's PF-121 part 2 (one case's marks) and the branch's move of AtRiskJobs to case-at-risk-jobs.ts. The diff-only review of the merge hunk approves 2fe7ced0c3 with 0 Important. Its Nit, the PF-121 row's stale AtRiskJobs line, is fixed in 4e0ffc75bf, which changes records only. Its Pre-existing finding: 4 no-explicit-any against a baseline of 2 in check_csw3_firm_scope.ts, all already on main; the lint job is report-only. On a fresh copy, once each: check_csw3_firm_scope 96/96 (2 new lines cover the merged route with the walls on), csdl1 64/64, csdl3 43/43, pf121 37/37, pf12b_bypass_audit 70/0, pf12_walls 110/0. The commit after 4e0ffc75bf holds only this line and the hand-over.)
