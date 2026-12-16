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
Each on a fresh isolated copy by its usage line (`run-suites.sh --only`), exit 0:
* `tests/check_qa1321_invoice_case.ts`: 27/27. Pass: a staff member makes a draft with a case of their own firm whose client is the invoice's person, adds a line, issues; Client A's portal shows "Invoice INV-…" To pay with CAD 1,385.00 and the door opens the no-login pay page; the same through `PUT …/case`. Fail and guard: another firm's case, a case outside the caller's C5 scope, an unknown id → the one 404, nothing written; another client's case → 422 at `caseId`; an issued invoice → 409 `ISSUED`, row and audit unchanged; someone else's draft without `agent/invoice:edit` → 403; a draft holding credit → 409 `CREDIT_APPLIED`; a draft without a case → the same response shape, no case, no to-do; the audit lines carry the case.
* `tests/check_qa1321_invoice_case_browser.ts`: 15/15. The Case picker with the keyboard only, saved, issued, Client A's Home shows "Pay Invoice INV-…" and Pay opens the pay page; no picker on an issued invoice or for a person who may not edit; the 409's words on the page; a stale page still saves; focus returns to Save case; axe 0 serious at 375, 1024 and 1440 px, no sideways scroll, 44 px controls at 375.
* `tests/qa/check_qa_gj10_portal_screens.ts`: 39/39; its line "GJ10 c8 (API): the firm's draft route takes the case (caseId) and keeps it" passes (it failed on main).
* Existing checks unchanged: all 42 `tests/check_fo7*`, `check_cp1_portal_pay.ts` (25/25) and its browser check (14/14), the trust checks (`check_fo7t_trust.ts` 66, `check_fo7t_money_out.ts` 51, `check_fo7tm_move_to_case.ts` 17, `check_ir8_trust*.ts`, `check_pl5_trust_extras.ts`), `check_csmv1_money_visibility.ts`, `check_fo7w1_retainer_invoice.ts` (43), `check_pf28_inputs.ts` (55/55): 51 of 52 suites pass.
* The one red: `check_fo7r_statement.ts` line "FO-7r S8" (a speed line: each read within 300 ms on 63,000 invoices; here 399 ms, then 422 ms alone). It fails the same way on origin/main's own code (c2fc3bdf17) on this 4-core cloud machine, and this change touches no statement code; the PR's GitHub check runs it on the usual runner. Tries: 2 on this branch, 1 on main; not tried a 4th time.
Stop after 3 tries on any one red step: no step of this row needed a third try.

## Mutation
Mutation: each run on a restarted isolated copy against `tests/check_qa1321_invoice_case.ts` (26 lines at that commit; C8 came after), then restored (26/26):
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
`npm run typecheck`: no new type errors (15 known). eslint on the changed files: clean. `graph.mjs --check` exit 0; `count-any.mjs` 413 (unchanged). `run-suites --changed` picks every suite (a shared port changed), so the lane ran the 52 suites of the files it touched (above) and the PR's GitHub check runs the rest.
Walk at 1440 px (P-352): staff open the draft, choose the case, Save case, issue; the client's Home shows the payment and Pay opens the pay page; walked by the browser check and read on its screenshots (git-ignored, on the lane's copy).
Merged origin/main c2fc3bdf17 (no conflict).
After the first full run on GitHub (red part 16 of the PR's suite check on cc4fd0b6bc: `check_csw4_walls.ts` "CS-W4 list pass" named `client-money/case-of-client` as an unlisted reader of runtime_case and case_client): the walls' lists now name the file that holds the read. `tests/check_csw3_firm_scope.ts` PROVEN: `client-money/case-of-client` in place of `client-money/trust/service` (the one case read moved between them unchanged; trust/service no longer queries a case table, so the census calls it stale; counts stay 84 files, 70 PROVEN). The proof is the same CS-W3 part 4 trust deposit test, which runs that read with the walls on. No app code changed in this step. Lane runs after it: `check_csw3_firm_scope.ts` 166/166, `check_csw4_walls.ts` 65/65, and before it on the same app code `check_qa1321_invoice_case.ts` 27/27, its browser check 15/15, `check_fo7t_trust.ts` 66/66, `check_fo7t_money_out.ts` 51/51. The lane had not run these two walls checks before the first push (they were outside the 52 money, trust, portal and input suites it chose): its miss.

## Review
Reviewer (fresh screen-reviewer agent, Opus), round 1 on 6a56564fa1a07909b8dfeefdb80146ee7523d180: Changes, 2 Important, 2 Nit, 0 Pre-existing (`qa/reviews/claude-runtime-qa1321-invoice-case.review.md`). It reproduced both checks and confirmed the trust answers are the same after the helper moved.
* Important 1, another row's 11 screenshots (`screens/fo-7s-money/build/fo7s2-card-*.png`) were committed by the suite run: restored from main in 5863c082bd.
* Important 2, BACKLOG.md edited by a lane (P-314): undone in e93c18833b; the proposed line is Question 2.
* Nit 3, the picker's refusal notice vanished when the page was read again: fixed in 5863c082bd (the page is not read again on a refusal).
* Nit 4, no test line for a retainer draft with a case: not added. Reason: a retainer draft goes through the same `caseOfClient` call before anything is written, the breaker tried it (refused: no invoice, no fee row used; accepted: 201 with the case in the audit line), and `check_fo7w1_retainer_invoice.ts` builds its own app and fixtures, outside this row's touch list.
Round 2 (diff only) and the gate line: in `qa/reviews/claude-runtime-qa1321-invoice-case.pr-comments.md` for the tech lead (P-911).

Breaker (fresh screen-breaker agent, Opus; money, permissions) on 6a56564fa1: no Blocker, no Major, 4 Minor (`screens/QA1321-INVOICE-CASE/break-report.md`); no open finding:
* F1, a stale page said "No change" and saved nothing: fixed (Save case always asks the server); browser check line "P1 pass (break F3, F1)".
* F3, keyboard focus dropped to the page after a save: fixed (focus returns to Save case); the same line.
* F2, two people setting different cases, the later one wins: resolved, not changed. Reason: the same rule as the draft's Bill-to province and its lines (no version on a draft's fields), both changes are in the audit lines with before and after, and an issued invoice's case is fixed. A version on draft edits would be a row for all draft routes (Question 4).
* F4, a draft given a case leaves the view of a colleague who saw it by client only: resolved, not changed. Reason: this is C5's rule on main (an invoice with a case is seen by its case, `reads/visibility.ts`), and removing the case shows it again (Question 4).
What held: cross-firm ids in every position, malformed bodies, roles and the client's session, another client's portal, an issued invoice, 42 races of PUT against issue (never a 500, never a changed case on an issued invoice), a merged-away client, the trust path's answers.

## Questions
1. For the tech lead (no answer needed to merge): the row names the read the picker uses (`caseLinks`) but no route. I added `GET …/invoices/:id/cases` (reads only, `agent/invoice:show`, C5 through the invoice). Recommendation: keep it; FO-7s1 part 2's builder will need the same list before a draft exists, by party (a `?personId=` form of it), which is that row's to add.
2. For the tech lead (BACKLOG.md is the tech lead's file, P-314, so it is not edited here): the row asks for a "Case" line in FO-7s1's builder bullet list (BACKLOG.md:881). Proposed words, after "totals per currency;": `◦ a "Case" line: the client's own cases, sent as caseId on the draft (QA1321-INVOICE-CASE: reuse invoices/case-picker.tsx CaseSelect, never a second picker);`
4. For the tech lead, the breaker's two resolved Minors (F2 last write wins on a draft's case; F4 a draft given a case leaves the view of someone who saw it by client only): both are rules already on main. Recommendation: no change in this row; if wanted, one row for a version on every draft edit.
3. Left out, named (P-582): no route applies credit to a draft yet, so the 409 `CREDIT_APPLIED` case is proved with credit planted by SQL (as `check_fo7ts_money_settings.ts` plants it). `tests/qa/check_qa_gj10_portal_screens.ts` still holds its SQL fallback line (qa's file, not edited here; its "GJ10 c8 (API)" line now passes, and the fallback no longer fires once qa makes its draft with `caseId`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqXmsVXnFsrpaSjm5S
