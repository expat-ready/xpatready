# Journey test (fresh reviewer): FO-7s5 Send statement and Money › Exports, 30 Nov 2026

**Setup:**
* Reviewer role, head `c602f6aa297de917d47c7beaa6693c7ee09a9671`.
* Isolated copy `fresh_fo7s5` on :4448 (never :4400), Sample firms, `AI_LIVE=off`, US$0.
* Chromium from `acceptance/lib/launch-options.cjs`, headless by script. There is no visible pane in this environment.

**What ran:**
* The builder's suite, 5 runs.
* My probes (scratchpad `fresh/probe.cjs`, `fresh/race.cjs`; not committed).

Review: `review-fo7s5-fresh.md`.

## Journeys
1. **Main (Billing person):** Client B → Money → Send statement… → Everything → Send.
   * **Held:** "Statement sent to <client>", one `statement.sent` line, no second Send.
   * Focus lands on the result 32 of 32 times in my probe, but the suite's focus check failed once in 5 runs (review N1).
2. **Alternate (Dates):** a to date before the from date.
   * **Held:** "The to date is before the from date.", Send is off, 0 requests.
3. **Trust off vs on:**
   * **Held:** with trust Unanswered there is no trust block or word.
   * With trust Yes and deposits of CAD 1,500 and USD 50, there are 4 blocks, each in its own currency, and no sum across currencies.
4. **Exports main:** Money → Exports → this month → Start export.
   * **Held:** Preparing, then Ready in about 2 s, with 7 files and row counts.
   * The Payments CSV holds this run's payment in CAD.
5. **Empty:** January 2001.
   * **Held:** every file says "No records in this period", and the CSV is its header only.
6. **Error (refused send):** a client with no email address, Everything.
   * **Held:** the banner says "… has no email address on file: add one first. Nothing was sent.", and 0 audit lines are written.
7. **Error (outage):** the shortfall read is forced to 500.
   * **Held:** the page says "Could not load every file choice. Reload the page to try again.", with no trust word and 6 files.
   * A forced 409 on Start gives "This export could not start. Start the export again." The next Start uses a new id, and the export queues.
8. **Wrong role:** a Case Officer.
   * **Held:** no Exports item, and the page says "You do not have access to exports".
   * Another firm's person gets "Export not found", and the file answers 404.
9. **Recovery:**
   * **Expired link: held.** Download answers 410 and the page says "This link has expired. Start the export again."
   * **Damaged `?export=` address: held.** The page says "Export not found", with Start another export.
10. **Across the boundary:** "Start another export" returns to the form; Escape closes the panel and returns focus to "Send statement…".

## Automated replay
* **Suite `check_fo7s5_statements_browser.ts`:**
  * Runs 2, 3 and 5: 30/30.
  * Run 1: 29/30 (the focus check, N1).
  * Run 4: stopped at step 27. My concurrent curl sign-in replaced the suite's session for that user, so this was not the product.
* **axe WCAG 2.2 A/AA:** 0 serious or critical issues, on the panel and the export states at 375, 1024 and 1440 px.
* **Zoom:** at 200 % (720 and 512 CSS px), no sideways scroll on Exports or the panel. No page errors.

## Data underneath
* **Audit:** `statement.sent` +1 per send, and 0 on a refusal.
* **Jobs:** one job per form (5 clicks give 1 job).
* **CSV contents:**
  * Rows carry their own currency.
  * Sample-solo's Payments header still has `received_into` while trust is off (P1, gap G17, FO-7r).

## Score (QUALITY.md journey score)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 4 and 5 |
| Next step obvious | 1 | one primary per surface; Start another export in every state |
| Plain words | 1 | no code words; neutral outage line |
| Feedback and state | 1 | Preparing, Ready, Failed, Expired, sent, held, refused |
| Correct data | 1 | closings equal the API's; CSV rows match |
| Error recovery | 1 | 409 gives a new id; damaged address; expired link |
| Accessibility and screen sizes | ½ | axe 0 serious, keyboard, zoom; intermittent focus miss after send (N1) |
| Speed | 1 | Ready in about 2 s; preview paged by 200 |
| Visual quality | 1 | `fo7s5-exports-empty-1440`, `panel-1024` |
| Trust and sources | 1 | Sample marked; no AI |

**9.5 / 10: pass** (8 or more, no 0). To raise it: fix N1, focusing in an effect on `done`.

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* A Failed export in the browser.
