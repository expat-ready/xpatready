# Journey test (reviewer): R1.75 p5b, PF-29f's Deactivate dialog with the hand-over (BR-13) and J-75

Head `1c54fb53c2f42c0f9e0042a6ac90d080a0422c48`. Copy :4820 (database xr_studio_rev8), live AI off, PLATFORM_IDENTITY=local; never :4400. US$0.
Review: `review-p5b-r1.md` (finding numbers below refer to it).

## Journeys
1. **Main path.** The Owner gives a leaver's 12 open tasks to a colleague (1024 px, keyboard only).
   * Deactivate (Enter), then the picker by Tab, then the reason, then Reassign (Enter).
   * One task was added while the dialog was open. The toast said "13 open tasks moved to Second representative
     (Sample)", and 13 were in the database. Held.
2. **Alternate.** "Deactivate and leave them unassigned" gives the toast "2 open tasks moved to Unassigned tasks.", and the
   tasks have no owner (TK8-2). Held.
3. **Empty.** A person with no open task gets today's Deactivate: a reason only, with no picker (TK8-2). Held.
4. **Error.** The open-tasks read fails (500).
   * The notice reads "Could not read … Nothing was changed" and Deactivate is disabled.
   * Try again recovers. Held.
5. **Error.** The receiver is suspended while the dialog is open.
   * The refusal is shown on the picker with the cursor there. Nothing moved (TK8-4). Held.
   * The refused person stays chosen in state (Nit 3).
6. **Wrong role.** The Case Manager cannot see Deactivate (the Team page is refused), and GET open-tasks answers 403. Held.
7. **Recovery.** The step-up re-send keeps the choice (TK8-3). Held.
   * Cancel and Escape drop the focus to `<body>`. This is pre-existing (5) and matches PF-6's other dialogs.
8. **Screen sizes.** At 375 px Cancel is hidden and the unassign button is cut off. At 200 % zoom and at 1024 px, Cancel
   spills past the dialog's edge. **Failed** (Important 1).
9. **Across the screen boundary.** J-75 (12/12, JOURNEY_STRICT=1) runs from the lead to My Tasks, Home, Unassigned and
   the hand-over, and ends on the lead page where R1.76 begins. Held.

## Data underneath
* The 5 or 13 moved tasks are the receiver's. Done and cancelled tasks keep the leaver.
* There is one `plat.task.handover` audit line per task (TK8-1).
* A refusal rolls the whole deactivation back: the leaver stays ACTIVE (TK8-4).

## Break-it (15 min)
* 12 tasks, one with a 100-character unbroken word: the list wraps and shows "and 2 more".
* A double click is guarded, because both buttons are disabled while busy.
* A task opened meanwhile is moved and counted.
* Blocker: none. Major: 1 (the footer clip). Minor: 1 (the stale picker value).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2 and 9 |
| Next step obvious | 1 | Two clear ways on, and the picker says what it is for |
| Plain words | 1 | Concept §4 copy, word for word |
| Feedback and state | 1 | Reading, error, busy, and a toast with the server's number |
| Correct data | 1 | 13 of 13 moved, audit lines written, rollback on refusal |
| Error recovery | 1 | Try again, and the refusal shown on its field |
| Accessibility and screen sizes | ½ | Footer clipped at 375 px and 200 % zoom (1); focus returned to body (5); axe 0 |
| Speed | 1 | J-75 runs in 8.5 s under strict mode; the preview loads quickly |
| Visual quality | ½ | Cancel outside the dialog at 1024 px (dialog-1024.png) |
| Trust and sources | 1 | No AI here; the count shown comes from the server |
| **Total** | **9 / 10** | Pass (8 or more, no 0) |

The score is **9 / 10, pass**. The fix that raises it
most: let the footer wrap at 375 px (Important 1), which also lifts visual quality.

## Not tested
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* A real step-up (TK8-3 fakes the first 401).
