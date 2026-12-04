# Journey test: PF-22s part 5, Views menu and More filters (reviewer, 4 Dec 2026)

Head: `4909b516307bbc4c835a346e51cc2b1efe6039a7`. Copy: isolated `rev_pf22s` on :4447, sign-in with `PLATFORM_IDENTITY=local`, Sample firm and Sample data. The browser was headless Playwright, driven only through clicks, typing and keys. I read the API and the database afterwards to check what was saved. The builder's scripted journeys are `tests/check_pf22s_views_browser.ts`, which passed 37/37 on this copy. My own walks are two probe scripts in the reviewer's scratchpad (not committed).

## Journeys
1. **Main path (Case Manager, Leads, keyboard only).** Goal: "Save my January leads so I can get back to them." Steps: open All open from 2026-01-01, then Views › ↓ › Enter › type a name › Enter. Result: held. "Saved “Jan leads kb”.", the address names the view, and focus returns to Views.
2. **Alternate (Case Manager).** Switch the chip to Mine. Held: "● Changed" is shown and Discard puts back view=all. Reload, then open the view from the menu. Held: the filters come back and the button reads "Views: Jan leads kb".
3. **Custom-field filter (Case Officer, Pipeline List).** More filters › Referral partner is Maple Law. Held: a chip appears and the List narrows to Ana. Saved as a view, it holds the cf part (checked through the API).
4. **Empty.** A first-time menu shows "No saved views yet…", and with no filter set, "Choose a filter first." Held.
5. **Error.** An unknown `cf.` word in the address: "This filter could not be used", the field named, and Remove it. Held. A stale rename is refused with a 409, "Someone changed this view…" and Reload. Held. In the database, the other person's rename stands.
6. **Wrong role.** Case Officer: "Everyone in the firm" is off with the reason, and a shared POST is 403. Changing another person's view is 404. Held.
7. **view.own on a shared sources view, List.** "None of the prospects you may see match this view." Held.
8. **view.own on the same view, Board.** **Failed.** The Board shows both of the Case Officer's prospects under a notice that says the view shows nothing (review finding 1). Screenshot: the reviewer's scratchpad `board-empty-view.png` (not committed).
9. **Across the boundary.** From the Board, a stage view opens the List with "Opened in the List", and Back to the Board returns. Held. More filters on the Board opens the List with the chip, and the dialog says so beforehand. Held.
10. **Break-it.** Leads with only a cf word set: "Clear owner and dates" shows and does nothing (review finding 2). A double click on Save is safe: one request id per panel opening.

## Sizes and accessibility
375 px (builder's run), 720 px (200 % zoom of 1440) and 1024 px: no sideways scroll, and axe WCAG 2.2 A/AA finds 0 violations with the menu open. The keyboard path works: ↓ opens the menu, ↑/↓ move, Escape returns focus to Views, and the panel opens with focus on Name. There were no console or page errors.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J3: save, reopen, filter |
| Next step obvious | 1 | "Choose a filter first", Replace and Discard on Changed, "Back to the Board" |
| Plain words | ½ | The Save panel names a cf part by its key ("referral partner (custom field)"); an empty view is also headed "1 filter part no longer applies" |
| Feedback and state | ½ | Saved, Changed and stale feedback are good; the Board's notice says "nothing" while it shows cards (J8); a dead Clear button (J10) |
| Correct data | ½ | The database rows and versions are right, but the Board shows more than the view allows for view.own (J8) |
| Error recovery | 1 | Remove it, Reload after a 409, Try again in the menu |
| Accessibility and screen sizes | 1 | Keyboard walk passes, axe is clean at 375, 720, 1024 and 1440 px, no sideways scroll |
| Speed | 1 | Leads first view 1.6 s on a cold copy, the menu opens at once, no request per row |
| Visual quality | 1 | Team Panel, Dialog, Notice and chip; the layout reads cleanly |
| Trust and sources | ½ | "Shared · made by …" and the view.own line are shown, but J8 contradicts the line |

**7.5 / 10, no criterion at 0: below the pass line of 8.** Fixes, most valuable first: (1) honour `empty` on the Board (review finding 1), which lifts correct data, feedback and trust; (2) base the Leads Clear button on owner and dates only (finding 2); (3) name the cf part with its label and value in the Save panel (Nit 3).

## Not tested
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A walk in a visible browser pane: these walks ran headless.
