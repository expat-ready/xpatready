# PR 7779 (UI-10) review round 14, fresh reviewer, diff only f602d6effe..a91320f406

**Verdict: Approve**
Head: a91320f406cb3895881070637aacebac842d717e (the local checkout's HEAD; origin ref not fetched separately)

0 Important, 2 Nit, 1 Pre-existing

## Scope checked
- `git diff f602d6effe a91320f406`: 4 files. `web/src/components/workspace.tsx` (+3/-2), `tests/check_tab_row.ts` (R13, +16), the PR body (+5/-1), and the round 13 record (new).
- Never-touch files: `git diff --stat` over `components/frame.tsx`, `runtime/cases.tsx`, `runtime/case-index.tsx`, `modules/platform/*` and `components/ui/controls.tsx` is empty. Unchanged.
- `npx tsc --noEmit -p web/tsconfig.json`: clean (exit 0).
- I ran no browser suites, as the brief said. The builder's counts (tab_row 69/69, ui1b 47/47, IR-6 46/46, pf31 78/78, UI-6 38, BASICS-NAV 20/20, R1c 148/148) are not re-checked.

## Round 13 findings
- **I1 (tab focus scrolled a case page back up to the row): fixed, at the root cause.** `workspace.tsx:85` `focusTab` now calls `.focus({ preventScroll: true })`. All four callers go through this one helper: `show` via onKey (line 367), `closeMany` (lines 271 and 300), `pin` (line 302) and `leave` (line 332). The only other `.focus()` calls in the file, lines 581 and 583, are the "+N" button and list. They sit in the row and only run while it is in use, so they are not on this path. Effect on other pages: the sticky row is always in view, so focus never scrolled there anyway. `preventScroll` also stops the overflow-hidden `nav` from being scrolled sideways, and the "+N" fit keeps the shown tab in sight. No behaviour change off a case page.
- **I2 (PR-body claim about shortcuts): fixed.** The new bullet names Alt+PageUp/PageDown (switch tabs) and Alt+Shift+W (close the shown tab), and says that no menu lists the open items. This matches `onKey` at `workspace.tsx:365-368`.
- **N1 (`--ws-top` stale at 93 px once the case-page row scrolled away): fixed.** `workspace.tsx:534`: the floor is `56 + offsetHeight` only when the computed position is `sticky`, else 56. The row's real foot (`getBoundingClientRect().bottom`) still wins while it is in view, and the scroll listener updates it. The sticky branch is the same formula as before, so other pages are unchanged.

## New in this diff
- **CI `parts (10)` (`check_ui1b_crumbs_browser.ts`):** `workspace.tsx:618` adds `[body:has([data-case-index])_&]:top-0` next to `:relative`. Its specificity, (0,2,1), beats `.top-14` at (0,1,0), so the relative row is no longer offset 56 px down over the Back link. This fixes the root cause (a `relative` box keeping its `top` offset). It changes no layout flow, so it cannot add scroll.
- **R13 (`check_tab_row.ts:442-457`)**
  - *Does it test what it claims?* Yes. It scrolls the shown case tab to min(600, room) and asserts `left > 100`, so the step cannot pass vacuously on a short page. It leaves with Alt+PageUp, comes back with Alt+PageDown, and asserts that the page did not come back higher than it was left (`back >= left - 8`). It also asserts that the shown strip's computed position is `relative`.
  - *Does it fail without the fix?* Yes, by reasoning. Without `preventScroll`, focusing a tab button in a non-sticky row at the top of the document scrolls it into view, so scrollY goes to about 0 and `0 >= left - 8` fails. This matches the builder's "back = 0".
  - *Does the relaxation hide a regression from this branch?* Not from this diff.
    - Nothing in it can add downward scroll. `preventScroll` only removes scroll. `top-0` on a relative box moves no flow. `--ws-top` is read only by the fixed Panel overlay and content (`controls.tsx:206-207`) and by the staff side menu's sticky `top` and height (`modules/platform/frame.tsx:198`). On a long case page, the menu's height does not set the document height.
    - The restore path itself is the same as main's. `show()` at `workspace.tsx:189-198` saves `window.scrollY` for the tab being left and restores `to.scroll` in one `requestAnimationFrame`. Against `origin/main...HEAD`, the only change in it is the `used` counter. The builder's run with the row sticky everywhere also points away from the row.
    - So the drift sits outside this diff (see Pre-existing 1). The relaxation is acceptable because the step's subject is "not pulled back up".

## PR-body claims
- "Other pages' scrolling: unchanged": **true**.
  - The non-sticky row and `top-0` apply only under `body:has([data-case-index])`. Only `case-index.tsx:107` sets that attribute, and only the shown tab's box is in the document.
  - The `--ws-top` sticky branch is the old formula.
  - `preventScroll` changes nothing where the row is sticky (see I1).
- "R13 fails without the fix: back at 0": consistent with the code (above).
- "the case-page row was made `relative` but kept `top-14` … Fix: `top-0` with `relative`": matches line 618.
- Round 13 summary in the PR body: matches the round 13 record in this diff.
- The 187 px drift bullet is disclosed as open, for the tech lead, with an accurate statement of what R13 holds.

## Findings
1. **Nit** `tests/check_tab_row.ts:456`. Bug class: a test bound open on one side. The check is `back >= left - 8` with no upper bound, so R13 would also pass if the page came back at its foot. Today's known drift is +187 px. Fix: bound it loosely (for example `back <= left + 250`, with a comment pointing to the open drift) so that a worse drift shows up. The alternative is to tighten it to `Math.abs(back - left) <= 2` when the tech lead fixes the drift.
2. **Nit** `tests/check_tab_row.ts:451`. Bug class: a misleading name. `rowFixed` holds the computed `position` and is asserted to be `"relative"`, not fixed. Fix: rename it `rowPosition`.
3. **Pre-existing** `web/src/components/workspace.tsx:197` (the `show()` restore) with `:184` (the refetch on `active`). Bug class: a scroll place not kept. The builder reports that a scrolled case tab, shown again, comes back 187 px lower (600 to 787). The restore code is the same as on main, and the builder sees the drift with the row sticky too. The likely cause is that the single-rAF `scrollTo(0, to.scroll)` runs before the page redraws on show (the stale refetch, or content that keeps loading). I did not reproduce it; this is unconfirmed. Fix, for the tech lead (outside this diff): restore after the shown page's layout settles (for example, re-apply until the height is stable, as `useJumpOnLoad` does), and then tighten R13 (Nit 1). It is disclosed in the PR body.

## Not raised
- The case-page trade-off (the row out of view once the page scrolls) was decided in earlier rounds and is sent to the tech lead. It is outside this diff.

Reviewer: Approve a91320f406cb3895881070637aacebac842d717e
