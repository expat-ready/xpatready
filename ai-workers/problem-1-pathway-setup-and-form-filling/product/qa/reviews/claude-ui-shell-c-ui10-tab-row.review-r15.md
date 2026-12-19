# UI-10 (#7779) review round 15: diff only (REVIEW.md §6), the merge with UI-4b (#7786) and main

**Verdict: Approve**
Head: f0a4484b5dd4b7e8ff1b229678b55fbeeb756d23 (diff 8e66297a..f0a4484b; UI-4b head b6943ef2c586132f6fb5dfe81b36450a8990bc9a; main f1eb0db6e8)

0 Important, 1 Nit, 0 Pre-existing

## What I checked
1. **Hand resolutions.** I ran `git show --remerge-diff` on all five first-parent merges (92c34d43, ce518696, 19d0cc9f, 004e3d0b, ee627bd6). Only ce518696 has a hand resolution, in one file, `tests/check_tab_row.ts`. The other four merge cleanly with no hand edits. The final commit f0a4484b changes only the PR body (+6 lines).
2. **UI-4b's intent in check_tab_row.ts.** UI-4b changed the file in the same way at all three of its heads (42de9931, 583564a0, b6943ef2), relative to main's base:
   - (a) In S2 at 390, a `drawer()` helper opens `header [data-menu-button]`, both before the first menu read and before each entry's click.
   - (b) In S6 at 1440, a wait locator also accepts `header [data-menu-button]`.

   (a) is kept in UI-10's P1 at check_tab_row.ts:464-470, word for word: the helper, the open before reading the entries, and the re-open before each click (an entry's click closes the drawer). (b) has no counterpart because UI-10's rewrite has no S6. Its R-steps run at 1440, where the side menu is in `[data-workspace-open='menu']` and there is no drawer, so nothing is lost. The only other page at 390 is P2/P3, which never touches the menu. Nothing else of UI-4b's in this file was lost.
3. **This branch against #7786's head** (`git diff b6943ef2c5 f0a4484b5d`, 81 files with the review records). The non-UI-10 files (qa/BUGS.md, qa/CAPABILITIES.md, reports/after-merge-2026-12-19-1051.md, tests/qa/walk_selfserve_firm_1219.ts, the qa r15 body) are identical to main f1eb0db6, so they come from main. The rest are UI-10's own files. b6943ef2 is an ancestor of the head.
   - `check_bk2_fold_outs.ts`: UI-10 adds its `data-ws-more ` row next to UI-4b's `menu-drawer.tsx data-menu-button` row. Both are present, no conflict.
   - `check_ui1b_crumbs_browser.ts`: UI-10's change is inside `geometry()`, where `head` becomes the strip's foot when the strip is lower. UI-4b's C3 billing line reads its own `headFoot` from `header` directly and checks `menuFoot === null` below 768. The two don't overlap, and UI-4b's phone rule is untouched.
   - UI-10's files don't touch `menu-drawer.tsx`, `modules/platform/frame.tsx` or `components/frame.tsx`. Layering is consistent: the drawer and scrim are z-40, the header z-30, the strip (sticky top-14) z-20, the "+N" list z-30, and the tab menu z-50.
   - Drawer links are outside `[data-workspace-open]`, so a plain click goes the browser's way (workspace.tsx:361). That matches main, where `AccountMenu small` was drawn inside the page and also outside that wrapper. The merge changes no behaviour here, and P1 covers "no tab at 390".
   - `npx tsc --noEmit -p web/tsconfig.json`: clean (rc 0). I ran no browser suites. I relied on the builder's counts.
4. **PR body, "Merged with UI-4b (#7786) and main"** (pr-body.md:220-224). It matches the facts: one conflict, in check_tab_row.ts; UI-10's version kept, with UI-4b's drawer step carried into P1; UI-4b heads 42de9931, 583564a0 and b6943ef2 named as merged; must not land before #7786. Current main (f1eb0db6) is merged.

## Nit
- N1, pr-body.md:221, record accuracy. It says "UI-4b edited main's older S2 at 390". UI-4b also edited S6's wait locator (adding `header [data-menu-button]`), and that edit was dropped with UI-10's rewrite. It is harmless, since there is no S6 and nothing at 1440 uses the drawer (see 2(b)). Fix: add "and S6's wait (not needed: UI-10 has no S6, and nothing at 1440 uses the drawer)".

## Journey score
Not scored this round: this is a diff-only review of a merge with no new UI-10 behaviour (REVIEW.md §6). The reviewer journey scores from rounds r1-r4 stand.

Reviewer: Approve f0a4484b5dd4b7e8ff1b229678b55fbeeb756d23
