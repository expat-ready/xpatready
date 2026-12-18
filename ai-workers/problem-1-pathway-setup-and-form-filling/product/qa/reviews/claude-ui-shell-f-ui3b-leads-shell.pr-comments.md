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
