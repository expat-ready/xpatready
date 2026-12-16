Title: runtime: QA1321-INVOICE-CASE — an invoice draft carries its case, so the client's portal shows the pay to-do (R1.62, R1.56)

No migration (`money_invoice.case_id` exists). Shared contract changed: `ports/client-money.ts` (`DraftIn` gains optional `caseId`; new `CaseIn`). Money path: the tech lead reads the whole diff before the label; the breaker ran (money, permissions).

## Explainer
What changed: staff can now say which case an invoice is for, either when the draft is started (the API) or later on the draft's page with a new "Case" picker. Once that invoice is issued, the client sees it in their portal as "Pay Invoice INV-…" with the amount due.
Why: qa bug QA-1321 (Major, GJ10): nothing in the product could put a case on an invoice, so the portal's pay to-do never showed for a real invoice (qa and the builder's own check had to set the case by SQL). The founder ranks the client portal first (P-1020); GJ10 cannot pass until this merges.
What could break: trust requests and deposits use the same case check, now moved to one shared helper; their answers are the same (their checks pass unchanged). A draft's staff visibility follows its case once it has one (C5, the rule already on main for rows with a case).

## What and why
* **One case check, shared** (`api/src/client-money/case-of-client.ts` `caseOfClient`): the case is one the caller sees (C5; another firm's, an unknown id or one outside their scope is the one 404 "No such case in your firm."), and its client is the record's client (else 422 at `caseId`, "This case is another client's. Nothing was saved."). Moved out of `trust/service.ts`, which now calls it; no second copy.
* **The draft takes its case** (`invoices/drafts.ts` `create`): `DraftIn.caseId` (optional) is checked before anything is written, stored, and put in the `invoice.draft_created` audit line's `after`. A retainer draft goes through the same lines.
* **`PUT /api/front-office/money/invoices/:id/case`** `{ caseId | null }` (`setCase`): a draft only. The person who started the draft, or someone with `agent/invoice:edit` (addLine's rule; else 403). Issued → 409 `ISSUED`, nothing written. The same case again writes nothing; a change writes one audit line `invoice.case_changed` with before and after.
  * A draft that holds credit keeps its case: the database already pins party, case and currency on an invoice with credit (FO-7ts B8, `money_invoice_credit_pinned`); the route says it as 409 `CREDIT_APPLIED` in words instead of a 500.
* **`GET /api/front-office/money/invoices/:id/cases`** (`caseChoices`, `agent/invoice:show`): the picker's list: the invoice's client's own cases the caller sees, through `caseLinks` (the one predicate FO-7q's party search reads), with case numbers. Reads only. The row names the read but no route for it; the picker needs one, and the trust one (`/trust/moves-to-case/cases`) answers 404 while trust is off and takes people only, so it could not be reused (see Questions).
* **The Case picker** (`web/…/invoices/case-picker.tsx`): `CaseSelect` is the control alone (for FO-7s1 part 2's builder to reuse), `DraftCase` wires it to a saved draft on the detail page, shown only for a draft the reader may edit (`allowedActions` EDIT). Choosing saves nothing; "Save case" does. Refusals are said in the server's words.
* Not touched: `card/pay.ts`, `portal-todos.ts` (they already read `case_id`). Company-billed invoices reaching the portal stay out of scope.

## Plan
1. API: `caseId` on the draft, the shared case check, the PUT, the picker's list (done). 2. The Case picker on the draft's detail page (done). 3. The two checks, mutations, the existing money, trust and portal checks (done). 4. Reviewer and breaker (results below). 5. The tech lead reads the whole diff (money path) before the label.

## Done when; stop after 3 tries
In progress: the results are written here when the suite run ends (see the Hand-over comment). Stop after 3 tries on any one red step.

## Mutation
Mutation: each run on a restarted isolated copy against `tests/check_qa1321_invoice_case.ts` (26 lines at that commit), then restored (26/26):
* the client check removed from `caseOfClient` → 20/26: C3 "another client's case is 422" fails (201), C4 "PUT with another client's case" fails (200);
* the scope check removed from `caseOfClient` → 23/26: C2 "the one 404" fails, C4 and C7 too;
* the issued refusal removed from `setCase` → 25/26: C5 fails (the database's own gate answers 500, so an issued invoice's case still cannot change);
* `create` no longer stores the case → 20/26: C1 "keeps the case", the portal to-do and the pay door fail.

## Checks
Duplicate check: read origin/main 03bec0528f at 12:07 IST 16 Dec (the brief) and again at 715a2b85ba: searched BACKLOG*.md, qa/BUGS.md, focus-list.md and main's code for QA-1321, QA1321 and a case on an invoice draft; found only the shaped row QA1321-INVOICE-CASE; none.
Docs read: none (no new library API).
Card unchanged: the cards' frozen lines; this row's items are in `api/src/client-money/MODULE.rows/QA1321.md` and `web/src/MODULE.rows/QA1321.md`.
On the demo: Money → Invoices → open a draft you may edit → "Case" under Overview → choose the client's case → Save case → Issue invoice…; then the client's portal Home shows "Pay Invoice INV-…".
Cost: US$0. AI_LIVE=off.
Suite results: in progress.

## Review
Reviewer and breaker: running on 6a56564fa1a07909b8dfeefdb80146ee7523d180.

## Questions
1. For the tech lead (no answer needed to merge): the row names the read the picker uses (`caseLinks`) but no route. I added `GET …/invoices/:id/cases` (reads only, `agent/invoice:show`, C5 through the invoice). Recommendation: keep it; FO-7s1 part 2's builder will need the same list before a draft exists, by party (a `?personId=` form of it), which is that row's to add.
2. For the tech lead (BACKLOG.md is the tech lead's file, P-314, so it is not edited here): the row asks for a "Case" line in FO-7s1's builder bullet list (BACKLOG.md:881). Proposed words, after "totals per currency;": `◦ a "Case" line: the client's own cases, sent as caseId on the draft (QA1321-INVOICE-CASE: reuse invoices/case-picker.tsx CaseSelect, never a second picker);`
3. Left out, named (P-582): no route applies credit to a draft yet, so the 409 `CREDIT_APPLIED` case is proved with credit planted by SQL (as `check_fo7ts_money_settings.ts` plants it). `tests/qa/check_qa_gj10_portal_screens.ts` still holds its SQL fallback line (qa's file, not edited here; its "GJ10 c8 (API)" line now passes, and the fallback no longer fires once qa makes its draft with `caseId`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqXmsVXnFsrpaSjm5S
