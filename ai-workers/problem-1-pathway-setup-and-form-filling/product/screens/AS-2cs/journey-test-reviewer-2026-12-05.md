# AS-2cs journey test (reviewer, 5 Dec), commit badaa7dd0f

Copy `rev_as2cs` on :4571, PLATFORM_IDENTITY=local, live AI off, US$0. Walked through the builder's real-browser check (Playwright, real routes)
plus my own API probe; screenshots are the builder's set in `screenshots/` (re-read), no visible headed walk of my own.

## Journeys
1. Consultant (Owner), engaged lead, setting on: open Share, see "Review first", Mark reviewed with a note, preview reloads, Share, toast, copy on Documents, Open shows it. Held.
2. Same, override by a colleague after the preview: "This assessment changed since the preview." nothing stored; Share again stores the new outcome. Held.
3. Neutral lead: no button, "Engage the lead to share an assessment"; after Engage the button shows. Held.
4. Case Officer: no button, no line, no preview request; still sees Documents; preview URL → 403. Held.
5. Setting off, unreviewed: dialog says "Not reviewed…; the copy says so"; Share stores. **Preview and stored copy differ** on the review line (review.md I1).
6. Keyboard only at 1024 and 1440: open, Mark reviewed, Share, focus back. Held. 375 px: no sideways scroll; PDF frame still drawn (question M4).
7. Break it: double click Share → one copy; bad or unknown copy id → 404; another person's copy under this path → 404.

## Score (QUALITY "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, S3 pass |
| Next step obvious | 1 | held state names the action; Mark reviewed in place |
| Plain words | ½ | client copy "Reviewed by not reviewed (…)" (pre-existing template) |
| Feedback and state | 1 | toast "Nothing was sent.", moved notice, skeleton |
| Correct data | ½ | I1: preview not equal to stored copy with setting off |
| Error recovery | 1 | Try again on preview; moved → reload and Share again |
| Accessibility and sizes | 1 | axe clean on 7 states, keyboard path, three widths |
| Speed | ½ | not timed against STANDARDS §9 budgets |
| Visual quality | 1 | team look, right panel as Override |
| Trust and sources | 1 | disclaimer, sources and rules version in the PDF |

**8 / 10, no 0: pass.** Raise it: fix I1 (correct data), fix the template's review line (plain words), time the preview against §9 (speed).

Not tested: a real screen reader, a real phone's PDF frame, the Word path, an intended user's unaided walk (D17/D20 with the founder).
