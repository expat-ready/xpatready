# Review: PF14-POLLOF-CHECK (branch claude/runtime-pf14-pollof), fresh reviewer, round 1

Head reviewed: 023611812d281baf3b2d81e16315974e523c9211 (base origin/main c7f66fcfb5). Diff: `git diff origin/main...HEAD`,
one new block in `prototype/studio/tests/check_pf14_jobs.ts` (lines 357-379) and the PR body file. Tests only: not a
risky PR (REVIEW.md §5: no money, permissions, schema, migration, CI or merge rules).

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
* Head: `studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf14_jobs.ts` (from
  `prototype/`): **98 passed, 0 failed, exit 0**, 2 min 8 s. The two new lines pass (log lines 60-61); the staging line passes.
* Mutation the row names: `pgboss-jobs.ts:291` `this.pollOf(name)` → `this.#poll`: **97 passed, 1 failed, exit 1**,
  `FAIL PF-14 pass: on a local copy the email send queue's worker is started polling every 0.5 s` —
  `{"seenPoll":{"messages.send":2,"pf14.poll_other":2},"pollOf":{"send":0.5,"other":2}}`. Matches the PR body word for
  word. File restored with `git checkout`; `git status --short` clean afterwards.

## Does it prove the Done when
* "send queue polls at 0.5 s on a local copy": yes. The runner is built as `platform-jobs.ts:60` builds it
  (`queuePollingIntervalSeconds: jobsQueuePolls(environment)`, default 2 s), `boss.work` is wrapped so the interval
  actually handed to pg-boss is read (`seenPoll`), not `pollOf`'s answer. Both handlers are registered before `start()`,
  so the path exercised is `start()` → `#work` (`pgboss-jobs.ts:134`), the one the app uses
  (`onApplicationBootstrap` registers before start).
* "every other queue at 2 s": yes for the fallback path (`pf14.poll_other` → 2). One other queue suffices: `pollOf`
  only distinguishes "in the map" from "not in it".
* "fails when #work drops pollOf": proved by the mutation above. Not vacuous: the assertion reads the argument
  `boss.work` received, and 0.5 vs 2 differ; a mutation to any fixed value fails one of the two lines. `Object.keys(...)
  .length >= 2` guards against the wrapper never being called (undefined would fail `=== 2` anyway).
* Interference with later blocks: the block sets `DATABASE_URL` as the next block does, uses its own
  `application_name` (`xr-pf14-poll`) and queue names (`messages.send`, `pf14.poll_other`) on the scratch database, and
  stops each runner (`stop()` awaits `#stopBoss`) before the next starts. With no jobs queued, the handlers never run.
  The full file passes after it, so no later block is disturbed.
* PR body: accurate (counts, mutation output, file touched, cost US$0). §9 judgement rules: none touched beyond
  wording; the founder lines are plain.

## Findings
1. **Nit** — `tests/check_pf14_jobs.ts:365-372`, bug class "leak unchecked". The block names its own
   `application_name` but never checks that `xr-pf14-poll` has no connections left after the two `stop()` calls, as the
   stop blocks above do (`check_pf14_jobs.ts:311`, `:323` `conns(...)`). A future runner change that leaked here would
   not show. Fix (optional): after `polledAt("test")`, `ok(..., (await conns("xr-pf14-poll")) === 0)` reusing the
   helper (hoist `conns` out of its block). Not needed for the Done when.

## Journey test
Not applicable: tests only, nothing on screen changes; no journey to walk and no score given.

## Questions
None. Nothing left out of the row.

Reviewer: Approve 023611812d281baf3b2d81e16315974e523c9211
Verdict: Approve 023611812d281baf3b2d81e16315974e523c9211
