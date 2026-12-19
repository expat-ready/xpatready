# Journey test: UI-10, the tab row opens records only (reviewer, fresh, head 027cbeb)

18 Dec. Isolated copy rv11 on :4821, AI_LIVE=off, PLATFORM_IDENTITY=local, the sample firm's Owner (local stand-in), US$0, stopped after.
Walked headless with Playwright (a scratch script, not committed) and with `tests/check_tab_row.ts`. Full review: `review-ui10-r2.md`.

## Journeys (persona: a case officer or the Owner working several records)
1. Main: open leads from links, move around the menu (Home, settings), and come back to a lead by its tab. **Held** (check R1, R2, R9, R10).
2. Alternate: open a case. Its tab reads "Client · case number", and its own pages stay in that tab. **Held** (R3).
3. Cap: 12 tabs, then a 13th from a link. The least recently used one closes, Undo brings it back. **Held** (R6).
4. Cap on other paths: Back to a closed record, Undo after the room was filled again, a typed address with every tab pinned. **Held**: still 12, and no pinned tab closes.
5. Recovery: type a record's address (as if pasted from an email), work in another tab, then open a 13th from a link.
   **Failed**: the typed record closed, not the oldest (review I1).
6. Feedback: after a 13th tab, go on working. **Failed**: the "was closed. Undo" bar never goes, stays over the page while scrolling, and comes back stale after Close all (review I2).
7. Error: the view's page fails (`/_throw`). The lead's tab keeps its typing (IR-12 57/57). **Held**.
8. Phone (390): the row, "+N", "Close all" and the menu stay inside the window, with no sideways scroll. **Held** (P1–P3).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–4 and 7–8 complete |
| Next step obvious | 1 | The tab labels, "Close all" and the menu items read as the mockup |
| Plain words | 1 | The messages say what happened and why (FULL, "cannot come back") |
| Feedback and state | ½ | The Undo message never clears and comes back stale (I2) |
| Correct data | ½ | The LRU order is wrong after a typed address (I1); stored tabs otherwise right |
| Error recovery | 1 | Undo, the confirm before closing unsaved tabs, a view crash kept to its tab |
| Accessibility and screen sizes | ½ | Keyboard, 24 px targets and 390 met; the permanent overlay can hide focus (2.4.11) |
| Speed | 1 | Each tab opened under about 1 s in the walk; check_tab_row ran in a few minutes |
| Visual quality | 1 | The 1440 shot matches `tabs-1440.png` |
| Trust and sources | N/A→1 | No AI and no immigration values; Sample data is labelled |

**7.5/10, below the pass mark (8).** No criterion at 0.

Fixes that raise the score, most valuable first:
1. Clear or dismiss the Undo message (I2).
2. Bump `used` for the tab that becomes active on load (I1).

Not tested: a real screen reader, 200 % zoom by hand, and an intended user's unaided walk (D17 and D20 stay with the founder).
