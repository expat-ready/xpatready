# Journey test: UI-10, the tab row opens records only (reviewer, fresh, round 4, head 11c2dbca)

18 Dec. Isolated copy rv13 on :4823, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0. It was stopped afterwards.
Personas: the sample firm's Owner (`user-R`) and a second staff member (`user-T`) on the same browser tab.
I walked it headless with Playwright, from scratch scripts that I deleted afterwards, and ran `tests/check_tab_row.ts` (63/63). The full review is `review-ui10-r4.md`.

## Journeys (persona: a case officer or the Owner working several records)
1. **Main.** Open leads from links, move around the menu, and come back to a lead by its tab. **Held** (R1, R2, R9, R10).
2. **Alternate.** Open a case. Its tab reads "Client · case number". **Held** (R3).
3. **Cap.** Open 12 tabs, then a 13th. The least recently used tab closes, and Undo brings it back. **Held** (R6, and my W2b).
4. **Cap on Back and on a typed address.** **Held** (R6, R6b).
5. **Feedback.** After a 13th tab, dismiss the message with the keyboard at 1024. The message goes, and focus lands on the shown tab. The button is named "Dismiss message". **Held** (W3).
6. **Hand-over across people (failed in round 3).** The Owner signs out with an Undo message showing, and `user-T` signs in on the same tab and opens a lead. **Held** (W2, R6b sign-out line):
   * the front door shows no message;
   * after the sign-in, there is no notice and no earlier name;
   * the row has one tab;
   * the stored list holds only this person's tabs.
7. **The next person's own Undo.** `user-T` opens 12 more leads and gets their own Undo, which works. **Held** (W2b).
8. **Phone (390).** The row, "+N" and "Close all" stay inside the window. **Held** (P1–P3 in the check).

## Break pass
* 13 leads opened back to back at machine speed, with no pause: the closed tab's message read "Lead · Work" (review N1). This is not reachable at a person's pace; with 150 ms per page, the labels were right.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–8 complete |
| Next step obvious | 1 | Labels, "Close all", the tab menu and Undo, as in the mockup |
| Plain words | 1 | Messages say what closed and why; "Dismiss message" |
| Feedback and state | 1 | The message ends when it is dismissed or replaced, when its tab closes, or on a change of person |
| Correct data | 1 | No previous person's tab reaches the next person's stored list (W2) |
| Error recovery | 1 | Undo on a link and on Back; asks before closing an unsaved tab |
| Accessibility and screen sizes | 1 | Keyboard dismiss keeps focus on the strip; 1024, 1440 and 390 hold |
| Speed | 1 | Each tab opened in under about 1 s |
| Visual quality | 1 | The rows at 1024 and 1440 match `tabs-1440.png`, with ellipsis on long labels |
| Trust and sources | 1 | No AI and no immigration values; Sample data is labelled |

**10/10. It passes (8 or more, and no criterion at 0).**

Not tested:
* a real screen reader;
* 200 % zoom by hand;
* an intended user's unaided walk (D17 and D20 stay with the founder).
