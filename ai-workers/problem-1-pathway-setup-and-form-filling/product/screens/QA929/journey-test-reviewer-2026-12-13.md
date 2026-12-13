# Journey test, reviewer role: QA929-VIEWS-FOCUS (Views menu keyboard), 2026-12-13

Commit `696e9f48ee1c4781cfaa9238a22efda826ef4873`. This change touches the test only, so the journeys cover the behaviour that test guards: the Views menu
on the Pipeline List (PF-22s, saved views), used by keyboard. Copy: `isolated.sh qa929rev 4446` (screens ports; not :4400 and not :4531),
`PLATFORM_IDENTITY=local`. It was stopped afterwards and nothing was left running.

## Journeys (persona: the Case Officer, keyboard only)
1. **Main path.** "Open my saved views and close them without losing my place": Tab to Views, press ↓, the menu opens with focus on the first
   view, press Tab, press Escape. Expected: the menu closes and focus is on Views. **Held.** Focus was back in 5–14 ms, in 4 fresh suite runs and in 2 probe runs.
2. **Slow machine (alternate).** The same path with the CPU throttled 4x (`PF22S_CPU_SLOWDOWN=4`). **Held** in 2 of 2 runs at 50/50.
3. **Slow render (error).** Every 0-ms timer waits 1.5 s (the suite's fail step). Expected: focus is not on Views straight after Escape, then arrives.
   **Held** (`sameTick:false`, `back:true`) in 4 of 4 runs.
4. **Broken menu (fail-if-gone).** The focus-return timer is dropped, so focus is never returned. Expected: the check FAILs and says why.
   **Held.** The check gave `back:false` after 10 s, with focus on BODY (my probe).
5. **Impatient user (break it).** Press ↓ on Views as soon as the List shows, before the saved views have loaded. The menu opens, but focus stays on
   Views (`views-menu.tsx:133`; the only item the timer can find is disabled). After the page has settled, focus goes into the menu. **Minor, pre-existing**
   (review finding 3).
6. **Recovery.** Escape closes the menu wherever focus is: on Views, or on any item inside the menu (`views-menu.tsx:67`). **Held.**

The step across the screen boundary (applying a view moves the Board to the List) is unchanged by this diff and is covered by the suite's frame M steps (50/50).

## Data underneath
No data is written on this path. The suite's BR-11–BR-16 checks of the API and database passed 50/50 on every fresh run.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1, 4 of 4 runs |
| Next step obvious | 1 | Focus lands back on Views, where the user started |
| Plain words | 1 | No wording changed; the suite's word checks pass |
| Feedback and state | ½ | Journey 5: a fast ↓ opens the menu but leaves focus outside it, with no cue |
| Correct data | 1 | Nothing is written; the BR checks pass |
| Error recovery | 1 | Journey 6 |
| Accessibility and screen sizes | ½ | axe and the 375, 1024 and 1440 px checks pass; journey 5 is a small keyboard gap |
| Speed | 1 | Focus is back within 14 ms, including at 4x CPU |
| Visual quality | ½ | Not looked at in a visible browser (headless only) |
| Trust and sources | 1 | No AI and no immigration values on this path |

**8.5 / 10, pass** (8 or more, and no criterion at 0).

To raise it, most valuable first: fix journey 5 (move focus into the menu once its items render), then walk it in a visible browser.

## Could not test
A real screen reader, and an intended user's own walk without help (D17 and D20 stay with the founder).
