# CS-98d part 2: Questions for the tech lead (19 Dec, cloud builder lane)

Branch `claude/runtime-cs98d-after`, started from PR 1's approved head (`claude/runtime-cs98d-decision`, fresh reviewer Approve at 02814a5a), as the brief says ("Start it when PR 1's code is approved on its branch").
Three parts of PR 2 need a schema or shared-port change. The brief says "No migration is expected: if one is needed, stop and ask", so these three wait. The other parts are built meanwhile: the officer contact log and its warning, the validity clock and its reminder, and Re-apply.

## Question for the tech lead 1: where the per-position processing fee comes from
- **Found:** AG-17 §5 (lines 487 and 501 of the AG-17 file) says the processing fee is "SA-1B-52's own fee table, extended with a per-position basis — not a separate AG-17 table". It is a reference table with a position-basis amount, exemptions and an effective-from date.
- **On main:** CS-98r's rule file has `wage_thresholds`, `prevailing_wages`, `advertising`, `restrictions`, `validity` and `reference_lists` (`contracts/library-corporate-rules.ts` TABLES). It has no fee table. The brief's "fee taken from CS-98r" has no row to read.
- **Options:**
  - (a) Add a `processing_fee` table to the corporate rule file. This touches the import, the stored `corp_rule_*` tables and a migration.
  - (b) Extend the release's government fee lines (SA-1B-52) with a per-position basis. This is the forms/configuration area's file.
  - (c) Build the fee line with no amount ("not known") until (a) or (b) lands.
- **Recommendation:** (c) now, then (a) as a small CS-98r row. The Sample label and the citation then live in the table like the other rows, and no value is typed into code.

## Question for the tech lead 2: how the fee is "offered" through ClientMoneyPort
- **On main:** `ports/client-money.ts` `ClientMoneyPort` has one method, `hasMoney`. Its own comment says a new required method breaks every literal, so a new need gets its own interface beside it (as `ClientMoneyDepositPort`).
- **Proposal:** a new `ClientMoneyFeeOfferPort.offerGovernmentFee(firmId, { companyId, caseId, quantity, unitMinor | null, currency, description, idempotencyKey })` in `ports/client-money.ts`, with its fake and a contract test. The real adapter (a GOVERNMENT_FEE line on the employer's draft invoice, never taxed) is FO-7b's to write. The LMIA file binds the fake until then. The row says "ClientMoneyPort (fake until FO-7b)".
- **The decision needed:** this adds an interface to the money lane's shared port file. That file needs that lane's OK, or yours.
- **Recommendation:** yes to the new interface and its fake in this PR. Leave the adapter to FO-7b. P-603 money rules stay untouched.

## Question for the tech lead 3: where the refusal's root cause is stored
- **On main:** the pack's answer list exists (`REFUSAL_ROOT_CAUSE`, CS-98r). No column holds the chosen code. `case_decision` has `note` only, and `corp_job` has nothing for it.
- **Options:**
  - (a) A nullable `refusal_root_cause_ref` on `corp_job`. This is an additive migration on the runtime lane's own table.
  - (b) Keep it in the decision's audit line only. It is then not queryable, which AG17-3's board filters and AG-17-41 would want later.
- **Recommendation:** (a), as one small additive migration that you read. Until then the notes go in `case_decision.note` and the category waits.

## Question for the tech lead 4: what Re-apply copies (review p2 I4)
- **The requirement:** AG-17-41 says "Copy from a previous LMIA" covers job details, positions, answers and employer documents.
- **Built:** the job details and the number of positions (all Requested, no worker). Recruitment is never copied (BR-8).
- **Not built:**
  - The questionnaire answers: CS-98s3a's employer questionnaire, not on main.
  - The employer documents: AG-9-39 "offer from an earlier file", a documents-lane row. The firm's copy list is AG-17-96 rule 2's one-click offer.
- **Recommendation:** each of those rows adds its own copy step to Re-apply when it lands. Re-apply stays one route.

## Question for the tech lead 5: officer contact's "dated task for the file owner" (review p2)
- **Built:** a contact with a response deadline shows as "Answer the officer" on the file's summary, due that day, in What's next. Once the decision is recorded the item reads done.
- **The gap:** no task row (PF-29's tasks) and no notification. There is no "answered" mark either: the item stays in progress until the decision.
- **Recommendation:** accept the summary item for Release 1, and add a task through PF-29's task port when that port is offered to the case side.

## Question for the tech lead 6: "Fee: awaiting request" (breaker p2)
- **The requirement:** AG-17-42 / US-24 asks that recording the submission create a "Fee: awaiting request" government step, with a MAJOR only once a logged due date passes unpaid.
- **Why it can be built now:** it needs no fee amount.
- **Recommendation:** a small follow-up row on the summary items (no schema: a government step needs a place to store its due date and status, so it may need one; to check first).

## Notes (no decision needed unless you disagree)
- **The reminder kind:** the validity reminder uses the existing kind `case-milestone-deadline`, because a new kind needs a `web/` label and the brief forbids `web/` files. A later row should give it its own kind and label.
- **Late reminders (breaker p2 C3):** reminder days already passed when the decision is recorded are not sent late. This is the same rule as the stage and recruitment reminders.
- **Two clocks (review p2 N3, breaker C5):** the view and officer-contact dates use the server's day in the firm's zone; the reminders use the injected clock (demo clock fixture). This is the same pattern as part 1.
- **Re-arming the validity reminders (fresh review p2):** when arming the reminders fails after an approval (the port answers an error), the failure is logged and the decision stands; nothing arms them again later. Recommendation: a sweep row (as CS-DL1 part 4's), or a re-plan on the file's next write; not here.
- **One live re-application per file (fresh review p2 I1):** while a re-application of a file is open, Re-apply from that file answers it whatever the key (other job details: 409 `REAPPLICATION_OPEN`); a caller's key is scoped to the earlier file.
