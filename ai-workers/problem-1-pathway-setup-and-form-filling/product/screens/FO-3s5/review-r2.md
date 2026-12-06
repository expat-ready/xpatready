# Review round 2: FO-3s4 + FO-3s5 (own calendar: busy times, events, health; My account › Calendar)

Branch `claude/runtime-fo3s45` at `4bd345b3c902d842817501f6613bda5c43b4a179`. Diff only, since round 1's `8d2f99627f6d3d10631e72ffc37cb876f24f8a21` (REVIEW.md §6, P-277). The PR is still **risky** (REVIEW.md §5: an OAuth door and stored provider tokens). Paths below are under `prototype/studio/`.

**1 Important, 1 Nit, 0 Pre-existing.** All three round-1 Important findings are fixed at the root cause, each with a test that fails on the old code and passes now. So are the breaker's four Major findings (M1-M4). But the I3 fix brings in a race that leaves the same duplicate event behind, and I reproduced it. After round 2 an open Important is a Block, and the tech lead decides (REVIEW.md §6).

## Proof run (my own runs on this SHA)
* `check_fo3s4_calendar_sync.ts`: 60/60, no server.
* **Failing first:** I made a scratch copy of this SHA with round 1's `sync.job.ts`, `health.job.ts` and `connections.ts` put back, and ran the new check on it: 50/60. These lines fail: I1, I2 (twice), m3, N2, I3 (twice), M2 (twice) and M4. So every new line proves its fix. The N1 line passes on the old code too. That is expected: a throw takes the same catch path as the stall, so the line closes the gap in what the test names, not a bug.
* On isolated copy `rv2`, port 4436 (a fresh copy for each run, stopped after; never :4400): `check_fo3s5_calendar_browser.ts` 23/23 and `journeys/j_43.ts` 16/16.
* My own browser walk (headless): sign in as the host, Connect Google, Allow, banner "connected" after 233 ms. The list reads "My calendar (Sample) (main)". `?calendar=__proto__` shows no banner. The Disconnect dialog has no empty band (screenshot taken). 0 console or page errors.

## Round-1 findings
| # | Status | Evidence |
|---|---|---|
| I1 lost delete | **Fixed, root cause.** `resyncHost` also queues bookings that still have an event row for this host and were cancelled or moved to another host (`api/src/front-office/calendar/sync.job.ts:54`). The job's own delete branch removes them (`:76-83`). | check line "review I1": fails on the old code, passes now. |
| I2 stale once-only flag | **Fixed, root cause.** Any result other than FAILED clears `brokenNotifiedAt` (`health.job.ts:149`). | "review I2" and its fail case. |
| I3 duplicate write | **Fixed for the change itself, root cause.** `takeEventsOff` runs before the resync (`connections.ts:225,233-241`). "Do not add my bookings" now clears the calendar too (breaker M3, second half). | "review I3" ×3 and its fail case. **But see Important 1 below.** |
| N1 | Fixed (test only). | "review N1". |
| N2 over-broad catch | Fixed. `healthAfter` handles a provider error. A seal that no longer opens is still FAILED (`health.job.ts:136-144`). | "review N2". |
| N3 | Fixed (`adapter.ts:23`). `j_43` was updated to match. | My walk. |
| P1 | Left for an X-row, as agreed. | n/a |
| Breaker M1 login CSRF | **Fixed.** The connect call sets an HttpOnly, SameSite=Lax cookie on `/api/public/calendar` for 10 minutes. The callback compares it in constant time and refuses a mismatch (`routes.ts:182-194,211,220-226`). The web app calls `/api` on its own origin (`web/src/lib/api.ts:43`), so the browser keeps the cookie. | check_fo3s5 "break M1" (no cookie, a wrong cookie, the right one) and `j_43` C1 (real browser). |
| M2 | Fixed. The read range snaps out to whole UTC hours and stays within 62 days (`connections.ts:45-46`). | "break M2" and its fail case. |
| M4 | Fixed. `status()` shows only calendars still on the account's list (`connections.ts:166-170`). | "break M4" and its fail case. |
| m1, m3, m4, m5, m6 | Fixed, each with a line. The Dialog change (`web/src/components/ui/controls.tsx:276,286`) keeps the body whenever children are given, so other screens are unchanged. | check_fo3s5 m1/m5/m6 lines and the check_fo3s4 m3/m4 lines. |
| m2 | Not fixed. I agree it is minor. It now overlaps with Nit 1. | |

## Important
1. **Changing "Add my bookings to" can still leave a booking twice in the new calendar, or a ghost in the old one, when a sync job runs during the move.** *Bug class:* race, duplicate external write (the same harm as I3). *On this fix PR:* the root cause is only partly fixed.
   `choose()` commits the new booking calendar first (`connections.ts:216`). Only afterwards, outside any lock, does `takeEventsOff` read the event rows (`:235`), call the provider once per event, and reset each row without a condition (`:239`). A job that runs between the commit and the reset has already written into the new calendar. The reset then wipes that event's id, and the resync writes the event again.
   *Probe:* I used a scratch copy of the check, not committed. A reschedule's job is waiting, and it runs during the first `deleteEvent` call of `choose(primary → family)`. Result: that booking has `family:fake-event-28` and `family:fake-event-30`, two events, and the row knows only one. The other one is never deleted, not even on cancel. It carries the booker's name, and it blocks the slot if Family is ticked for busy times.
   *Same cause, other order:* a cancel job in that window deletes in the new calendar (where the event is not) and drops the row. `takeEventsOff` then never sees the event, and the copy in the old calendar stays.
   With a real provider the window is one call per future booking, so seconds for a busy host. Any public booking or change for that host during those seconds hits it.
   *Fix:* read the event ids (`id`, `externalEventId`) inside `choose()`'s transaction, before the change commits. Delete those ids from the old calendar whether or not the row still exists. Reset a row only while it still holds that id (`where: { id, externalEventId: <snapshot id> }`). *Test (failing first):* the probe above. A reschedule job runs in the middle of the move, and each booking ends with one event, in the new calendar, and none in the old one.

## Nit
1. **One stray return breaks a valid sign-in.** *Bug class:* one-use token spent by a failed attempt. The callback clears the sign-in cookie on every return, including one it refuses (`routes.ts:138`). My walk: start Connect in tab 1, start Connect in tab 2 (the cookie now holds tab 2's state), press Allow in tab 1 (refused, cookie cleared), press Allow in tab 2: "failed", and nothing is stored. The same happens after browser Back (breaker m2). It is safe, but confusing. *Fix:* clear the cookie only when it matched.

## Journey test (reviewer, the one score for this check): 9 / 10, pass
Walked: connect, Allow, banner, choices, a crafted banner word, the Disconnect dialog, two tabs. Plus `j_43` and `check_fo3s5` on fresh copies.
Scores: task completed 1 · next step obvious 1 · plain words 1 ("own calendar", "My calendar (Sample) (main)") · feedback and state 1 · correct data ½ (Important 1) · error recovery ½ (Nit 1 and m2: two tabs or Back both end in "did not work") · accessibility and screen sizes 1 (axe and widths lines in check_fo3s5) · speed 1 (Allow to banner 233 ms) · visual quality 1 (no empty band, no double "main") · trust and sources 1.
To raise it: fix Important 1, then Nit 1.

## Questions (left-out work, for the Lead's X-rows)
* m2 stays open: a second Allow after Back says "did not work" while the section shows Connected. The builder judges it minor, and I agree.
* Still from round 1: NotificationPort has no clear (P1), and the account address from mock #c1 belongs to FO-3s2.
* Not checked in this round: the graph (P-86) was not re-run, because no route or page was added. Also not checked: a real screen reader, and an intended user's unaided walk (D17 and D20 stay simulated only).

Reviewer: Block 4bd345b3c902d842817501f6613bda5c43b4a179
Verdict: Block 4bd345b3c902d842817501f6613bda5c43b4a179
