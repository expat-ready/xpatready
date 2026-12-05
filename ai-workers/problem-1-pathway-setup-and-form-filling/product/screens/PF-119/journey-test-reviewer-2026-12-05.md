# Journey test, reviewer role: PF-119 part 2 (R1.119: the Integrations status page), 5 Dec 2026

Head: `db997df22f858fc086ad93fcdaadcb1fd8bd9870`. Isolated copy pf119r on :4486 (never :4400), live AI off, US$0.
The service states are Sample rows written into the store (the builder's script), since no real outside service fails
on a copy. Headless Playwright stood in for the visible browser; I read only what the page shows.

## Journeys (persona: our Platform Owner, unless named)
1. **Main:** "Which outside service is broken and what do I do?" Open Platform > Integrations from the menu, find File
   storage reading Not working, read its last error and what to do. Held: one row per service, state in words with an
   icon, error time and words, "Tell the engineer: the last error says what failed…".
2. **Alternate:** the store changes; press Refresh. Held: one more GET, the row reads Working, the what-to-do box goes,
   the last error stays, "List read again at …" in the status line.
3. **Every state:** Working, Not working, Stand-in on this copy, Not set up, Not checked yet, and a row whose checks
   stopped (Not working + out-of-date words). Held, each with what to do when not Working.
4. **Empty:** the API lists no service. Held: "No outside services are listed on this server."
5. **Error:** the API fails on first load (Retry notice) and on Refresh (rows kept, failure said). Held; the failure is
   said twice (review Nit 2).
6. **Wrong role:** Billing operations member: no menu entry, typed URL shows the no-key words, API 403. Support member
   reads the page. Held.
7. **Recovery:** reload, double click Refresh (2 GETs, nothing else). Held.
8. **Keyboard only:** Tab to Refresh, Enter re-reads. Held.

## Automated replay
`tests/check_pf119_integrations_browser.ts`: 15/15 PASS on my copy (axe WCAG 2.2 A/AA 0 at 1440 and 1024). My own
pass: 400, 1024, 1440 px and 200 % zoom, no sideways scroll, no console error. Data underneath: rows read from the store
unchanged by the page (checked times equal before and after Refresh); no write sent.

## Break it
Double click, failed refresh, empty list, missing key by URL: no defect beyond the Nits in `review-part2.md`.
Not applicable: duplicates, two tabs saving, hostile file (the page writes nothing).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1 |
| Next step obvious | 1 | What to do on every not-Working row |
| Plain words | ½ | Plain, but "pg-boss" fact and ISO time in the stale error (Pre-existing 1, 2); fact order varies (Nit 1) |
| Feedback and state | 1 | Status line on read, refresh and failure |
| Correct data | 1 | Page words equal the API's `stateWords` (I1); no write |
| Error recovery | 1 | Failed refresh keeps rows; Retry on failed load |
| Accessibility and screen sizes | 1 | axe 0, keyboard, list/heading semantics, 400-1440 px, 200 % zoom |
| Speed | 1 | One request for the list; page shown at once on the copy |
| Visual quality | 1 | Team pills and notices, aligned three columns (1440 shot) |
| Trust and sources | ½ | Time of each read and check shown; Sample rows only, no real failure seen |

**9/10, pass** (8 or more, no 0). To raise: order the facts and word the part 1 facts plainly.

Not tested: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder).
