# UX-IA-PER-SCREEN · what sits inside every staff and client screen (index, DESIGN stage)

Row UX-IA-PER-SCREEN · Item R1.80 (production look) · stage DESIGN, **no app code** · founder's ask typed 09:11 IST 17 Dec via desk 3 ("think very very deep about each tab, each screen … best practices of section, organizations, layout, tabs, sub tabs, collapsible, non-collapsible, card view, list view, search filter, column sort, everything, and everything has the data so that my investors can feel it … what people see and feel … make me success"). Tech lead: Lead 8. Read on main `5aebbcb22b`.

**Boundary with UI-SHELL-POLISH.** That lane (`screens/UI-SHELL-POLISH/`, branch `claude/hopeful-hawking-fgin9b`, not merged at 09:3x IST) owns the frame: side menu, header, page header (`PageScaffold`: crumbs, 24 px title, one purpose line, actions with the primary last), the card pattern (white, 1 px border, 12 px radius, 24 px padding), type scale and tokens. **This set designs only what goes inside the page body** and draws every mockup inside that frame, unchanged. Where this set needs something of the frame, it says so as a question, never a redesign.

**Binding sources read:** `EXPERIENCE.md` (§1-§7, BIC-01…20, UXL-01…14), `STANDARDS.md`, `design/TEAM-PATTERNS.md`, `design/production-look-patterns-2026-12.md` (N1-N6 tab rules), `design/best-in-class-m3-case-screens-2026-11-07.md`, `design/dd-product-experience-audit-2026-12-07.md`, DECISIONS P-993 (same tab; new tab only for outside sites, asked-for file previews, downloads), P-1019 (no visible "Sample" on film). P-1047, P-1051 (data is created through the screens like a real firm, never seeded) and P-1052 (the founder OKs every look) are **as the Lead's brief quotes them**: none of the three is in `DECISIONS.md` on main `5aebbcb22b` (it ends at P-1043), so they are cited from the brief.

## Files
| Area | File | Screens (each with items 1-8) |
|---|---|---|
| Home | `home.md` | Home |
| Tasks | `tasks.md` | Tasks (list), Task drawer |
| Sales | `sales.md` | Leads, Lead page, Prospects (board and list), Prospect page, Retainer page, Bookings, Booking page, Web form; the public enquiry form, the retainer signing page, the public booking page |
| Money | `money.md` | Invoices, Invoice page, Payments, Trust account, Getting paid (designed in `settings.md`), the client's pay page |
| Clients and cases | `clients-and-cases.md` | Clients, Client page, Cases, Case page (header + Overview, People, Documents, Forms, Review, Submission and fees, Steps, Notes), Unmatched emails |
| Employers | `employers.md` | Employers, Employer page |
| Reports | `reports.md` | Reports |
| Complaints | `complaints.md` | Complaints, Complaint drawer |
| Settings | `settings.md` | Settings hub and its 20 pages (Firm profile, Offices, Branding, Terms, Advanced, Team, Licences, Security, Templates, Automatic messages, Connections, Web form's neighbours: Retainer templates, Booking types, Lead assignment, Import, Custom fields, Your data, Plan and billing, Getting paid, Data protection) |
| My account | `my-account.md` | Profile, Licence, Availability, Video, Calendar, Email, Notifications, Help and support |
| The client link | `client-link.md` | Check it's you, Your questions (list), One part, Your documents, All done |
| Mockups | `design/mockups/screens.html` (one self-contained file; `?s=<screen>`), shot as `design/mockups/<screen>-1440.png` | every screen above, plus 12 dialogs (`dialog-<name>`) and 2 messages (`message-<name>`) for the Film 1 and tour screens; 83 in all; `design/castcheck.cjs` checks the cast across them |
| Before shots | `design/before/<page>-1440.png` | 44 pages (incl. 4 Money pages, shot after the challenge) + the client page + case tabs |
| Challenge | `challenge.md` | a fresh challenger's verdict on this set |
| Look and dialogs | `look-and-dialogs.md` | the founder's addenda 3-6 per Film 1 and tour screen: shade and highlight, every dialog, panel, menu and message, tabs and scroll-spy |
| Faults | `faults.md` | faults seen (addendum 7, P-1061), proposed qa rows and the PR that fixes each |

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
| G8 | **Plain words.** No codes or jargon on the main path. Replacements used across the set: "released configuration" → "rules version" ("Release 7" only in a Details drawer); "dunning" → "payment reminders"; "rcic"/"RCIC" alone → "licensed consultant" (RCIC in the tooltip and on Licence pages, where it is the licence's real name); "Unmatched" → "Unmatched emails"; "Engage" → "Start a prospect"; "Combination" (as a column) → "Application"; "Pipeline" → "Prospects" (one name for one thing: the menu says Prospects); "Two-step" column → "Two-step sign-in"; "Stand-in" never on screen. No "Sample" word anywhere on screen (P-1019, P-1047 as relayed); the flag stays in the data. | "jargon ('released configuration', 'dunning', 'rcic', 'Unmatched')" | EXPERIENCE §5; PRODUCT §4 |
| G9 | **One source per fact, said the same everywhere.** A status shown on two screens reads the same record: Security's policy line counts from Team's own column; Home's "Get your firm ready" reads the same checks as the page it links to. A contradiction found in review is a Must. | "2-step required for everyone while Team shows Off; Home says billing and hours unset while Billing is Active" | EXPERIENCE §2.7; BIC-19 |
| G10 | **The list pattern** (every list page): page header (title, purpose, actions) › one toolbar card: **the firm's default views with counts** (segmented control, at most 5; "All" last) · the **Views ▾** menu the app already has (AG-2-23: Save current filters as a view…, Your views, Shared with the firm; rename, share, delete) for each person's own and shared views (challenge 8) · search (placeholder names what it searches) · at most two primary filters as dropdown buttons · "More filters" (the rest, in a right panel) · active-filter chips with "Clear all" · one **View** menu holding columns and density (Comfortable 44 px / Compact 36 px, remembered), so the toolbar stays **one row at 1440** › the toolbar and the table share **one white surface** with no padding around the table and never a card inside it (the shell lane's Leads mockup; TEAM-PATTERNS "table never inside a card" read as: no extra card wrapper), header sticky, **every column sortable** except actions (arrow shows the sort; default sort named per screen), identifier first, status near the end, row actions last (kebab), **whole row clickable** → the record page **in the same tab** (Ctrl/Cmd-click left to the browser, N6) › checkbox column when the screen has bulk actions; a bulk bar replaces the toolbar while rows are selected ("3 selected · Assign · Message · Export · Clear") › footer: "1-25 of 138 leads" + page size 25/50/100 + pages. Filter, sort, view and page live in the address (shareable, Back works). Over 1,000 rows: server pages, never virtual scroll (keeps the row count and keyboard order honest). | "plain" lists | TEAM-PATTERNS List; Linear, Stripe, HubSpot |
| G11 | **(Amended in §7 by P-1060.)** **The record page pattern:** crumbs › title (the person or thing, never a code alone) + status chip › one facts line (code, owner, opened date) › actions: the **one primary is the next step the status calls for**, the rest in "More" › **one row of tabs in the route** (`/cases/:id/forms`), Overview first, 1-2 words each, a count where it helps ("Documents 7/9") › tab body in cards; a right rail (320 px) only on Overview for "At a glance" facts. A deeper level is a section, a list or a drawer, never a second tab row (EXPERIENCE §2.2). | case-page tabs sit at y ≈ 880 today | EXPERIENCE §2.2, §3; TEAM-PATTERNS Detail; Clio matter page |
| G12 | **(Amended in §7 by the dialog addendum.)** **Edit in a right panel** (480-560 px) for anything with a field; a centred dialog only for a yes/no confirm (the browser's own `confirm` is retired). The page keeps its scroll, filters and selection. | — | EXPERIENCE §2.3; TEAM-PATTERNS Overlays |
| G13 | **Collapsible only where scanning beats reading.** Collapsible: long settings groups, timeline days older than 7 days, "Done" groups in task lists, the side rail's secondary facts. Never collapsible: a page's primary content, anything that holds the next action or a warning. Default state per screen in its file; state remembered per browser only for "Done" groups. | — | NN/g progressive disclosure; BIC-14 |
| G14 | **Same tab.** Every in-app page and record opens in the same tab (N1). New tab only for: outside sites (labelled "opens in new tab"), a file the person asked to preview on desktop (N4), a download. A look-up during a task opens a right panel (N2). | — | P-993 (1); production-look §1 |
| G15 | **Counts say what they count** ("4 leads not yet taken", never "4"); every number that needs context has a tooltip. | — | EXPERIENCE §2.7 |

## 2. The demo firm (one estate, every screen agrees with it)
**Maple & Harbour Immigration**, Toronto (head office) and Mississauga, on the "up to 10 users" plan (CAD 449 a month, P-1044), 6 people: Owner and licensed consultant (RCIC), second licensed consultant, two case officers, front office (intake), billing and finance. Fictional firm and people; the film says so once (P-1019). Immigration values (forms, government fees) come only from the product's own released rules with their citations (AGENTS rule 4); the firm's own professional fees are the firm's business values (not immigration values) and read as round, believable numbers.

**Names (challenge 10).** Every person and company here is invented for the film, which says so once (P-1019). Before the founder's look the desk searches each full name and the firm name on the College's public register of licensed consultants and the Ontario business registry and records the date and result in this file; a match is renamed. Licence numbers are never a real-format number: they read **R000000** (an unissued placeholder) and are masked to "R0••••0" on screen. Staff are named only by role in the records (AGENTS rule 5); the mockups need names because a list of roles is not a firm. **Question for the tech lead (Q6):** do these invented names in design files fall under P-1019, or does AGENTS rule 5 need a ruling?

**The day the investor looks** is written here as **Thu 17 Dec 2026** ("today" in every mockup). The walk runs on the **12 working days before it, 1-16 Dec** (Q5 asks whether to start 6 weeks earlier instead).

**The funnel (one source: every area file and mockup takes its numbers from here, challenge 2).**
| Step | Count | Where it shows |
|---|---|---|
| Leads arrived, 1-17 Dec | **38** (web form 21, referral 9, phone or walk-in 5, partner 3) | Leads (Closed view counts the 28 closed) |
| … still open | **10**: 4 not taken, 6 being worked (2 going cold) | Leads "All open 10"; Home "Leads not yet taken 4" |
| … became prospects | **20** (all leads that booked a paid consultation) | Leads Closed › "Now a prospect 20" |
| … closed, not a fit | **8** | Leads Closed › "Not a fit 8" |
| Prospects | **20** = 13 open + 6 won + 1 lost | Prospects board footer |
| … open by stage (the firm's own stage names, set in Settings) | Consultation booked 5 ($15,100) · Consultation held 4 ($11,600) · Retainer sent 4 ($14,000); **open value $40,700** | Prospects board |
| Retainers sent | **10** = 6 signed + 4 waiting (the lost prospect never got one) | Retainer pages |
| Won = **retainer signed** (one event: signing makes the client and opens the case, challenge 7) | **6, $20,200** | Board's Won column; Reports Sales |
| Bookings, 1-17 Dec | **26**: 19 held, 2 no-show, 5 still to come (3 today, 2 Friday); 12 of them made by leads themselves through the booking link in the first reply (they attach to the lead, no new lead) | Bookings; Home "Bookings this week 11 · 3 today" |
| Clients | **56** (52 people, 4 companies) = 48 imported (46 people, 2 companies) + 6 won + 2 new employers | Clients "All 56 · Companies 4" |
| … with an open case | **34** | Clients "With open cases 34" |
| Cases open | **41** = 30 imported open matters (24 for people, 6 worker cases of the 2 imported employers) + 6 from won prospects + 5 new worker cases (2 new employers) | Cases "All open 41" |
| … by application | Express Entry 10 · Spouse or partner 9 · Work permit with an LMIA, inside Canada 11 (all employer cases) · Study permit 6 · Visitor visa 5 | Cases filter, Reports Cases |
| … by stage | Gathering 12 · Preparing 10 · Ready for review 6 · Submitted 9 · Decision 4; **at risk 3** (deadline within 14 days and not ready) | Cases, Home "Cases at risk 3" |
| Cases opened 1-17 Dec | **11** (6 won + 5 worker cases) | Reports "Cases opened 11" |
| Cases closed this year | **23** (approved 20, refused 2, withdrawn 1): imported, then each decision recorded on its case (Import starts a decided matter at Submitted, see step 2) | Cases Closed view |
| Employers | **4** companies, **11** worker cases (Northline Software 3, Harbourview Construction 3, Lakeshore Foods 3, Bayview Clinics 2) | Employers |
| Tasks | Owner's own **9** (2 overdue, 3 due today); 2 unassigned; 31 open in the firm | Tasks "Mine 9"; Home "See all 9 in Tasks" |
| Money, 1-17 Dec | billed **$47,850**, collected **$39,200**, **5** overdue **$6,450** (oldest 9 days: invoices date from 1 Dec, 7-day terms; retainer instalments are due on the retainer's own schedule, e.g. Priya Raman's INV-0021 due 24 Dec), $2,200 sent and not yet due | Money › Invoices; Home; Reports Money |
| Complaints this year | **2**: one closed in 12 days, one open and acknowledged (both raised in the walk) | Complaints |
| Unmatched emails | **3** waiting to be filed | Unmatched emails |
| Team | Owner + 5 active, 1 deactivated (6 invited over the walk) | Settings › Team |

**The cast (one state per name; a name appears only where its state allows, challenge 1).** Client codes and case numbers follow the order things were opened (CL-00049 on 1 Dec … CL-00056 on 15 Dec; C-2026-00041 … -00052); invoices are numbered from INV-0001 on 1 Dec. Staff: Hannah Clarke (Owner, licensed consultant), Lucía Torres (licensed consultant), Arjun Mehta and Daniel Osei (case officers), Wei Chen (front office), Grace Mensah (billing).
| Name | Is | State on 17 Dec |
|---|---|---|
| Mateo Silva | lead, Express Entry, web form | Not taken, arrived today 08:42 |
| Yusuf Demir | lead, Spouse or partner, referral | Not taken, arrived yesterday |
| Hana Sato | lead, Study permit, web form | Not taken, 15 Dec |
| Kwame Boateng | lead, work permit, phone | Not taken, 15 Dec |
| Lucas Moreau | lead, Express Entry, web form | Wei Chen's; free 15-minute call today 15:00 |
| Grace Adeyemi | lead, Visitor visa, partner | Wei Chen's; contacted 14 Dec; call back today |
| Ravi Iyer | lead, Study permit, web form | Wei Chen's; going cold (last contact 10 Dec) |
| Elena Petrova | lead, citizenship (not offered yet: answered "we'll tell you when we do") | Hannah Clarke's; going cold |
| Amira Haddad | prospect, Spouse or partner, $4,200 | Consultation booked, today 09:30 (Hannah Clarke) |
| Jonas Weber | prospect, Study permit, $2,400 | Consultation booked, Fri 18 Dec 15:00 |
| Omar Khalil | prospect, Express Entry, $3,500 | Consultation booked, Fri 18 Dec 11:00 |
| Fatima Noor | prospect, Visitor visa, $1,500 | Consultation booked, Mon 21 Dec 10:00 |
| Sara Haile | prospect, Express Entry, $3,500 | Consultation booked, Tue 22 Dec 14:00 |
| Diego Alvarez · Leila Rahimi · Tobias Lang (stuck, 16 days) · Mei Watanabe | prospects | Consultation held (EE $3,500 · Spouse $4,200 · Study $2,400 · Visitor $1,500) |
| Okafor family (3 people: Adaeze, the parent, and Chidi and Nkem, the children) | prospect, Study permit, $4,800 | Retainer sent 12 Dec, viewed yesterday |
| Ivan Kovac · Carmen Ruiz (15 days, stuck) · Hugo Martin | prospects | Retainer sent (EE $3,500 · Spouse $4,200 · Visitor $1,500, not viewed yet) |
| Priya Raman (Raman family: Priya, spouse Kiran, children Anika 9 and Dev 6) | won 1 Dec ($4,400) → client CL-00049, case C-2026-00041 Visitor visa, opened 2 Dec | 3 of 4 filings submitted, the 4th (Kiran) Ready for review, deadline Fri 18 Dec; $1,250 invoice sent 10 Dec, due 24 Dec |
| Wei Ling Tan | won 3 Dec ($4,200) → CL-00050, C-2026-00043 Spouse or partner, outside Canada | Preparing 68%, deadline 8 Jan |
| Kofi Asante · Ana Costa · Liam Byrne · Zara Ahmed | won 7, 9, 11, 15 Dec (Study $2,400 · EE $3,500 · Visitor $1,500 · Spouse $4,200) → CL-00051, -53, -55, -56 · C-2026-00044, -48, -51, -52 | Gathering |
| Chen family (3) | imported client CL-00012, Express Entry C-2026-00031 | Submitted (imported with its submission date) |
| Nadia Kaur | imported client CL-00027, Express Entry C-2026-00022 | Ready for review, prepared by Daniel Osei (Home's second review) |
| Rohan Patel | imported client CL-00038, Spouse or partner, inside Canada, C-2026-00038 | Gathering 40%, police certificate overdue, deadline 29 Dec (at risk) |
| Sofia Lindqvist | imported client CL-00031, Study permit C-2026-00019 | Decision recorded 11 Dec (approved) |
| Harbourview Construction, Lakeshore Foods | imported employers CL-00047, CL-00048 | 3 worker cases each, one at Decision (M. Ortiz) |
| Northline Software, Bayview Clinics | new employers (walk, E1) CL-00052 (8 Dec), CL-00054 (10 Dec) | 3 and 2 worker cases, C-2026-00045-47 (8 Dec) and C-2026-00049-50 (10 Dec); Northline · J. Park at Gathering, job offer letter missing, deadline 22 Dec (at risk) |

**Walk order (tech lead, Lead 8, 11:29 and 11:34 IST 17 Dec):** Q10 is decided (yes, the tour list in §4). **Q5, the showing date, is the founder's: Desk 4 is asking him.** Until he answers, the walk works to this set's recommendation, **the 12 working days before the showing**, and covers the "Before the film" screens (§4) in this order:
1. **The Film 1 cast first:** day-1 set-up and Import (steps 1-2); the Raman family from lead to signed retainer to the case at "3 of 4 filings submitted" (Sales S7-S11, Clients C4-C16); the Okafor family at Retainer sent; the 13 open prospects and 6 won on the board; Home's tasks and bookings.
2. **Then the tours:** the remaining leads, the bookings, the other won clients' cases and the 2 new employers' 5 worker cases (Cases and Clients count them), and invoices and payments up to the Money figures.
3. **Waits until after the film:** complaints, unmatched emails, Reports' read-back, Tasks beyond Home's 9, My account.

**If the founder sets a showing less than 12 working days away:** the counts can still reach the §2 funnel, but the dates bunch into the days that are left. Ages, "days in stage", "Stuck" and "arrived since Monday" then read younger than in the mockups, and an overdue invoice exists only if it is created with its due date already past. Say this to the founder before the look.

**How it is made (P-1051, as relayed: "created through the screens like a real firm, never seeded").** One walk, in this order, by the desk signed in as each role on staging, **spread over the 12 working days before the showing** so dates, "2 days ago" and timelines look like a real month (everything created in one sitting shows one timestamp: measured on the local copy, every timeline line reads "17 Dec 2026, 03:51"). The walk needs only the set-up screens to work, which they do today; it does **not** wait for any IA PR or look. The **film** waits for the looks (challenge 11).
1. **Day 1, set-up (Owner, about 2 h):** sign up as the firm (`/sign-up`) › Home › Get your firm ready: Firm profile, Offices (Toronto, Mississauga), Branding (logo, colour), Team (invite 5; a 6th later, then deactivated), Licences, Security (two-step on), Plan and billing (the "up to 10 users" plan, CAD 449 a month, P-1044: it allows corporate cases, P-1040's condition; address, GST/HST number), Getting paid (the payment provider's test account), Availability, Web form on, Retainer template, Booking types (3), Automatic messages.
2. **Day 1, history (Owner, about 1 h plus 1 h of decisions):** Settings › Import: 48 clients (46 people, 2 employers) and 53 matters from a spreadsheet, as a firm switching software does. **What Import carries (checked on the app, `api/src/case-import-target.ts`):** a matter starts at the first stage, or at **Submitted** when the row has a submission date; a status such as "approved" only warns, so the 23 closed matters arrive at Submitted and the desk records each decision on its case (2 minutes each), and the 30 open ones arrive at the first stage or at Submitted. **Question for the tech lead (Q1):** does Import count as "through the screens" under P-1051? Recommended: yes.
3. **Days 2-12, the month (each role, about 2 h a day, 22 h in all):** front office: 38 leads (web form and Add a lead), 26 bookings, 20 prospects with checks (≈ 6 h); licensed consultants: 10 retainers, 6 signed as the clients on the signing page (≈ 3 h); case officers: 11 new cases plus the imported open ones moved to the stage mix by doing the work (document requests answered as the client on the client link, forms, reviews, submissions; ≈ 10 h, the largest block); billing: invoices and payments, 5 left unpaid (≈ 2 h); Owner: 2 complaints, tasks (≈ 1 h). Each area file's item 6 lists its share as numbered steps.
4. **Day 12:** Reports read back the month; the desk checks every row of the funnel above on its screen, and recomputes the sums.

## 3. Priority: what the investor sees first
| # | Screen | Why first | Film 1 scene |
|---|---|---|---|
| 1 | Home | first screen after sign-in; sets "this is a busy, real firm" | 2 |
| 2 | Prospects board, then Leads | the money and the growth story | 3 |
| 3 | Prospect page, Retainer page, the signing page | conflict check, identity check, signed retainer | 3-5 |
| 4 | Client page | one client, everything about them in one place | 6 |
| 5 | Case page (Overview, People, Forms, Review, Submission and fees) | the core product | 6-10 |
| 6 | The client link | "the family answers once, on their phone" | 7 |
| 7 | Reports, then Money › Invoices | the firm's month in numbers; where Home's "Invoices overdue" leads | — |
| 8 | Settings › Plan and billing, Team, Security | "a firm pays for this", trust | 11 |
| 9 | Cases, Clients, Tasks, Bookings, Employers, Complaints, Payments, Trust account | depth on request | — |
| 10 | Other Settings pages, My account, the public form and booking page, the pay page | completeness | — |

## 4. Build PRs, by area (Film 1 screens first; each PR names its kind)
Kinds: **style or copy only** (classes, words, existing components; no new read, no rule, no new state) → fast lane; **logic** (a new read, a rule, routing, state, a new status) → full lane with breaker. A PR that has both is split into its two parts, or marked logic (challenge 6). Every PR waits on UI-SHELL-POLISH's UI-1 (tokens + `PageScaffold`) and carries before/after shots at 1440 and 390 for its screens. **Each screen's own words ship in that screen's PR**; the copy batch only covers screens no other PR touches. What the shell lane already builds is named as a dependency, never repeated here.

| PR | Area | Screens | Kind | Depends on | Done when |
|---|---|---|---|---|---|
| IA-0a | Shared: empty state, dates, money | `EmptyState` variants, `DateText` (G6), `Money` (G7) | logic (new shared components) | UI-1 | unit + axe checks; `grep` finds no dashed empty box and no `toLocaleDateString` outside `DateText` in the screens it touches |
| IA-0b | Shared: list toolbar and address state | `ListToolbar` (views with counts, Views ▾ menu kept, search, 2 filters, More filters, chips, View menu), filter/sort/page in the address | logic | IA-0a | Back restores a list; toolbar one row at 1440 |
| IA-0c | Shared: table parts | sortable header, pager (25/50/100), bulk bar | logic | IA-0b | every column sorts; keyboard order checked |
| IA-1 | Home | Home | logic (three counts are new reads: shell Q1; collapse rule) | IA-0a | matches `design/mockups/home-1440.png`; each count equals the list it opens (check) |
| IA-2 | Sales | Prospects board/list (Won column, firm's stages, totals), Prospect page, Retainer page, Leads, Lead page | logic (views with counts, board totals, bulk) | the shell lane's "Leads in the one shell" PR (it moves Sales into the staff frame); IA-0c | board shows count and value per stage and Won; Film 1 scenes 3-5 walk passes |
| IA-2b | Signing page | `/sign/:token` | style or copy only (IR-7 Part A already built the data) | IR-7 Part A | 640 px column; 44 px targets at 390; axe clean |
| IA-3 | Client page | Client page (tabs in the route, Balance card, one primary) | logic (tabs in the route) | IA-0a | tabs above the fold at 1440; `/clients/:id/money` deep link; challenge 12: ships right after IA-2 |
| IA-3b | Case page, inside the tabs | the 8 tabs' content (Documents grouped by person, Forms as rows + panel, family-case stage rule) | logic (stage rule, panels) | the shell lane's UI-6 (header, tabs in the route, next-step primary); IA-0a | Film 1 scenes 6-10 walk passes |
| IA-4a | The client link, copy and style | 5 client screens: words, 640 px column, targets | style or copy only | — | axe clean at 390 |
| IA-4b | The client link, logic | new statuses ("Waits for the firm", "Please send again" with a reason), 5 questions a page, camera upload, offline bar | logic | IA-4a | breaker pass on a phone size |
| IA-5 | Clients, Cases | the two lists | logic (list pattern, views) | IA-0c | G10 on both; counts agree with Client and Case pages |
| IA-6 | Reports | Reports | logic (date range, by-day/by-week bars, compare only with records) | IA-0a; Q3 | every tile reads a number on the demo firm; no comparison without earlier records |
| IA-6b | Money | Invoices, Invoice page, Payments, Trust account, pay page; Money as tabs in the one frame | logic (trust question moves to Getting paid; tabs; hidden tab when no trust account) | IA-0c; shell answer to Q7 | no fourth frame; Home's overdue count equals Overdue view |
| IA-7 | Settings › Billing, Getting paid, Team, Security | 4 | logic (G9: Security's line reads Team's column) | the shell lane's UI-7 (Plan and billing) | one source for two-step; Billing as UI-7 plus G6 |
| IA-8 | Tasks, Bookings, Employers, Complaints, Unmatched emails | 5 | logic (list pattern) | IA-0c | G10 on each; one empty state |
| IA-9a | Remaining Settings and My account, copy and style | 25 pages: G3-G8 only | style or copy only | IA-0a | one empty state; no locator sentence; section headings ≥ card titles |
| IA-9b | Remaining Settings and My account, logic | hub status lines (each from its page's read), Branding live preview, "Copy Monday to all weekdays", notifications "Daily summary" column, country-first time-zone picker | logic | IA-9a | each status line equals its page (check) |
| IA-10 | Public pages | public enquiry form, public booking page | style or copy only | IA-0a | 44 px targets at 390 |
| IA-C | Copy for screens no PR above touches | the rest of the words tables | copy only | after IA-9a | `grep` for the retired words returns 0 |
| IA-D | The demo firm (data, not code) | §2 walk | desk walk (no PR) | the set-up screens work (they do now) | every row of the §2 funnel seen on its screen on staging |

**Focus until Film 1 (founder's decision relayed by the tech lead, Lead 8, 17 Dec 10:59 IST): only the Film 1 screens and the tour screens are built before the film; everything else waits until after it.** The tour screens are read from the six tours walked in `qa/reports/demo-ready-2026-12-17.md` (Home, Leads, Prospects, Bookings, Clients, Cases, Settings, Money); the tours' public pages and the set-up Studio are not in this set. **Question for the tech lead (Q10): is that the right tour list?**
| Before the film | Screens | PRs |
|---|---|---|
| **Yes: Film 1** | Home; Prospects; Prospect page; Retainer page; the signing page; Client page; Case page (Overview, People, Documents, Forms, Review, Submission and fees); the client link (copy and style); Settings › Plan and billing, Team, Security, Data protection | IA-0a, IA-1, IA-2, IA-2b, IA-3, IA-3b, IA-4a, IA-7 |
| **Yes: tours** | Leads and Lead page; Bookings and Booking panel; Clients; Cases; Settings hub; Money › Invoices, Payments, Trust account | IA-0b, IA-0c (only the parts these lists use), IA-5, IA-6b, and IA-2's Leads part |
| **After the film** | Tasks, Employers, Reports, Complaints, Unmatched emails, remaining Settings pages, My account, the public form and booking page, the pay page, Getting paid, the client link's new logic | IA-4b, IA-6, IA-8, IA-9a, IA-9b, IA-10, IA-C |

The founder's look (§6) follows the same cut: Film 1 and tour screens first; the rest waits. The demo walk (IA-D) still makes the whole §2 funnel, because Home and the tour lists count it.

Order: IA-0a → IA-1 → IA-0b → IA-0c → IA-2 → IA-2b → IA-3 → IA-3b → IA-4a → IA-4b (Film 1) → IA-5 → IA-6 → IA-6b → IA-7 → IA-8 → IA-9a → IA-9b → IA-10 → IA-C. **IA-D (the walk) starts now**, independent of every PR; the **film** is shot after the looks of IA-1…IA-4b land (challenge 11).

**Frame points this set must not decide (questions to UI-SHELL-POLISH, challenge 15):** G2's two widths (1200 px staff, 640 px client) and G11's header content are proposals to the shell lane, not decisions here; the Settings hub menu width is the shell's Q2; the stat-card number uses the shell's checked size list (24 px drawn); menu groups follow the shell's default open/closed state (Reports and Corporate closed).

## 5. Questions for the tech lead (recommendation first)
* **Q1 (P-1051):** Settings › Import as the path for last year's clients and matters (it starts matters at the first stage or at Submitted; decisions are then recorded on screen). **Recommended: yes**.
* **Q2:** "Pipeline" and "Prospects" name one thing; the menu says Prospects, the page says Pipeline. **Recommended: Prospects everywhere**, with Board and List as its two views.
* **Q3:** Reports' trend charts need new reads (by day, by week). **Recommended: in IA-6**, drawn with the existing chart-free bars (no new library; STANDARDS §1 gate not needed), or the gate for a chart package as a separate row.
* **Q4:** which combinations are released on **staging** (the local copy offers Express Entry, Outside Canada study permit, Spouse or partner, Visitor visa, LMIA inside Canada). **Recommended:** release the same five on staging before the walk, so the case mix in §2 is possible.
* **Q5 (the founder's; Desk 4 is asking him, 11:34 IST; until then the walk follows the recommendation below):** how early the walk starts, which needs **the showing date** (challenge question 2). **Recommended: 12 working days before the showing** (what the mockups draw, honestly: "No November records to compare"); start about 6 weeks before only if the founder wants month-on-month comparisons, and then the Reports mockup is redrawn.
* **Q6:** do invented demo names in design files fall under P-1019, or does AGENTS rule 5 need a ruling? **Recommended:** P-1019 covers them, with the register check in §2 recorded before the look.
* **Q7:** where Money sits in the menu (today a fourth frame). **Recommended:** one "Money" entry in Clients and cases, its pages as tabs; to settle with UI-SHELL-POLISH.
* **Q8:** the client portal, the Activity log and sign-up are not designed here (`sales.md` end). **Recommended:** portal to the client-link lane's next row; Activity log in IA-9b as a plain G10 list; sign-up with the shell lane's UI-7 family.
* **Q9:** a signed retainer is "won" (one event makes the client and the case), and the board ends in a Won column as built (challenge question 1). **Recommended: yes.**
* **Q10 (decided yes by the tech lead, 11:29 IST; confirmed 11:34):** the tour list in §4's focus table (read from the demo-ready report). **Recommended:** as listed; correct it if the tours differ.
* **Q11 (P-1063):** a prospect opens as a workspace tab too (shell §11.4 names clients, cases and leads). **Recommended: yes.**
* **Q12 (P-1061):** functional faults this lane sees are logged in `faults.md` for qa rows, and fixed by the IA and UI build PRs, not by this design lane (no app code in its brief). **Recommended: yes.**

## 6. Founder's look (P-1052, as relayed)
The desk shows the founder `design/mockups/<screen>-1440.png` per screen in the order of §3; the founder OKs or changes each one. A change goes back into that screen's file as a dated line under its item 2 before any IA PR starts.

## 7. The founder's addenda (Desk 4 on #7546, 17 Dec 04:48 UTC; P-1052…P-1063 as relayed: not yet rows on main)
The frame-level answers are UI-SHELL-POLISH's concept §11 (on main): the dialog pattern (§11.1), colour and elevation (§11.2), tabs never switching on scroll (§11.3), the records-only tab row (§11.4) and its faults (§11.5). This set applies them **inside** every screen and does not redefine them. The rules below are added to §1; where this set disagreed with §11, it now follows §11 (Steps joins the case Overview; only clients, cases and leads open as workspace tabs).

| # | Addendum | Where it is answered |
|---|---|---|
| 1 | Order: Film 1 and tour screens first, ready for the founder's look by **Fri 18 Dec 12:00 IST** (go/no-go Fri 20:00 IST, recording Sat 19 morning) | §4 "Focus until Film 1"; §3 order; the PR body lists the Film 1 and tour mockups first |
| 2 | Every look is the founder's (P-1052) | §6: nothing here ships on an agent's look; the desk records OK or the change per screen |
| 3 | Aesthetics bar (P-1059) | **G16** below, per screen in `look-and-dialogs.md` |
| 4 | Dialogs and pop-ups on every screen | **G12** (now §11.1's pattern), every dialog, panel, menu and message of the Film 1 and tour screens in `look-and-dialogs.md` |
| 5 | Tabs (P-1060) | **G11** below; the case page's 7 tabs (`clients-and-cases.md`); scroll-spy on the one-story pages listed in `look-and-dialogs.md` |
| 6 | Workspace tabs (P-1063) | **G17** below |
| 7 | Faults (P-1061) | `faults.md`: seen, logged, and who fixes each (this lane writes no app code; Question for the tech lead there) |
| 8 | Hand-over by Thu 17 Dec 23:30 IST | the PR body's hand-over block, updated at every push |

**Rules added to §1:**
| # | Rule | Source |
|---|---|---|
| G11 (amended) | **Tabs are for distinct jobs** (P-1060): each tab has its own address (`/cases/:id/forms`), its own scroll and filters kept when you come back, and a count badge that says what needs you ("Documents · 2 missing", never a bare total). Where order matters a tab ends with **"Next: Forms →"**. Tabs never switch by themselves on scroll. A page that tells one story (a profile, an agreement, a settings page with sections) uses **sections with a sticky scroll-spy list** on the left ("On this page"), drawn as a vertical list, never as a tab row. | shell §11.3 |
| G12 (amended) | **Every field-collecting pane is a right panel** (560 px; full width on a phone): pinned header (title 18/600 + one purpose line), sections as bordered groups each with a one-line purpose, help under each field, "(optional)" in words, a "There is a problem" summary linked to the field, pinned footer with Cancel left and one primary right named for the act. A centred dialog only for a yes/no confirm that names the thing and the consequence ("Void INV-0021? It stays in your records as void."). Menus and pop-overs are level-3 surfaces; a message (toast) says what happened and offers Undo where it can. | shell §11.1 |
| G16 | **Look (P-1059):** the four surface levels of shell §11.2 on every screen: page grey (level 1), cards white with a 1 px border (2), menus, panels and dialogs raised with the overlay shadow (3), the selected thing primary-50 with a 3 px primary bar (4). Highlight only three things: the selected item, a row that **needs you** (3 px orange bar + the words), and data new since your last look (follow-up, needs a read). Status = tint + icon + word, the measured tint pairs only; no zebra rows; hover neutral-50; input edges `--color-border-input` #8C8C8C. Type: page title 24/600, section heading 18/600, card title 16/600, body and rows 14, meta 12 (G4). Numbers in stat cards 24/600 tabular figures. | shell §11.2; EXPERIENCE §1 |
| G17 | **Workspace tabs (P-1063):** only records open as tabs: a client, a case, a lead ("Client · CL-00049 Priya Raman", "Case · C-2026-00041", "Lead · Mateo Silva"); lists, Home, Settings and My account replace the view. Close with ×, Close all (visible from 3 tabs), at most 12 (the 13th closes the least recently used unpinned tab with "Undo"), pin keeps a tab first. Drawn on the Client, Case and Lead mockups. **Question for the tech lead (Q11):** should a prospect open as a tab too (it is a record and Film 1 scene 3 moves between two)? Recommended: yes. | shell §11.4 |
