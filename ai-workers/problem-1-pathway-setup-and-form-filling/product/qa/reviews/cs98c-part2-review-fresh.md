# CS-98c part 2 review, fresh reviewer (runtime lane, API only)

Branch `claude/runtime-cs98c-part2`, head `528fe3b3cfec92f57da21b52f33d3552e8ba9f93`, stacked on #7083 (part 1, head 9211aefcb1, reviewed by another reviewer). I had no earlier round on this PR. I read the whole of this PR's own change (`git diff 9211aefcb1..HEAD`), not only the records commit after round 2. I checked it against root `REVIEW.md`, the judgement rules (`product/rules/review-judgement-rules.md`), brief DW9 and CS-DL1's pattern (`api/src/case-deadlines/plan.ts`, `features/case-deadlines.ts`). This is not a risky PR: it has no money, permissions, schema, migration or CI change. There is no screen, so there is no browser walk and no journey-test score (no user path exists in this diff).

**0 Important, 2 Nit, 0 Pre-existing**

## Checks run (isolated copy `rt_cs98c`, :4699, `xr_studio_rt_cs98c`; never :4400)
* `tsx --tsconfig api/tsconfig.json tests/check_cs98c_reminders.ts 4699 xr_studio_rt_cs98c`: **19/19 passed**.
* `tsx --tsconfig api/tsconfig.json tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c`: **38/38 passed**.
* `git diff 05458b78dd..HEAD`: records only (the PR body, the PR comments, the r2 report). The code is the code that round 2 approved.

## Done when (DW9): each line has a test that fails without the change
* "registered once with its key": `DW9 pass` (3 keyed `complete.*` jobs) and its fail twin (a candidate write queues or cancels nothing). The latest submission date is covered by `DW9 pass` (3 `latest.*` keys for 2027-03-22).
* Sample row: `DW9 Sample` (`sample: true`, no job). The PR body's mutation line names it.
* Moved start date: `DW9 pass` (3 cancelled, 3 new). Moved back: `review p2 I3` (a new generation's keys).
* Closed day counted back: `DW9 pass` and its twin. These test the pure function only, which is enough for the counting rule.
* Handler: it tells the officer and lead representative once each, and it skips a stale key and another firm's job.

## Checked and sound
* **Scope:** the "before" plan is read after `reach` (the lock and the firm check). The handler checks that the firm id is a uuid, runs `withFirm`, and reads the case by `firmId`. The recipients come from staff in the same firm (`firmScope`).
* **Generation keys:** only `addChannel` and `editChannel` write `corpRecruitmentChannel` (`recruitment.ts:165`, `:178`), and those are the two audit actions counted (`recruitment-reminders.ts:83`). `audit_event` is insert-only, so the count only grows.
* **Wiring:** features load into one module (`features.ts`), so the optional `CASE_DEADLINE_NOTIFICATIONS` token resolves when PF-18n binds it. Unbound, the factory gives `null` and nothing arms.
* **Key length:** the longest key (a 100-character channel kind) is about 195 characters, under `JobKey`'s 200. The payload `item` is ≤ 120.
* **Notification kinds:** add-only, in the port and in the web word map.

## Findings

**1. Nit: every channel write re-keys the file's jobs, so on a reminder day an edit made after 09:00 (proof attached, `wherePosted` renamed) sends that day's reminder again** (`recruitment-reminders.ts:83` with `case-deadlines/plan.ts:38`). Bug class: idempotency key changes with no change in meaning.
Any channel write raises `g<n>`. `sync` then cancels the old keys and queues the new ones. `stillToCome` moves an item due earlier today to "now", so the handler finds it current and notifies again. NotificationPort folds the repeat into one row and marks it unread again (`ports/notifications.ts:3`), so nobody gets a second row. The cost is a repeat alert on a day when nothing changed. This differs from CS-DL1, where a new round (a reopen) is rare.
Fix: in `sync`, do not queue a new-generation item whose `at` has passed when `before` held the same item, offset and day under an older generation. A test: an edit at 10:00 on the day of an offset-0 reminder leaves the notification read.

**2. Nit: the card's key format is out of date** (`api/src/MODULE.cases.rows/CS-98c.md:1`). Bug class: documentation drift. The card gives `corp-recruit:<case>:<complete|latest>.<requirement>:<offset>:<date>:<run time>`. The code adds `:g<n>` and a `replan` item (`recruitment-reminders.ts:37`, `:62`). Fix: add `:g<n>` (the file's channel-write count) and the `replan` job the day after a planned end.

Round 2's Nits 1 to 3 (the aborted transaction on a failed "before" SQL read, the re-plan job more than a day late, the unindexed generation count) are still open, as the PR body says. They are not repeated here.

## Questions (left-out work, for the Lead to add as rows)
1. A change to the rule snapshot (a requirement becomes cited, or a minimum changes) re-plans nothing until the next channel write. The old jobs go stale and are silenced, and the new ones are not armed. The sweep in the PR's Question 2 would cover this as well.
2. The test app has no `platform-firm-walls` feature, so the write-side `deadlineDay` reads the default calendar, while the handler reads the firm's calendar. They agree only because the test firm uses the default. No test covers a firm with a non-default zone through the service path. In production, the interceptor sets the firm on both sides, so I found no bug.

Reviewer: Approve 528fe3b3cfec92f57da21b52f33d3552e8ba9f93
