# CP1-PORTAL-TODO (R1.62, client portal to-dos): journey test, fresh reviewer, 13 Dec 2026

Head `37d0e10b7b1a01ff281cfc881585bf725c4e6bca`. Copy :4437 (xr_studio_cp1tdc), never :4400. Headless Playwright (no visible pane in this cloud session), Sample people only, US$0, live AI off.

## Journeys (client persona: Client A, signed in to the portal)
1. **Main:** "What do I still have to do?" Portal on → Home lists to-dos, soonest due first, then "Show all 91". **Held** (433 ms after reload).
2. **Empty:** the portal off (firm default) → "Nothing to do right now.", cases and updates still shown. **Held.**
3. **Sent back:** the child's line rejected → "Sent back to you", "Your firm's reason: Sample: the photo is blurred…". **Held** (scripted W2).
4. **Across the boundary:** open a to-do → its case page, same item under "Still needed", focus on the page h1; Back returns Home. **Held**; the case page gives no action of its own yet (doors are rows of their own).
5. **Keyboard only:** Tab reaches the first to-do link, Enter opens it. **Held.**
6. **Wrong client:** Client B's Home never lists Client A's to-dos; A's to-do id from B's session is 404. **Held** (scripted W3, T4).
7. **Recovery:** switched off again or case closed → to-do gone, its id 404; reload re-reads. **Held** (T4, T4b).
8. **Sizes:** 375, 1024, 1440 px and 720 px at scale 2 (200 % zoom stand-in): no sideways scroll, axe WCAG 2.2 A/AA clean. **Held.**

## Break (short)
Malformed, upper-case and unknown ids → one 404; no session → 401. With the switch off the case page still shows 91 Still needed items (Pre-existing P1 in `review-fresh.md`, not this screen's code).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | the client sees what is open, but cannot do it from the to-do yet (door rows) |
| Next step obvious | ½ | lands on the case page; it says "on your secure link", with no button |
| Plain words | 1 | "To send", "Sent back to you", "No due date" |
| Feedback and state | 1 | loading, empty, error with Try again, list |
| Correct data | 1 | T5: every to-do is a Still needed item; T6: upload removes it |
| Error recovery | 1 | one 404, reload, Try again |
| Accessibility and screen sizes | 1 | axe clean at 3 widths, keyboard path, names hold the visible text |
| Speed | 1 | 433 ms to list |
| Visual quality | 1 | portal cards, fold at 5 keeps Your cases near |
| Trust and sources | 1 | the firm's reason shown, Sample banner |

**9/10, pass** (no 0). To raise it: the three door rows (task completed, next step obvious).

Not tested: a real screen reader; an intended client's unaided walk (D17, D20 stay with the founder).
