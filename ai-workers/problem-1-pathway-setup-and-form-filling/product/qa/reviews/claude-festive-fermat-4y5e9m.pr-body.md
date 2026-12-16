Title: screens: bulk Minor fixes, group G (raw errors and money robustness) — QA-912, QA-845, QA-615, QA-282, QA-1190, QA-155, QA-1346

No migration. No shared contract changed. Live AI off, US$0.

Touches: prototype/studio/api/src/client-money/trust/reads.ts, prototype/studio/api/src/client-money/trust/list.ts, prototype/studio/tests/check_fo7v_reversals.ts, prototype/studio/web/src/modules/client-money/trust/requests/prepared-actions.tsx, prototype/studio/tests/check_fo7s3r_trust_request_list_browser.ts, prototype/studio/api/src/client-money/invoices/drafts.ts, prototype/studio/tests/check_minor_g_draft_busy.ts, prototype/studio/api/src/main.ts, prototype/studio/tests/check_minor_g_browser_401.ts, prototype/studio/tools/demo-golden.sh, prototype/studio/tests/qa/check_qa1190_golden_words.cjs, prototype/studio/api/src/case-checklist.ts, prototype/studio/tests/check_minor_g_waiting_line.ts, prototype/studio/web/src/modules/platform/messages/templates/templates-page.tsx, prototype/studio/tests/check_minor_g_template_missing.cjs

**Bulk Minor lane G (raw errors and money robustness).** Item: none (lead). The founder asked on 16 Dec for bulk PRs so the open-bug count moves. Each bug is fixed in its own commit with a check that fails before and passes after. Builders never edit qa/BUGS.md (P-314): qa closes the rows on its retest.

Duplicate check: searched open PRs' bodies (46 open PRs, REST, 16 Dec ~23:1x IST), every origin `claude/` branch's own `qa/reviews/<branch>.pr-body.md` (400 newest), `qa/BUGS.md` and main's commit subjects since 4cb1d34531; no open PR is lane G or of this kind. Found and skipped below.

## Plan (step 1 map, on origin/main 236fd5dd13)
The file list above was checked with `touch-overlap.py` (open PRs' files read over REST into `TOUCH_PRS`: a cloud session cannot use GraphQL): exit 0, no open PR changes any of them.

| Row | Still on main 236fd5dd13? | Fix | Check (fails on main, passes here) |
|---|---|---|---|
| QA-912 | yes: `trust/reads.ts:39`, `list.ts:62` sum payments gross | a request's paid amount is net of the corrections against its deposit, as the cancel's own rule reads it (`netPaid`, one SQL piece for both reads) | `check_fo7v_reversals.ts` QA-912 (3 lines) |
| QA-845 | yes: `prepared-actions.tsx` keeps the refusal in its own state | a CANCELLED or ALREADY_SENT refusal goes to the page's status line (`useActionAnswer`, as a warning), which outlives the row's actions | `check_fo7s3r_trust_request_list_browser.ts` QA-845 |
| QA-615 | yes: `invoices/drafts.ts` four transactions with no limits | in progress | in progress |
| QA-282 | yes (the file-address part) | in progress | in progress |
| QA-1190 | to check | in progress | `tests/qa/check_qa1190_golden_words.cjs` |
| QA-155 | to check | in progress | in progress |
| QA-1346 (b) | to check | in progress | in progress |

Skipped or dropped (for qa and the tech lead):
* **QA-802:** named by open #7007 (WORDING-RUNTIME-FORMS).
* **QA-869, QA-914, QA-541: already fixed on main** by 593c6e813c, 21cb4aaae0 and b7a392634a (bulk lane A, #7429, after the re-check's 4cb1d34531). qa can close them on retest.
* **QA-913:** its expected fix is a column on `money_invoice` (who made the pay link), so a migration: not a bulk Minor; recommendation: its own row.
* **QA-923** (`front-office/public-sign/sign-page.tsx`, changed by open #6838) and **QA-1330** (`web/src/runtime/cases.tsx`, changed by open #7410): touch overlap; after those merge.
* QA-175, QA-187, QA-190, QA-258, QA-259, QA-260, QA-281: bulk lane C (#7425).

## Done when; stop after 3 tries
* Each row's check above exits 0 here and fails on main's code.
* `run-suites.sh --only` on the touched areas' suites exits 0.
* The reviewer agent's normal round says Approve on the head.
* Stop after 3 tries on any one bug, then drop it and say why here.

Mutation: QA-912 — put back the gross sum in `trust/reads.ts` (`netPaid` → `sum(p.amount_minor)`) → `check_fo7v_reversals.ts` QA-912 fails (30/31; run on main's reads: the request read paid 40000, Paid).

Docs read: none (no new library API)

## Explainer
What changed: in progress.
Why: open Minor rows of one kind (words people see on an error, and money paths that need a netted sum, a lock or a limit), the founder's ask of 16 Dec.
What could break: the trust request list and page, the prepared deposit request's actions, draft invoices under load.

## Checks and results
In progress.
