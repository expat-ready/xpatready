# Break report: QA1126-WHERE-USED ("See where used" moves out of the tooltip), PR #6837

**Head under test:** `67153dceda15e7f9823f1d1d9ffdbef932062646` (branch `claude/screens-qa1126-where-used`). **Scope:** Program structure (`/structure`, Tree and List), configuration author and read-only approver; the other users of `RowAction` (Shared library › Forms, library item pages).

**How I ran it.** I used an isolated copy `brk_q1126` on :4481 (never :4400). The shared checkout had its `lifecycle/index.tsx` reverted to main by another session part-way through, and that rebuilt the shared `web/dist`. So I served my copy from a detached git worktree at the exact head, with a fresh `web-fresh` build that I confirmed holds `basis-full … justify-[inherit]`. I seeded it with `check_w1_structure_browser.cjs 4481 xr_studio_brk_q1126` (153/153 PASS). Then I wrote my own Playwright walks (Chrome) for layout, keyboard, mouse and the reader, and read the accessibility tree over CDP. Through SQL I added a long, mixed-script name and retired rows. On fresh restarts of the same copy, `check_forms_s4_library_browser.cjs` passed 114/114 and `check_c119_library_items_browser.cjs` passed 30/30. I stopped the copy and removed the worktree. Live AI was off; cost US$0. Screenshots are in the session scratchpad and are not committed.

## Findings

### F1. Minor: below 640 px, a greyed row's actions column swells and "See where used" leaves the greyed control
- **Did:** Tree at 375 px and at 512 px (1024 at 200 %), and List at 375 px. I measured each row's cells (`getBoundingClientRect`) on the "Visitor visa" row (greyed Delete) and on the rows next to it.
- **Expected:** the link wraps under Edit and the greyed Delete, and the row keeps the same columns as the rows around it.
- **Actual (Tree):** the actions column is `auto` under 640 px (`max-sm:grid-cols-[minmax(0,1fr)_auto]`, `structure.tsx:365`). A `flex-wrap` box has the max-content width of all its items laid out on one line. So on a greyed row the column grows from 129 px to 239 px:
  - At 375 px the status cell shrinks to **49 px** (41–90; 159 px on other rows). The 99 px "In progress" chip runs **50 px past its cell** into the actions column.
  - "See where used" starts at x 107, under the status chip. That is 100 px left of Edit (x 208), where every other row's actions start.
  - At 512 px the link floats mid-row (text 244–336) while Edit sits at 346.
  - At 639 px the same thing happens (actions 362–601 against 472–601 on other rows).
- **List view** at 375 is fine: the link sits under Edit / Delete, left-aligned.
- **Where:** `web/src/components/lifecycle/index.tsx:32` (`flex-wrap` on `[data-row-action]`) with the `basis-full whitespace-nowrap` link at :39. There is no sideways scroll and no painted overlap, so the severity is Minor.

### F2. Minor: "See where used" is not aligned with Edit and Delete at any width (`justify-[inherit]` produces no CSS)
- **Did:** I read the computed position of the link's text against Edit and the greyed Delete at 1440, 1024 and 720 px (1440 at 200 %), with the details panel closed and open. I also searched the built CSS for the class.
- **Expected:** the link text sits under the right-aligned actions (the comment says "wrapping under Edit and the greyed control").
- **Actual:** the built CSS has no `.justify-\[inherit\]` rule (`grep` on `web/dist/assets/*.css`; only `basis-full{flex-basis:100%}` is generated). The button is the full 152 px of the column, with its text at the left:
  - At 1440 the text is at x 1251–1343, Edit starts at 1266 and Delete ends at 1395.
  - So the link begins 15 px left of Edit and ends 52 px short of the right edge, aligned with nothing.
  - The empty right part of the box, under "Delete", is still clickable and opens Where used.
- **Where:** `lifecycle/index.tsx:39` (`justify-[inherit]`).

### F3. Minor: the link is offered where the reason is not about use (Restore greyed because a parent is retired)
- **Did:** with Show retired on, I retired "Study permits (students)" and the "Study permit" under it.
- **Expected:** a visible "See where used" only where Where used helps explain the greyed control.
- **Actual:** "Study permit" shows a greyed Restore with the reason "Can't restore yet: "Study permits (students)" above it is retired. Restore it first." and a visible "See where used". Clicking the link opens Where used, which lists nothing that stops it: only "Kept, does not stop it (1)", a retired sub-category. The link sends the author to a panel that does not hold the answer.
- **Where:** `structure.tsx:414` (`onWhere={canAuthor && a.why ? onEdit : undefined}`). The condition is the same as before. The PR turns it from hover-only into a permanent visible control on every such row.

## What held
- **Tooltip is text only:** on hover, focus and click it shows just the reason, with 0 buttons or links inside. On focus the reason opens on the side above the control (Radix `top`), so it never covers the link below.
- **Mouse:** clicking the greyed control opens no confirmation (`[data-impact-panel]` 0) and the reason stays open. Moving to the link and clicking it opened Where used for the right row, with the row centred, at the top and at the bottom of the viewport.
- **Keyboard:**
  - Only the current row holds tabindex 0. Links on other rows are −1, for example `0,-1,-1`.
  - Tab order inside a row is Edit → greyed Delete (reason shown) → See where used → out of the outline.
  - Shift+Tab goes back, and ↑ / ↓ from the link move to the next row's Edit.
  - Escape closes the reason (WCAG 1.4.13 (content on hover or focus)) and keeps focus on the control.
  - Space and Enter on the link open Where used, and the URL gets `node=…`. Back returns.
  - The Delete key while focus is on the link does nothing.
- **Screen reader (CDP accessibility tree):**
  - The greyed control is named "Delete Temporary residence", with `aria-disabled` and the description "Can't delete: "Visitor visa" under it has a setup draft." taken from the hidden copy.
  - The link is named "See where used for Temporary residence", so its accessible name contains its visible label.
  - Removing `label` from `Tip` left no tooltip without a name.
- **Layout from 720 px up:** at 1440, 1024, 720 (1440 at 200 %) and with the details panel open, in Tree and List, there is no overlap with Status, "Cases may be opened from" or "Used by", the link stays inside its row and is never clipped, and there is no sideways scroll. At 375 and 512 the page has no sideways scroll either (F1 is about position, not overflow). A 113-character name in German and Chinese wraps in the name column, and the actions stay put.
- **Read-only approver (user-B):** 18 greyed rows in Tree and 9 in List, with 0 "See where used" and 0 wrapping action boxes.
- **Other users of `RowAction`:** `own` is false without `reasonOnControl`, so their output is unchanged by construction. The Forms suite (114/114) and the library item suite (30/30) pass on this head.
- **Script errors:** none in any walk.

## Not counted (existed before this PR)
- Each row's status chip (`StatusChip`, default `tabIndex=0`) is a Tab stop on every row. Tab from the current row's link lands on the "In progress" chip of another row, so the outline is not one Tab stop. This predates the PR and is not in its scope.
- Escape does not close the details panel opened by the link.

**Counts: Blocker 0 · Major 0 · Minor 3.**
- F1 Minor: under 640 px the actions column of a greyed row grows to 239 px. The status chip spills 50 px out of its cell, and "See where used" sits 100 px left of Edit (`lifecycle/index.tsx:32,39`; `structure.tsx:365`).
- F2 Minor: `justify-[inherit]` generates no CSS, so the link's text is left-aligned in a 152 px box and lines up with neither Edit nor Delete. The empty area under Delete is clickable (`lifecycle/index.tsx:39`).
- F3 Minor: "See where used" shows on a Restore greyed because a parent is retired, and Where used lists nothing that stops it (`structure.tsx:414`).
