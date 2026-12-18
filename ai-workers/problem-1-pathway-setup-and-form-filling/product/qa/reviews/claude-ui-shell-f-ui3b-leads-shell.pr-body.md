Title: screens: R1.80 UI-SHELL-POLISH UI-3b — Leads, Prospects and Bookings in the one staff shell

No migration; no shared contract changed. App code: `modules/front-office/sales/sales-frame.tsx` (the Sales frame becomes the staff shell), `modules/platform/frame.tsx` (an area's own menu beside its page; the side column is always the staff menu). Lane UI-SHELL-F, PR 1 of 2 (brief `design/briefs/switch-2026-12-18/lead17-speed-brief-UI-3.md`; Lead 21's brief `night/briefs/2026-12-18-21.md`), after UI-2 (#7677) merged at 00:26 IST 19 Dec.

Duplicate check: searched open PRs and branches for "UI-3b", `sales-frame`, "Leads in the shell" (open: #7789 UI-3a, another lane's, and #7793 UI-5; neither touches `sales-frame.tsx`, `front-office/routes.tsx`, `nav-config.ts` or `platform/frame.tsx`), BACKLOG (UI-SHELL-POLISH row), `qa/BUGS.md` (F1); none.

## What and why
Concept `screens/UI-SHELL-POLISH/concept.md` §2 ("Leads stays in the one shell"), §8 row UI-3 ("Leads keeps the staff menu"), §11.5 **F1** ("Leads, Prospects, Bookings open a different shell (Sales) that drops Cases, Home and the firm's name"). Mockup: `design/mockups/leads-1440.png`.

* **Sales pages** (Leads, a lead, Pipeline, a prospect, a retainer, People to merge, Message many, Retainer templates, Lead assignment, Web form, Conflict check): `SalesFrame` now renders `PlatformFrame`, so they show the firm's name and logo in the header, the staff menu (Work, Clients and cases, Corporate, Firm, My account; Home, Cases), the person's name, the help button and the terms gate, as every other staff page. The place line still starts "Sales" (`Sales › Leads`). `useStaff()` keeps working for every Sales page (the person comes from `PlatformFrame`).
* **Bookings** (Calendar, Booking types, Timings): `PlatformFrame` with an area no longer swaps the staff menu for the area's; the side column is always the staff menu.
* **An area's own pages** that the staff menu does not list sit in a menu **beside the page**, as the settings hub's does (ADOPT-13): Sales: Unassigned leads (with its "n unassigned" count, FO-4 BR-4), People to merge (with its count), Message many; Sales settings: Retainer templates, Lead assignment. Bookings: its existing menu (Calendar; Booking types, Timings). On a phone the Sales menu is a row of links above the page. A person with none of these entries gets no extra menu.
* Gone: the Sales frame's own header (title "Sales"), its own menu with Leads and Pipeline (now the staff menu's Leads and Prospects) and its "Elsewhere" links (Home, Clients, Cases are in the staff menu).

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
