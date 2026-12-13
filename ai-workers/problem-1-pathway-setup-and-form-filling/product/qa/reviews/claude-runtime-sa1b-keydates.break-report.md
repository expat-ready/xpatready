# Break report — SA1B-KEYDATES (PR #6741, branch claude/runtime-sa1b-keydates)

Head broken: 05bc85f0f734762642b7c0859dbf39c67215e110. While this ran, the branch moved to 2d1527721d with two
records-only commits (pr-body, pr-comments, the MODULE row). `git diff 05bc85f0f7 2d1527721d` touches no code, migration
or test, so everything below applies to both.

How: (1) a scratch database per run on 127.0.0.1:54329 with every migration applied, built the way
`tests/check_sa1b_keydates.ts` builds one, and the services run in process (fakeJobs, FakeClock at Tue 1 Dec 2026
Toronto). Script: /tmp/claude-0/s/158633971009/scratchpad/brk/attack.mts. (2) An isolated copy `brk` on :4790
(PLATFORM_IDENTITY=local), called over HTTP with bearer sessions, then stopped (database and files dropped). Existing
suite: check_sa1b_keydates 26/26; check_csw4_walls 65/65. check_csw3_firm_scope needs a server on :4496 (fetch failed,
ECONNREFUSED): my setup, not this PR. US$0, no model calls, no product file edited.

## Findings

**M1 — Major. Rollback is one-way once a status expiry exists: the migration cannot be applied again.**
Did: recorded 3 status expiries, ran rollback.sql (without its `_prisma_migrations` line: the scratch database has no
such table), then ran migration.sql again. Expected: rollback, then forward again (redeploying the fixed build) works,
or the rollback says what to do with the rows first. Actual: rollback passes; re-applying fails with
`check constraint "case_milestone_decision_check" of relation "case_milestone" is violated by some row`. The kept
`status_expiry` rows now have `decision_id` NULL. They can't be fixed in place: case_milestone refuses every UPDATE except
a cancel, and every DELETE except the case's cascade. So `prisma migrate deploy` stays stuck until someone disables
triggers by hand. While rolled back, the database also accepts a new `status_expiry` row with no decision (a direct
insert passed), which adds more rows that break re-apply. Before rollback the step's reminder jobs used calendar-day
offsets 30/15/7/2. After rollback the old handler can't find those offsets, so the jobs end silently, and the old sweep
arms working-day 7/2/0 reminders for them instead. The rollback header only says "export them first", and exporting
doesn't fix the re-apply.
Where: prisma/migrations/20261213050000_cases__sa1b_keydates_decision/rollback.sql:1-2,
migration.sql:14-16 ("Existing rows: none carries status_expiry before this row"),
migration.sql:24-25 (the CHECK added with no backfill or NOT VALID).

**m1 — Minor. An approval corrected to Refused after the step was recorded leaves the step open, and its reminders keep firing.**
Did: approved decision, then recorded status expiry 2027-06-30, then recorded a correcting REFUSED decision on the same
filing, then ran the sweep. Expected: per the row's rule, a refused or superseded decision gives no status date.
Actual: the step stays open (`cancelled_at` null) and 4 reminder jobs stay waiting, so staff are reminded about a
person whose approval was corrected to Refused. If the filing is later corrected back to Approved, the new status expiry
is 409 STATUS_EXPIRY_EXISTS until someone cancels the stale one by hand. The rule is checked only at record time.
Where: api/src/features/case-status-expiry.ts:53-55.

**m2 — Minor. The database holds "one open per decision", not "one open per filing" (as designed, but reachable).**
Did: as the owner role, and as `xr_app` (`set local role xr_app; set local app.firm_id = <firm A>`), inserted a
`status_expiry` row naming a newer APPROVED decision row of a filing that already had an open status expiry.
Expected: refused if the DB were the wall. Actual: the insert passed (`B5`, `B6`), so a filing has two open status
expiries. The insert trigger also checks neither "not superseded" nor `occurred_on = decided_on`. The migration header
says the per-filing rule is the service's only (migration.sql:11-12), so this is documented, not a bug. It's listed
because the service is the only wall.
Where: migration.sql:27, 50-53.

**m3 — Minor. There's no upper bound on `expiresOn`.**
Did: expiresOn 2200-12-31. Actual: 201, a step shown as "Wed 31 Dec 2200, 63582 days left", and 4 jobs queued for
the year 2200. A mistyped year (2207 for 2027) is accepted without warning. 9999-12-31, 0001-01-01 and 2027-02-29 are
400 at expiresOn; 2028-02-29 is accepted with the right reminders.
Where: contracts/milestones.ts:31 (`day`), RecordStatusExpiryBody.

## Attempts that held
- Concurrency, 10 parallel requests for the same decision (5 with a shared idempotency key): 1 created, 9 × 409
  STATUS_EXPIRY_EXISTS, 1 row (the case row lock serialises them).
- Concurrency, two APPROVED rows on one filing with the same `recorded_at`, posted at once: one 201, the other 409
  DECISION_SUPERSEDED (tie broken by id), 1 row.
- A decision with a null filing: not possible. `case_decision_kind_check` requires `filing_id` for DECISION, and
  WITHDRAWAL is excluded by `kind`.
- Idempotency keys: a key used by the generic step route and then by status-expiry gets 409 IDEMPOTENCY_KEY_REUSED (and
  the reverse). The same key on another filing of the same case also gets 409. Nothing extra written.
- Reminder job keys: built from the milestone id, so a status expiry and another step can't collide. Timing at the
  bounds: expiring today gives 0 reminders; tomorrow gives 0; in 2 days gives one (the 2-day point, today).
- SQL walls: a cancel that sets `decision_id` NULL, a plain UPDATE of `decision_id`, and a DELETE of the step are all
  refused (restrict_violation). TRUNCATE of case_decision is refused, so the no-FK column can't dangle that way.
  `xr_app` as firm A naming firm B's decision is refused by the insert trigger; `xr_app` as firm A writing on firm B's
  case is refused by RLS.
- Deleting a case that has a status expiry: the case, its decision and its step all go; 0 rows left, no error.
- HTTP (isolated copy :4790): no session, or the `x-actor` header only, gets 401. Firm B staff (user-S) on firm A's
  case gets 404. A non-UUID case id gets 404. A JSON array body gets 400 at decisionId. Bad JSON gets 400. A first post
  gets 201 with calendar-day reminders (30@2027-05-31, 15@06-15, 7@06-23, 2@06-28); a second gets 409.
- Not exercised: a staff member without `agent/case:edit` over HTTP. Every Sample staff member (user-R/O/T/S) holds it.
  The route's key is checked by K0.

Breaker: Changes 05bc85f0f734762642b7c0859dbf39c67215e110
