# PL-18 HOME-TODAY — concept r1 (screens lane, 8 Dec)

Row (BACKLOG.md, third track): "A real Home: cases that need me, bookings today, overdue tasks; the 'Release 1 screens'
box gone (audit fix 7; FD-8 remove part)". Done when: browser check on the finished-story firm shows the three lists
with data; no "Release 1 screens" text. Status: **draft, waiting on the fresh challenge and the tech lead (P-223 (4)); no board.**

## 1. Job and journey
A firm staff member opens Home after sign-in and sees, on one screen, what today asks of them: cases that need them,
their bookings today, and tasks due today or overdue. Persona: case officer / representative (firm staff). Builds on PF-18h
(screens/pf-18h-home, R1.74) and PF-29f p4.

## 2. What exists on main (8dcbd81389) and what is new
| Part | On main | This row |
|---|---|---|
| "Cases that need me" | `NeedsYouSection` (PF-18h): my unread deadline reminders on cases, `GET /api/platform/me/needs-you` | kept as is ("Needs you"); no new code |
| "Overdue tasks" | `MyTasksSection` (PF-29f p4): mine, due by end of today or overdue, `GET /api/platform/tasks/home`; hidden when none | kept as is |
| "Bookings today" | none on Home; the Calendar (FO-3st1) reads `GET /api/front-office/bookings/feed?view=mine&from&to` | **new section** `TodayBookingsSection`, reading the same feed (no new endpoint) |
| "Release 1 screens" box | already gone: BK-384 (P-926) moved it to the left menu's "Work" group; `grep` of web/src finds the words only in two code comments | a browser text check that proves it (FD-8's remove part); the two comments reworded so a scan finds nothing |
| Data on the finished-story firm | the load/reset (demo.ts, demo-front-office.ts IR-2c) seeds no booking, no task and no deadline reminder for the signed-in staff member | **seed needed** — see Q1 (runtime's files) |

## 3. Business rules (new section only)
* BR-1 Mine only: `view=mine` (I am the host; AG-4-67 rule 2), no key needed; a person without bookings sees the empty line.
* BR-2 Today = 00:00 to 24:00 of today in my office zone (the feed's `officeTimeZone`, the calendar's `dayOf`); times shown in that zone, named once under the list (as Needs you does).
* BR-3 CANCELLED and EXPIRED are not shown (the Calendar's own filter, calendar-page.tsx:78); a booking that has ended today stays, its time in muted text with "Ended".
* BR-4 Order by start time; at most 8 rows, then "Showing 8 of N · Open the calendar".
* BR-5 Each row: "09:30–10:00 · <person name or 'No name yet'> · <booking type> · <mode words (MODE_WORDS)>"; the row opens the Calendar's Day view on today with that booking open (the address the Calendar already keeps; checked at build).
* BR-6 `attendanceDue` shows "Attendance to record" as words (never colour alone); the answer itself stays on the Calendar (no new action on Home).
* BR-7 A held firm (402 PAYMENT_HOLD): nothing drawn (as My Tasks). A load failure: one danger notice with "Try again".
* BR-8 Empty: "No bookings today." with "Open the calendar" — the section always shows (unlike My Tasks), so Home's three parts are stable.

## 4. Layout
Home's single column (max-w-3xl), sections in the row's order: Firm ready (IR-4, unchanged) · Needs you · **Bookings today** ·
My Tasks. Same card as the other sections (rounded-xl, border, surface-raised), h2 "Bookings today", count in words
("2 bookings today"). Brand tokens only; no new component. 375 px: rows stack (time line above the person line).

## 4b/4c. Best in class
Clio's and Calendly's "today" views: time first, who, what; one click to the booking. We match that; we beat a plain
calendar widget by putting it next to deadlines and tasks with counts that match the Calendar's Day view (same feed,
same filter). BIC checks: numbers agree (the count equals the Day view's for mine); one clear next step per row; nothing typed.

## 5. Copy
Heading "Bookings today" · count "1 booking today" / "N bookings today" · empty "No bookings today." · "Open the calendar" ·
"Attendance to record" · "Ended" · load failure "Could not load today's bookings." · footer "Times in <zone>."

## 6. Contract and tests
* No new endpoint; `Feed` from `front-office/booking/calendar/contract.ts` reused. Pure helpers (today's window, row words, filter) in `home/today-bookings.ts`, zod only, so a Node test reads them.
* `tests/check_pl18_home_today.ts` (Node): BR-2 window in Asia/Kolkata and America/Toronto, BR-3 filter (pass: SCHEDULED shown; fail: CANCELLED hidden), BR-4 cap words, BR-5 words with and without a person, BR-6 words.
* `tests/check_pl18_home_today_browser.ts` (Playwright, isolated copy, finished-story load): Home shows Needs you ≥ 1 item, Bookings today ≥ 1 row, My Tasks ≥ 1 row; page text has no "Release 1 screens"; a row opens the Calendar with the booking; axe 0 serious/critical at 1440 and 375.
* Mutation: drop the CANCELLED filter → the Node test fails; remove the section → the browser check fails.

## 6b. Capability or scaffolding
Bookings today: capability (real feed, real rule). The seed rows (Q1): Sample demo data, written through the product's own
services, labelled Sample; needed for the proof (the row's Done when).

## 7. Questions for the tech lead (recommendation first)
* **Q1 Seed (cross-area).** The three lists are empty on the finished-story firm today. Recommended: this PR adds a small new
  runtime-side step `api/src/demo-home-today.ts` + `samples/demo-home-today.json` (Sample), called once from the finished-story
  load after IR-2c's step (one line in `demo.ts`), writing through the product's own services as the signed-in demo staff member:
  2 bookings today (one at load time + 1 h, one + 3 h, office zone), 2 tasks (one overdue, one due today), 1 deadline reminder
  on the finished-story case. Touches a runtime file (`demo.ts`) and overlaps #5864 (IR-2b, demo seed) and PL-2 (reset): needs
  your baton or a split (runtime adds the seed as its own row; this row then waits).
* **Q2 "Today" drifts.** Seeded bookings are today only on the day of the load. Recommended: seed relative to load time and
  rely on PL-2's reset (nightly / one command) to refresh; the browser check loads the story itself.
* **Q3 Order.** Recommended: Needs you · Bookings today · My Tasks (the row's order). Alternative: bookings first (time-bound).

## Definition of ready
Acceptance tests named (§6); row text above; open: Q1 (baton or split), Q2, Q3; fresh challenge pending.
