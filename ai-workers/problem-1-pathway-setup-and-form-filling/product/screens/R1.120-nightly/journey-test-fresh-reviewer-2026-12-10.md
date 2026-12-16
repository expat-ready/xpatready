# Journey test: fresh reviewer, R1.120 nightly reds, head 41d6c65646 (10 Dec)

Scope: the journeys the two changed tests walk. The PR changes tests only, so I added no new scope. I used isolated
copies on :4795 and :4796, each started and stopped in the same command, live AI off, US$0.

## Journeys
1. **Support, PF-120 C1 wall (J-120).** Support signs in to the Console and opens `/system/templates` by address.
   Expected: no Templates menu entry; the page says "Your roles do not include the permission this page needs."
2. **Owner, Home main path (PL-18 D2).** Expected: Needs you, Bookings today and My Tasks, in that order, each with data,
   and the counts equal to the API's.
3. **Owner, Home to the Calendar (D3).** A booking row opens the Calendar's Day view, "Mine", today.
4. **Owner, cancelled booking.** A booking of today, once cancelled, is not listed. Its setup now proves it was on today.
5. **Colleague with nothing today (D4)** and **narrow screen (D5)** at 375 px.
6. **Error: the session check never answers.** The walk must fail and say where the page stopped (the writer's
   mutation, j120-mut.log).

## What held
* J-120 with `JOURNEY_STRICT=1`: 19/19, exit 0. The Support line reads the no-key words.
* PL-18 at 17:00 UTC: 19/19, exit 0. The midday zone was America/Toronto (12:05).
  * My 1440 screenshot shows Needs you 1, Bookings today 2 (13:15 and 14:45), and My Tasks 2: one overdue, one 10 Dec 23:59.
  * The cancelled booking is not shown. The D4 empty lines and axe at 1440 and 375 px pass.
* Data underneath: the zone change is one audited setting write. Demo reset restores Toronto. Bookings go through the
  booking service.
* Break-it:
  * A year of 15-minute steps: the chosen zone is at most 60 min from noon and never a day behind Toronto.
  * The mutation leaves Support stuck on "Checking…". The line FAILs with that text.

## Findings
* No Blocker or Major.
* Minor: the PR body's suite count is wrong (review Nit 1).
* When the midday zone is not Toronto, the "Times in" footers name two zones in one card. That is product behaviour from
  before this PR (earlier report).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–5 pass on my runs |
| Next step obvious | 1 | "Open the calendar" and the row links; Support is told why |
| Plain words | 1 | The no-key words; "2 bookings today"; "2 due today or overdue" |
| Feedback and state | 1 | "Checking who is signed in…" then the answer; counts shown |
| Correct data | 1 | Counts equal the API's; the cancelled booking is excluded |
| Error recovery | ½ | A stuck session fails loudly (mutation); the /me-error Retry path was not walked |
| Accessibility and screen sizes | 1 | axe clean at 1440 and 375 px; J-120 axe at 1024 |
| Speed | 1 | `JOURNEY_STRICT=1` passed |
| Visual quality | ½ | Home is clean; in other zones a card can name two zones (product behaviour from before this PR) |
| Trust and sources | 1 | The Sample data band is shown; no AI involved |

**Score: 9/10. Pass.**
Not tested: a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), and the nightly itself.
