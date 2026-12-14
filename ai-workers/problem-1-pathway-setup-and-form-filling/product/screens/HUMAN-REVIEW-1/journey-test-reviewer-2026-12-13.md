# Journey test (reviewer): HUMAN-REVIEW-1, a Human review on "Data requests to us" (13 Dec 2026)

This is the reviewer's own walk. Commit b16197f4 ran on an isolated copy on :4437, which was started with `isolated.sh hr1walk 4437 start --ttl 20 …` and stopped in the same command. Playwright Chromium ran headless at 1440 px with axe (WCAG 2.0, 2.1 and 2.2 A/AA). The walk script was kept in scratch and not committed. Data is Sample; live AI was off; cost US$0. The persona is ExpatReady's Platform Owner, who holds `system/compliance:dsr-manage`.

## Journeys
1. **Main.** Goal: "A person asked for a human to check their eligibility score; log it and close it." Steps: Log a request, Type Human review, Result to review, Reference, name and email, Log; then open the request, Start work, Mark completed with Outcome Changed and What was done.
2. **Error.** Send with the review fields empty, then send a 201-character reference.
3. **Error.** Mark completed with no outcome, then with no outcome and no "What was done".
4. **Recovery.** Double click "Mark completed", then reload the completed page.
5. **List.** The new request is listed as "Human review". Widths 1024 and 400 px.
6. **Keyboard.** Log a review of an AI-read value from the keyboard: Enter, Tab and typing only.
7. **Wrong role.** Platform Support, who does not hold the key, opens the register.

## What held (evidence)
* **J1:** logged in about 2.8 s, typing included. The request page shows "To review: An assessment's result or score" and the reference, including non-English text (`révision demandée 日本`). In the database: `HUMAN_REVIEW|PENDING|ASSESSMENT_RESULT|…|30 days`, steps `RECEIVED`, one audit line. After completion: `COMPLETED|CHANGED`, steps `RECEIVED,STATUS_CHANGED,STATUS_CHANGED`, and the page shows "Outcome: Changed" and "Moved to Completed."
* **J2:** "Choose what is to be reviewed: an assessment's result or a value an AI assist read." and "Give a reference to the result, such as a case number and the field or score." appeared, focus moved to Result to review, and nothing was written. The long reference got "This is too long: at most 200 characters." on the Reference field.
* **J3:** "Say whether the result was kept or changed." appeared, focus moved to Outcome, and the status stayed IN_PROGRESS. With both fields empty, only "What was done: This is required." showed first (review Nit 1).
* **J4:** the double click wrote one step only. After a reload the outcome was still shown.
* **J5:** listed as "Human review". No sideways scroll at 1024 or 400 px, on the list or on the request page.
* **J6:** Tab after Type lands on Result to review, and Enter sends; the AI-read review was logged.
* **J7:** Support sees the page frame and the API's 403 words, never the register.
* **Accessibility:** axe found 0 violations on the log dialog, the request page (pending and completed), the complete dialog and the list.
* **Errors:** no page errors. The only console lines were the expected 422 and 403 network answers.

## Break-it pass
I ran a double click, non-English text, a 201-character reference, the wrong role, a reload, and direct SQL writes (in the check). I found no Blocker or Major. The only Minor is the one-error-at-a-time dialog (Nit 1).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: logged and closed with an outcome |
| Next step obvious | 1 | Start work, then Mark completed; the review fields appear only for Human review |
| Plain words | 1 | "Result to review", "Outcome of the review", Kept or Changed |
| Feedback and state | 1 | "Moved to Completed.", status chip, steps list |
| Correct data | 1 | The database matches what was entered; one step per move; the audit line names the outcome |
| Error recovery | ½ | The words are clear, but the outcome error waits for a second send (Nit 1) |
| Accessibility and screen sizes | 1 | axe 0; 400, 1024 and 1440 px; keyboard log |
| Speed | ½ | Nothing felt slow, but LCP and CLS were not measured against STANDARDS §9 |
| Visual quality | 1 | Screenshots J1, J2 and J5: the register's own look |
| Trust and sources | 1 | "30 days after receipt; our own reminder"; Unconfirmed: no counsel on the register page |
| **Total** | **9/10** | **Pass** (8 or more, no 0) |

## What would raise the score
1. Check the outcome on the client before sending (Nit 1).
2. Run the replay with `JOURNEY_STRICT=1` to measure LCP and CLS.

## Not tested
200 % zoom (400 px width was used instead), a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).
