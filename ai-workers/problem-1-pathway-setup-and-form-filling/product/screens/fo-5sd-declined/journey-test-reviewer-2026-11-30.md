# Journey test: FO-5sd Declined state (reviewer, 30 Nov 2026)

Commit `310012d0bff0496cd708f1db2aab5dcd75da9a16`. The isolated copy was built from a detached worktree at that commit (port 4579, its own web build). Headless Playwright replayed person-like steps (clicks, Tab and Enter, reading the text on screen). Sample data only.

## Journeys
1. **Owner, main path.** Client Amira declined version 1 with a long Arabic and English reason. Open the retainer at 1024 px: the panel reads "Amira Sample declined version 1 on Nov 30, 2026, 5:06 a.m. Their reason: …" in full, then the next step. Tab reaches Edit (14 stops after the shell); Enter opens the form. No sideways scroll at 1024 or 512 px (1024 at 200 %). **Held.**
2. **Owner, prospect card.** The card reads "Declined · Version 1 · Declined on <date>: “<reason>” · Open the retainer". At 400 px there is no sideways scroll. **Held.**
3. **Read-only staff and billing staff, same retainer.** Both see the reason and the date, and **no Edit button**, yet the panel tells them "Edit and resend makes version 2". **Fails (review Finding 1).**
4. **Slow network.** While loading, the panel reads "… declined version 1." with no date and no reason, then grows. **Minor (Finding 2).**
5. **Recovery and next screen.** Edit makes version 2 as a Draft, and the panel goes away. Resend, then the client declines again with another reason: the page and the card show version 2's reason and date, and version 3 as the next step. Back + reload keeps it. **Held.**
6. **Wrong firm.** Firm B: the API answers 404 and the page shows no name and no reason (builder's check, rerun 18/18). **Held.**
7. **Error input.** A 503-character reason is refused by the door (422, the 500 limit, FO-5d). A 480-character reason is kept word for word. **Held.**

## Data underneath
`fo_signer`: version 1 CLIENT declined with reason 1; version 2 CLIENT declined with reason 2; FIRM rows untouched. The screen reads the newest request only. Nothing else changed (read-only screen).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2, J5 |
| Next step obvious | ½ | Clear for editors; told to roles that cannot do it (J3) |
| Plain words | 1 | "declined version 1 on …", "No reason given." |
| Feedback and state | ½ | Text changes while loading (J4) |
| Correct data | 1 | Version 2 reason and date match the database (J5) |
| Error recovery | 1 | Reload and back hold; the 422 limit is enforced upstream |
| Accessibility and screen sizes | 1 | axe 0 at any impact; 400/512/1024/1440 px; keyboard to Edit |
| Speed | 1 | Reason visible 175 ms after navigation |
| Visual quality | 1 | Warn notice, wraps long and RTL text, team look |
| Trust and sources | 1 | The client's own words, quoted, named and dated |

**8.5 / 10, no 0: pass.** To raise it: (1) gate the edit sentence on `mayEdit` (+½); (2) hold the panel until the signing state settles (+½).

## Could not test
A real screen reader; an intended user's unaided walk (D17/D20, founder); j_55 34/34 (waits on #4369 and the qa j_55 fix, as agreed with the tech lead).
