Shared contract changed: `ports/notifications.ts` gains one kind, `calendar-disconnected` (group FIRM_AND_CONNECTIONS), and one item kind, `calendar-connection` (appended only). No migration: FO-3s1's tables are used as they are.

**What and why.** R1.43 (a staff member's own calendar keeps the booking page honest), rows FO-3s4 and FO-3s5, exactly as their BACKLOG rows, on CalendarPort's fake (FO-3s1 on main). Lead 32's brief, 6 Dec. Google's real adapter is FO-3s2 (#4985): no file overlaps, and this PR does not depend on it. Wiring that adapter into `calendar/adapter.ts` is a few lines once it merges. Outlook is R1.43-later (P-916): its button is hidden and its connect route is the one not-found.

**Change.** All paths below are under `prototype/studio/`.
* FO-3s4 (1), busy times block slots: `api/src/front-office/calendar/connections.ts` `busyFor` reads the host's ticked calendars (times only).
  * A 60 s cache per host and range; a 3 s limit.
  * A failure or timeout gives no blocks, so slots fall back to the Expat Ready hours, and the connection is marked (TIMEOUT → DEGRADED, REVOKED → FAILED).
  * Events Expat Ready wrote itself are ignored.
  * `booking/slots.ts` merges those blocks into each host's busy list.
  * In `booking/service.ts`, create and move read busy times fresh before their transaction; no external call is made inside one (AG-4-26 rule 8). The public door refuses with the existing 409 SLOT_TAKEN and saves nothing. Staff get the warning `CALENDAR_BUSY` ("Busy on <name>'s calendar"), and Book anyway is kept in the booking's audit line.
* FO-3s4 (2), bookings written to the calendar: `calendar/sync.job.ts`.
  * After each commit, one JobPort job per host touched, keyed `calendar:<booking>:<host>:<sequence>`; a reconnect's re-write adds `:r<ms>`.
  * A job runs only for the current SEQUENCE, so 20 moves leave one event. It upserts or deletes, and on NOT_FOUND inserts afresh once.
  * It never touches the booking row. A failure is FAILED with the attempts counted, then a throw so PF-14's runner retries.
  * The event text is AG04-D12's only: "<type> — <booker>", the booker's zone, the meeting link and the staff-only Open in Expat Ready link.
* FO-3s4 (3)-(4), broken connections: `calendar/health.job.ts` runs every 10 min across firms, on the declared bypass `calendar/health.bypass.ts` (PF-12: listing, then `withFirm` per firm).
  * A new FAILED tells the person once, in one transaction: a notification "Your calendar needs reconnecting" with the item linked to /account/calendar, an audit line, and one email through `mailIn`.
  * While FAILED there are no reads and no writes.
  * A deactivated person's connection is dropped (tokens deleted).
  * Reconnecting re-writes every future booking.
* FO-3s5, My account › Calendar: `web/src/modules/front-office/booking/my-calendar/`, every staff member, concept FO-3sc's words.
  * The API is `calendar/routes.ts`: `GET|POST|DELETE /api/front-office/me/calendar` and `POST me/calendar/connect/:provider`, all AnyStaff on the caller's own connection only. No route takes a person's id; strict bodies and queries.
  * The provider's return is `GET /api/public/calendar/callback` (OpenRead; the adapter's signed state names firm and person; 303 to a fixed path).
  * On a local copy `calendar/adapter.ts` binds the fake (three Sample calendars, one of them read-only). Its stand-in sign-in and test calendar page are `calendar/fake-calendar-page.ts`, `/api/public/fake-calendar/*`: local only, asserted at start like fake-pay-page.ts.
  * The feature is `api/src/features/front-office-calendar.ts`; the account entry is "Calendar".

**Done when** (each with its test):
1. j_43 walks the three clauses on the fake, twice on fresh copies: `tests/journeys/j_43.ts` gave 16/16 (exit 0) on two fresh copies, j43 :4433 and j43b :4434.
   * C1: a busy time on an unticked calendar keeps the slot; once that calendar is ticked on screen, exactly that slot goes, and the public door refuses it with 409, saving nothing.
   * C2: a public booking appears in the main calendar as "Free consultation (Sample) — Sample Booker…", with no email or phone, and its row is WRITTEN.
   * C3: Disconnect, confirmed on screen, deletes the tokens; the slot is back, and a later booking is not written.
2. FO-3s4's Done-when lines, each with a pass and a fail, on the fake: `tests/check_fo3s4_calendar_sync.ts` 70/70 (exit 0), with every review round's fixes (FO-3s4 Done-when lines, plus each review finding's fail test).
   * Exact slots removed; the 60 s cache.
   * A block appearing between the read and the booking: public 409, nothing saved; staff warned, Book anyway allowed, the override in the audit line.
   * A throwing or stalled `busy` still offers the hours.
   * 20 reschedules → one event with the last SEQUENCE; a cancel deletes it; a throwing upsert → the booking is kept, the event FAILED, attempts 1-3, then WRITTEN.
   * Revoked → one email and one item, none on the next check, no calls while FAILED; on reconnect the 3 future bookings are written and the past one is not.
   * No phone, email or note in any event body (a planted phone is caught).
   * Firm A's job never reads firm B's connection.
3. FO-3s5's Done-when lines: `tests/check_fo3s5_calendar_browser.ts` 23/23 (exit 0).
   * Keyboard only: connect, Allow, tick with Space, save with Enter, Reconnect, the Disconnect dialog (Escape and Keep return the focus).
   * J-C3: a cancelled sign-in stores nothing. J-C4: FAILED → Needs reconnecting, the slots still offered, Reconnect keeps the choices.
   * Walls: another firm's staff and the Owner on DELETE reach only their own connection; a path naming the host is 404; a body or query naming one is 422.
   * A forged state → "did not work" and nothing stored; Microsoft → 404.
   * axe-core on every state and the dialog; 375, 1024 and 1440 px with no sideways scroll.
4. pr-suites and ci green: the related suites, run here by their usage lines, are listed under Checks. The full ci runs on the PR.
5. Gate line staged: `Fresh reviewer: Approve 163e7a88e6…` and `Reviewer: Approve 163e7a88e6…` in `qa/reviews/claude-runtime-fo3s45.pr-comments.md` (Comment 4). My own Opus reviewer approved the code head after its rounds (below); later commits are records only.

stop after 3 tries on the same failure, then ask the tech lead.

**Mutation** (each reverted, then the check is green again): each run on check_fo3s4_calendar_sync, each reverted, then 70/70 again.
* The calendar's blocks not merged into the slots: 4 FAIL.
* The current-SEQUENCE guard removed: 1 FAIL (20 moves make 21 writes, not 2).
* Expat Ready's own events no longer ignored: 1 FAIL.
* Review round 1's three fixes reverted: 8 FAIL (I1, I2, I3, N2).
* Break round 1's server fixes reverted: 5 FAIL (M2, M4, m3, m4).
* Two mutations survive, both equivalent:
  * The health check's early "already told" return removed. The transaction's own `brokenNotifiedAt: null` condition still sends one email.
  * The sync job's "no usable connection" return removed. The job then throws before any calendar call, so the test still sees no call.

**Checks.** Related suites by their usage lines (`run-suites.sh --only`, 18 suites) at 8d2f99627f: all PASS.
* check_fo3s4 39/39, check_fo3s5 18/18.
* check_fo3_booking 133, check_fo3sa_any_time 39, check_fo3pa_public_answers 45, check_fo3sr_routes 29, check_fo3a2_feed 26, check_fo3m_answers 14, check_fo3s1_calendar_schema 55.
* check_fo3st1_calendar_browser 32/32, check_pf12_walls 110.
* check_pf18a 72, check_pf18n 34, check_pf18s browser 40/40.
* check_pf1_module_routes 28/28, check_pf6a_frame_browser 52/52, check_b171 14/14, check_bk21 23/23.

`--changed` selects every suite (a shared contract). After round 1, check_fo3s4 60/60, check_fo3s5 23/23 and j_43 16/16 twice were re-run on fresh copies; the PR's full ci runs the rest. The shared Dialog change (`children` optional; no empty body) is covered by ci's browser suites. typecheck.mjs: PASS (15 known, 0 new). eslint on the changed files: clean. graph.mjs --check: G1 0, G2 0, G4 0, G5 0. count-any: 413 at base, 413 now. migration-slots: 0 new migrations. module-cards: the rows `api/src/front-office/MODULE.rows/FO-3s4.md`, `FO-3s5.md` and `web/src/MODULE.rows/FO-3s5.md`; the tree's other FAIL lines are other rows' files, already on main. Walk at 1440 px: j_43 and the browser check, both at 1440 (exit 0). Screenshots stay on the copy under `product/screens/J-43/` and `product/screens/FO-3s5/`.

**Explainer.** A firm's staff member can now connect their own calendar under My account › Calendar: tick the calendars to check for busy times, and pick where bookings go. A time they are busy is never offered on the public booking page. Each booking is added to their calendar, without the client's contact details. If the calendar stops answering, the page keeps offering their Expat Ready hours. If the connection is refused, they are told once and asked to reconnect. Disconnect deletes the connection. On a test copy a stand-in calendar is used, so no real account is needed.

**Plan.** (1) Duplicate check. (2) FO-3s4's server parts with their check. (3) FO-3s5's routes, screen and local binding. (4) j_43 and the browser check. (5) Module rows, qa/built. (6) Suites, walk, mutation. (7) Reviewer and breaker on the exact head, fixes. (8) Gate line staged, pushed; the qa PR opener opens the PR.

Duplicate check: searched BACKLOG.md and the done rows, the open PRs (only #4985, FO-3s2, the Google adapter, with no file in common), `main`'s code (no `calendar_sync`, `me/calendar` or `CalendarConnections`) and qa/BUGS.md: none.

Docs read: none (no new library API; Nest controllers, zod, Prisma and Playwright as already used here).

Not mine: Google's adapter and its test-mode proof (FO-3s2, #4985); Outlook (R1.43-later, P-916).

**Review rounds** (my own Opus reviewer and breaker, REVIEW.md §6):
* **Reviewer round 1** on 8d2f99627f: Changes, with I1-I3, N1-N3 and P1. All fixed in 1c062a72fe, each with a fail test:
  * I1: a cancel or host change made during a break is applied on reconnect.
  * I2: a recovery clears the break mark, so the next break is told again.
  * I3: a new booking calendar takes the events off the old one.
  * N1: a throwing busy is tested. N2: network errors are not breaks. N3: the Sample calendar's name.
  * P1 (the notification port cannot clear an item) is pre-existing; see Questions.
* **Breaker round 1:** Changes, with M1-M4 and m1-m6. Fixed in 1c062a72fe:
  * M1: the sign-in is tied to the starting browser by a cookie.
  * M2: the busy cache works for ranges starting now.
  * M3: as I3.
  * M4: unlisted ticks are hidden.
  * m1, m3, m4, m5 and m6 are fixed. m2 (a banner after browser Back and Allow again) is left: minor, and it says "did not work" while nothing wrong was stored.
* **Reviewer round 2** on 4bd345b3c9: Block, with one Important, a race in the I3 fix, plus Nit 1 (a refused return spent the cookie). Both fixed in 84bd819609. The events are read in choose()'s transaction and a row is reset only while it holds the same id; the cookie is cleared only by its own return.
* **Breaker round 2** on 4bd345b3c9: Approve, with three Minor findings. All fixed in 84bd819609:
  * the cookie holds an HMAC of the state, not the state;
  * the cookie is cleared only on a match;
  * the test page refuses years before 2000.
* **Fresh reviewer round 1** (a new count after the limit, no Lead line needed, §6) on 84bd819609: Changes, with I1-I3 and two Nits. Fixed in 163e7a88e6, each with a fail test:
  * I1: a job that read the old booking calendar takes its event off again.
  * I2: the cookie key comes from the key ring, the same in every task (production runs 2).
  * I3: health and busy status writes need the tokens they read.
  * Nit 2: the error is linked to its checkboxes.
* **Fresh reviewer round 2** on 163e7a88e6: Approve, with 0 Important and 2 Nits left for a follow-up row (Comment 6). Commits after 163e7a88e6 change records only.

**Questions**
* Question for the tech lead: wording of the public refusal. The row says "This time was just taken". The public door already answers every taken time with the neutral 409 SLOT_TAKEN, "That time is not available any more. Please choose another time.", and I kept that so the booker learns nothing about the host's calendar (FO-3pa's one answer). Recommendation: keep it. Changing it is a one-line change in the booking door.
* Question for the tech lead: where the override is kept. The row says "the override is recorded on the booking". I record Book anyway over a calendar busy time in the booking's audit line (`bookedAnyway` plus `CALENDAR_BUSY`), as FO-3sa does for its warnings, with no new column and no migration. Recommendation: keep it. A column needs a migration slot and a follow-up row.
* Question for the tech lead: the callback path. The row puts it under `me/calendar`, but the provider's redirect carries no staff token, so it is public at `/api/public/calendar/callback`: OpenRead, with the signed state naming the person, a fixed 303 target and no-store. Recommendation: keep it public; FO-3s2's adapter must register this URL.
* Question for the tech lead (for FO-3s2): two items for the adapter's PR.
  * Google's free/busy merges back-to-back events into one block, so "events Expat Ready wrote itself are ignored" (an exact-times match) can miss them there. Recommendation: FO-3s2 reads busy times per event, or this match learns the merged case with a Google test.
  * `health`, `upsertEvent` and `deleteEvent` need time limits in the adapter; only busy and the calendar list are limited here.
* Question for the tech lead (X-row, pre-existing): NotificationPort cannot clear an item, so the "Your calendar needs reconnecting" item stays after a reconnect (AG-4-43 asks for it to clear). Recommendation: a small PF-18n row adds `clear(tx, recipient, item)`.
* Question for the tech lead: Disconnect leaves the events Expat Ready already wrote in the person's calendar; the requirement does not say. Recommendation: keep them, because the person's own calendar is theirs.
* Question for the tech lead: `Completes: R1.43` is not claimed here. It waits on FO-3s2 (#4985), the real adapter and Google's test-mode proof. Recommendation: the R1.43 J-row is closed by the PR that wires FO-3s2's adapter into `calendar/adapter.ts` and walks j_43 on Google test mode.

On the demo: My account gains Calendar. On the demo (local) the fake calendar and its stand-in pages are bound; nothing reaches a real provider. Cost: US$0 (live AI off, no paid service).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQKRY1T6V3qEoqjPCL
