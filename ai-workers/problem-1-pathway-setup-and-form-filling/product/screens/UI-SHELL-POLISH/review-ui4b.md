# Review: UI-4b, the staff header (R1.80, PR #7786), fresh reviewer, round 2

Round 1: Changes on `020246329330d4ab1e77b44f8e6f6ef94f8735dc` (I1, I2, N1, N2; this file's git history at a00252d368 holds the round-1 text).

Head reviewed: `a4908370db27dc222b52e5dd2cc40ec8aef7b44f` (branch `claude/ui-shell-e-ui4b-header`). The code is as at 77f2711ac2 / 166f1fd5fc. The two commits after 77f2711ac2
are docs only: 0790480cb7 adds the tech lead's line to concept §2.2 (names over about 40 characters show 2 lines, then "…", break report B2), and a4908370db records the B2 and B5 answers in the PR body.
Scope (P-277, round 2 is diff only): `git diff 020246329330d4ab1e77b44f8e6f6ef94f8735dc..a4908370db27dc222b52e5dd2cc40ec8aef7b44f`. That is commit 2b1ed7b836 (round-1 fixes), 166f1fd5fc (breaker Minors B1, B3, B4) and the PR body, break report and concept text.
Ran on the isolated copy :4481 (`xr_studio_rev_ui4b2`, Sample-seeded, live AI off, PLATFORM_IDENTITY=local, US$0; never :4400; stopped afterwards):
`check_ui4b_header_browser.ts 4481 xr_studio_rev_ui4b2` gave 30/30, exit 0 (the logo case was not run: this copy has no logo). I also ran my own Playwright probe (scratchpad `rev/walk3.cjs`).
It covered `/home`, `/money/invoices` and `/cases` at 360, 640, 660, 700, 767, 768, 900, 1024, 1100, 1279, 1280, 1440 and 1920, each with the Sample name and with a 200-character name (the API maximum).

**Summary: 0 Important, 2 Nit, 0 Pre-existing.** Not a risky PR under REVIEW §5 (no money, permission, schema, CI or merge-rule change in this diff).

## Round-1 findings
* **I1 (Find and Help hidden on area pages at < 768 px): resolved (root cause).** `web/src/modules/platform/frame.tsx:286` adds `drawerOn = !!pageWho && !area`. The `max-md` hide classes now apply only when `drawerOn` (`:306`), and the drawer and menu button use the same flag, so "hidden in the header" and "offered in the drawer" can no longer disagree. I checked it on `/money/invoices` at 390: no menu button, and Find and "?" both visible (H5 fail case, which I also saw pass on my copy). No sideways scroll at 360–767.
* **I2 (a long firm name widened the page from 1280): resolved (root cause).** `web/src/components/frame.tsx:215` drops `xl:flex-none xl:shrink-0 xl:line-clamp-none`, so the block shrinks and clamps at 2 lines at every width. I measured `scrollWidth == innerWidth` on all three pages at every width from 360 to 1920, with a 200-character name too, and no header control was off screen. The Sample name stays whole on one line at 1440 (674 px box), which matches the mockup. The new H1 fail case (110 characters at 1280 and 1440) covers it.
* **N1 (monogram ink for mid tones): resolved.** `header-monogram.ts:42-45` picks whichever ink contrasts more when white misses 4.5:1. The doc comment now says this instead of claiming that letters are always readable. Rules T2 adds `#7a7a7a`.
* **N2 (DW6 title): resolved.** `check_pf18s_help_browser.ts:223` now reads "the '?' is offered once, in the menu drawer (UI-4b)" below 768.

## New code (breaker B1, B3, B4)
* **B1, `components/frame.tsx:215` `sm:min-w-36`:** held. At 640–1024 on all three pages the Sample name has whole words on at most 2 lines and is never cut. The cost lands on the person's name (see N3).
* **B3, `menu-drawer.tsx:23-27, :48-50`:** `measure` is split from `show` and runs on `resize` only while the drawer is open, and the listener is removed on close. The H5 fail case showed header, drawer and scrim all at 97 px after 390 → 740.
* **B4, `menu-drawer.tsx:39-46`:** when the window widens past 768, focus moves to the header's first link only if it was in the drawer, on the now-hidden button or on `body`. Focus that is somewhere else is left alone. The check closes the drawer before it moves focus, and the focus move waits a frame (`requestAnimationFrame`) until the drawer's content is gone. The H5 fail case lands on the `A` home link, which is visible.
* **Concept line 0790480cb7:** settles B2 for widths up to 1024. It matches what I measured: a 200-character name shows 2 lines, then "…", at every width up to 1440, and is whole at 1920.

## Findings
**N3 (Nit, a squeeze moved rather than removed; symptom of B1's fix).** `web/src/components/frame.tsx:215` `sm:min-w-36`, together with `modules/platform/frame.tsx:309`. At exactly 768–~780 px the person's name in the header shrinks to 26 px ("E…"), down from 104 px at 767 and 900. At 640 it is 90 px, and on Money at 640–660 it is 46–66 px. Its full text stays in its tip, and the concept moves it to the avatar menu in UI-3a, so this is not Important. Fix (optional): give `[data-staff-name]` a small floor from `sm` (for example `sm:min-w-16`), or leave it to UI-3a and say so in the PR body.

**N4 (Nit, the comment is wrong about the test).** `tests/check_ui4b_header_browser.ts:17` says "a 112-character firm name", but the string is 110 characters (the run prints "110-character", as does the PR body). Fix: say 110, or "a name over 100 characters".

## D1–D20 (only what this diff touches)
D1 concept fit 1 · D2 states 1 · D3 words 1 · D4 keyboard 1 (B4) · D5 focus 1 (B4) · D6 screen sizes 1 (I1, I2, B1, B3; N3 noted) · D7 contrast 1 (N1) · D8 axe 1 (H6 at 1440 and at 390 with the drawer open, 0) · D9 team look 1 · D10 tests 1 (each fix has a fail case, reported to fail on 0202463293 or a00252d368) · D11–D16 not touched · D17 and D20 simulated only.
BIC (EXPERIENCE §6): BIC-19 (red only for errors): Met. Help reachable on every staff page: now Met (I1).

## Journey test (reviewer role, the one score for this check)
I walked the journeys again as the Sample firm's Owner, in a Playwright browser: (6) at 390 on Money, look for Help: "?" and Find are in the header, Passed.
(7) a firm with a long name at 1280 and 1440: no sideways scroll, Passed. (9) a tablet at 768–900: the firm's name is whole, every control is on screen, Passed.
(10) at 390 open the drawer by keyboard, then widen to 1024: focus is on the home link, Passed. (11) with the band shown, open the drawer and resize to 740: no gap, Passed.
Journeys 1–5 and 8 are unchanged by this diff, and H2–H6 still pass. Nothing was written apart from the check's own rows (unread notifications and the firm name), which it puts back.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 6, 7, 9–11, and 1–5, 8 still pass via H2–H5 |
| Next step obvious | 1 | Find and "?" where they were on area pages; "Open menu" elsewhere |
| Plain words | 1 | unchanged labels |
| Feedback and state | 1 | aria-expanded, the × icon, the dot |
| Correct data | 1 | the firm name comes from the read; the tip is whole (H1) |
| Error recovery | 1 | resize while open keeps focus and geometry (B3, B4) |
| Accessibility and screen sizes | 1 | no sideways scroll at 360–1920 on three pages; N3 is a Nit |
| Speed | 1 | no wait over 1 s seen |
| Visual quality | 1 | 1440 is as the mockup (the name on one line, 674 px) |
| Trust and sources | 0.5 | the Sample band shows with recording off; no AI here; not a full check |

**Journey score: 9.5/10. Pass (8 or more, no 0).** Not tested: a real screen reader, a real phone or tablet rotating, and an intended user walking the screens unaided.

## Questions (left out, for the Lead)
* The new concept line covers names over about 40 characters up to 1024 px. At 1440 a name over about 165 characters (the API allows 200, sign-up 120) also shows "…" after 2 lines. Should the concept's "never cut at 1440" also say "for names up to the sign-up limit"?

Reviewer: Approve a4908370db27dc222b52e5dd2cc40ec8aef7b44f

---

## Push after Approve (5fba15b0a1 → c311467ec7)
Scope (P-277, P-293: a push after Approve counts as a round and is read diff only): `git diff 5fba15b0a11b266d51b66491ba98bac53f564fde..c311467ec778833c7c63cbc5ef7a6d92dc1bbf9d`, commits b93aeba928, 5bd2e22af1, faae3fb780, c311467ec7. Head reviewed: `c311467ec778833c7c63cbc5ef7a6d92dc1bbf9d`.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Not a risky PR under REVIEW §5 (tests, one web file, the PR body).

What I ran on this head (live AI off, US$0, never :4400): `check_ui4b_header_rules` 24/24 (tsx in Node, so the JSON import loads there); `check_bk2_fold_outs` 16/16; `check_pl22_tokens_guard` 28/0; `check_pl22b_components` 20/0; `tsc -p web` exit 0 and `product/tools/typecheck.mjs` "no new type errors (15 known, 0 fixed)", web 0, api with the NodeNext check; `vite build` (to the scratchpad) exit 0, with the token file bundled into the frame chunk; on my isolated copy :4481 (`xr_studio_rev_ui4b3`, stopped afterwards) `check_ui4b_header_browser` 30/30 (monogram `rgb(8, 98, 197)` at 1440 and 390); `walk.mjs j_87` 13/0 on its own copy, with W5 and W7 at 1440, 1024 and 400 px.

The three checks:
* **JSON import (`header-monogram.ts:4`), sound.** `with { type: "json" }` is the standard form. Vite 8 bundles it, tsx 4.23 on Node 22 loads it (the rules test passed), and both web (`moduleResolution: bundler`) and api (NodeNext, which needs the attribute) typecheck. The three values read are #0862c5 (`erv2.primary.600`, unchanged), #2d2d2d (`erv2.neutral.900`) and #ffffff (`color.primary-contrast`; the file's dark-mode value is not read).
* **Contrast, the comment's promise holds.** The promise is white letters when they reach 4.5:1 (WCAG 1.4.3, contrast minimum), otherwise the better of white and dark. White is unchanged, so every saved colour still takes white: `api/src/platform/branding/branding.ts:44` refuses a colour under 4.5:1 on white, and the fallback #0862c5 has 5.9:1. Dark on a light tile is still at least 4.5:1 down to tile luminance 0.30, and #2d2d2d on white is 13.8:1. The cost of a lighter dark ink: for colours that never passed Branding, the band where neither ink reaches 4.5:1 widens. Over the 256 greys the worst case goes from 4.23:1 (#7b7b7b) to 3.73:1 (#858585), and the greys under 4.5:1 go from 10 to 29. The product cannot reach that band, and the comment says the band exists, so this is no finding. The old #111827 also disagreed with the token the comment named; that is fixed here.
* **openHub at 768 px or wider (`tests/lib/settings-hub.ts:16`), no break.** `openAccountSection` (`tests/lib/shell.cjs:45-51`) clicks the wide menu's entry when the wide menu shows. Before, openHub clicked the first visible entry. The new locator is strict, and the wide menu holds 0 or 1 entry per address (`accountSectionCount`), so it resolves the same element. Below 768 it opens the drawer only when it is closed (`openPhoneMenu` checks `aria-expanded`). j_87 at 1440 and 1024 passed on my run, and the builder reports j_35, j_46 and j_92 (openHub callers) passing.
* **BK-2 row (`tests/check_bk2_fold_outs.ts:39`):** right. The button is a menu button (it opens the drawer, and its `aria-expanded` says so), not a fold-out section.

Finding:
1. **Nit, `web/src/modules/platform/header-monogram.ts:4`, bundle weight.** The default import ships the whole token file (34 KB raw, about 19 KB minified, about 5 KB gzip, with every `$description`) in the frame chunk that every staff page loads, to read three hex values. Fix (later, optional): have `tools/tokens.mjs` write a small generated TS module of the values code needs, and import that instead.

Journey test (reviewer role): this push changes no screen behaviour apart from the dark letter colour, which the product cannot reach. I re-ran J-87 (13/0, Settings and Activity log reached from the menu at 400 px through the drawer) and H1–H6 (30/30). **Journey score unchanged: 9.5/10, Pass.**

Reviewer: Approve c311467ec778833c7c63cbc5ef7a6d92dc1bbf9d

## Push after Approve (c311467ec7 → d12d7aa773)
Diff only (P-293, a push after Approve is a diff-only review that counts as a round): `git diff c311467ec7..d12d7aa773`, four checks and the PR body; no app code. **0 Important, 1 Nit, 0 Pre-existing.**

What each changed assertion proves now (read against `web/src/modules/platform/frame.tsx` and `menu-drawer.tsx` at d12d7aa773: `[data-staff-menu-small]` is drawn only inside the open drawer, which renders nothing while closed):
* `tests/check_nav_home_fix_browser.ts:86`: it opens the drawer (`waitForStaffMenu`) before reading; the claim (one /home link, "Work", current on /home only) is unchanged. Not weakened.
* `tests/check_corp_nav_browser.ts:122` `menuReady`: it waits for the side column or the menu button, then `openPhoneMenu`, then a group in the box. If the drawer did not open, the wait times out and the check fails. The Z absence line still also needs `clients` present (line 141), so an empty menu cannot pass it. Not weakened.
* `tests/check_adopt05_nav_shell_browser.ts:136-139`: "each group is one line" (height ≤ 48) was a property of the old row strip and cannot hold for a vertical list. The new check (no page scroll sideways, and each `nav[data-nav-group]` inside the drawer's left and right edges) is the right property for the drawer. In a flex column, an unbreakable label widens its nav past the panel, and this check catches that. BR-1 (each entry once, in its group's landmark, the group names "<group> sections") still runs on the drawer's menu. The drawer's own 300 px at left 0 is proved by UI-4b H5 (`check_ui4b_header_browser.ts:130`). Not weakened.
* `tests/check_ui1b_crumbs_browser.ts:161-166` C3 at 390: `menuFoot === null` with the drawer closed means no menu rows are drawn in the page, which is exactly UI-4b's change (PF-19ms rows replaced). "Settings" 12 px over the title and aligned with it are unchanged. See Nit 1 on the header bound.
* PR body, `check_c95_release_update_browser.ts`: the failing node is case-overview's "How this is worked out" link (`runtime/case-overview.tsx:50`, `href="#readiness-h"`, `min-h-6`), at 1440/1024 in state "notice". UI-4b does not touch it. The CI log shows that both failures were the same job's try and retry, so they are not independent. The builder's 65/65 on main 79ca422458 and on the merge, plus not changing it here, is a fair account. If it fails again on d12d7aa773's CI, that is the tech lead's question as the body says, not a reason to block this push.

Re-run on my own isolated copies at d12d7aa773 (live AI off, US$0, both copies stopped): `check_ui1b_crumbs_browser.ts` 47/47 on :4481, `check_adopt05_nav_shell_browser.ts` 43/43 on :4482. I did not re-run nav-home-fix (33/33) or corp-nav (44/44) and rely on the builder's runs for those.

### Findings
1. **Nit** `tests/check_ui1b_crumbs_browser.ts:165`: weak assertion (lower bound only). `g.row.top >= headFoot` proves "under the header" at any distance, not that the crumb is the first thing under it (frame.tsx's UI-4b comment says so). The old `>= menuFoot` was the same kind of bound, so nothing was lost. Fix (optional): also require `g.row.top - headFoot <= 24`, since it measures 20 today (76 vs 56).

Journey score: unchanged at **9.5/10**. This push changes no product code, so the journeys walked on a4908370db still stand.

Reviewer: Approve d12d7aa773201673dd2243d7ecf24b8be3b2b0c0

# Review: UI-4b, diff-only round after the main merge (push after Approve on 08d1dddfc2), head 42de993124

**0 Important, 1 Nit, 0 Pre-existing.**

Scope (REVIEW.md §6, P-277, P-293): only `git diff 08d1dddfc2..42de993124`. That covers the merge b0c34f6ce1, read with `git show --cc` and with `git diff 215ff1e33e b0c34f6ce1` for main's side, plus 42de993124 (two checks open the drawer at 390) and dc6d0fd4af (the PR body section "Conflict with main after UI-3b merged"). Round count: this reviews a push after Approve, so it counts as a round (P-293). Whether it needs a `Lead allows round 3:` line is for the tech lead, who sent it.

## What main's side kept (checked line by line)
* `web/src/modules/platform/frame.tsx:322-328`: UI-3b's area wrapper is there unchanged. The area's own menu sits beside its page from 1280 px (`xl:flex`, `data-area-menu`, `data-workspace-open="menu"`, `data-area-page`), the hub's `HubSection` is still used for non-area pages, and the area returns `page` when it draws no menu.
* `frame.tsx:313`: main's `menu={pageWho ? <AccountMenu me={pageWho} /> : null}` is there for every signed-in page, area pages included.
* The one line main had and the merge dropped is `<AccountMenu me={pageWho!} small />` above every page. That is intended: UI-4b moves that same component into the drawer (`frame.tsx:306`). `drawerOn = !!pageWho` (`frame.tsx:289`) follows from it. Before, `!area` stood for "an area has no side menu", and UI-3b made that untrue.
* Only three files were changed by both sides. In `check_nav_home_fix_browser.ts` both import lists are kept. `check_pf30s_find_box_browser.ts` merged cleanly: main's `onSales` waits for the trail, and UI-4b's `openFind`/`findReturn` are both there. `frame.tsx` is covered above.

## Area pages at 390 with the drawer (my own run, isolated copy :4447, Sample firm Owner, recording on)
Money `/money/invoices`, Leads `/front-office/leads` and Bookings `/front-office/bookings`, compared with `/home`. Each was tested at 390×844:
* **The area's own menu above the page:** it stays. Money shows Invoices, Payments, Getting paid and Exports. Leads shows 4 links. Bookings shows Calendar. Each page heading sits under that menu (h1 top 160, 208 and 133 px), there are no staff menu rows in `main`, and there is no sideways scroll (scrollWidth 390). A click on Leads' own "Message many" opens `/front-office/message-many` with the drawer closed.
* **Find and Help moved into the drawer:** in the header, Find's button and "?" are hidden while the bell, the name and Sign out stay. The drawer's Search opens Find's box with focus in the input, and three Escapes give focus back to "Open menu". The drawer's "?" opens "Ask for help".
* **Focus and scroll lock:** "Open menu" becomes "Close menu" with `aria-expanded="true"`, focus moves into the drawer, `html` gets overflow hidden, and Escape closes the drawer with focus back on the button. Tab stops outside the drawer (the header's Open items, home link, bell and Sign out) are **the same on `/home`**, so area pages add nothing new. axe WCAG 2.2 A/AA with the drawer open finds 0 problems on all four pages.
* Help opened from the drawer leaves the drawer open under the panel, and a second Escape closes it. This is also the same on `/home`, the behaviour approved in round 2. It is not part of this diff, so it is not raised.
* The suites on this head (`run-suites.sh --only`, ports +11000): NAV-HOME-FIX 35 checks passed, UI-3b 37/37, UI-4b header 30/30.

## Findings
**N5 (Nit, stale comment; a symptom of the merge).** `tests/check_ui4b_header_browser.ts:16` still says "(fail cases: a page with its own area menu keeps Find and Help in its header at 390; review I1)". The check at :167-176 now asserts the opposite: Money has the drawer, and Find and Help leave its header. Fix: reword line 16 to match H5 as it now is. The PR body section is accurate. (`frame.tsx:293` "a Bookings-like area keeps its own menu" is still true, because the menu stays above the page.)

## D1–D20 (only what this diff touches)
D1 concept fit 1 (concept §2.1 Phone: one drawer for the side menu on every staff page) · D4 keyboard 1 · D5 focus 1 · D6 screen sizes 1 (390 on three area pages, no sideways scroll) · D8 axe 1 (0 with the drawer open on Money, Leads, Bookings and Home) · D10 tests 1 (H5 rewritten to the new truth; UI-3b L4 and NAV-HOME-FIX 1 open the drawer as a person does) · the rest are not touched.

## Journey test (reviewer role, the one score for this check; only what the merge changed)
Persona: the Sample firm's Owner on a phone (390). J1: on Money, find Help. Open menu, then "?", and the panel opens: Passed. J2: on Leads, go to Cases, which is in the drawer's staff menu (NAV-HOME-FIX 1): Passed. J3: on Leads, use the area's own menu above the page and open Message many: Passed. J4: on Bookings, search with Find from the drawer, then Escape back: Passed, focus is on "Open menu". J5: a keyboard-only open and close of the drawer on Money: Passed. Nothing was written to data, so there was no data underneath to read.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J5 |
| Next step obvious | 1 | one "Open menu" on every staff page; the area menu stays in view above the page |
| Plain words | 1 | labels unchanged |
| Feedback and state | 1 | "Close menu" with aria-expanded |
| Correct data | 1 | the menu entries match the side column (UI-3b L4 rows) |
| Error recovery | 1 | Escape and the scrim close it; focus comes back |
| Accessibility and screen sizes | 1 | axe 0 with the drawer open; scrollWidth 390 |
| Speed | 1 | no wait over 1 s seen |
| Visual quality | 1 | screenshots at 390: the header holds menu, mark, name, bell and Sign out; the area menu wraps cleanly |
| Trust and sources | 0.5 | no AI on these screens; the Sample band was not re-walked in this round |

**Journey score: 9.5/10. Pass (8 or more, no 0).** Not tested: a real screen reader, a real phone, and an intended user walking unaided (D17 and D20 stay with the founder).

Reviewer (diff-only round): Approve 42de9931243fe068539afd074a1acb38c3032925



# Review: UI-4b, diff-only round (push after Approve on 42de993124), head 583564a0dc

**0 Important, 0 Nit, 0 Pre-existing.**

Scope (REVIEW.md §6, P-277, P-293): only the lane's own changes in `git diff 42de993124..583564a0dc`. The main merge ad020b4b20 has no changes of its own (`git show --cc` is empty: no conflict, nothing fixed during the merge). The lane commits since 42de993124 are 35ea8f2c1f, c25a1ccea3, 325234b8aa, 68ae735218 and 583564a0dc. Round count: this reviews a push after Approve, so it counts as a round (P-293). The tech lead sent it.

## What changed and whether each check keeps its intent
* **No app code on the lane's side.** The lane commits touch only `tests/journeys/j_6.ts`, `j_26.ts`, `j_36.ts`, `tests/check_ui4b_header_browser.ts` (a comment), `tests/check_corp_hide_retail.ts`, the PR body and this file. The `web/` and `api/` lines in the full range (for example `advanced-page.tsx`) come from main.
* **35ea8f2c1f J-6, J-26, J-36: `exact: true` on the "Leads" heading.** UI-5's unassigned empty state, "No unassigned leads", is a second heading, so the loose match failed in strict mode. The steps still wait for the Leads page's own heading after sign-in or navigation, which is what they meant. With an exact match the step can only get stricter, so it cannot pass vacuously. The assertions that follow (token present, chips, rows, lead names) are unchanged.
* **c25a1ccea3 `check_ui4b_header_browser.ts:16`:** the comment now matches H5 (Money has the drawer at 390, and Find and Help leave its header). Closes Nit N5 from the last round.
* **583564a0dc `check_corp_hide_retail.ts:77-78`:** at narrow widths `places()` calls `shell.waitForStaffMenu(p, 60_000, { narrow })` before it reads the menu. That call waits for "Open menu", opens the drawer, then waits for the staff menu (`tests/lib/shell.cjs:90-93`), and it throws if the drawer does not open. The H2 "off" result at 390 (`menu: false`) is therefore read from an open, drawn menu, not from a closed drawer that would pass vacuously. The H1 result at 390 proves the read works: in my run it gave `menu: true` with the corporate entry found inside the drawer. Wide (1440) behaviour is unchanged, because `narrow` is false there.
* **PR body (325234b8aa, 583564a0dc):** it is accurate. The line numbers it gives (j_6 96 and 141, j_26 93 and 160) match the diff. "Main merged in (no conflict)" matches the empty `--cc`. The three batch failures named (shard 45, walk j_6, shard 39) each match a fix in this branch.
* **68ae735218:** records only (two earlier rounds moved into this file, in date order).

## Runs (my own isolated copies; prefix rv4b, ports +24000, never :4400; live AI off, US$0; copies stopped)
`run-suites.sh --only`: CORP-HIDE-RETAIL **39/39**, UI-4b header **30/30**. Walks: `walk j_6` **63 PASS / 0 FAIL**, `walk j_26` **18/0**, `walk j_36` **31/0**. These match the builder's numbers.

Outside this diff and not raised (main's own files): the same loose `{ name: "Leads" }` match is still in `check_fo4_sales_browser.ts:227,232,239`, `check_fo12s_automation_browser.ts:394`, `qa/check_qa_r1_36_walk.ts:124` and `qa/check_qa_r1_platform_fo_walk.ts:121`. They are green today. This is noted only so the owner lane knows.

## Findings
None.

## D1–D20 (only what this diff touches)
D10 tests 1 (each change keeps its check's intent, none can pass vacuously, all re-run green). Nothing else is touched.

## Journey test (reviewer role)
This push changes no product code. The journeys walked on this head (J-6, J-26 and J-36, all green) confirm that the Leads flows a person goes through still work after main's UI-5 change. The score is unchanged at **9.5/10. Pass.** The same items are still untested: a real screen reader, a real phone, and an intended user walking unaided (D17 and D20 stay with the founder).

Reviewer (diff-only round): Approve 583564a0dc02570b66954524714d64cbce0d3fe2


# Review: UI-4b, diff-only round (push after Approve on 583564a0dc), head b6943ef2c5

**0 Important, 3 Nit, 0 Pre-existing.**

Scope (REVIEW.md §6, P-277, P-293): only `git diff 583564a0dc..b6943ef2c5`, one commit. It changes `web/src/modules/platform/menu-drawer.tsx`, adds H7 to `tests/check_ui4b_header_browser.ts`, adds a section to the PR body, and adds the last round to this file. This reviews a push after Approve, so it counts as a round (P-293). The tech lead sent it. It is a fix PR for CI `parts (20)` (CORP-HIDE-RETAIL at 390). The fix goes at the **root cause**: the drawer took the page's same-page address replace for a move. It does not patch the symptom (the check is not changed to wait or retry).

## How each move is handled now (code read, and a probe I ran on an isolated copy)
In the drawer, links are not under `[data-workspace-open]` (only the wide column is, `components/frame.tsx:233`). So a plain click goes through React Router's own Link. Link makes a **replace** when the target equals the current path with its search and hash, and a **push** otherwise. Ctrl/Cmd click and middle click are taken by the workspace's capture listener (`workspace.tsx:259-269`). It calls `preventDefault` and `stopPropagation` on `document`, so React's handler on the drawer never sees them.
* **Another page from the drawer:** this is a push, and the new `onClick` also closes the drawer. Probe P8 (click Cases) and P1 (**Enter** on Clients) both close it. Keyboard Enter on an anchor fires `click` with `button === 0`.
* **The current page's entry:** this is a replace with the same pathname, so `onClick` closes it. Probe P2 (Enter on Clients while on /clients) closes it. H7's second check closes it too. With line 102 removed, that check **fails** (`drawer: 1`), so the link close is needed and is tested.
* **The current page with a different search:** Link makes a push, so the effect closes it, and `onClick` closes it as well.
* **Back or Forward:** the type is POP, so `moved` is true. Probe P4 (Back) closes it, and `<html>` overflow goes back to `""`.
* **A redirect or a replace to another page:** the pathname changes, so `moved` is true (`menu-drawer.tsx:37`).
* **Find from the drawer:** this is a button, so `onClick` ignores it. It already calls `close(false)` itself (`modules/platform/frame.tsx`, `data-menu-drawer-find`). Probe P6 closes it.
* **Help from the drawer:** this is a button. The drawer stays open by design, and Escape goes to Help first. The one link inside Help ("Open your ticket", `help-button.tsx:51`) is in a portal. A React event still bubbles to the drawer's `onClick`, so the drawer closes and the page navigates (a push). That is right.
* **Ctrl click or middle click:** the drawer stays open, the page stays, and a background tab opens. Probes P3 and P7 show this.
* **Sign out:** `startAlone` makes a new tab id. TabHost remounts with a new key and the Frame comes back with the drawer closed.
* **Double close:** none that matters. `setOpen(false)` is idempotent. `close(false)` asks for no focus move, so the effect and the click do not each move focus.
* **A11y lint:** the repository's eslint has no jsx-a11y plugin, and `npx eslint` on both files is clean. On the merits, the handler on `role=dialog` only listens for clicks that bubble up from its own links. It adds no click target that a keyboard cannot reach, because each link stays a native, focusable `<a>`.

## H7: does it fail without the fix, and is it stable?
* **Without the fix** (a scratch copy of 583564a0dc's `menu-drawer.tsx` put in, then restored; `git diff b6943ef2c5 -- menu-drawer.tsx` is empty after): it **failed 2 of 3** runs with `{"expanded":"false","drawer":0,"at":"/cases"}`, and **passed 1 of 3** (32/32). The builder's "failed twice" is true, but the check depends on timing and does not always catch a regression (Nit N1).
* **With the fix:** H7's first check passed **4 of 4** runs: header 32/32 three times, plus once with line 102 removed. It throttles the CPU 6x on the CDP session, turns the throttle off before the second step, and waits a fixed 3 s. I saw no flake on that side: when the tap lands after the replace, the drawer stays open in either order.

## Findings
**N1 (Nit, test strength; `tests/check_ui4b_header_browser.ts:229-235`, PR body line 117).** H7's fail case relies on the throttled tap landing before the page's own replace. Without the fix it passed 1 of my 3 runs, so as a regression guard it misses about one time in three. Fix: make the race certain. One way is to hold back, with `page.route`, the response whose answer makes `/cases` settle its address, release it after the tap, then read the drawer. Another is to drive a same-page replace once the drawer is open. Or keep H7 as it is and word the body as "failed 2 of 3 before the fix (timing-bound)".

**N2 (Nit, behaviour change; `menu-drawer.tsx:36-41`, the header link at `components/frame.tsx:206`).** On `/home` with the drawer open, a tap on the header's "ExpatReady home" link now leaves the drawer open: probe P5 gives `{"d":1,"expanded":"true"}`. On 583564a0dc the same probe gives `{"d":0}`. Link makes it a same-page replace, and the new `onClick` covers only links inside the drawer. The comment's contract ("any move to another page") still holds, but the tap looks like it did nothing. The same goes for a bell entry that points at the page already shown. Fix: while the drawer is open, close it on a plain left click on any `header a[href]` as well. For example, move the check to a `click` listener on the header, or put it on the frame's root and skip `[data-menu-drawer]`.

**N3 (Nit, records; PR body lines 91 and 120).** `Docs read: none (no new library API …)` (line 91) now sits above `Docs read: react-router@7.18.7 useNavigationType …` (line 120), and both are true only for their own commits. Read top to bottom, the body contradicts itself. Fix: change line 91 to `Docs read: none at the first build (…)`, or move both lines together with a date for each. The pinned version is right: `node_modules/react-router{,-dom}/package.json` are 7.18.7. A package `.d.mts` file path is allowed by `/next` §"Library docs first" when Context7 is not used.

Outside this diff and not raised: I have not checked whether a drawer left open in a tab that goes to the background (Back to an address another tab shows, or Alt+PageDown) is closed, because that tab's own location does not change. The location-key logic was the same before this push.

## Runs (my own isolated copies, `run-suites.sh --only`, prefix screens, ports +11000 (15472, 15473), never :4400; live AI off, US$0; the runner stopped the copies)
UI-4b header **32/32** three times with the fix. Without the fix: **FAIL, FAIL, PASS**. With the link close removed: **FAIL** (H7 second check). CORP-HIDE-RETAIL **39/39**. A reviewer probe (`check_rv_drawer_probe_browser.ts`, kept only in a scratch copy of the tests folder, not committed): 9/9 on this head, P1–P8 as above. On 583564a0dc's drawer, P5 differs (`d: 0`). The repository files are as I found them (`git status` is clean).

## D1–D20 (only what this diff touches)
D10 tests: the fix has a fail test that is red without it 2 of 3 times, and the link close has a check that is red without it (N1). D7 keyboard: Enter on drawer links closes the drawer (P1, P2). Nothing else is touched.

## Journey test (reviewer role)
Persona: the Sample firm's Owner on a phone (390). J1: open Cases and tap "Open menu" at once (the CI case). The drawer stays open, and Cases closes it. J2: by keyboard, open the menu and press Enter on Clients. It closes and lands on Clients. Pressing Enter on Clients again also closes it. J3: open the menu and press Back. It closes, and the page scrolls again. J4: on Home, open the menu and tap the home logo. The drawer stays open (N2), and the person has to tap the × to close it. **Score 9.5/10. Pass.** N2 is too small to move the score by a full point. The same items are still untested: a real screen reader, a real phone, and an intended user walking unaided (D17 and D20 stay with the founder).

Reviewer (diff-only round): Approve b6943ef2c586132f6fb5dfe81b36450a8990bc9a
