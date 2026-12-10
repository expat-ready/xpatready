# Journey test: reviewer role, R1.120 nightly reds, head 196bde5683 (10 Dec)

Scope: these are the journeys the two changed tests walk. I scored them on isolated copies on ports 4791 and 4792, each
stopped in the same command, with live AI off at US$0. The PR changes tests only, so the journeys are the existing ones
and I added no new scope.

## Journeys
1. **Support, PF-120 C1 wall (J-120).** Support signs in to the Console and opens `/system/templates` by address. The goal
   is to be told plainly that this is not theirs. Expected: no Templates menu entry. The words "Your roles do not include
   the permission this page needs." appear after "Checking who is signed in…".
2. **Owner, Home main path (PL-18 D2).** The goal is to see what needs them, today's bookings and their tasks. Expected:
   the three lists in order, each with data, and counts equal to the API's.
3. **Owner, Home to the Calendar (D3).** This crosses the screen boundary. A booking row opens the Calendar's Day view,
   "Mine", today, with that booking open.
4. **Owner, cancelled booking (D2 fail half).** A booking of today, once cancelled, is not listed.
5. **Colleague with nothing today (D4).** Expected: the honest empty lines.
6. **Narrow screen (D5).** At 375 px: no sideways scroll and axe clean.
7. **Error: Console session check never answers (mutation, writer's evidence).** The walk fails and says where the page
   stopped.

## What held
* J-120 with `JOURNEY_STRICT=1` (no console or page errors, LCP and CLS within bounds): 19/19, exit 0. The Support line
  reads "Your roles do not include the permission this page needs." The builder's probe settled in 94–296 ms.
* PL-18 on the real clock (16:17 UTC; the firm's zone set to America/Halifax, 12:23 local): 19/19, exit 0.
  * Needs you shows 1, Bookings today 2 and My Tasks 1, matching the API.
  * The cancelled booking is not listed.
  * The D3 address is `…?view=day&whose=mine&date=2026-12-10`.
  * The D4 empty lines are right.
  * axe is clean at 1440 and 375 px.
* Data underneath: the zone change is one audited `platform.setting.change` line (writeSetting). The bookings come
  through the staff booking service, with no SQL writes. D1's checks for a second reset and for the story load add no rows.
* Break-it: I simulated every 15 minutes of 2026, with DST on both hemispheres. The chosen zone is at most 60 min from
  noon, and its date is never before Toronto's. The faked 04:50 UTC run (the nightly's minute) passes 20/20 in the
  writer's log.

## Findings
* Minor (review Nit 1): in Toronto's morning, My Tasks lists 1 of the 2 seeded tasks. The "today" task, due at Toronto's
  end of day, falls on the new zone's tomorrow. My 1440 screenshot shows this
  (product/screens/pl-18-home-today/screenshots/pl18-home-1440.png). The footer "Times in Halifax time." sits beside an
  overdue line in "Toronto time". That is the task's own zone and is product behaviour from before this PR.
* No Blocker or Major.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–6 pass on my runs |
| Next step obvious | 1 | Rows open the Calendar's Day view (D3); Support is told why |
| Plain words | 1 | The no-key words; "No bookings today."; "Nothing due today or overdue." |
| Feedback and state | 1 | "Checking who is signed in…" then the answer; counts shown |
| Correct data | 1 | Counts equal the API's; the cancelled booking is excluded; one audit line for the zone |
| Error recovery | ½ | The stuck-session case fails loudly (writer's mutation). The /me-error Retry path was not walked |
| Accessibility and screen sizes | 1 | axe clean at 1440 and 375 px, no sideways scroll; J-120 axe at 1024 |
| Speed | 1 | `JOURNEY_STRICT=1` passed; Support's answer in under 0.3 s |
| Visual quality | ½ | Home 1440 is clean. One of two tasks shows in Toronto's morning, and two zones are named in one card |
| Trust and sources | 1 | The Sample data band is shown; no AI is involved |

**Score: 9/10. Pass** (8 or more, no 0). To raise it: walk the Console's /me-error Retry path, and say in the check
which seeded task Home shows in Toronto's morning.

Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), and the nightly
itself (it runs after the merge).
