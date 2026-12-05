Title: tests: TK7-1 waits for the added task in the lead's Tasks panel (merge-queue run 47464241272)
Base: main · Head: claude/screens-pf121-followup · open as a draft (test-only, records)

**What and why.** Merge-queue run 47464241272 (part shard (10), job 145498172204) failed `check_tk7_record_tasks_browser.ts` twice, the retry too, on TK7-1 with `inPanel:0`. In the same run `inMine` was 1 and the task was saved. The cause is in the test. On save, the Tasks panel says "Task added." at once and then re-reads its list (`web/src/modules/platform/tasks/tasks-panel.tsx:101`). TK7-1 counted the panel's rows with `.count()` right after the message, so on a loaded runner the re-read had not landed yet. The fix: TK7-1 waits up to 15 s for the added task in the panel, then counts it once. A task that never shows, or shows twice, still fails. No app code changes. This was the culprit check on #4928 (R1.121, merged); the reviewer asked that the 3 lines land on their own, since the suite is R1.75's (REVIEW.md §9 rules 12 and 29). Also carries #4928's last records: the batch-failure line, the reviewer's round on 6bbbe3d198 and the question, now answered by the merge.

**Plan.** (1) `tests/check_tk7_record_tasks_browser.ts`: one wait before TK7-1's panel count. (2) The PF-121 records: `qa/reviews/claude-screens-pf121-advanced.pr-comments.md` and `screens/pf-121/review-fresh.md`.

**Checks and results** (each command and its exit code):
* Reproduced on #4928's merged head: the panel's `GET /api/platform/tasks/on` was slowed 1.5 s on the test's page (a temporary local edit), and TK7-1 failed with `inPanel 0, inMine 1`, the batch's line, exit 1. With the wait, TK7-1 passes under the same delay.
* `bash product/tools/run-suites.sh --only "check_tk7_record_tasks_browser.ts"` on a fresh isolated copy of this branch (9adc396d73) → PASS 11/11, 141 s, exit 0.
* No migration; no web or api code changed.

**Done when:** `tests/check_tk7_record_tasks_browser.ts` passes 11/11 on a fresh isolated copy, and TK7-1 passes with the panel's list read slowed 1.5 s (without the wait it fails with inPanel 0); reviewer Approve on the exact head. Stop after 3 tries.
Mutation: the wait removed -> tests/check_tk7_record_tasks_browser.ts fails (exit 1) with the panel's list read slowed 1.5 s (TK7-1 inPanel 0)
Docs read: none (no new library API; Playwright's locator.waitFor is already used in this suite)
Duplicate check: searched BACKLOG*.md, open PRs and main's tests/check_tk7_record_tasks_browser.ts (TK7-1 still counts without waiting) and qa/BUGS.md (no TK7 entry); none

**Risk:** low, test-only. **How to revert:** revert this PR.

**Explainer**
What changed: one TK7-1 check now waits for a task the panel re-reads before counting it.
Why: it failed a merge-queue batch on a loaded runner (run 47464241272) with the task saved.
What could break: nothing in the app; the check still fails when the task never shows.

**Questions:** none.
