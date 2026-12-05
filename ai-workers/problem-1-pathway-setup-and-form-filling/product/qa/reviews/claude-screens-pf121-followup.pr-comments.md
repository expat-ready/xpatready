Comments to post on the PR once it is open, in this order:

1. Batch failures covered: merge-queue run 47464241272 (part shard (10), job 145498172204), check_tk7_record_tasks_browser.ts TK7-1 "inPanel:0" (inMine 1, row saved): a count that raced the panel's re-read after "Task added."; reproduced with GET /api/platform/tasks/on slowed 1.5 s (FAIL, the same line), fixed by a wait before the count; 11/11 on a fresh isolated copy at 9adc396d73.
2. Reviewer line: owed (this lane's reviewer re-reads the 3-line test diff on the opened head; on #4928 it judged these lines "sound and keeps the fail meaning" and asked only that they land on their own, which this PR does).
