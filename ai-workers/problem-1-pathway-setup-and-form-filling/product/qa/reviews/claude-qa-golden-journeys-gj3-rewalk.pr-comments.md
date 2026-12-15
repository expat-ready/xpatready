# PR #7152 (qa GJ3 re-walk, records + walks j_23, j_35): lines for the Lead to post (P-911)

Diff-only review by a fresh reviewer agent (it had not built the change). It read only the diff of tests/journeys/j_23.ts, tests/journeys/j_35.ts and tests/qa/check_qa_gj3_import_cases_screens.ts, checked against the app source and ADOPT-13 (#6813) and #7107, and found no findings in any of the three files: each changed line matches a merged PR, the comparisons stay exact, and no fallback hides a failure.

Reviewer: Approve 029a595da30aaa82ecb694cc818060f03bb76101

Round 2, diff-only, after the merge of origin/main (once, after #7151; the tech lead's instruction). A fresh reviewer agent found:
* BUGS-CLOSED.md keeps main's QA-423, 424, 501, 503 and 797, and adds QA-1263, 1266 and 1267.
* BUGS.md drops only QA-1263.
* The three test files are identical to 029a595da3.
* The records agree. One non-blocking nit: batch 7's wording says the QA-1266/1267 rows "are in qa/BUGS.md", and batch 8 supersedes that.

Reviewer: Approve d0deecf9035395c116ac50d931b151d95b6227e1

Round 3 (diff-only reviewer, fresh context, 15 Dec): merge of origin/main 735be01ee1 into 695b41fbdd. Every file other than the branch's own eight is byte-identical to main. BUGS.md is a clean 3-way merge: main's file minus only the QA-1263 row. BUGS-CLOSED.md is a union: all of main's rows, plus QA-1263, QA-1266 and QA-1267 once each, with no conflict markers. Already on main, not from this merge: QA-1124 appears twice.

Reviewer: Approve 47c1ef7f4f1afff73c901785dd13b5daa8a4d83d

Round 4 (diff-only reviewer, fresh context, 15 Dec): merge of origin/main 5312cf4430 (#7202) into e645634a65. The branch has the same 8 own files as before, unchanged by the merge. Every other file is identical to main. BUGS.md is the clean 3-way merge: main's file minus only the QA-1263 row. BUGS-CLOSED.md is a union: main's file plus QA-1263, QA-1266 and QA-1267 once each, with no conflict markers. QA-1124 and QA-388 already appear twice on main; this merge did not cause that.

Reviewer: Approve 1719215caa44cbf1f3223dd4979c2f34f8a49775
