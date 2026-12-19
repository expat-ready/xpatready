# Money: Invoices, Payments, Trust account, Getting paid, the client's pay page · UX-IA-PER-SCREEN

Added after the challenge (objection 4): Home's "Invoices overdue", the Client page's Balance and Reports' Money tab all lead here, and the README §2 money figures need a path that creates them. Shared rules G1-G15 and the demo firm: `README.md`. Frame: UI-SHELL-POLISH. **Menu:** the app today opens Money in a fourth frame of its own (side menu "Money: Invoices, Payments, Getting paid, Exports", the firm's name replaced): the same frame switch the audit found for Sales. This set puts **Money** as one entry in the **Clients and cases** group (after Cases, before Unmatched emails), its pages as tabs (Invoices · Payments · Trust account), and Getting paid in Settings › Billing and payments. Where it sits in the menu is the shell lane's call: **Question for the tech lead (Q7)**, to settle with UI-SHELL-POLISH.

**Words (G8):** "Trust account" means only the account that holds clients' money; the data-protection page is "Data protection" (`settings.md`). "Dunning" → "payment reminders". Trust-account rules are a legal point: **Unconfirmed: no counsel** (in the tooltip, never in body text).

**Before** (`design/before/money-invoices-1440.png`, `design/before/money-payments-1440.png`, `design/before/money-trust-1440.png`, `design/before/money-getting-paid-1440.png`; local copy, Owner): Money is its own frame with its own side menu; Invoices and Payments both open with a card "Do you hold client money in a trust account? Yes / No" above the filters (a set-up question asked on a work page, on every visit until answered); filters are a select and two `mm/dd/yyyy` boxes; the empty state is the dashed box ("No invoices yet. An invoice starts from a signed retainer or a typed line."); "Each amount is in its invoice's own currency." as the purpose line; Trust account answers "This page is not available for your firm." with no reason or next step.

---
## Screen 1 · Invoices (`/money/invoices`)
1. **Persona/jobs:** billing (Grace Mensah), Owner. Jobs: (1) see what is owed and what is late; (2) send an invoice; (3) chase or record a payment. **Primary:** **New invoice** (opens the invoice page as a draft).
2. **Organisation:** header › tabs **Invoices · Payments · Trust account** (one row; Money's pages, in the route) › a totals strip (Billed this month · Collected · Overdue, each a link to its view) › list toolbar (G10) › table. The "Do you hold client money in a trust account?" question leaves the work pages: it becomes the first item of Settings › Getting paid and of Home's "Get your firm ready" (asked once, where set-up lives).
3. **View:** table. Views: **Unpaid 7 · Overdue 5 · Paid this month 31 · Drafts · All**, then Views ▾. Columns: checkbox · Invoice (INV-0021, muted) · Client · Case (link) · Sent (G6) · Due (words: "in 7 days", "9 days late" in orange with the word) · Amount (G7, right-aligned) · Status chip (Draft · Sent · Viewed · Paid · Partly paid · Overdue · Void) · kebab. Default sort: Due soonest (overdue first). All columns sort. Search "Search by client, invoice number or case". Filters: Status · Sent (This month, Last month, Custom). More: Client, Case officer, Currency. Bulk: Send a reminder · Download (zip, N4) · Export (CSV). Row click → Invoice page, same tab. 25 per page.
4. **States:** empty: "No invoices yet" · "Send an invoice from a signed retainer, or start one here." · **New invoice**. Nothing matches: shared. Loading: skeleton rows; error: shared; a lot: server pages over 1,000. Several currencies: totals strip shows one line per currency.
5. **Words:** Money · Invoices · What clients owe you, and what is late. · New invoice · Billed this month · Collected · Overdue · Send a reminder. Retired: "Each amount is in its invoice's own currency." (said once, only when a second currency exists); the dashed empty box; `mm/dd/yyyy` boxes.
6. **Demo (README §2):** 1-17 Dec: billed $47,850 over 38 invoices (31 paid $39,200 collected, 5 overdue $6,450, oldest 9 days, 2 sent not yet due $2,200 incl. Priya Raman's INV-0021 $1,250 due 24 Dec). **Path:** M1. Billing › New invoice for each won client's first instalment (6) and for imported open matters' instalments due in December (25); 7 for the employers. M2. Send each (7-day terms). M3. Record payments as they "arrive" (Screen 3), or the desk pays as the client on the pay page (Screen 6) for 8 of them; leave 5 unpaid past due and 2 not yet due. About 2 h.
7. **Benchmark:** **Stripe Invoices** (status views, totals, overdue first) and **Clio Bills** (by matter). Copied: totals strip that links to its views (Stripe), invoice tied to the matter (Clio). Why: the Owner reads cash in one line.
8. **Mockup:** `design/mockups/money-invoices-1440.png`; before `design/before/money-invoices-1440.png`.

## Screen 2 · Invoice page (`/money/invoices/:id`)
1. **Persona/jobs:** billing: check, send, record payment, remind. **Primary by status:** Draft → **Send**; Sent/Overdue → **Record a payment**; Paid → **Download** (N4). More: Send a reminder · Download PDF · Void.
2. **Organisation:** record page (G11), no tabs: left the invoice as the client sees it (lines, sales tax, total, due); right rail Client (link), Case (link), Status timeline (sent, viewed, reminders, payments), Payments on it.
3. **View:** document + rail. 4. **States:** void: read-only with "Voided on … · reason"; part paid: "$600 of $1,250 paid"; loading: document skeleton; error: shared; a lot: lines scroll inside the document, payments list shows the latest 5.
5. **Words:** Send · Record a payment · Send a reminder · Void invoice ("Void this invoice? It stays in your records as void.") · Sales tax (the firm's rate, typed in Firm profile; no tax value is stated by this set).
6. **Demo:** INV-0021, Priya Raman, case C-2026-00041, "Professional fees, instalment 2 of 3 · $1,250", sent 10 Dec, viewed 11 Dec, due 24 Dec. **Path:** M1-M2.
7. **Benchmark:** Stripe invoice detail (document + timeline rail). 8. **Mockup:** `design/mockups/money-invoice-1440.png`.

## Screen 3 · Payments (`/money/payments`)
1. **Persona/jobs:** billing: see money received; record one paid outside the app; match it to an invoice. **Primary:** **Record a payment** (right panel).
2. **Organisation:** Money tabs › toolbar (G10) › table. 3. **View:** views **This month 31 · Not matched 0 · All**; columns: Received (G6) · Client · Invoice(s) · Method (Card · Bank transfer · Cheque) · Amount · Into (Operating · Trust) · kebab. Default sort: Received newest. Bulk: Export. Row → payment panel.
4. **States:** empty "No payments yet" · "Payments show here when a client pays online or you record one." · **Record a payment**; loading/error shared; a lot: pager.
5. **Words:** Payments · Money received from clients. · Record a payment · Into: Operating · Trust.
6. **Demo:** 31 payments in December, $39,200 (8 by the pay page, 23 recorded; one per paid invoice). **Path:** M3.
7. **Benchmark:** Stripe Payments list. 8. **Mockup:** `design/mockups/money-payments-1440.png`; before `design/before/money-payments-1440.png`.

## Screen 4 · Trust account (`/money/trust`, with `/money/to-move` and `/money/monthly-check` as its sections)
1. **Persona/jobs:** Owner, billing: see clients' money held in trust per client; move earned fees to operating; do the monthly check. **Primary:** **Move earned fees** (panel listing what can move, from "To move").
2. **Organisation:** Money tabs › summary card (held in trust, to move now, last monthly check) › sections **To move** (table) · **By client** (table: client, held, last movement) · **Monthly check** (card: "November check done 2 Dec by Grace Mensah" or "December check due 5 Jan" with **Start the check**). Sections, not sub-tabs (one page answers "is client money right?").
3. **View:** cards + tables. 4. **States:** firm has said "No trust account" (Getting paid): the tab is hidden, never a dead page; not set up yet: "Do you hold client money in a trust account? · Answer in Getting paid" (link, G5) instead of "This page is not available for your firm."; loading/error shared; a lot: By client pages by 25.
5. **Words:** Trust account · Clients' money you hold until it is earned. · Move earned fees · Monthly check (tooltip on the check: "Unconfirmed: no counsel"). Retired: "This page is not available for your firm."
6. **Demo:** the firm answered Yes on day 1 (Getting paid); 6 retainer deposits held ($9,600), $3,200 to move after the Raman and Tan submissions; December check due in January (the walk has no November, so no "November check" line). **Path:** M4. Getting paid › trust account: Yes. M5. Record 6 deposits into Trust (Screen 3). M6. Move earned fees once for the Chen family (after submission).
7. **Benchmark:** **Clio Trust accounting** (per-client ledger, transfer to operating, three-way reconciliation). Copied: per-client balance and "move earned" as one action. 8. **Mockup:** `design/mockups/money-trust-1440.png`; before `design/before/money-trust-1440.png`.

## Screen 5 · Getting paid
Designed in `settings.md` (Settings › Billing and payments › Getting paid; mockup `design/mockups/money-getting-paid-1440.png`; before `design/before/money-getting-paid-1440.png`). It adds the trust-account question as its first card ("Do you hold client money in a trust account? Yes · No", with what each means).

## Screen 6 · The client's pay page (`/money/pay/:token`)
1. **Persona/jobs:** the client: see what they owe and why; pay by card or bank transfer; get a receipt. **Primary:** **Pay $1,250**.
2. **Organisation:** client page (640 px, firm brand header, `client-link.md` rules) › invoice summary (what for, due) › Pay by (Card · Bank transfer, segmented) › the provider's card field › Pay › foot "Receipts go to priya.raman@example.com". No tabs.
3. **View:** one column. 4. **States:** paid: "Paid on 17 Dec · Download receipt" (N4); link expired: "This link has expired. Ask the firm for a new one."; card refused: the provider's reason in plain words + "Try another card"; loading: summary skeleton; error: "We could not reach the payment service. Nothing was charged. Try again."
5. **Words:** Pay your invoice · Pay $1,250 · Card · Bank transfer · Nothing was charged.
6. **Demo:** INV-0021 (unpaid, due 24 Dec). **Path:** M3 (the desk pays 8 other invoices as clients, test card).
7. **Benchmark:** Stripe hosted invoice page. 8. **Mockup:** `design/mockups/pay-1440.png`.
