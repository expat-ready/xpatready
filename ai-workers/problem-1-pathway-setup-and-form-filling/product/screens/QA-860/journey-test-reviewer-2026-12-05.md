# Journey test: QA-860 fix, reviewer, 5 Dec 2026

Head e16746add43af19a7f20c1319c38150dbf86fd9a. Isolated copy rev860 on :4477 (`PLATFORM_IDENTITY=local`, sample
firm, Owner user-O); never :4400. Scope: the bug fix only, which is R1.102 ("find a person or case") and PF-30s BR-1
(the "/" key opens the top bar's find box from anywhere) under PF-31 (workspace tabs).

## Journeys
1. **Main path:** an Owner signs in on My account and presses "/". Expected: the cursor is in the find box.
2. **Across the page boundary:** Home from the menu (no reload), click the page, "/". Expected: the cursor is in
   Home's find box. This is the bug.
3. **Recovery, back to a tab:** in the tab strip, choose My account, "/"; then choose Home, "/". Expected: the box
   each time.
4. **Typing:** "/" typed in a page field. Expected: it stays in that field (BR-1's other side).
5. **Screen sizes:** 1, 2 and 4 at 1440, 1024 and 400 px (below 768 px there is no strip; the "Open items" menu
   replaces it).
6. **Control:** a reload of Home, then "/" (qa's S3).

## Results (headless Playwright walk that does what a person does: click, keys; plus the two committed checks)
| Journey | 1440 | 1024 | 400 |
|---|---|---|---|
| 1 | PASS | PASS | PASS |
| 2 | PASS | PASS | PASS |
| 3 (by the strip, both ways) | PASS | PASS | n/a (no strip) |
| 4 | PASS (check T4) | (no field found on Home) | (no field found on Home) |
| 6 | PASS (qa S3) | | |

* `tests/check_qa860_find_slash_tabs.ts`: 5/5. qa's `tests/qa/check_qa860_find_slash_after_nav.ts`: 3/3.
* Underneath: the count of `document` keydown listeners stays at 2 through every tab switch, so one find box listens
  at a time and none pile up. There is no data write in this path.
* Break-it pass (short): tab switched back and forth twice (holds); "/" pressed on a page clicked just after the tab
  appears (holds). No page error at any width.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 3 pass at every width |
| Next step obvious | 1 | The UI is unchanged; the box gets focus where the person is looking |
| Plain words | 1 | Not touched by the fix; existing text |
| Feedback and state | 1 | The focus lands visibly in the box |
| Correct data | 1 | Read only; listener count correct |
| Error recovery | 1 | Back to a tab, and reload, both work |
| Accessibility and screen sizes | ½ | 3 widths walked; no axe run on this path (unchanged markup) |
| Speed | ½ | Not measured (LCP or CLS); focus came within the 300 ms wait |
| Visual quality | 1 | Unchanged |
| Trust and sources | 1 | No AI or sourced value on this path |
| **Total** | **9/10** | **Pass** (no 0) |

To raise the score: run axe and the `JOURNEY_STRICT=1` timings on journey 2.

Not tested: a real screen reader; an intended user walking it alone (D17/D20 stay with the founder); a mutant build
without the fix (see review.md, "Does the new check fail without the fix?").
