# AG1-LEAVER journey test (reviewer, 13 Dec): 7/10, below the pass line

Head `d13f5fc27577c5e87b67a98d47e70b71c13bcf25`. Isolated copy on :4436 (runtime range; never :4400), Sample data only, US$0. Findings are numbered as in `review.md`.

## Journeys (persona: the firm's Owner, holding `agent/staff:manage`)
1. **Main path.** Deactivate a leaver who has tasks, leads, cases and a booking, and hand everything to the suggested colleague. Walked by keyboard in AG1D-2 and by my own walk. The dialog lists each kind with counts and notes. The picker is pre-selected ("Suggested: the firm's Owner.", or "already on N of <name>'s M open cases"). The toast says what moved to whom and what still needs a person. **Held.**
2. **Alternate: skip.** "Deactivate and leave them unassigned" (AG1D-3). Tasks, cases and leads appear in Unassigned with "From <name>". A lead that was never the leaver's has no tag. **Held.**
3. **Wrong person chosen.** Someone whose keys do not cover the work gets a 422 on the field. Nothing changes and the cursor goes to the picker (server test L2). **Held.**
4. **Module failure.** The person is still deactivated and the answer says "Nothing was moved…hand their work over again". **Partly held.** No screen lets the Owner do that (finding 3). In 1 of 18 server runs the case team moved anyway (finding 1).
5. **Bookings the new host cannot take.** They read "Needs a new host" only in the toast, capped at 3 items, and nowhere that lasts (finding 3).
6. **Screen boundary.** Unassigned tasks, cases and leads lists show the "From" tag (AG1D-3). **Held.**
7. **Break it.** As an Admin with the firm's "everyone sees all" off, the lead numbers the Admin cannot open are still named (finding 2, read from code). Escape loses focus (finding 7, pre-existing).

## Automated replay
`tests/check_ag1_leaver_dialog_browser.ts 4436 xr_studio_ag1r` with `JOURNEY_STRICT=1`: 5/5. That covers axe with 0 serious issues at 1440, 1024 and 375 px, no sideways scroll, a keyboard-only main path and no page error.
My walk at 1440, 1024 and 720 px (about 200 % zoom): no sideways scroll and no console error. Escape leaves focus on `<body>`.

## Data underneath
* Server test, 18 runs: 17 times 19/19, and once 18/19 (L7 fail, finding 1).
* AG1D-2 and AG1D-3 read the database after each journey and found records moved exactly once and nothing cancelled.
* Audit lines are written per record (`fo.lead.handover`, `plat.task.handover`, `booking.host_handed_over`, case `officer_handed_over`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | AG1D-2 and AG1D-3 pass; walk |
| Next step obvious | 1 | Pre-selected suggestion with its reason; two clearly named buttons |
| Plain words | ½ | Booking times in UTC; "X: Only host: choose new host" (findings 4-5) |
| Feedback and state | ½ | Toast names at most 3 items; nothing lasting (finding 3) |
| Correct data | ½ | Savepoint check failed once in 18 runs (finding 1) |
| Error recovery | ½ | 422 path is good; failure path points to a screen that does not exist (finding 3) |
| Accessibility and screen sizes | ½ | axe 0 serious at all widths; focus lost on Escape (pre-existing) |
| Speed | ½ | Not timed against STANDARDS §9 budgets |
| Visual quality | 1 | Screenshots at 1024 and 1440: tidy and on the team look |
| Trust and sources | 1 | "From <name>" origin and the suggestion's reason are shown; no AI involved |
| **Total** | **7/10** | No criterion at 0; pass needs 8 |

Fixes that would raise the score, most valuable first:
1. A hand-over action on a deactivated person's panel that lists what still needs a person (recovery, feedback).
2. Find and fix the cause of the L7 flake (correct data).
3. Booking times in the firm's time zone and the double-colon note (words).
4. A timed run against the budgets (speed).

## Not tested
A real screen reader. An intended user's unaided walk (D17/D20 stay with the founder). An Admin's view with "everyone sees all" off, run in a browser (finding 2 is from code).
