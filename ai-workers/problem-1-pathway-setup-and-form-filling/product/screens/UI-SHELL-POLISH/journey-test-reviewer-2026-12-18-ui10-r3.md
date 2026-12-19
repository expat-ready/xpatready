# Journey test: UI-10, the tab row opens records only (reviewer, fresh, round 3, head e14184d)

18 Dec. Isolated copy rv12 on :4822, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0, stopped after. Personas: the sample firm's Owner (`user-R`) and a second staff member (`user-T`) on the same browser tab.
Walked headless with Playwright (a scratch script, not committed) and with `tests/check_tab_row.ts` (62/62). Full review: `review-ui10-r3.md`.

## Journeys (persona: a case officer or the Owner working several records)
1. **Main.** Open leads from links, move around the menu (Home, settings), and come back to a lead by its tab. **Held** (R1, R2, R9, R10).
2. **Alternate.** Open a case. Its tab reads "Client · case number", and its own pages stay in that tab. **Held** (R3).
3. **Cap.** Open 12 tabs, then a 13th from a link. The least recently used tab closes, and Undo brings it back. **Held** (R6).
4. **Cap on Back.** Go Back to a closed record with 12 open. The least recently used tab closes, with Undo, and Undo restores it. **Held** (W1).
5. **Recovery.** Type a record's address, reload, work in another tab, reload again, then open a 13th tab. The oldest tab closes; the typed tab stays. **Held** (W4, R6b).
6. **Feedback.** After a 13th tab, dismiss the message with ×. **Held**, but focus falls to `<body>` (review N1).
7. **Hand-over across people.** Sign out with an Undo message showing; another staff member signs in on the same tab and opens a record. **Failed**:
   * the earlier person's "“Lead · … Sample” was closed. Undo" message comes back;
   * Undo puts that person's lead tab into the new person's row and stored list (review I1).
8. **Phone (390).** The row, "+N", "Close all" and the menu stay inside the window, with no sideways scroll. **Held** (P1–P3).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–6 and 8 complete |
| Next step obvious | 1 | Tab labels, "Close all", the six-item menu and the Undo link, as in the mockup |
| Plain words | 1 | Messages say what closed and why |
| Feedback and state | ½ | The message can be dismissed and is withdrawn with its tab, but it outlives a sign-out (I1) |
| Correct data | ½ | The used order is right over reloads; a previous person's tab can join the next person's stored list (I1) |
| Error recovery | 1 | Undo on a link and on Back; asks before closing an unsaved tab |
| Accessibility and screen sizes | 1 | Keyboard, 24 px targets, the 390 layout and a dismissable message; the focus loss is a Nit (N1) |
| Speed | 1 | Each tab opened in under about 1 s |
| Visual quality | 1 | The 1440 shot matches `tabs-1440.png` |
| Trust and sources | 1 | No AI and no immigration values; Sample data is labelled |

**9/10. It passes the mark (8), and no criterion is at 0.**
The review still blocks on I1: it shows one person's record name to the next person on a shared computer.

Fixes that raise the score, most valuable first:
1. Clear the Undo message on Sign out and on a change of person, or treat Undo as live only while its new tab is open (I1).
2. Move focus to the shown tab when the message is dismissed (N1).

Not tested:
* a real screen reader;
* 200 % zoom by hand;
* an intended user's unaided walk (D17 and D20 stay with the founder).
