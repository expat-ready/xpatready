# UX-IA-PER-SCREEN · what sits inside every staff and client screen (index, DESIGN stage)

Row UX-IA-PER-SCREEN · Item R1.80 (production look) · stage DESIGN, **no app code** · founder's ask typed 09:11 IST 17 Dec via desk 3 ("think very very deep about each tab, each screen … best practices of section, organizations, layout, tabs, sub tabs, collapsible, non-collapsible, card view, list view, search filter, column sort, everything, and everything has the data so that my investors can feel it … what people see and feel … make me success"). Tech lead: Lead 8. Read on main `5aebbcb22b`.

**Boundary with UI-SHELL-POLISH.** That lane (`screens/UI-SHELL-POLISH/`, branch `claude/hopeful-hawking-fgin9b`, not merged at 09:3x IST) owns the frame: side menu, header, page header (`PageScaffold`: crumbs, 24 px title, one purpose line, actions with the primary last), the card pattern (white, 1 px border, 12 px radius, 24 px padding), type scale and tokens. **This set designs only what goes inside the page body** and draws every mockup inside that frame, unchanged. Where this set needs something of the frame, it says so as a question, never a redesign.

**Binding sources read:** `EXPERIENCE.md` (§1-§7, BIC-01…20, UXL-01…14), `STANDARDS.md`, `design/TEAM-PATTERNS.md`, `design/production-look-patterns-2026-12.md` (N1-N6 tab rules), `design/best-in-class-m3-case-screens-2026-11-07.md`, `design/dd-product-experience-audit-2026-12-07.md`, DECISIONS P-993 (same tab; new tab only for outside sites, asked-for file previews, downloads), P-1019 (no visible "Sample" on film). P-1047, P-1051 (data is created through the screens like a real firm, never seeded) and P-1052 (the founder OKs every look) are **as the Lead's brief quotes them**: none of the three is in `DECISIONS.md` on main `5aebbcb22b` (it ends at P-1043), so they are cited from the brief.

## Files
| Area | File | Screens (each with items 1-8) |
|---|---|---|
| Home | `home.md` | Home |
| Tasks | `tasks.md` | Tasks (list), Task drawer |
| Sales | `sales.md` | Leads, Lead page, Prospects (board and list), Prospect page, Retainer page, Bookings, Booking page, Web form |
| Clients and cases | `clients-and-cases.md` | Clients, Client page, Cases, Case page (header + Overview, People, Documents, Forms, Review, Submission and fees, Steps, Notes), Unmatched email |
| Employers | `employers.md` | Employers, Employer page |
| Reports | `reports.md` | Reports |
| Complaints | `complaints.md` | Complaints, Complaint drawer |
| Settings | `settings.md` | Settings hub and its 20 pages (Firm profile, Offices, Branding, Terms, Advanced, Team, Licences, Security, Templates, Automatic messages, Connections, Web form's neighbours: Retainer templates, Booking types, Lead assignment, Import, Custom fields, Your data, Plan and billing, Trust) |
| My account | `my-account.md` | Profile, Licence, Availability, Video, Calendar, Email, Notifications, Help and support |
| The client link | `client-link.md` | Check it's you, Your questions (list), One part, Your documents, All done |
| Mockups | `design/mockups/screens.html` (one self-contained file; `?s=<screen>`), shot as `design/mockups/<screen>-1440.png` | every screen above |
| Before shots | `design/before/<page>-1440.png` | 40 pages + the client page + case tabs |
| Challenge | `challenge.md` | a fresh challenger's verdict on this set |

**Before shots:** the **local demo copy of the same build** (main `5aebbcb22b`; `product/tools/cloud-setup.sh`, `studio/start.sh`, then `studio/tools/demo-golden.sh`), not staging; signed in as the Sample firm's Owner through the local stand-in, recording mode on, Chromium 1440 × 900, viewport only. `demo-golden.sh` ended `FAIL` on this copy ("pipeline: values in 0 stages"): Leads, Prospects and Bookings are empty in the before shots, which is itself the audit's "empty data" finding. **Mockups:** low fidelity, drawn in the UI-SHELL-POLISH frame (its CSS copied, team tokens only), fictional firm **Maple & Harbour Immigration (Toronto)** and fictional people; shot by Playwright at 1440 × 900.

## 1. Rules that hold on every screen (the set's shared answers; each area file applies them and names only its own exceptions)
| # | Rule | Design-out of the 17 Dec staging audit | Source |
|---|---|---|---|
| G1 | **One frame everywhere.** Leads, Prospects, Bookings and Web form open inside the staff shell; the "Sales" menu and the Bookings frame go (UI-SHELL-POLISH §2.1). People to merge and Message many become actions on Leads; Retainer templates, Booking types and Lead assignment move into Settings › Sales. | "Leads, Prospects and Web form switch to a separate Sales menu and Bookings to a third" | EXPERIENCE §1 app shell; shell concept §2.1 |
| G2 | **Two content widths, by kind of page.** Staff pages: the page body fills the column to 1200 px (lists, boards, record pages, Settings with its hub menu). Client pages: one reading column of 640 px. Nothing else (Home's 768 px column and Cases' 1024 px column go). | "two content widths" (three, measured: 768, 1024, full) | production-look §4, §6 `--page-read-max` |
| G3 | **One empty state.** `EmptyState` only: a 40 px icon in a blue tint, a 16 px / 600 line saying *what will appear here*, one sentence saying *when or how*, the **first action** as a button (secondary in a card, primary when it is the page's only action). Two variants: **Nothing yet** (teaches) and **Nothing matches** ("No leads match these filters." + Clear filters). The dashed box and the bare grey sentence are retired. | "three different empty-state styles" (dashed box on Leads, card text on Home, bare text on Complaints) | TEAM-PATTERNS States; BIC-18 |
| G4 | **Section heading > card title > row text.** A page section heading is 18 px / 600 (card heading role); a field group inside a card 16 px / 600; rows 14 px. A section is never smaller than the cards it holds. | "section headings smaller than their cards (Automatic messages)" | shell §3 roles; BIC-19 |
| G5 | **No locator sentences.** A sentence that says where to go ("In Settings: …", "Change this in …") becomes a link with the target's own name ("Change timings"); the build checks the link's address exists. | "'In Settings: …' locator sentences that are wrong" | EXPERIENCE §2.1 |
| G6 | **One date format.** Lists and cards: `17 Dec` this year, `17 Dec 2025` another year; with a time: `17 Dec, 14:05`; due dates in words when near ("Today", "Tomorrow", "In 3 days", then the date), the full date and time in the tooltip; never `Dec 17, 2026`, never `2024-01-15`, never `mm/dd/yyyy` in a date field (the field shows `dd Mmm yyyy` and a calendar). One line per page foot: "Times in Toronto time." (the firm's office zone, from Offices). | "mixed date formats" (measured: `Dec 17, 2026` on Cases, `17 Dec 2026, 03:51` on Client page, `2024-01-15` in Documents, `mm/dd/yyyy` on Leads) | GOV.UK dates style; Stripe Dashboard |
| G7 | **Money.** `$2,500` in lists and cards, `$2,500.00` on invoices and receipts, "CAD" said once per page (page purpose line or table header "Amount (CAD)"); government fees always with their cited source (P-170). | — | AGENTS rule 4 |
| G8 | **Plain words.** No codes or jargon on the main path. Replacements used across the set: "released configuration" → "rules version" ("Release 7" only in a Details drawer); "dunning" → "payment reminders"; "rcic"/"RCIC" alone → "licensed consultant" (RCIC in the tooltip and on Licence pages, where it is the licence's real name); "Unmatched" → "Unmatched email"; "Engage" → "Start a prospect"; "Combination" (as a column) → "Application"; "Pipeline" → "Prospects" (one name for one thing: the menu says Prospects); "Two-step" column → "Two-step sign-in"; "Stand-in" never on screen. No "Sample" word anywhere on screen (P-1019, P-1047 as relayed); the flag stays in the data. | "jargon ('released configuration', 'dunning', 'rcic', 'Unmatched')" | EXPERIENCE §5; PRODUCT §4 |
| G9 | **One source per fact, said the same everywhere.** A status shown on two screens reads the same record: Security's policy line counts from Team's own column; Home's "Get your firm ready" reads the same checks as the page it links to. A contradiction found in review is a Must. | "2-step required for everyone while Team shows Off; Home says billing and hours unset while Billing is Active" | EXPERIENCE §2.7; BIC-19 |
| G10 | **The list pattern** (every list page): page header (title, purpose, actions) › one toolbar card: **saved-view tabs with counts** (segmented control, at most 5; "All" last) · search (placeholder names what it searches) · at most two primary filters as dropdown buttons · "More filters" (the rest, in a right panel) · active-filter chips with "Clear all" · columns menu · density switch (Comfortable 44 px / Compact 36 px, remembered) › the toolbar and the table share **one white surface** with no padding around the table and never a card inside it (the shell lane's Leads mockup; TEAM-PATTERNS "table never inside a card" read as: no extra card wrapper), header sticky, **every column sortable** except actions (arrow shows the sort; default sort named per screen), identifier first, status near the end, row actions last (kebab), **whole row clickable** → the record page **in the same tab** (Ctrl/Cmd-click left to the browser, N6) › checkbox column when the screen has bulk actions; a bulk bar replaces the toolbar while rows are selected ("3 selected · Assign · Message · Export · Clear") › footer: "1-25 of 138 leads" + page size 25/50/100 + pages. Filter, sort, view and page live in the address (shareable, Back works). Over 1,000 rows: server pages, never virtual scroll (keeps the row count and keyboard order honest). | "plain" lists | TEAM-PATTERNS List; Linear, Stripe, HubSpot |
| G11 | **The record page pattern:** crumbs › title (the person or thing, never a code alone) + status chip › one facts line (code, owner, opened date) › actions: the **one primary is the next step the status calls for**, the rest in "More" › **one row of tabs in the route** (`/cases/:id/forms`), Overview first, 1-2 words each, a count where it helps ("Documents 7/9") › tab body in cards; a right rail (320 px) only on Overview for "At a glance" facts. A deeper level is a section, a list or a drawer, never a second tab row (EXPERIENCE §2.2). | case-page tabs sit at y ≈ 880 today | EXPERIENCE §2.2, §3; TEAM-PATTERNS Detail; Clio matter page |
| G12 | **Edit in a right panel** (480-560 px) for anything with a field; a centred dialog only for a yes/no confirm (the browser's own `confirm` is retired). The page keeps its scroll, filters and selection. | — | EXPERIENCE §2.3; TEAM-PATTERNS Overlays |
| G13 | **Collapsible only where scanning beats reading.** Collapsible: long settings groups, timeline days older than 7 days, "Done" groups in task lists, the side rail's secondary facts. Never collapsible: a page's primary content, anything that holds the next action or a warning. Default state per screen in its file; state remembered per browser only for "Done" groups. | — | NN/g progressive disclosure; BIC-14 |
| G14 | **Same tab.** Every in-app page and record opens in the same tab (N1). New tab only for: outside sites (labelled "opens in new tab"), a file the person asked to preview on desktop (N4), a download. A look-up during a task opens a right panel (N2). | — | P-993 (1); production-look §1 |
| G15 | **Counts say what they count** ("4 leads not yet taken", never "4"); every number that needs context has a tooltip. | — | EXPERIENCE §2.7 |

## 2. The demo firm (one estate, every screen agrees with it)
**Maple & Harbour Immigration**, Toronto (head office) and Mississauga, Team plan, 6 people: Owner and licensed consultant (RCIC), second licensed consultant, two case officers, front office (intake), billing and finance. Fictional firm and people; the film says so once (P-1019). Immigration values (forms, government fees) come only from the product's own released rules with their citations (AGENTS rule 4); the firm's own professional fees are the firm's business values (not immigration values) and read as round, believable numbers.

**What an investor sees in December 2026** (each area file breaks this down per screen; all figures must agree):
| Thing | Count and mix |
|---|---|
| Leads this month | 38 (web form 21, referral 9, phone or walk-in 5, partner 3); 4 not taken, 6 working, 14 became prospects, 14 closed as not a fit |
| Prospects open | 17: Consultation booked 5 · Consultation held 4 · Retainer sent 4 · Retainer signed 4; value $58,400; won this month 6 ($24,900), lost 3 |
| Bookings | 26 this month: 19 held, 3 no-show, 4 still to come this week; 3 consultation types |
| Clients | 64 (58 people, 6 companies) |
| Cases open | 41: Express Entry 11, Spouse or partner 9, Work permit with an LMIA 8 (6 for employers), Study permit 7, Visitor visa 6; by stage: Gathering 12, Preparing 10, Ready for review 6, Submitted 9, Decision 4; 3 at risk (deadline within 14 days and not ready) |
| Cases closed this year | 23 (approved 20, refused 2, withdrawn 1) |
| Tasks | 9 for the Owner (2 overdue, 3 due today), 2 unassigned |
| Employers | 4 companies, 11 worker cases |
| Complaints this year | 2: one closed (12 days), one open and acknowledged |
| Money this month | billed $47,850, collected $39,200, 5 invoices overdue ($6,450) |
| Unmatched email | 3 waiting to be filed |

**How it is made (P-1051, as relayed: "created through the screens like a real firm, never seeded").** One walk, in this order, by the desk signed in as each role on staging, **spread over at least 10 working days before the showing** so dates, "2 days ago" and timelines look like a real month (everything created in one sitting shows one timestamp: measured on the local copy, every timeline line reads "17 Dec 2026, 03:51"):
1. **Day 1, set-up (Owner):** sign up as the firm (`/sign-up`) › Home › Get your firm ready: Firm profile, Offices (Toronto, Mississauga), Branding (logo, colour), Team (invite 5), Licences, Security (two-step on), Plan and billing (plan, address, GST/HST number), Availability, Web form on, Retainer template, Booking types (3), Automatic messages.
2. **Day 1, history (Owner):** Settings › Import: the firm's existing clients and open matters from a spreadsheet, as a firm switching software does (48 clients, 23 closed and 25 open matters, with their real opened dates). **Question for the tech lead (Q1):** does Import count as "through the screens" under P-1051? Recommended: yes (it is a screen every switching firm uses, and the only honest way to have last year's history); otherwise every client of the year is walked lead → won, about 4 hours of clicks.
3. **Days 2-10, the month (each role, a slice a day):** enquiries arrive through the public web form and Add a lead; front office takes, books and holds consultations; prospects get conflict and identity checks and retainers; won prospects become clients and cases; case officers request and receive documents, prepare forms, licensed consultants review, submissions are recorded; invoices and payments; two complaints; tasks. Each area file's item 6 lists its share of this walk as numbered steps.
4. **Day 10:** Reports read back the month; the desk checks every count in the table above on its screen.

## 3. Priority: what the investor sees first
| # | Screen | Why first | Film 1 scene |
|---|---|---|---|
| 1 | Home | first screen after sign-in; sets "this is a busy, real firm" | 2 |
| 2 | Prospects board, then Leads | the money and the growth story | 3 |
| 3 | Prospect page and Retainer page | conflict check, identity check, signed retainer | 3-5 |
| 4 | Client page | one client, everything about them in one place | 6 |
| 5 | Case page (Overview, People, Forms, Review, Submission and fees) | the core product | 6-10 |
| 6 | The client link | "the family answers once, on their phone" | 7 |
| 7 | Reports | the firm's month in numbers | — |
| 8 | Settings › Plan and billing, Team, Security | "a firm pays for this", trust | 11 |
| 9 | Cases, Clients, Tasks, Bookings, Employers, Complaints | depth on request | — |
| 10 | Other Settings pages, My account | completeness | — |

## 4. Build PRs, by area (Film 1 screens first; each PR names its kind)
Kinds: **style or copy only** (classes, words, existing components; no new read, no rule) → fast lane; **logic** (a new read, a rule, routing, state) → full lane with breaker. Every PR waits on UI-SHELL-POLISH's UI-1 (tokens + `PageScaffold`) and carries design/before/after shots at 1440 and 390 for its screens. "Data" rows are the desk's walk, not code.

| PR | Area | Screens | Kind | Done when |
|---|---|---|---|---|
| IA-0 | Shared pieces | `EmptyState` variants, `DateText` (G6), `Money`, list toolbar (`ListToolbar`: views, search, 2 filters, More filters, chips, density), sortable header, pager, bulk bar | logic (new shared components) | each piece has a unit check and an axe check; `grep` finds no dashed empty box and no `toLocaleDateString` outside `DateText` in the screens IA-1…IA-9 touch |
| IA-1 | Home | Home | style + logic (three counts are new reads: shell Q1) | matches `design/mockups/home-1440.png`; counts equal the list pages they link to (check) |
| IA-2 | Sales | Prospects board/list, Prospect page, Retainer page, Leads, Lead page | logic (one shell, views with counts, board totals, bulk) | the four Sales screens in the staff shell; board shows count and value per stage; Leads views with counts; Film 1 scenes 3-5 walk passes |
| IA-3 | Case page | header + 8 tabs | logic (tabs in the route, next-step primary) + style (cards) | tabs above the fold at 1440 × 900; `/cases/:id/forms` deep link; Film 1 scenes 6-10 walk passes |
| IA-4 | The client link | 5 client screens | style or copy only | 640 px column; 44 px targets at 390; axe clean |
| IA-5 | Clients, Cases, Client page | 3 | logic (list pattern, saved views, client tabs) | G10 on both lists; Client page tabs; counts agree with Cases |
| IA-6 | Reports | Reports | logic (trend charts, date range, compare) | every tile reads a number on the demo firm; no "No data" tile when the month has records |
| IA-7 | Settings › Billing, Team, Security | 3 | style + logic (G9 contradiction fix) | Security's line and Team's column read one source; Billing as the shell's UI-7 plus G6 |
| IA-8 | Tasks, Bookings, Employers, Complaints, Unmatched email | 5 | style + logic (list pattern) | G10 on each; one empty state |
| IA-9 | Remaining Settings and My account pages | 25 | style or copy only (mostly G3-G8) | one empty state; no locator sentence; section headings ≥ card titles |
| IA-C | Copy batch across all areas | every "Words" table | copy only | the words tables' strings in place; `grep` for the retired words returns 0 |
| IA-D | The demo firm (data, not code) | §2 walk | desk walk (no PR) | every count in §2's table seen on its screen on staging |

Order: IA-0 → IA-1 → IA-2 → IA-3 → IA-4 (Film 1) → IA-5 → IA-6 → IA-7 → IA-8 → IA-9; IA-C in parallel from now; IA-D starts the day the set-up screens (Settings) look final, so the walk is filmed once.

## 5. Questions for the tech lead (recommendation first)
* **Q1 (P-1051):** Settings › Import as the path for last year's clients and matters. **Recommended: yes** (above).
* **Q2:** "Pipeline" and "Prospects" name one thing; the menu says Prospects, the page says Pipeline. **Recommended: Prospects everywhere**, with Board and List as its two views.
* **Q3:** Reports' trend charts need new reads (by week, by month). **Recommended: in IA-6**, charts drawn with the existing chart-free bars (no new library; STANDARDS §1 gate not needed) or the gate for a chart package as a separate row.
* **Q4:** which combinations are released on **staging** (the local copy offers Express Entry, Outside Canada study permit, Spouse or partner, Visitor visa, LMIA inside Canada). **Recommended:** release the same five on staging before the walk, so the case mix in §2 is possible.
* **Q5:** how early the walk starts. **Recommended: about 6 weeks before the showing, a slice a day**, so Reports can compare December with November and sparklines have weeks; with only 10 working days, Reports says "No November records to compare" on leads and money (`reports.md` item 6).

## 6. Founder's look (P-1052, as relayed)
The desk shows the founder `design/mockups/<screen>-1440.png` per screen in the order of §3; the founder OKs or changes each one. A change goes back into that screen's file as a dated line under its item 2 before any IA PR starts.
