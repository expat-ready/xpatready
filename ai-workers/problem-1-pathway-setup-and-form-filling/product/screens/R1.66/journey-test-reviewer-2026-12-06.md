# Journey test: reviewer, 6 Dec 2026 (QA-893, the R1.66 virus scan shown in the CS-D5 document preview)

Commit `d25795711074596be53fdfe103d67c9869ca53b9`. Isolated copy `rev893` on :4447 (never :4400), TTL 30 minutes,
stopped afterwards. Live AI off, US$0. I used the scripted walk `tests/journeys/j_66.ts`; I did not walk it by hand
in a visible browser. The copy's web bundle was built from this checkout's working tree, which held uncommitted edits
with the same behaviour (see `review-QA-893.md`).

## Journeys (persona: case officer)
1. **Main path (W1, W2).** Upload a clean PDF on a checklist line and open it while it is being checked: the panel
   should say "Checking for viruses…" and offer Try again. After the scan it should open. **Held.**
2. **Error: held file (W3).** Upload the EICAR test file: the line should read "Removed — infected file" in the danger
   colour, and the preview should give the same words with no Try again. **Held.**
3. **Recovery and the next screen (W4, R1.64).** The held line still offers Upload a file…, and the replacement is
   checked like any other file. **Held.**
4. **Screen sizes (W5).** At 400 and 1024 px there is no sideways scroll and axe finds no serious violation on the
   line. **Held.**
5. **Data underneath.** While scanning, the bytes answer 409 "Still being checked". When the file is clean they answer
   200. When it is quarantined they answer 410 "Removed: unsafe file". The checklist API also names the file
   QUARANTINED. **Held.**

Result: 16/16, with no page errors. W1 output: `"pv1":{"state":"refused","said":"Checking for viruses…This file is still
being checked. Try again in a minute.Try again…","tryAgain":1}`. Screenshot: `screenshots/w1-checking.png`.

## Break it (short)
* A 409 for a file changed on disk (review M1) still shows "could not open" with no Try again
  (`check_csd5_preview_browser.ts:200-204`; I read the code path, `main.ts:208` gives title "Conflict").
* I looked for other 409 or 410 answers on this route: none (see the review).

## Score (out of 10)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | W1–W4 pass |
| Next step obvious | 1 | Try again while checking; no Try again on a held file, whose line offers the upload instead |
| Plain words | 1 | Staff words from `words.ts:14`, word for word |
| Feedback and state | 1 | The panel's state now matches the line's ("Checking for viruses…") |
| Correct data | 1 | 409, 200 and 410 underneath, as listed in journey 5 |
| Error recovery | 1 | Try again, then the file opens once CLEAN (W2); the held line can be uploaded again (W4) |
| Accessibility and screen sizes | ½ | axe and widths checked on the line at 400/1024; the panel's refused state was not axe-checked and the keyboard was not walked |
| Speed | ½ | Not timed under JOURNEY_STRICT |
| Visual quality | 1 | `w1-checking.png`: an info notice with the action on the right and the file's facts kept |
| Trust and sources | 1 | Never says "clean"; held files are named |

**9/10, no 0: pass.** To raise it: run the preview's refused states under axe and JOURNEY_STRICT, and walk it with
the keyboard only.

Could not test: a real screen reader, or an intended user's unaided walk (D17/D20 stay with the founder).
