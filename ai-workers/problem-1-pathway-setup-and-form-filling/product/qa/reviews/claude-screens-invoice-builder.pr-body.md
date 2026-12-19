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

**Review and break answers (round 1 on 7ee662e6ef, round 2 on 7322946936).** Round 2: reviewer Approve (0 Important, 2 Nit, journey 9/10); breaker M1 and m1, m3-m7 fixed, m2 partly, 4 new Minor; all fixed below. Fresh reviewer: Changes (`screens/INVOICE-BUILDER/review.md`, journey 8/10). Breaker: 1 Major, 7 Minor (`screens/INVOICE-BUILDER/break-report.md`). All fixed here:
* Review I1: the deposit row's words follow the trust state. While trust shows: "request it from trust instead", with a link to the client's Money page. Otherwise: billed after the work as a typed Fee line.
* Review I2: the check makes the firm tax-registered; a Taxable Fee gets tax, an unticked Fee and a Government fee get none, and the page's total is the server's.
* Break M1 (Major): opened from a retainer, the panel always sends the retainer id and never starts a typed draft for its signer. Start draft is off unless the retainer is signed; the words point to New invoice on Invoices, which lists clients only. The check proves no invoice is made for a prospect signer.
* Break m1: an unsigned retainer's words follow its state (withdrawn, declined, expired, signed by the client only); no box to untick.
* Break m2 (re-check N2): only when a refusal closes the form (draft issued in another tab) are its words also said in a toast, and the focus goes to the invoice's heading; a refusal shown in place gets no toast (QA-286).
* Break m3: a unit amount over the server's limit is refused here as "At most 21,474,836.47."; any other server refusal on the amount (quantity × unit over the limit) shows the server's own words at the field (re-review Nit A).
* Re-check N3: Enter on Change puts the focus back in the Bill to search. N4: an unsigned retainer's words no longer send a prospect to a search that lists clients only ("for a client only (a prospect is billed once won)"). N1 is Nit A above.
* Re-review Nit B: the deposit row's words wait for the trust answer, so a firm with trust on never sees the trust-off words first.
* Break m4: a description the API refuses shows the API's words at the field.
* Break m5 / review Nit 3: after a client is picked, the focus moves to its Change button.
* Break m6: Taxable says "when your firm is registered for tax".
* Break m7: Bill to on the retainer panel says "(as named on the retainer)".

**Left out, named (not this row).** The concept's "Invoice anyway?" on an unsigned retainer (the server refuses it, 409 RETAINER_NOT_SIGNED); a live summary in the panel; Save or Delete draft. Seen, main's own, not this PR's: a draft reads "Balance due CAD 0.00"; the shortfall read's 404 shows in the console while trust is hidden; the server has no repeat guard on typed drafts (the screen's guard stops double clicks).

**Questions for the tech lead.**
1. **Start from retainer from the panel.** Should the party search (or a new read) return the client's signed retainer, so the panel can offer "Start from retainer" after a client is picked? Until then it starts from the retainer page.
2. **The deposit row (brief item 4).** The server bills an "On signing" row only when it is named in `feeRowIds`, but the retainer read (`GET /front-office/retainers/:id`) returns fee rows without ids. So the panel cannot let a person pick the deposit. It shows the row with "A deposit ("On signing"): not added here. Request it as a deposit instead." Should the retainer read return each fee row's id (a server change, another lane's), or is the concept's "never a card-payable line" enough for R1?
3. **The server's create does not check that the person is a won client** (`drafts.ts`, main's own). The screens no longer reach it (M1 above), but the API alone would make a draft for a prospect. A server row, or is the screen rule enough for R1?

**Checks and results** (this cloud copy, 19 Dec, isolated copy on port 4771):
* `tests/check_invoice_builder_browser.ts`: 26/26 on the fixed head (19/19 before the fixes, 24/24 at 7322946936). Each Done-when item has a pass and a fail line:
  * B1: the Owner sees New invoice; a Sales/Intake person does not (and the API says 403).
  * B2: a client is found; a prospect that is not won is not.
  * B3: Start draft opens the draft; a double click makes one draft.
  * B4: with the firm tax-registered, a Taxable Fee gets tax, an unticked Fee none, a Government fee no tax control and no tax, and the shown total is the server's; an amount over the limit is refused in amounts and adds no line.
  * B5: a signed retainer's page offers Make an invoice and copies the fee row, not the deposit; the deposit words with trust on (link) and off; an unsent retainer's page offers no Make an invoice; an unsigned retainer with a prospect signer can't start any draft.
  * B6: issue gives INV-0001, Copy pay link, paid on the fake rail, and the invoice reads Paid; the paid invoice offers no Add a line and no Copy pay link.
  * K: keyboard to the panel, focus on Change after a pick; axe-core 0 serious; 390 and 1440 px with no sideways scroll; no page error.
* **Fails on main:** with main's four screen files put back and the copy rebuilt, the same check gives 2/5, then the walk stops: B1 pass "the Owner sees one New invoice" FAIL, K FAIL, B2 FAIL. My files restored: 19/19 again.
* Web `tsc` 0; eslint clean on the new files. The errors eslint reports in `credit-note-panel.tsx`, `retainer-page.tsx` and `list.tsx:70` are main's own lines.
* Screenshots: written to `product/screens/INVOICE-BUILDER/build/` by the check (git ignores build/, so each run makes its own).

Duplicate check: origin/main 05a31314a0 (19 Dec): no open PR for FO-7s1 or "invoice builder" (search on GitHub); https://github.com/expat-ready/xpatready/pull/7546 (UX-IA-PER-SCREEN) is design only. The old branch `claude/screens-fo7s1-invoices` is part 1 (https://github.com/expat-ready/xpatready/pull/3305).

Docs read: none (no new library API).

Card unchanged: `web/src/MODULE.md` (web-shell). The pages stay under `modules/client-money/` and `modules/front-office/`, through `staffApi`; no route, entry point, invariant or table of the shell changes. The new check is the row's own (`tests/check_invoice_builder_browser.ts`), not one of the shell's.

Part of R1.56 (one row, INVOICE-BUILDER).

Source: QA-1549; FO-7s1 (BACKLOG); concept-invoices.md (b); AG-6-1 r1, AG-6-4 r3, AG-6-42; P-607 (7). Money values in checks are Sample. Tax readings: Unconfirmed: no accountant.

Explainer: staff can now start an invoice on screen. On Invoices, New invoice picks a client (a prospect never appears) and a currency. On a signed retainer, Make an invoice starts the draft with the retainer's fees. On the draft, Add a line adds a fee, a disbursement or a government fee (which is never taxed). The server works out every amount and total. Issuing it and copying its pay link work as before.
