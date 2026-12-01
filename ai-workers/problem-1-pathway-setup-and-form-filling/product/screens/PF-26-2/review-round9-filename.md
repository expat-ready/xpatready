# PF-26 part 2 (one person's data export), PR #3733: diff-only review of the file-name fix

Reviewer: a fresh reviewer context, no earlier round on this PR. Scope: `git diff 29ea38783..736acbc93` only (REVIEW.md §6:
a push after Approve gets a diff-only review of that push). Head reviewed: `736acbc936c60b3019393b33440142533819a51e`.
Two files: `api/src/platform/person-export/service.ts` (+5/-1), `tests/check_pf26_person_export.ts` (+6/-1); paths below
are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

**1 Important, 1 Nit, 0 Pre-existing**

## What I ran (head 736acbc93, Postgres 127.0.0.1:54329)
* `tsx --tsconfig api/tsconfig.json tests/check_pf26_person_export.ts`: **33 passed, 0 failed**, exit 0.
* `python3 -I product/tools/utc-day-check.py origin/main..HEAD`: `ok utc-day: no added app-code line cuts a timestamp to a
  day`, exit 0. Check (4) holds.
* **Mutation, only the wiring:** I put the UTC slice back in `download()` alone (service.ts:203 back to
  `` `person-data-${r.createdAt.toISOString().slice(0, 10)}.json` ``) and kept `exportFileName` as it is. Result:
  **33 passed, 0 failed.** The file was restored afterwards; `git status` is clean. (The builder's mutation, 32/1, must have
  changed the body of `exportFileName`; that is the pure function, not the route.)

## The four questions from the brief
1. **Firm walls (PF-12) and default.** Holds. `readFirmCalendar(tx, s.firmId)` runs on the download's own `tx`, after
   `own()` has already read the walled `platform_person_export` row in that transaction, so it has the same
   `app.firm_id` scope. `platform_firm_setting` is under PF-12's ENABLE + FORCE walls (migration
   `20261116013000_pf12_firm_walls`, line 206), and `readSetting` also filters by `firmScope(firmId, { key })`
   (`api/src/platform/settings.ts:88`). With no row, `readSetting` returns the key's default (`settings.ts:89`;
   `TIME_ZONE` default `America/Toronto`, `settings.ts:221`), so there is no throw. The test firm sets no time zone, so the
   green run used the default path under FORCE walls (the test connects as the table owner, and FORCE still applies).
2. **Audit, leak, failure path.** No audit or data-leak concern: the read returns only a zone name, and that zone reaches
   the response only as a date in the file name. The read sits inside the same `$transaction`, after the `downloaded`
   audit line. If it throws (a DB error, or a stored value that no longer fits its schema, `settings.ts:91`), the
   transaction rolls back, so the audit line is not kept and no bytes go out (500). That is consistent: there is never a
   download without its line. The one new failure path is a corrupt calendar setting, which now turns a download into a
   500. That is the same behaviour as every other `readFirmCalendar` caller (complaints, keep-period, case-stages), and
   Nit 2 narrows it.
3. **Real fail test.** Partly true. The pure-function half is a real fail test. The route half is not (Important 1).
4. **No other UTC-day cut.** Holds (run above).

## Findings

### 1. Important: the route half of the new assertion proves nothing (bug class: test proves nothing; the fix is root cause, the proof is missing)
`tests/check_pf26_person_export.ts:185-187`. The check's name says "...and the route sends that name". The route part is
only `/^attachment; filename="person-data-\d{4}-\d{2}-\d{2}\.json"$/`, and the old UTC name matches that pattern too.
The mutation above, which puts back exactly the bug this push fixes (in `download()`), stays 33/0. So no test covers the
wiring from `download()` to `exportFileName` with the firm's zone, and a later edit can quietly bring back what LR-138
(the utc-day-check, which blocks app code that cuts a timestamp to its UTC day) flagged. The service change itself is
right: it fixes the root cause, the date in the firm's zone.
**Fix:** make the route assertion exact and able to fail. The row's `createdAt` comes from the database clock (real time,
service.ts:153), so choose the firm's zone at run time so that its day always differs from the UTC day. Before the
download, insert `platform.time_zone` for FIRM_A in the same way as `setEveryone` (line 72): `Pacific/Kiritimati`
(UTC+14) when the row's UTC hour is 10 or later, otherwise `Pacific/Pago_Pago` (UTC-11). Then assert
`content-disposition === \`attachment; filename="${exportFileName(zone, new Date(done.body.createdAt))}"\`` and that this
name is not the UTC-slice name. (Or pin `created_at` to `2026-12-01T03:00:00Z` with SQL, if the fact-keeping triggers
allow it, and expect `person-data-2026-11-30.json`.) Re-run the download-only mutation above: it must fail.

### 2. Nit: read only the zone (bug class: over-fetch)
`api/src/platform/person-export/service.ts:202`. `readFirmCalendar` makes three setting reads (zone, business hours,
closed days, `working-days.ts:164-166`), and the download needs only the zone. A corrupt business-hours or closed-days
value would now fail a download for no reason. Use `readSetting<string>(tx, s.firmId, TIME_ZONE.key)` instead. Safe to
leave.

## Questions (REVIEW.md §1, left-out work)
* None new. This push changes only the file name.

## Verdict
Changes: one open Important with a clear fix (make the route assertion exact, then re-run the download-only mutation).
This PR touches a migration and permissions elsewhere, so it is risky (REVIEW.md §5, risky pull requests): Important 1
must be fixed, or resolved with a one-line reason the reviewer accepts, before Approve.

Verdict: Changes 736acbc936c60b3019393b33440142533819a51e

---

# Round 10: diff only, `git diff 736acbc93..802a27405`

Head reviewed: `802a274054deee10c3a7f8faa21fe98b9ec461a2`. Two files: `service.ts` (+3/-3) and
`tests/check_pf26_person_export.ts` (+9/-3). Nothing outside this diff is raised (REVIEW.md §6).

**0 Important, 0 Nit, 0 Pre-existing**

## What I ran (head 802a27405, Postgres 127.0.0.1:54329)
* `check_pf26_person_export.ts`: **33 passed, 0 failed**, exit 0.
* **The download-only mutation from round 9**, re-run by me: the UTC slice put back at the `download()` return line only,
  with `exportFileName` unchanged. Result: **32 passed, 1 failed**, exit 1. The file-name check failed with
  `{"name":"attachment; filename=\"person-data-2026-12-01.json\"","zone":"Pacific/Pago_Pago","madeAt":"2026-12-01T03:29:07.366Z"}`.
  The file was restored afterwards; `git status` shows only this review file, untracked.
* `utc-day-check.py origin/main..HEAD`: ok, exit 0. The only new `toISOString().slice(0, 10)` in this diff is in the
  test, where it builds the UTC name the check expects not to see; that is not app code.

## Earlier findings
* **Important 1 (the route half of the assertion proved nothing): fixed in 802a27405.** The test now asserts the exact
  `content-disposition`, `attachment; filename="${exportFileName(ZONE, madeAt)}"`, and that this name is not the UTC-slice
  name (`tests/check_pf26_person_export.ts:191-193`). The zone choice is correct at every hour. When the row's UTC hour
  is 10 or later, Kiritimati (UTC+14) is 24:00 or later local time, so its day is the next one. Before 10:00 UTC,
  Pago Pago (UTC-11) is before 00:00 local time, so its day is the previous one. Neither zone has daylight saving.
  So the test can fail whatever time CI runs, and the mutation above shows it does. The setting is written
  before the download and deleted right after it (lines 177-180), so later checks run on the default zone as before. This
  run took the Pago Pago branch; the Kiritimati branch follows from the same arithmetic.
* **Nit 2 (read only the zone): fixed in 802a27405.** `download()` now calls `readSetting<string>(tx, s.firmId,
  TIME_ZONE.key)` (`service.ts:203`). It is still in the same firm-scoped transaction after the audit line, so round 9's
  answers to questions 1 and 2 still hold: there is no throw when the setting is unset (the default is used), and a
  failure rolls back the audit line. The `readFirmCalendar` import is gone; only `localDate` stays, and
  `exportFileName` still uses it.

## Questions (REVIEW.md §1, left-out work)
* None.

## Verdict
Approve: no open Important. The one Important on this risky PR (REVIEW.md §5) is fixed, and a mutation that puts the bug
back now fails the test.

Verdict: Approve 802a274054deee10c3a7f8faa21fe98b9ec461a2
