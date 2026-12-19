# PR #7826 (UI-3b): lines for the Lead to post (P-911)

Reviewer: Changes a347b25a6729ff8066686856267e5cb94b5a4cff
(Round 1, fresh reviewer: 1 Important, the area menu beside the page from 768 px instead of 1280 px (the same as the breaker's M1); 3 Nits; 3 Pre-existing. `screens/UI-SHELL-POLISH/review-ui-3b.md`. Breaker on the same head: 1 Major (M1), 3 Minor, 3 Nit, `screens/UI-SHELL-POLISH/break-report-ui-3b.md`. Fixed in 3faada835c; L7 checks 768, 1024, 1440: on a347b25a67 30/36, exit 1 (page 240 px at 768, 496 at 1024); on the fix 36/36, exit 0, twice.)

Reviewer: Approve 6d1f6ee1644e92cd54367c1a2512dbafe3c77370
(Round 2, the same fresh reviewer, diff a347b25a67..6d1f6ee164 only. Its notes, copied here because review-ui-3b.md cannot change in the staging commit:)

## Round 2 (diff only: `a347b25a67..6d1f6ee164`, head `6d1f6ee1644e92cd54367c1a2512dbafe3c77370`)
**Summary: 0 Important, 1 Nit, 0 Pre-existing.** Fresh copy `rev_ui3b2` on :4465, stopped after use (database dropped).
* **Important 1: fixed, at the root cause** (the breakpoint, not the symptom).
  * `frame.tsx:304` and `sales-frame.tsx:49-56` now use `xl:`, the same as HubSection (`frame.tsx:205`): beside the page from 1280 px, a row above the page below that.
  * `check_ui3b_leads_shell_browser.ts` 36/36, exit 0. L7 measured page widths of 472 px at 768 and 728 px at 1024 (240 and 496 before); 896 px beside the menu at 1440; no sideways scroll.
  * L7 fails on the old layout (the builder ran 30/36 there), and its rule (page ≥ window − 248 − 64) matches the concept's fold.
  * My shots at 768 (Leads: Sales and Sales settings as one row above the page), 1024 (Bookings) and 1279 (Web form): scrollWidth = the window.
* Nits 1–3 from round 1 were left by the builder, with reasons in the PR body. They are not blocking.
* **R2 Nit 1 (cosmetic spacing).** Below 1280 px, Bookings' menu (`booking/area.tsx:17`, outside the diff) is now drawn by this wrapper as a white bordered box directly above the page, with no gap: the menu's bottom equals the page's top (309 px in L7), so "Bookings" sits against it. Fix: `mb-4 xl:mb-0` on that nav, or the Sales menu's row form, in the Bookings look follow-up the PR already names.


Follow-ups left open (not blocking, for the Lead's backlog):
* Round 1 Nit 1: the Web form place line reads "Sales › Settings › Web form" while the menu marks Firm › Web form.
* Round 1 Nit 2: "Unassigned leads" is never marked current.
* Round 1 Nit 3: the empty wrapper comment.
* R2 Nit 1 and breaker follow-up: Bookings' own menu (`booking/area.tsx`) keeps its old look and has no gap above the page below 1280 px.
* Breaker m2: no current entry on a lead's own page (UI-3a). Breaker m3: Tab stops, no skip link (before this PR).

Reviewer: Approve ae3d086b7001f20cfe54f85ca08b98d8e1010af8
(Round 3, a fresh reviewer, diff bf0ec0a7ec..ae3d086b70 only: two tests, no app code. 0 Important, 0 Nit, 0 Pre-existing. Its notes, copied here because review-ui-3b.md cannot change in the staging commit:)

## Round 3 (fresh reviewer; diff only: `bf0ec0a7ec..ae3d086b70`, two test files)
**Summary: 0 Important, 0 Nit, 0 Pre-existing.** It fixes the root cause: both suites read the old Sales frame, which UI-3b removed. The diff changes no app code. Round 2's Approve of 6d1f6ee164 still covers the app. `6d1f6ee164..bf0ec0a7ec` adds only the two staged approve files.

**What I ran.** I used a fresh isolated copy for each run (`rev3` 4481, `AI_LIVE=off PLATFORM_IDENTITY=local`) and stopped each one afterwards:
* `check_fo7s3b_tomove_browser.ts`: 32/32. T8 fail reads `{"off":"Money\n\nThis page is not available for your firm.\n\nGo to your home"}`.
* `check_pf30s_find_box_browser.ts`: 101/101.
* `check_pf30s_find_box_browser.ts` again on a new copy with `PF30S_CPU_SLOWDOWN=6`, which replays the race `onSales()` closes: 101/101.

**`check_fo7s3b_tomove_browser.ts:323` (T8): honest.** The scope is the same as before UI-3b. Then the Money menu sat in the side column outside `<main>`, so the old `main` read never included it. The new read takes `[data-area-page]` (`frame.tsx:304`), which is the page with its RouteBoundary and nothing else. The `main:not(:has([data-area-page]))` fallback keeps the old read on a page with no area menu. The check itself has not changed: the 404 sentence must be present and `/trust/i` must be absent from the page text. A trust word drawn by the page would still fail it.

**T8 as product: acceptable, and nothing is wrong with the product.** The test mocks only the to-move read. The Money menu's Trust, To move and Monthly check items are gated on the shortfall read (`client-money/area.tsx:26` `TrustOnly`, `useShortfall().isSuccess`), and that read still answers 200 for this firm in the test. So the menu correctly says this firm has trust. For a firm where trust really does not show, the shortfall read returns 404 and those items are absent. This is the behaviour origin/main had in the side column. Only where the menu sits has changed.

**`check_pf30s_find_box_browser.ts:91` (`onSales`): honest.** The old marker (`header[data-app-name$=" · Sales"]`) is gone, because Sales now draws in PlatformFrame (`sales-frame.tsx:61` `SALES_AREA`, label "Sales"). The new wait is for the place line's Path nav to name Sales. On /home that nav reads "Work" (`nav-config.ts:16`), so it cannot match the old page. The Path is set from the new page's `Place` (`frame.tsx:218`, `useWhere`), which runs only after the Sales tree has committed, so the /home find box is already unmounted. The following `box(p).waitFor` therefore finds the new box. The slowed run passing confirms the race stays closed.

**Journey score.** No new journey score. This round changes tests only and nothing a person sees, so the reviewer journey score in `journey-test-reviewer-ui-3b-2026-12-18.md` still holds.

**Verdict: Approve** (no open Important) for ae3d086b7001f20cfe54f85ca08b98d8e1010af8.


Reviewer: Approve eaa26abfec1e375955062144630b76faceb5dc18
(Round 4, a fresh reviewer. Scope: the change since 8b757f0139, the merge of main 79ca422458 plus eaa26abfec: one line in frame.tsx and two tests. Result: 0 Important, 1 Nit, 0 Pre-existing. Runs on fresh copies: ui3b 37/37, tab_row 25/25, pf30s 101/101, and pf30s again with CPU slowdown 6, 101/101. The queue batch's three failures:
* check_tab_row S5: the area menu had lost the staff menu's data-workspace-open="menu" wrapper, so Lead assignment took the lead's tab. Fixed with a display: contents wrapper; L7 widths unchanged (472/728/896 px).
* check_ui3b L1: UI-1b's parentsOf drops "Sales" and the page, so Leads has no trail. L1 now checks the h1 and that no trail repeats Sales or Leads.
* check_pf30s onSales: now waits for a trail link into /front-office/, which /home never has.
Nit 1 (follow-up): L1 could assert an empty trail, crumb === "", rather than no Sales or Leads word.)

Reviewer: Approve c91eb4c103bb1e882805c5938738072aa7d2891f
(Round 5, a fresh reviewer. Scope: the change since eaa26abfec, which is the merge of main bringing in UI-5 (#7793), with one conflict in tests/check_fo4w_web_form_settings_browser.ts. Result: 0 Important, 0 Nit, 0 Pre-existing.
* The resolution keeps both sides: UI-5's exact "Leads" heading wait, and this branch's Firm-menu route to Web form plus the staff-menu and Sales-menu count. Main's "Sales" navigation no longer exists under UI-3b.
* No commit on main since 79ca422458 touches frame.tsx or sales-frame.tsx.
* Typecheck: web 0 errors; API 0 new.
* Runs on fresh copies: fo4w 51/51, ui5_home_leads 46/46, ui3b 37/37 (the lane's runs also tab_row 25/25, pf30s 101/101, adopt04 61/61, demo_link 10/10).)
