# Fresh review: FO-3s4 + FO-3s5 (own calendar: busy times, events, health; My account › Calendar)

Branch `claude/runtime-fo3s45` at `84bd819609f6bc141c8052b64773d9d8ca594887`, whole PR against `origin/main` (REVIEW.md §6, fresh reviewer: no earlier round on this PR). Paths are under `prototype/studio/`. This PR is **risky** (REVIEW.md §5): it adds an OAuth door and stores provider tokens. I formed my view before I read `review.md`, `review-r2.md` and the break reports. I compared with them afterwards (end of this file).

**3 Important, 2 Nit, 0 Pre-existing.** The design is sound. PF-12 firm walls hold: every read uses `firmScope`, the callback uses `withFirm`, and the health sweep uses its declared bypass. No provider call runs inside a transaction. Tokens are sealed and never logged or returned. Event text is the AG04-D12 text only. Every Done-when line has a test, and the tests pass. But one claimed race fix still leaves a booking in two calendars (I reproduced it), and the browser-binding cookie breaks on production's two tasks.

## Proof run (my own runs on this SHA)
* `check_fo3s4_calendar_sync.ts`: **63/63** (no server).
* Isolated copy `fr` on :4436, `PLATFORM_IDENTITY=local`, live AI off, stopped afterwards: `check_fo3s5_calendar_browser.ts` **23/23**, `journeys/j_43.ts` **16/16**.
* My own walk (headless Playwright):
  * 200 % zoom at 1024 px (512 CSS px wide), then 1024 px and 400 px: no sideways scroll.
  * Double-click on Connect, then Allow: Connected, 1 row. Axe on the connected state: no violation.
  * Replaying a used consent link gives "failed" and stores nothing.
  * Untick every calendar and save: `{}` stored.
  * Revoke, then reload: "Needs reconnecting". Reconnect: Connected again, the choices kept.
  * A second staff member sees only their own "Not connected".
  * Page load 166 ms. No console or page error.
* **Probe for I1** (a scratch copy of the check, deleted after; not committed): output under I1.

## Important
1. **A booking can still end up in two calendars when the person changes "Add my bookings to" while a sync job is running.** *Bug class:* stale read across an external call (check-then-act). *On a fix PR:* this is the symptom fix of review r2 I1; the root cause is still open.
   * The comment at `api/src/front-office/calendar/connections.ts:217-218` says "any later write (a job running meanwhile) is one to the new calendar". That holds only for a job that reads the connection *after* `choose()` commits.
   * A job that read the connection *before* the commit still writes to the old calendar (`api/src/front-office/calendar/sync.job.ts:65,69,96`). Its new event id is not in the snapshot `choose()` took (`connections.ts:221`), so `takeEventsOff` never deletes it.
   * The resync job then gets NOT_FOUND in the new calendar and writes the event again there (`sync.job.ts:98-100`). The copy in the old calendar is left behind. It carries the booker's name, and no later cancel deletes it.
   * *Probe:* I booked one booking (its job waiting), then ran `choose(primary → family)` inside that job's `upsertEvent`. Output: `events: ["primary:fake-event-41","family:fake-event-42"]`, row `{"externalEventId":"fake-event-42"}`.
   * The window is one provider call. Any booking or change for that host while they save the page hits it.
   * *Fix:* after a successful write, re-read the connection. If `bookingCalendarId` is no longer the `calendarId` the job wrote to, delete the id it just wrote from that calendar and leave the row PENDING for the resync. Or store the calendar id on `fo_calendar_event`, so every delete goes to the right calendar (that needs a migration).
   * *Test (failing first):* the probe above, as a check line: one event per booking, in the new calendar.
2. **The sign-in cookie is keyed by a random value made in each process, but production always runs 2 tasks.** *Bug class:* per-process secret in a multi-instance service.
   * `api/src/front-office/calendar/routes.ts:48`: `COOKIE_KEY = randomBytes(32)`.
   * `deploy/cdk/lib/service.ts:15,139`: `MIN_TASKS = 2`, and production may not run fewer.
   * The load balancer has no stickiness. So the `POST connect/:provider` and the provider's `GET callback` often land on different tasks. That sign-in then always says "did not work", and every deploy also ends the sign-ins in progress.
   * Today nothing goes wrong, because production binds no calendar (`adapter.ts:20`). The bug goes live as soon as FO-3s2 binds Google, and that PR does not touch `routes.ts`.
   * *Fix:* derive the key from a configured secret, for example an HMAC of the secret-box key ring (`platformConfig().secretBox`) with a fixed label, as `clientPlaneKey` does (`platform/client-identity/local.ts:13`). Use a random key on `local` only.
   * *Test:* two `MyCalendar` instances (two processes) with the same configured secret: a mark one makes, the other accepts. With no secret outside `local`, the server refuses to start.
3. **A health or busy result computed with the old tokens can overwrite a connection the person has just reconnected.** *Bug class:* lost update (stale write with no version guard).
   * `checkOne` reads the row, then calls `health` on the old tokens, with no time limit (`api/src/front-office/calendar/health.job.ts:62,71`). It then writes, keyed only by `id`, or by `id` plus `brokenNotifiedAt: null` (`:77,88`).
   * `connect()` clears `brokenNotifiedAt` and sets CONNECTED (`connections.ts:192`). So if a reconnect lands during that call, the fresh connection is set back to FAILED. The person who just reconnected sees "Needs reconnecting", and gets a second break email and home item (the `:88` path) for a break they have already fixed.
   * `setHealth` from a busy read or an event write has the same gap (`connections.ts:150`). The next 10-minute check repairs the status, but no busy times are read and no events are written until then.
   * *Fix:* add `tokenCredential: row.tokenCredential` (or `connectedAt: row.connectedAt`) to the `where` of those three updates.
   * *Test:* run `connect()` between `checkOne`'s read and its write (a hook on the port's `health`): the row stays CONNECTED and no email is sent.

## Nit
1. **"Events Expat Ready wrote itself are ignored" only works when a busy block exactly matches one booking's times.** *Bug class:* exact match on merged intervals. Google's free/busy answer merges back-to-back events into one block. So with two written back-to-back bookings, moving one of them a little into its own old time is still refused as busy (`connections.ts:101`). The fake never merges blocks, so no test sees this. *Fix:* subtract the host's own written booking ranges from each block, rather than matching the block exactly.
2. **The busy-calendar error is announced but not tied to the checkboxes.** *Bug class:* error not linked to its field (WCAG 3.3.1). The error line (`role="alert"`) sits in the fieldset (`web/src/modules/front-office/booking/my-calendar/my-calendar-page.tsx:109`), but the fieldset's `aria-describedby` names only the hint (`:99`), and no box gets `aria-invalid`. *Fix:* give the error an id and add it to the fieldset's `aria-describedby`.

## The builder's open decisions
* **Neutral 409 SLOT_TAKEN instead of "This time was just taken": I agree.** The public door has one refusal for every cause, so a visitor never learns that the host is busy in their own calendar. The public screen's words are FO-3w's ("This time was just booked."). The Lead should change the row's Done-when text to match.
* **Book anyway over a calendar busy time is kept in the audit line only: I agree.** AG-4-63 field 9 says the reasons are kept in the audit entry only. `overlapConfirmedByUserId` stays for OVERLAP, and the test checks this.
* **Callback at `/api/public/calendar/callback`: I agree.** No staff token travels with the provider's redirect. FO-3s2 must register exactly this redirect address.

## Questions (left-out work, for the Lead's X-rows)
* On 2 tasks, jobs N and N+1 for one booking can run at once, because `sync.job.ts` takes no lock per booking. Two inserts then rely on the adapter using `booking_id` as a stable event id. FO-3s2 should confirm this, or the job should take a lock per booking and host.
* `calendar.health` and the job's `upsertEvent`/`deleteEvent` have no `withLimit` (busy and list calls do). FO-3s2 should confirm that its HTTP calls time out, or the health sweep, which runs one connection after another, can hang.
* Earlier m2, accepted by round 2: after Back and a second Allow, the banner says "Not connected: the sign-in did not work" above a Connected section. I saw it too, and I do not raise it again.
* Disconnect leaves Expat Ready's events in the person's calendar (a choice; the requirement does not say). The busy cache is per process, so the other task may use old busy times for up to 60 s after a disconnect (within AG-4-41's 60 s).
* The "abandoned sign-in" test runs the Cancel path. A flow with no callback at all stores nothing by construction (`connect()` writes only in the callback).
* Not checked: the P-86 graph (it writes a tracked file, and I must not change git state), a real screen reader, and an intended user's unaided walk (D17 and D20 stay simulated only).

## Screen review (summary)
D1 requirement fit 4 (each Done-when line tested; I1) · D2 data integrity 3 (I1, I3) · D5 stability and recovery 4 (reload, double-click and replay safe) · D10 language 5 (the concept's words) · D11 feedback 4 · D13 accessibility 4 (axe clean, keyboard, 200 % zoom; Nit 2) · D15 speed 5 (166 ms) · D16 testability 4 (63 + 23 + 16; I1 window untested) · D3, D4, D6, D7, D18, D19: N/A or unchanged · D17, D20: simulated only. BIC-01 to BIC-20: N/A (a staff My account screen, not case-side, EXPERIENCE §6 scope).

## Journey test (reviewer, the one score for this check): 9 / 10, pass
Report: `journey-test-reviewer-2026-12-06.md`. Task 1 · next step 1 · plain words 1 · feedback and state ½ (m2's banner; I3 shows "Needs reconnecting" after a reconnect) · correct data ½ (I1) · error recovery 1 · accessibility and screen sizes 1 · speed 1 · visual quality 1 · trust 1.

## Compared with the earlier rounds (read after forming this view)
Round 2's Important (r2 I1) is fixed for jobs that start after `choose()` commits. My I1 is the remaining order: a job already holding the old connection, which round 2 did not probe. I2 is new in `84bd819` (the break r2 N1 fix). I3 and the two Nits are not in the earlier files.

Fresh reviewer: Changes 84bd819609f6bc141c8052b64773d9d8ca594887
