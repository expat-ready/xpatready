Title: runtime: PF14-POLLOF-CHECK — check_pf14_jobs.ts asserts each queue's worker polls at its own interval (#7442 Nit)

Tests only; no app code, no migration, no schema, no money, no API change. Live AI off, US$0.

## For the founder (three lines)
1. Nothing changes on screen or in the app.
2. The background-job check now proves that, on a local copy, email sends are picked up every 0.5 s and every other job every 2 s.
3. If a later change stopped passing the per-queue interval, this check fails at once.

## Explainer
What changed: one new block in `prototype/studio/tests/check_pf14_jobs.ts`. It builds the runner as the app does (`platform-jobs.ts`: `queuePollingIntervalSeconds: jobsQueuePolls(environment)`, the runner's default 2 s), watches `boss.work`, registers a handler on the email send queue (`FAST_SEND_QUEUE`, `messages.send`) and one on another queue, starts and stops the runner on the file's scratch database, and reads the `pollingIntervalSeconds` each worker was started with.
Why: the reviewer's round 6 Nit on https://github.com/expat-ready/xpatready/pull/7442: no check asserted that `PgBossJobs` `#work` passes `pollOf(name)` to `boss.work()` (`api/src/platform/jobs/pgboss-jobs.ts:291`). `check_golden_priya_won.ts` U6 checks only the `jobsQueuePolls` map, not that the runner uses it.
What could break: nothing in the app. The block adds about 2 s to the file and uses its own `application_name` (`xr-pf14-poll`); each runner is stopped before the next block.

## Plan
1. Add the block before "the app's provider" block (same scratch database, `DATABASE_URL` set the same way).
2. Three lines: local, send queue 0.5 s (pass); local, other queue 2 s (pass); `test` (staging), both 2 s (fail side).
3. Prove the mutation the row names.

## Done when
* check_pf14_jobs.ts asserts the send queue polls at 0.5 s on a local copy and every other queue at 2 s: the two new "pass" lines, **98 passed, 0 failed, exit 0** (`tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf14_jobs.ts`, by its usage line).
* …and fails when `#work` drops `pollOf`: see Mutation.
* Stop after 3 tries: passed on the first try.

## Mutation
* `pgboss-jobs.ts:291` `pollingIntervalSeconds: this.pollOf(name)` → `this.#poll`: **FAIL** "on a local copy the email send queue's worker is started polling every 0.5 s" — `{"seenPoll":{"messages.send":2,"pf14.poll_other":2},"pollOf":{"send":0.5,"other":2}}`, 97 passed, 1 failed, exit 1. Restored.

## Checks
* check_pf14_jobs.ts: 98/0, exit 0 (above).
* `run-suites.sh --changed origin/main..HEAD` at fca15c234b: **exit 0** (check_pf14_jobs.ts 98/0, check_ir12_claims.ts, check_w1_start_setup.ts, check_w1_structure.ts, check_dv_backbone_browser.cjs, check_case_engine.ts PASS; check_screen01_api.ts quarantined, P-205).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413, the same as the base.
* No walk at 1440 px: nothing on screen changes (tests only).

## Review
* Round 1, a fresh screen-reviewer on 023611812d281baf3b2d81e16315974e523c9211: **Approve**, 0 Important, 1 Nit, 0 Pre-existing (`qa/reviews/claude-runtime-pf14-pollof.review.md`). It ran the test (98/0) and the mutation itself (97/1 on the send queue line, the same output as above), restored the file.
  * Nit 1 (the block does not assert that `xr-pf14-poll` leaves no connection after `stop()`, as the stop blocks do): not taken; the Done when does not need it, and a push would need another round. A one-line follow-up if the Lead wants it.
* After round 1: origin/main merged in at 58e69bbd20 (no conflict; nothing in `api/src/platform/jobs` changed on main); `run-suites.sh --changed origin/main..HEAD` **exit 0** (check_pf14_jobs.ts 98/0 and 6 other PASS), `graph.mjs --check` exit 0, `count-any` 413 = base.
* Round 2 (diff since 023611812d: the merge of main and this records commit): below, in the staged `.approve`.

Duplicate check: searched BACKLOG.md (only PF14-POLLOF-CHECK names it), history/BACKLOG-done-*.md, open and closed PRs ("PF14-POLLOF", "pollOf": none), origin's claude/ branches (none), main's tests (no check reads the interval `boss.work` gets; `check_golden_priya_won.ts` U6 reads the map only) and qa/BUGS.md; none. Branched from origin/main c7f66fcfb5.

Docs read: none (no new library API; `boss.work` is already wrapped the same way in this file's "mid" case).

Card unchanged: the test file is already the PF-14 card's test; no entry point or table added.

Touches: `prototype/studio/tests/check_pf14_jobs.ts` only.

Cost: US$0.

Questions: none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
