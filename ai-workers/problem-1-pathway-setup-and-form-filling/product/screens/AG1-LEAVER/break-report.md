# AG1-LEAVER break report, round 1 (a leaver's open work handed over in one screen, R1.75)

Head tested: `d13f5fc27577c5e87b67a98d47e70b71c13bcf25` (branch claude/runtime-ag1-leaver), diff `origin/main...d13f5fc275`.
Scope: the BACKLOG row AG1-LEAVER. There is no concept.md, so the row's text is "what gets built".
Where it ran: isolated copy `brk_ag1l` on :4814 (`AI_LIVE=off PLATFORM_IDENTITY=local`), never :4400. It was stopped at the end.
How: curl as user-R (Owner), user-O (Case officer) and user-S (another firm). Fixtures came from psql on the copy's database. Playwright (Chrome) ran at 1024 px and at 200 % zoom (640 px at scale 2). One forced failure came from a throw-away trigger in the copy's own database. Cost: US$0.
Sample people: L* (leavers, licensed Case managers), C (licensed Case manager), CO (unlicensed Case officer), BF (Billing and finance), SU (suspended), DE (deactivated), X (sample-solo), OW2 (a second licensed Owner).

Verdict: **Changes requested.** I found 2 Majors and 7 Minors. Nothing breaks the lock-out or crosses a firm wall.

## Findings

**F1 Major: a lead-sharing rotation that held only the leaver now gives new leads to the whole firm.**
- Steps:
  1. POST `/api/front-office/assignment-rules` `{"door":"WEB_FORM","strategy":"ROUND_ROBIN","eligibleStaffIds":[L2]}` (200).
  2. Deactivate L2 with `work:{to:CO}`.
- Expected: the leaver is taken out, and the rotation does not widen. Before this branch, a rotation of a deactivated person had nobody eligible (`NO_ELIGIBLE`), so its leads went to Unassigned.
- Actual: `eligible_staff_ids` is now `{}`. In `eligible()`, an empty list means every active person with the sales key (`api/src/front-office/assignment/place.ts:36`). So every web-form lead now rotates across the whole firm, to people the firm never put in that turn. The cause is `api/src/front-office/sales/work-handover.ts:46` (array_remove with no guard). Its comment says "a rotation left empty takes every eligible person", which is the bug, not a safeguard.
- What held: a rotation of [L2, C] became [C].

**F2 Major: "Needs a new host", "Only host: choose new host" and "Needs a lead representative" exist only in one toast, which shows 3 items and disappears after about 5 s.**
- Steps:
  1. Leaver L9 has 3 leads, 1 case, a sole-host type with 5 future bookings and 1 shared booking. Open Deactivate with the keyboard at 200 % zoom.
  2. Choose "Hand over and deactivate".
- Actual:
  - The toast says "6 items still need a person: Sample alone9 (Only host…); … (Needs a new host…); …; …". It is gone after 4973 ms.
  - Items 4 to 6 are never named anywhere: `web/src/modules/platform/tasks/contract.ts:167` uses `needs.slice(0, 3)`.
  - `grep "Needs a new host\|Only host"` in `web/src` and the booking module finds nothing. No booking list or type screen marks these items.
  - The bookings stay on the deactivated host. The sole-host type stays listed on the public page with 0 slots.
  - The only later trace is GET `/open-work` (the API only, no UI). The failure toast tells the user to "hand their work over again", but no screen calls POST `…/hand-over`.
- Expected: the row's "shows 'Needs a new host'" / "show 'Only host…'" should be visible where staff can find it after the moment has passed. A 5 s toast also fails the timing rule (WCAG 2.2.1).
- Screenshot: `shots/zoom200-toast.png` in the scratchpad (not committed).

**F3 Minor: a receiver who became ineligible meanwhile blocks the lock-out.**
- Steps: deactivate AA→BB and BB→AA at the same moment.
- Actual: BB is deactivated. AA's request gets a 422 on `work` and **AA stays ACTIVE with live sessions**. The same happens if the receiver loses a key between the read and the send (`api/src/platform/identity/work-handover.ts:106` runs before the savepoint).
- The row says "never blocking the lock-out". The dialog does re-read the list, so this only costs one retry. The Lead should rule on it.

**F4 Minor: POST `/hand-over` answers 500 when a module fails.**
- Steps: with a trigger that fails one case-team insert, deactivate L4 to C. That answer is correct: 200, `failed: "Nothing was moved…"`, and the person is deactivated. Then POST `/api/platform/staff/L4/hand-over {"work":{"to":C}}`.
- Actual: `500 "Something went wrong on the server"`. Nothing moved, so the data is safe, but the user gets no plain words (`work-handover.ts:147`, `keepLockOut=false`).

**F5 Minor: the "From <name>" tag outlives a later unassignment by someone else.**
- Steps:
  1. Skip leaver L3 (3 items go to Unassigned, each tagged From L3: correct).
  2. As the Owner, assign the task to C (`/tasks/:id/assign`), then assign it back to null.
- Actual: Unassigned tasks still shows "From <L3>". `api/src/platform/identity/handed-from.ts:11` reads the latest *hand-over* line and ignores later assign lines. The case queue does this correctly, because it reads the latest ended officer slot.

**F6 Minor: bookings that can never move are listed as if they could.**
- `api/src/front-office/booking/service.ts:909` moves a booking only if the receiver already hosts its type.
- Every booking on a sole-host type, and every booking when the receiver does not host the type (as with T in run 1, where all 5 were left behind), reads "Needs a new host: The new person does not host this consultation type", even when the receiver is free.
- The row's only condition is "free by FO-3's availability check". This is defensible (FO-3a1d), but the dialog counts these bookings as work to hand over.

**F7 Minor: times in the dialog and the answer are in UTC; FO-3's own reason uses the firm's time zone.**
- Example answer: "Sample shared1, 2026-12-15 16:00 UTC — Needs a new host: Overlaps another booking 11:00–11:30" (Toronto time). One line gives two different-looking times for the same slot.
- The dialog shows "03:00 UTC" for a booking at 22:00 the day before in the firm's zone (`booking/work-handover.ts:25`).

**F8 Minor: raw validator words on `work`.**
- `work:null`, `"SKIP"`, `{}` and `{"to":[…]}` answer 422 (correct), but `fields.work` is "Invalid input" (zod's default text), not plain words.

**F9 Minor: response details.**
- `tasksMoved: 0` while `work.unassigned` includes a task (L3).
- A skipped lead representative goes to the firm's default without a word in the answer.
- "Needs a lead representative" appears only in the answer. The case shows AG1-LICENCE's other wording.
- Scale: 500 leads, 120 cases and 80 bookings took 11.2 s in one request. The firm's staff-change row lock is held all that time, with one audit insert per record. It succeeded, and the person was deactivated.

## What held
- **Permissions:**
  - A Case officer: 403 on open-work, hand-over and deactivate.
  - No token: 401.
  - Another firm's Owner: 404 on all three.
  - A junk id, another firm's id or the nil uuid: 404 or 422. An upper-case id is read as lower case.
- **Receivers** (list and server check): only ACTIVE staff of the firm, never the leaver.
  - SU, DE and X are refused with plain words. BF (no case, lead or booking keys) is not offered and is refused with a 422.
  - `{"to":leaver}` is refused.
  - An extra key, an array, a braced uuid or a leading space: 422.
  - `work` with `tasks` (including `tasks:null`): 422. Every refusal left the person ACTIVE.
- **Concurrency:**
  - Two deactivations of the same person: one 200, one 409 ALREADY_DEACTIVATED.
  - Two hand-overs at once: they ran one after the other, and the second moved 0.
  - Crossed hand-overs never gave work to a deactivated person.
- **Booking moves (AG-4-54):**
  - Busy (overlap) and out-of-hours hosts: "Needs a new host", the booking is kept SCHEDULED with the leaver, never cancelled.
  - A free host: moved, RESCHEDULED.
  - Rotations: the leaver is removed from the shared rotation.
- **Sole-host type (AG-4-55):** the public slots for `alone2` are 0 while shared1 has 327. The type keeps the leaver.
- **Lead representative:**
  - An unlicensed receiver (CO): the rep goes to the firm's default (user-R).
  - With two licensed Owners (no default): "Needs a lead representative", and the slot is kept.
  - CO took the officer slots.
- **Skip:** leads, tasks and cases are in Unassigned with "From <name>". A hostile name (`<b>`, Arabic, Greek, quotes) is shown as text.
- **Forced failure in one module:** the person is DEACTIVATED, the session is revoked, nothing moved (the lead is still on the leaver). The log line `work_handover_failed` carries only the error class.
- **Logs:**
  - Request lines carry route templates only. No staff, lead, case or booking ids or names appear in the new code's lines.
  - The only ids are in FO-3's existing calendar-sync job ids (`calendar:<booking>:<staff>`), which are not this row's.
- **Dialog:**
  - Keyboard only works: the suggestion is pre-selected with its reason ("already on 1 of …'s 1 open case").
  - At 1024 px and at 200 % zoom there is no sideways scroll and no page errors.
  - A 50-character name and a long type name wrap.
- **Leaks through open-work:** the callers with `agent/staff:manage` (Owner, Admin) already hold the view-all keys for cases, leads, tasks and bookings. Task titles are not named. Leads and cases are named only by number.
