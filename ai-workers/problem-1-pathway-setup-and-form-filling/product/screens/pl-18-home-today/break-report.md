# PL-18 HOME-TODAY: break report (PR #5909, head 86505f96953705242f9a673eab1e8bfd8146c587, 8 Dec)

Breaker: an independent session that did not build this. Scope: the concept's "What exists / this row" table and BR-1..BR-8
(Bookings today section, My Tasks empty line, the demo seed). Isolated copy `pl18k` on :4442 (AI_LIVE=off,
PLATFORM_IDENTITY=local), stopped after; never :4400. US$0, no model call. Paths are under `prototype/studio/`.

**Caveat:** the shared checkout had uncommitted builder edits while I tested (review I1/I2/N2: the seed's try/catch,
rows always links, "Open My Tasks"). The API ran head's code (started before those edits; the seed's abort below is
head's behaviour). The web pages may have included the edits. No finding below touches the edited lines except F3,
which is fixed in the working tree but not in the head commit.

## Verdict: Approve (0 Blocker, 0 Major, 6 Minor)

## Findings
**F1 (Minor): the window misses tonight's bookings when the browser's zone is west of the office's, just after office midnight.**
`web/src/modules/platform/home/today-section.tsx:18-20` builds the feed window from the *browser's* date and never
asks again once the office zone is known. The Calendar uses `zoneSeen` instead (`calendar-page.tsx:57`). Repro: office
America/Toronto; the Owner's bookings on 8 Dec at 09:00 and 19:30 Toronto; Playwright `timezoneId` America/Vancouver,
clock 2026-12-08T05:30Z (00:30 Toronto, 21:30 Vancouver 7 Dec). Expected "2 bookings today", the same as the Calendar's Day
view. Actual: Home shows "1 booking today" and the 19:30 booking is missing (Pacific/Honolulu gives the same). The
Calendar's Day view at the same moment shows both. Toronto, Kolkata and Kiritimati browsers show 2. Affected: bookings
from (24 h − office UTC offset) office time onward, for a few hours each night, for an office west of UTC. Fix idea:
ask ±2 days, or key the query on the office date once known.

**F2 (Minor): the list does not move to the new day while Home stays open.** `today`, `now` and the window are computed
only on render (`today-section.tsx:18,23-24`); nothing re-renders at midnight. A focus refetch that returns the same
data does not re-render either. Repro: clock 23:58 Toronto, open Home (10 rows); run the clock 5 min and fire focus.
Expected "No bookings today." (8 Dec). Actual: still "10 bookings today", all from 7 Dec. In the same way, a row whose
end passes while Home is open does not turn "Ended" until something re-renders. A tab left open overnight is common.

**F3 (Minor; fixed in the working tree, not in 86505f9): one refused seed booking stops the rest of the seed.**
`api/src/demo-bookings.ts:77`: `staffCreate` throws on OVERLAP or CALENDAR_BUSY, which are not accepted, so the second
booking and both tasks are never tried. Repro: book Mei Zhang for user-R at the second seed slot (next quarter + 150
min), then reset. Log: `demo_bookings_failed` 409 from `Booking.place`. Daniel Haddad is not booked (no row). It is
logged and the reset still answers 201, so not a Blocker. The uncommitted N2 change wraps each write; it needs committing.

**F4 (Minor): the seed books for a held firm.** `hostContext` (`demo-bookings.ts:52`) refuses DELETED and SECURITY_LOCK
but not PAYMENT_HOLD. Repro: set sample-firm to PAYMENT_HOLD and reset. A SCHEDULED booking is written, with its person
and host mail jobs, while every staff call gets 402 and Home draws no Bookings or Tasks section. The seed writes what
the firm's own staff could not.

**F5 (Minor): seeded tasks drift and are never refreshed.** Tasks are written once per firm (requestKey,
`demo-bookings.ts:82`), and the reset never deletes `plat_task`. From the next day on, "Check the study permit document
list…" is overdue, not due today. Once both tasks are marked Done or cancelled, the seed never writes them again, and
My Tasks shows its empty line. Bookings, by contrast, are written per office day: each new day's reset adds two more,
and earlier ones pile up as past SCHEDULED bookings with "Attendance to record" on the Calendar. Repro: reset on day
1, then read `plat_task` and `fo_booking` after a reset on day 2. Q2 ("rely on the reset to refresh") holds for
bookings only.

**F6 (Minor, copy): one page, two names for the same zone.** Bookings today says "Times in America/Toronto." (home
`zoneName`, `home/contract.ts:34`). My Tasks just below says "Times in Toronto time." (`tasks/contract.ts:73`).
STANDARDS §3.3 asks for one word, defined once. Seen at 375/1024/1440.

Observation (follows BR-4, so not a defect): with more than 8 rows, the 8 shown are the earliest. In the evening they
can all be "Ended" while the next upcoming booking sits behind "Showing 8 of 10." (clock 23:50 Toronto, 10 bookings:
the 8 shown were all Ended). Worth a Lead look: show upcoming bookings first, or keep the next one in view.

## What held
* Other staff cannot see the Owner's bookings. `view=mine` for user-O and user-T returns 0 items while user-R has 12.
  user-O's Home shows "No bookings today." and "Nothing due today or overdue.", with no rows.
* Cap: 10 today gives 8 rows, "10 bookings today", and "Showing 8 of 10. Times in America/Toronto." Tomorrow's bookings
  (09:00 and 19:30 on 8 Dec) are not counted on 7 Dec. The count matches the Calendar's Day view, Mine (7 shown + "+2
  more" + "+1 more" = 10).
* Cancelled bookings are hidden. A cancelled seed booking is rebooked by the next reset; a booking still SCHEDULED is not.
* "Ended" shows as words (and muted text) at 23:50.
* A load failure (500 from the feed) shows "Could not load today's bookings." with "Try again", which recovers.
* A held firm (402) draws neither Bookings nor My Tasks, with no page error.
* Idempotency: 3 resets in a row leave 2 bookings and 2 tasks. Of 3 resets sent at once, 2 get 409 and 1 gets 201, with
  no duplicates. IR-2c's board (prospect stages and stage moves P-00001..5) is byte-identical before and after.
* Seed with the Owner DEACTIVATED, or with the consultation type inactive: nothing is written, one info line explains
  why, and the reset still answers 201.
* Late in the day: a start that would fall on tomorrow is skipped (at 21:15 Toronto, one booking was written, not two).
* Row link: Enter on a focused row opens `/front-office/bookings/<id>?view=day&whose=mine&date=<office date>` with that
  booking open. Back returns to Home with the same count.
* Keyboard: Tab reaches "Open the calendar", then each row link in order, each with a visible 2 px outline.
* axe (WCAG 2.2 A/AA, main) finds 0 violations at 1440, 1024, 375 and 200 % zoom (512 CSS px at scale 2), with no
  sideways scroll. At 375 px the time sits above the person line.
* Node test `tests/check_pl18_home_today.ts`: 17/17 pass.
* No "Release 1 screens" text on Home.

Not tried: a booking with no person in the browser (only the Node test covers "No name"); a custom role without the
list key (every Sample role holds `agent/booking:list`).
