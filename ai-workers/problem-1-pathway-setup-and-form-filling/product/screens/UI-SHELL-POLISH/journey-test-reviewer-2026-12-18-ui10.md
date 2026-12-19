# Journey test (reviewer role): UI-10, the tab row opens records only

18 Dec, head c2f59a7784338d32391e47872d35dc70c1a4a4a0. Isolated copy rv10 on :4820 (AI_LIVE=off, PLATFORM_IDENTITY=local), the sample
firm's Owner, Sample leads and one Sample case, US$0. Walked with a headless Playwright script (scratch, deleted), plus `check_tab_row.ts` (55/55).
Findings are numbered as in `review-ui10.md`.

## Journeys (persona: the firm's Owner)
1. **Main.** Home, then Leads from the menu, then a lead from the list. Expected: a tab "Lead · name". Seen: yes, in 1.2 s; Back shows the list with the tab
   kept, and Forward shows the lead again.
2. **Alternate.** From a lead, Cases from the menu. Expected: the page is replaced, the lead's tab stays and is not shown. Seen: yes.
3. **Many.** Four leads open. Expected: "Close all" at 28 px, at the right end. Seen: 69 × 28 px at x 1359; it closed all four and the view (/cases) stayed.
4. **Cap.** Thirteen leads (`check_tab_row` R6). Expected: the LRU tab closes, with Undo. Seen: yes. Not held on Back, on Undo after changes, or on reload (I2).
5. **Error.** Closing a tab with unsaved changes (R8). Expected: a question first. Seen: yes, and the tab stays on Cancel.
6. **Screen sizes.** 1024 px: no sideways scroll. 390 (P1 to P3): settings make no tab; "+N" and "Close all" show; the menu stays inside the window.
7. **Keyboard** (R10): the row is one Tab stop; Shift+F10 opens the menu; Escape gives focus back to the tab. "+N" does not take focus into its list (N2).
8. **Across the boundary.** An employer's LMIA file, then a second one. Expected: two tabs. Seen: one tab, taken over (I1).

## Data underneath
sessionStorage `xr.workspace.v1:*` holds one view plus the record tabs, and the pin is kept (R5). No server data is written by the row. Not applicable: audit lines and roles.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1-3, 5 |
| Next step obvious | 1 | the row, "Close all", the menu, matching the mockup |
| Plain words | ½ | the labels are right; an LMIA file reads "Clients and cases" (I1) |
| Feedback and state | ½ | the Undo message is shown, but the cap breaks by Back and Undo (I2) |
| Correct data | ½ | two LMIA files share one tab (I1); 13 tabs after Back (I2) |
| Error recovery | 1 | Undo; the question before discarding |
| Accessibility and screen sizes | ½ | 24 px × and 28 px Close all; keyboard row; "+N" focus (N2); axe and 200 % zoom not run |
| Speed | 1 | a lead opens in 1.2 s with its code loading |
| Visual quality | 1 | the 1440 shot matches `tabs-1440.png` |
| Trust and sources | 1 | "Sample data" banner; no AI on this screen |
| **Total** | **8 / 10** | pass (8 or more, no 0) |

Fixes that would raise the low scores, most valuable first: I2 (one room-making path), I1 (LMIA key), N2 (focus into the "+N" list).
Not tested: a real screen reader, axe on each state, JOURNEY_STRICT budgets, 200 % zoom, and an intended user's unaided walk (D17 and D20 stay with the founder).
