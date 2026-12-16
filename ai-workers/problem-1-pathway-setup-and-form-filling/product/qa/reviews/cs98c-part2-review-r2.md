# CS-98c part 2 review, round 2 (runtime lane, API only)

Branch `claude/runtime-cs98c-part2`, head `05458b78dd74ac0d4392a98ffdc32d5cc40587bf`. Round 2 is diff only (root `REVIEW.md` §5): read `git diff 19ed364486..05458b78dd` only, checked each round-1 Important (`qa/reviews/cs98c-part2-review-r1.md`) against the builder's answers (PR body, "Review round 1"). Not a risky PR (no money, permissions, schema, migration or CI). No screen, so no browser walk and no journey-test score.

**0 Important, 3 Nit, 0 Pre-existing**

## Checks run (isolated copy, :4699, `xr_studio_rt_cs98c`; never :4400)
* `tsx --tsconfig api/tsconfig.json tests/check_cs98c_reminders.ts 4699 xr_studio_rt_cs98c`: **19/19 passed** (keys now end `:g<n>`; `review p2 I1`, `I2`, `I3`, `N2` all pass).
* `tsx --tsconfig api/tsconfig.json tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c`: **38/38 passed**.

## Round-1 Importants

**I1 (the "on the day" earliest-complete reminder was stale on its own day): fixed at the root.**
`recruitment-reminders.ts:56` now plans `complete.<req>` while `earliestComplete >= today` and the state is not `EXPIRED` or `TOO_SHORT`, instead of only in `RUNNING`. On the day itself the state is `MINIMUM_MET` (the run counts up to yesterday), and the key is still in the plan, so the handler's re-plan finds it. The other states are safe: `SATISFIED` never reaches the loop (`submittedOn` returns `[]` first); `NOT_KNOWN`/`NOT_STARTED` have no date; a met run's `earliestComplete` is in the past after its day; a run ended short is `TOO_SHORT` on its day, so its offset-0 job tells nobody. Test `review p2 I1` runs the offset-0 job on the day (2 told, kind `corporate-recruitment-due`, file G only). The jumped clock makes the offsets 7 and 2 run late and tell nobody, which serves as the negative case.

**I2 (latest-submission reminders never armed when a planned end passes with no write): fixed at the root.**
`planOf` (`:84`) collects the planned ends of cited channels, and `recruitmentRemindersOf` (`:58-63`) adds one `replan` job per distinct end at 00:05 firm time the day after. The re-plan job's own stale check is sound. `run` (`:108-110`) acts only if its key is still in today's plan. That needs the same end on a cited channel, the same generation (no channel write since) and the same run time, and the day not passed. Otherwise it returns 0. When current, it calls `sync(caseId, [])`. That cancels nothing, and `stillToCome` (`case-deadlines/plan.ts:35`) offers every item whose day is today or later. This includes the `replan` key itself and the `complete.*` keys still waiting, but JobPort's key rule (`ports/jobs.ts:13`) returns `queued: false` for them, so nothing is queued twice. Only the new `latest.*` keys are queued. Test `review p2 I2`: no write, clock moved to the day after the end, 3 `latest.hw.bank` keys for the right date. See Nit 2 for the one gap (a run more than a day late).

**I3 (a cancelled key could never be queued again): fixed at the root.**
Every key now ends `:g<n>` (`:37`), where `n` is the file's count of `lmia_file.channel_added` + `lmia_file.channel_changed` audit lines (`:83`). Those are the only two actions that change channel rows (`recruitment.ts:167`, `:181`). The count can only grow: `audit_event` is insert-only (AUD-1a migration `20261117124500_aud1a_audit_insert_only`). It is read twice:
* **In the transaction** (`recruitment.ts:104`): after the `for update` lock and before this write's own audit line, so `before` has the committed count `n`. Under READ COMMITTED, each statement after the lock sees every earlier channel write, because all of them take the same row lock until they commit.
* **After the commit** (`sync` → `planOf` on the pool): the count is `n+1` or higher.

So a sync only cancels keys of an older generation than the plan it queues. Two concurrent writes A then B (before `n` and `n+1`, final `n+2`) never cancel a key of the final generation, in any order of their syncs. The worst case is that a superseded generation's jobs are queued and then wait as stale; the handler silences them, because it rebuilds the count and finds a newer generation. Test `review p2 I3`: the date moved and moved back gives 3 waiting keys for the restored date under a new generation. A side effect: a rename (`wherePosted`) now re-keys the file's jobs (3 cancelled, 3 queued). That still meets DW9's "registered once with its key", and the fail twin now uses a candidate write, which is not a channel write. That is a fair change, not a weakening.

## Round-1 Nits
* N1: partly. Moving the "before" read into the transaction fixes the pool-slot point, but not the "never fails the write" claim (Nit 1).
* N2: fixed (`recruitment.ts:174` checks `columns(b)`; test `review p2 N2`).
* N3: fixed (`features/case-corporate.ts:21`, as in CS-DL1). As in round 1, no test runs the real factory.

## Findings (new, all in the diff)

**1. Nit: a failed SQL read in "before" aborts the write's Postgres transaction, so the write still fails** (`recruitment.ts:104`). Bug class: catching an error in a transaction without a savepoint. Fix type: root cause.
`planOf(caseId, tx).then(ok, err => { log; return [] })` catches the error in JS. But if one of `planOf`'s statements fails in Postgres (a statement timeout, a lock timeout, the audit count), the transaction is now aborted. The next statement, `fn(tx, f)`, then fails with 25P02 "current transaction is aborted", and the write returns 500. So "a failure is logged, never fails the write" (comment and PR body N1) holds only for a JS error thrown outside SQL. This is no worse than round 1, where a planning error also failed the write, so it is not Important.
Fix (either): build `before` purely from the `f` that `reach` already read under the lock (`fileClockOf` + `recruitmentRemindersOf`; the calendar and audit count are the only extra reads); or wrap the read in `SAVEPOINT` / `ROLLBACK TO SAVEPOINT`. Otherwise, correct the comment and the PR text.

**2. Nit: a re-plan job that runs more than a day late is dropped for good, so that run's latest-submission reminders are never armed** (`recruitment-reminders.ts:60` and `:109`). Bug class: a one-shot catch-up job behind a same-day check. Fix type: root cause.
The planner drops a `replan` whose day is before today, and the handler returns 0 when `today > want.day`. If the runner is down from 00:05 until after midnight (the real pg-boss adapter, PF-14, runs missed jobs when it is back), the job is stale and nothing arms `latest.*` until the next channel write. A late normal reminder rightly tells nobody, but the re-plan is catch-up work, which CS-DL1's sweep would still do.
Fix: in both places, keep a `replan` item while its end is still the channel's planned end, whatever the day (`item === "replan"` is exempt from the day checks). Test: move the clock two days past the end, run the jobs, expect the 3 `latest.*` keys.

**3. Nit: the generation count scans `audit_event` without an index, inside the locked write and on every job run** (`recruitment-reminders.ts:83`). Bug class: an unindexed query on a table that only grows. Fix type: root cause.
The `where` uses `entity` + `entityKey` + `action`, and `audit_event` has no index on any of them. The only indexes are `(workspace_id, at)`, `(combination_id, at)`, `(firm_id, at)` and `(chain_key, seq)`, so the count reads the whole audit trail (or the whole firm's, if row security narrows it). It runs twice per recruitment write, once while holding the file's row lock, and once per reminder job.
Fix: add `firmId: f.case.firmId` to the `where` so the existing `(firm_id, at)` index is used. Adding the case to it would be better still (`caseId` column, AUD-1a), but that needs an index, which is schema work and belongs to another row.

## Questions (for the Lead; not findings)
1. When a channel write's sync fails after commit (logged), the generation has already moved on. All the file's jobs are then stale, and none are queued until the next channel write. Before this PR, a write that moved no date left the old jobs valid. Round 1's Question 1 (a sweep over open LMIA files) would cover this too.
2. The I2 test has no fail twin for a Sample channel with a planned end (no `replan` job expected). The code filters such channels out (`cited`, `:82`); this is checked by reading only.

Reviewer: Approve 05458b78dd74ac0d4392a98ffdc32d5cc40587bf
