Title: screens: UI-6 (UI-SHELL-POLISH) — case page header: the next step is the one primary, record tabs above the fold

**What and why.** Row UI-SHELL-POLISH, PR **UI-6** (lane UI-SHELL-C, case and tabs; concept `product/screens/UI-SHELL-POLISH/concept.md` §2.3 "Case page" and §8, with the gap round's fixes from https://github.com/expat-ready/xpatready/pull/7623 §13: G1, G5, G12, G20; founder look-OK P-1078). On main the case page's record tabs (IR-6's index) sat at y 841–886 at 1440 × 900, under the fold edge, and off the first screen on a phone; the case's next step was a small button inside the Next step card; at 320 px the page scrolled sideways (scrollWidth 342).

**What a person can now do.** An Owner or case officer opening a case sees, at the top: the title with its status, one line naming the case (case number · reference), Details, and on the right the case's next step as the page's one filled button (the next-step rule's own action: "Open Government steps" when a letter is overdue, "Ready to file" once approved, …) with every other action under **More actions** ("New case from this case"). The record tabs follow directly under the header, above the fold at 1440 × 900. On a phone each header action is a full-width 44 px row, primary first; the tab row scrolls on its own, fades at the edge where more tabs wait, and keeps the current tab in view.

**Plan (as built).**
1. `runtime/case-header.tsx` (new): `CaseHeaderActions` — primary = `nextStepOf`'s button (same label and address, `data-case-primary`, keeps `data-overview-next-go`), "More actions" (Radix menu through `MenuRoot`, as `export-menu.tsx`); `useFillFirstScreen` keeps PL-22-K5's first screen (Overview + people cards fill it from 1024 px) by measuring the area's top instead of a fixed `calc`.
2. `runtime/cases.tsx`: the header (`data-case-header`), the meta line, the index moved from under the people cards to directly under the header; "New case from this case" moves into More actions.
3. `runtime/case-overview.tsx`: the Next step card keeps BR-3's words only (G20); no filled button left in the Overview (BIC-11, G12).
4. `runtime/case-links.tsx`: `NewCaseFromThisCase` becomes `useNewCaseFromThisCase` (same keys rule, same address).
5. `runtime/case-index.tsx`: edge fades and current-tab-in-view (G5). **Fault found and fixed:** at the top of a freshly opened case the row marked **Notes** as current (main's before shot shows it too). It read the sections while the workspace panel was still hidden (0 × 0 boxes: every section "passed", so the last won) and was never read again, because it watched the body, which keeps the screen's size. Now a read waits until the row has a size, the case page's own box is watched, and "at the end" needs the reader to have scrolled.
6. `runtime/submission.tsx`: the header sentence keeps 12rem, so at 320 px it wraps under "Submission to IRCC" instead of squeezing to 46 px and spilling "acknowledged," past the screen (the 342 px sideways scroll; WCAG 1.4.10).

**Done when** (§8 UI-6; each line a check in `tests/check_ui6_case_header_browser.ts`, 38 checks):
* Tabs above the fold at 1440 × 900: D1 (the row ends inside 900 px, after the header, before the Overview; y 226–271, was 841–886). Also at 390 and 375 (y 632–677). At the top the current tab is Overview, with recording mode on as filmed (fails on main's index: "notes").
* The header's primary is the status's next step and the only filled button: D2, in two prepared states. "Client answers": no primary (the rule gives no button), no filled button. A government step overdue: the primary is "Open Government steps" → `#gov-steps-h`, the one filled button in view; the Next step card has no button.
* At 375 and 320 no sideways page scroll, and the tab row shows it scrolls: D3 (scrollWidth = width at 390, 375 and 320; right fade; after picking Notes at 375 it is in the row's view and the left fade shows).
* Phone actions full width, 44 px, primary first: D4. More actions: Enter opens, Escape closes and returns focus, secondary: D5. axe serious/critical 0 on header and tab row at 1440 and 375: D6.
* Film 1 walk passes (below).

**Mutation.** The Next step card's button put back (`case-overview.tsx`) → the suite exits 1: "UI-6 D2 pass (a step overdue): it is the only filled button on screen" (two filled "Open Government steps") and "the Next step card keeps the rule's words only". Run on a fresh copy, then reverted. The tab-mark checks fail on the build before the fix (exit 1, `"notes"`).

**Checks (this cloud copy, 17 Dec; each suite on a fresh isolated copy, never :4400).**
* `check_ui6_case_header_browser.ts` 38/38, exit 0.
* `check_ir6_case_overview_browser.ts` 46/46, exit 0 (main: 46/46). Two lines follow the new order: the header, then the index, then the Overview; Tab from the header's last stop reaches the index.
* `check_pl22_k5_case_home_browser.ts` 26/26 (words in the first viewport ≤ 120 still holds: the panels start below it).
* `check_case_rq07b_links_page_browser.ts` 24/24; `check_stray_case_notfound_browser.ts` 97/97.
* Axe journey `check_pl11_a11y.ts` 250 PASS, exit 0 (Case page at 1440 and 375, light and dark: 0 serious/critical; 2.4.11 focus not hidden, 127 and 124 tab stops).
* Film 1 walk (`tests/demo/capture-demo.ts`, golden copy, recording on): **12 of 12 scenes PASS**, twice. It was run without its video, from an uncommitted copy with only `recordVideo` and the ffmpeg check removed. This cloud image has ffmpeg-1011, the capture wants 1013, and its download hosts are blocked here. The video run belongs on the Mac.
* `npm run typecheck`: web 0 errors; api 15 known, 0 new. eslint on every changed file: clean.
* Updated in this PR because "New case from this case" is now under More actions: `tests/qa/check_qa_gj14_renewal_screens.ts`, `tests/qa/check_qa1211_gj14_expiry_by_screens.ts` (one shared helper `tests/lib/case-more.cjs`, `clickCaseMoreAction`). Not run here (long qa walks); the PR's suites run them.

**Before and after** (`product/screens/UI-SHELL-POLISH/design/built/`): `ui6-case-before-{1440,390,320}.png` (main `1df4b53f6c`, the simulated Owner, no staff sign-in, recording on) and `ui6-case-after-{1440,390,320}.png` (this branch, the Owner signed in, recording on), the configured checkpoint's family case with a government step overdue. Mockup: `design/mockups/case-1440.png`, `case-390.png`.

**Not done here, with why (never silent):**
* **Details stays a fold-out under the meta line**, not an entry of More actions (§2.3's last line). Ten suites and `tests/lib/case-details.cjs` drive it as a `<details>` (PL-22-K5: Tab, Enter, Space, kept per case). Moving it changes K5's keyboard contract, and UI-6's Done-when does not ask for it. Proposed: UI-9, which rebuilds the tabs and Overview anyway.
* **The meta line shows case number · reference**, not representative and opened date. The case read (`CaseInfo`) carries neither. Adding them is a read change, so it should be its own row.
* **The tab row keeps IR-6's look and in-page addresses.** Real tabs with addresses, the underline look and "never switch on scroll" (P-1060) are UI-9's.
* At 320 × 700 the two full-width action rows put the tabs just under the first screen (y 790). The Done-when at 320 asks for no sideways scroll, and that holds.
* The side menu's rows above the page on a phone (see `ui6-case-after-390.png`) are lane A's (UI-2, UI-4).

**Review round 1 (Changes on `aef6a513`), fixed:**
* **Must 1, the access line for "New case from this case" passed regardless.** The entry lives in More actions, which Radix mounts only while open, so `count() === 0` held even when the entry was offered. `tests/lib/case-more.cjs` gains `caseMoreItems(page)`, which opens More actions, reads its entries and closes it ([] when there is no More actions at all). RQ-07-P2 W2's access line now asserts `new-case-from` is not among them. A new control line on the same case proves the reading sees the entry when it is there: a user with case create and edit gets `new-case-from`. **Mutation (the reviewer's):** with the key check deleted from `useNewCaseFromThisCase` (`case-links.tsx`), the suite exits 1 on that line (`{"limMore":["new-case-from"]}`), 24/25. Reverted, it is 25/25, exit 0, on a fresh isolated copy.
* Nit (not changed): on main the UI-6 suite's phone section crashes on the missing `[data-case-index-row]` before printing its own FAIL lines. It still exits 1 there, and on this branch the row exists.

**After the round-2 Approve on `c025faf2`, a missed suite (pr-suites part 20):** `tests/check_qa427_client_card_browser.cjs` still clicked "Confirm the answers" inside the Next step card (`[data-overview-next]`). UI-6 moved that link to the case header's primary (G20), so the walk timed out after 11 of its 17 checks. It now clicks `[data-case-header] a[data-case-primary=confirm]`; the card's words are still checked as before. On a fresh isolated copy: **17/17, exit 0**. A search of tests/ and acceptance/ for other clicks inside `[data-overview-next]` found none (IR-6 already uses the header's `data-overview-next-go`).

**Duplicate check:** BACKLOG (UI-SHELL-POLISH, PF-127, IR-6), open PRs and branches (`claude/*case-header*`, `*ui6*`: none), and #7623's concept. No other PR touches `runtime/cases.tsx`'s header.

**Docs read:** none (no new library API: `@radix-ui/react-dropdown-menu` through `MenuRoot` exactly as `modules/front-office/person-export/export-menu.tsx`; `ResizeObserver` and `matchMedia` are platform APIs already used in `case-index.tsx`).

**Card:** `web/src/runtime/MODULE.rows/UI-6.md` (entry point, test).

**On the demo:** open any case: the header's button is the case's next step; More actions › New case from this case; the tabs are right under the header.

**Cost:** US$0; live AI off.

**Questions for the tech lead:**
1. Details into More actions: in UI-9 (recommended, with the tab rebuild) or a separate row?
2. Representative and opened date on the case's meta line need the case read to carry them. Should that be a row, or is the line OK without them?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoYj7qP8SGyk9u1bGV
