# UX patterns, December 2026: gap check of our screens (option C)

Records lane, 13 Dec 2026 IST, read-only, on origin/main eac4699f (main 52ed184a merged in). No app code changed. No decision is taken here: the founder answers the numbered lines in §5.

**Ask and scope.** The founder asked on 13 Dec (~14:4x IST, relayed by Founder desk 5) for a cited best-in-class catalogue of enterprise case and CRM patterns. The ask also wanted a gap check against EXPERIENCE.md §6 and §7 and against the 28 UI rows in `design/shaped-ui-security-2026-12-11.md`. This session's network refuses every official site the ask names: Material 3, IBM Carbon, PatternFly, the Atlassian Design System, Fluent 2, Linear, Salesforce Lightning and W3C. The tries are listed in §6. The tech lead (Lead 7) chose **option C**: narrow the row to the gap check only, from the sources we can reach and our own screens. So:
* **No best-in-class catalogue is written here.** Nothing in this document is taken from memory of those sites.
* **The bar** is our own written standard: EXPERIENCE.md §0 to §7. External lines appear only where the repository already holds a quote read from the official page, with that read's date:
  * Carbon empty and loading states, read 8 Dec 2026 (`design/production-look-research-2026-12-08.md` rows 3 and 4).
  * WCAG 2.2 Understanding pages, quoted word for word on 10 Dec 2026 (`design/production-look-patterns-2026-12.md` row W).
* **"Source owed"** marks a proposed line whose external best-in-class source is not yet read. The full catalogue stays possible later (option A or B in §6).

**Method.**
* Each pattern was read in the web source of the reference app (prototype/studio/web/src) by grep and by reading the file.
* The evidence for each pattern is given as file:line.
* "Screen" is the route or page name a person sees.
* Verdicts:
  * **Met:** the pattern is there and meets our written bar on the screens that need it.
  * **Partly:** it is on some screens, or it falls short of a written line.
  * **Missing:** a grep finds nothing.
* Not done: no browser walk, so the verdicts read code only. qa can confirm them with skill journey-test.

## 1. Repository-held sources used (with their read dates)
| Id | Source (official page) | Read | Quote or bar as recorded | Held in |
|---|---|---|---|---|
| S1 | Carbon, Empty states pattern, https://carbondesignsystem.com/patterns/empty-states-pattern/ | 8 Dec 2026 | "Say what the status is, teach what goes here, and give one action. Never show 'no records' while still loading" (summary, with NN/g) | production-look-research row 3 |
| S2 | Carbon, Loading pattern, https://carbondesignsystem.com/patterns/loading-pattern/ | 8 Dec 2026 | "Under ~2 s: no indicator. 2-10 s: a skeleton for a full page, a spinner for one module. Over 10 s: a progress bar" (summary, with NN/g) | production-look-research row 4 |
| S3 | W3C, WCAG 2.2 Understanding SC 2.4.11 Focus Not Obscured (Minimum), https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html | 10 Dec 2026 | "the component is not entirely hidden due to author-created content" (word for word) | production-look-patterns row W |
| S4 | W3C, WCAG 2.2 Understanding SC 2.5.8 Target Size (Minimum), https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | 10 Dec 2026 | "The size of the target for pointer inputs is at least 24 by 24 CSS pixels" (word for word) | production-look-patterns row W |
| S5 | W3C, WCAG 2.2 Understanding SC 1.4.3 Contrast (Minimum), https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | 10 Dec 2026 | "has a contrast ratio of at least 4.5:1" (word for word) | production-look-patterns row W |
| S6 | W3C, WCAG 2.2, https://www.w3.org/TR/WCAG22/ (SC 3.3.7 Redundant Entry, 3.3.8 Accessible Authentication) | 8 Dec 2026 | listed as AA bar items, not quoted | production-look-research row 9 |

S1 and S2 are the earlier lane's summaries, not word-for-word quotes, and say so. No source was re-read on 13 Dec.

## 2. Our screens, pattern by pattern
### 2.1 Global search (⌘K)
* **What exists:**
  * The find box (modules/platform/find/find-box.tsx; PF-30s).
  * "/" opens it (find-words.ts:72-79).
  * It asks after a 250 ms pause (line 17), is an ARIA combobox, and announces counts, empty, partial and error in a polite live region.
  * Mounted in the staff top bar (modules/platform/frame.tsx:143) and the sales frame (front-office/sales/sales-frame.tsx:82).
* **⌘K:**
  * The only Cmd/Ctrl+K handler focuses the Immigration programs page's own search box (pages/programs.tsx:149). There is no app-wide command launcher.
  * The find box's own header says "Cmd+K stays the command launcher", but no launcher exists.
  * The sales add-lead panel lists ⌘K "Add lead" as "Not here" (front-office/sales/add-lead-panel.tsx:7).
* **Bar:** EXPERIENCE §0 names "⌘K search" among the proven patterns, and UXL-05 asks for a standard search pattern.
* **Verdict:**
  * Search: **Partly**. It is on the staff and sales frames, not on the Studio shell (Content area), and its key is "/", not ⌘K.
  * ⌘K launcher: **Missing** (all staff screens).

### 2.2 Filtering: saved views and filter chips
* **Saved views:**
  * The module is modules/platform/saved-views/ (a view chip; Replace / Save as new / Discard; sharing; custom-field chips kept in the URL).
  * Only Leads (front-office/sales/leads-page.tsx:20,119) and Pipeline use it.
* **Chips that can be removed:**
  * The Activity log has them (platform/audit/activity-log-page.tsx:228, "Remove filter: …").
  * Leads and Pipeline have them through saved views.
* **Clear filters:** Activity log, Invoices, Payments, Leads ("Clear owner and dates") and System firms have it. Cases and Clients have "Clear search" only.
* **Filters kept in the URL:**
  * Kept on Cases, Clients, Invoices, Payments, Leads, Tasks, Bookings calendar, Complaints, Activity log, System firms, Programs and Structure.
  * Not kept on Imports, Unmatched email, History or Library forms.
* **Result counts:**
  * Cases ("N cases shown", runtime/cases.tsx:228, role status) and Clients ("N of T clients shown", runtime/clients.tsx:160) show them.
  * Invoices, Payments, Leads, Tasks, Imports and Complaints show none.
* **Bar:** EXPERIENCE §2.7 ("counts say what they count") and §2.3 (the page keeps its filters); §3 Catalogue ("filter chips") and Library list ("search + facets").
* **Verdict:**
  * Saved views: **Partly** (missing on Cases, Clients and Tasks, the case officer's daily lists).
  * Chips: **Partly**.
  * Counts: **Partly** (missing on the six lists named).
  * URL state: **Partly** (four screens named).

### 2.3 Tables: inline column search and filters
* **Shared Table** (components/ui/controls.tsx:191-196):
  * Its header row has no sort control, no column filter and no sticky position.
  * The table is a focusable scroll region, so a keyboard can scroll a wide table (WCAG 2.1.1 noted in the code).
* **Per-column filters:** none on any screen.
* **Toolbar search:**
  * Present on Cases, Clients, Leads (over the shown rows only) and System firms.
  * Absent on Invoices (the page itself says "Not here yet: search"), Payments, Tasks, Complaints, Imports and Pipeline.
* **Paging:** "Show more" on most lists; numbered pages on System firms only; none on Leads, Bookings, History or Library. That is three behaviours.
* **Bar:**
  * EXPERIENCE §1 ("white tables on light grey", 36-44 px rows, long text one line with full text on hover).
  * §3 Library list.
  * UXL-05 (standard table) and UXL-10 (wide tables show they scroll).
  * S3: a sticky header must not hide the focused row.
* **Verdict:**
  * Column filters: **Missing** (every table).
  * Toolbar search: **Partly** (six screens named).
  * Sticky header: **Missing**.
  * Paging: **Partly** (no one pattern chosen).
  * Wide-table scroll: **Met** in code (the focusable region); visual overflow cue not checked.

### 2.4 Date entry
* **Inputs:**
  * Native `type="date"` or `datetime-local` inputs in 34 files: money, bookings, tasks, complaints, case milestones, checklist, decision, submission and stages.
  * No custom calendar picker. date-fns is in the web package.json, but web/src imports it nowhere.
* **Typed date with a format hint:** only the client questionnaire, as Day / Month / Year boxes with an example ("For example, 14 6 2019", runtime/questionnaire.tsx:310-312).
* **Relative dates:** two hand-written helpers say it two ways:
  * front-office/sales/time.ts ("3 days 4 h since it arrived")
  * runtime/milestones.tsx:50 ("in N days", "overdue by N days")

  No Intl.RelativeTimeFormat.
* **Date ranges:**
  * From / to pairs on the Activity log, Reports, Invoices, Exports, Statements, Leads, Pipeline, Availability and Privacy holds.
  * No presets such as "Last 7 days".
* **Time zones:**
  * 56 files format with an explicit zone (the firm zone; Bookings says "When (zone)").
  * Some calls use the browser's own zone and locale: staff/team-page.tsx:19, staff/person-panel.tsx:127, terms/acceptances-page.tsx:35.
  * Two places are pinned to Asia/Kolkata (runtime/documents-drawer.tsx:35-36, pages/supplies-panel.tsx:18).
  * Locales are mixed (en-CA, en-GB).
* **Business days:**
  * Computed on the server only (api/src/platform/calendar/working-days.ts; api/src/platform/complaints/business-days.ts, reused by case stages, invoices and the monthly check).
  * Complaints shows "N business days left / late".
* **Bar:**
  * BIC-04 and BIC-13: an impossible date is refused at the field with its fix, and what was typed is kept.
  * UXL-13: messy input accepted.
  * EXPERIENCE §2.11: overdue in orange, freshness visible.
* **Verdict:**
  * Typed entry with a calendar: **Partly** (the browser's own control on staff screens; typed boxes on the client questionnaire only).
  * Relative dates: **Partly** (two wordings).
  * Ranges: **Partly** (no presets).
  * Time zones: **Partly** (browser zone on Team, Person panel and Terms acceptances; IST pinned in two places).
  * Business days: **Met** on the server, **Partly** on screen (Complaints only names them).

### 2.5 Sorting
* **What exists:**
  * aria-sort appears once: the Immigration programs status column, which cycles and is kept in `?sort` (pages/programs.tsx:625, 133).
  * Structure has a Sort select (page order or A–Z, kept in the URL).
  * To-review is fixed "Oldest first".
* **Gap:** no list built on the shared Table can be sorted (Cases, Clients, Invoices, Payments, Tasks, Complaints, Activity log, System firms).
* **Bar:** UXL-05 standard table; §2.3 the page keeps its state.
* **Verdict:** **Missing** on every shared-Table list; **Met** on Immigration programs.

### 2.6 Bulk actions
* **What exists:**
  * Tasks, Unassigned tab: row checkboxes, "Select all shown", and a bar with "N selected" and Assign to, Priority, Due date, Mark done (platform/tasks/tasks-page.tsx:63,102-116,264).
  * Studio questionnaires workspace: "Select every row in this section" and a bulk bar.
  * Review: "Select all I can sign".
  * Proposals: Choose all / Deselect all per group.
  * Import mapping: "Map all (N selected)".
  * Copy lines across combinations (components/bulk-lines.tsx): preview, apply, undo.
  * Leads: "Message many" acts on the filter, not on chosen rows.
* **Bar:**
  * EXPERIENCE §2.6 (AI: Accept / Edit / Reject singly and in bulk).
  * BIC-06 (bulk Accept skips low-confidence values and identity fields).
  * §2.8 (undo where possible).
* **Verdict:** **Partly**.
  * No row selection on Cases, Clients, Invoices or Leads.
  * No "select all N matching" past the shown rows anywhere.
  * BIC-06's skip rule on Proposals "Choose all" was not checked in this pass. qa should check it.

### 2.7 Empty, loading and error states
* **Empty:**
  * The shared EmptyState is imported by 13 files, mostly Studio pages and import.
  * Runtime and front-office lists mostly draw their own lines.
* **Loading:**
  * Skeleton in 53 files.
  * The front-office Loading (role status with skeletons, modules/front-office/sales/loading.tsx) in 43 files, the portal included.
  * Plain "Loading…" text in 14 .tsx files; 10 of them draw no skeleton, for example:
    * mailbox unmatched-page, thread-panel and mailboxes-page
    * account security-page
    * staff person-panel
    * sales lead-owner
    * retainer-card
    * components/draft-fields.tsx
  * A few parts return nothing while loading: booking calendar agreement.tsx:94, trial-banner.tsx:65, client-money set-up section.tsx:54, pages/job.tsx:262. The last three also hide when there is nothing to show.
* **Error:**
  * The shared ErrorState is used by 7 files, Studio pages only.
  * ErrorPage appears only inside the workspace tab boundary (components/workspace.tsx:297-307).
  * No route-level error boundary.
  * No shared "no access" screen: 9 or more pages word their own refusal.
* **Live regions:** aria-live in 39 files; role="status" in 146 files.
* **Bar:**
  * EXPERIENCE §4 ("loading (skeletons)", "error (on the field, with the fix)", "read-only (released or no permission)").
  * BIC-18 (loading uses skeletons, never "No records" before data).
  * UXL-12.
  * S1, S2.
* **Verdict:**
  * Empty: **Partly**.
  * Loading: **Partly** (the 10 files and 4 blank parts named).
  * Error: **Partly** (no route boundary; ADOPT-03 open).
  * No access: **Missing** as a shared pattern (ADOPT-19 open).

## 3. Gap check against EXPERIENCE.md §6 and §7 (only the checks these patterns touch)
| Check | What it asks (short) | Verdict | Screens and evidence |
|---|---|---|---|
| BIC-04 | Incomplete is normal; invalid refused at the field | Partly | Client questionnaire: typed D/M/Y with an example. Staff date fields use the browser control: the browser's own refusal, not our words with the fix (BIC-13). |
| BIC-06 | Bulk Accept skips low-confidence values and identity fields | Not checked | Proposals "Choose all": skip rule not read in this pass (owed to qa) |
| BIC-11 | One primary action per panel | N/A here | Bulk bars on Tasks hold four equal actions, none filled: consistent with BIC-11 |
| BIC-13 | Errors say what and how to fix, on the field | Partly | Date fields on Money, Bookings, Tasks and Complaints rely on the browser's message |
| BIC-14 | Tooltips on chips, icons, numbers | Partly | Relative dates ("in 3 days") show no absolute date on hover or focus in milestones.tsx or sales time.ts (not found by grep) |
| BIC-18 | States drawn: empty teaches, skeletons, saved / failed visible, read-only says why | Partly | 10 "Loading…" text files and 4 blank parts (§2.7); no shared no-access screen; EmptyState on 13 files only |
| BIC-19 | Low load; counts say what they count | Partly | No result count on Invoices, Payments, Leads, Tasks, Imports, Complaints |
| BIC-20 | Keyboard-complete, visible focus | Partly | Find box and Table regions keyboard-complete; Immigration programs sort has aria-sort; other lists cannot be sorted at all; ⌘K absent |
| UXL-05 | Standard patterns for search, menu, dialog, table | Partly | No ⌘K launcher; shared Table has no sort, filter or sticky header |
| UXL-06 | About 7 equal choices at most | Met where read | Tasks bulk bar: 4 actions |
| UXL-10 | No sideways page scroll; wide tables show they scroll | Partly | Table scrolls inside its own region (Met); a visible overflow cue at 375 px not checked |
| UXL-12 | Loading, empty, error states; feedback within ~400 ms | Partly | Find box answers after 250 ms pause (Met); states as BIC-18 |
| UXL-13 | Forms accept messy input | Partly | Staff dates: browser control only; no typed "14/6/2019" or "14 Jun 2019" on staff pages |
| UXL-14 | Colour never the only signal | Not judged | Not in the seven patterns' code read; overdue wording in words ("overdue by N days") found |

## 4. Gap check against the 28 UI rows (`design/shaped-ui-security-2026-12-11.md`)
Status on main is read from the row's named check file (present = built; absent = not on main). "Pattern" is which of the seven patterns the row touches. The verdict is how far the row, as shaped, closes that pattern's gap on its screen.

| Row | On main (check file) | Pattern it touches | Verdict vs the gap | Screen |
|---|---|---|---|---|
| PL-1 | Built (check_pl1_case_page_speed_browser.ts) | Loading | Partly: speed proof, not the state drawn while waiting | Case page |
| PL-2 | Built (check_pl2_golden.ts) | none | N/A | Demo reset |
| PL-4 | Deploy row | none | N/A | Mail |
| PL-5 | Built (check_pl5_trust_extras.ts) | none | N/A | Trust page |
| PL-6 | Built in part (tests/demo/capture-demo.ts) | none | N/A | Demo capture |
| PL-8 | Not on main | Error / status | Partly: status page shows Not working; no in-app error state | Public status page |
| PL-9a | Help on 13 screens (help-tip.tsx; check_pl9_help.ts) | Help in place (BIC-14) | Partly: no help line on dates or filters | Demo screens |
| PL-9b | Not found | none | N/A | /help |
| PL-10 | Built (check_pl10_tokens.ts) | none directly | N/A (the type scale exists; 0 uses of its variables outside the token file) | All |
| PL-11a | check_pl11_a11y.ts present; the shaped journey file name not found | Keyboard, focus (S3) | Partly: axe and focus per screen; covers none of the sort, sticky-header or ⌘K gaps | Demo screens, portal |
| PL-11b | Not started (after PL-22c) | as PL-11a | Partly | as PL-11a |
| PL-12 | Not on main | Bulk (import of many) | Partly: import is a bulk flow with undo; no row selection | Import |
| PL-13 | Fix on main (QA-924 check present; no size-5 left in sign-page.tsx) | none (target size, S4) | N/A for the seven; S4 met on the consent box | Client sign on a phone |
| PL-14 | Not on main | none | N/A | Trust page |
| PL-16b | Merge only (not judged) | none | N/A | Suites |
| PL-16c-1 | check_pl16c_release_words.ts present | none | N/A | Client questionnaire |
| PL-16c-2 | as 16c-1 | none | N/A | Library |
| PL-17 | Built (check_pl17_grouping.ts) | Date entry (questionnaire D/M/Y kept) | Met for the client questionnaire's typed dates | Client questionnaire |
| PL-20 | Built (check_pl20_same_tab_browser.ts) | none | N/A | All links |
| PL-22a | K5 case home check present (check_pl22_k5_case_home_browser.ts); token values not judged | States look, table look | Partly: visual system only; adds no sort, filter, ⌘K or state component | Frame, case home |
| PL-22b | Not found | Shared components (components/ui) | **Missing in scope:** the row restyles components/ui but adds no sortable Table header, sticky header, column filter or date field | components/ui |
| PL-22c | Guard not on main | Page sweep | Partly: sweeps pages; does not replace "Loading…" text or own refusals unless told | All pages |
| ADOPT-03 | Not on main | Error states | Will close the route-level error gap when built (shaped: error inside its own frame, Try again) | Staff, portal, public |
| ADOPT-04 | Not on main | Loading (route chunks) | Partly: a lazy route needs a skeleton fallback; the row does not name one | All routes |
| ADOPT-05 | Built (check_adopt05_nav_shell_browser.ts; nav-config.ts) | Search placement (UXL-05) | Partly: nav shell built; find box not on the Studio shell | Staff frame |
| ADOPT-13 | Not on main | none | N/A | Settings hub |
| ADOPT-19 | Not on main | No-access state (BIC-18) | Will close the shared no-access gap when built (12 pages named) | Trust, Booking types, Exports and 9 more |
| ADOPT-28 | Not on main | none (step frame) | N/A | Import, merge dialog |

**What the 28 rows leave open.** No row, as shaped, covers any of the following:
* a ⌘K launcher
* sortable or sticky table headers, or per-column filters
* saved views beyond Leads and Pipeline
* result counts on the six lists
* one date field (typed with a calendar, the zone named)
* one relative-date wording
* range presets
* row selection on Cases, Clients, Invoices and Leads
* replacing the 10 "Loading…" text files and the 4 blank parts

These need new rows. The founder decides the bar first (§5), then the tech lead shapes the rows. That shaping is not done here.

## 5. Proposed EXPERIENCE.md lines (for a founder yes; EXPERIENCE.md is not edited)
Each line says where it would go and what backs it. "Source owed" means its external best-in-class source is still to be read (option A or B in §6). The founder can say yes to the line now on our own standard's strength, or wait for the source.

1. **§2, new line, [M]: Command launcher.** Staff pages open a command launcher on ⌘K (Ctrl+K on Windows) that finds records and runs actions ("New case", "Add lead"). "/" stays the find box. The launcher keeps the find box's rules: it stores nothing typed and works in a dialog by keyboard. Backs: EXPERIENCE §0 "⌘K search"; the find box header promises it. Source owed.
2. **§3 Library list, amend, [M]: List screens share one toolbar.** The order is search, filter chips, then "Clear filters" when any filter is on. A count says what it counts ("12 of 140 invoices shown"). Filters, sort and page are kept in the address. Backs: §2.3, §2.7; Cases and Clients already do it. Source owed for the order.
3. **§3, new line, [S]: Saved views on daily lists.** The saved-views module (view chip; Save as new; Replace; share) is used on every list a case officer opens daily: Cases, Clients, Tasks, Invoices. Backs: Leads and Pipeline already use it. Source owed.
4. **§1 or §3, new line, [M]: Sortable table headers.** On a list that shows more than one page of rows, the shared Table's headers sort by click and by keyboard. The sorted column says so in words and with aria-sort, and the sort is kept in the address. Backs: UXL-05; Immigration programs does it today. Source owed (W3C sortable table example).
5. **§1, new line, [S]: Sticky header that never hides focus.** A table taller than the screen keeps its header in view. The header never hides the focused row. Backs: S3 (WCAG 2.2 SC 2.4.11, read 10 Dec 2026).
6. **§3, new line, [S]: Per-column filters only where people scan by column.** Toolbar search and chips come first. A per-column filter is added only on money and audit tables (Invoices, Payments, Activity log) and is shown as a chip like any other filter. Backs: §0 "nothing extra". Source owed.
7. **§2, new line, [M]: One date field.** Staff and client dates use one shared field:
   * typed entry that accepts messy input ("14 6 2019", "14 Jun 2019", "2019-06-14") with an example shown, plus a calendar button
   * refused with its fix at the field (BIC-04, BIC-13)
   * date-times shown in the firm's zone with the zone named

   No screen formats a date in the browser's own zone. Backs: UXL-13, BIC-04, BIC-13; today Team, Person panel and Terms acceptances use the browser's zone. Source owed.
8. **§5, new line, [M]: One relative-date wording.** One helper says "in 3 days", "today", "overdue by 2 days" (overdue in orange and in words, §2.11), and shows the full date and zone on hover and keyboard focus. Business days are named as business days. Backs: BIC-14, §2.11; two wordings today. Source owed.
9. **§2, new line, [S]: Date ranges offer presets.** A from / to filter offers "Today", "Last 7 days", "This month" and "Custom", and keeps the choice in the address. Source owed.
10. **§2.6, amend, [M]: Bulk selection on lists.** A list where people act on many rows has a checkbox column, "Select all shown" and, when more rows match, "Select all N matching". The bar shows "N selected" with at most four actions and Undo where possible. BIC-06's skip rule holds for AI values. Backs: Tasks does the shown-rows half; §2.8 undo. Source owed.
11. **§4, amend, [M]: No bare loading text, nothing blank.** Loading draws the shared skeleton for a page or region, or a spinner for one control. It never shows "Loading…" alone and is never blank. Over 10 s it shows real progress. Backs: S2 (Carbon loading, read 8 Dec 2026); BIC-18; 10 files and 4 parts today.
12. **§4, amend, [M]: One empty, one error, one no-access component.** Empty uses the shared EmptyState: what will appear, plus one first action. Error and no-access use the shared ErrorState, NoAccess (ADOPT-19) and the route boundary (ADOPT-03). No page words its own refusal. Backs: S1 (Carbon empty states, read 8 Dec 2026); BIC-18.

## 6. What was not reached, and how the full catalogue could still be done
* **13 Dec 2026, this session, three tries:**
  1. m3.material.io, fluent2.microsoft.design and www.w3.org were refused by the network policy.
  2. carbondesignsystem.com and www.patternfly.org were refused.
  3. atlassian.design and linear.app were refused. The official GitHub source repositories of these systems are outside this session's GitHub scope (HTTP 403). www.lightningdesignsystem.com was not tried.
* The tech lead chose option C (this document) over A (add the eight hosts to the "xpatready" cloud environment, then a new lane) and B (run on the Mac).
* The catalogue's best-in-class column, and the sources owed in §5, can be done later by A or B.
* The hand-over note pushed earlier on this branch (design/ux-patterns-2026-12-handover.md) is folded into this document and removed in the same PR. It stays in git history.

Duplicate check: searched BACKLOG.md, `design/` and remote branch names for "ux-patterns" and "patterns catalogue"; none. `design/production-look-patterns-2026-12.md` (PL-21) covers navigation and visual tokens, not these seven patterns.
