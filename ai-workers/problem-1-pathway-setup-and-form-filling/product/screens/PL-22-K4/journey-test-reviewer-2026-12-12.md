# PL-22-K4 journey test, reviewer role, 12 Dec 2026 (head 250f2702bc)

I walked these in Playwright Chromium on my own isolated copy :4476, loaded with the finished story (`demo-golden.sh 4476` PASS). Live AI was off and the cost was US$0. Actors: user-A (Configuration author) and user-B (Approver, who cannot author structure). The finding numbers are the ones in `review.md`.

## Journeys and results
| # | Persona · goal | Steps | Expected | Result |
|---|---|---|---|---|
| 1 | Author · "why can't I retire Visitors?" (keyboard) | Tab into the tree, ↓, Tab to the greyed Retire | The reason is shown and announced. Enter opens nothing | **Held.** Description = the reason, aria-disabled; Enter opens nothing |
| 2 | Author · "show me where it is used" (keyboard) | From the greyed Retire: Shift+Tab, Enter on Edit | Where used opens | **Held** |
| 3 | Author · same, by mouse | Hover the greyed Retire, move onto "See where used", click | Where used opens for that row | **Held** (Study permits) |
| 4 | Author · clicks the greyed Retire first | Hover, click in place, keep reading | The reason stays visible | **Failed: I1.** The reason closes until the pointer leaves and re-enters. After re-entering, the link works |
| 5 | Reader (user-B) · "why is Retire grey?" | Focus the greyed Retire | The role reason is shown and announced | **Held.** "Only a configuration author…", no link, no line under the row |
| 6 | Author · on a phone (375 / 320) | Open the Tree, then the List | Rows stack, no sideways scroll, controls inside the screen | **Held.** 375 / 320 px wide, 0 controls cut off. The tip fits (Nit 2: it covers the row name) |
| 7 | Author · 200 % zoom / 1024 with the panel open | 720 and 1024 px, Edit open | No sideways scroll | **Held** |
| 8 | Across pages · library forms | Open Library forms | Visible reason lines unchanged | **Held.** 20 lines; suite 114/114 |

## Checks
- **axe (WCAG 2.2 A/AA):** 0 serious and 0 critical at 1440, 1024 and 375, in Tree and List, with the tooltip open, and for the reader. 0 console or page errors.
- **Builder's suite on a fresh copy:** `check_w1_structure_browser.cjs` 146/146 (:4477).
- **Not run:** `JOURNEY_STRICT=1` LCP/CLS timing. The change is UI only and no wait over 1 s was seen.
- **Data underneath:** the change writes nothing. The suite's database steps (deletion, Undo, waiting changes) pass unchanged.
- **Break-it:** Space and Enter on the greyed control open nothing (they close the reason: I1). The panel open at 1024 is fine. Width 639 versus 640 is fine. No race or input surface is added.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–3, 5 and 6 complete |
| Next step obvious | ½ | A click hides the reason (I1). Keyboard users have to know that Edit holds Where used |
| Plain words | 1 | Same plain sentence as before, now on the control |
| Feedback and state | ½ | I1 |
| Correct data | 1 | No writes. The suite's database steps pass |
| Error recovery | 1 | From a blocked action to Where used, by keyboard and by mouse |
| Accessibility and screen sizes | 1 | axe 0/0, described for both roles, 320–1440 clean |
| Speed | 1 | No wait over 1 s (LCP not measured) |
| Visual quality | ½ | Calm rows at 1440. At 375 the tip covers the row name. K2 sizes remain |
| Trust and sources | 1 | No AI on this path. The Sample notes are unchanged |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0). Most valuable fix: I1, then Nit 2 |

**Could not test:** a real screen reader (I read Chromium's accessibility tree instead), or an intended user walking it unaided (D17 and D20 stay with the founder).

## Round 2 (head 140f43cb74, diff since 250f2702bc; isolated copy :4477, golden demo PASS; US$0)
| # | Journey | Result |
|---|---|---|
| 4 | Author · clicks the greyed Retire first, keeps reading | **Held now** (I1 fixed). The reason is still shown 1.3 s after a click in place, and after Space or Enter while focused. "See where used" then opens Where used |
| 9 | Author · "what do the marks and numbers mean?" | Tab to the title's (i), or hover it: the intro and the level legend show, word for word, and fit at 1440, 1024 and 375 |
| 10 | Break-it · focus one greyed control, hover another | Two reasons show at once. Escape or blur clears them (review round 2, Nit 1) |
- axe 0/0 at 1440, 1024 and 375, and with the (i) tip open. Suite `check_w1_structure_browser.cjs` 149/149 on a fresh copy. 0 console or page errors.

| Criterion | R1 | R2 | Why |
|---|---|---|---|
| Next step obvious | ½ | ½ | I1 gone, but keyboard users still have to know that Edit holds Where used |
| Feedback and state | ½ | 1 | The reason stays after a press. The two-tip case is a Nit |
| Visual quality | ½ | ½ | Calmer header. Nit 2 at 375 and the K2 sizes remain |
| The other seven | 7 | 7 | Unchanged from round 1 |
| **Total** | 8.5 | **9 / 10** | **Pass** (8 or more, no 0) |
