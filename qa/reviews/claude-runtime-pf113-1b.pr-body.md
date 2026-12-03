Migration: `20261203060000_shared__pf113_finite_times` adds two CHECK constraints, `plat_maintenance_times_finite` and `plat_maintenance_event_times_finite`, on PF-113 part 1's two tables: every timestamp of the facts is a finite date (`isfinite(...)`). Additive: no table, row or function changes. It ships a `rollback.sql` (drops both checks; a second run harmless).

## Explainer
What changed: the three fixes the tech lead ruled after part 1 (#4657) merged. (1) The maintenance check's database read now has a database-side time limit, so a hung read is cancelled by the database and gives its connection back before the next try. (2) The database refuses an "infinity" date anywhere in the maintenance facts, and the app reads such a date, should one ever arrive, as "no end" instead of crashing. (3) Part 1's PR text now says what the code does: a freshly started process answers 503 until its first read, and OPTIONS requests are closed too.
Why: R1.113 part 1b, Lead 6's ruling on Copilot's review of #4657 (https://github.com/expat-ready/xpatready/pull/4657#issuecomment-7368584140): a hung database could take one more pooled connection every 10 s, and an infinity end stopped the whole API process (the #4657 question's steps).
What could break: (1) The read is now 4 statements (begin, the limit, the read, commit) instead of 1, once every 4 s per process: no visible cost. (2) If the state row already holds an infinity end, the migration stops, naming its check: turn maintenance mode off first (off clears the end). The events are insert-only, so an infinity event already written can never be repaired: their check is added `NOT VALID` (every new event checked, old ones kept as written and read as no end). The app never wrote one.

## What and why
R1.113 part 1b, before part 2 (the banner), as Lead 6 ruled. Only PF-113 part 1's files: `state.ts`, the new migration, the suite, the row's module-card lines and the two copies of part 1's PR body.

## Plan
1. `readMaintenance` runs in its own interactive transaction: `set_config('statement_timeout', '900ms', true)` (Sample, `READ_STATEMENT_MS`, under the cache's 1 s `READ_TIMEOUT_MS`), then the definer. The cancelled read rejects, so the cache's "out" read settles and the next try may start with the connection already back.
2. New migration `_shared__` with the two `isfinite` checks; `finiteDate()` in the read path (`viewOf`, `iso`, `isoText`, the history's time): Infinity, -Infinity, an invalid Date or the text "infinity" read as no date.
3. Part 1's body sentences corrected in `product/screens/PF-113/pr-body.md` and `qa/reviews/claude-runtime-pf113-maint.pr-body.md` (and in #4657's own body).

## Done when (this part); stop after 3 tries on any one failing check
Done when: each of the three items of Lead 6's comment has a passing and a failing test in `tests/check_pf113_maintenance.ts`, and ci is green.
* Item 1, statement_timeout: **MM9 pass** the read, in its own transaction with its limit, answers the state through the app's walled client; **MM9 fail** with the definer made to hang (`pg_sleep(5)`, scratch database only), the read is cancelled by the database in about 0.9 s (`57014 statement timeout`), no session is left busy on it; through the cache the hung first read answers closed, frees its connection before the next try, and the next request's read answers the state.
* Item 2, finite dates: **MM10 pass** a finite end is kept and read back; **MM10 fail** the database refuses `infinity` and `-infinity` on a change (both tables) and as an event's time; **MM10 fail** a non-finite end from the driver reads as no end (on, both messages, no Retry-After, never a throw); **MM10 pass** the #4657 question's steps end to end (checks lifted on the scratch database as a database before this migration): an infinity end stored, the guard answers 503 with `estimatedEnd: null` and no `Retry-After`, the console reads the state, turning off answers 200, the firm route answers again. **MM8 pass/fail (part 1b)** the migration applies, rolls back twice, applies again; it stops, naming its check, while the state holds infinity; after turning off, it applies though the infinity event is kept, and a new infinity event is refused (Copilot on #4740).
* Item 3, the body sentences: the corrected text is in both body files (grep shows no "treats it as off" or "CORS preflights pass" left); a documentation item, so its test is the read of the sentences against `guard.ts:14` (every method closed) and `state.ts` `UNKNOWN` (503, `Retry-After: 5`), which MM1 (an OPTIONS preflight answers 503) and MM6 (option C, `Retry-After: 5`) already prove.

Mutation: state.ts the read's statement_timeout removed -> MM9 fail "a hung read is cancelled by the database" fails (exit 1)
Mutation: state.ts maxWait back to READ_TIMEOUT_MS -> MM9 fail "(Code Review f-18186f1b) on a full pool the read ... stays out" fails (exit 1)
Mutation: state.ts viewOf without finiteDate -> MM10 fail "a non-finite end from the driver reads as no end" fails and the infinity end stops the process (exit 1)
Mutation: migration.sql the event check without NOT VALID -> MM8 pass "after turning off, the finite-times migration applies" fails (exit 1)
Mutation: migration.sql the isfinite checks always true -> MM10 fail "the database refuses infinity" and MM8 fail (part 1b) fail (exit 1)

## Checks
* `tsx studio/tests/check_pf113_maintenance.ts`: 36 passed, 0 failed (exit 0) at the f-18186f1b fix; 35 of 35 at the Copilot fix; 34 of 34 twice before it.
* `migration-slots.py check origin/main..HEAD`: PASS (1 new migration, 20261203060000_shared__pf113_finite_times).
* Each mutation above: run and caught (exit 1 each), then reverted.
* `typecheck.mjs` (CI's own step, 12 GB heap): PASS, no new type errors (api 15 known, web 0).
* `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 415, the same as the base.
* Not run here: `run-suites.sh --changed` beyond the PF-113 suite (the PR's checks run the rest); no walk at 1440 px (no screen in this part).

## Review findings, each answered once
* **Code Review f-a6595809 on 35efc66c7 (migration.sql:13, the same as Copilot's below): fixed in 870ca5f01.**
* **Code Review f-18186f1b on 35efc66c7 (state.ts:122: `maxWait: READ_TIMEOUT_MS` settled the read on a full pool while pg-pool's checkout stayed queued, so the cache queued another checkout every 4 s and each late connection was destroyed): fixed.** The read waits for a connection up to `OUT_FORGET_MS` (10 s), so it stays "out" while queued, one queued checkout at most every 10 s as before part 1b; statement_timeout still limits it once it runs. Fail test: MM9 fail (Code Review f-18186f1b), a stand-in client that honours maxWait with a 1.5 s checkout. Mutation above.
* **Copilot on 35efc66c7 (migration.sql:8, Medium: turning off leaves the infinity event, so the documented way out still failed the migration): fixed.** The event table's check is `NOT VALID`: new events are checked, an insert-only old one is kept as written and read as no end. Fail test: MM8 pass (Copilot on #4740). Mutation above.

## Deviations (said, not silent)
* Item 2 says "keeps its last value (or treats the end as null)": I took the second; the state (on, both messages) is still right, only the end is unknown, so closing with no Retry-After is the honest answer.
* The statement_timeout is set by the app, in the read's own transaction, not in the definer's `SET` clause: PostgreSQL arms the statement timer when the outer statement starts, so a function-level `statement_timeout` would not limit the call it is on.

## Questions
None.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the PF-113 row), open PRs (none on PF-113 or R1.113, Lead 6 at 11:33 IST), main's code at c2ed00c1e (`statement_timeout`: only `firms.ts` start-up fill; `isfinite`: none) and qa/BUGS.md (none); none.
Docs read: none (no new library API: Prisma's interactive `$transaction(fn, { maxWait, timeout })` as across `api/src`; `set_config('statement_timeout', …, true)` as `firms.ts`; PostgreSQL's `isfinite`).
Cost: US$0 (no model call; live AI off). Context share: about 30% of this session.
On the demo: nothing to see (part 2 adds the page); the API at :4400 behaves as before.
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-113.md` (two part 1b lines added).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsGp1szoKoZypaHJ7e
