# Challenge · UX-IA-PER-SCREEN

Independent challenger, fresh context, 17 Dec. Read: `README.md` and all ten area files; `design/mockups/screens.html`. Images looked at: mockups home, leads, prospects, case, cases, client, reports, settings; befores home and leads. Checked against: EXPERIENCE, STANDARDS, TEAM-PATTERNS, production-look-patterns-2026-12, DECISIONS (P-939, P-940, P-993, P-1019, P-1040), the UI-SHELL-POLISH concept on `origin/claude/hopeful-hawking-fgin9b`, and the app on `5aebbcb22b` (routes, `nav-config.ts`, `release-one-menu.ts`, `pipeline-page.tsx`, `client-money/routes.tsx`, `saved-views/`). Branch `claude/friendly-thompson-6lc0pz` at `d740e0cd05`.

## Verdict
**Ready after fixes.** The structure is strong. G1-G15 is a good shared rulebook. Every screen in the set has items 1-8. Most choices are grounded in our own patterns plus a named benchmark, and the mockups stay inside the shell lane's frame. They are a big step up from the befores. But the founder would review the mockups as they stand today, and in them the same fictional people are in states that cannot all be true at once. Mateo Silva is a new lead nobody has taken, a prospect with a booked consultation and an Express Entry case at Preparing, all on the same day. The Raman family signed its retainer "Today", but its case opened on 2 Dec and has 3 submissions. Several headline numbers don't add up across the README, Home, Prospects, Leads and Reports: 14 leads cannot produce 26 prospects, 8 retainers sent cannot produce 10 signed, and 16 cases opened this month are reported as 10. The Reports mockup shows a November comparison and 12 weeks of history, which the set's own honesty rule says the planned walk cannot produce. One whole built area, Money (invoices, payments, trust account, getting paid), is missing, even though Home and Reports lean on it. The build-PR split also mislabels logic as "style or copy only" and overlaps the shell lane's PRs. Fix Blockers 1-3 and the Majors before the founder's look. None of them needs the structure redesigned.

## Objections

1. **Blocker · The same people are in contradictory states across the mockups (an investor clicking between screens sees it at once).**
   *Where:* `design/mockups/leads-1440.png`, `prospects-1440.png`, `cases-1440.png`, `case-1440.png`, `client-1440.png`, `home-1440.png` (all from `screens.html`).
   *Evidence:* Mateo Silva shows as "Not taken · New · Today" on Leads, "Consultation booked · Today · Consultation Mon 09:30" on Prospects, and an open Express Entry case C-2026-00040 at Preparing, 55%, on Cases. Amira Haddad, Jonas Weber and Fatima Noor are "Not taken" leads and also prospects with consultations booked. Amira has been "2 days" in her stage but only arrived "Yesterday". Ravi Iyer and Elena Petrova are "Going cold" leads, yet sit at Consultation held and Retainer sent. Priya Raman is in the "Retainer signed · Today" column, but her family's case (C-2026-00001) opened 2 Dec, has 3 filings submitted, and is "client since 3 Mar 2025". Chen family and Wei Ling Tan are in Retainer signed, but their cases are already Submitted at 100% and at Preparing. Okafor family and Northline Software are in "Retainer sent / Not viewed yet", but both already have open cases (C-2026-00042, C-2026-00033). Northline Software also shows on the **Individuals** board, although it is a company. README §2 says "every screen agrees with it". The mockups don't.
   *Fix:* Write one cast sheet in README §2: each named person or firm with exactly one state (lead stage, prospect stage, client since, case number, stage, readiness, deadline). Redraw `screens.html` from it so each name appears only where its state allows. Leads that became prospects show "Now a prospect", or leave the open views. Prospects that won have clients and cases; prospects still in play have none. Add a check that `screens.html` uses each name in only one stage.

2. **Blocker · The demo numbers don't add up, so the walk cannot produce the §2 table.**
   *Where:* `README.md` lines 53-55, 62; `sales.md` lines 19, 39-40, 88-89, 115, 132; `home.md` line 50; `clients-and-cases.md` lines 14, 36; `reports.md` line 72; `employers.md` line 13.
   *Evidence:*
   * **Prospects vs leads:** 17 open + 6 won + 3 lost = 26 prospects. But only 14 leads "became prospects" (README line 53; S7 "From 14 Lead pages › Start a prospect").
   * **Retainers:** S10 sends 8 retainers. S11 has 10 signed (4 + 6), and 4 more are still in "Retainer sent", so at least 14 must be sent. The Retainer page itself says "8 sent, 10 signed" (sales.md line 115).
   * **Leads taken:** Home's path says front office "takes 34 leads, books consultations from each lead" (home.md line 50). Sales S4 says "Take 20".
   * **Leads "All open 24":** the 24 is 4 not taken + 6 working + 14 that became prospects. So "open leads" counts leads that are already prospects, which contradicts the lead page's "Now a prospect" state.
   * **Bookings:** 12 of the 26 bookings come from the public booking page (B2), but the lead sources (21 + 9 + 5 + 3 = 38) have no booking-page source, and nothing says whether a booking-page visitor becomes a lead or a prospect.
   * **Cases opened:** 10 cases from won clients (C8) plus 6 LMIA cases from Employer pages (E3) are opened during the walk, which is 16. Reports says "Cases opened 10".
   * **Employer cases:** Employers lists 11 worker cases (6 LMIA plus intra-company and others). The README case mix has no intra-company category, and intra-company is not among the combinations Q4 proposes to release, so the 41-case mix cannot hold them.
   * **Client count:** Clients = 48 imported + 10 won + 6 added = 64 "incl. the 4 employers". But E1 adds 4 employers as new company clients, which makes 68. The 11 workers added by E2 are also not counted among the 58 people.
   * **Team invites:** README day 1 invites 5. Team needs 6 active + 1 deactivated, so ST5 invites 6.
   * **Tasks:** Home says "See all 14 in Tasks". Tasks says Mine 9.
   * **Owner's "Mine" leads:** the Leads mockup (signed in as the Owner) shows "Mine 6", but those 6 belong to front office.

   *Fix:* Build the §2 table as a funnel that adds up: leads → prospects → retainers sent → signed → clients → cases, plus imports and employers. Put it in one small spreadsheet-style table in README §2 that each area file references, instead of restating numbers. Define what "won" means (see 7). Have the desk's day-10 check recompute the sums.

3. **Blocker · Reports and Home show history the walk cannot create.**
   *Where:* `design/mockups/reports-1440.png`, `home-1440.png`; `reports.md` line 72; `README.md` lines 65, 109; `settings.md` line 52.
   *Evidence:* The Reports mockup shows "▲ 19% vs 32 in November", "▲ 1 vs 5", "▲ 8% vs $36,300" and a full 12-week "Leads and wins by week" chart. `reports.md` line 72's honesty rule says that with the planned walk (README §2: "at least 10 working days") those tiles must read "No November records to compare". Home's "Invoices overdue · Oldest 72 days" and Reports' 31-60 and 61-90 overdue buckets need invoices from October. But invoices exist only from the day the walk starts. Plan and billing's "2 paid invoices (Nov, Dec)" is impossible for a firm that signs up during a December walk. Q5 (a 6-week walk) is the only way these mockups become true, and it is offered as a question while the mockups assume it was answered yes. The founder would OK a look the data cannot back. That breaks the P-1019 / AGENTS rule 4 spirit: no invented history.
   *Fix:* Draw Reports and Home for the plan that is actually adopted. Either draw "No November records to compare" tiles and a short chart, plus a second "after a 6-week walk" frame, or make Q5 a founder decision via the desk before the look. Keep overdue ages inside the walk's span. Change "2 paid invoices" to what the walk dates allow.

4. **Major · The Money area (invoices, payments, trust account, getting paid) is not designed, but Home and Reports depend on it.**
   *Where:* `README.md` line 9 file table (no Money file); `home.md` lines 15, 52; `reports.md` line 68; app `web/src/modules/client-money/routes.tsx`.
   *Evidence:* The app has `/money/invoices`, `/money/invoices/:id`, `/money/payments`, `/money/payments/:id`, `/money/trust`, `/money/to-move`, `/money/monthly-check`, `/money/exports`, `/money/settings/getting-paid`, and the client's `/money/pay/:token`. None is in the set or in `nav-config.ts`'s menu. Home's "Invoices overdue" card must "link to the filtered list it counts" (home.md line 15). That list is `/money/invoices`, which has no design. The demo's billed $47,850 / collected $39,200 has no path: C9 is one client's two invoices, and there is no step that records payments or has a client pay through the pay page. Getting paid (connecting the payment provider) is not in the Settings hub groups or in the day-1 set-up. The "Trust" naming clash the shell copy audit flagged (#4: data protection vs trust account) is left open. Settings keeps "Trust" for data protection, and Client page and Reports use "trust balance".
   *Fix:* Add `money.md` (Invoices list, Invoice page, Payments, Trust account, Getting paid) with items 1-8. Ask the shell lane where Money sits in the menu. Add Getting paid to the Settings hub (Billing group, renamed so it is not confused with the firm's own plan). Add walk steps for issuing invoices across the 10 won clients and imported matters and for recording or receiving payments, so the money figures are reached. Rename one of the two "Trust"s.

5. **Major · Several screens the demo walk and Film 1 go through are not designed.**
   *Where:* `README.md` §2 walk and §3; `sales.md` S2, S11, B2; `clients-and-cases.md` C5; `home.md` line 20.
   *Evidence:* The walk relies on the public web form (`/front-office/web-form/:token`, S2 ×21), the public booking page (`/book/:firmKey`, B2 ×12), the retainer signing page (`/sign/:token`, S11, Film 1 scene 5), the client's pay page, the client portal (`/portal/:firmKey`, which C5 invites the client to), the Activity log (`/platform/activity-log`, Home's "See all"), and sign-up (`/sign-up`, day 1). None has items 1-8 or a mockup. The signing page is in the investor's priority list (README §3 row 3, "signed retainer") but has no design.
   *Fix:* Add at least the signing page, the public web form and the booking page (all on film or in the walk), or state explicitly that they are out of scope and owned elsewhere, with the owning row named.

6. **Major · The build-PR kinds are mislabelled, and PRs overlap the shell lane.**
   *Where:* `README.md` lines 90-103.
   *Evidence:*
   * **IA-4** (client link) is marked "style or copy only", but it designs new statuses ("Waits for the firm", "Please send again" with a reason), time per part, at most 5 questions a page, "Why we ask" notes, camera upload and the hiding of firm branding before the code. All of these are reads or rules.
   * **IA-9** is marked "style or copy only" for 25 pages, but it includes the hub's status line per card ("from the page's own read", settings.md line 14), the Branding live preview, "Copy Monday to all weekdays", moving colleagues' hours to Team's panel, a country-first time-zone picker, a notifications matrix with a new "Daily summary" column, "In progress now: 3 people", and hiding "Ask me first".

   Wrong kind means the fast lane skips the breaker. On top of that:
   * **IA-2**'s "Done when" ("the four Sales screens in the staff shell") is the shell lane's own logic PR ("Leads in the one shell", shell concept line 132).
   * **IA-3** (tabs in the route, next-step primary) is the shell lane's UI-6 (clients-and-cases.md line 3 says so).
   * **IA-0** bundles ten shared components (toolbar, URL state, sorting, pager, bulk bar, dates, money, empty state). That is not "one small item = one PR".
   * **IA-C** "in parallel from now" will conflict with every other IA PR that touches the same files.

   *Fix:* Re-mark IA-4 and IA-9 as logic, or split each into a copy part and a logic part. Remove from IA-2 and IA-3 what UI-SHELL-POLISH builds, and name its PR as the dependency. Split IA-0 into 3-4 PRs (EmptyState and DateText/Money; ListToolbar and URL state; sortable header, pager and bulk bar). Fold each screen's copy into that screen's PR, and keep IA-C only for screens no other PR touches.

7. **Major · The prospect model differs from the built board and is left undefined.**
   *Where:* `sales.md` lines 70, 84, 99, 115; app `pipeline-page.tsx` lines 3-9, 85, 180.
   *Evidence:* The built board draws the open stages plus a **Won** column, with totals per currency and stages per pipeline (firm-configurable, separate for Individual and Corporate). The design hard-codes 4 stage names, drops the Won column without listing it under "Retired", and keeps "Retainer signed" as an open stage whose next step is "Open the client (the client and case exist)". So is a signed prospect won or not? The footer counts "Won this month: 6" separately from 4 signed and open ones, and Reports counts "Prospects won 6". Investors will ask what the difference is.
   *Fix:* Decide: signed = won. Then remove the "Retainer signed" column and show Won as the last column, or as the footer line the board already has. Or define "Retainer signed" as "signed, case not opened yet", with a rule for when it becomes Won. Treat stage names as the firm's configured stages (the demo firm's names), not fixed product words. List "Won column" under Retired if it goes.

8. **Major · The built user-saved-views feature disappears from the list pattern.**
   *Where:* `README.md` G10 line 40; `sales.md` line 36; before `leads-1440.png` ("▾ Views"); app `web/src/modules/platform/saved-views/views-menu.tsx` (PF-22s, AG-2-23 rules 5, 6, 9).
   *Evidence:* G10 replaces the list views with fixed "saved-view tabs with counts (at most 5)". The built Views menu ("Save current filters as a view…", "Your views", "Shared with the firm", rename, share, delete) is a requirement (AG-2-23) and is nowhere in G10 or the mockups. The Retired list doesn't name it either. The brief asked for "saved views" per screen.
   *Fix:* Add the Views menu to G10's toolbar, next to the fixed segments. Fixed segments are the firm's defaults, and the Views menu holds personal and shared ones. Draw it in the Leads and Cases mockups.

9. **Major · The immigration content is wrong or uncited on the film's own family.**
   *Where:* `design/mockups/client-1440.png` task "Book biometrics for the children" (children 9 and 6 in `case-1440.png`); `case-1440.png` deadline "Biometrics instruction letter, 30 days"; `complaints.md` line 34; `client-link.md` line 90.
   *Evidence:* For a visitor visa, IRCC exempts children under 14 from biometrics. A task to book biometrics for a 9-year-old and a 6-year-old is the kind of slip an immigration-literate investor or partner firm spots at once. The 30-day biometrics window is an immigration value with no citation (AGENTS rule 4, P-170). The complaints policy "acknowledge within 5 working days, answer within 30" reads as a regulator rule but has no source. `client-link.md` says P-939/P-940 forbid the firm's name before the code. They don't: P-939 allows firm, document and representative before the code, and only the licence number waits. The /link branding-after-code comes from IR-7 Part B, so the reason is misquoted.
   *Fix:* Change the task to one that fits (for example "Book biometrics for Priya and Kiran"), or make the children 14 or older. Cite IRCC's biometrics pages with page, quote and date, or drop the "30 days". Label the complaint timings "the firm's own policy" in the data and the words. Correct the citation in client-link Screen 1.

10. **Major · Nothing checks that the fictional names are not real people or firms (P-1019: "never a real company or person").**
    *Where:* every area file and mockup: "Maple & Harbour Immigration", "Hannah Clarke" (Owner, RCIC), "Arjun Mehta", "Lucía Torres", "Northline Software", "Harbourview", the licence "R705 123"; `settings.md` line 31 "fictional numbers in the real format".
    *Evidence:* A licensed consultant's name plus a licence number in the real RCIC format, shown on film as a firm's Owner, could match a real person on the College's public register. A Toronto firm name could match a real firm. AGENTS rule 5 also says "no personal names in project files". Fictional demo names are arguably needed, but the set doesn't say why the rule doesn't apply. Small confusions too: "Arjun Patel" (a client) and "Arjun Mehta" (the officer) appear in the same rows, and the before shots carry the app's own user name.
    *Fix:* Add one line to README §2: names are invented, checked against the College's public register and the Ontario business registry (date, result), and licence numbers use a range known to be unused (or "R000000"-style, shown masked). Rename one of the two Arjuns. Ask the Lead to record whether invented demo names in design files are covered by P-1019 or need a ruling under AGENTS rule 5.

11. **Major · The walk's effort and order aren't workable as written.**
    *Where:* `README.md` lines 65-69, 101-103; `clients-and-cases.md` line 36.
    *Evidence:* Each of 41 cases has to be moved "through its stages by doing the work (C11-C16)". For one family that means document requests, uploads as the client, forms, review and submissions, which takes hours. For 41 cases with the stated stage mix (9 Submitted, 4 Decision), plus 26 bookings, 38 leads and invoices, there's no estimate (only Q1's "4 hours" for the alternative). Nothing checks that Import can bring matters in at a stage with filings, so 25 imported open matters may all land at the first stage. IA-D starts "the day the set-up screens (Settings) look final", which is IA-9, the last PR, plus 6 weeks if Q5 is accepted. The data doesn't depend on the look, so this wait is not needed. It only matters for the film.
    *Fix:* Add a size estimate per walk block (hours, role). Check on the app what Import carries (stage, dates, filings), and note it. Separate "walk" from "film": the walk starts once the set-up screens work (today), the film after the looks land. Give a target showing date so Q5 can be sized.

12. **Major · The investor's priority and the PR order disagree for the Client page.**
    *Where:* `README.md` §3 row 4 (Client page, Film 1 scene 6) vs §4 IA-5 (after the "Film 1" group IA-0…IA-4).
    *Evidence:* The Client page is the 4th thing an investor sees, but it ships with the Clients and Cases lists, after the client link.
    *Fix:* Move the Client page into IA-3 (or make it its own PR straight after IA-2), and leave the two lists in IA-5.

13. **Minor · The case page contradicts itself between file and mockup.**
    *Where:* `clients-and-cases.md` lines 42, 46, 49, 62; `case-1440.png`; `client-1440.png`.
    *Evidence:* The Overview card reads "1 of 4 filings ready" (line 46) but "3 of 4 filings ready" (line 49 and the mockup). The case number is C-2026-00041 in the file but C-2026-00001 in the mockup, and the client code is CL-00004 vs CL-00001. Documents is 18/22 in the file and 20/22 in the mockup. The People tab sample "Age 33 on 15 Jan 2024 (the application date)" falls in a case opened 2 Dec 2026. The case shows stage "Ready for review" while 3 of its 4 filings are submitted, with no rule for a family case's stage. The Client page says "1 invoice overdue" in the file but "1 invoice sent 10 Dec" in the mockup. In the mockup the Client page email overflows the Contact card.
    *Fix:* Align the numbers to the cast sheet (objection 1). State the family-case stage rule (lowest filing's stage, or "mixed"). Wrap or truncate long emails.

14. **Minor · The mockups break the set's own list rules.**
    *Where:* `cases-1440.png`, `leads-1440.png`.
    *Evidence:* Cases is sorted "Deadline ↓ soonest", yet 29 Dec comes before 22 Dec and blank deadlines sit mid-list. 22 Dec (Northline, 35%) is within 14 days but has no "Soon", while 29 Dec does. Case officer, stage and application wrap onto 2 lines, against clients-and-cases.md line 33 ("keeps rows on one line at 1440"), so rows are over 44 px. On Leads, "Source: Web form, Referral" is active but the rows show Phone and Partner, there is no "Clear all" chip, and the footer says "1-8 of 24" with 3 pages at 25 per page. Both toolbars wrap to two rows, which is the audit's own "filters as two rows" complaint.
    *Fix:* Re-sort the sample rows, apply the 14-day rule, drop or narrow columns so they fit on one line, make the filter and rows match, and fix the pager. Fit the toolbar on one row at 1440 (move density and columns into one "View" menu).

15. **Minor · The frame boundary slips in small places.**
    *Where:* mockups (all), `README.md` G2 and G11, `settings.md` line 7, `clients-and-cases.md` line 5.
    *Evidence:*
    * The shell concept §2.1 says Reports and Corporate start closed. Every mockup draws them open.
    * The shell renames the menu entry "Unmatched emails" (shell line 32). This set uses "Unmatched email" (G8, menu, title).
    * G2 (content widths) and G11 (record header: crumbs, title, facts line, actions) are frame decisions that this set restates with new values.
    * Settings fixes the hub menu at 220 px, although the set says the shell's Q2 decides that.
    * Stat-card numbers are 20 px, and the shell notes 20 is outside the checked size list (12/14/16/18/24).

    *Fix:* Draw the menu with the shell's default open/closed state. Agree one name for Unmatched with the shell lane. Turn G2, G11's header part, the hub menu width and the 20 px size into questions for UI-SHELL-POLISH, as README line 5 promises.

16. **Minor · Item 4 (states) and item 6 (path) are thin on several screens.**
    *Where:* Lead page, Prospect page, Retainer page, Booking panel (`sales.md`); Client page, Unmatched email, Overview tab ("plus every other open case", no path) (`clients-and-cases.md`); Employer page; all client-link screens (no loading or error state, which matter most on a phone); "Shared" alone on many Settings pages.
    *Evidence:* The brief asks, per screen, for empty (with next action), loading, error and lots of data. Many of these screens give one or two. The Prospects board has no rule for many cards in a column (100 in "Consultation booked").
    *Fix:* Add one line per screen naming all four states, even if it says "shared G3 / skeleton / ErrorState per card / pager". Add a column cap ("first 20, then Show 12 more") to the board.

17. **Minor · Small rule conflicts and typos.**
    *Evidence:*
    * Home's "Get your firm ready" collapses at 5 of 7, which hides 2 undone next actions. G13 says never collapse what holds the next action.
    * The README questions run Q1, Q2, Q3, Q5, Q4.
    * The Employers module depends on the plan allowing corporate cases (P-1040), and the Team plan isn't said to allow it.
    * The Client page's Balance card has a "New invoice" button, but item 1 puts New invoice in More.

    *Fix:* Collapse only at 7 of 7. Renumber the questions. State the plan's corporate limit in §2. Pick one place for New invoice.

## What is sound
* G1-G15 is a clear, reusable rulebook, and each rule traces to a measured audit finding and a source. G5 (links, not locator sentences), G6 (one date style), G8 (plain words list) and G9 (one source per fact) answer the 17 Dec audit point by point.
* There is one primary per screen throughout, the record-page primary follows the status's next step, and the Case Overview's "Next step" button is correctly secondary (UXL-01).
* Card vs table vs board choices come with reasons: people as rows, employers as cards, a board only where stages are real, and a Cases board with drag disabled because stages are calculated.
* Same tab, right panels for look-ups and edits, and new tabs only for outside sites, downloads and asked-for previews respect P-993 / N1-N6.
* The Reports honesty rule ("no invented history") is exactly right. The mockup just has to follow it.
* The mockups really are drawn inside the shell lane's frame and read as one product, a large step up from the befores (Home's empty 768 px column, Leads' dashed box and `mm/dd/yyyy`).
* The before shots are honest about `demo-golden.sh` failing, and the set records that as evidence instead of hiding it.

## Questions
1. Is a signed retainer "won"? If so, is the "Retainer signed" column needed at all (objection 7)?
2. When is the showing? Without a date, Q5 (6-week walk vs 10 days) and the Reports and Home looks cannot be settled (objections 3, 11).
3. Does P-1019 cover invented personal names in design files and mockups, or does AGENTS rule 5 need a Lead ruling (objection 10)?

## Lead response
_By the drafter, 17 Dec, after the challenge. Every Blocker and Major is fixed in the files; the open points are questions in README §5._

1. **Fixed.** README §2 now holds one cast table (one state per name) and the mockups were redrawn from it; `design/castcheck.cjs` checks that lead names never show on Prospects/Clients/Cases and prospect names never on Leads/Clients/Cases. Northline is off the Individuals board; the Okafor family is a prospect only; Priya Raman is a client since 1 Dec (won 1 Dec, case opened 2 Dec).
2. **Fixed.** README §2 is one funnel that adds up (38 leads = 10 open + 20 prospects + 8 not a fit; 20 prospects = 13 open + 6 won + 1 lost; 10 retainers = 6 signed + 4 waiting; 41 cases = 30 imported + 6 won + 5 new worker cases; 56 clients; Tasks 9 everywhere; Cases opened 11; employers all LMIA). The 12 booking-page bookings attach to existing leads. Area files point to §2 instead of restating sums.
3. **Fixed.** Reports and Home are drawn for the 12-day walk: "No November records to compare", a by-day chart since 1 Dec, overdue oldest 9 days, Plan and billing shows 1 paid invoice (1 Dec). The 6-week walk stays Q5, which now asks for the showing date; the mockup is redrawn only if it is taken.
4. **Fixed.** `money.md` adds Invoices, Invoice page, Payments, Trust account, the pay page (Getting paid in `settings.md`), with before shots of the 4 built pages (they turned out to be a fourth frame) and the M1-M6 walk steps that make the money figures. "Trust" now means only the trust account; the data-protection page is "Data protection". Menu place: Q7.
5. **Fixed.** `sales.md` Screens 9-11: public enquiry form, signing page, public booking page, with mockups. Portal, Activity log and sign-up are named as not designed here, with an owner proposed (Q8).
6. **Fixed.** README §4 re-marked: IA-4 and IA-9 split into a copy part and a logic part; IA-0 split into three; shell-lane work removed from IA-2 and IA-3 and named as a dependency; each screen's words ship in its own PR, IA-C only for the rest.
7. **Fixed, with Q9.** Signed = won; the board is the firm's configured open stages plus a Won column, as built; "Retainer signed" as an open stage is retired.
8. **Fixed.** G10 keeps the built Views ▾ menu next to the firm's default views; drawn on Leads (open) and Cases.
9. **Fixed.** Biometrics task names only Priya and Kiran; the "30 days" is gone (the deadline is the firm's own target date); complaint times are labelled the firm's own policy; the client-link citation now says IR-7 Part B / P-939 (1) for branding after the code and P-940 (1) for the licence number.
10. **Fixed in part, rest is Q6.** Licence numbers are the placeholder R000000, masked; one Arjun (the client is now Rohan Patel); README §2 requires the register and business-registry search before the look, recorded in the file. Whether P-1019 covers invented names is Q6. The app's own sample user name in the before shots is the app's, not this set's.
11. **Fixed.** Import checked on the app (`api/src/case-import-target.ts`: first stage or Submitted only; a decided status only warns) and recorded with its consequence (23 decisions recorded on screen); an hour estimate per walk block (about 25 h over 12 days); the walk starts now and the film waits for the looks.
12. **Fixed.** The Client page is IA-3, straight after IA-2; the lists stay in IA-5.
13. **Fixed.** Case number C-2026-00041 and CL-00049 everywhere; 3 of 4 filings submitted; documents 20/22; application date 10 Dec 2026; family-case stage rule written; Client page Balance matches; long emails wrap.
14. **Fixed** in the redraw: Cases sorted by deadline with blanks last and "Soon" within 14 days; one-line rows; Leads filter and rows agree, pager right; toolbars one row (one View menu).
15. **Fixed.** Menu groups drawn with the shell's defaults; "Unmatched emails"; G2, G11's header, the hub width and the stat size listed in §4 as the shell lane's calls; stat numbers 24 px.
16. **Fixed.** Every named screen now lists all four states; Settings' "Shared" is defined once; the client link has a states paragraph (loading, error, saving, offline); the board caps a column at 20.
17. **Fixed.** Firm-ready collapses only at 7 of 7; questions in order; Team plan allows corporate cases (P-1040's condition); New invoice only in More.

**Questions:** 1 → Q9 (recommended yes). 2 → Q5 (the showing date). 3 → Q6.

## Agreement
_(to be filled)_

## Build discoveries
_(to be filled during build)_
