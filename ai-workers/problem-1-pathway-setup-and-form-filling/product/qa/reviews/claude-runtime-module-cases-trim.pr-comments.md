# PR #6958 (MODULE-CASES-TRIM): lines for the Lead to post (P-911; Lead 7: lanes stage review lines, never post them)

# Round 1, reviewer (screen-reviewer agent), whole diff on e96ff5f894, asked by Desk 5 for the Lead: Approve (0 Important, 1 Nit, 1 Pre-existing; screens/MODULE-CASES-TRIM/review.md).
# Its checks: every fact on main's card kept word for word (line 21 = main's 21 with "." to ";" + main's 22); no frozen Tests/Tables/Entry points line touched; module-cards.py pr FAIL on main (41 lines, over 40), PASS here; pr-body-check PASS.
# Nit fixed in the next commit (records, PR body only): "three unclaimed files" now "four", as it names four.
# Pre-existing, not this row's: module-cards.py tree fails on main and here (4 unclaimed api/src files; 7 row fragments FO-15s, R1.52-F2, ADOPT-03, ADOPT-05, ADOPT-28, PF-113, IR-6 naming missing paths or misnamed; fixture "module-cards.yml: no BASE: HEAD^1"). The reviewer asks the Lead for a later row (P-582).
# The commit after e96ff5f894 changes only the PR body, this file and the review (records); name the PR's head at posting time if it is that records commit.
Reviewer: Approve e96ff5f8943024c4a45186a12cbbbf872c3f15cf
