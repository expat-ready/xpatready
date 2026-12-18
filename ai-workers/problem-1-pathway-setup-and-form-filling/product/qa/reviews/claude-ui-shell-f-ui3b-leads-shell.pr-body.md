Title: screens: R1.80 UI-SHELL-POLISH UI-3b — Leads, Prospects and Bookings in the one staff shell

No migration; no shared contract changed. App code: `modules/front-office/sales/sales-frame.tsx` (the Sales frame becomes the staff shell), `modules/platform/frame.tsx` (an area's own menu beside its page; the side column is always the staff menu). Lane UI-SHELL-F, PR 1 of 2 (brief `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-3.md`; Lead 21's brief `night/briefs/2026-12-18-21.md`), after UI-2 (#7677) merged at 00:26 IST 19 Dec.

Duplicate check: searched open PRs and branches for "UI-3b", `sales-frame`, "Leads in the shell" (open: #7789 UI-3a, another lane's, and #7793 UI-5; neither touches `sales-frame.tsx`, `front-office/routes.tsx`, `nav-config.ts` or `platform/frame.tsx`), BACKLOG (UI-SHELL-POLISH row), `qa/BUGS.md` (F1); none.

## What and why
Concept `screens/UI-SHELL-POLISH/concept.md` §2 ("Leads stays in the one shell"), §8 row UI-3 ("Leads keeps the staff menu"), §11.5 **F1** ("Leads, Prospects, Bookings open a different shell (Sales) that drops Cases, Home and the firm's name"). Mockup: `design/mockups/leads-1440.png`.

* **Sales pages** (Leads, a lead, Pipeline, a prospect, a retainer, People to merge, Message many, Retainer templates, Lead assignment, Web form, Conflict check): `SalesFrame` now renders `PlatformFrame`, so they show the firm's name and logo in the header, the staff menu (Work, Clients and cases, Corporate, Firm, My account; Home, Cases), the person's name, the help button and the terms gate, as every other staff page. The place line still starts "Sales" (`Sales › Leads`). `useStaff()` keeps working for every Sales page (the person comes from `PlatformFrame`).
* **Bookings** (Calendar, Booking types, Timings): `PlatformFrame` with an area no longer swaps the staff menu for the area's; the side column is always the staff menu.
* **An area's own pages** that the staff menu does not list sit in a menu **beside the page from 1280 px**, as the settings hub's does (ADOPT-13), and **above the page** from 768 to 1279 px (break M1): Sales: Unassigned leads (with its "n unassigned" count, FO-4 BR-4), People to merge (with its count), Message many; Sales settings: Retainer templates, Lead assignment. Bookings: its existing menu (Calendar; Booking types, Timings). The same holds for the Money area (`MONEY_AREA`), which goes through the same `area` path: its pages now show the staff menu too, its own menu beside or above the page (break m1). On a phone the Sales menu is a row of links above the page. A person with none of these entries gets no extra menu.
* Gone: the Sales frame's own header (title "Sales"), its own menu with Leads and Pipeline (now the staff menu's Leads and Prospects) and its "Elsewhere" links (Home, Clients, Cases are in the staff menu).

* **Sign out** in the staff shell now also drops the front office's cached reads (`["fo", ...]`: leads, owners, counts), as the Sales frame's own Sign out did, so the next person signing in on the same tab never sees the last one's rows.

## Checks and results
* `tests/check_ui3b_leads_shell_browser.ts` (new; isolated copy, the Sample firm's Owner, recording on; Leads, Pipeline, Bookings at 1440 and 390): **27/27, exit 0, twice** on a fresh copy (`screens_ui3b` 4461), again 27/27 on the head after the Sign-out fix. On origin/main cfa7153dda with the same test: **13/27, exit 1**: the header reads "Sales", no staff menu, no Cases, no Home.
* Axe journey `check_pl11_a11y.ts` (fresh `screens_pl11` 4447): **250/250, exit 0**.
* `run-suites.sh --changed origin/main..HEAD --direct`: **38 chosen, all PASS, exit 0** (`check_screen01_api.ts` quarantined, P-205).
* The other suites that read the Sales frame's parts (`grep` for its menu, badge, place line, header; 22 run with `--only`): 20 PASS; `check_fo4_sales_browser.ts` failed break S2 and is fixed (below); `check_pf4_identity.ts` fails in this cloud copy on its hard-coded `/opt/homebrew/.../psql` (unchanged by this PR; not cloud-runnable).
* **FO-4 break S2** (`check_fo4_sales_browser.ts`): its DOM watch began before the first person's Sign out ended, and the staff shell's busy Sign out button redrew while the Case Manager's own rows were still on screen. Traced with the tab's token: the lead appears only under the Case Manager's token, never after the switch. The watch now keeps only what is drawn once the first session's token is gone (the check's own words, "after the switch"). **47/47, exit 0, twice.**
* On the head e33c2700c1 (`--only`): ui3b 27/27, ui2 43/43, adopt05 43/43, nav_home_fix 35, pf4br 40/40, fo4as 28/28, fo4w 51/51, fo9s 38/38, fo12s 68/68, fo3st1 32/32; exit 0.
* Tests changed to read the staff shell instead of the Sales frame: `check_nav_home_fix_browser.ts` (parts 1 and 2: Home, Clients, Cases are the staff menu's; signed out, the logo opens /home), `check_fo4w_web_form_settings_browser.ts` and `journeys/j_26.ts` (Web form is the staff menu's Firm entry), `check_fo9s_review_browser.ts` (the phone's Sales row is the "Sales" nav), `check_fo4_sales_browser.ts` (break S2, above).
* Shots: `product/screens/UI-SHELL-POLISH/design/build/ui-3b/ui3b-{leads,pipeline,bookings}-{1440,390}.png`. Beside `design/mockups/leads-1440.png`: the header names the firm, the staff menu with Leads current and Work in blue, as drawn. Different on purpose: the Sales menu beside the page (question 1), and Leads' own content (UI-5's).
* Follow-up (not in this PR's files): Bookings' own menu (`booking/area.tsx`) keeps its older look (12 px muted labels, a white box); the Sales menu uses the hub's (14/600).

## Breaker (screen-breaker on a347b25a67, `screens/UI-SHELL-POLISH/break-report-ui-3b.md`): 1 Major, 3 Minor, 3 Nit
* **M1 (Major), fixed:** from 768 to 1279 px the area's menu sat beside the page next to the 248 px staff column, so the page was 240 px wide at 768 and 496 at 1024 (Leads' names broke mid-word). Now it sits beside the page only from 1280 px (as `HubSection`), above the page below that. Fail test: `check_ui3b_leads_shell_browser.ts` L7 at 1024 and 1440; on the previous head **30/33, exit 1** (`page: 496`); on the fix **33/33, exit 0, twice** on a fresh copy.
* m1: Money pages changed too (same `area` path); now said above, and M1's fix covers them.
* m2 (follow-up for UI-3a, menu behaviour): on a lead's own page no staff-menu entry is current (the staff menu's links match exactly, `end`); the Work group heading is blue there.
* m3 (pre-existing, noted): no skip link in the app; the staff menu adds Tab stops before a Sales page's own actions. A skip link is a shell row of its own.
* n1, n2: "Unassigned leads" is a link to a view, never current; the area wrapper is drawn even when the Sales menu draws nothing (same look). n3 and three more are pre-existing (the report lists them).
* Held: deep links signed out (sign-in card, then the same page), no rows from the last person after Sign out (another firm's Owner on the same tab), signed in elsewhere, the terms gate now covers Sales pages (main's Sales frame never had it), each role's Sales menu by its keys, no sideways scroll at 390/768/1024/1280/1440, Back and forward.

## Plan
1. Code (this commit). 2. A browser check `tests/check_ui3b_leads_shell_browser.ts`: at 1440 and 390, Leads, Prospects (Pipeline) and Bookings show the staff menu (`[data-staff-menu]` / the small menu), the firm's name, Home and Cases links, and no header titled "Sales"; fails on origin/main. 3. Update the tests that read the old Sales menu (`nav[aria-label="Sales"]` entries that moved: Web form, Pipeline; "Sales pages", "Elsewhere"). 4. Axe journey, shots beside the mockups, Film 1 walk, reviewer.

Done when: `check_ui3b_leads_shell_browser.ts` passes twice on a fresh isolated copy (exit 0) and fails on origin/main; `check_pl11_a11y.ts` shows 0 problems; shots at 1440 and 390 beside `design/mockups/leads-1440.png`; CI green; a fresh reviewer's Approve on the head. Stop after 3 tries on any step.

## Questions for the tech lead
1. **Sales' and Bookings' own pages (recommendation taken, reversible).** Concept §2 says People to merge and Message many become actions on the Leads page, and Retainer templates and Lead assignment move into the settings hub. Those changes live in `leads-page.tsx` (UI-5's, which this brief says never to touch), `hub-sections.ts` and `account-sections.ts` (UI-3a's). Without the Sales menu they would have no way in. **Recommendation, taken:** keep them in a menu beside the page (the hub's pattern) until UI-5 and the hub move them; then that menu shrinks to nothing and the `area.menu` beside the page goes. This differs from `leads-1440.png`, which shows no column beside Leads. The alternative: drop them now and accept that Lead assignment, Retainer templates and People to merge have no entry until those rows land.
2. **The "n unassigned" count (FO-4 BR-4).** UI-2 keeps the staff menu's Leads entry free of pills, so the count moved to the Sales menu beside the page ("Unassigned leads · n unassigned", a link to Leads' Unassigned view). The mockup's "Not taken · 2" chip on the Leads page is UI-5's.

Docs read: none (no new library API).
Cost: US$0 (no model call, live AI off).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXK7YoSTr9itwJu
