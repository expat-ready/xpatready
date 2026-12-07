Title: qa: records — QA-912..QA-915 (Minor): trust paid gross after reversal, pay-link owner from audit, export retry double audit line, booking confirmation after merge Undo

**What and why.** Lead 44's ask via the founder desk (7 Dec): log four Minor findings in `product/qa/BUGS.md`, to be fixed after the 13 open rows. Records only; no app code, no walk (the findings come from Lead 44's after-read and the QA-808 flake work in #5570; qa read the cited lines on main aa92108474 and did not reproduce them).
* **QA-912** (R1.96, R1.58): a trust request's paid amount and status are gross (`api/src/client-money/trust/reads.ts:39`, `list.ts:62`), so after a full reversal it reads Paid and the screen blocks a Cancel the server allows (`web/src/modules/client-money/trust/requests/contract.ts:48`, `detail.tsx:48`).
* **QA-913** (R1.61, R1.57): pay-link ownership comes from the newest `audit_event` line (`client-money/card/pay.ts:316-323`); better a column on `money_invoice`.
* **QA-914** (R1.111): a money export retry can write a second `money_export.created` audit line (`client-money/reports/exports.ts:147-149`).
* **QA-915** (R1.29, R1.37): after an Undo of a person merge, the person on the booking confirmation depends on background job order; fix: record the booker when the confirmation is queued.

Numbers self-assigned: QA-907 is the highest on main; QA-911 appears in open #5563, so this PR takes QA-912..QA-915.

**Plan.** Read the cited lines on main; write the four rows in the BUGS.md shape.

**Checks and results** (each command and its exit code): `python3 product/tools/clauses.py check` (exit 0, no clause changed); the rows are one line each in the table.

**Before and after:** nothing visible.

**On the demo:** nothing.

**Cost:** US$0.

**Risk:** low: records only.

**How to revert:** revert this PR.

**Questions** (each with your recommendation): none.

**Done when:** the four rows are on main.

Duplicate check: `scout/FINDINGS.md` and `qa/BUGS.md` on aa92108474 have no row for these four; no open PR names QA-912..QA-915.
