# Journey test, reviewer role: QA1126-WHERE-USED on Program structure (PL-22-K4)

PR #6837, head `67153dceda15e7f9823f1d1d9ffdbef932062646`. Isolated copy `rev_q1126` on :4471 (fresh per run, stopped after). Persona: Configuration author (user-A). Live AI off, US$0. Scope: the greyed row action and its "See where used" link only (P-26).

## Journeys (written before walking)
1. **Main, mouse.** "I want to delete a Pathway, but Delete is grey: why, and what uses it?" Open Program structure, Tree; read the row; hover the greyed Delete; click "See where used". Expect: the reason as plain words in the tip, a visible link without hovering, the Where used panel listing what blocks it.
2. **Main, keyboard only.** Tab into the tree, ↓ to a greyed row, Tab to Delete (reason shown), Tab to "See where used", Enter. Expect: the same panel; focus order Edit → Delete → link; Escape closes the tip.
3. **Alternate, List view.** Same row in List: the link is there too.
4. **Screen sizes.** 1440, 1024, 512 (200 % zoom at 1024), 400, 375: no sideways scroll, the link never runs over another column.
5. **Error / wrong turn.** Click or press Space on the greyed Delete: nothing opens, the reason stays (PL-22-K4 I1, still covered by the check).
6. **Cross-boundary.** From the link into the Edit / Where used panel, then Close back to the tree.

## What held
* J1: the tip reads `Can't delete: "Visitor visa" under it has a setup draft.` with 0 links or buttons; "See where used" is visible under Edit · Delete on all 3 greyed Tree rows with nothing hovered; clicking it opens the panel (check step "C11.9 WherePanel", and my walk).
* J2: first tree stop is Edit; ↓ to "Temporary residence"; Tab → Delete, tip open; Tab → "See where used for Temporary residence", tip closed; Enter → Where used panel with the 7 combinations; Shift+Tab returns to the link.
* J3: List view at 1440 and 400: 1 greyed row, link visible, no overlap.
* J4: scrollWidth equals the viewport at every width; axe WCAG 2.2 A/AA 0 at each (Tree and List).
* J5: covered by the check's PL-22-K4 I1 steps, PASS.
* J6: the panel opens beside the tree (`kb-panel-1024.png`); the check's next step closes it with "Close the details".
* Scripted replay: `check_w1_structure_browser.cjs` 153/153 on two fresh copies; fails on main's component (4 QA-1126 steps); the overlap step fails when `flex-wrap` is removed.
* Data underneath: the change writes nothing; no API call is added (the link calls the row's existing `onEdit`).

## Findings (details and fixes in `review-qa1126.md`)
* Minor: the link's hit area spans the whole actions column; at 375–400 px it overlaps the Status chip's bottom 7 px (`lifecycle/index.tsx:40`; review Nit 1).
* Minor: on greyed rows Edit · Delete sit about 15 px above the row's name and its neighbours' actions (review Nit 2).
* Pre-existing, Minor: axe `region` while any tooltip is open (Radix portal outside landmarks; review Pre-existing 3).

## Break it (short)
Escape with the tip open closes it (WCAG 1.4.13; check step PASS). Not run this round: double Enter on the link and reload mid-walk (the link only calls the row's existing Edit, unchanged). Wrong role by URL and long names: not touched by this diff, carried from the PL-22-K4 journey (`journey-test-reviewer-2026-12-12.md`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 reach the Where used panel |
| Next step obvious | 1 | the link is on screen beside the greyed action |
| Plain words | 1 | "See where used"; the reason names the blocking item |
| Feedback and state | 1 | tip on hover and focus; greyed control opens nothing |
| Correct data | 1 | the panel lists the 7 combinations, the blocker named; nothing written |
| Error recovery | 1 | Escape closes the tip; "Close the details" closes the panel (check) |
| Accessibility and screen sizes | ½ | axe 0 and no sideways scroll everywhere; oversized hit area overlapping the chip at 375–400 |
| Speed | 1 | no added request; the panel opens under 1 s |
| Visual quality | ½ | greyed rows' actions sit above the row line |
| Trust and sources | 1 | Sample banner shown; no AI or official value on this control |

**9 / 10, no 0: pass.** To raise the two halves: give the link a text-wide hit area (and check 375 in the overlap step); align the actions' first line with the row name.

Could not test: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder).
