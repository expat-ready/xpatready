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
