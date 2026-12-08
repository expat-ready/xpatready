# PL-18 HOME-TODAY: journey test, reviewer role, 8 Dec 2026

Head reviewed: 86505f96953705242f9a673eab1e8bfd8146c587 (PR #5909). Own isolated copy `pl18r` on :4441 (`AI_LIVE=off
PLATFORM_IDENTITY=local`), stopped and removed afterwards. Live AI off, US$0. Screenshots (not committed) in the reviewer's
scratchpad: Home at 1024, 1440, 200 % zoom; the Day view reached by keyboard.

## Journeys (persona · goal · expected)
1. Main: the Owner (Sample firm's representative, the sample type's only host) opens Home after sign-in · "what does today
   ask of me" · Needs you, Bookings today, My Tasks in that order, each with rows; a booking row opens the Calendar's Day view, Mine.
2. Keyboard only at 1024 px: Tab to the first booking, Enter → Day view, Mine, today, with that booking; Back → Home.
3. 200 % zoom (720 CSS px) and 400 px: nothing scrolls sideways; rows stack.
4. Empty: a colleague with nothing today → "No bookings today." and "Nothing due today or overdue.".
5. Cancelled: a booking of today, cancelled → not listed; the count is one lower.
6. Recovery: a second demo reset, then Load the finished story → no second booking or task.
7. Wrong role: a host without the Bookings menu (no `agent/booking:list`) sees their own booking on Home.
8. Across the boundary: Home → Calendar (Day, Mine) → Back.

## What held
* J1, J4, J5, J6: the builder's `check_pl18_home_today_browser.ts` rerun by me: **17/17, exit 0**; `check_pl18_home_today.ts`
  **17/17**. Order needs,bookings,tasks; counts equal the API (1 / 2 / 2); the cancelled id is not listed; second reset and
  story load add nothing (b=2, t=2).
* J1 by hand: "2 bookings today · Open the calendar", "22:15–22:45 Mei Zhang · Free consultation (Sample) · Video call",
  "23:45–00:15 Daniel Haddad · … · Phone call", "Times in America/Toronto."; My Tasks: overdue task first, then today's.
* J2: 50 Tab stops (the menu first; see Pre-existing) to the first row; Enter → `…/bookings/<id>?view=day&whose=mine&date=2026-12-07`; Back returns to Home.
* J3: no sideways scroll at 400 px and at 200 % zoom; axe 0 violations at 1440 and 375 (the check).
* Data: the seed's bookings and tasks are rows written by `Booking.staffCreate` and `Tasks.create` (audit lines present);
  IR-2c's board check is the builder's (16/16), not rerun by me.

## Findings (numbers as in review.md)
* **I1 (J7, Important):** `today-section.tsx:544` shows a host without the list key their booking as plain text, with no
  link, so "Attendance to record" can be read but not acted on from Home, although the Calendar opens "Your own bookings
  ... from their links" for exactly this person (`calendar-page.tsx:90-96`, Q4). My live attempt to book for such a host
  on my copy returned 500, because the setup I hand-made in the database was invalid. So this finding comes from reading
  the code, and no test covers this path.
* **I2:** the "Attendance to record" words (BR-6) have no test (concept §6 names "BR-6 words" in the Node test).
* Speed: LCP 0.41 s (1440) and 0.32 s (1024), good. CLS 0.27 (1440) and 0.45 (1024), above the 0.1 line. The shifts come from the
  frame's `main` (0.115) and from Firm ready / Needs you pushing the sections down (0.145). The new section moves with the
  rest but does not cause it (Pre-existing P2).
* Console: `GET /api/demo/status` 403 on Home for the Owner (demo chrome, Pre-existing P1).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: the three lists filled; row → Day view (check D2/D3, my walk) |
| Next step obvious | ½ | One link per row and "Open the calendar"; but a host without the list key gets no link (I1) |
| Plain words | 1 | "2 bookings today", "No bookings today.", "Nothing due today or overdue.", zone named |
| Feedback and state | 1 | Loading line, empty lines, a danger notice with "Try again" in code; hold draws nothing as My Tasks |
| Correct data | 1 | Counts equal the API; cancelled left out; seed idempotent over reset + story load |
| Error recovery | ½ | "Try again" not walked live; the seed stops writing tasks after a booking error (N2) |
| Accessibility and sizes | 1 | axe clean 1440/375; 400 px, 1024 px, 200 % with no sideways scroll; keyboard path works |
| Speed | ½ | LCP well inside 2.5 s; CLS 0.27/0.45 on Home (Pre-existing P2) |
| Visual quality | 1 | Same card, h2, tokens as Needs you and My Tasks; rows stack below `sm` |
| Trust and sources | 1 | Seed labelled Sample, written through product services; no AI on the page |
| **Total** | **8.5 / 10** | Pass (8+, no 0) |

To raise it, in value order: link the row for every host (I1); test BR-6 words (I2); reserve space for Home's late
sections (P2, frame/Firm ready owners).

## Not tested
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); "Ended" and "Attendance to record"
in a live browser (a past start cannot be booked; Node test only for Ended); a held firm (402) live; the load-failure notice live.
