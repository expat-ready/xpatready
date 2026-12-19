# Journey test: ELIG-OFF-CASE (R1.80). Fresh reviewer, 18 Dec

Head 9d32fdbbcda5340469d8a44f6181e737fee49b9e. I ran it on an isolated copy, `screens_rvf` on :4447 (`PLATFORM_IDENTITY=local`), and stopped the copy afterwards. I set it up with the row's own Done-when test, which passed 20/20: the Visitor visa release, the M3 gates, a case with one stored case check run, and a Sample lead. I walked it in Playwright (headless Chromium, the project's launch options) with axe-core. Live AI was off and the cost was US$0.

## Journeys (case officer, unless named)
1. **Main.** A case officer opens a case that has a stored eligibility result.
   * Expected: the case shows no eligibility answer, link or score.
   * Held at 1440, 1024 and 400 px. No match for `eligib|case check|qualif|can't tell yet|score|pass mark` in `main`. No link to `/eligibility`. Documents is still drawn.
   * axe found 0 violations at all three widths. There was no sideways scroll. The title appeared in about 1 s.
2. **Keyboard only.**
   * Held: 120 Tab presses on the case found 57 distinct stops, and none was on a case check element or link.
3. **Old address, as from a bookmark.** `/cases/<id>/eligibility?x=1#documents`
   * Expected: it lands on the case and keeps the query and the section.
   * Held: it went to `/cases/<id>?x=1#documents`, and the tab title reads "C-2026-00001 · ExpatReady · Cases".
4. **Recovery.** Back after the redirect, then reload.
   * Held: Back goes to `/cases` (the redirect replaced the history entry, so there is no loop). Reload stays there.
5. **Error: an unknown id of the right shape at the old address.**
   * Expected: Page not found.
   * Held: the heading is "Page not found". The address becomes `/cases/<id>`: it redirects first, then that route's guard answers. This is review Nit 2.
6. **Error: a malformed id at the old address.**
   * Held: Page not found, at its own address.
7. **Wrong role: a client actor at the old address.**
   * Held: the client is sent to sign-in, and no eligibility word shows.
8. **The case timeline (Notes) after a stored run.** I checked this through the API, signed in as the Owner (the test's step).
   * Held: there are lines, and none of them names a case check run or an override.
   * In the browser, the Notes panel asks for a staff sign-in on this copy.
9. **Across the boundary: the lead's assessment (the AG-03 qualifier).** I checked this through the API (the test's step).
   * Held: it lists the programs it can assess, a run gives 201 with its result, and the history has the run with an outcome.

## Data underneath
* The stored case run is still in `assessment`, and `GET /runtime/cases/:id/assessments` returns it whole.
* Nothing was deleted, and no migration was changed.

## Break it
* A query and hash on the old address are kept.
* Back and reload cause no loop.
* Unknown and malformed ids give Page not found.
* A client by URL gets no answer.
* I found no Blocker or Major.
* Console: some 403 errors appear on the case page. On this copy these are the staff-only reads (Notes) and the demo status. Earlier review Pre-existing 5 noted these; they are not from this diff.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J3 |
| Next step obvious | 1 | The old address opens the case itself |
| Plain words | 1 | No word of the check is left; nothing new is written |
| Feedback and state | 1 | The redirect is immediate, with no empty or error page |
| Correct data | 1 | The stored run is kept; the API reads it; the timeline is filtered |
| Error recovery | ½ | Page not found holds, but an unknown id's address is rewritten (Nit 2) |
| Accessibility and screen sizes | 1 | axe 0 at three widths; keyboard; no sideways scroll |
| Speed | 1 | Title in about 1 s |
| Visual quality | 1 | Documents is drawn without the card, with no gap left |
| Trust and sources | 1 | No AI; the lead's assessment keeps its result and disclaimer (API) |

**9.5/10, pass** (8 or more, and no criterion at 0).

## Could not test
* The Notes panel and the lead's Assessment panel in a browser (staff sign-in with an authenticator on this copy). Both were covered through the API.
* A real screen reader.
* An intended user's own walk (D17 and D20 stay with the founder).
