# CS-98c part 2 review, round 1 (runtime lane, API only)

Branch `claude/runtime-cs98c-part2`, head `19ed364486a000baf66e6677d0c15232c2b1d680`, stacked on #7083: reviewed `git diff 9211aefcb1..19ed364486` only, against root `REVIEW.md`, brief `design/briefs/CS-98c.md` DW9 and CS-DL1's pattern (`api/src/case-deadlines/plan.ts`, `reminders.ts`, `api/src/features/case-deadlines.ts`). Not a risky PR (no money, permissions, schema, migration or CI). No screen, so no browser walk and no journey-test score (nothing a user can walk in this diff).

**3 Important, 3 Nit, 0 Pre-existing**

## Checks run (isolated copy `rt_cs98c`, :4699; never :4400)
* `tsx --tsconfig api/tsconfig.json tests/check_cs98c_reminders.ts 4699 xr_studio_rt_cs98c`: **14/14 passed**.
* `tsx --tsconfig api/tsconfig.json tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c`: **38/38 passed**.
* A probe on the pure functions and `fakeJobs` (scratch file, not committed), firm calendar Mon-Fri Toronto, one cited requirement of 28 days in a 90-day window:
  * a run started Mon 2027-01-04 (no end) plans `complete.hw.bank:0:2027-02-01:2027-02-01T14:00`; re-planned on 2027-02-01 the state is `MINIMUM_MET` and that key is **not** in the plan (I1);
  * a run 2027-01-04 to 2027-02-15 (end set in advance) plans only `complete.*` on 2027-01-20 and `latest.*:2027-04-19` on 2027-02-20 (I2);
  * `schedule(key)` → `queued: true`; `cancel(key)`; `schedule(key)` again → `queued: false` (I3).

## Findings

**I1. Important: the "on the day" reminder of "earliest recruitment complete" is always stale on its own day, so it tells nobody.** Bug class: stale check rejects its own job (plan depends on today).
`recruitment-reminders.ts:47` plans `complete.*` only while the clock is `RUNNING`; the handler re-plans with today (`:91`). On the date itself the run has `min` days (`advertising-clock.ts` counts up to yesterday: 01-04..01-31 = 28), the state is `MINIMUM_MET`, the key is gone and `run` returns 0. Only when the date falls on a closed day (offset 0 counted back to an earlier open day) does it fire. Probe above; the suite never runs a `complete.*` job (its handler pass test runs a `latest.*` job).
Fix: plan the `complete.<req>` item from the requirement's current run while its `earliestComplete >= today` (not only in `RUNNING`), so the key is still today's plan on its day; add a pass test that runs the offset-0 `complete.*` job with the clock on that day and expects 2 told, and its fail twin (the day after: 0).

**I2. Important: the "latest submission" reminders arm only on a recruitment write, so a run that ends with the passage of time never gets them.** Bug class: missing time-driven arm.
The only arm path is `sync` after a write (`recruitment.ts:110`). `latest.*` is planned only once the run is closed (`recruitment-reminders.ts:48`; `advertising-clock.ts` gives `latestSubmission` null while the run is open). A channel posted with its end date known in advance (`endOn` in the future, the usual posting) closes on its own: no write follows, nothing re-plans, and the brief's main date (DW9 "the latest submission date's reminder is registered") is never registered. The DW9 test reaches `latest.*` only by a PATCH that sets an end in the past. CS-DL1 covers its time-driven changes with the 10-minute sweep (`case-deadlines/reminders.ts` `sweep`, `SWEEP_CRON`); this PR has no equivalent.
Fix (either): plan `latest.*` at write time from the planned end (a run with a future `endOn` has a known last day, so its latest submission is known), keeping the handler's re-plan valid after the end; or add a sweep job over open LMIA files on the CS-DL1 pattern. Test: a channel with a future end, the clock moved past it with no write, then `latest.*` jobs exist (pass) and none for a Sample row (fail twin).

**I3. Important: a cancelled key can never be queued again, so a date that comes back loses its reminders.** Bug class: idempotency key reused after cancel.
`ports/jobs.ts:13-14`: "a key never queues twice under the same job name, even after its job ran or was cancelled". The key holds only the date and run time (`recruitment-reminders.ts:32`, no round or generation, unlike CS-DL1's `:r<round>`), and `sync` cancels every old key the new plan drops (`:74`). So: move a start date by mistake and back, or set an end date and clear it, and the restored plan's keys were cancelled: `schedule` returns `queued: false` and nothing fires (probe above). The same happens in the concurrent case asked about: write A (before = S0) and write B (S1 → S2 where S2 = S0) commit in turn; if A's `sync` re-plans after A's commit but before B's, A cancels S0's keys that B's plan needs. The read of `before` itself is sound (committed state on another connection, after the `for update` lock, so B always sees A's commit); the other interleavings only leave orphan jobs, which the skip-if-stale handler silences. The cancel is the one step that cannot be undone.
Fix (either): do not cancel on a moved date, as CS-DL1 does ("A changed date arms a new set; the old jobs do nothing"; the handler already tells nobody on an old key), and say in the PR that DW9's "old job cancelled" is met as "the old job tells nobody"; or add to the key a generation the handler can rebuild from the file's state. Test: move the start date and back; 3 waiting jobs for the restored date (pass), and the moved-away date's job tells nobody (fail twin).

**N1. Nit: `before` is read on a second pool connection while the write's transaction holds one** (`recruitment.ts:103`). `planOf` → `factsOf` runs nine reads in `Promise.all` on `this.p.db`, so each write holds its transaction and asks the pool for more; under load writes can wait on each other's pool slots, and a planning error fails the write although the PR says reminder failures are logged. Bug class: best-effort side path inside the main transaction. Fix: build `before` from the `f` that `reach` already read under the lock (`fileClockOf` + `recruitmentRemindersOf` are pure), in a try that logs and keeps `[]`.

**N2. Nit: `{ "ad": {} }` passes the new NOTHING_TO_CHANGE check** (`recruitment.ts:173`) and writes an audit line "changed (…: ad)" with nothing changed. Bug class: empty-change check on keys, not on columns. Fix: refuse when `CorporateRecruitment.columns(b)` is empty.

**N3. Nit: the feature's optional wiring is not run by any test, and a failed `register()` leaves the runner marked** (`features/case-corporate.ts:21`). The suite binds its own `RECRUITMENT_REMINDERS` factory, so "null unless `CASE_DEADLINE_NOTIFICATIONS` is bound" is proved by reading only (it reads correctly: `{ token, optional: true }` → `undefined` → `null`; `@Optional()` on the service; no `NotificationPort` on main, so nothing arms today). CS-DL1 removes the runner from its `WeakSet` when `register` throws (`features/case-deadlines.ts`). Fix: `try { await r.register(); } catch (e) { registered.delete(jobs); throw e; }`, and one check that the real factory gives `null` with no port bound.

## Checked and sound
* **No reminder from a Sample rule:** `recruitment-reminders.ts:46` skips a requirement with any Sample or uncited row (`advertising-clock.ts` `sample`); `DW9 Sample` proves it; the mutation line in the PR body names it.
* **Keys:** date and planned run time are in the key (`:32`), so a moved date or a closed day added later gives a new key; prefix `corp-recruit:` keeps it apart from `deadline:`. Its limit is I3.
* **Order in `sync`:** cancel before queue is correct given distinct keys; a `sync` failure after commit is caught and logged (`recruitment.ts:110`).
* **Handler:** strict payload, firm id checked as a uuid, runs `withFirm`, reads the case only with `firmId` (another firm's job → 0, tested), a closed file plans nothing, key and day must both match. Calendar: `deadlineDay` reads the current firm's calendar inside `withFirm` and in the request.
* **Recipients:** current OFFICER and LEAD_REPRESENTATIVE matched to the firm's staff exactly as CS-DL1, `firmScope` on the staff read; tested (2 told, once each). The brief says "the file owner"; the PR names the CS-DL1 deviation.
* **Notification kinds:** add-only in `ports/notifications.ts` (two kinds, both `MY_DEADLINES`) and the web word map; nothing renamed or removed.
* **NOTHING_TO_CHANGE:** empty channel patch and a `differentPerson`-only candidate patch are 400 with no audit line (tested; see N2 for `ad: {}`).

## Questions (left-out work, for the Lead to row)
1. Files opened before this PR, or whose dates moved before a NotificationPort is bound, have no jobs until their next recruitment write; I2's sweep would cover them, the write-time fix would not.
2. A file closed elsewhere does not cancel its recruitment jobs (the handler silences them), and a reopen does not re-arm; fine with the stale check, but say so on the card if intended.
3. Part 1's Question 3 (the report's storage) is still open, as the PR says.

Reviewer: Changes 19ed364486a000baf66e6677d0c15232c2b1d680
