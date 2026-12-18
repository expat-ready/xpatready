# UI-3b review: Leads, Prospects and Bookings in the one staff shell (UI-SHELL-POLISH, R1.80 the shell polish row; PR #7826)

Fresh whole-head reviewer (REVIEW.md §6), head `a347b25a6729ff8066686856267e5cb94b5a4cff`, 18 Dec 2026. The reviewer did not build this screen.
Read: concept §2 ("Leads stays in the one shell", and the settings line: the hub's menu sits beside the page "below 1280 px ... folds into the page"), §8 row UI-3, §11.5 F1; `design/mockups/leads-1440.png`; `design/build/ui-3b/*`; the PR body; `git diff origin/main...HEAD`.
Ran on my own isolated copy `rev_ui3b` on :4465 (never :4400), live AI off, `PLATFORM_IDENTITY=local`, US$0; I stopped it after use (database dropped).
**Note:** while I was reviewing, the branch moved to `3faada835c` ("break M1: an area's menu beside the page only from 1280 px"). That commit seems to answer Important 1. I did not review it; it gets a diff-only round 2 (REVIEW.md §6).

**Summary: 1 Important, 3 Nit, 3 Pre-existing.**

**Verdict: Ship after fixes → Changes.** One open Important with a clear fix. This is not a risky PR (no money, permissions, schema or CI change). Sign-out does change: it now also drops the front office's cache (checked below).

## What I ran (fresh copy `rev_ui3b` 4465)
| Check | Result |
|---|---|
| `tests/check_ui3b_leads_shell_browser.ts 4465` | **27/27, exit 0** |
| `tests/check_fo4_sales_browser.ts 4465 xr_studio_rev_ui3b` (break S2's changed watch) | **47/47, exit 0** |
| `tests/check_nav_home_fix_browser.ts 4465` | **0 misses, exit 0** |
| Probe: 768, 900, 1024, 1279, 1280, 1440 px on Leads, Pipeline, Bookings, People to merge, Web form, Team | the page column is **240 / 372 / 496 / 751** px at 768 / 900 / 1024 / 1279 (Important 1); scrollWidth = the window everywhere |
| Probe: Leads with 4 leads added by the UI, 768 and 1024 px | at 768 the table box is 238 px and scrolls 159 px sideways, names break mid-word ("Ferre/ira"); at 1024 rows are 4–5 lines tall |
| Probe: 200 % zoom at 1024 (512 CSS px) | the rows layout; scrollWidth 512 |
| Probe: signed out on `/front-office/pipeline` → sign in | the sign-in card, logo `/home`, place line "Sales › Pipeline"; the deep link opens Pipeline after sign-in |
| Probe: Sign out on Leads → the next person (Case Officer) signs in on the same tab | Sign out opens the front door; the next person lands on `/home` with their own name; 0 rows left on screen |
| Probe: terms gate (a new Sample terms version in my own database only), Owner on Leads | the gate replaces Leads, the Sales menu and the find box; "I accept" brings Leads back. This is new: the old Sales frame had no terms gate |
| Probe: Case Officer, Billing and finance only, Read-only, Admin + Billing at 1440 and 390, on 7 Sales/Bookings pages | every page opens. Leads and Prospects are in every role's menu (as in the old Sales menu, no key needed). Web form only for configure-form. Each Sales-menu entry uses the same key as before. axe: 0 serious or critical |
| Probe: keyboard Tab on Leads | header → staff menu → place line → Sales menu → page actions → chips → rows; every stop shows a focus ring except the native date fields (pre-existing) |
| `graph.mjs` | no tracked file changed; no new page, API route or capability |

## Concept fit (§8 UI-3: "Leads keeps the staff menu"; F1)
* **The firm's name, Home and Cases on Leads, Prospects and Bookings.** Met at 1440 and 390 (L1, L2, L4, L5; my shots).
* **Nothing lost.** Every page the old Sales menu or its phone row reached still has a way in, with the same key. Signed-in, deep-link, sign-out, signed-in-elsewhere and terms behaviour now come from PlatformFrame, the same as every staff page.
* **Departures named under Questions:** the Sales menu beside the page (question 1) and the moved "n unassigned" count (question 2). These are the right questions for the tech lead, not findings.

## Findings
**Important 1: the area's menu sits beside the page from 768 px, so 768–1279 px get three columns.** Where: `web/src/modules/platform/frame.tsx:303` (`md:flex`), `front-office/sales/sales-frame.tsx:49` (`md:block md:w-52`); Bookings' menu (`booking/area.tsx:17`, `md:block w-52`) is drawn into the same wrapper.
Bug class: wrong breakpoint (responsive regression).
* What happens: the 248 px staff menu, then the 208 px area menu, then the page. On origin/main, 768 px gave the page about 520 px; now it gets 240 px. At 768 the Leads table scrolls sideways and splits names mid-word; Web form's site field is cut off; at 1024 every lead row is 4–5 lines tall.
* Rules broken:
  * Concept §2: the settings hub's menu sits beside the page only from 1280 px and folds into the page below that. The PR copies that pattern ("as the settings hub's does", `frame.tsx:205` uses `xl:`) but at `md:`.
  * EXPERIENCE §2.12 [M] ("1024 px and 200 % zoom work"): a 1536 px laptop at 200 % zoom is 768 CSS px.
* Not proved by the tests: the new check measures only 1440 and 390, so it cannot see this band.
* Fix: `xl:` on the wrapper and the Sales menu, so that below 1280 the area menu is a row above the page (as on the phone). Give Bookings' menu the same row form. Add a check at 768 and 1024: the page column keeps its width and the Leads table has no sideways scroll.

**Nit 1 (wayfinding mismatch).** On Web form the place line reads "Sales › Settings › Web form" and its "Sales" crumb opens Leads, while the menu marks Firm › Web form (`web-form-settings-page.tsx:192` under `SALES_AREA`). Fix: leave it until the hub move (concept §2), or name the crumb after the menu group.
**Nit 2 (state not shown).** The "Unassigned leads" link in the Sales menu is never marked current, even on `?view=unassigned` (`sales-frame.tsx:51`, `isActive: false`), and it repeats the page's chip of the same name. Fix: mark it current on that view.
**Nit 3 (comment drift).** `Area.menu` is documented as "null when the person may open none", but Sales gives a component element, so `own` is always truthy and the flex wrapper is drawn around an empty menu for Billing and Read-only (`frame.tsx:302-303`). It is harmless today. Fix: correct the comment, or have SalesMenu's caller decide.

**Pre-existing 1 (no way in on a phone).** Bookings' Booking types and Timings have no entry below 768 px for any role (`booking/area.tsx:17` `hidden md:block`). origin/main had none either: the area menu was the hidden side column. It needs its own row.
**Pre-existing 2 (words mismatch).** The menu's "Prospects" opens a page titled "Pipeline", with the place line "Sales › Pipeline" (`home/release-one-menu.ts:17` against `pipeline-page.tsx:196`). UI-2's menu wording; more visible now that the Sales menu's "Pipeline" is gone.
**Pre-existing 3 (no heading).** Retainer templates, for anyone but the Owner or an Admin, shows only a notice with no h1 (`retainers/templates-page.tsx:73`): WCAG 2.4.6.

## Tests changed: does each still test its rule?
* **`check_fo4_sales_browser.ts` (break S2):** yes. The watch now starts recording once the first person's token leaves the tab. The leads cache key (`["fo","leads",view]`) carries no token, so stale rows drawn for the next person would still be caught. If `removeQueries(["fo"])` (`frame.tsx` signOut) were dropped, the check would fail when the Officer reaches Leads by the menu. The reason it gives (the busy Sign out button redraws while the first person's rows are legitimately theirs) matches the code.
* **`check_nav_home_fix_browser.ts`:** yes. The exact Elsewhere list becomes "the staff menu has Home, Clients and Cases". Break m3 is gone because its subject is gone. Signed out, the logo now opens `/home`, as on every staff page.
* **`check_fo4w…`, `j_26.ts`, `check_fo9s…`:** these only move locators. The Case Officer selector matches the staff menu's real href, so it would fail if nav-config's key gate were dropped.

## D1–D20 (staff shell; D17 and D20 simulated only)
D1 Met (F1 closed; reachability kept) · D2 N/A (no data change; the leads I added are stored once, with audit lines) · D3 Met (one shell, one sign-out) · D4 N/A · D5 Met (reload, Back from a lead, sign-out and switch) · D6 N/A · D7 N/A · D8 Partly (place line kept; Nit 1) · D9 Met (Cases one click from Leads) · D10 Partly (Pre-existing 2) · D11 Met (terms gate, current marks) · D12 Partly (three columns at 768–1279; Bookings' older menu look, named in the PR) · D13 **Not met at 768–1279** (Important 1); Met at 1440, 390, keyboard and axe · D14 Met · D15 Met (Add a lead 200–400 ms) · D16 Partly (no check for 768–1279) · D17 simulated: Met · D18 N/A · D19 Met (Leads → lead → Cases) · D20 simulated: Partly.
BIC-01–BIC-20 (EXPERIENCE §6) are N/A: they cover the case side, and this is the staff shell.

## Questions (left-out work, P-582)
* People to merge and Message many becoming actions on Leads, and the Sales settings moving into the hub (concept §2): UI-5 and the hub row. Until then the Sales menu beside the page is the way in.
* Bookings' menu look (12 px muted labels, a boxed column), named in the PR as a follow-up; Pre-existing 1 needs a row.

## Could not check
A real screen reader; dark theme on these pages; the founder's unaided walk (D17, D20).

Fresh reviewer: Changes a347b25a6729ff8066686856267e5cb94b5a4cff
