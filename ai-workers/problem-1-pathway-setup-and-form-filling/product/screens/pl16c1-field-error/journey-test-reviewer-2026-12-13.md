# Journey test — PL16C1-FIELD-ERROR (reviewer, 2026-12-13)

Commit `2536f067a88855cdb886b5b94c911990277d37dc`, isolated copy `rv_pl16c1` on :4447 (configured checkpoint, live AI off, US$0), web built from the commit. Page: Shared library › Fields › `person.birth_country` › Client wording. The walks were scripted Playwright steps written as a person acts (fill or keyboard, read what is shown), followed by database reads.

## Journeys
1. **Main (configuration author, user-A, 1440):** write a 20-word wording and accept it. Expected: Accepted, saved. **Held.** The row is ACCEPTED in `section_question` (draft v2), with the success toast.
2. **Error, too long (keyboard only, 720 px = 200 % zoom):** type a 23-word wording, Tab to "Accept this wording", Enter. Expected: the reason under the box, focus back in the box, words kept. **Held.** The message reads "Keep it to 20 words at most (it has 23): the form's own words stay one tap away under "Why we ask"." The box has `aria-invalid="true"` and holds focus, the toaster is empty and there is no sideways scroll. Screenshot: own scratch copy (git-ignored).
3. **Error, unknown {slot}:** `Where were {him} born?`. **Held** (builder's check, run by me). The reason names the allowed slots.
4. **Recovery:** typing after an error clears it and the hint comes back. **Held.** Refused tries wrote nothing (row count and max version unchanged).
5. **Conflict, two tabs:** tab A accepts, then stale tab B accepts other words. Expected: refused, told to reload, words kept. **Held.** A 409 reason under the box, the words kept, no toast.
6. **Wrong role (approver, user-B, 1024):** the box is disabled and the panel shows the "Read only" notice. **Held.**
7. **Accessibility:** axe-core, 0 violations in the panel at 1440, 1024 and 375 with the error shown.

## Break it (short)
I put a danger toast back into `onError` as a mutation: the builder's check still passed 10/10. This is review finding 1 (Important, test proves nothing): the check's toast selector cannot see the Toaster. The product behaviour is correct. Console: only the browser's own "Failed to load resource 400/409" lines for the refused requests, with no page errors.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 saved and in the database |
| Next step obvious | 1 | The message says the fix (20 words, allowed slots, reload) |
| Plain words | 1 | Server wording, no codes |
| Feedback and state | 1 | Error at the field and success toast; 409 at the field |
| Correct data | 1 | A refusal writes nothing; valid text stored exactly |
| Error recovery | 1 | Words kept, typing clears, focus returned |
| Accessibility and screen sizes | 1 | axe 0 ×3, keyboard path, 720 px with no sideways scroll |
| Speed | ½ | Felt instant; not measured against STANDARDS §9 budgets (no LCP/CLS run) |
| Visual quality | 1 | Red border and red text under the box, team `Field` |
| Trust and sources | 1 | Who accepted it and when stays shown; draft vs accepted pill |

**9.5 / 10. Pass** (8 or more, no 0). Raising speed to 1 needs a `JOURNEY_STRICT=1` timing run.

## Could not test
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).
