Title: screens: R1.80 UI-SHELL-POLISH UI-5 — Home and Leads on the page pattern (cards and actions, no counts)

No migration; no shared contract changed. Style only (fast lane, P-1078); no breaker. App code: `web/src/modules/platform/home/home-page.tsx`, `web/src/modules/front-office/sales/leads-page.tsx`. Tests: new `tests/check_ui5_home_leads_browser.ts`, new helper `tests/lib/lead-filters.ts`, and seven existing tests updated (below).

Duplicate check: searched the open PRs' file lists (49 PRs) for `home-page.tsx`, `leads-page.tsx` and `billing-page.tsx`, their titles for "UI-5" and "UI-7", the branches for `ui5`, `ui7` and `ui-shell-b`, `main`'s code (`data-leads-surface`, `data-home-grid`, `lead-filters`) and `qa/BUGS.md`; none.

## What and why
Lane UI-SHELL-B (pages), PR 1 (UI-5). Built from concept `product/screens/UI-SHELL-POLISH/concept.md`: §2.3 Home and Leads, the §8 Done-when for UI-5, §12 Q1 (no new counts; row UI-COUNTS) and §13 (G2, G12, G18). Mockups: `design/mockups/home-*`, `leads-*`, `leads-empty-*`. It builds on UI-1a's `PageScaffold` and tokens (#7631).

Done when (concept §8, UI-5): the shots match `design/mockups/home-*` and `leads-*` (filled and empty) at 1440 and 390, with no counts; each page has one filled button; empty states teach the first action. Proved by `tests/check_ui5_home_leads_browser.ts` (checks H1, H2, L1, L2, P, A). It fails on main. Stop after 3 tries on any step.

* **Home**
  * The page header is UI-1a's scaffold, with the purpose line "What needs you today, and what is left to set up your firm.".
  * Two actions: "Add a lead" (secondary; it opens the same Add a lead panel as Leads, and focus returns to it) and the primary "Open a case", last. Each shows only to a role that may use it.
  * The work column (the role's own section, Needs you, Bookings today, My Tasks) takes 2/3. "Get your firm ready" stands beside it in 1/3 from 1024 px, and below it on a phone. Once the checklist is done the work takes the full width.
  * Every card is 24 px inside (16 on a phone), with an 18 px / 600 title in the heading font. The section files are untouched: the grid in `home-page.tsx` applies this, because the lane owns only its three files.
* **Leads**
  * The page header is the scaffold's. "Message many" is secondary and "Add a lead" is primary, last.
  * One white surface holds everything below the header (Polaris IndexTable in a card [P4], §13 G18): the view switch as a joined segmented group, search, and one "Filters" button, then the rows or the empty state.
  * Source, saved Views, Owner and Arrived from/to sit under Filters (TEAM-PATTERNS FilterLayout; `aria-expanded`). Filters is shut on arrival. A list already narrowed in the address arrives with it open, and it stays open until the person closes it, so clearing the last filter never pulls the panel away.
  * The empty state (§2.3, §13 G12, Polaris empty state [P3]) has a 40 px icon in the blue tint, a 16 px / 600 line and a sentence. It has one secondary action, "Set up your web form", for a role that may set it up. "Add a lead" stays the one primary.
  * The table has no border of its own inside the surface. On a phone it keeps 640 px and scrolls sideways inside the surface, so lead names stay on one line and the page itself never scrolls sideways (checked at 390 and 320).
* **Words:** unchanged, because the copy batches own them (copy-audit rows 62 to 65: "Message many", the view names, "Take it"). The mockups' new words come with those batches.

## The tech lead's rulings (Lead 18, 18 Dec 12:4x IST; answers on #7631)
1. **Known gap: phone action order (WCAG 1.3.2 and 2.4.3) below 768 px.**
   * Home and Leads are the first headers with two actions.
   * UI-1a's scaffold puts the primary on top with a CSS reversal (`flex-col-reverse`), so below 768 px Tab reaches the secondary first while the primary shows first.
   * At 768 px and wider, screen order and Tab order agree.
   * Shipped on the scaffold as it stands; row **UI-ACTION-ORDER** (lane A, after Sunday) fixes it in `PageScaffold`.
2. Home's "Open a case" links to Cases (`/cases`). There the dialog is one more press; a one-click open would need lane C's `runtime/cases.tsx`.
3. "Your firm at a glance" (the Owner's three figures, SIGNIN-LANDING) is kept at the top of the work column. UI-5 adds no count, and row UI-COUNTS redraws it.
4. "Show 2 more" on the checklist is left out (`firm-ready.tsx` is outside this lane's files).

## Tests updated (Filters and the new grid)
* `tests/lib/lead-filters.ts` (new): `openLeadFilters(page)` opens Filters as a person does.
* `j_27.ts`, `j_30.ts`, `check_fo4sf_source_filter.ts`, `check_r130_prospect_source.ts` and `qa/check_r130_filters_widths.ts` open Filters before using Source, Owner or the dates on Leads. Pipeline is unchanged.
* `check_pl18_home_today_browser.ts` and `check_signin_landing_browser.ts` read Home's sections inside the new work column; the order is unchanged.
* `check_ir4_firm_ready_browser.ts`: the checklist now stands beside the work, in the right column, level with its top (it was above Needs you).

## Checks and results
Run on the head before this body commit (601790e2, the same app and test code), on an isolated copy with live AI off. `run-suites.sh --only` exit 0:

| Suite | Result |
|---|---|
| `check_ui5_home_leads_browser` (new; H1, H2, L1, L2, P, A at 1440, 390 and 320) | 42/42 (46/46 after review round 1) |
| `check_pl11_a11y` (the axe journey) | 250/250 |
| `check_ui1a_page_scaffold` | 46/46 |
| `fo4_sales` | 47/47 |
| `fo4sf` (source filter) | 35/35 |
| `r130_prospect_source` | 32/32 |
| `fo12s` | 68/68 |
| `pf18h` | 25/25 |
| `ir4` (firm ready) | 26/26 |
| `pl18` (Home today) | 23/23 |
| `signin_landing` | 22/22 |
| `home_count` | 32/32 |
| `film_staging_signin` | pass |

* **Fails on main:** the new check against main's two pages (an isolated copy built from them) exits 1. Home has no page header there: `locator('[data-page-scaffold] h1')` is never visible.
* Journeys: J-27 11/11, J-30 55/55.
* `qa/check_r130_filters_widths.ts`: 55/56 on this branch, 54/56 on main. The one failure (400 px, Source then Referral, rows 0) also fails on main, together with 1024 px, so it is a timing problem that was already there.
* **Film 1 walk unchanged:** all 12 scenes PASS. The run ends only on `video.saveAs` ENOENT, the same missing ffmpeg 1013 in the cloud image that UI-1a reported. No scene changed.
* tsc and eslint are clean. Graph G1 0, G2 0, G4 0, G5 0 (unchanged). Explicit `any`: 413, the same as the base.

## Review round 1 (Block 94e1885c, comment 7845204829): fixed in 9c922402
* **I1, Leads:** with Filters shut, a narrowed list looked like the whole list. Now, while Filters is shut and a filter is on, a line under the bar says which ones are on, in Message many's own words. For example: "Showing leads from Phone, owned by …, arrived from 2026-11-18." It also names custom-field filters. Filters points to that line (`aria-describedby`). The whole list shows no such line.
* **Nit 1:** `aria-controls` is set only while the panel is on the page.
* **Nit 2** (Home's purpose line against copy-audit row 33) is left to copy batch C-5, which owns the words.
* New lines in `check_ui5_home_leads_browser.ts`:
  * shut Filters on `?from=` and on `?source=Phone`: the line names them and is tied to Filters
  * the whole list shows no line
  * a fail case
* They fail on 94e1885c, which has no such line.
* Re-run on 9c922402 through `run-suites.sh --only`, exit 0:

  | Suite | Result |
  |---|---|
  | `check_ui5_home_leads_browser` | 46/46 |
  | `check_pl11_a11y` | 250/250 |
  | `fo4_sales` | 47/47 |
  | `fo4sf` | 35/35 |
  | `r130_prospect_source` | 32/32 |
  | `fo12s` | 68/68 |

* Home is untouched since round 1.

## After the Approve (CI `fast`, sweep `check_bk2_fold_outs`)
* Filters has `aria-expanded`, so the house fold-out rule (BK-2, P-447 (2)) asks for the shared `FoldArrow`. The arrow now follows "Filters": it points right while Filters is shut and down while open.
* The sweep failed on 00d3b15a. With the arrow, `check_bk2_fold_outs` passes 16/16 and `check_ui5_home_leads_browser` 46/46 on a fresh copy. The Leads after shots were retaken with the arrow; nothing else in them changed.
* tsc and eslint are clean.

## pr-suites on 6184d81b: three tests read the new page header too broadly (fixed in the next commit)
* `check_fo4w_web_form_settings_browser.ts`: `getByRole("heading", { name: "Leads" })` also matched the empty state's "No unassigned leads". It now uses an exact name (two places). 51/51.
* `check_demo_link.ts` (BK-384): the line "no Release 1 screens box" read any `intro=` on Home as that box's intro, and so caught the page header's `intro=` prop. It now looks for the box itself: `ReleaseOneMenu`, an import of `release-one-menu`, or the words "Release 1 screens". 10/10.
* `check_adopt04_split_browser.ts`: "the staff header stays while Leads loads" counted every `<header>`, including Home's own page header, which the loading page has not drawn yet. It now counts the staff header only (`header:not([data-page-scaffold])`). 61/61.
* No app code changed.

## pr-suites on 30813379: `check_pf22s_views_browser.ts` (fixed in the next commit)
* The test opened Leads with nothing narrowed and waited for the Views menu. Views now sits under Filters, so it opens Filters first, as a person does, with `openLeadFilters` (two places, lines 246 and 294).
* The visit narrowed in the address (`?cf.…`) already arrives with Filters open, so it is unchanged.
* 50/50. Every other suite passed on 30813379. Only `wip-cap` waits for a slot (Lead 21: it recounts by itself).

## Before and after (1440 and 390, the Sample firm's Owner, recording on)
Files: `design/before/ui-5/` and `design/after/ui-5/` (`<page>-<1440|390>.png`). The Sample firm's Owner, recording on, the same seeded data on both copies (two leads added by screens for the filled Leads). The concept's own before shots in `design/before/` are untouched. Mockups: `design/mockups/`.

| Screen | Mockup | After (this PR) | Before (main) |
|---|---|---|---|
| home 1440 | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/home-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui-5/home-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui-5/home-1440.png?raw=true" width="300"> |
| home 390 | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/home-390.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui-5/home-390.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui-5/home-390.png?raw=true" width="300"> |
| leads 1440 | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/leads-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui-5/leads-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui-5/leads-1440.png?raw=true" width="300"> |
| leads 390 | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/leads-390.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui-5/leads-390.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui-5/leads-390.png?raw=true" width="300"> |
| leads-empty 1440 | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/leads-empty-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui-5/leads-empty-1440.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui-5/leads-empty-1440.png?raw=true" width="300"> |
| leads-empty 390 | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/mockups/leads-empty-390.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/after/ui-5/leads-empty-390.png?raw=true" width="300"> | <img src="https://github.com/expat-ready/xpatready/blob/claude/ui-shell-b-ui5-home-leads/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/UI-SHELL-POLISH/design/before/ui-5/leads-empty-390.png?raw=true" width="300"> |

What still differs from the mockups (not this PR's files):
* **Side menu and header** (lane A: UI-2, UI-4, UI-1b): the grouped menu with icons, the firm name in the header, and no "Work"/"Sales" crumb.
* **Words** (copy batches C-6/C-7): "Message several", "Not taken", "Take", the Leads purpose line and the empty sentence.
* **Home:** "Your firm at a glance" is kept, and "Show 2 more" is left out (the tech lead's rulings 3 and 4).
* **Leads table columns** stay as today: Lead, Interested in, Source, Owner, Arrived. A Status column is not in the API read. On a phone the table keeps 640 px and scrolls inside its surface, where the mockup shows fewer columns.

On the demo: http://localhost:4400/home and http://localhost:4400/front-office/leads as the Owner, at 1440 and 390. Try Filters, and the empty "Unassigned leads" view.

Cost: US$0 (no model call, live AI off).

Card unchanged: no entry point, invariant, table or frozen test line of a module card changes.
Docs read: none (no new library API; lucide-react icons and the team's EmptyState are already used here).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsFbaskhzcDiyZYV1o
