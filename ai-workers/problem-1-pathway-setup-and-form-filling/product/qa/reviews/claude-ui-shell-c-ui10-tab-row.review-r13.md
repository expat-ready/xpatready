# PR 7779 (UI-10) review round 13, fresh reviewer, diff only 245fdec1b8..f602d6effe

**Verdict: Changes (Block)**
Head: f602d6effee499df7e4a6d0d9526be3f093db749 (same as origin/claude/ui-shell-c-ui10-tab-row)

2 Important, 1 Nit, 0 Pre-existing

## Scope checked
- `web/src/components/workspace.tsx`: the slot override is removed (line 441). The strip gets `[body:has([data-case-index])_&]:relative` (line 617).
- The PR body changes: the R1c bullet, and a new section "CI `parts (2)` on 7ffcb800".
- The round 12 record is added.
- (d) Never-touch files: `git diff --stat` shows no change in `components/frame.tsx`, `runtime/cases.tsx`, `runtime/case-index.tsx`, `modules/platform/*` or `components/ui/controls.tsx`.
- `npx tsc --noEmit -p web/tsconfig.json`: clean (exit 0).

## (a) The selector
`web/dist/assets/index-*.css` holds `body:has([data-case-index]) .\[body\:has\(\[data-case-index\]\)_\&\]\:relative{position:relative}`. Its specificity is (0,2,1) against `.sticky` at (0,1,0), so it wins whatever the order. The index (`case-index.tsx:107`) is still `sticky top-14`, so `--case-jump` (line 44, 56 + index + 16) holds again. This is a fix of the root cause of the IR-6 failure: the withdrawn override broke the index's 56 px assumption.

## (b) Side effects
- Hidden tabs: TabHost appends only the shown tab's box to the slot and removes it on hide (`workspace.tsx:492-499`). So `body:has(...)` sees only the shown tab's case index. A hidden case tab does not change the row on a staff page. OK.
- The notice and the "+N" list are `absolute top-full` (lines 650, 660). The strip is still positioned (`relative`), so they stay anchored under it, but they scroll away with it (see Important 1).
- `--ws-top`: see the Nit.

## Findings
1. **Important** `web/src/components/workspace.tsx:85` (`focusTab`), reached from `show()` at line 276 (and `close()` at line 271 and line 326). Bug class: a regression in keeping each tab's scroll place, made by this diff. `show()` queues `scrollTo(0, n.scroll)` and then `focusTab(n.id)`, both in `requestAnimationFrame`. `focusTab` calls `.focus()` on the tab button without `preventScroll`. While the row was sticky, the button was always in view, so the focus did not scroll. Now, on a case page, the row is `relative` at the top of the document. Coming back to a case tab that was scrolled (by clicking a tab, Alt+PageUp/PageDown, or closing the tab in front) restores the scroll and then focus pulls the page back up to the row, so the page's place is lost.
   I checked this in Chromium 1243 with a minimal page that copies the two rAFs: sticky gives scrollY 800 (kept), relative gives 0 (lost). Neither `check_tab_row.ts` nor `check_pf31_multitab_browser.ts` tests getting a scrolled case tab's place back, which is why 68/68 and 78/78 still pass.
   Fix: `focus({ preventScroll: true })` in `focusTab` (or only when the strip's computed position is not `sticky`). Add a step to `check_pf31_multitab_browser.ts`: scroll a case tab, switch away and back, and assert that scrollY is restored (within 2 px).
2. **Important** `product/qa/reviews/claude-ui-shell-c-ui10-tab-row.pr-body.md`, the "For the tech lead" bullet (new section, line ~211). Bug class: a claim in the evidence that the code does not back. The bullet says "Alt+Shift shortcuts and the menu still reach the tabs". `workspace.tsx:366-371` has only two shortcuts:
   - Alt+PageUp/PageDown switch tabs, with no Shift.
   - Alt+Shift+W closes the shown tab.
   No Alt+Shift shortcut reaches a tab. No "menu" reaches the tabs once the row has scrolled away: `modules/platform/frame.tsx` lists no open items, and the tab's context menu needs the row in view. Reaching a tab by keyboard also scrolls the page to the top (Important 1).
   The tech lead is asked to accept the trade-off on the strength of this line. Fix: state the real shortcuts (Alt+PageUp/PageDown, Alt+Shift+W), drop "the menu", and say that the row is reached by scrolling to the top.
3. **Nit** `web/src/components/workspace.tsx:533`. Bug class: a stale layout variable. `--ws-top` = `max(56 + offsetHeight, bottom)` stays at about 93 px after the non-sticky row has scrolled off. So, on a scrolled case page:
   - The `controls.tsx:206-207` Panel overlay and content start 37 px below the bar, and a band of the page (the case index) shows above the backdrop. Radix's modal makes that band inert, so it is cosmetic.
   - The staff side menu (`modules/platform/frame.tsx:198`, `md:top-[var(--ws-top)]`) sticks 37 px low.
   Fix: when `getComputedStyle(el).position !== "sticky"`, use `max(56, bottom)`.

## Not raised
- The trade-off itself (on a case page, the row is out of view once the page scrolls). It is disclosed and sent to the tech lead with a follow-up named (`case-index.tsx` reading `--ws-top`). That is a scope decision, not a finding.
- I re-ran no suites, as the brief said. The counts reported for IR-6, tab_row, pf31, UI-6 and R1c are not re-checked.

To approve: fix Important 1 (with its test step) and Important 2.
