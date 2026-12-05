# PF-20s part 1 journey test: reviewer (R1.36 "Simple automation, message many with consent"), 5 Dec

Commit 0a879b8c50fdba574eb2d9e69024259e0ffdb9ce, isolated copy :4673 (`xr_studio_rev_pf20s`), live AI off, local sign-in, US$0.
The builder's pack `check_pf20s_automatic_messages_browser.ts` ran here: **44/44**. The reviewer's own probes were a throwaway
Playwright script in the session scratchpad, headless (no headed pane in this cloud copy). Screenshots at 1440, 1024 and 512 px (200 % of 1024) were read by eye.

## Journeys (persona · goal · expected)
1. Owner · "see what the firm sends by itself" · four rows under "Leads and prospects", each with a sentence and three choices. **Held.**
2. Owner · "stop No-show recovery, it has a person in it" · the dialog names 1 person, Cancel is focused, Switch off cancels 2 queued. **Held** (pack J2).
3. Owner · "turn Post-consult on" · on, every step AUTO. **Held** (J3); a mixed row shows "Set per message", Send automatically sets it AUTO. **Held.**
4. Owner · "Ask me first" · it cannot be picked, the reason is at the top. **Held** (J6); the words read "Ask me first: Coming soon: …" (double label).
5. Owner · "make message 2 go after 3 days" · Change timings lands on the section and Save says "Saved."; the row follows. **Held** (J4).
6. Error · 400 days, or a wait before message 1 · refused on the field, nothing sent. **Held.**
7. Error · the server fails part-way through a Save (simulated 500 on step 2) · **Failed:** message 1 is stored at 3 days, message 2 stays at 2 days.
   The stored order is now reversed (row: "Sent 2 days …, then 3 days …"), and the page says only "Not saved. Try again." on message 2.
8. Two Owners · A has Timings open; B moves No-show to 3 d / 4 d; A saves another message, then changes only No-show message 2 to 5 days ·
   **Failed:** the server now holds 60 min / 5 days. A's stale draft of message 1 was sent as an edit, so B's change was undone without a word.
9. Page left open · Owner loads the list with 0 people in No-show; a lead is added; Owner presses Off · **Failed:** no dialog. The result line
   reads "Switched off: 2 queued messages cancelled." The concept's warning (BR-3) never showed for a person whose messages are now gone.
10. Wrong role · Case Officer · no menu entry; both pages show the server's refusal; PATCH by API → 403. **Held.**

## What held
Server authorisation (403 for a Case Officer on GET and PATCH). Keyboard-only main path. Arrow keys send nothing. Focus returns to Off after Cancel.
axe is clean in every state the pack covers. No sideways scroll at 375, 512 (200 % zoom), 1024 and 1440 px. 44 px targets at 375. Page load under 200 ms.
No page or console error in the Owner walks (the Case Officer gets the expected 403 resource line). None of AG-16-50's banned words appears.

## Findings (detail and fixes in `review.md`)
* Important 1: lost update on Timings (journey 8), `web/src/modules/platform/automation/timings-page.tsx:37`.
* Important 2: a part-saved Timings form breaks the send order (journey 7), `timings-page.tsx:36-40`.
* Important 3: Off skips the warning on a stale count (journey 9), `web/src/modules/platform/automation/automatic-messages-page.tsx:94`.

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J6 44/44; journeys 1–6 |
| Next step obvious | 1 | Change timings lands on, and focuses, its section; links both ways |
| Plain words | ½ | Clear sentences; "Ask me first: Coming soon: …" reads twice-labelled |
| Feedback and state | ½ | Saved / server counts said; but a part-save never says message 1 was saved (journey 7) |
| Correct data | 0 | Journey 8 undoes another Owner's change; journey 7 stores a reversed order |
| Error recovery | ½ | Field errors and re-read work; the partial failure leaves a broken state with no way to tell |
| Accessibility and screen sizes | 1 | axe clean, keyboard, 200 % zoom, 375 px stacked |
| Speed | 1 | ~170 ms to rows; one GET per page |
| Visual quality | 1 | Team tokens, segmented choices, clean cards (list-1024, timings-1440) |
| Trust and sources | ½ | Server words and counts shown; the stale count before Off hides who is affected (journey 9) |

**Score: 7 / 10, with one 0 (correct data). Fail.** Most valuable fixes first:
1. Diff each draft against the value it was made from, not against refreshed data (Important 1).
2. Order the PATCHes so every in-between state keeps the send order, and say what was saved (Important 2).
3. Re-read the recipe before deciding whether Off needs the dialog (Important 3).

## Could not test
No real screen reader. No headed visual walk (cloud copy, headless only). No intended user's unaided walk: D17 and D20 stay with the founder.
