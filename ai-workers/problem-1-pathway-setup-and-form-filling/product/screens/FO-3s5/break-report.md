# FO-3s4 / FO-3s5 break report — calendar busy times, event sync, My account > Calendar

Branch `claude/runtime-fo3s45` at `8d2f99627f6d3d10631e72ffc37cb876f24f8a21`. My own copy `isolated.sh brk 4437` (PLATFORM_IDENTITY=local, live AI off, US$0), stopped afterwards. API through curl with local sign-in tokens; screen through Playwright (Chromium) at 1440, 1024, 375 and 720x450 at 2x scale (200 % zoom). Paths below are under `prototype/studio/`. People: user-R (host of the type), user-T (second representative), user-O (Owner), user-S (sample-solo, a different firm).
Scope: the BACKLOG rows FO-3s4 and FO-3s5, plus concept `screens/fo-3-booking` §5 and J-C1..4. No code changed, git state not touched.

## Findings

**M1 — Major. The sign-in state is not tied to the browser that started it (OAuth login CSRF).**
Steps: (1) As user-R, `POST /api/front-office/me/calendar/connect/google` returns `…/fake-calendar/consent?state=fake-state-1`. Leave the flow unfinished. (2) With no session at all, `curl -X POST '/api/public/fake-calendar/consent/allow?state=fake-state-1'`, then follow the 303 to `/api/public/calendar/callback?code=…&state=fake-state-1`.
Expected: only the browser or session that started the flow can finish it. Actual: R's row became CONNECTED (primary ticked, booking calendar primary) with no action by R. The callback checks only the state, and nothing ties the state to the browser that started the flow: `api/src/front-office/calendar/routes.ts:82-95`, `ports/calendar.port.ts:38` (`CalendarAuthState` = firm and staff only).
The same hole works with a real provider. A colleague who opens someone else's consent link and clicks Allow stores their own Google account under the other person. That person's bookings, with booker names, are then written into the colleague's calendar, and the colleague's calendar names show on the other person's screen.
On the stand-in it is worse, because the states are a guessable counter (`fake-state-<n>`) and an unfinished state never expires (`ports/fakes/calendar.fake.ts:54-64`). That part is local-only.
Fix direction (not done here): put a one-time value in an HttpOnly cookie when the flow starts, and check it in the callback.

**M2 — Major. The 60-second busy cache (FO-3s4 (1)) never hits for the default public slots page.** So every page load calls the provider for every host.
Steps: (1) R ticks `family`. (2) Add a busy time on the stand-in, then within a second call `GET /api/public/firms/sample-firm/book/sample-free-consultation/slots`: the new block shows at once. (3) Call the same URL with a fixed range (`?from=2026-12-08T00:00:00.000Z&to=2026-12-09T00:00:00.000Z`) before and after adding a 9:00-12:00 busy time on Dec 8. The fixed range stays stale, which is expected for a 60-second cache. The default URL shows the block straight away.
Cause: the cache key includes `from` and `to` to the millisecond (`api/src/front-office/calendar/connections.ts:119`), and the default page uses `from = now` (`api/src/front-office/booking/service.ts:320`). The key also takes `from`/`to` straight from the public request.
Effect: anyone without a sign-in can make the server call Google once per request per host, which burns quota. And while a provider is slow (DEGRADED stays "usable"), every public slots load waits for the full 3-second limit (`BUSY_TIME_LIMIT_MS`). That blows the 2.5 s Largest Contentful Paint budget (page-load speed; STANDARDS §9) on the public booking page.

**M3 — Major. Changing "Add my bookings to" leaves the old events behind. A cancelled booking then stays as a ghost in the person's calendar.**
Steps: (1) R connected, booking calendar `primary`. A public booking on Dec 8 at 15:00 Toronto and a staff booking at 10:30 are written: the stand-in's `/calendar` shows them in "My calendar". (2) Save with `{"busyCalendarIds":["family"],"bookingCalendarId":"family"}`. Both events are written again to Family, and both stay in My calendar, so each booking now shows twice. (3) As user-O, cancel the 10:30 booking. The Family copy is deleted, but the My calendar copy stays for good.
Expected: a booking appears once, and a cancel or move removes it everywhere Expat Ready wrote it.
Cause: `api/src/front-office/calendar/sync.job.ts:83-85, 95-97` re-points the event row to the new calendar and forgets the old event id. Also, with "Do not add my bookings" (null), a later cancel deletes only the row and never the event (`sync.job.ts:75`).
With a real provider, the ghost is a real event. If that calendar is ticked for busy times, it also blocks the slot, because the booking's own-event exclusion goes when its row goes.

**M4 — Major. A ticked calendar that leaves the account blocks Save for good, and nothing on the screen offers a way out.**
Steps: (1) user-T is connected. Simulate a calendar removed at the provider: `busy_calendar_ids = {primary,gone-cal}` (by SQL, because the stand-in cannot remove a calendar). (2) On My account > Calendar, press Save: "Choose calendars from your list. Nothing was saved." (3) Untick every visible box and Save again: same refusal.
The page keeps sending the hidden id. `status()` returns the stored ids without filtering them (`connections.ts:163-164`), and `choose()` refuses any id not on the list (`connections.ts:206`). Only Disconnect followed by Connect clears it. This is common with real Google shared calendars, which come and go.

**m1 — Minor. A crafted `?calendar=` value crashes the page.** Open `/account/calendar?calendar=__proto__`: "This page could not be shown" (React error #31), and it stays broken on reload. With `?calendar=constructor` or `?calendar=toString`, an empty notice with a Dismiss button appears. `WORDS.back[back]` reads inherited object members: `web/src/modules/front-office/booking/my-calendar/my-calendar-page.tsx:70`.

**m2 — Minor. After Back, the page contradicts itself.** Connect, Allow, land on "Your calendar is connected.", press browser Back (the consent page shows again), press Allow. The banner says "Not connected: the sign-in did not work. Please try again.", while the section below shows Google · Connected. The same happens with two tabs finishing at once: 3 parallel callbacks for user-T ended with one row (correct) but "failed" in the other tabs (the unique-constraint error is caught as failure, `routes.ts:92-93`).

**m3 — Minor (from reading the code). A health check that sees the provider answer again sets the status back to CONNECTED.** It does this without the reconnect resync and without clearing `brokenNotifiedAt` (`api/src/front-office/calendar/health.job.ts:172-175`). So bookings made while FAILED are never written, and the next break sends no email and no home item. Reproduce on the stand-in: Refuse, wait one check, Answer again, wait one check, Refuse, wait one check.

**m4 — Minor (from reading the code). A reconnect keeps the old booking calendar without checking that it can still be written to** (`connections.ts:183`). Writes then fail on every booking.

**m5 — Minor. Copy.** The staff warning says "Busy on Representative (Sample)'s calendar", but the concept's string is "Busy on <host>'s own calendar" (`api/src/front-office/booking/service.ts:915`). The Disconnect dialog has an empty bordered body band between the description and the buttons (`my-calendar-page.tsx:125-128`, `{null}` child), visible at every width.

**m6 — Minor (stand-in page only, local). The busy form accepts impossible values.** `date=2026-02-31` is stored as Mar 3. `from=25:00&to=99:99` is stored as a block from Dec 10 01:00 to Dec 13 04:39 (`api/src/front-office/calendar/fake-calendar-page.ts:121-124`). This could mislead a tester.

## What held
* **Own connection only.** A body, query or path naming another person gets 422 (strict schema) or 404 (`DELETE /me/calendar/<R's id>`). The Owner's and user-S's `DELETE` and `GET` touched only their own (empty) rows, and R stayed connected. No token gives 401.
* **Odd provider names.** `connect/__proto__`, `connect/constructor` and `connect/toString` give 404. `microsoft` is hidden (404), with no button.
* **Callback.** A replayed code or state, an unknown state, `error=access_denied`, array parameters and an empty `error=` all store nothing. The redirect always goes to the fixed `/account/calendar?calendar=…`, and an added `redirect=https://evil.example` is ignored: no open redirect. Cache-Control is no-store and Referrer-Policy is no-referrer. Cancel stores nothing (J-C3).
* **Choosing calendars.** A calendar not on the list, the read-only "holidays" as booking calendar, an unknown id, `__proto__`, a 5,000-character id, and `<img onerror>` are all refused. Duplicate ticks are de-duplicated.
* **Busy times and fallback.** A busy time on a ticked calendar removes exactly the overlapping slots (gaps included). An unticked one does not. A read-only calendar ticked for busy times blocks.
* **Booking writes.** A public booking into a busy slot gets 409 SLOT_TAKEN. A staff booking gets the CALENDAR_BUSY warning, then 201 with `bookAnyway`.
* **Revoked calendar.** Public slots fall back to Expat Ready's hours. The screen shows "Needs reconnecting", and Save is refused with a reason. Reconnect while still refused gives "failed"; after Answer again it connects.
* **Event text.** "Free consultation (Sample) — <name> Booker" only: no email, no phone. A `<script>` name is escaped on the stand-in. A `"><script>` calendar id on the busy form is escaped.
* **No leaks or crashes.** No token, code or state appears in `api.log`, and there were no 5xx in 1,204 log lines.
* **Concurrency.** 6 parallel DELETEs and 6 parallel Saves all returned 200, with one row and one event per calendar per booking. A double-click on Connect sent 1 request.
* **Stand-in gating.** It is registered only when `PLATFORM_ENVIRONMENT=local`. The start fails if it is registered elsewhere (`fake-calendar-page.ts:23-25`, `features/front-office-calendar.ts:56,67`), and every request checks again. `deploy-smoke.sh` refuses `local` on deployed stages.
* **Keyboard.** Connect, Allow, tick with Space, Save, and Disconnect then Esc all work, and focus returns to Disconnect.
* **Layout.** At 375, 1024 and 200 % there is no horizontal overflow, and the dialog fits.

Verdict: Changes 8d2f99627f6d3d10631e72ffc37cb876f24f8a21
