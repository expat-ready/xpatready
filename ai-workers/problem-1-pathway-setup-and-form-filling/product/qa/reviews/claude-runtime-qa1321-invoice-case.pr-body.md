Title: runtime: QA1321-INVOICE-CASE — an invoice draft carries its case, so the client's portal shows the pay to-do (R1.62, R1.56)

No migration (`money_invoice.case_id` exists). Shared contract changed: `ports/client-money.ts` (`DraftIn` gains optional `caseId`; new `CaseIn`). Money path: the tech lead reads the whole diff before the label; the breaker runs (money, permissions).

## Explainer
What changed: staff can now say which case an invoice is for, when they start the draft or later on the draft's page ("Case" picker). Once that invoice is issued, the client sees it in their portal as a payment to do.
Why: qa bug QA-1321 (Major, GJ10): nothing in the product could put a case on an invoice, so the portal's pay to-do never showed for a real invoice. The founder ranks the client portal first (P-1020).
What could break: trust requests and deposits use the same case check, now moved to one shared helper; their answers are unchanged (their checks pass unchanged). An invoice with a case is visible to staff by its case (C5), as before for rows that had one.

## What and why
In progress: this section is completed before review.

## Plan
1. API: `caseId` on the draft, the shared case check, `PUT …/invoices/:id/case`, the picker's list (done). 2. The Case picker on the draft's detail page. 3. Browser check, the existing money and portal checks, reviewer and breaker.

## Done when; stop after 3 tries
* `tests/check_qa1321_invoice_case.ts` exits 0 (pass and fail per case).
* `tests/check_qa1321_invoice_case_browser.ts` exits 0.
* `tests/qa/check_qa_gj10_portal_screens.ts` line "GJ10 c8 (API)" passes; `tests/check_fo7*`, `tests/check_cp1_portal_pay.ts` and the trust checks pass unchanged.
Stop after 3 tries on any one red step, then a Question comment with the log lines.

## Mutation
Mutation: pending (filled before review).

## Checks
Duplicate check: read origin/main 03bec0528f at 12:07 IST 16 Dec (the brief) and again at 715a2b85ba: searched BACKLOG*.md, qa/BUGS.md, focus-list.md and main's code for QA-1321, QA1321 and a case on an invoice draft; found only the shaped row QA1321-INVOICE-CASE; none.
Docs read: none (no new library API).
On the demo: Money → Invoices → open a draft → "Case" under Overview.
Cost: US$0. AI_LIVE=off.

## Questions
None yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqXmsVXnFsrpaSjm5S
