Title: screens: QA1126-WHERE-USED — See where used is a visible link on a greyed row action, the tooltip holds only the reason (QA-1126, PL-22-K4)

**QA1126-WHERE-USED (screens lane; row in #6823, QA-1126 logged by qa lane 2 in #6817).** Program structure (PL-22-K4, Item R1.9). No schema, no migration, no shared contract.

## Explainer
What changed: on Program structure, a greyed Delete or Retire still explains itself in a tooltip on hover and focus, but the tooltip is now text only; "See where used" is a visible link right under Edit and the greyed control, reachable by Tab, opening the same Where used panel.
Why: QA-1126 (Conflict · Minor): the PL-22-K4 row put the link inside the tooltip; the scorecard's BIC-14 says a tooltip holds nothing you must act on, and P-1012 (3) says the scorecard wins. Root cause: `RowAction`'s `reasonOnControl` rendered the link inside the tooltip content.
What could break: the row action layout on Program structure only (the only `reasonOnControl` user); library forms and library items use `RowAction` without it and render as before.

## What and why
* `web/src/components/lifecycle/index.tsx` (`RowAction`): with `reasonOnControl`, the tooltip holds the reason as text (`data-control-reason`); a visible `data-see-where` button "See where used" (screen-reader name "See where used for <name>") sits on its own line in the actions column, as wide as its words and right under the greyed control, so it never runs into Used by or the state chip; shown only on a greyed Delete or Retire (where uses are what stop it); same `tabIndex` as the row's other buttons (the tree's one Tab stop is kept). The link's mousedown workaround and the tooltip's `aria-label` (needed only while the tip held a control) are gone.
* `web/src/pages/structure.tsx`: `onWhere` only for a greyed Delete or Retire (break F3: a Restore greyed by a retired parent showed a link to a list with nothing that stops it); comment.
* `tests/check_w1_structure_browser.cjs`: five QA-1126 steps (below) replace the old "click the link inside the reason" step.
* `web/src/components/MODULE.rows/QA1126-WHERE-USED.md`: the module card's Tests line for this row.

## Plan
1. Duplicate check. 2. Move the link out in the shared component. 3. Fail-first on main's component. 4. Walk at 1440, 1024, 375 with axe; fix the overlap the walk found; a step for it with a mutation. 5. Reviewer.

## Done when; stop after 3 tries on any check
Row's Done when, word for word: "A browser check (new or `tests/check_pl22_k4*` if one exists) as Configuration author: hover and focus a disabled Retire, the tooltip shows the reason and holds 0 links (pass); the "See where used" link is visible without hover, reachable by Tab, and opens the where-used list (pass); a fail step FAILS on main 00ed1d811 (0 visible links); axe 0 violations at 1440, 1024 and 375; qa re-scores PL-22-K4 with BIC-14 Met. Stop after 3 tries."
* No `check_pl22_k4*` exists; the K4 tree check is `tests/check_w1_structure_browser.cjs` (its PL-22-K4 steps live there). The tree's greyed control in the Sample data is Delete (a Program with a setup draft under it); Retire takes the same `RowAction` path.
* Hover: "QA-1126: hover on the greyed control shows the reason as text only (0 links or buttons in the tooltip)". PASS.
* Focus + Tab: "QA-1126: focus shows the reason with 0 links; the next Tab reaches "See where used"" (a keyboard user arrows to the row, Tab, Tab), then Enter opens the Where used panel ("C11.9 WherePanel: 'See where used' opens Edit; what stops it is listed apart from what is kept"). PASS.
* Visible without hover: "QA-1126: "See where used" is visible beside the greyed control with nothing hovered or focused". PASS.
* Fail on main: main's `lifecycle/index.tsx` with this branch's check, fresh copy: 49 PASS then exit 1; FAIL "visible … — 0" (0 visible links), FAIL "hover … — {"controls":1}", FAIL "focus … — 1 · <span …" (Tab lands elsewhere).
* axe at 1440, 1024 and 375 on the tree with greyed rows: 0 violations each, no sideways scroll (walk below).
* qa re-scores PL-22-K4 with BIC-14 Met: qa's step after merge.

Mutation 2: lifecycle/index.tsx at round 1's 67153dc (the link `basis-full`, the column's full width) -> "QA-1126 break F1/F2: "See where used" is as wide as its words, under the greyed control, at 1440 and 375 px; the state chip overlaps no action" fails `{"fit1440":{"w":152},"fit375":{"w":239,"chipHit":1}}` (153/154, exit 1, fresh copy); restored.
Mutation: lifecycle/index.tsx `own && onWhere && "flex-wrap",` removed (the link no longer wraps) -> "QA-1126: on a greyed row the actions and "See where used" overlap no other column at 1440 px" fails with 1 overlap (152/153, exit 1, fresh copy); restored.

## Checks and results
* Head cb26a72380 (round 2), fresh isolated copy: `check_w1_structure_browser.cjs` 154/154, exit 0, three runs. Walk (Tree at 375, 400, 512, 639, 720; List at 400 and 1440): no overlap, no sideways scroll, axe 0, the link 108 px wide under the greyed control at every width, no console error.
* Head acf977bd83, fresh isolated copy (screens_q1126, :4461, live AI off): `check_w1_structure_browser.cjs` 153/153, exit 0. `check_forms_s4_library_browser.cjs` (the other `RowAction` screen) 114/114, exit 0.
* Walk at 1440, 1024 and 375 on /structure as Configuration author: 3 "See where used" links visible on the greyed rows; scrollWidth 1440/1024/375 (no sideways scroll); axe (WCAG 2.2 AA) 0, 0, 0; exit 0. The first walk found Edit overlapping "Used by" at 1440 and 1024 (the link widened the 9.5rem actions column): fixed by wrapping the link under the buttons, with the overlap step above.
* `tsc --noEmit` (web) clean; eslint on the two changed files clean; `graph.mjs --check` exit 0; `count-any` 413 = 413.
* `run-suites.sh --changed`: the shared component selects every screen's suite (lifecycle is imported app-wide); per `/next` §4 only the touched files' suites ran here (above); the PR's GitHub check runs the rest.
* Reviews: reviewer round 1 on 67153dc **Approve**, 0 Important, Nit 1 (link hit area the column's width, covers the chip at 375: fixed in cb26a72), Nit 2 (greyed rows' Edit/Delete ~15 px above the name, the cost of the second line: left, Question 1), Pre-existing 3 (axe `region` while any tooltip is open, `status.tsx`: left for a later row). `screens/PL-22-K4/review-qa1126.md`. Breaker on 67153dc: 0 Blocker, 0 Major, 3 Minor; F1 (below 640 px the column grew, chip spilled), F2 (`justify-[inherit]` emitted no CSS), F3 (link on a Restore greyed by a retired parent): all fixed in cb26a72 (F1/F2 with the step above; F3 by the `onWhere` condition, no step: the check's Sample tree has no retired parent). `screens/PL-22-K4/break-report-qa1126.md`. Round 2 on cad10ab5 (diff since 67153dc) **Approve**, 0 Important; new Nit 4 (no check step for F3: left, the reviewer walked it with a retired parent and saw no link on the greyed Restore).

Duplicate check: searched open PRs (#6823 holds the row only; #6817 logs QA-1126; no PR touches `components/lifecycle/index.tsx`, `pages/structure.tsx` or `check_w1_structure_browser.cjs`; the parallel rows PL22-K5-PLAIN and PL16C1-FIELD-ERROR name other files and have no open PR), BACKLOG.md and history/BACKLOG-done-*.md (PL-22-K4 merged, amended by this row), main's code (`RowAction` link inside the tip) and qa/BUGS.md (none); none.
Docs read: none (no new library API)
Card: `web/src/components/MODULE.rows/QA1126-WHERE-USED.md` (one Tests line); no frozen card line touched.

On the demo: Configure › Program structure, Tree, as Configuration author: on "Visitor programs" (greyed Delete) "See where used" shows under Edit and Delete; hover Delete: the reason only; click the link: the Where used panel.
Cost: US$0 (live AI off, no paid call). Context share: about 30%.

## Questions for the tech lead
1. Reviewer Nit 2: on a greyed row the actions take two lines (Edit and the control, then the link), so the row is 62 px, not 40, and its buttons sit above the name's line. Recommendation: keep it (the link must be visible, BIC-14, and the 9.5rem column cannot hold three controls on one line at 1024 without squeezing Used by); qa's re-score judges it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowA3Xt1W14SNFTLjZx
