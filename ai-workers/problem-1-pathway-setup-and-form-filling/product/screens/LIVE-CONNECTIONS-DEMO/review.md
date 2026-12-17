# LIVE-CONNECTIONS-DEMO step 2 (Google Meet): review round 1

Branch `claude/sharp-mccarthy-houb56`, head `1fc514224dba3aafc03c644894e118262fbadea2`, against origin/main `5aebbcb22b`. The PR-body edit after it is
uncommitted in this copy, so I read it but did not review it as a commit. This is a runtime change. No web file changed, so it is not a screen.
Rules: root `REVIEW.md` (round 1, full review). Not a risky PR (REVIEW.md §5): no money, permissions, sign-in, schema, migration or CI change.

**3 Important, 1 Nit, 1 Pre-existing**

## What I ran
| Command | Result |
|---|---|
| `tests/check_live_connections.ts` on the head | 15 passed, 0 failed |
| Same test copied onto origin/main 5aebbcb22b (scratch worktree) | 10 passed, **5 failed** (LC3 Meet offered, LC4 Meet asked, link saved, manage page, reschedule): the claim "fails on main" holds |
| Mutation: `meet: false` put back in `sync.job.ts:97` on the head | 11 passed, **4 failed** (LC4 ×4): the mutation claim holds |
| `tests/check_fo3v_video.ts` | 33 passed, 0 failed |
| `tests/check_fo3s4_calendar_sync.ts` | 70 passed, 0 failed |
| Probe R1 (scratch copy of the test, not committed): after the LC4 booking, host H saves My meeting link and chooses MY_LINK, then the client reschedules (same host) | event's Meet **removed** at Google (`conferenceData: null`), but `fo_booking_video` still holds the Meet link (provider GOOGLE_MEET) |
| Probe R2: a new Meet booking; the client cancels while the job's Google POST is out | booking CANCELLED, `fo_booking_video` row with the Meet link and `voidedAt: null` |

Checked and fine: every new query is firm-scoped (`hasMeet` and both new `setVideo` reads use `firmScope`. The job's upsert uses the `firmId_bookingId` compound key, as `setVideo` already did at service.ts:1099). The one extra indexed read that `linkFor` now makes inside the booking transaction is fine. `linkFor` has only two callers, `setVideo` and the sync job. `tests/journeys/j_90.ts` and `check_fo6_door.ts` define their own unrelated `linkFor`. The Prisma `NOT { provider, externalMeetingId }` with a null `externalMeetingId` deletes MY_LINK rows as intended. A GOOGLE_MEET row with a null id would be kept (SQL NULL), but no writer makes one. A host whose saved choice is MY_LINK keeps it (LC5, fo3v 33/33). A host with Google and no saved choice now gets Meet, and the PR body says so under "What could break".

## Findings

**1. Important: the job's write of the Meet link is not checked against the booking again (bug class: stale read / race, A622).**
`api/src/front-office/calendar/sync.job.ts:65` checks `b.sequence === p.sequence` once, before the Google call. `:118-121` then upserts `fo_booking_video` after the network round trip, with `voidedAt: null`, without reading the booking again.
- **Cancel while the write is out:** the cancel voids the link (service.ts:690, FO-3v rule 9: a cancel voids the link). The job then recreates or un-voids it. Probe R2 shows a CANCELLED booking with a live `fo_booking_video` row.
- **Host change while the write is out:** suppose host A's job is in flight when the move hands the booking to host B, and `setVideo` writes B's MY_LINK (or deletes it so B's own Meet can follow). A's job then overwrites the row with A's Meet. A's next job deletes A's event (`want` false), so the client's manage page and reminders carry a dead link. B's job does not repair it: with `meet` false the job never touches the row.

Unlike the event row, which the newer job rewrites, nothing corrects this row later.
Fix: write the link in a transaction that locks the booking (`this.lock`-style `FOR UPDATE`, or a conditional write) and only if `sequence === p.sequence`, `status` is ACTIVE and `staffId === p.hostStaffId`. Add a failing test for each race: a cancel and a host change injected in the stand-in's POST, as probe R2 does.

**2. Important: whether to ask for Meet comes from the host's current settings, not from the link the booking has (bug class: two sources of truth / stale data).**
`sync.job.ts:93` sets `meet` from `linkFor(...)` now. `setVideo` runs only at booking and at a host change (service.ts:607, 656, 956), not on a same-host reschedule. If the host changes their video choice after the booking:
- **Meet → MY_LINK:** the next reschedule sends `meet: false`. The adapter then removes the Meet from the event (`google.adapter.ts:156-159`, `conferenceData: null`), but the booking keeps the Meet link (probe R1). The reschedule email, the manage page and the reminders give the client a link that Google has removed.
- **MY_LINK → CALENDAR:** the next reschedule asks for a Meet and overwrites the MY_LINK row the client was already sent. The link changes without the client being told.

The PR's claim "a reschedule keeps the same Meet" holds only while the host's settings do not change (LC4 does not change them).
Fix: decide `meet` from the booking. Ask for Meet when the booking's row is a GOOGLE_MEET for this event, or when the booking has no row and the host's source is CALENDAR. Keep the row and the event's conference in step otherwise. Add a test case for each direction.

**3. Important: a Meet booking that never gets its link is now silent (bug class: missing failure path, a regression of AG-4-29 rule 7).**
`booking/service.ts:1089-1097` returns without `VIDEO_LINK_NEEDED`. `sync.job.ts:118` saves nothing when Google's answer has no `join_url` (Meet turned off for the Workspace account, which the code comment expects). Nothing is saved either when the write fails or the connection goes REVOKED or FAILED (`failed()`), and no one is told. On main, the same host (Google connected, no link of their own) got the "video link needed" home item. Now the client is told "Your join link will follow." and the link may never come.
Fix: when `meet` is true and the job ends without a join link (no `join_url`, or a final failure), notify the host `VIDEO_LINK_NEEDED` for the booking, as `setVideo` does today. Add a test with the stand-in answering without `hangoutLink`.

**4. Nit: test names (bug class: misleading test name).**
`tests/check_live_connections.ts:403, 411`: the LC5 cases are named "fail" but they assert passing behaviour (no Meet for Phone or MY_LINK). The REVIEW.md §1 pass/fail pairs read better as "LC5 pass: …".

**5. Pre-existing: the event row has the same unchecked write (bug class: stale read).**
`sync.job.ts:114` (`state: WRITTEN`, `sequence: b.sequence`) is written after the Google call without checking the sequence again. The newer job corrects it, so it is harmless today. It is the same pattern as finding 1, and a later row should fix both together.

## Questions (left-out work, REVIEW.md §1)
- The PR body already raises the client email "Your join link" sent when Google answers. It needs an X-row.
- Disconnecting Google (or a host's deactivation) leaves existing bookings' Meet links in place. Is that intended? It is not tested here.

## Journey score
Not run: the change touches no screen and no web file (the caller scoped it as a runtime review). The only on-screen effect is in My account › Video: `calendarAvailable` and the CALENDAR source now appear. That screen's words already exist (`web/.../video/contract.ts`). The desk's staging walk in "Done when" is the human check.

Reviewer: Changes 1fc514224dba3aafc03c644894e118262fbadea2

**Verdict: Block.** Fix findings 1, 2 and 3, each with a failing test first, then ask for round 2 (diff only).

---

# Round 2 (diff only: `git diff 1fc514224d 7b9fc6546c`, REVIEW.md §6)

Head `7b9fc6546ce48fd2b4b71a64779fc2392c7fe0b3`. I read only that diff (sync.job.ts, booking/service.ts, check_live_connections.ts, the PR body and the row file). Still not a risky PR (REVIEW.md §5).

**2 Important, 0 Nit, 0 Pre-existing** (I3 still open in part; finding 6 is new and sits in the diff)

## What I ran
| Command | Result |
|---|---|
| `tests/check_live_connections.ts` on the head | 21 passed, 0 failed |
| Same test file run on 1fc514224d (scratch worktree) | 17 passed, **4 failed** (LC6 cancel, LC7 ×2, LC8): the builder's claim holds |
| `tests/check_fo3v_video.ts` / `tests/check_fo3s4_calendar_sync.ts` on the head | 33/0 and 70/0 |
| Mutation: `sync.job.ts:138` reduced to `if (!cur \|\| !ACTIVE.includes(cur.status)) return;` (no SEQUENCE check, no host check) | **21 passed, 0 failed**: no shipped test sees it |
| Probe P1 (scratch copy, not committed): while Google answers, the booking is handed from H to H2 (H2 made a host of the type; the database raises SEQUENCE on a host change) | head: no Meet saved for the old host (pass). With the mutation above: the old host's Meet is saved on H2's booking (**fail**). The fix works, but only this probe proves it |

## Round-1 findings
* **I1 (stale write of the Meet link): fixed at the root, under-tested (see 6).** `sync.job.ts:135-140` locks the booking (`FOR UPDATE`, firm-scoped), reads it again and writes only for the same SEQUENCE, active status and host. Firm walls: the job runs inside `withFirm` (platform-jobs.ts:84), and an interactive `$transaction` keeps the firm of the context that opened it (firm-scope.ts:53-54). That is the same shape as `booking/service.ts:1004-1009 lock`, and it is not an array batch (M2). A cancel or a move waits on the lock or makes the job decline. The host check is redundant: the database raises SEQUENCE on any host change (probe P1). It is harmless.
* **I2 (meet from the host's current settings): fixed at the root.** `sync.job.ts:72-73` decides from the booking's own non-voided row. LC7 tests both directions and fails on 1fc514224d. On a host change, the case you asked me to check: `setVideo` (unchanged, service.ts:1093-1096) looks up the new host's event row for this booking. There is none after a hand-over, so the `NOT { GOOGLE_MEET, externalMeetingId: "" }` delete removes the old host's Meet row. The new host's job then finds no row and asks `linkFor`: CALENDAR gives a new Meet, MY_LINK gives the upserted row, no source deletes and notifies. With A→B→A before A's delete job runs, A's row was already removed at A→B, so A's job asks for a Meet again on A's own event. I found no path where the job keeps asking Google for the old host's Meet.
* **I3 (a Meet that never comes is silent): fixed in part, still open (Important).** Covered: unusable connection (`:83`), REVOKED (`:89`), no booking calendar (`:101`), no `join_url` (`:142`). Not covered:
  - **The final failure.** Round 1 named it: "a final failure", "when the write fails". A non-REVOKED error (Google 5xx, TIMEOUT, network) goes to `throw` at `:90` on every attempt. After `DEFAULT_RETRY.retryLimit` (3, pgboss-jobs.ts:48) the job dead-letters. `healthAfter` leaves the connection CONNECTED or DEGRADED, so no later job takes the `!conn` path, and the host is never told. In a Google outage, the client keeps "Your join link will follow." with no end.
  - **Tests.** LC8 tests only the `join_url` path (`check_live_connections.ts:269-279`). Removing `linkNeeded()` at `:83`, `:89` or `:101` fails no test, yet the PR body claims all four paths.
  - **Fix:** in `failed()`, call `linkNeeded()` before the throw when this is the job's last attempt (`JobRun.attempt`, ports/jobs.ts:45, against the queue's retry limit). Add a test that drives the stand-in's REVOKED answer and a booking calendar set to none, plus a unit test of the last-attempt rule. Bug class: missing failure path (AG-4-29 rule 7, the one "video link needed" item).
  - **Wrong fire, the case you asked me to check:** I found none that matters. `linkNeeded` needs VIDEO, `want`, no live row and a connection row. A host with a connection but no video source gets it from `setVideo` and again from the job when the connection is unusable. That is the same item (on conflict per person, item and kind) at the same moment, so it is harmless. The real port re-marks the item unread (`store.ts:58`, `read_at = null`) only when a new job runs, that is a reschedule or a resync. Each of those is a new change while the booking still has no link, as `setVideo` already does on a host change. The `!conn` and `join_url` paths return without a throw, so retries never re-mark it.
* **Nit 4 (LC5 test names): fixed** (`:286, :294`).
* **Pre-existing 5:** unchanged, as intended.

## New finding
**6. Important: LC6's second case does not test the I1 guard (bug class: test proves nothing; a claim the tests do not prove, REVIEW.md §3).**
`tests/check_live_connections.ts:247-253` ("a reschedule made while Google answers … the old job saves no link") passes on 1fc514224d. It also passes with the SEQUENCE and host checks removed (mutation above). The reason: on a same-host reschedule the newer job overwrites the row with the same event's Meet, so the outcome looks right with or without the guard. The harmful race named in I1 is the host change, where the old host's Meet stays on the new host's booking, and the PR does not test it. The code is right (probe P1), so this is a symptom-level gap in proof, not in behaviour.
Fix: replace or add a case where the booking moves to another host while the stand-in answers (P1's set-up: H2 made a host of the type, then `staffReschedule`/`move` to H2 in `beforeNextEventAnswer`, and H2 on MY_LINK or with no source). Assert that the booking's row is not the old host's Meet. It must fail with `:138` reduced to the status check.

## Questions
None new. Round 1's two questions stand.

**Verdict: Block** (REVIEW.md §6: after round 2 an open Important is a Block, and the tech lead decides). To fix: I3's final-failure path and its untested paths, and finding 6's host-change test. Each is small. A further round needs the tech lead's `Lead allows round 3:` line or a fresh reviewer.

Reviewer: Block 7b9fc6546ce48fd2b4b71a64779fc2392c7fe0b3

---

# Round 3 (diff only: `git diff 7b9fc6546c b04ae0b52d`; Lead 8 on #7539, 10:27 IST: "Lead allows round 3")

Head `b04ae0b52dd68931bd0f6538bcebc98ca4e3f6d7`. I read only that diff: `sync.job.ts` (+3), `check_live_connections.ts` (+75 −5) and the PR body. Still not a risky PR (REVIEW.md §5).

**0 Important, 1 Nit, 0 Pre-existing**

## What I ran
| Command | Result |
|---|---|
| `tests/check_live_connections.ts` on the head | 26 passed, 0 failed |
| `tests/check_fo3v_video.ts` / `tests/check_fo3s4_calendar_sync.ts` on the head | 33/0 and 70/0 |
| Mutation A: delete the last-try line (`sync.job.ts:92`) | 25/1: LC9 last try (`told: 0` on attempt 4) |
| Mutation B: `job.attempt >= 1` (the notice on the first try) | 25/1: LC9 last try (`early: 1`) |
| Mutation C: the guard under the lock cut to `!cur \|\| !ACTIVE.includes(cur.status)` (round 2's mutation) | 25/1: **LC10** (the old host's Meet `sample16ev` saved on H3's booking) |
| Mutation D: REVOKED branch without `linkNeeded()` | 25/1: LC9 revoked (`told: 0`, connection FAILED) |
| Mutation E: `if (!calendarId) return;` | 25/1: LC9 no booking calendar |
| Mutation F: `if (!conn) return;` (`:83`) | 26/0: untested, as the PR body says |

Each mutation ran in a scratch worktree (now removed). The working copy was not changed.

## Earlier Important findings
* **I3 (a Meet that never comes is silent): fixed at the root.** `sync.job.ts:92` tells the host on the last try, before the throw. Answers to the three questions I was asked to check:
  - **Does the real retry count match DEFAULT_RETRY?** Yes, on every server today. The only server runner is `platform-jobs.ts:60`, which passes no `retry`. So `this.retry` is `DEFAULT_RETRY` (`pgboss-jobs.ts:101`), and each start writes it as the queue's policy (`:276-278`). `#send` (`:267`) sets no per-job retry. pg-boss copies `retryLimit: 3` into each job. `attempt = retryCount + 1` (`:314`), so the last run is attempt 4, and only that run gets the notice. Attempt 4 could come early or never only if (a) a future caller passed `PgBossJobsOptions.retry` (`:69`), or (b) `DEFAULT_RETRY` changed while jobs were in flight (each job keeps the limit it was created with). Neither happens today, so this is the Nit below, not a bug. The fake JobPort never retries (`ports/jobs.ts:44`), so under the fake a non-REVOKED failure never notifies. Only tests use the fake, and LC9 calls `sync.run` with attempts 3 and 4 by hand (`check_live_connections.ts:349`). LC9 therefore proves the handler's rule, and PF-14's own tests prove how pg-boss numbers attempts.
  - **The `!conn` path when Google is down.** With mutation A, attempt 4 records `told: 0`, so after three 503s the connection is still usable and the notice comes from the new line, not from `:83`. LC9 does test the new line.
  - **Untested paths.** REVOKED and "no booking calendar" now each have a fail-first case (mutations D and E). The `!conn` path (`:83`) is still untested (mutation F). That is outside my round-2 fix list (REVOKED, no calendar, last try), and the PR body now says plainly that it is not tested. No claim is left unproven, so it is not a finding. A case would still be welcome.
* **Finding 6 (LC6 proved nothing about the guard): fixed.** LC10 (`:315-331`) makes H3 a host and runs `handOverBusy`/`handOverHost` inside `beforeNextEventAnswer` (`:320`), so the hand-over commits while the old host's POST is out. That matches probe P1. It fails under round 2's mutation and passes on the head, and it restores `hostStaffIds` afterwards. LC6's renamed reschedule case is now labelled as a liveness case and no longer claims to test the guard.

## New finding
**7. Nit: the job reads the adapter's constant instead of the queue's own retry limit (bug class: two sources of truth, port bypassed).**
`sync.job.ts:21` imports `DEFAULT_RETRY` from `platform/jobs/pgboss-jobs.ts`. It is the only domain module that imports the pg-boss adapter. The others go through `ports/jobs.ts`, and only `features/*` wiring imports `platform/jobs/*`. No lint or graph check forbids it, and the value is right today (see I3 above), so it does not block.
Cleaner form, in a follow-up row: the runner already reads each job's own `retryLimit` (`JobWithMetadata.retryLimit`, `includeMetadata: true` at `pgboss-jobs.ts:291`). It could pass `lastAttempt: job.retryCount >= job.retryLimit` on `JobRun` (the fake sets it to `true`). The handler would then test `job.lastAttempt` and drop the import.

## Questions
None new. Round 1's two questions are now in the PR body as follow-up rows for the tech lead (disconnect voids future Meet links; the "Your join link" email).

## Journey score
Not run, for the same reason as round 1: no screen or web file is in this diff.

**Verdict: Approve.** No Important finding is open. I3 and finding 6 are fixed with fail-first tests, and I checked each mutation. Nit 7 is optional.

Reviewer: Approve b04ae0b52dd68931bd0f6538bcebc98ca4e3f6d7

# CONNECT-PARTIAL-GRANT round 1 (`git diff 2b744840b3 339eae6414`; P-1061 row, Lead 8 11:07 IST)

**1 Important, 2 Nit, 0 Pre-existing.** The PR touches the Google sign-in callbacks, so it is risky (REVIEW.md §5).
The fix is at the **root cause**. Google's `access_denied` (an empty grant or Cancel) and a scope gap are now told apart where they happen, and the adapters name the missing scopes, so the pages no longer guess.

## What I ran (head 339eae6414, clean tree)
* `check_fo3s6_google_binding.ts` 29/0 · `check_pf19mc_connect.ts` 89/0 · `run-suites.sh --only` fo3s5 browser 25/25, pf19ms browser 45/45.
* Fail on main: I ran the head tests against the base `api/` and `ports/` in a scratch worktree (now removed). fo3s6 had 3 failures and pf19mc stopped (`Cannot read properties of undefined (reading 'join')`). Both match the builder.
* Mutations (scratch worktree, one at a time): M1 delete the calendar `access_denied` line: fo3s6 caught it (1 fail) · M2 `back("partial")` without `missing`: caught (2) · M3 mailbox `no("no-permission")` without kind: pf19mc caught it (1) · M4 `no("cancelled")` without kind: **not caught** (89/0) · M5 delete the SCOPES_MISSING branch: caught (1) · M6 Gmail throws PROVIDER_ERROR: caught (1) · M7 Gmail scope check off: caught (1).
* My own browser walk, on an isolated copy on :4436 (stopped and removed afterwards). Results are in the journey report beside this file.

## Answers to the five checks
1. **Steering by another browser: no.** `connections.ts:146-148`: the kind comes only from `binds.take`, and only when this browser's own key matches. Another browser gets `other-browser` with no kind. A made-up state gets `link-not-valid` on My account › Email (pf19mc line 368). For the calendar, `routes.ts:121` answers `access_denied` before the cookie check, the same as the old `not-connected` did. It goes to the signed-in person's own page with fixed words, and nothing is stored or revealed.
2. **Reflection: only fixed words.** The server builds `missing` from the adapters' own maps (`google.adapter.ts:26`; `gmail.ts:129`) and filters it to `[a-z]{1,20}`. The pages keep only their own keys (`Object.hasOwn`). In my walk, `<b>x`, `__proto__`, `constructor` and `bogus` were dropped on both pages.
3. **Old outcomes: nothing left behind.** j_43, fo3s5 and pf19ms were updated. `calendar=not-connected` stays for other errors. No test or page expects PROVIDER_ERROR for a Gmail scope gap any more (C10 still expects it for a wider grant or no refresh token, which is right). Landing by kind matches `MODULE.rows/PF-19ms-1.md` ("the callback lands by kind").
4. **Try again: right provider and kind.** The calendar uses `v.providers[0]` and is hidden unless the calendar is available and not connected (`my-calendar-page.tsx:85`; in my walk it was hidden once connected). Email posts the page's own `kind` (`mailboxes-page.tsx:94`), is hidden for `link-not-valid` and when no provider is set up, and in my walk it reopened the stand-in and connected.
5. **Mutations:** each server guard is caught, except M4 (Nit 9). The Email page is not covered by any test (Important 8).

## Findings
**8. Important: the Email pages' "Not ticked" line, word filter and Try again click are claimed but not proved (bug class: claim the tests do not prove).**
The PR body says a "Not ticked: …" line names each missing permission, only words the page knows are shown, and Try again opens Google's page again. For the calendar, fo3s5 proves all three (lines 84-97). For `mailboxes-page.tsx:28-32,104-105`, no test reads `[data-mailbox-missing]`. pf19ms line 164 only counts `[data-mailbox-try-again]` and never clicks it. axe runs on the empty page before the Cancel, not on the new notice. My walk shows the page works today, but deleting the "Not ticked" span or the click handler would leave every suite green.
Fix: in `check_pf19ms_browser.ts`, open `/account/email?mailbox=not-connected&reason=permissions-missing&missing=send,bogus`, expect `[data-mailbox-missing]` to read exactly "Not ticked: Send email for you.", run axe on that state, then press Try again and expect the stand-in's Allow button. That last step makes it fail if the click handler is removed.
**9. Nit: the `cancelled` kind is never tested (bug class: test proves nothing).** `connections.ts:152` `no("cancelled", bound)`: removing `bound` (M4) leaves every suite green. Google now reaches this branch only with an error other than `access_denied`, or with no code. One pf19mc case with `error=server_error` on a FIRM consent, landing on `/platform/connections`, would cover it.
**10. Nit: a scope with no word reaches the URL as "undefined" (bug class: unchecked map lookup).** `google.adapter.ts:96` uses `CALENDAR_PERMISSION_WORD[s]!`. If a scope is added to `GOOGLE_CALENDAR_SCOPES` without a word, `/^[a-z]{1,20}$/.test(undefined)` is true (`routes.ts:131`), so `missing=undefined` is sent. The page drops it, so nothing shows. Cleaner: `.filter(Boolean)` in the adapter, or type the map by the scope list.

## Questions (left-out work, REVIEW.md §1)
* Microsoft's adapter still throws PROVIDER_ERROR for a scope gap (`graph.ts:128`), and the new words say "Google's screen" whatever the provider. Gmail is the only provider offered today (P-621), so this is not a finding. It needs a row before Microsoft is offered.

## Journey score
**9/10, pass** (reviewer role; report: `journey-test-reviewer-2026-12-17.md`). Half points: visual quality (two primary buttons side by side on the calendar; the Email notice has no warning tone and no Dismiss) and trust (the new words drop "Nothing was stored.").

**Verdict: Changes.** Important 8 is open, and the PR is risky (sign-in), so it must be fixed or resolved with a one-line reason first. Nits 9 and 10 are optional.

Reviewer: Changes 339eae6414607cb33c290fd2a7c6470818a41f69

# CONNECT-PARTIAL-GRANT round 2 (diff only: `git diff 339eae6414 4280b15da8`, REVIEW.md §6)

**0 Important, 0 Nit, 0 Pre-existing.** All round-1 findings are fixed, and the diff raises nothing new.

## What I ran (head 4280b15da8, clean tree)
* pf19mc 90/0 · fo3s6 29/0 · `run-suites.sh --only` fo3s5 browser 25/25, pf19ms browser 46/46.
* Mutations, each in the working copy and restored with `git checkout` straight after (the tree is clean again):
  - I8-a: delete the "Not ticked" span → pf19ms FAIL on the new case.
  - I8-b: Try again's click does nothing → pf19ms FAIL.
  - I8-c: turn off the page's `Object.hasOwn(MISSING, …)` filter → pf19ms FAIL.
  - Nit 9: `no("cancelled")` without `bound` → pf19mc 89/1, the new `server_error` case fails.
  - Nit 10: remove the `events` word from the map → fo3s6 28/1, because the address now has no `missing=` at all (the unmapped scope is dropped, never "undefined").

## Round-1 findings
* **8 (Important): fixed.** `check_pf19ms_browser.ts:166-179` checks the exact line and the "Not ticked" line, drops `bogus` and `__proto__`, runs axe on that state, checks the address is cleaned, and clicks Try again until the stand-in opens. Each of the three mutations above fails it.
* **9 (Nit): fixed.** `check_pf19mc_connect.ts:368-371`: `error=server_error` on a firm consent lands on Settings › Connections with kind firm, and nothing is stored.
* **10 (Nit): fixed.** `google.adapter.ts:96` now drops a scope that has no word.
* The journey report's trust point is answered: all four new lines end with "Nothing was stored." again (`my-calendar/contract.ts:52-53`, `mailbox/contract.ts:40-41`), and the fo3s5 and pf19ms texts are updated to match.

**Verdict: Approve.** No Important finding is open on this risky (sign-in) PR.

Reviewer: Approve 4280b15da80eea14ed8695686f14003dfb65af9b
