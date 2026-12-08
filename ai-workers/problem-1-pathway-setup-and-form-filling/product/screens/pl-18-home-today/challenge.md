# PL-18 HOME-TODAY — fresh challenge of concept r1 (8 Dec)

Challenger: an independent session that did not draft the concept. Read: concept.md, pf-18h-home/concept.md, STANDARDS §3/§7,
EXPERIENCE §2/§4/§7, and the code named below on branch claude/screens-pl18-home-today. Paths are under `prototype/studio/`.

## Verdict
**Build after these changes.** The screen part is small and sound: one section, existing feed, no new endpoint. The proof
(the row's "Done when": three lists with data on the finished-story firm) is not: who is signed in is undefined, the
deadline-reminder seed has no product door that can be called at load time as written, and "today" seeding breaks late in the day.

## Objections
**M1 (Major, Needed for the proof) — the "signed-in demo staff member" does not exist.** Fact (high): /home has no fixed
person; the sign-in card's local stand-in takes any firm key + email (`web/src/modules/platform/frame.tsx` SignInCard,
`/platform/session/local`). The Sample firm has three staff (`samples/firms.json`; roles from `api/src/platform/seed-sample-firms.ts`):
user-R Owner + Case Manager (`representative@sample-firm.example.com`), user-O Case Officer (`user-o@sample-firm.example.com`),
user-T. The only booking type is hosted by user-R alone (`api/src/front-office/booking-seed.ts` SAMPLE_TYPE.hostActorId), and
the finished-story case's officer is user-O (`api/src/finished-story.ts:111`). Breaks: a seed "as the signed-in member" has no target;
a browser check signed in as user-O sees no bookings. Fix: name **user-R (Owner, representative of record, the type's host)**
as the Home person in the concept, the seed and the browser check, and say it in the demo how-to line.

**M2 (Major, Needed for the proof) — a deadline reminder cannot be "written through the product's services" at load time as Q1 says.**
Fact (high): MY_DEADLINES rows are written only by `api/src/case-deadlines/reminders.ts` (CASE_STAGE_DEADLINE, CASE_MILESTONE_DEADLINE),
as jobs run at 09:00 firm zone on days due−7/−2/0 (`plan.ts` REMINDER_OFFSETS, REMINDER_TIME); stage deadlines remind only on cited
routes; recipients are the case's OFFICER and LEAD_REPRESENTATIVE matched by `platform_staff.actor_id`. Each job is skipped
unless today's state plans that exact key (`remindStep`: `want.key !== key || s.today > want.day`). Calling `NotificationPort.notify`
directly would be a notice no deadline caused (the faked state finished-story.ts forbids, P-33). Fix: the seed records one
government step on the finished-story case due on an open day that makes one reminder offset fall today (through the
milestone route the case officer uses), then runs `runMilestoneReminder` for that planned job key (the same handler the job runner
calls). Recipient user-R must be the case's lead representative (check at build). If that cannot be done honestly, say so and let
"Needs you" show its empty state rather than fake one (question 1).

**M3 (Major, Needed for the proof) — "load time + 1 h / + 3 h" is not always today, and an ended booking cannot be seeded.**
Fact (high): `staffCreate` refuses a start not in the future (`api/src/front-office/booking/service.ts:436`); bookings inside notice,
outside hours or on a closed day return 409 WARNINGS and need "Book anyway" (`service.ts:911`, `WARNING_WORDS`). Breaks: a load after
21:00 office time puts both bookings tomorrow → "Bookings today" empty and the Done-when check fails; a weekend load gets CLOSED_DAY.
BR-3's "Ended" state can never appear from the seed, so it is proved only in the Node test. Fix: seed start = max(now + 15 min, …)
clamped to before 23:30 office time, else skip with the reason logged; book anyway with the warnings recorded (the booking then shows
"outside hours", which is truthful); state that "Ended" is Node-tested only. Q2's "rely on PL-2's reset" is right, but the browser
check must seed its own booking on its isolated copy rather than rerun the multi-minute finished story.

**M4 (Major, Needed for the proof) — the row link opens the Team view, so "numbers agree" fails.** Fact (high): the Calendar defaults
to `whose=team` for anyone with `agent/booking:list` (`calendar-page.tsx`: `sp.get("whose") === "mine" || !lists ? "mine" : "team"`),
and every Sample role holds that key (migration `20261114015002_pf3_platform_tables`, lines 561-565). BR-5's "Day view on today with
that booking open" and the BIC check "count equals the Day view's for mine" both need `whose=mine`. Fix: row address
`/front-office/bookings/<id>?view=day&date=<office date>&whose=mine` (the address does support one booking open on a day:
`useParams().id` + kept search); "Open the calendar" likewise with `whose=mine`.

**M5 (Major, Needed for the proof) — BR-2 cannot be done as written: the zone comes only with the answer.** Fact (high): the feed takes
`from`/`to` as instants and returns `officeTimeZone` in the answer (`api/src/front-office/booking/feed.ts` list); view=mine needs no key,
window ≤ 62 days, from < to. The Calendar solves this by asking a day either side in UTC and filtering by `dayOf(startsAt, zone)`.
Fix: ask `[UTC today − 1 day, UTC today + 2 days)`, then keep items whose `dayOf(startsAt, officeTimeZone)` is `dayOf(now, officeTimeZone)`
(the Calendar's rule, so counts match); put this in `home/today-bookings.ts` and test it for Asia/Kolkata and America/Toronto across midnight.

**m1 (Minor) — copy diverges from the Calendar.** "No name yet" vs the Calendar's `personOf` → "No name". Reuse `personOf` and `MODE_WORDS`
(contract.ts) so one booking reads the same in both places (STANDARDS §3.3 defined once).
**m2 (Minor) — import path.** `useFeed` lives in `calendar-page.tsx`; importing it pulls the whole Calendar into Home. Move the hook to
`calendar/contract.ts`-adjacent code or call `staffApi` + `Feed.parse` in the section; share the query key shape.
**m3 (Minor) — "Open the calendar" for a custom role without the list key** lands on the Calendar's "You do not have permission" notice
(`calendar-page.tsx` `!lists`). Show the link only with `LIST_KEY`; the row link still works (the booking opens by its link, Q4).
**m4 (Minor) — Home's parts are not "stable".** BR-8 says Bookings always shows so the parts are stable, but My Tasks hides when empty
(`tasks/home-section.tsx`: `if (!d.total) return null`). Not a defect; drop the "stable" reason or note the difference.
**m5 (Minor) — "Release 1 screens" rewording.** The words remain only in code comments (`frame.tsx:13,76`, `release-one-menu.ts:1-2`)
and `MODULE.rows/DEMO-LINK.md`; none render. A page-text browser check proves FD-8; rewording comments is optional, not scope.

## What is sound
* Reusing the feed: view=mine is own-host only, no key (`feed.ts`), server answers `attendanceDue`, so no rule moves to the browser.
* CANCELLED/EXPIRED filter and order by start match the Calendar; attendance stays on the Calendar (no new action on Home).
* Hold (402) and load-failure states follow My Tasks and Needs you; same card, h2, single column; 375 px stacking.
* Needs you and My Tasks unchanged; "Release 1 screens" box already gone (BK-384), verified by grep: no rendered text.
* Raising the cross-lane seed (demo.ts is runtime's) instead of editing it silently.

## Back-end plan (element → record → API → rule → test)
* Bookings today → `fo_booking` (host = me) → `GET /api/front-office/bookings/feed?view=mine&from&to` (existing) → office-day filter,
  not CANCELLED/EXPIRED, by start, cap 8 → Node `check_pl18_home_today.ts` (window, filter pass/fail, cap, words), browser row count.
* Row link → none → Calendar address `…/bookings/<id>?view=day&date&whose=mine` → Day view shows the same count → browser check.
* Seed bookings (Sample) → `fo_booking` via `Booking.staffCreate` as user-R, type `sample-free-consultation`, an IR-2c person,
  warnings booked anyway → idempotent by a fixed request key → runtime-side seed check.
* Seed tasks (Sample) → `plat_task` via `TasksService.create` as user-R, one due yesterday, one due today → `GET /api/platform/tasks/home`.
* Seed reminder (Sample) → government step via its route + `runMilestoneReminder` (planned key) → `plat_notification` MY_DEADLINES
  → `GET /api/platform/me/needs-you` → check one unread item for user-R.

## Questions for the founder
1. If an honest deadline reminder cannot be produced at load time (M2), should Home's "Needs you" show its empty state in the demo?
   **Recommended: yes**, empty and truthful beats a notice no deadline caused. Alternative: a direct notice, labelled Sample.
2. Home's person in the demo is the Owner, user-R (Recommended), or the case officer user-O (who hosts no bookings today).

## Lead response
Lead 60, 8 Dec: M1-M5 folded into concept r2 by the lane; Q1 seed in this PR (new samples/demo-bookings.json + one line in demo.ts), Q2 honest empty lines on all three lists, Q3 the row's order. Approved to build.

## Agreement

## Build discoveries
