# Review round 1: FO-3s4 + FO-3s5 (own calendar: busy times, events, health; My account › Calendar)

Branch `claude/runtime-fo3s45` at `8d2f99627f6d3d10631e72ffc37cb876f24f8a21`, against `origin/main`. Fresh reviewer; I did not build it. Treated as **risky** (REVIEW.md §5, an OAuth door and stored provider tokens): each Important is fixed, or resolved with a one-line reason, before Approve.

**3 Important, 3 Nit, 1 Pre-existing.** Verdict: Ship after fixes (Changes). The approach is sound. The firm walls (PF-12) hold, no outside call runs inside a transaction, tokens are sealed and opened per call, and event text is limited to AG04-D12 (the booking-event text rule). But three paths leave the host's own calendar wrong or the person not told. I reproduced all three with a probe on the check's own harness (scratch copy, not committed).

## Proof run (my own runs on this SHA)
* `check_fo3s4_calendar_sync.ts`: 39/39 (no server). On isolated copy `rv`, port 4436 (stopped and removed after): `check_fo3s5_calendar_browser.ts` 18/18, `journeys/j_43.ts` 16/16.
* Own walk (Playwright, headless): sign in as the host, My account › Calendar, Connect Google, Allow, tick, double-click Save (1 POST), revoke, reload, Reconnect, forged return, Disconnect. 0 console or page errors. Section opens in 151 ms. axe 0 violations at 400, 1024 and 1440 px and at 1024 px with 200 % zoom. No sideways scroll.

## Important
1. **A cancel or host change made while the connection is FAILED is never applied to the calendar.** `api/src/front-office/calendar/sync.job.ts:63` returns when no usable connection exists, and that drops the delete job for good. `resyncHost` (`sync.job.ts:49-54`) re-queues only active future bookings. Probe: book, revoke, health check, cancel, restore, reconnect: the cancelled booking's event is still in the calendar (1 event, 1 row). The host sees a meeting that no longer exists. This breaks AG-4-42 rule 3 (delete on cancel) and AG-4-43 rule 4. *Bug class:* lost delete, stale external state. *Fix:* `resyncHost` also queues every `fo_calendar_event` of this host whose booking is no longer wanted (cancelled, ended or moved to another host), so the job's delete branch runs. Add a failing test first: cancel while FAILED, reconnect, event deleted.
2. **The break notice is not reset when a FAILED connection recovers without a reconnect, so the next break tells no one.** In `api/src/front-office/calendar/health.job.ts:69-72`, a check that finds CONNECTED or DEGRADED after FAILED updates `status` but leaves `brokenNotifiedAt` set. Probe: revoke, check (email 1), restore, check (status CONNECTED, `brokenNotifiedAt` still set), revoke, check: no second email and no item. This breaks AG-16-16 rule 3 (a new break is a new email) and AG16-60 ("a duplicate beats a miss"). The page also shows "Connected" while the home item still says to reconnect. *Bug class:* stale once-only flag, missed alert. *Fix:* in that branch, when `h !== "FAILED"`, also write `brokenNotifiedAt: null`. Test: break, recover, break gives 2 emails.
3. **Changing "Add my bookings to" duplicates every future booking's event.** The event row does not record which calendar it went to. `choose()` resyncs (`connections.ts:215`), `upsertEvent` in the new calendar gets NOT_FOUND, and the job writes afresh (`sync.job.ts:95-97`) without deleting the copy in the old calendar. The delete branch also deletes in the current calendar only (`sync.job.ts:75-76`), so a later cancel leaves the old copy too. Probe: after primary → family, the booking's events are `['primary','family']`. *Bug class:* duplicate external write. *Fix (no migration):* `choose()` passes the old `bookingCalendarId`, and a move step deletes each WRITTEN event from the old calendar and clears `externalEventId` before the resync. Test: change the calendar, one event, in the new calendar.

## Nit
1. The Done-when line "a fake that throws on `busy` still offers Expat Ready's slots" is proved only with a stall, that is a timeout (`tests/check_fo3s4_calendar_sync.ts:133-141`). Add a throwing `busy` case (PROVIDER_ERROR or REVOKED). It takes the same catch path, but the line names a throw. *Class:* test proves a neighbour.
2. `health.job.ts:67` turns every thrown error into FAILED (`catch { h = "FAILED" }`), so a network blip in `health()` sends the break email. Map it with `healthAfter(e, row.status)` and keep FAILED for a seal that no longer opens. *Class:* over-broad catch.
3. The page shows "My calendar (main, Sample) (main)" because the Sample name in `calendar/adapter.ts:23` already says "main" and the page adds " (main)" (`my-calendar-page.tsx:105,113`). Rename the Sample calendar.

## Pre-existing
1. `ports/notifications.ts:64-67`: NotificationPort has no clear, so the "calendar disconnected" item cannot clear on reconnect (AG-4-43 test "the item clears", AG-16-16 rule 4). Not caused here. It needs a row (see Questions).

## Deliberate decisions (judged)
* **Public refusal reuses 409 SLOT_TAKEN ("That time is not available any more…")**: I agree. It is one answer that says nothing about the host's calendar, and it is the one 409 code AG-4-26 rule 7 sets. The Lead should align the Done-when wording in BACKLOG ("just taken").
* **Book-anyway over a calendar busy time is kept on the booking's audit line, with no column**: I agree. `overlapConfirmedByUserId` exists only to exempt a booking from the database's no-overlap rule, and calendar busy times never reach that rule. `check_fo3s4:131-132` proves the audit line is written and the column stays empty.
* **Callback at `/api/public/calendar/callback`**: I agree. A bearer token cannot travel with the provider's redirect. But the signed state is then the only binding, which leaves a login-CSRF risk: a victim who completes an attacker's consent link attaches the victim's calendar to the attacker's account. The Google adapter (FO-3s2) should bind the state to the starting browser, for example with a short-lived HttpOnly nonce cookie set by `connect/:provider`. The fake's states are sequential (`fake-state-n`), which is acceptable on local only.

## Checked and holding
* **Firm walls (PF-12):** `firmScope` is on every query. The callback stores as the state's firm (`routes.ts:90`, `withFirm`). The health job lists through its declared bypass (`health.bypass.ts`) and then checks each connection inside `withFirm` (`health.job.ts:45-55`). Tests: `check_fo3s4:226-230` and the `check_fo3s5` W line (another firm's staff and the Owner get 404 or 422, and the host's row is untouched).
* **No outside call in a transaction:** the fresh busy read runs before `$transaction` (`service.ts:591,633`). `slotsFor` reads only when `db === this.db` (`service.ts:839`). `connect` lists calendars before its transaction (`connections.ts:175`). The break email is dispatched after commit (`health.job.ts:89`).
* **Tokens (SecretBoxPort):** sealed per firm, person and purpose. Opened only inside each call's `try`. Refreshed tokens are sealed again (`connections.ts:71-78`). No token appears in a log or audit line (`check_fo3s4:266`). The CHECK constraint admits only sealed values.
* **Event privacy:** CalendarEventInput has no field for phone, answers or notes. Title is "<type> — <name>" with control characters stripped (`service.ts` eventText). Tests: `check_fo3s4:188-190`, `j_43` C2.
* **Done-when, FO-3s5:** connect, tick two calendars, slot gone (j_43 C1). Disconnect, slot back (j_43 C3). Staff B and the Owner get 404 (W). An abandoned flow stores nothing (J-C3). FAILED shows "Needs reconnecting" and Reconnect works (J-C4). Keyboard, axe, 375/1024/1440 (K1 and the widths lines). All proven.
* **Done-when, FO-3s4:** proven except Nit 1. Reconnect is proven only for active bookings (Important 1).

## D1–D20 (1–5)
D1 4: all rules mapped except Important 1-3 · D2 3: stale and duplicate external events · D3 5: uses existing ports (JobPort, MailPort, NotificationPort, SecretBoxPort), no new technology · D4 4: busy re-read and override are right; the once-flag is stale (Important 2) · D5 3: recovery paths (Important 1, 2) · D6 4: audit line on each change · D7 N/A: no AI · D8 5: My account › Calendar, crumb, menu · D9 4 · D10 5: concept words exact (§5) · D11 4: notices, pills, toasts · D12 4: Nit 3, and no account email beside "Connected" (mock #c1) · D13 5: axe 0, keyboard, 200 % · D14 5: PlatformFrame, team controls · D15 5 · D16 4 · D17 simulated only · D18 4: Sample labelled · D19 4: connect, block, write, fall back, end to end on the fake · D20 simulated only.
**BIC-01–BIC-20:** N/A (a staff settings screen, outside the case-screen scope of `EXPERIENCE.md` §6). **Retrofit mapping:** recorded in `api/src/front-office/MODULE.rows/FO-3s4.md`, `FO-3s5.md` and `web/src/MODULE.rows/FO-3s5.md`.

## Journey test (reviewer, the one score for this check): 8.5 / 10, pass
Journeys walked: host connects, ticks and saves; abandoned sign-in; forged return; provider refuses, then Needs reconnecting, then Reconnect with choices kept; Disconnect with Escape, Keep and confirm; Owner and other firm by URL and body; public booking at a busy time (409) and a free time (event written).
Scores: task completed 1 · next step obvious 1 · plain words 1 · feedback and state 1 · correct data ½ (Important 1, 3) · error recovery ½ (Important 2) · accessibility and screen sizes 1 · speed 1 (open 151 ms, to consent 68 ms) · visual quality ½ (Nit 3, account email missing from the mock) · trust and sources 1 ("Only the times are read", Sample labelled).
To raise it: fix Important 1-3, then Nit 3. I folded this into the review because the brief said to write only this file.

## Questions (left-out work, for the Lead's X-rows)
* Clearing the home item on reconnect needs a clear on NotificationPort (Pre-existing 1).
* Mock #c1 shows the account address ("Connected (client.f@…)"). CalendarPort returns no account identity, so this belongs to FO-3s2 or a row.
* Google's freeBusy merges adjacent blocks, so the exact-times match that ignores Expat Ready's own events (`connections.ts:98,105-116`) misses an event that touches another busy block. Harmless for new bookings, but it may block moving that booking into its own neighbouring time. FO-3s2 should confirm.
* The graph (G3) lists `POST me/calendar/connect/:provider` and `GET public/calendar/callback` as untested. This is a false positive of the static parser: `check_fo3s5` calls both (the Microsoft 404, the forged return), and so does `j_43` (the cancel return).
* Not checked: a real screen reader, an intended user's unaided walk (D17, D20), the home item's link opened from a live 10-minute run.

Reviewer: Changes 8d2f99627f6d3d10631e72ffc37cb876f24f8a21
Verdict: Changes 8d2f99627f6d3d10631e72ffc37cb876f24f8a21
