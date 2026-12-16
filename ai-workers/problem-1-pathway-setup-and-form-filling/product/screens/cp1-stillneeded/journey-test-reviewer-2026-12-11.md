# Journey test (reviewer): CP1-STILLNEEDED part 2, PR #6434 @ 0e1849989337f96084727126cc5ac7a03b2b5051

Isolated copy :4434 (db xr_studio_rvw, AI_LIVE=off). Sample family from `tests/runtime/cp1-family.ts`: Client A, a
spouse and a child of 10. Six documents requested; the child's was sent back with the firm's reason. Walked in headless
Chromium at 1440 px; scripts and screenshots are in `prototype/studio/var/rvw-walk/` (git-ignored).

## Journeys
1. **Main.** The client opens Client questionnaire, unfolds "Still needed: 91", sees each person's items and the child's
   sent-back photo with the firm's reason, and presses "Answer these questions" on a part. **Held only in part.** The
   address and focus move to the right part, but the screen stays at the top of the open list, and the part is 12,221
   px down.
2. **Alternate: a relative's part.** The client presses the door on "…'s father: 7 answers to give". **Failed.** It opens
   the mother's part (`?part=32`); the spouse's father does the same (`?part=61`). The other 82 of 84 links are right.
3. **Document item.** It shows "Upload this on your secure link." and has no dead link. **Held.**
4. **Return from another tab.** A file sent on the secure link leaves the list once the page is shown again. **Held**
   (PR test F3, run here: pass).
5. **Wrong role.** The officer gets the hand-off notice and no list. Client B gets a 404 from the read. **Held.**
6. **Empty or refused read.** The list draws nothing and the questionnaire still works. **Held** (by code; the portal
   shows the error state).
7. **Screen sizes.** 400, 1024 and 1440 px, and 200 % zoom: no sideways scroll; CLS at most 0.07. **Held.**
8. **Keyboard.** The fold's summary, then Start, then the parts; focus goes to the part's h1 after the link. **Held.**
   But the list's h2 comes before the page's h1.

## Data underneath
The read is the same record as the portal (part 1). The upload in F3 goes through the case route and the line leaves the
list. Nothing is stored by this change.

## Break it
Wrong client by URL: 404. A long list (91 items) starts folded, as designed. Reloading while a part is open keeps
`?part=N` and `?from=`. A duplicate section id across relatives: **breaks** (journey 2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | right for most items; the father's door opens the mother's part |
| Next step obvious | ½ | clear items and doors, but the door's result is off-screen |
| Plain words | 1 | "Answer these questions", "Upload this on your secure link." |
| Feedback and state | ½ | the list leaves on return; a click shows no visible change (journey 1) |
| Correct data | ½ | 2 of 84 links point to the wrong part |
| Error recovery | 1 | a refused read hides only the list; a refetch on return |
| Accessibility and screen sizes | ½ | widths and zoom fine; headings out of order (h2 before h1) |
| Speed | 1 | LCP 0.66 to 0.98 s; the list arrives with the questionnaire |
| Visual quality | ½ | a full-width panel above a ~576 px column |
| Trust and sources | 1 | Sample people, no AI, the firm's note labelled "From your case officer" |

**7/10, below the pass mark of 8** (no criterion at 0). The fixes that would raise the score, most valuable first:
1. Match the relative's part by its title or subject (review finding 1).
2. Close the fold, or scroll to the opened part (finding 2).
3. Put the list in the questionnaire's column, after its title (finding 3).

Not tested: a real screen reader, and an intended user's own walk (D17 and D20 stay with the founder). Not run with
JOURNEY_STRICT=1, because the 403 on `/api/demo/status` already shows as a console error (pre-existing).

## Round 2 @ 630856524e223fa10442daca5f23cf231fd27085
Isolated copy :4434 (db xr_studio_rvw2, AI_LIVE=off), headless Chromium at 375 and 1440 px, a fresh Sample family
case (91 items). PR test 13/13.
* Journey 1 (main): **held.** The door opens the part, whose h1 is at y = 238 (1440) and 270 (375). The list is gone on
  a part and comes back on Back.
* Journey 2 (father's part): **held.** 85 links open 85 different parts; the father's opens "…'s father".
* Journey 8 (keyboard and headings): H1 first. Each link has a name that says whose item it is. The fold is the 90th Tab
  stop, after every part.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | every door opens its own part |
| Next step obvious | ½ | the list sits after every part: y = 5,131 of 5,213 px, 89 Tabs (slot is the Lead's question) |
| Plain words | 1 | the new "Answer this in the questionnaire above." is plain and Sample |
| Feedback and state | 1 | the part is on screen at once; the list is gone on a part |
| Correct data | 1 | 85 of 85 links right |
| Error recovery | 1 | an unplaced item re-reads the view and has words meanwhile |
| Accessibility and screen sizes | 1 | headings in order; axe clean at 375/1024/1440; no sideways scroll |
| Speed | 1 | unchanged read; not re-measured |
| Visual quality | 1 | in the 576 px column |
| Trust and sources | 1 | unchanged |

**9.5/10, pass** (no criterion at 0). The fix that would raise it: the slot after the title (the Lead's question). Not
run with JOURNEY_STRICT=1, because the pre-existing 403 on `/api/demo/status` already shows as a console error.
