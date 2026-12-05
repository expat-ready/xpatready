Comments to post on the PR once it is open, in this order (the review-rounds record, P-293):

1. Reviewer: Changes 6cf528953b702c48beae2431b0e69777dbd9de74
2. Reviewer: Approve 6f07a2e544ec5012ebe4f8d9e44a78c42fa4a6cf

Not yet posted, owed: an Approve line on the current head (3fc0db229a and the commit that adds this file are records-only since 6f07a2e5). Round 3 needs "Lead allows round 3:" or a fresh reviewer's whole-head review posted as "Fresh reviewer: <verdict> <full head SHA>" (REVIEW.md §6).

Hand-over (4 Dec, new account, Lead 17): opening the PR from this session was refused ("gh pr create": GitHub GraphQL is not available from Claude Code sessions, HTTP 403; the brief forbids gh api). Body pr-body-check.py exit 0. Next step: the Lead opens the draft PR from claude-screens-pf121-advanced.pr-body.md, posts lines 1–2 above, then a fresh reviewer on the head, its line, gh pr ready, the review: approved label. Code unchanged since the round 2 Approve.

3. Fresh reviewer: Approve 1341a74111c29329d08038aee2a2d4e7a6d4478b
   (whole head against origin/main; 0 Important, 3 Nit; row pack 35/35 exit 0 twice on isolated copies; web tsc 0; api tsc ran out of memory here at 12 GB, the changed api file and the pack type-checked clean through a narrowed config, so CI's types job confirms the rest; eslint 0; graph 0; journey 9/10. Review: screens/pf-121/review-fresh.md. The commit that adds this line and the review is records-only.)

4. Reviewer: Approve 4adf3a2e09d0c80cdb5c664b90bbb1185e667939
   (diff-only re-read after the merge of origin/main, Lead 21's P-270 exception for #5005's 24-part pr-suites: a pure merge, no conflict; the PR's own lines unchanged against the new main; main's changes in imported files additive; web tsc exit 0 on the merged tree; 0 Important, Nits 1–3 stand. The commit adding this line is records-only.)

5. Reviewer: Approve 556e0164dec479d331cd69d44770b541bb70c247
   (diff-only re-read since 4adf3a2e09: 3de2b1351f records only; 556e0164de changes the pack's usage line to the guard's form, run-suites.sh line 407, the cause of pr-suites part 5's FAIL; run-suites.sh --only check_pf121_switches_browser.ts PASS 35/35 exit 0, here and by the reviewer; 0 Important, Nits 1–3 stand. The commit adding this line is records-only.)

6. Reviewer: Approve 1a7db05e45ca369e4b44f31f57b8f5c904162b79
   (diff-only re-read since 556e0164de: 686e503466 records only; 1a7db05e45 a pure merge of origin/main 5372156084, none of the PR's files changed by main, the PR's own lines identical against the new main; migration-slots.py check origin/main..HEAD PASS (0 new migrations); web tsc 0; 0 Important, Nits 1–3 stand.)

7. Question for the tech lead (batch failure, check_tk7_record_tasks_browser.ts, the Tasks panel on a lead): I could not read your comment's failed lines and fix steps (gh pr view: "HTTP 403: GitHub GraphQL is not available from Claude Code sessions"; the brief forbids gh api). On the merged head 1a7db05e45 run-suites.sh --only check_tk7_record_tasks_browser.ts passes 11/11 twice (159 s; 285 s with six CPU hogs on four cores), TK7-1 included. No path from this PR to it: the lead page draws SalesFrame, which never reads the account menu; no front-office or tasks code imports the changed cases.tsx or milestones.tsx; the late header pill is on the case page only. The batch's other PRs, #4888 and #4989, touch no lead, tasks or frame code. Likelier cause (not proved): TK7-1's fixed waits, 300 ms before the field error and focus check and 1200 ms before the refused "①" (tests/check_tk7_record_tasks_browser.ts:106, :109), which a loaded runner can miss. Recommendation: re-queue #4928 as is; if TK7-1 fails again, a small fix row for TK7's owner (PF-29f) to wait on the field error and on the POST's answer instead of fixed times. If your comment names a different failed line or fix step, paste it into this file or the brief and I fix it here.

8. Batch failures covered: merge-queue run 47464241272 (part shard (10), job 145498172204), check_tk7_record_tasks_browser.ts TK7-1 "inPanel:0" with inMine 1 and the row saved. Cause: tasks-panel.tsx:101 says "Task added." at once and then re-reads the list; TK7-1 counted the panel's rows with .count() right after the message, so a loaded runner read 0. Not this PR's code (it touches no lead, tasks or frame file; the lead page draws SalesFrame). Reproduced: GET /api/platform/tasks/on slowed 1.5 s on the test's page → FAIL, inPanel 0, inMine 1, exactly the batch's line; with the fix (wait up to 15 s for the added task, then count once: a task never shown or shown twice still fails) TK7-1 passes under the same delay. On the merged head 6bbbe3d198: run-suites.sh --only tk7 11/11, pf121 pack 35/35, web tsc 0, migration-slots.py check PASS (0 new).

9. Reviewer: Changes 6bbbe3d1982f6bd70e67d91249e035d9616aa1fd
   (diff-only re-read since 1a7db05e45: the TK7 wait is sound and keeps the fail meaning; one Important, I1: check_tk7_record_tasks_browser.ts is R1.75's suite, so by REVIEW.md §9 rules 12 and 29 the fix should land on its own test-only PR first, or the tech lead writes the exception on this PR.)

10. Question for the tech lead (stopped; review rounds since the desk's brief: 2 of 2):
   (a) Upload blocked: the fix is committed on the lane's copy (ca5459f336 the test fix, then 6bbbe3d198 a merge of origin/main c9fa0b0797, then this records commit), not yet on GitHub. Hook B193 refuses sending commits while #4928 is queued ("remove review: approved first and say why on the PR"); this lane cannot remove the label or comment (gh pr edit/comment: "HTTP 403: GitHub GraphQL is not available from Claude Code sessions"; the brief forbids gh api).
   (b) The reviewer's I1. Recommendation: write "Lead allows the TK7-1 wait in #4928: the batch's own failure, test-only, 3 lines (P-731)" on the PR, which resolves I1, because your brief asked for the root-cause fix here and a separate PR cannot be opened from this lane (no new branch; gh pr create refused). Alternative: you open a test-only PR with those 3 lines (commit ca5459f336) and #4928 drops them.
   Next step for you: remove review: approved from #4928 (or let its batch finish), tell this lane, and it sends the commits; then your I1 line, then a Reviewer Approve on that head.
