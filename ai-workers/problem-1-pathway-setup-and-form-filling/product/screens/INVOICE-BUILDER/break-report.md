# INVOICE-BUILDER break report (R1.56, QA-1549; PR #7886, head 7ee662e6ef)

Breaker: a qa agent that did not build the screen, 19 Dec 2026. Isolated copy http://localhost:4771 (db `xr_studio_invbuild`); never :4400 and never :4461. US$0: fake rail only, no Stripe. Scope: concept-invoices.md (b) builder steps 1-3 as the PR scopes them, plus the retainer page's "Make an invoice" link. Fixtures (Sample, SQL with `session_replication_role = replica`, as `tests/check_invoice_builder_browser.ts` does): a won client "Client B Zed…", a not-won prospect "Client P Pros…", a person in sample-solo (another firm), and retainers SIGNED / SENT / WITHDRAWN for the client, SIGNED / SENT for the prospect, and SIGNED in the other firm. user-O was given SALES_INTAKE for the test and then put back to CASE_OFFICER (I checked). Someone else's session kept signing user-R out (401 SIGNED_IN_ELSEWHERE), so the UI runs used user-F (Admin) and user-T (Case manager: invoice:create without invoice:edit). Scripts and screenshots are in the session scratchpad only, not committed.

## Findings

### M1 (Major): a not-won prospect can be invoiced through `?retainer=` by unticking the box
* Steps: open `/money/invoices?retainer=<id of a SENT retainer whose signer is a not-won prospect>` (any signed-in person with agent/invoice:create can edit a URL). The panel shows "This retainer isn't signed … Start a draft with typed lines instead, from Invoices." Untick "Start from the signed retainer", then press **Start draft**.
* Expected: no draft. The concept (b) step 1 says "a prospect never appears" and "a prospect can't be invoiced" (AG-6-1 r1). The panel should refuse to bill a retainer's signer who is not a client, or at least offer no typed-draft path from an unsigned retainer (its own notice sends the person back to Invoices).
* Actual: a draft opened at `/money/invoices/488fda3a-…` for the prospect. The prospect's draft count went from 2 to 3. On a typed draft (box unticked), `new-invoice.tsx:44` takes the client from the retainer (`retainerClient` = `signerPersonId`) and `:47` posts `{personId, currency}` with no `retainerId`. So the server's retainer checks (signed, kind, signer) never run, and `drafts.ts` `create` checks only that the person is in the firm and in scope, never that they are won. The same happens through the API: `POST /front-office/money/invoices {personId:<prospect>, currency:"CAD"}` answers 201, and so does a SIGNED retainer whose signer is not won (201, with its fee line copied).
* Where: `web/src/modules/client-money/invoices/new-invoice.tsx:42-47` (the `who` from `retainerClient` when `useRetainer` is false), `:58` (the checkbox stays live on an unsigned retainer). The server gap is older than this PR, but this screen is the first one to reach it. Screenshot: scratchpad `s3-prospect.png`.

### m1 (Minor): an unsigned or withdrawn retainer still offers the "signed retainer" start
* Steps: `?retainer=<SENT>` and `?retainer=<WITHDRAWN>` for the won client.
* Expected: an unsigned retainer gives no live start from the retainer, and the words fit the state (a withdrawn retainer will never be signed).
* Actual: the box "Start from the signed retainer: its fee rows become the first lines" is ticked and **Start draft** is enabled. Pressing it gives the server's 409 "This retainer is not signed yet…". For WITHDRAWN the notice still says "A draft can't start from it until it is signed." Where: `new-invoice.tsx:56-58`, `:68` (`disabled` checks only `!r`).

### m2 (Minor): a line refused because the invoice was issued in another tab disappears without saying so
* Steps: open a draft at `/money/invoices/:id` and type "Late line", 50. Issue the invoice from another session (`POST …/:id/issue`). Then press **Add line**.
* Expected: a plain message that the line was not added (the server's 409 "This invoice is issued: it can't be edited. Use a credit note. Nothing was saved."), with focus kept somewhere sensible.
* Actual: `add-line.tsx:40-42` sets the problem and then invalidates the query. The re-read unmounts the form (`detail.tsx:118`), which takes the problem notice and the typed line with it. The page then shows Open and "Issued invoices can't be edited — use a credit note.", but nothing says that "Late line" was not saved, and focus falls to the body. Screenshot: scratchpad `s4-issued.png`.

### m3 (Minor): an amount that is too large is explained in cents
* Steps: Add a line with Unit amount `21474836.48`.
* Expected: words in money, said before the round trip (the line's upper limit is CAD 21,474,836.47).
* Actual: the notice reads "The unit amount (in cents) is at most 2147483647." and the field reads "This is too large: at most 2147483647.". `unitOf`/`centsOf` (`contract.ts:105-143`) allow up to 9 whole digits (999,999,999.99), so the client lets through amounts the server refuses. (A quantity × amount over the limit gets good money words from the server.)

### m4 (Minor): the field error and the notice give different words for the same refusal
* Steps: Add a line whose description holds a tab character (pasted).
* Actual: the notice says "One line, no tabs or control characters." The Description field says "This is not in the expected format." `add-line.tsx:39` reads `x.field()`, which returns the generic words from `fields`, not the specific words from `errors`.

### m5 (Minor): keyboard focus is lost after picking a client
* Steps: New invoice, type the name, Tab to the hit, Enter.
* Expected: focus moves to the chosen client ("Change") or to the next control.
* Actual: the hit button unmounts and focus falls to the dialog container (`DIV "New invoice…"`). The next Tab starts from the top of the panel. Where: `new-invoice.tsx:92` (`onClick={() => setParty(h)}` with no focus move).

### m6 (Minor): "Taxable" is ticked and promises a tax that the firm does not charge
* Steps: Sample firm with `tax_registered = false`. Add a Fee line with Taxable on.
* Actual: the label says "(the tax for this invoice's Bill-to province)", and the line comes back "No tax", rate 0. The switch does nothing, and nothing says why. Concept (b) step 3: the tax per line is FO-7g's default. Where: `add-line.tsx:58`.

### m7 (Minor): the retainer panel's "Bill to" shows the name merged into the document, not the party being billed
* Steps: `?retainer=<signed>`.
* Actual: Bill to reads "Retainer client SIGNED" (the version's `client.name` merge value, `new-invoice.tsx:45`), while the draft is billed to the person record "Client B Zed…". If the client's name changed after signing, the panel names a different person from the one on the invoice.

## What held
* Triple click and Enter mashed 8 times on **Start draft**: exactly one draft each time (`sending` ref plus busy). Triple click on the signed retainer: one draft. A second "Make an invoice" on a fully billed retainer gets the server's 409 NOTHING_TO_BILL, in its own words.
* Triple click and Enter mashed 6 times on **Add line**: exactly one line each time.
* Amounts: `1,250.50`, `250.5` and ` 12.34 ` were read right. A decimal comma (`250,50`, `0,00`), spaces (`1 250,50`), `-5`, `.5`, `5.`, `1e3`, full-width and Arabic digits, and `0.001` were all refused in words. Quantity `0`, `1.0`, `2e1`, `100001` and empty were refused; `01` and ` 3 ` were read as 1 and 3. A 0.00 line is allowed (as specified). A negative amount through the API: 422.
* A government fee never sends a rate. Unticking Taxable on a Fee line and then switching to Government fee stored rate 0 and tax 0. Through the API, `ratePpm:130000` on a government fee: 422. A `taxMinor:1300` slipped in is ignored (stored 0). A line in USD on a CAD invoice: 422. A retainer with `currency:USD`: 422 in words.
* Another firm's retainer or a malformed `?retainer=`: "Could not read the retainer · No such retainer in your firm.", and Start draft is disabled. Another firm's person: 404. A retainer that is not this client's: 404.
* Roles: Sales/Intake user-O sees no New invoice, no panel on `?retainer=`, and no "Make an invoice" link. The API answers 403 to create, add line and party search. user-T (create, no edit) sees no Add line on someone else's draft, and the API answers 403 with the server's words.
* A non-English description (Arabic, Cyrillic, an emoji joiner) was stored as typed. 300 emoji were cut to 500 UTF-16 units by `maxLength` and saved. A description of only spaces was refused on the field, and focus moved to it.
* Panel: focus enters on open; Escape on a clean panel closes it and focus returns to New invoice; a dirty panel asks "Discard this new invoice?"; closing a `?retainer=` panel drops the parameter (replace), so Back after a create does not reopen it.
* Layout: no sideways scroll on the detail page or the panel at 390, 512, 640 (1280 at 200 %) and 1024 px; Start draft stays visible. No page errors in any run.

Count: 1 Major, 7 Minor.
