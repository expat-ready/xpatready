# ADOPT-05 — Navigation shell: one nav config, grouped sidebar, one page scaffold (concept, draft for the tech lead)

Row: `BACKLOG.md` ADOPT-05 (CR-870, R1.80 anchor). New screen part → P-223 (4): this concept, a fresh challenger (`challenge.md`), then the tech lead's approval. No board (shell chrome only). Status: **awaiting the tech lead's answer to Q1** (below); nothing built yet.

## 1. Job and journey
A firm staff member finds any staff page from the left menu in one glance, in four named groups, instead of scanning ~28 entries in one flat "My account" list; every page names where it is (crumb trail) and what it is (one h1). Persona: Owner, Admin, Case officer (the six starter roles). Activity: the whole staff shell (no single R1 item).

## 2. Layers (what exists → what is new)
* **Data:** `ACCOUNT_SECTIONS` (27 entries, `account-sections.ts`) and `WORK_MENU` (8) + `DEMO_MENU` (2) (`home/release-one-menu.ts`). New: a `group` field on each entry; one new file `modules/platform/nav-config.ts` that reads both lists and returns the ordered groups. Keys, `visibleSections` and the Tasks count unchanged.
* **UI:** `modules/platform/frame.tsx` `AccountMenu` draws Work / My account (+ Demo). New: it draws the groups from the nav config in both the narrow (rows above the page, < 768 px) and wide (side column) menus; Demo unchanged.
* **Scaffold:** `components/frame.tsx` has the crumb trail (`WhereLine`, `useWhere`). New: `PageScaffold` (h1, the actions slot, the body) exported beside `Frame`; the trail stays the frame's (it already ends at the page's name). New pages use it; existing pages are not swept (a later row, PL-22c, sweeps pages).
* No API, no schema, no migration, no new package.

## 3. Business rules
* **BR-1** Every entry of today's two lists appears exactly once, in exactly one group, in both menus (row's Done when).
* **BR-2** An entry whose key the person lacks is not shown (`visibleSections` unchanged; row's Done when; PF-6 rule).
* **BR-3** A group with no visible entry is not drawn (no empty heading).
* **BR-4** Demo group unchanged: only on a local copy, never while recording (DEMO-MENU, IR-1).
* **BR-5** A page built on the scaffold has one h1 and the crumb trail's last item equals it (row's Done when).
* **BR-6** Workspace tabs (PF-31) unchanged: menu links still open or focus a tab.

## 4. Layout (EXPERIENCE §3: side menu, scoped)
Wide (≥ 768 px): the 13 rem side column, one `<nav>` landmark per group, each with its small muted heading, order:
1. **Work** — Home, Tasks (count), Leads, Prospects, Bookings, Reports, Complaints
2. **Clients and cases** — Clients, Cases, Unmatched
3. **Firm settings** — Connections, Team, Licences, Security, Terms, Firm profile, Offices, Advanced, Branding, Templates, Import, Automatic messages, Custom fields, Plan and billing, Security & your data, Trust, Web form
   Inside every group, entries keep today's list order (challenge M1: `check_pf10s_import_browser.ts:143` needs Templates then Import).
4. **My account** — Profile, Licence, Availability, Video, Calendar, Email, Notifications, Help & support
5. **Demo · public pages** — unchanged (dashed box).
Narrow (< 768 px): the same groups as one-line rows that scroll sideways inside themselves (PF-19ms rule kept: the menu never grows past one line per group), each row named "<group> sections".
Colours, sizes and radii only from today's classes (no raw hex: PL-10's count must not rise; no edit to `tokens.css`).

## 5. Copy
Group headings exactly: "Work", "Clients and cases", "Firm settings", "My account", "Demo · public pages". Entry labels unchanged.

## 6. Contract and tests
* No endpoint. New `tests/check_adopt05_nav_shell_browser.ts` (one isolated copy, 375 / 1024 / 1440):
  BR-1 pass: Owner — each visible entry once, in its group, in both menus; fail: a duplicated entry is caught (the check's own counter on a planted list). BR-2 pass: Case officer misses exactly the entries `visibleSections` drops; fail: an entry with a key the person lacks does not show. The check holds the expected group of each entry as a fixed table, never read from the config (challenge M6), so a wrong placement fails. BR-3: a Node check on a planted list (no real role misses Firm settings: Advanced and Trust have no key; challenge M2). BR-5: Team, Firm profile and Offices move onto `PageScaffold` in this PR (challenge M3; touch adds those three page files), and the check finds `data-page-scaffold` and the trail's last item equal to the h1. Keyboard-only walk of the side menu; axe 0 serious/critical at each width.
* `check_bk3_frame_browser.cjs` and `check_bk3_frame.ts` pass unchanged (row).

## 7. Questions (for the tech lead)
**Q1 — existing checks that assert today's two groups (blocks the build).** The row's four groups contradict four existing checks' *assertions*, not only their selectors:
`check_bk384_names_browser.ts` N3 ("Team, Licences, Security, Terms … are still in My account"; "Work's links equal WORK_MENU"), `check_pf6a_frame_browser.ts` DW6 (My account lists every visible ACCOUNT_SECTIONS label), `check_pf18h_home_browser.ts` (My account's first link is /home), `check_demo_link.ts` (regexes on `frame.tsx`'s source: `WORK_MENU.map(`, `aria-label="Work"`). A further 22 checks and journeys (j_5, j_6, j_45, j_46, j_92, j_100 among them) find entries as `nav[aria-label="My account"] [data-account-section=…]`, which no longer matches for entries moved to another group. None of these files is PL-10's.
* **(A, recommended)** Build the four landmarks as above, and in the same PR: give the side column `data-staff-menu`, change those 26 files' selector prefix `nav[aria-label="My account"]` → `[data-staff-menu]` (mechanical, the entry attribute `data-account-section` unchanged), and rewrite the four assertions to read the nav config (same intent: the entry is in its configured group). Touch list grows by those test files; listed in the PR.
* (B) Keep two landmarks (Work, My account) and show "Clients and cases" / "Firm settings" as headed sub-groups inside them: no test edits, but a screen-reader user still hears one "My account" landmark holding firm settings, and the order of Work's links changes, so N3's equality still needs a one-line edit. Half the row's intent.
* (C) Stop: put the regrouping in a later row and build only the nav config + scaffold now.

**Q2 — the trail's first word (challenge M4).** Every staff page's trail starts "My account" (`modules/platform/frame.tsx` `Place`), so Team would read "My account › Team" under Firm settings. Recommendation: the trail's first crumb names the entry's group from the nav config ("Firm settings › Team"); `check_bk3_frame_browser.cjs` reads trails only on Content and Cases pages, so it stays unchanged — to be confirmed in the build.
**Q3 — one PR or two (challenge M5).** Recommendation: one PR, as one row = one PR; the 26-file selector change is mechanical and listed. Alternative: the selector change first as its own small PR.

## Definition of ready
Acceptance test named (above), row text unchanged, decisions: P-992 (1), P-223 (4), P-526, LR-121. Missing: Q1–Q3, and the tech lead's approval after `challenge.md`.
