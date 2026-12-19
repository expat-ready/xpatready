# Faults seen while designing (the founder's addendum 7, P-1061) · UX-IA-PER-SCREEN

The founder's addendum asks to log and fix every functional fault that is seen. This lane's brief is design only, touching only `screens/UX-IA/`, and a lane does not write `qa/BUGS.md` (UI-SHELL-POLISH hand-over). So each fault below is:
* **logged here** with where it was seen;
* **proposed as a qa row** for the tech lead to log;
* **assigned** to the build PR that fixes it (README §4).

**Question for the tech lead (Q12):** should this design lane also fix the functional faults in app code? **Recommended: no.** The IA and UI build PRs fix them with tests, and the design PR stays design only.

UI-SHELL-POLISH concept §11.5 already logs F1-F11: the Sales frame, the menu scrolling away, the case index over the tab strip, "(simulated)" with recording on, the untrue trial message, "Open Team" pointing to a page that doesn't exist, internal row numbers on the Trust page, the provincial streams and the golden FAIL, input contrast, month-first dates, and Calendar and Email opening as tabs. They are not repeated here.

| # | Fault | Seen in | Kind | Proposed | Fixed by |
|---|---|---|---|---|---|
| U1 | Money opens a **fourth frame**: its own side menu ("Money: Invoices, Payments, Getting paid, Exports") replaces the staff menu and the firm's name. This is F1's fault, in another area. | `design/before/money-invoices-1440.png` | organisational | qa row | IA-6b (Money as tabs in the one frame, Q7) |
| U2 | Invoices and Payments ask "Do you hold client money in a trust account? Yes / No" **above the work on every visit** until answered: a set-up question on a work page | `design/before/money-invoices-1440.png`, `design/before/money-payments-1440.png` | functional (flow) | qa row | IA-6b (the question moves to Getting paid and to "Get your firm ready") |
| U3 | Trust account answers "This page is not available for your firm." with no reason and no next step, while the menu still offers it | `design/before/money-trust-1440.png` | functional | qa row | IA-6b (the tab hidden when the firm said No; when unanswered, a link to answer it) |
| U4 | Every Money page logs a 404 for `GET /api/front-office/money/trust/shortfall` when trust is off | the demo-ready report, row 5 | functional | already row **L-60-s** | L-60-s |
| U5 | Security's policy line says two-step is "required for everyone" while Team shows two-step **Off** for people (two sources for one fact) | the 17 Dec staging audit; `design/before/security-1440.png`, `design/before/team-1440.png` | functional (G9) | qa row | IA-7 |
| U6 | Home's "Get your firm ready" says billing and hours are not set while Plan and billing shows **Active** (two sources) | the 17 Dec staging audit; `design/before/home-1440.png`, `design/before/billing-1440.png` | functional (G9) | qa row | IA-1 (the card reads each page's own check) |
| U7 | Leads, Prospects and Bookings are **empty for every role** on the golden copy, because the golden script fails "pipeline: values in 0 stages" (related to F8, but this one empties the Film 1 board) | `design/before/leads-1440.png`, `design/before/pipeline-1440.png` | demo data | qa row, before the film if staging uses the golden script | the demo walk (README §2) makes the data through the screens; the script is the Lead's |
| U8 | Reports' tiles read "Not counted yet" in a dashed tile, and "Leads added 0" while leads exist in other views | `design/before/reports-1440.png` | functional (a tile with no read) | qa row | IA-6 (after the film) |
| U9 | Date filters are `mm/dd/yyyy` boxes on Leads, Invoices and Payments (F10's month-first, in inputs) | `design/before/leads-1440.png`, `design/before/money-invoices-1440.png` | words / input | copy-audit (one date format) | IA-0a (`DateText`, date range pop-over) |

**Environment (P-1045, decided 17 Dec):** "demos, tours and films run on staging only; no brief, page or report advises the local copy". This set's before shots were taken on the local demo copy of the same build, because this lane has no staging sign-in. They are evidence of the build, not advice to use the local copy. The founder's look uses the mockups, and the walk runs on staging (README §2).
