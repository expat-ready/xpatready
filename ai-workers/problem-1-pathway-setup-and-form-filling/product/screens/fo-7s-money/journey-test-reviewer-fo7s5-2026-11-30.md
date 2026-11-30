# Journey test (reviewer): FO-7s5 Send statement and Money › Exports, 30 Nov 2026

Reviewer role, commit `ec24e41951731b2426c27060dab5c596b42e92f5`. Isolated copy `rev_fo7s5` on :4443 (never :4400), Sample firm, `AI_LIVE=off`. The browser was Chromium from `acceptance/lib/launch-options.cjs`, run headless by script (no visible pane in this environment). The builder's suite was replayed (27/27), plus my own probe. Review: `review-fo7s5.md`.

## Journeys
1. **Main (Billing person):** Client B → Money → Send statement… → Everything → Send.
   * Expected: "Statement sent to Client B", one audit line.
   * **Held:** SENT, focus on the result, no second Send, `statement.sent` +1.
2. **Alternate (dates):** Dates, with the to before the from.
   * Expected: refused at the field, nothing sent. **Held:** "The to date is before the from date.", Send off, 0 requests.
3. **Trust on vs off:** trust Unanswered gives no trust block or word; trust Yes with CAD 1,500 and USD 50 deposits gives two Trust blocks.
   * **Held:** 4 blocks, closings equal the API's, "2,055.50" appears nowhere.
4. **Exports main:** Money → Exports → this month → Start export → Download Payments.
   * **Held:** Preparing ("Still preparing…") about 2 s, then Ready, 7 files with row counts. The CSV holds this run's payment as `1000.00,,CAD`.
5. **Empty:** January 2001. **Held:** every file says "No records in this period"; the Payments CSV is its header only.
6. **Error (bad input):** no file ticked; to before from; from empty.
   * **Held:** "Choose at least one file.", "The last day is before the first day.", "Choose the first day of the period."
7. **Error (refused send):** a client with no email address → Send in Everything.
   * **Failed:** the API answers 422 "… has no email address on file: add one first. Nothing was sent.", but the panel shows nothing. In Dates the words sit under the To date field (review I1).
8. **Wrong role:** Case Officer.
   * **Held:** no Exports item and "You do not have access to exports"; no Send statement button; the send API answers 403.
   * A person in another firm gets "Export not found", and the file answers 404.
9. **Recovery:** link expired (request dated 8 days back), reload, Back.
   * **Held:** Download says "This link has expired. Start the export again.", the file answers 410, and a later visit says the same.
   * Back from Ready returns to the start form.
10. **Across the boundary:** "Start another export" returns to the form; the panel's Close and Escape return focus to "Send statement…".

## Automated replay
* Suite `check_fo7s5_statements_browser.ts`: 27/27 on my copy.
  * axe WCAG 2.2 A/AA: 0 serious or critical, at 375, 1024 and 1440 px.
  * No sideways scroll; no page error.
* My probe: 200 % zoom (720 and 512 CSS px at scale 2) shows no sideways scroll on Exports or the panel. The keyboard order on Exports is the menu, From, To, the 7 boxes, then Start export.
* The only console errors are the expected 422 resource lines.

## Data underneath
* One `statement.sent` audit line per send, and the body is `{"period":"EVERYTHING"}` only.
* The CSV amounts are in their own currency, and the export's row counts match the files.
* The server enforces the keys: 403 on send without `invoice:issue`, 404 on another firm's export.

## Break it (short)
* A double click on Send: one request (guard `sending.current`).
* A malformed `?export=` is ignored.
* Another firm's id gives the same not-found.
* Long names wrap (`[overflow-wrap:anywhere]`).
* Findings: I1 (Major, error swallowed). Minor: mixed date formats (N2); the preview heading overclaims (N1).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 4, 5 |
| Next step obvious | 1 | one primary per panel; "Start another export" |
| Plain words | 1 | state words, no codes; small date-format mix (N2) |
| Feedback and state | ½ | the states are drawn, but a refused send in Everything shows nothing (I1) |
| Correct data | 1 | closings equal the API's; CSVs in their own currency |
| Error recovery | ½ | local errors at the field; the API's `to` refusal is lost (I1) |
| Accessibility and screen sizes | 1 | axe 0 serious, keyboard, 3 widths, 200 % |
| Speed | 1 | ready in about 2 s; paged preview |
| Visual quality | 1 | `fo7s5-exports-ready-1440`, `fo7s5-statement-panel-1440` |
| Trust and sources | 1 | Sample wording and expiry marked; the server's figures |

**9/10, pass (no 0).** To raise it: fix I1 (both ½ criteria).

## Not tested
* A real screen reader, and an intended user's unaided walk (D17, D20 stay with the founder).
* HELD and NOT_SENT in a browser.
* A Failed export.
