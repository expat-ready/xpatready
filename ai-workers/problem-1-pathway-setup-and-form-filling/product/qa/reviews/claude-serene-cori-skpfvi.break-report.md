# Break report: claude/serene-cori-skpfvi (PF-118 part 2, platform analytics nightly; QA-871 Internal (Sample) plan)

Code broken at **80defb43ed** (head f4a57e68b9 adds only the PR body). Not a screen.
**Setup.** The shared working tree was being edited while I worked: an uncommitted rename to `plat_system_analytics_*`, and a day − 1 change in `nightly.ts`. So I extracted 80defb43ed with `git archive` into my scratch area. I generated a Prisma client from that commit's schema into a private `node_modules` overlay, leaving the shared client alone. Every probe ran on fresh scratch databases `xr_studio_brk118_<pid>` on 127.0.0.1:54329, with every migration applied in order, and each database was dropped afterwards. Port 4400 was not used. Cost US$0, no model calls.
Probe: `/tmp/claude-0/s/609462570468/scratchpad/brk118/probe.mts`. Run it from the extracted studio with `npx tsx --tsconfig api/tsconfig.json <probe>`.
The PR's own `tests/check_pf118_snapshot.ts` gives 33 passed, 0 failed.
The review (`claude-serene-cori-skpfvi.review.md`) already holds Findings 1–3: the last month is short about 22 h, the cancellation time is read from `updated_at`, and abandoned sign-ups count as new firms. My probe reproduces 1 and 2 (B3 and B6 below). They are not repeated as new findings.

## Findings

**B1. Blocker: PF-12's walls guard fails at this commit, so the merge-queue suite run bounces the PR.**
- Repro: run `tests/check_pf12_walls.ts` on the extracted 80defb43ed tree.
- Result: `FAIL PF-12 guard pass: every firm table's policy for the app names the session's firm … — ["platform_analytics_snapshot policy plat_system_no_firm", "platform_analytics_run policy plat_system_no_firm", "platform_analytics_snapshot has no first gate", "platform_analytics_run has no first gate"]`.
- Cause: the two global tables carry the `platform_` family prefix, and every `platform_*` table must have a firm policy and a firm-first gate. See `migration.sql:21,32,58-63`.
- The PR's "Checks" line does not list this suite. CI runs every suite (`ci.yml` run-suites.sh, all shards).
- The builder's uncommitted rename to `plat_system_analytics_*` in the shared tree looks like the fix. It is not committed and I have not verified it.
- I counted 5 other failures in that run as environment noise (the API start resolving modules from my scratch copy), not findings.

**B2. Major: month boundaries, the snapshot day and the 30-day windows use UTC; the requirements fix `America/Toronto`.**
- The requirement is SA-09 v2.5 BR-15, §3.10 (the business timezone is a code constant) and the §9 edge case "Month boundary → evaluated in America/Toronto".
- The code uses UTC throughout: `nightly.ts:51` (`date_trunc('month', … AT TIME ZONE 'UTC')`), `:76` (usage days in UTC), `:78/:94` (`dayOf` = UTC date) and `usage.ts:19` (event day in UTC). The run time `17 2 * * *` UTC is 21:17 or 22:17 Toronto time on the *previous* evening.
- Repro (probe step 7): a firm's first subscription created 2026-12-01T03:00Z, which is 30 Nov 22:00 in Toronto. The 2 Dec run counts it as new in **December** (`firms.new` 2026-12-02 = 1). Under BR-15 it belongs to November.
- The PR body states "month of the run's day, UTC" but does not name BR-15 or raise the conflict. AGENTS rule 2 says a conflict with the requirements goes to the founder.
- Fix this together with the review's Finding 1, because both change the period window.

**B3. Major (confirms review Finding 1 by reproduction).**
- Repro: a firm's first subscription is created 2026-11-30T12:00Z. The runs at 30 Nov, 1 Dec and 2 Dec 02:17Z give `firms.new` = 0, 0, 0 for that firm.
- It is in no month's row, so November's "new firms" never includes it.

**B4. Major: on a $0 Internal plan, a demo firm can open no case and store no file.**
- `migration.sql:72-73` inserts the plan but no `platform_plan_limit` rows.
- Repro (probe step 4): `platform_entitlement_limit(<firm on internal>, 'STORAGE_MB' / 'ACTIVE_INDIVIDUAL_CASES' / 'ACTIVE_CORPORATE_CASES', now(), now())` returns `has_row=false`. `limits.ts:39` reads that as limit **0** ("no row: 0, never Unlimited"). For comparison, Team has 150 / 30 / 25600.
- Effect: a firm marked Demo (QA-871's purpose) gets "plan limit reached" on its first case or upload, which defeats a sales demo.
- Workaround: our staff can add limits through PF-15's limit-change route (`limit-changes.ts:53`, which does not filter on `active`). The migration should seed the limits, labelled Sample, as PF-15 did for the other plans.

**B5. Minor: a concurrent same-night run fails all three tries, records a failure, and can turn the status line Not working on a good night.**
- Repro (probe step 5): two `run()` calls at the same moment. Both pass the `have > 0` check (`nightly.ts:96`) and both create a run row (`:98`). One writes 14–16 rows. The other gets `23505 duplicate key` on all 3 tries, because a retry never re-checks whether the day is already written, and it sleeps 2 × 60 s in production.
- In the run table: `1:true | 3:false:… duplicate key …`.
- `lastRun` (`:134`, newest `started_at`) picks whichever run started later. In 1 of my 2 runs the status line read **Not working** although the night's numbers were complete.
- Fix: re-check for existing rows inside each try, or take a per-day advisory lock.
- When it can happen: a pg-boss retry after a stalled worker, or a manual re-run while the scheduled run is still going.

**B6. Minor (confirms review Finding 2).**
- Repro: an ENDED subscription last moved in November has its row touched on 3 Dec (`updated_at` changes). The 4 Dec run gives `firms.cancelled` = 1.

**B7. Minor: if the run-table update fails after a good write, the night is recorded as failed and the status line turns Not working.**
- Repro (probe step 6): make `platformAnalyticsRun.update({ok:true})` throw once, as a dropped connection after commit would.
- The snapshot transaction (`nightly.ts:109-111`) has already committed 14 rows. The catch block retries, tries 2 and 3 hit duplicate keys, and `:119` writes `attempts 3, ok false`. `run()` returns `written:false`.
- Fix: write the run row in the same transaction as the snapshot rows.

**B8. Minor: the status check never notices that the job has stopped running.**
- `status-check.ts:12-14` gives WORKING for "No night has run yet" and for any last *finished* good run, however old it is.
- An unfinished run (process killed during a retry wait, `finished_at` null) is skipped by `lastRun`'s filter (`nightly.ts:134`), so the line keeps showing the previous night as Working while tonight has no rows.
- Also, `run()` throws to pg-boss if `platformAnalyticsRun.create` (`:98`) fails, for example with the database down at 02:17. That contradicts "never throws to the runner", and pg-boss's own retries then add tries beyond 3.

**B9. Minor: a session acting for no firm (role `xr_app`, `app.firm_id` empty) can read and forge the global tables.**
- Such sessions are public doors, the case side and configuration requests (`firm-scope.ts` WalledPool: role `none` = `xr_app`).
- Repro (probe steps 3 and 10): as `xr_app` with no firm:
  - reading the snapshot works;
  - `INSERT` of a snapshot row for day 2099-01-01 works, and `latest()` then returns `{"day":"2099-01-01", … "firms.active":12345}`;
  - `INSERT` of a good run row and `UPDATE platform_analytics_run SET ok=true, error=null` both work, which hides a failed night.
- Grants: `xr_app` and `xr_data` hold SELECT and INSERT on the snapshot, and SELECT, INSERT and UPDATE on the run table. The policy `platform_session_firm() IS NULL` (`migration.sql:59,62`) closes the tables only to firm sessions.
- This follows PF-119's table pattern, so it is defence in depth, not an open route. Only the job's bypass role needs to write these tables.

**B10. Minor: a usage event's feature code can carry personal data, and it is copied into the snapshot.**
- Repro: as firm A, `insert into platform_feature_usage values (A, 'jane_doe_sin_046454286', …)` is accepted. The next night writes `usage.jane_doe_sin_046454286=1` into the global snapshot.
- Both the database check (`migration.sql:30,55`) and `usage.ts:11` accept any matching code, not a fixed list. SA-9-21's "no personal data" therefore rests on every caller.
- Fix: a fixed feature list, as the code comment itself suggests.

## What held
- **Firm walls** (repro: probe steps 1–2):
  - a firm session reads 0 of another firm's usage events, and cannot write one (RLS error);
  - a firm session reads 0 snapshot rows, and is refused when it writes a snapshot or run row;
  - nobody can delete or update a usage event (permission denied).
- **No money:** the metric CHECK refuses a money metric.
- **No personal-data column:** the snapshot's columns are a fixed list (PR test).
- **Demo firms add nothing:** every line filters on `f`. The marker's `firm_id` is the primary key, so `NOT IN` is safe from nulls. Demo staff, usage and trials are left out (PR test plus a read of `nightly.ts:52-76`).
- **No double count:**
  - a firm that cancels and re-subscribes is active and never also cancelled;
  - multiple subscriptions or trials count each firm once (DISTINCT).
- **Runs and retries:**
  - a second sequential run the same night is skipped and writes nothing;
  - retries are exactly 3 tries (2 retries);
  - after a failed night `latest()` keeps the last good night with its `as_of`.
- **Error words:** they are redacted. Prisma's constraint name came out as `[key hidden]`; no host, address, key or email remains (`redact.ts`).
- **The Internal plan is not reachable** at sign-up, sign-up links, Stripe set-up, plan change or booking. Every reader filters on `active` (`signup.ts:134,170,234,272,293,328`, `stripe-setup.ts:157`, `plan-change/service.ts:60`). The booking path goes through `checkDowngrade`'s `AND "active"` (`limits.ts:109`, which answers 404 first).
- **Rollback:** it is refused as a whole while a firm is on the plan, and the migration applies again after it (PR test).

## Verdict
**Changes needed.** B1 blocks the merge at 80defb43ed: the walls guard fails in CI. B2 departs from the requirement (BR-15, America/Toronto) without raising it. B4 leaves QA-871's demo firm unable to open a case or store a file. B5 and B7 make the status line say Not working on good nights. The rest are Minor.

## Round 2 (diff 80defb43ed..29fed960a0)
**Setup.** `git archive` of 29fed960a0 into my scratch area, with a private Prisma client generated from its schema. Probe: `/tmp/claude-0/s/609462570468/scratchpad/r2/probe2.mts`, run with `npx tsx --tsconfig api/tsconfig.json <probe>` from the extracted studio. It uses fresh databases `xr_studio_brk118r2_<pid>` on 127.0.0.1:54329, every migration applied, dropped afterwards. Port 4400 was not used. US$0, no model call. PR suite `check_pf118_snapshot.ts`: 42 passed, 0 failed. `check_pf15_limits.ts`: 69/0.

### Findings
**R2-1. Major: the nightly job never runs on the spring-forward day, so that night's row is lost and the status line wrongly reads "stopped".**
- Cause: the B2 fix runs `17 2 * * *` in America/Toronto (`nightly.ts:37-38`). On the second Sunday of March, 02:00–02:59 does not exist in Toronto. pg-boss decides each pass with cron-parser's `prev()` (`node_modules/pg-boss/dist/timekeeper.js:659-663`), and `prev()` never returns that day's slot.
- Repro: `/tmp/claude-0/s/609462570468/scratchpad/r2/cron4.mjs` calls pg-boss's own `Timekeeper.prototype.readOccurrences` every 30 s from 2027-03-13 to 03-16 UTC. It fires only `2027-03-13T07:17Z` and `2027-03-15T06:17Z`; 14 March never fires. 8 March 2026 behaves the same way.
- Effects:
  1. The row for 13 March 2027 is never written. Each run writes only the day before, and no run fills a missed day (`nightly.ts:119-121`).
  2. `businessNumbersCheck` reads Not working ("the nightly job has stopped") from 2027-03-14T09:17Z until about 03-15T06:19Z (probe step 5, "spring-forward").
- The fall-back day is fine: the run fires once (2026-11-01T07:17Z), and the 25 h gap still reads Working.
- Fix: a run time outside 02:00–02:59 local time, and/or a run that fills every missing day up to yesterday.

**R2-2. Minor: one PF-15 limit change on the Internal plan makes the rollback impossible for good.**
- `rollback.sql:1-5` says the plan delete is refused only while a subscription or a Demo marker uses the plan.
- PF-15's `PlanLimitChanges.change` (`limit-changes.ts:53`) accepts any plan code, inactive ones included. Its `platform_limit_change` row references the plan with ON DELETE RESTRICT, and a trigger refuses to remove that row ("a limit change is a record, never changed or removed").
- Repro (probe step 8): insert one limit-change row for `internal`. `rollback.sql` is then refused at line 9 (`violates RESTRICT`), and the row cannot be deleted. The refusal is whole and the tables stay, which is safe, but the rollback note gives no way out.
- Fix: name this case in the note, or have the change route refuse inactive plans.

**R2-3. Minor: "monthly active users" uses a 720-hour window, not 30 Toronto days.**
- Where: `nightly.ts:78` computes `t.now - interval '30 days'` in the pool's UTC session.
- Repro: cut-off 2026-11-02T05:00Z (00:00 EST). 30 Toronto days back is 2026-10-03T04:00Z, but the code starts at 05:00Z. A sign-in at 2026-10-03T04:30Z (00:30 Toronto, inside the 30 days) is left out.
- This breaks BR-15 ("the 30-day windows use one fixed business timezone") by one hour on the nights near a clock change. The usage window (`:86`) already counts Toronto dates correctly.

### Round-1 fixes: what held
- **B1:** `check_pf12_walls.ts` gives 105 passed. Every guard line passes, including "every firm table's policy … names the session's firm". The 5 failures are the same API-start module-resolution noise as in round 1 (scratch copy). `plat_system_*` is the existing PF-4s/PF-119 family.
- **B2/B3, Toronto (probe step 2):**
  - Runs at 07:17Z on 1 Nov, 2 Nov, 1 Dec and 2 Dec give days 10-31, 11-01, 11-30 and 12-01. Their `as_of` is Toronto midnight: 04:00Z in EDT, 05:00Z in EST.
  - A first subscription at 30 Nov 22:00 Toronto (12-01T03:00Z) is new on the 30 Nov row. One at 1 Dec 00:30 Toronto is new on the 1 Dec row only. 31 Oct 23:30 EDT goes to October, 1 Nov 00:30 EDT to November.
  - Cancellations: one at 23:59:59 on 30 Nov goes to November, one at 00:00:00 on 1 Dec to December.
  - `FeatureUsage.used` at 12-01T03:00Z stores day 2026-11-30.
- **B4:** a firm on Internal gets `platform_entitlement_limit` 600 / 120 / 102400 with `has_row=true`. The plan stays inactive, $0, with no Stripe price. Its limit rows go with the plan (FK CASCADE; the PR's rollback test).
- **B5, the lock (probe step 4):**
  - Five runs at once: one writes 14 rows; all five return ok, attempts 1; five run rows read `1:true`.
  - A run held 3 s in its count while another finishes: the slow one finds the rows and returns `written:false, ok:true`.
  - A foreign session holding the advisory lock for 7 s: try 1 fails with P2028 (Prisma's 5 s transaction timeout) and writes nothing; try 2 writes. With the real 60 s wait this always recovers.
- **B6 (probe step 7):**
  - A subscription row touched with no event is not counted.
  - Two ENDED events count the firm once.
  - A firm that cancels and re-subscribes counts as active, not cancelled.
  - An April event is not counted in May.
  - A Demo firm's ENDED event is not counted.
  - Billing's `webhook.ts:174` is the only writer of the event, with `payload.new`. Nothing prunes `module_event`.
- **B7:** the rows and the run's ok are written in one transaction (`nightly.ts:133-139`). A failed try leaves neither (lock repro above).
- **B8:**
  - At 26 h − 1 min the line reads Working; at 26 h + 1 min, Not working.
  - With no run ever: Working until 26 h after the server started, then Not working.
  - `run()` wraps everything, `asBypass` refusals included, and returns instead of throwing.
- **B9, privileges after the REVOKE:**
  - `xr_app` and `xr_data` hold SELECT only on both tables. `xr_app` is a NOINHERIT member of `xr_staff_bypass`.
  - A session for no firm is refused on INSERT, UPDATE and DELETE (permission denied).
  - The bypass role holds INSERT on the snapshot and INSERT/UPDATE on the run table, with no UPDATE or DELETE on the snapshot.
  - With the real `Db` (xr_app), the nightly job writes through `asBypass`.
  - `latest()` and `lastRun()` read as xr_app for no firm. They read null inside a firm (closed, as designed).
- **B10:** the builder's reason is accepted. No entry point calls the port yet, and the codes are constants (Question 2).

### Round 2 verdict
**Changes needed: one Major.** R2-1 is a fault the Toronto fix introduced, and it happens every March. Every round-1 Blocker and Major (B1–B4) and B5–B9 hold. R2-2 and R2-3 are Minor.
