# AG9-REQUEST: journey test, fresh reviewer 2, 12 Dec 2026 (head cca35548b2)

I ran this on an isolated copy, `fresh2_ag9` on :4455 (never :4400), on Sample cases only. Cost: US$0.

## Journeys (persona: the case officer)
1. **Ask for one document by a date.** Keyboard steps: ⋯ → Request… → a past date → refused in words → a date ahead → Enter. The line reads Requested with "Due <date>", and one `document.requested` is written. Proved by browser B1 pass and fail, 21/21.
2. **Ask for everything missing.**
   * For one person (browser B2): the dialog says "3 documents will be asked by this date". Afterwards the panel says what was done and that the principal, who has no link, was not emailed. Focus goes back to the button.
   * For the whole case (B4 and my walk): the button "Request all missing for everyone (7)" matches the server's count.
   * The same date again asks nothing new, and the dialog says so before anything is sent.
3. **Add an Other document.** My walk at 1024 px, by keyboard, with a long accented and Japanese name.
   * The line was added and requested, due 26 Dec 2026, on that person's list only.
   * The same name in different letter case gave 409 in words, and nothing was added.
   * An upload to the line gave 201, and the line went to Received.
4. **Wrong role:** another firm gets 404 and a client gets 403 (RQ4).

## Data underneath
* Each line asked writes 1 event with the due date, checked by SQL: `module_event`, `payload->>'dueOn'`.
* My walk wrote 1 Other row and 1 event.
* The audit line is +1 per line (RQ1). A received line is left unchanged (RQ2).

## Break it
* Duplicate Other name: 409.
* Past date: 422.
* Same date pressed twice: no event and no email.
* A line changed between the two reads: left out (RQS), and the update holds the state it read.

## Findings
Nit 2 in fresh-review-2.md: "Change due date…" with the same date closes silently. Pre-existing P-1: `/api/demo/status` answers 403 for staff and logs a console error.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All journeys done |
| Next step obvious | 1 | The buttons sit beside each person; the dialog says how many will be asked |
| Plain words | 1 | Refusals are server words in plain English |
| Feedback and state | ½ | A same-date change gives no message (Nit 2) |
| Correct data | 1 | SQL checks above |
| Error recovery | 1 | Past date and duplicate are refused in words; nothing changed |
| Accessibility and screen sizes | 1 | axe clean at 375, 1024 and 1440 px; no sideways scroll; keyboard-only path; 200 % zoom read |
| Speed | 1 | Panel ready in about 1.2 s |
| Visual quality | 1 | The dialog fits at 375 and 1024 px |
| Trust and sources | ½ | The email words and the 14-day default are Sample (in the code), and the screen does not label them as such |

**9/10, pass.**

## Could not test
A real screen reader, an intended user's unaided walk (D17 and D20 stay with the founder), and a real email provider.
