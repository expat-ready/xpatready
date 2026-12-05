Comments to post on the PR once it is open, in this order:

1. Batch failures covered: merge-queue run 47464241272 (part shard (10), job 145498172204), check_tk7_record_tasks_browser.ts TK7-1 "inPanel:0" (inMine 1, row saved): a count that raced the panel's re-read after "Task added."; reproduced with GET /api/platform/tasks/on slowed 1.5 s (FAIL, the same line), fixed by a wait before the count; 11/11 on a fresh isolated copy at 9adc396d73.
2. Reviewer: Approve 9eb4f2f717755648fb2c21d9a63369fefdf623af
   (whole diff against origin/main e892863384: the 3 TK7-1 lines byte-identical to those judged sound on #4928, the fail meaning kept; the rest records; 0 Important, 0 Nit. The commit adding this line is records-only. #4928's pr-comments line 10, the upload question, is history: answered by #4928's merge.)
