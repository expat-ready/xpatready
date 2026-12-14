# Journey test: CP1-PORTAL-Q (R1.62, client portal: the questionnaire door), reviewer, 13 Dec 2026

Head `5ed059ab4adbf77f253adcb6c2e8ebbf71e62275`. Copy :4438 (fresh database for each run), never :4400. Sample family from `tests/runtime/cp1-family.ts`. US$0, live AI off.

## How it was walked
* A headless Playwright script, used like a person: open Home, Tab to the to-do, press Enter, answer, Tab to "Save and continue", press Enter. It was not a visible browser: no headed display in this cloud session.
* Data checks went through the API and SQL.
* The builder's journeys were rerun as the automated replay: 26/26 (API), and 18/18 (browser, `JOURNEY_STRICT=1`, axe at 375 and 1440 px).

## Journeys (persona: the signed-in client, Client A, the principal)
1. **Main path: answer what my firm is waiting for.**
   * Steps: Home, Tab to the "To answer" to-do, Enter.
   * Result: **held**. The to-do is reached by Tab and opens `questions?part=5` in 165 ms. The heading "National identity document" is the to-do's own part, and it is the same part the family link opens (browser B2). The tab title is "Your questions · Sample immigration firm".
2. **Main path, continued: save.**
   * Steps: Space on "Yes", Tab to "Save and continue", Enter.
   * Result: **held**. "✓ Saved". "Yes" reveals four follow-up questions, and the error summary names each one with "or leave it for now", as the family link does.
   * Data: the answer is stored once, as `user-P`, channel `questionnaire`. It shows on the family link's view and leaves Still needed (API Q4).
3. **Alternate: the overview.**
   * Result: **held**. "0 of 85 parts done", "Start", the parts person by person with their states, back links to the case and to cases.
   * Two wording slips: the heading is "Client questionnaire" (review N1), and the case is named by its reference, not the portal's case number (N3).
4. **Privacy: the spouse is private.**
   * Result: **held**. Only the spouse's progress shows and no "Send to" button (B4). Saving, adding a row or "none apply" on the spouse gives 403 in words.
5. **Wrong person.**
   * Result: **held**. Client B, on Client A's case, on every door (read, answer, relative answer, reconfirm, add row, relative add row, remove row, none-apply) gets 404. With no session: 401. An own-link session or the `x-actor` header: 401.
   * The browser shows "We can't find that case". Only read and answer are covered by tests (review I1).
6. **Error: the portal is off, or the case is closed.**
   * Result: **held**: the one 404 on read and on save (Q1, Q8, B5).
7. **Recovery.**
   * Reload on `?part=3` keeps the part.
   * A garbage `?todo=` falls back to the overview with no error.
   * A stale save gets the family link's 409.
8. **Across the boundary: back to the case.**
   * Result: **held**. "← Your case" returns to the case page, where the item has left Still needed (B3).
9. **No side effects.**
   * Result: **held**: no `person_link`, demo message, outbox or email rows are added, and the family link and the adult's own link still open (Q7).

## Break-it pass
* Non-English text was typed into an answer field: no error.
* 200 % zoom at 1280 px: no sideways scroll.
* `?mode=agent` on the portal door still returns the client's view.
* A case closed between the portal's check and the save still takes that save. The family link already allows saves on closed cases (review P1, pre-existing).
* No console or page errors.

## Score (0, ½ or 1, with evidence)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2: to-do → part → saved → leaves Still needed |
| Next step obvious | 1 | one primary "Save and continue"; "Start" on the overview |
| Plain words | ½ | "Client questionnaire" shown to the client; reference vs case number (N1, N3) |
| Feedback and state | 1 | "✓ Saved", error summary per field, part states |
| Correct data | 1 | stored once, same as the family link; 409 on stale |
| Error recovery | 1 | reload keeps the part; bad to-do falls back; one 404 |
| Accessibility and screen sizes | 1 | keyboard path; axe clean at 375 and 1440 px; 200 % zoom fine |
| Speed | 1 | Home 650 ms, to-do → part 165 ms |
| Visual quality | 1 | portal frame; screenshot at 1024 px is clean |
| Trust and sources | 1 | officer-recorded answers keep their marks; Sample banner; no AI |
| **Total** | **9.5 / 10** | the wrong-person journey held by hand on all 10 doors; tests prove it on only 2 (review I1, a test gap, not a journey failure) |

**Verdict: pass (9.5, no 0).** Fixes that would raise it: test every door's refusal (review I1); "Your questions" and the case number in portal mode (N1, N3).

## Not tested
A real screen reader; a visible browser; an intended user's unaided walk (D17/D20 stay with the founder).
