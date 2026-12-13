# Journey test, reviewer: PL22-K5-PLAIN on the case home (13 Dec)

**Build:** PR #6833 at 5b04b5a55d7dc7a0d010624f2508c904c015baff. I ran an isolated copy `rv_k5p` on port 4589 (AI_LIVE=off, PLATFORM_IDENTITY=local, configured checkpoint) and stopped it after. Persona: Case officer (user-O) on SAMPLE-VV-FAMILY-1. The walks were headless Playwright, run as a person would use the page: clicks, Tab, Enter, Escape and reading the page. The review it belongs to is `review.md` in this folder.

## Journeys
1. **Main path:** the officer opens the family case and reads Ready to file and Submission to IRCC. Expected: plain sentences with no decision numbers. **Held:** I scanned every text node in main and found 0 `P-`/`FQ-` codes. The missing-facts lines end "…each is confirmed before filing." and the fee basis says "Sample until the immigration expert confirms."
2. **Keyboard only:** Tab to a person's "⋯", read what it is, open it, leave. **Held:** 24 Tabs to the first person menu. The tip says "Actions for Priya Raman" (`kb-menu-tip.png`). Enter opens the menu with focus inside it. Escape puts focus back on "⋯".
3. **Mouse:** hover a document line's "⋯", then click it. **Held:** the tip shows on hover. A click opens the menu and the tip closes, so it does not cover the menu.
4. **Alternate keys:** Space and ArrowDown on a menu button, and a slow Enter (after 900 ms). **Held:** all three open the menu, with no tip left over it.
5. **Help "?":** click the case overview "?", then Escape. **Held:** the dialog opens, and focus returns to "?". `check_pl9_help.ts` passed 164/164 across the other pages that use HelpTip.
6. **Icons that are not buttons:** Tab to the "Role ⓘ" in People and filings. **Failed:** no tip shows on focus, only the browser's title box on hover. The target is 12×12 (review I-1). Its neighbour "Principal applicant ⓘ" works.
7. **Screen sizes:** the case home at 1440, 1024, 720 px (= 1440 at 200 % zoom) and 375 px. **Held:** no sideways scroll and no page errors. The page is whole in 1.2–2.0 s. axe found 0 issues at 1440, 1024 and 375 (the PR's check).
8. **Recovery:** reload the case home mid-walk, and reopen it at each width. **Held:** the same words and tips come back, with nothing left in a half state.
9. **Data underneath:** the API the page reads. The visible words are clean. `/runtime/cases/:id/prepare` still carries 23 codes in fields the case home does not show (review PE-2).

Not walked: wrong role, failed AI and held file. This diff does not touch them; they were covered in the PL-22-K5 journey tests.

## Break it (short)
| Try | Result |
|---|---|
| Enter within 600 ms of focus (Tip keeps a tip that close to focus) | The menu opens and the tip closes, because the blur into the menu closes it |
| Hover, then click, then Escape on the last document line | The menu opens and closes; focus returns |
| Look for codes in hidden text and attributes | Only "(G3)" in the "Demo release" pill's title (review PE-1) |

## Score (QUALITY "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–5 complete |
| Next step obvious | 1 | Each "⋯" now says what it is on hover and on focus |
| Plain words | ½ | No P-codes in view. "(G3)" remains in a hover title (PE-1) |
| Feedback and state | 1 | The tip closes when a menu opens and comes back on focus return |
| Correct data | 1 | The words keep their meaning (Sample, confirmed before filing). This diff makes no data writes |
| Error recovery | 1 | Escape and reload return a clean state (journeys 2, 5, 8) |
| Accessibility and screen sizes | ½ | axe 0 at 3 widths with no sideways scroll, but the Role ⓘ has no tip on focus and is 12×12 (I-1) |
| Speed | 1 | Whole in 1.2–2.0 s |
| Visual quality | 1 | The 24×24 info button sits inline with no shift; the tips line up with their buttons |
| Trust and sources | 1 | "Sample until the immigration expert confirms" kept; the fee sources still show |

**Score: 9/10, pass (8 or more, no 0).** Fixes that would raise it, most valuable first: (1) put the Role ⓘ through `Tip` at 24×24 (I-1); (2) turn "(G3)" into plain words in the Demo release tip (PE-1).

## Could not test
No real screen reader was used: the name read twice (review N-1) comes from the DOM. No intended user walked it unaided (D17 and D20 stay with the founder). I did not use a visible browser, only headless Playwright with screenshots.
