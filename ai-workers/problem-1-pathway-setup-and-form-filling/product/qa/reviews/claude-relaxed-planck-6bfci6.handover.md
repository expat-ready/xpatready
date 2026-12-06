Hand-over, #5272 (qa lane, branch claude/relaxed-planck-6bfci6), 6 Dec 15:5x IST:
* Two main merges today on conflicts in qa/BUGS.md (P-270):
  * 25edeea980, which kept main's QA-888 (R1.54);
  * this one, which keeps main's QA-890 (R1.118).
* This branch's j_66 preview bug is **QA-893** (earlier QA-878, then QA-886, then QA-889). At the 15:2x merge it moved from QA-889 to stay clear of the numbers other open qa PRs had claimed, up to QA-892.
* Correction (the reviewer's Request changes on 25edeea980): that record first said open qa-r1116-works and qa-r136-followups *use* QA-889. Git does not show that: they add QA-891, QA-894 and QA-895, and mention QA-889 only as this PR's own number. The BUGS row's note now gives the true reason.
* QA-893 is free on main and in every open PR. clauses.py check: 0 problems.
* Before these merges: ci, pr-suites, pr-rules and Claude Approvals were all green on c8185e9206 (14:53 IST).
* Local --changed --modules suites on c8185e9206: 32 PASS and 1 quarantined. Two were red, both from the container: check_pf4_identity (the Mac psql path) and check_runtime_r1c (a 1 s budget, 1042 ms).
* walk j_66 is red at 15/16, its one FAIL being this bug (not a required check).
* Next: the diff-only re-review of this merge, then `Reviewer: Approve <40-hex head>` in qa/reviews/claude-relaxed-planck-6bfci6.pr-comments.md; the label stays with the Lead (P-911).
