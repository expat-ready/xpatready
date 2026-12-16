# PL-18 HOME-TODAY — concept r2 (screens lane, 8 Dec; r1 challenged in challenge.md: 0 Blocker, 5 Major, 5 Minor)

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
| "Release 1 screens" box | already gone: BK-384 (P-926) moved it to the left menu's "Work" group; `grep` of web/src finds the words only in two code comments | a browser text check that proves it (FD-8's remove part); code comments left as they are (frame.tsx is IR-1 #5863's until it merges, Lead 60, 8 Dec; the row's check is the page text, not the source) |
| Data on the finished-story firm | the load/reset (demo.ts, demo-front-office.ts IR-2c) seeds no booking, no task and no deadline reminder for the signed-in staff member | **seed needed** — see Q1 (runtime's files) |

## 3. Business rules (new section only)
* BR-1 Mine only: `view=mine` (I am the host; AG-4-67 rule 2), no key needed; a person without bookings sees the empty line. The demo's Home person is the Sample firm's Owner, user-R, the only host of the Sample booking type (challenge M1).
* BR-2 Today = today's date in my office zone. As the Calendar does (M5): ask the feed for yesterday to tomorrow in UTC, then keep bookings whose start falls on today's office date (`dayOf(startsAt, officeTimeZone)`); times shown in that zone, named once under the list.
* BR-3 CANCELLED and EXPIRED are not shown (the Calendar's own filter, calendar-page.tsx:78); a booking that has ended today stays, its time in muted text with "Ended".
* BR-4 Order by start time; at most 8 rows, then "Showing 8 of N · Open the calendar".
* BR-5 Each row: "09:30–10:00 · <person name or the Calendar's own 'No name'> · <booking type> · <mode words (MODE_WORDS)>"; the row opens the Calendar's Day view on today with that booking open and `whose=mine` (M4: else list-key holders land on Team and the counts differ).
* BR-6 `attendanceDue` shows "Attendance to record" as words (never colour alone); the answer itself stays on the Calendar (no new action on Home).
* BR-7 A held firm (402 PAYMENT_HOLD): nothing drawn (as My Tasks). A load failure: one danger notice with "Try again".
* BR-8 Empty: "No bookings today." — the section always shows, so a person learns where bookings appear. "Open the calendar" (with `whose=mine`) only for a person who has the Bookings menu (challenge minor).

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
* **Q1 Seed (cross-area; r2 after M1-M3).** The three lists are empty on the finished-story firm today. Recommended: this PR adds a small new
  runtime-side step `api/src/demo-home-today.ts` + `samples/demo-home-today.json` (Sample), called once from the finished-story
  load after IR-2c's step (one line in `demo.ts`), writing through the product's own services as the signed-in demo staff member:
  for user-R: 2 bookings starting later today in the office zone ("Book anyway" for short notice or out of hours; a load late in the
  evening books what still fits today, and the browser check books its own row so it never depends on the clock; "Ended" is
  proved in the Node test only, since past starts are refused, M3), 2 tasks through the task service (one overdue, one due today),
  and a Needs you reminder only the honest way (M2): record a government step on the finished-story case whose reminder day is
  today and run that planned reminder job (`case-deadlines/reminders.ts`); never a notice written directly. If that cannot be
  done honestly at load time, Needs you shows its empty state and the Done when reads "two lists with data" (founder question). Touches a runtime file (`demo.ts`) and overlaps #5864 (IR-2b, demo seed) and PL-2 (reset): needs
  your baton or a split (runtime adds the seed as its own row; this row then waits).
* **Q2 "Today" drifts.** Seeded bookings are today only on the day of the load. Recommended: seed relative to load time and
  rely on PL-2's reset (nightly / one command) to refresh; the browser check loads the story itself.
* **Q3 Order.** Recommended: Needs you · Bookings today · My Tasks (the row's order). Alternative: bookings first (time-bound).

## Lead answers (Lead 60, 8 Dec, in the lane's box) — approved to build (P-223 (4))
* Q1 yes, in this PR: a NEW seed file `samples/demo-bookings.json` plus one line in `demo.ts`. Not `samples/sample-cases.json`
  or `firms.json` (IR-2b #5864) nor `demo-front-office.ts` (PL-2 #5873).
* Q2: all three lists always show; a list with nothing in it shows its honest empty line ("No bookings today"), never made-up
  items. So My Tasks gets an empty line on Home instead of hiding (amends PF-29f p4's "not drawn when nothing is due").
* Q3 yes: Needs you / Bookings today / My Tasks.

## Touch list (Lead 60, 8 Dec)
Touches only `web/src/modules/platform/home/` (home-page.tsx, a new today-bookings.ts and section), new tests, and, if Q1 is yes,
a new `api/src/demo-home-today.ts`, its sample file and one line in `demo.ts`. Never App.tsx, frame.tsx, sign-in.tsx or `/`
(IR-1 #5863, IR-12 #5855); a need there is asked first as a "Question for the tech lead" PR comment.

## Definition of ready
Acceptance tests named (§6); row text above; open: Q1 (baton or split, and the Needs you fallback), Q2, Q3; fresh challenge done (challenge.md), Majors folded in above.
