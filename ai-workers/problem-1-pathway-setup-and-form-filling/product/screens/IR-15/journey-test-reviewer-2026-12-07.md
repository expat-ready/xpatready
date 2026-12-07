# IR-15 journey test: reviewer, 7 Dec 2026 (commit 8283799ca2)

The reviewer's journey test (journey-test skill, reviewer role) of IR-15 "the app's own confirm dialog in place of the browser's confirm". It ran on an isolated copy `rev_ir15` on :4791 (`AI_LIVE=off`, `PLATFORM_IDENTITY=local`, Sample firm), never :4400. Live AI was off and it cost US$0. Headless Chromium through `acceptance/lib/launch-options.cjs`. The probe script and screenshots are in the reviewer's scratchpad and are not committed.

## Journeys (persona: the firm Owner, who is also the approver; the main path is first)
1. **Main path:** in "Ask for help", I type a message, press Escape, read "Discard your message?" and press Enter. The question's focus starts on "Keep editing", so Enter keeps the panel, the text and focus in the panel.
2. **Alternate:** I click the corner X, then click Discard. The panel closes, no ticket is saved and focus goes back to the opener.
3. **Recovery:** I press Escape on the question 5 times, and separately press Escape three times quickly. Each Escape answers no, the panel stays and no second question is left open. With the three quick presses, the third one asks the question again, as expected.
4. **Pointer:** I click outside the question, on its dark overlay, 5 times. Each click answers no and the panel stays with its text. While the question is open, the panel's footer Close cannot be clicked: the overlay blocks it.
5. **Front office, Add a lead:** Escape shows "Discard this lead?" with the line "What you typed is not saved." Discard closes the panel, saves no lead and puts focus back on "Add a lead".
6. **Client money, Record payment:** the footer's Close shows "Discard this payment?". "Keep editing" keeps the amount. Discard records no payment (database row count checked).
7. **Screen sizes:** the question at 1440, 1024, 1024 at 200 % zoom (512 px of page width) and 400 px. There is no sideways scroll at any width, and the question box fits each width.
8. **Keyboard:** Tab moves only between the two buttons (Keep editing, Discard) and focus never leaves the question. axe WCAG 2.2 A/AA finds nothing. The question has role alertdialog and is named by its own title.
9. **Across the screen boundary (other areas):** the existing browser checks for these areas, as changed by this PR, passed on the same copy: availability 53/53, branding 40/40, video 35/35, add lead 27/27, trust requests 33/33 (the Dialog-variant guard), staff 93/93, conflict 41/41, custom fields 39/39, help 30/30. These checks were not changed by the PR and also passed: offices 28/28 and invoices 36/36 (it presses Escape on a filled credit note).
10. **Wrong role:** not applicable. No permission changes; this is a client-side question only.

## Data underneath
* The IR-15 check reads the database. After Discard, the counts of support tickets, leads and payments are unchanged.
* `window.confirm` is replaced by a counter in my probe: it was called 0 times. There was no page error or console error.

## Break it (15 min)
* **Escape race:** I could not reproduce it. Escape answers only the question and never closes the panel below it.
* **Pointer clicks on the question:** they do not close the panel below. Radix's layer stack turns off pointer events for the lower layer, and `asking()` adds a second guard.
* **Double Close:** blocked by the overlay.
* **Long text:** the question uses `[overflow-wrap:anywhere]` and fits at 400 px.
* **One run with failures:** `check_fo7s3a_payments_trust_browser` passed 43/45. Its 2 failures are an API setup call that answered 404 ("the Billing person records a payment") on a copy that other checks had already used. This PR changes no API, so I do not count it against the PR; I did not rerun it on a fresh copy.

## Score (journey score, QUALITY.md)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 6 done in the browser; IR-15 check 11/11 |
| Next step obvious | 1 | Buttons name the action: "Keep editing" / "Discard", "Stay" / "Close anyway" |
| Plain words | 1 | One-sentence question with a plain second line (journey 5) |
| Feedback and state | 1 | The panel and its text stay after no; the panel closes after yes |
| Correct data | 1 | Database counts unchanged after Discard (journeys 2, 5, 6) |
| Error recovery | 1 | Escape, a click outside and Enter all keep the person's work (journeys 1, 3, 4) |
| Accessibility and screen sizes | 1 | axe clean; focus trapped and returned; 400, 1024, 1440 and 200 % with no sideways scroll |
| Speed | ½ | The question opens at once, but I did not do a `JOURNEY_STRICT=1` LCP/CLS run |
| Visual quality | 1 | Team tokens; the danger button only on the destructive answer (screenshot help-question-1440) |
| Trust and sources | 1 | No AI and no sourced value here; the browser's unstyled confirm box is gone |

**Score 9.5 / 10: pass** (8 or more and no criterion at 0).
* What would raise it: run the main journey with `JOURNEY_STRICT=1` (Speed).
* The scope findings in `review.md` (I1 to I3) are about the PR's scope and proof, not this score.

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* Safari and Firefox.
* Every one of the 30 changed sites in a browser: 10 areas were walked through their checks, the rest were read in the code.
