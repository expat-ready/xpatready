Title: screens: R1.56 INVOICE-BUILDER — staff make an invoice on screen: New invoice (from a signed retainer, or typed lines), then issue and pay link as today

**What and why.** QA-1549 (Major), brief `product/night/briefs/2026-12-19-20.md` (Lead 21). The server has every door (`api/src/client-money/invoices/routes.ts`), but no screen calls create or add a line, so no firm can start an invoice by hand. This builds FO-7s1 part 2's builder from the approved concept (`product/screens/fo-7s-money/concept-invoices.md` (b) steps 1-3), nothing beyond it. Screens only: no server, schema or migration change. US$0, fake card rail, nothing on staging.

**Plan (as built so far).**
1. **Invoices** (`invoices/list.tsx`): one primary **New invoice**, shown only to a person holding `agent/invoice:create` (absent otherwise, never disabled). It opens a right panel (`invoices/new-invoice.tsx`):
   * **Bill to**: FO-7q part 3's won-party search (`GET …/money/parties?q=`), so clients only and never a prospect. The hint under it reads "Only clients appear here; a prospect can't be invoiced."
   * **Currency**: CAD or USD.
   * **Start draft**: one POST; a double click makes one draft (the button is busy and a guard drops the second click). The page then opens the draft.
2. **From a signed retainer**: the retainer page shows **Make an invoice** when the retainer is signed (`SIGNED`, `SIGNED_OFFLINE`) and the person holds `agent/invoice:create`. It opens the same panel on that retainer (`/money/invoices?retainer=<id>`). The panel shows the retainer's client and fee rows, with "Start from the signed retainer" ticked. The server copies every row with an amount except an "On signing" deposit, in CAD (FO-7w1).
3. **On a draft** (`invoices/detail.tsx` + `invoices/add-line.tsx`), when the read's `allowedActions` has EDIT and the person holds `agent/invoice:create`, an **Add a line** form:
   * kind Fee · Disbursement · Government fee, description, quantity, unit amount;
   * **Taxable** on Fee and Disbursement (on sends no rate, so the server's default; off sends 0);
   * a Government fee line has no tax control and says "Government fees are never taxed";
   * the line's amount, tax and the totals come back from the server; the page adds nothing up.
4. **Unchanged**: the case picker on a draft, the issue dialog, Copy pay link and the pay page work as they do today.

**Deviation, with the reason (never silently).** The brief's panel has "Start from retainer" when one is signed. The party search (`PartyHit`) carries no retainer, and there is no read from a client to their retainers (only `prospects/:id/retainers`). So "Start from retainer" starts from the signed retainer's own page, which already holds its id. Picking a client in the panel starts a typed draft. A missing server field is a question, not an invention (brief): see Question 1.

**Questions for the tech lead.**
1. **Start from retainer from the panel.** Should the party search (or a new read) return the client's signed retainer, so the panel can offer "Start from retainer" after a client is picked? Until then it starts from the retainer page.
2. **The deposit row (brief item 4).** The server bills an "On signing" row only when it is named in `feeRowIds`, but the retainer read (`GET /front-office/retainers/:id`) returns fee rows without ids. So the panel cannot let a person pick the deposit. It shows the row with "A deposit ("On signing"): not added here. Request it as a deposit instead." Should the retainer read return each fee row's id (a server change, another lane's), or is the concept's "never a card-payable line" enough for R1?

**Checks and results** (this cloud copy, 19 Dec, isolated copy on port 4771):
* `tests/check_invoice_builder_browser.ts`: 19/19. Each Done-when item has a pass and a fail line:
  * B1: the Owner sees New invoice; a Sales/Intake person does not (and the API says 403).
  * B2: a client is found; a prospect that is not won is not.
  * B3: Start draft opens the draft; a double click makes one draft.
  * B4: a typed Fee line with the server's total; a Government fee line has no tax control and no tax.
  * B5: a signed retainer's page offers Make an invoice and copies the fee row, not the deposit; an unsent retainer's page offers no Make an invoice.
  * B6: issue gives INV-0001, Copy pay link, paid on the fake rail, and the invoice reads Paid; the paid invoice offers no Add a line and no Copy pay link.
  * K: keyboard to the panel; axe-core 0 serious; 390 and 1440 px with no sideways scroll; no page error.
* **Fails on main:** with main's four screen files put back and the copy rebuilt, the same check gives 2/5, then the walk stops: B1 pass "the Owner sees one New invoice" FAIL, K FAIL, B2 FAIL. My files restored: 19/19 again.
* Web `tsc` 0; eslint clean on the new files. The errors eslint reports in `credit-note-panel.tsx`, `retainer-page.tsx` and `list.tsx:70` are main's own lines.
* Screenshots: written to `product/screens/INVOICE-BUILDER/build/` by the check (git ignores build/, so each run makes its own).

Duplicate check: origin/main 05a31314a0 (19 Dec): no open PR for FO-7s1 or "invoice builder" (search on GitHub); https://github.com/expat-ready/xpatready/pull/7546 (UX-IA-PER-SCREEN) is design only. The old branch `claude/screens-fo7s1-invoices` is part 1 (https://github.com/expat-ready/xpatready/pull/3305).

Docs read: none (no new library API).

Card unchanged: `web/src/MODULE.md` (web-shell). The pages stay under `modules/client-money/` and `modules/front-office/`, through `staffApi`; no route, entry point, invariant or table of the shell changes. The new check is the row's own (`tests/check_invoice_builder_browser.ts`), not one of the shell's.

Part of R1.56 (one row, INVOICE-BUILDER).

Source: QA-1549; FO-7s1 (BACKLOG); concept-invoices.md (b); AG-6-1 r1, AG-6-4 r3, AG-6-42; P-607 (7). Money values in checks are Sample. Tax readings: Unconfirmed: no accountant.

Explainer: staff can now start an invoice on screen. On Invoices, New invoice picks a client (a prospect never appears) and a currency. On a signed retainer, Make an invoice starts the draft with the retainer's fees. On the draft, Add a line adds a fee, a disbursement or a government fee (which is never taxed). The server works out every amount and total. Issuing it and copying its pay link work as before.
