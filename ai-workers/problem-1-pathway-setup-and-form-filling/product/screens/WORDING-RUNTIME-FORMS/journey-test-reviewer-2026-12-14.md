# Journey test (reviewer): WORDING-RUNTIME-FORMS, 14 Dec 2026

Head `50ee2930365fd165e075ee70d37f05b17cce4236`. An isolated copy `rev_wrf` on :4431 (never :4400), Sample firms, stopped afterwards.
The walks were scripted Playwright (headless) as a person would click them, using a scratch script that was not committed. No visible-browser walk.

## Journeys
1. **Owner, declined retainer (main path).** Goal: "send the client the terms again". Open the declined retainer, read the
   next step, press Edit, try Save with nothing changed, then change a fee.
2. **Read-only person, declined retainer (wrong role).** No next step, no Edit.
3. **Owner, withdrawn retainer (boundary step to the prospect).** Read the notice, follow the link by keyboard (Tab, Enter).
4. **Read-only person, withdrawn retainer (wrong role).**
5. 1024 px for journeys 1 to 4, with a sideways-scroll check.
6. The browser suite `check_fo5sd_declined_browser.ts` (decline with a reason and without one, firm B 404, axe at 1440 and 375): 20/20.

## What held
* J1: "Edit makes version 2 to send again; the declined version stays as it was." The button reads "Edit", so there is one
  name for one thing (QA-853). With nothing changed, Save is disabled and the line says "Change something above to save
  version 2." (QA-852). After a change, Save is enabled and the hint is gone. Same at 1024. No sideways scroll.
* J2: no next-step line and no Edit button (fo5sd review I1 line passes too).
* J3: "Open prospect P-00002 to prepare a new retainer" beside the notice (QA-854). Tab reaches it after 16 stops, and Enter
  opens `/front-office/prospects/<id>`. Screenshot at 1024 is clean, and the link wraps inside the notice.
* No page or console error in any walk. Axe found 0 serious or critical issues on the declined page (suite).

## Findings
* **Important (review finding 1):** in J4 the read-only person also sees "Open prospect P-00002 to prepare a new retainer"
  (1440 and 1024). They cannot prepare one (`retainer-card.tsx:40` asks for `R_KEY.draft`). Gate: `retainer-page.tsx:158`.
* Words: September dates in the client wording panel read "Sept" (review finding 2).

## Data underneath
This is a copy-only change, so it writes nothing new. The withdraw step of the setup returned 200 with status WITHDRAWN. Viewing the page changed no rows (read only).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 and J3 done end to end, including the keyboard path to the prospect |
| Next step obvious | ½ | Clear for the owner. A read-only person is pointed to an action they cannot take (J4) |
| Plain words | ½ | The new lines are plain. "Sept" and "person or place" (review Nits 2, 3) |
| Feedback and state | 1 | The hint shows while Save is disabled and goes once something changes |
| Correct data | 1 | No writes from copy. The declined reason shows word for word (suite) |
| Error recovery | ½ | Not exercised beyond the suite's 404 and no-reason cases (copy row) |
| Accessibility and screen sizes | 1 | Axe 0 serious at 1440 and 375. No sideways scroll at 375 and 1024. Keyboard reaches the link |
| Speed | ½ | Not measured (no JOURNEY_STRICT run). Every wait in the walk was under 1 s |
| Visual quality | 1 | Screenshot at 1024: the link sits in the notice's action slot in the team's style |
| Trust and sources | 1 | New client wordings are labelled Sample in code (P-170). Nothing is made by AI |
| **Total** | **8 / 10** | Pass (8 or more, no 0) |

To raise it: gate the withdrawn link (next step, +½). Fix "Sept" and "place" (words, +½).

## Could not test
The activity-log reason, the client wording panel, Assessment History and Going cold were not walked in a browser. They have pure lines only.
No real screen reader was used, and no intended user walked it unaided (D17 and D20 stay with the founder). No run with JOURNEY_STRICT=1.
