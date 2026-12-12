# Journey test (reviewer): J42-TARGET, booking manage page "Choose a new time" (12 Dec 2026)

Head `7a5bfab79b2662e8fefdc0b87452598166b5569f`. Own isolated copy on :4446 (screens ports), fresh database, real clock, stopped after. No fixes made; no scope added (P-26).

## Journeys
1. **Main path.** A booker (client) opens the manage link from the confirmation email, taps Reschedule, picks a later time and taps "Move to this time". I walked j_42 W0–W2 to the choose step: 10 PASS, 0 FAIL. The move itself and the data underneath (W2 "Booking updated", DW1 mail rows) come from the builder's walk on 64f62971d1, 33/33. This diff touches no handler or API.
2. **Phone, 375×667.** The times sit in a bordered box 365 px tall and every time is 55 × 44 px or larger. The Move bar starts below the fold (top 749 px). It comes into view after a 175 px page scroll, made by swiping outside the box.
3. **Keyboard only.** I focused the first time and pressed Tab 60 times, at 375, 1440 and 720×450. Every focused time stayed fully visible. The 3 px ring loses 1–3 px at the box's bottom edge (Nit N1 in the review). Reaching Move means tabbing through every remaining time; this is pre-existing (P1).
4. **200 % zoom (720×450).** No sideways scroll. The box is 246 px tall and axe finds 0 violations.
5. **Scroll positions.** I scrolled the box to 0, 37 % and the end, with the page at 0–400 px, at 3 sizes. axe (WCAG 2.2 A/AA plus target-size) found 0 violations each time.

Not walked: an empty day, the slot-taken error and a wrong link. The diff does not touch them, and the builder's FO-3w suite (50/50) covers them.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W2 choose step reached (10/0); builder's walk 33/33 with the move done |
| Next step obvious | ½ | At 375, 720×450 and 1024×768 the Move bar starts off screen; on touch it is reached by swiping outside the box |
| Plain words | 1 | No word changed |
| Feedback and state | 1 | The picked time is filled; loading and no-times states unchanged |
| Correct data | 1 | No data path changed; builder's walk checks DW1/DW2 |
| Error recovery | 1 | Slot-taken path unchanged (FO-3w 50/50) |
| Accessibility and screen sizes | ½ | axe 0 at 3 sizes and 12 positions; 2.4.11 holds; ring clipped 1–3 px (N1); keyboard path long (P1, pre-existing) |
| Speed | 1 | No new request; the list renders in the walk's wait |
| Visual quality | 1 | Bordered box reads as a list that goes on (`move-375x667.png`, `move-1024x768.png`) |
| Trust and sources | 1 | Time zone shown; Sample banner |

**8.5 / 10: pass (8 or more, no 0).** Fixes that would raise the low scores, most valuable first:
1. Keep Move in view on short screens. This is a founder or lead choice; see the review's Questions.
2. Make the radiogroup one tab stop with arrow keys (P1).
3. Add `scroll-my-1` so the focus ring is not clipped.

Not tested: a real screen reader, real touch on a device, and an intended user's unaided walk (D17 and D20 stay with the founder).
