Round 1 (reviewer and breaker, the whole head): reviewer Changes (5 Important), breaker Changes (4 Major). Reports: screens/PF-19mc/review.md, break-report.md.
Reviewer: Changes f8fd23a617d45907c757eb14cacea51d1e41d537
Round 1 answered in 2a1f4655764908f672899343ea4a83b75bc8cf27. Round 2, diff only: reviewer Approve (0 Important, 3 Nits), breaker Approve (5 Minors).
Reviewer: Approve 2a1f4655764908f672899343ea4a83b75bc8cf27
Round 2's Nits and Minors answered in b63c623cdac72ac4e9c49ffed4c5e8ce14b62804 and 8f34415adf5b60025f3acde9c956e65f938cd93c (code changed after the Approve, so REVIEW.md §6's fresh reviewer read the whole head; the breaker's round 3, diff only: Approve).
Fresh reviewer: Changes 8f34415adf5b60025f3acde9c956e65f938cd93c
Fresh review answered in 9661f18cd4acb48342a060a3ba36564448cdd316 (a refusal no longer revokes a grant the firm's live mailbox holds; listChanges never passes an id it did not return). Fresh reviewer's round 2, diff only: Approve, 0 Important, 1 Nit (for the sync row). Report: screens/PF-19mc/review-fresh.md. Check at that head: tests/check_pf19mc_connect.ts exit 0, 80 passed, 0 failed.
Reviewer: Approve 9661f18cd4acb48342a060a3ba36564448cdd316
Note for the Lead: every commit after 9661f18cd4acb48342a060a3ba36564448cdd316 is records only (the PR body, screens/PF-19mc/review-fresh.md, this file); no code has changed since the approved head.
Hand-over: PF-19mc approved at 9661f18cd4acb48342a060a3ba36564448cdd316, pushed, draft #5300. Waits on #4985 (merges first, Lead 33); next step after #4985 merges: merge main into this branch (a pure merge keeps the approval), then ready and label.
