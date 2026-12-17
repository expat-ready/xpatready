Title: qa: capability retest QA-1321 — closed on main 236fd5dd13 (an invoice draft carries its case; the portal shows the pay to-do)

## What
Retest of the Major gap QA-1321 (GJ10 client portal) after its fix #7364 QA1321-INVOICE-CASE (merge 4837b4f373). Main `236fd5dd13`; the branch adds only qa files. Fresh isolated copy (:4478) reset with the golden copy (`tools/demo-golden.sh 4478`: PASS), twice, live AI off, US$0, no case set by SQL.

| Step | Verdict |
|---|---|
| 1. `POST /api/front-office/money/invoices {personId, currency:"CAD", caseId}` | **201** (was 422); `money_invoice.case_id` = the case |
| 1. A case not the client's | 404 "No such case in your firm." |
| 1. By screens: the draft's "Case" list, Save case → "Saved: this draft is for case C-2026-00005."; `case_id` set; audit line `invoice.case_changed` | PASS (`r1321-r2-draft-no-case.png`, `r1321-r2-draft-case-saved.png`) |
| 2. Both issued; Client A's portal Home: "Pay Invoice INV-0001 · Amount due CAD 1,385.00 · To pay" and INV-0002 (CAD 520.00) | PASS (`r1321-r4-portal-home-pay.png`) |
| 2. Pay opens the no-login pay page, same number and amount | PASS (`r1321-r4-pay-page.png`) |

New check `tests/qa/check_qa1321_retest.ts`: run 1 10/11, run 2 11/12. The one FAIL in each is not QA-1321: the draft route's own answers (POST, `GET …/:id`) carry no `caseId` (the screen's `…/:id/detail` does). Logged as a Minor suggestion in the report, not as this bug.

Files: `qa/BUGS.md` (QA-1321 row out), `qa/BUGS-CLOSED.md` (its row, with the sha and evidence), `qa/reports/2026-12-16-capability-qa1321.md` + `run1.txt`, `run2.txt`, `tests/qa/check_qa1321_retest.ts` + README line. No app code.

## Question for the tech lead
1. Log the missing `caseId` in the draft route's answers as its own Minor row, or leave it as a Later suggestion?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJntJKVCZtQ7ZRnZr9A
