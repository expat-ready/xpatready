# Journey test: reviewer, 16 Dec, MAIN-R1C-REMOVE-CONTRAST at 091eb3670a

Scope: the red destructive button's hover colour (`controls.tsx:23`), seen through the questionnaire's "Remove this entry?" confirm. This is the one journey score for this check.

## Journeys
1. **Main path.** A client (user-P, 390 px) is in a repeating-list part. They add Entry 2 and press its Remove. The confirm shows Keep (with the focus) and Remove. They point at Remove and confirm. Expected: Remove stays readable while hovered, the entry is removed, and the history is kept.
2. **Alternate: keep the entry.** Keep has the focus and Enter keeps the entry. Covered by QA-1141's own steps, unchanged here.
3. **Dark theme.** The same button is hovered with `data-theme=dark`.
4. **Light theme, any destructive button.** The same class list on a white card.
5. **Break it.** The pointer rests on Remove while the page is scanned mid-transition. This is the original flake.

## How it was run
* Journey 1 ran as a script, not a visible browser: an isolated copy `rvrm` on :4432 (fresh database), `setup_visitor_visa.ts` 15/15, then an instrumented scratch copy of `check_runtime_r1c.cjs` (148/148, exit 0). Log: `/tmp/claude-0/s/181602063122/scratchpad/r1c-rev.log`. The copy was stopped afterwards.
* Journeys 3 and 4 ran as a probe: the built `web/dist` CSS, Chrome headless, the button's real class list, hover, then axe `color-contrast`.
* Journey 5: every frame of the transition from `#dc2626` to `#991b1b` is at 4.83:1 or more. The builder's diagnostic shows main's frames, from 20 ms on, at 4.3:1.

## What held
| Check | Result |
|---|---|
| Confirm state, axe WCAG 2.2 A/AA (390 px) | PASS |
| Hovered Remove, light | `rgb(153,27,27)` with white text, 8.31:1 PASS, `:hover` settled in 5 ms |
| Hovered Remove, dark | resting `danger/30`, hovered `rgb(153,27,27)`, 8.31:1 PASS |
| Entry removed, history kept (data underneath) | PASS ("Entry removed. Its answers are kept in the case history.") |
| Same check with main's colour (builder's mutation) | FAIL, 4.3:1, as expected |

## Findings
* Minor: the new step ignores the wait's result (`check_runtime_r1c.cjs:194`). See review N1.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | entry removed, r1c step PASS |
| Next step obvious | 1 | Keep focused first, Remove last (QA-1141 kept) |
| Plain words | 1 | "Remove this entry?" / Keep / Remove, unchanged |
| Feedback and state | 1 | the hover goes visibly darker; the removal toast is shown |
| Correct data | 1 | history kept, checked by r1c |
| Error recovery | ½ | Keep path not walked by me, only the script |
| Accessibility and screen sizes | 1 | 8.31:1 hovered in both themes; 390 px with no sideways scroll |
| Speed | 1 | r1c speed steps pass; hover settles in 5 ms |
| Visual quality | 1 | darker on hover, like primary |
| Trust and sources | ½ | N/A to this control; not scored full |

**9/10, pass (8 or more, no 0).** To raise it: an unaided visible-browser walk of the Keep path at 1024 px and 200 % zoom.

## Could not test
A real screen reader, a visible-browser walk by a person, and an intended user's unaided walk. D17 (first-use intuitiveness) and D20 (user pain solved) stay with the founder.
