# Break report: UI-3b, Sales and Bookings in the one staff shell (PR #7826)

Head a347b25a6729ff8066686856267e5cb94b5a4cff. Isolated copy `brk_ui3b` on :4467 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped after.
US$0, no model call, Sample data only. In that copy's database I added three Sample staff (Read-only, Sales intake, Billing and
finance only), three Sample leads (two set to unassigned) and new Sample terms and privacy versions. The copy and its data are gone now.
Roles walked: Owner (Sample representative), Case Officer (user-o), Admin with Billing (front.office), Read-only, Sales intake,
Billing and finance only. Shots are in the breaker's scratchpad (named below) and were not committed.

## Findings

### M1 (Major): from 768 to 1279 px, the menu beside the page squeezes every Sales, Bookings and Money page
- Steps: sign in as the Owner and open `/front-office/leads`, a lead, `/front-office/pipeline`, `/front-office/bookings` and
  `/money/invoices` at 768, 1024, 1280 and 1440 px. Measure the page box (`[data-area-menu] > :last-child`).
- Expected: the page keeps about the width it had before. The PR says the menu sits beside the page "as the settings hub's
  does". The hub (`HubSection`, frame.tsx:206) puts its menu beside the page only from `xl` (1280 px).
- Actual: the area menu is beside the page from `md` (frame.tsx:302, `md:flex`), next to the 248 px staff column. The
  page box is **240 px at 768**, 496 at 1024, 736 at 1280 and 896 at 1440. On origin/main the Sales frame had one 208 px column
  (`w-52`), so the page was about 512 at 768 and 768 at 1024 (worked out from main's `sales-frame.tsx`: one column, the same
  24 px padding). At 768 the Leads table breaks names mid-word ("Sam / ple2 / Lead") and cuts off its Owner column. At 1024 a
  lead's email wraps two letters per line ("sa / mp / le1 / @e / xa…"). The document never scrolls sideways (0 px at every
  width), so the page itself gets squeezed instead.
- Evidence: scratchpad `representative-768-_front-office_leads.png` and
  `representative-1024-_front-office_leads_ce53c68c-….png`. The PR's own check measures only 1440 and 390
  (`tests/check_ui3b_leads_shell_browser.ts`), so this went unseen.
- Introduced by this PR (main had no staff column on these pages).

### m1 (Minor): the Money area changed too, without notice, a test or shots
- `MONEY_AREA` (client-money/area.tsx) goes through the same `area` code path. On every Money page (Invoices, Payments, Trust,
  To move, Monthly check, Exports, Getting paid, a party, an invoice, a payment) the side column is now the staff menu,
  which has no Money entry and no current group. The Money menu now sits beside the page, still with its side-column look
  (`border-r bg-surface-raised`, a white box). The PR body names only Sales and Bookings. M1 applies here too (240 px at 768).
- Evidence: scratchpad `representative-768-_money_invoices.png`. Compare with origin/main, where the Money menu was the side column.

### m2 (Minor): on a lead's page no staff menu entry is current
- Steps: open `/front-office/leads/<id>` at 1024 or 1440.
- Expected: Leads is marked current, as main's Sales menu did (`NavLink … end={false}`, main `sales-frame.tsx`).
- Actual: the staff menu's links use `end` (frame.tsx, `AccountMenu` link), so neither Leads nor anything else is current
  (`[data-staff-menu] a[aria-current=page]` finds nothing). The same holds on a prospect and a retainer (Prospects is not
  current). Those two were also unmarked on main, because main's Pipeline link did not match `/front-office/prospects/:id`.
  The lead's page is the one that regressed.

### m3 (Minor): keyboard users need 36 Tab presses to reach Leads' first action; the Sales menu comes after the whole staff menu
- Steps: load `/front-office/leads` at 1440 or 390, then press Tab from the top.
- Actual: in order, the header, then the staff menu (about 25 entries plus Demo), then the crumb, then the Sales menu (first
  reached at Tab 30), then "Message many". "Add a lead" is reached at **Tab 36**. There is no skip link anywhere in the app
  (`grep -ri "skip to" web/src` finds none). On origin/main, by the Sales frame's code, the header plus a 10-entry Sales
  menu put the page at about Tab 17. The tab order follows the visual order and every stop shows a focus ring, so that part held.
  The missing skip link predates this PR; the PR doubles its cost on Sales pages.

### n1 (Nit): "Unassigned leads" is never marked current
- `SalesMenu` draws it as a `Link` with `item({ isActive: false })` (sales-frame.tsx, `data-sales-link="unassigned"`).
  On `/front-office/leads?view=unassigned` it has no `aria-current` and no selected tint, while People to merge and the
  settings entries do (they are `NavLink`s).

### n2 (Nit): the comment says the menu is null for a person with no entries, but Sales always gets the wrapper
- `SALES_AREA.menu` returns `<SalesMenu/>`, a React element that is always truthy, so `own ? … : page` (frame.tsx:302)
  always draws the `md:flex` wrapper, even when `SalesMenu` renders null. It looks the same (the page takes the full
  width), but the claim in the PR body and the frame.tsx comment holds only for Bookings and Money, whose `menu` returns null.

### n3 (Nit, predates): behind the terms page, the hidden Sales menu still asks for its counts
- With privacy-notice terms pending (Case Officer, deep link `/front-office/leads`), the terms page correctly replaces the
  page. But the hidden `SalesMenu` still sends `duplicates/review?status=OPEN` and `leads?view=unassigned`, which answer 428,
  and the unassigned read is sent twice. The page's own reads did this before the PR. No data shows.

### Predate this PR (for the record; not counted)
- On a phone (390 px), Bookings has no way to Booking types or Timings: the area menu is `hidden md:block`
  (booking/area.tsx, unchanged), and on main the phone had no menu at all for area pages.
- Read-only and Billing and finance see "Unassigned leads · 2 unassigned" in orange, which means "needs you", but they cannot
  take a lead. This is `seesUnassigned` (contract.ts:57: view.all or assign), unchanged. On main the badge sat on Leads instead.
- A new tab in the same browser shows the sign-in card on every staff page, `/home` included (no session restore under
  `PLATFORM_IDENTITY=local` here). This is not specific to Sales.

## What held
- **Signed out**, deep links to all 15 Sales and Bookings addresses (Leads, a lead, Pipeline, a prospect, a retainer,
  People to merge, Message many and a send, Retainer templates, Lead assignment, Web form, Conflict check, Calendar, Booking
  types, Timings) show the sign-in card with the right crumb. No menu or data shows, and the header reads "Your firm". After
  signing in on the card the person stays on the deep-linked page (assignment, a lead and Timings were tried).
- **Stale data**: the Owner of the Sample firm, on Leads (All open), signs out. In the same tab the Sample solo practice's
  Owner signs in at `/front-office/leads`. A DOM watch armed after the sign-out saw none of L-00001, "Sample1", "2 unassigned",
  the first person's name or the first firm's name. The new `removeQueries(["fo"])` held.
- **Session ended elsewhere**: the Case Officer signs in in a second browser. The first tab's next click (staff menu Leads)
  shows "Signed in elsewhere … Sign in again here", not the page. In two tabs of one browser, signing out in one replaces the
  other's page with the sign-in card.
- **Terms gate**: a pending privacy notice replaces every Sales page with the terms card. Nothing of the page or the Sales
  menu is visible. Main's Sales frame had no terms gate at all, so this is an improvement.
- **Roles with fewer keys**: the Sales menu lists only what each key allows. The Owner and Admin see all five entries. The
  Case Officer and Sales intake see Unassigned and People to merge. Read-only and Billing see Unassigned only. Message many and
  the two settings entries appear only with their keys. Staff-menu Web form shows only for the Owner and Admin. Billing-only
  gets no Bookings menu, and its Bookings pages say which permission is missing. Pages opened without the key say so
  (Retainer templates, Web form, People to merge). The API is unchanged, and the menu reads only what it is allowed (the review
  count only with the review key).
- **Widths**: no sideways scroll at 390, 768, 1024, 1280 or 1440 on any page tried. At 390 the Sales menu is a row of links
  above Leads, the staff rows are there, and the Leads heading is still on the first screen.
- **Back and forward** (Leads, then Unassigned leads, then Pipeline, then Lead assignment, then back, back, forward) restore
  the page, the URL and the Leads view chip. The 1440 header names the firm, and the crumb starts with "Sales" everywhere.

Breaker: Findings a347b25a6729ff8066686856267e5cb94b5a4cff — Major: M1 (the menu beside the page squeezes Sales, Bookings and Money pages to 240 px at 768 and 496 px at 1024; the hub waits for 1280 px)
