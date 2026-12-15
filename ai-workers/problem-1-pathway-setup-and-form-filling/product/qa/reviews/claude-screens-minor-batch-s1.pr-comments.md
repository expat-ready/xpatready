# PR #6885 (MINOR-BATCH-S1): lines for the Lead to post (P-911; lanes stage review lines, never post them)

# 14 Dec ~19:40 IST: #6885 was dirty (conflict with main). Asked by the tech lead (Lead 2, local_f17147ee) via the desk: merge origin/main once, keep main's lines, push once.
# 76f736d2d5 merges origin/main 4cc8b97d. Conflicts only in qa/BUGS.md and qa/BUGS-CLOSED.md.
#   qa/BUGS.md: main's side in both hunks. QA-132, QA-133, QA-166 and QA-167 are closed on main.
#   QA-136 and QA-158 go back to main's "Open" and lose this PR's "Fixed (MINOR-BATCH-S1 …); qa retest" status.
#   Both fixes are still in the code and in the PR body. qa marks them in BUGS.md (P-314: qa alone edits BUGS.md).
#   qa/BUGS-CLOSED.md: main's rows plus this PR's QA-142 row.
# Diff-only fresh reviewer (a context with no earlier round), 60858c2a..76f736d2d5 against the main base 161350c20..4cc8b97d: Approve (0 Important, 1 Nit, 0 Pre-existing).
#   Both diffs cover the same 28 files. The only line differences are the QA-136 and QA-158 status cells in qa/BUGS.md.
#   No file outside the 28 differs from main, and no conflict markers remain.
# Nit, not fixed (that would be another push): QA-158's fix is no longer marked Fixed in qa/BUGS.md, so qa should be told to retest QA-136 and QA-158.
# The commit after 76f736d2d5 adds only this file (records). If that records commit is the PR's head when you post, name the head then.
Fresh reviewer: Approve 76f736d2d5cab9c9b5b60b0cfb4dec4217b85375
