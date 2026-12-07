# IR-6 journey test, reviewer, 7 Dec 2026

Head c716f70906ea2429738c318a65ec59182cb7a75a. Isolated copy `rev_ir6` on :4448, AI_LIVE=off, demo "configured" checkpoint, US$0. Walked headless with Playwright, reading only what is on screen. Copy stopped afterwards.

## Journeys (persona: case officer)
1. **Main path.** Open the family case and see whose case it is, what it is for, how ready it is, the next step and the deadline. Held: "Client A (Sample) family · Visitor visa", with C-2026-00001 and SAMPLE-VV-FAMILY-1 small beside it; ring 0 %, "4 not ready"; Next step; Deadline "Sun 6 Dec 2026 (weekend) Overdue · Biometrics instruction letter". All of it is above the fold at 1440 and 1024 px.
2. **Jump by the index** to each of the 8 sections. Held for 7 of 8: the address, focus and current mark are right, and the heading lands at 117 px, below the 101 px bars. **Failed for Notes:** the current mark says "Steps" (review I-3).
3. **Reload with `#forms`, then Back.** Held: it lands on Forms after the panels draw, and Back restores `#forms` (check S3). `#agent-view` still lands on the Agent view (K13).
4. **Overdue government step.** Held: "Answer the Biometrics instruction letter: overdue." with one button, which lands on Government steps. **Gap:** when an earlier stage deadline exists, the step is never named (review I-2; rule reproduced with tsx).
5. **Notes, signed out and signed in.** Held: "Sign in to see notes" when signed out, then "1 note · latest …" when signed in, linking to Notes.
6. **Keyboard only.** Tab from the top goes through the frame, the header, the Overview controls and then the index (visual order). Enter jumps. Held.
7. **Screen sizes.** 1440 and 1024 px: no sideways scroll; axe found no WCAG 2.2 A/AA violation in the Overview and the index (375, 1024 and 1440 px). **200 % zoom (720 px):** the title collapses into a 78 px column and the Overview starts at 1382 px (review I-4). At 375 px the index scrolls on its own row with no cue (N-3); the page's sideways scroll there comes from the Forms tag and is Pre-existing.
8. **Crossing into the next screen.** "Hand to Client A (simulated)" is still in the card, and the regression test that walks it, `check_bk4c_browser.cjs`, now fails 1 of 46 on the text it pins (review I-1).
9. **Break it.** I recorded a second note and a government step. The Overview updated after a reload, and each value showed once. No data is written by this screen (read only), and the server enforces roles on the existing reads, which this change does not touch.

## Score (0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1; check S1 passes |
| Next step obvious | ½ | One Next and one button; I-2 can hide an overdue step |
| Plain words | ½ | Clear title and lines; "Case closed: closed." (N-1); a bare "Agent view" link in the line (N-2) |
| Feedback and state | 1 | Skeleton, error with Retry and empty state per card; signed-out wording |
| Correct data | ½ | Server figure and counts match `/prepare`; I-2 gives the wrong next step |
| Error recovery | 1 | Retry per card; reload with a hash; Back |
| Accessibility and screen sizes | ½ | axe clean, keyboard works; 200 % title (I-4); Notes current mark (I-3) |
| Speed | ½ | Overview about 1.1 s after a cold navigation (budget: first view under 1 s) |
| Visual quality | 1 | 1440 and 1024 px screenshots: three even cards, team look |
| Trust and sources | 1 | Ring is the server's lowest figure, with its name; Sample marked; no AI |

**Total 7.5 / 10: fail** (pass is 8 or more with no 0).

## Fixes that would raise the score, most valuable first
1. I-2: derive the step-due from the steps themselves, not from the nearest date.
2. I-4: give the header column a minimum width so the card wraps under it at 200 %.
3. I-3: mark the clicked section as current.
4. N-1 and N-2: name the decision; show the questionnaire state in words.

## Not tested
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A JOURNEY_STRICT LCP/CLS run. Not run twice for flakiness. A closed case.
