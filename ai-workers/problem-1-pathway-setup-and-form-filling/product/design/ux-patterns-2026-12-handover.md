# UX patterns catalogue (Dec 2026): blocked hand-over and app inventory

Records lane, 13 Dec 2026 14:38 IST, on origin/main 1624c66b8. Founder ask (13 Dec ~14:4x IST, relayed by Founder desk 5): a cited catalogue of enterprise case and CRM UX patterns in design/ux-patterns-2026-12.md (to be written), then a gap check against EXPERIENCE.md §6 and §7 and the 28 UI rows in `design/shaped-ui-security-2026-12-11.md`, then numbered "Proposed EXPERIENCE.md lines". This note is **not** that catalogue. Read-only; no app code; no decision taken.

## Status: blocked on the network (three tries, then stopped)
The catalogue must cite official design-system and W3C pages by page and date. In this cloud session none of them can be reached:
1. **Try 1** (Material 3, Fluent 2, W3C): m3.material.io, fluent2.microsoft.design and www.w3.org were refused by the session's network policy (proxy: "this session's network settings don't allow this host").
2. **Try 2** (Carbon, PatternFly): carbondesignsystem.com and www.patternfly.org were refused in the same way.
3. **Try 3** (Atlassian, Linear, then the systems' GitHub source repositories): atlassian.design and linear.app were refused. The GitHub source repositories (carbon-website, patternfly-org, w3c/wcag, w3c/aria-practices, salesforce-ux/design-system, microsoft/fluentui, material-web) are outside this session's GitHub scope (HTTP 403). lightningdesignsystem.com was not tried.

The citations already in the repository are too thin to stand in. Only Carbon empty and loading states and a few WCAG 2.2 success criteria are quoted, in `design/production-look-research-2026-12-08.md` and `design/production-look-patterns-2026-12.md`. Writing the catalogue from memory would break the ask's rule (official pages, cited with date), so nothing is written from memory.

**Question for the tech lead:** how should this row run? Recommendation first:
* **(A, recommended)** The founder adds these hosts to the cloud environment "xpatready" under Settings, Environments, Edit, Allowed domains: m3.material.io, carbondesignsystem.com, www.patternfly.org, atlassian.design, fluent2.microsoft.design, linear.app, www.lightningdesignsystem.com, www.w3.org. The environment's host list must also be short enough for a session to move onto it; today it is too long for the approval prompt. Then a new records lane runs this row there from this note.
* **(B)** Run the row on the Mac (main copy or a builder copy), where these sites are reachable.
* **(C)** Narrow the row to the gap check only, against what the repository already cites. That is weaker: most of the seven patterns would have no cited best-in-class line.

## App inventory (read 13 Dec, evidence for the gap check)
Paths are under the reference app's web source (prototype/studio/web/src). "Missing" means a grep found nothing.

| Pattern | What exists | Where (screen) | Gap, first read |
|---|---|---|---|
| Global search | Find box: "/" opens it; 250 ms pause; ARIA combobox; polite live region (modules/platform/find/find-box.tsx) | Staff top bar and the sales frame; not the portal, the public pages or the Studio shell | Partly |
| Cmd+K command launcher | None. The only Cmd/Ctrl+K handler focuses one page's own search box (pages/programs.tsx:148-151) | Immigration programs (/content) only | Missing (EXPERIENCE §0 names ⌘K search) |
| Saved views | Saved-views module: view chip, Replace / Save as new / Discard, sharing; custom-field chips in the URL (modules/platform/saved-views/) | Leads and Pipeline only | Partly |
| Filter chips that can be removed | Activity log (audit/activity-log-page.tsx:228); saved-views chips | Activity log, Leads, Pipeline | Partly; Cases and Clients have search only |
| Filters kept in the URL | Cases, Clients, Invoices, Payments, Leads, Tasks, Bookings, Complaints, Activity log, System firms, Programs, Structure | Not kept: Imports, Unmatched email, History, Library forms | Partly |
| Result counts | Cases "N cases shown"; Clients "N of T clients shown" | None on Invoices, Payments, Leads, Tasks, Imports, Complaints | Partly (EXPERIENCE §2.7 "counts say what they count") |
| Inline column search or per-column filters | None. The shared Table (components/ui/controls.tsx:191-196) has no header filter | Every table | Missing |
| Sticky table headers | None on tables | Every table | Missing |
| Pagination | "Show more" on most lists; numbered pages on System firms only; none on Leads, Bookings, History, Library | Mixed | Partly; one pattern not chosen |
| Toolbar search | Cases, Clients, Leads (shown rows only), System firms; Invoices says "Not here yet: search" | Missing on Invoices, Payments, Tasks, Complaints, Imports, Pipeline | Partly |
| Date entry | Native date and datetime-local inputs in 35 files; no custom calendar picker; date-fns is in package.json but not imported; client questionnaire uses Day / Month / Year boxes with an example | Money, Bookings, Tasks, Complaints, case milestones, checklist, submission | Partly |
| Relative dates | Hand-written wording (front-office/sales/time.ts; runtime/milestones.tsx "in N days" / "overdue by N days"); no Intl.RelativeTimeFormat | Sales, bookings, milestones | Partly; two ways of saying it |
| Date ranges | From / to pairs: Activity log, Reports, Invoices, Exports, Statements, Leads, Pipeline, Availability, Privacy holds | as listed | Partly; no presets ("Last 7 days") |
| Time zones | Intl.DateTimeFormat with a time zone in 56 files (firm zone; "When (zone)" on Bookings); some calls use the browser's zone and locale (staff/team-page.tsx:19, staff/person-panel.tsx:127, terms/acceptances-page.tsx:35); locales mixed (en-CA, en-GB); two places pinned to Asia/Kolkata | as listed | Partly; mixed |
| Business days | Server only (api/src/platform/calendar/working-days.ts; api/src/platform/complaints/business-days.ts); Complaints shows "N business days left" | Complaints, case stages, invoices, monthly check | Met on the server; Partly on screen |
| Sorting | aria-sort once (Programs status column, kept in the URL); Structure has a Sort select; To-review is fixed "Oldest first" | No sortable headers on any shared Table | Missing on lists |
| Bulk actions | Tasks Unassigned tab: checkboxes, "Select all shown", bulk bar (Assign, Priority, Due date, Mark done); questionnaires workspace BulkBar; Review "Select all I can sign"; Proposals Choose all / Deselect all; Import "Map all"; components/bulk-lines.tsx is preview / apply / undo | Tasks, Studio workspace, Review, Proposals, Import | Partly; none on Cases, Clients, Invoices, Leads (Leads "Message many" acts on the filter) |
| Empty states | Shared EmptyState in 12 files, mostly Studio pages | Few runtime or front-office lists | Partly |
| Loading states | Skeleton in 53 files; front-office Loading (role status plus skeletons) in 43; plain "Loading…" text in 70 files (settings, account, mailbox, system, signup); blank while loading in a few parts | as listed | Partly (EXPERIENCE §4 says skeletons) |
| Error states | Shared ErrorState in 7 files (Studio pages only); ErrorPage only inside the workspace tab boundary; no route errorElement | Most staff, portal and public routes | Partly (ADOPT-03 open) |
| Live regions | aria-live in 39 files; role="status" in 146 files | Wide | Met in part |

Related UI rows as read today: ADOPT-05 nav config exists (modules/platform/nav-config.ts). HelpTip (PL-9a) is on 13 screens. The token file has a 12/14/16/18/24 px scale (styles/tokens.css) with 0 uses of its variables outside the file. There is no shared NoAccess component (ADOPT-19), no route error boundary (ADOPT-03), no lazy() split (ADOPT-04), no settings hub (ADOPT-13) and no shared step frame (ADOPT-28).

## Next step for whoever resumes
On a host that can reach the eight sites: fetch the official pages (each design system's search, filters, data table, date picker, empty, loading and error pages; WCAG 2.2 SC 1.3.1, 1.4.13, 2.1.1, 2.4.3, 2.4.7, 2.4.11, 2.5.8, 3.3.1-3.3.3, 3.3.7, 3.3.8, 4.1.3; APG combobox, date picker dialog and sortable table). Quote each with its URL and the fetch date. Then write design/ux-patterns-2026-12.md (to be written) from this inventory, with the gap check (Met / Partly / Missing, the screen named) against EXPERIENCE §6 BIC-01..20, §7 UXL-01..14 and the 28 UI rows. Remove this note in the same records PR, or keep it as the input with a pointer.

Duplicate check: searched BACKLOG.md, design/ and remote branch names for "ux-patterns" and "patterns catalogue"; none. `design/production-look-patterns-2026-12.md` (PL-21) covers navigation and visual tokens, not these seven patterns.
