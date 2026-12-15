# Journey test: MINOR-BATCH-S1, reviewer role, 13 Dec 2026

Head `3bde7a7ff5d7597a3e583dd83b3f303c51a4112e`. Isolated copy `rv_mb1` on :4446, configured checkpoint, live AI off, US$0.
I walked the journeys with headless Playwright, using only what a person sees (labels, buttons, keys), and read the database after each one.
There was no visible browser pane in this session. This is the one journey score for this check.

## Journeys
| # | Persona, goal | Steps | Expected | Result |
|---|---|---|---|---|
| 1 | Author: copy a line whose condition reads "if using an authorized representative" | Copy/Remove preview | "only if using …" | Held ("only if using an authorized representative"; "When …" reads "only if the client appoints …") |
| 2 | Approver: release a combination that uses a new document type still waiting | Review and release | Told before pressing; Approve off | Held: notice names the item, Approve disabled; server still 409 in the same words |
| 3 | Approver, alternate: the item was returned to the author | Review and release | State said truly | **Wrong title**: "waits for a second person" over a body that says "returned to the author" (review I-2) |
| 4 | Author: reject a proposal | To review › Proposals › Reject | "Rejected 1 proposal · Nothing was added" | Held |
| 5 | Case officer: open a case on Visitor visa | Cases › Open a case | "Release 7 · Demo release" with mark | Held at 1440 and 1024 px |
| 6 | Case officer: see the case's release | Case page › Details | Demo release beside Release 7 | Held once Details is open (it is collapsed by default) |
| 7 | Author, keyboard: open a question's Details, Escape, then Cancel | Questionnaires | Focus back on "Details of: …" | Held both ways |
| 8 | Author, keyboard: Copies 3, Enter | Forms › Change IMM 5257 | Saved, drawer closed, focus on "Change IMM 5257" | Held (copies = 3 in the database) |
| 9 | Break it: Enter in a nested panel | Line drawer › From age Source › URL › Enter | Sources panel handles it, line drawer untouched | **Failed**: line PATCH 200, both panels close, typed URL lost, no "Discard?" ask (review I-1) |
| 10 | Keyboard: Escape on Open a case | Cases | Focus back on "Open a case" | Held |

## Data underneath
Journey 2: the approve call returned 409 with the same sentence the notice shows (`studio.ts:1122-1123`, the same `unapprovedOf`).
Journey 8: the newest `combination_form` row for IMM 5257 has `copies = 3`. Journey 9: the audit count rose by one ("updated IMM 5257"),
a save the person never asked for. Not read: whether Journey 1's PATCH left anything else changed.

## Break it
* A nested panel, Enter: failed (journey 9).
* Not run in this session: double Enter, reload mid-drawer, wrong role by URL, two tabs, long or non-English words. They are listed so
  nobody reads them as passed. The server's own checks (`need(actor, "approve")`, the 409) are unchanged by this diff.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1, 2, 4, 5, 7, 8 done as written |
| Next step obvious | 1 | "Open To review" on the notice; Approve says why it is off |
| Plain words | ½ | Journey 3: the title contradicts the body |
| Feedback and state | ½ | Journeys 3 and 9 |
| Correct data | ½ | Journey 9 saves a line the person did not save |
| Error recovery | ½ | Journey 9 loses typed text without the panel's own ask |
| Accessibility and screen sizes | ½ | Focus return works (7, 8, 10); 1024 px with no sideways scroll; axe not run by me |
| Speed | 1 | No wait over 1 s seen in the probes (not timed against budgets); no new per-row requests |
| Visual quality | 1 | Team pills and Notice; screenshots at 1024 |
| Trust and sources | 1 | Demo release marked in the list, under the choice and on the case page |
| **Total** | **7.5 / 10** | No 0. **Below the pass of 8** |

## Fixes that raise the score, most valuable first
1. Enter from a nested panel never reaches the line drawer's `onEnter` (review I-1). This raises correct data and error recovery.
2. A notice and button title that are true in every state (review I-2). This raises plain words and feedback.
3. Run axe on the new notice and the dialog states (accessibility).

## Could not test
A real screen reader. An intended user's unaided walk (D17 first-use and D20 user pain stay with the founder). A visible-browser walk
(this session had no pane). `JOURNEY_STRICT` timings were not run separately; the PR's check ran with no page errors.
