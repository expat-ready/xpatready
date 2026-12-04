# Review: R1.34 exporters (PR branch `claude/runtime-r134-exporters`), round 1

Reviewed commit `747ab7d91112da505f1ef8bae173d23c5998ae05`, full diff `git diff origin/main...747ab7d91`, under root `REVIEW.md`.
This is a runtime PR with no screen, so there is no journey test and no journey score. The screen is PF-26s, j_34.

**2 Important, 3 Nit, 0 Pre-existing**

Risk (REVIEW.md §5): the exporters only read data. They change no money, permission, schema, migration or CI. So this is not a §5 risky PR. Backlog row CS-X1 marks it "breaker: yes (personal data)", so rule 3 (only this person's data) gets the most weight below.

## What I ran
All commands ran from `prototype/`, against PostgreSQL on 127.0.0.1:54329, never :4400.
- `tests/check_csx1_export.ts`: exit 0, 9 passed.
- `tests/check_pf26_services_money_export.ts`: exit 0, 17 passed.
- Mutation in a scratch worktree: I removed `firmId` from the case-client query. "firm A's person asked for in firm B's scope" turned FAIL, so the firm wall on the case side is really tested.
- Probe for Important 1: I added, to the CSX1 seed, a task and a decision (`REFUSED`) on the **spouse's own filing**. The exporter put both into the client's package: `["SPOUSELEAK refused" x3, "SPOUSELEAK task" x3]`. The task count went from 3 to 6.
- Probe for Important 2: I added one `fo_assessment_fact` row with role `SPOUSE` under the person. The contract's own `exporterCases` check failed with "no family member's rows", and `assessment-answers` went from 2 to 4.

## Findings

### 1. Important: the case side puts the spouse's filing tasks and decisions into the client's package
`api/src/case-export/exporter.ts:45` (`decisions` on each case) and `:64` (`caseTask` by `caseId` only)
- **Bug class:** scope too wide (rule 3, family member swept in).
- **What happens:** decisions and tasks are read for the whole case. A `case_decision` or `case_task` that belongs to a filing only the spouse or a dependant is on comes in too. That is the spouse's own refusal or approval, or a task about their papers.
- **Why it matters:** this breaks rule 3 in the port header (`ports/person-export.ts`: "never a family member, never another person on the same case") and SA-11-40. It also contradicts the file's own header ("a spouse or dependant on the same case … is never swept in").
- **Why the tests miss it:** CS-X1's "a spouse on the same case is not in it" passes only because the seed has no task or decision on the spouse's filing. The probe above shows the leak.
- **Fix:** compute `filingIds` before these reads.
  - Keep a decision only when `filingId` is null (a whole-case withdrawal) or is in `filingIds`.
  - Keep a `case_task` only when `filingId` is null, or is in `filingIds` (and the same for an `itemId`'s filing).
  - Add a seed row with the `Family…` marker on the spouse's filing, so `exporterCases` fails without the fix.
- **Not part of this fix:** case notes (`:67`) and `plat_task` on the case cannot be split by filing. They stay a question for the Lead (Q-a).

### 2. Important: the services section exports the spouse's assessment answers
`api/src/front-office/person-export/services.ts:40`
- **Bug class:** scope too wide (rule 3, family member swept in).
- **What happens:** `fo_assessment_fact` is read by `personId` alone. Its schema (`prisma/schema/front-office-assessment.prisma:36`, "One canonical answer of a person (or their spouse)", key `(firm, person, role, key)`) stores the **spouse's** Qualifier answers under the principal's record with `role = SPOUSE`. They all go into `assessment-answers`.
- **Why the tests miss it:** the seed writes only `PRINCIPAL` rows (test `:99`). With one `SPOUSE` row added, the port's own `exporterCases` "no family member's rows" check fails.
- **How live it is:** FO-15b, which writes these rows, is not on main yet, so the leak is latent. The query is still new in this PR and wrong against the schema.
- **Fix:** add `role: "PRINCIPAL"` to the where clause and a `SPOUSE` seed row carrying the family marker. If the Lead wants spouse answers kept (they were given by this client), record that as an explicit decision in the header, and never leave them in silently.

### 3. Nit: the rule-9 "fail" line is a tautology
`tests/check_pf26_services_money_export.ts:86-88`
- **Bug class:** test proves nothing.
- **What happens:** the line builds `fake` and checks that a key missing from `EXPORT_COLUMNS` is missing from `EXPORT_COLUMNS`. That is always true. The real guard is the equality at `:78`, which does fail on a new column.
- **Fix:** run the same comparison as `:78` against `fake`, and expect a mismatch.

### 4. Nit: "paid to the person" still carries row ids from the other person's ledger
`api/src/client-money/person-export.ts:53`
- **Bug class:** partial redaction.
- **What happens:** `personId` and `companyId` are dropped, but `caseId`, `invoiceId`, `trustRequestId`, `paymentId`, `movedFromEntryId` and `correctsEntryId` stay. These are ids from the other party's own rows. They are ids only, with no names.
- **Fix:** keep the payment facts (amount, currency, kind, refund fields, payee fields, reason, dates) and drop the other party's row ids.

### 5. Nit: the same helpers are copied into three files
`drop`, `plainRow` and `plainValue` appear in `case-export/exporter.ts:28-32`, `front-office/person-export/services.ts:24-28` and `client-money/person-export.ts:22-29`.
- **Bug class:** duplicated helper.
- **Fix:** move them into one shared place, such as `ports/person-export.ts` beside `checkAnswer`, so later exporters convert dates and counters the same way.

## Checked and fine
- **Firm scope.**
  - Every front-office and money read goes through `firmScope`.
  - On the case side, `case_client` and `case_note` filter by firm explicitly, and `case_document`, `plat_file` and `plat_task` do too. Mutation-tested above.
  - Tables with a nullable `firm_id` are reached only through firm-scoped case ids or subject ids (participants, answers, filings, family links). The family link's to-party must share the firm (schema key).
  - A `case_client` whose `firm_id` is still null is missed rather than leaked. That is the safe direction.
- **The principal choice.** `case_participant.role = 'principal'` is the client, enforced as one principal per case by `trg_case_participant_principal`. Subjects are unique per participant, so answers, rows, group answers, documents, UCI records and corrections are the client's own. Mutating away the role filter would let the `Family…` marker in.
- **Credentials.** These are dropped and tested by a key regex plus a value search:
  - the signer's link, code and session hashes;
  - the pay-link token hashes on invoices and trust requests;
  - the conflict check's `matches` (as `matchCount`);
  - `filed_facts`;
  - the document's `path` and `storageKey`, unless the file is CLEAN.

  `fo_booking_token` is not read. `stripePaymentIntentId` and `stripeRefundId` are provider ids, not secrets.
- **Rule 9.** `columns.ts` places every column of FO-9b's inventory. Two are named LATER (complaints, portal account) and pinned by the test.
- **Registration.** `features.ts` loads every file in `features/`, the test drives the real `useFactory`, and `missingModules` is empty. The 503 opens by design.
- **Builder's decision 1** (CLEAN documents as `{key, sha256}` references) follows AG-2-93 rule 4, "documents and assessments (as references)". I accept it.

## Questions for the Lead (left-out work, REVIEW.md §1)
- **a. Case-wide notes and platform tasks.** `case_note` and `plat_task` rows on a case are exported whole, though a note can be about the spouse. Should they be kept as case data the client may see, or marked "Unconfirmed: no counsel" and decided by the founder?
- **b. Documents on the case's application subject.** Documents uploaded on the `case` subject are left out, along with the application-level answers the builder already names in Q3. The PR body does not name them.
- **c. A person who is a spouse or dependant on another client's case.** If that person is later an `fo_person`, nothing on the case side links the participant to them, so their own answers there are never exported. This needs a row once CS-K1 links participants.
- **d. Filing artefacts.** Fee receipt files, signed scans and sign steps of the person's filings are not in the case section.
- **e. The PR body's own questions.** Q1 (qa's probe expects 503), Q2 (complaints and portal account) and Q3 (application answers) stand as written.

Reviewer: Changes 747ab7d91112da505f1ef8bae173d23c5998ae05

## Round 2

Reviewed head `703f42f991d2e6abf0662a06198c2cff55a9ce94`. Diff only (P-277, P-293): `git diff 747ab7d91..870d462e` (fixes e8fd5b203 and 870d462e) plus `git diff 870d462e..703f42f9 -- prototype/` (typing only). The later commit 623a9d81 only adds the breaker's round 2 to `break-report.md`, with no prototype change. Not a REVIEW.md §5 risky PR: the exporters only read data.

**0 Important, 0 Nit, 0 Pre-existing**

### What I ran
All commands ran from `prototype/`, against PostgreSQL 127.0.0.1:54329, never :4400.
- `tests/check_csx1_export.ts`: exit 0, 11 passed.
- `tests/check_pf26_services_money_export.ts`: exit 0, 19 passed.
  - Both ran on code equal to 703f42f: the main checkout's working tree held exactly the 870d462e..703f42f typing change.
- **Do the seeded fail cases catch the old bugs?** I copied the new tests onto 747ab7d91 in a scratch worktree (now removed).
  - CS-X1: 5 FAIL. These were the spouse-filing decisions and tasks, the Make principal swap (the package held the mate's answers, documents and filing), and the contract's "no family member's rows".
  - PF-26: 5 FAIL. These were the SPOUSE assessment answers (4 instead of 2), the `meetingLink` (the line for break finding 6), and the paid-to-person allow-list (`balanceAfterMinor` 987554, `seq`, `caseId` and the linked ids present).
  - Each fix is pinned by a test that goes red without it.
- **Type check** (`tools/typecheck.mjs`, as CI's `types` job):
  - 870d462e alone had 3 new errors in this PR's files: `services.ts:41`, where `role: string` is not the enum, and `check_pf26…ts:140` (`video` was untyped).
  - 703f42f fixes all three.
  - The 8 errors left (`ajv` and `@anthropic-ai/sdk` in `p2/` and `contracts/`) come from packages missing in my local copy. They are not in this diff.

### Round-1 findings
| Round 1 | Where | Status |
|---|---|---|
| Review Important 1: spouse filing decisions and tasks (= break 3) | `case-export/exporter.ts:73-74,83` | **Fixed.** `case_task` keeps `filingId` null or one of the person's filings. Decisions are filtered the same way through `mine`. Seeded in CS-X1. |
| Review Important 2: SPOUSE assessment answers (= break 4) | `front-office/person-export/services.ts:41` | **Fixed.** `role: "PRINCIPAL"`. A SPOUSE seed row is added. |
| Review Nit 3: the rule-9 tautology | `tests/check_pf26…ts:80-96` | **Fixed.** One `unplaced()` guard runs for both the real inventory and `fake`. The fail line now expects exactly `fo_new_table.person_id`. |
| Review Nit 4: paid-to-person row ids (= break 2 Major) | `client-money/person-export.ts:44-47` | **Fixed** by an allow-list `select`. `caseId`, `seq`, `balanceAfterMinor`, the linked ids, `payeeCompanyId` and the picked-other-funds fields are gone. Every field kept is the payout's own. |
| Review Nit 5: duplicated helpers | (none) | Left as a question for the Lead in the PR body, as allowed for a Nit. |
| Break 1 Blocker: Make principal swap | `case-export/exporter.ts:49-57` | **Fixed.** See the notes below the table. |
| Break 6 Minor: booking `meetingLink` | `services.ts:52-53` | **Fixed.** The video keeps `provider`, `externalMeetingId` and `voidedAt` and drops the link. Seeded. |
| Break 5 Minor (company retainer) and 7 Minor (25 MB) | (none) | Left as questions for the Lead in the PR body. Not code, and not reopened here. |

Notes on the Make principal fix (break 1):
- The client subject now comes from `engine/runtime/filing-changes.ts` `clientPersonOf`. That is the app's own rule, the one `api/src/runtime.ts:218-229` `peopleOf` and `clientSubjectOf` use.
- It reads the `make_principal` rows of the person's cases. The CS-X1 swap seed proves the client keeps their own answers, 2 documents, 1 filing and 1 decision, and that nothing of `Mate…` is in the package.

### New leaks probed (none found)
I called `clientPersonOf` directly on the edge cases below and read the exporter. In every case the result is the client or nobody, never a family member.
- **Swapped back (two `make_principal` rows):** the earliest swap's `other` wins, so the client stays the original person.
- **No participants:** the result is `undefined` and every section is empty.
- **No principal and no swap:** `undefined` again, so the package gets nothing from the case. It never picks the spouse.
- **A swap row with a null `other_subject_id`:**
  - The rule falls back to the current principal, the same as the runtime does.
  - `applyChange` always records `other` for `make_principal` (`filing-changes.ts:51`), so the app cannot write such a row.
- **The swap's `other` is no longer a participant:**
  - The runtime falls back to the principal. The exporter instead gets no subject for that case.
  - That loses the person's own data rather than leaking someone else's, which is the safe direction. No participant-delete path exists in `api/src`.
- **Several cases in one Set:** `case_participant.subject_id` is `@unique` (subjects are per case), so a subject that is the client on one case can never match a spouse's row on another.
- **Removed `CLIENT_ROLE` export:** nothing else imports it (grep).

**Verdict: Approve.** No open Important.

Reviewer: Approve 703f42f991d2e6abf0662a06198c2cff55a9ce94

## Round 3 (diff-only, firm scope)

This round covers a push made after the round-2 Approve. Under P-293 that push gets a diff-only review and counts as a round. The tech lead asked for it (Lead 18 on #4936). I read only `git diff 703f42f99..8f5e1c0152 -- prototype/` (3 files: `api/src/case-export/exporter.ts`, `tests/check_csx1_export.ts`, `tests/check_csw3_firm_scope.ts`) and raise nothing outside it.

**0 Important, 1 Nit, 0 Pre-existing.**

### What I ran
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_csx1_export.ts` on 8f5e1c0152 (PostgreSQL 127.0.0.1:54329): **13 passed, 0 failed**.
- I made a scratch `git worktree add --detach` at 703f42f99, copied in the new `check_csx1_export.ts` and ran it: **11 passed, 2 failed**. The two new lines fail on the old code ("CS-W3 census, Lead 18" and "R2-1"), so both tests go red without the fix. I removed the worktree afterwards (`git worktree list` shows only the main checkout, and its status is unchanged).
- `bash tests/fixtures/csw3/csw3-spike.sh census` (from studio) reports `files: 68`, including `api/src/case-export/exporter.ts`. `ALLOW` holds 68 distinct entries, and the census set equals the ALLOW set in both directions. The `ALLOW.length === 68` assertion and the "68 with CS-X1" history agree. The written reason (`check_csw3_firm_scope.ts:306-311`) follows the form of the earlier entries.
- `tsc -p api/tsconfig.json --noEmit` reports no errors, so the `answerScope` relation filter type-checks.

### The ask, checked
1. **Every case-table read names `s.firmId`** (`exporter.ts:47-86`). This covers case_client, runtime_case, the case's `stages`, `decisions` and `milestones` includes (`:49-50`, `where: inFirm`), case_participant (`:55`), filing_change (`:56`), filing_applicant (`:73`), filing (`:74`), filing_person_record (`:77`), filing_record_correction (`:78`), case_task (`:82`) and party_relationship (`:86`). case_document, plat_file, plat_task and case_note already named it. The answer tables (`:66-69`) have no firm_id. `answerScope` reads them through `subject: { participant: { firmId, caseId in } }`. That is right against `prisma/schema`: `ClientCanonicalAnswer`, `ClientFactRecord` and `ClientGroupAnswer` each have `subject AnswerSubject`, and `AnswerSubject.participant CaseParticipant?` is a one-to-one relation (`case_participant.subject_id @unique`), so the shorthand relation filter is valid. The test shows it keeps the client's own rows (`WallOwn… answer` is present).
2. **No legitimate rows dropped:**
   - case_stage, case_decision and case_milestone: firm_id is NOT NULL.
   - case_participant and case_task: `case_cases_firm_fill` runs ALWAYS, and the column has a CHECK NOT NULL (`20261202030000`).
   - filing, filing_change and filing_applicant: `case_filings_firm_fill`, with a backfill in `20261126090000`.
   - filing_person_record and filing_record_correction: `case_submission_firm_fill`, with a backfill in `20261201155900`.
   - Each of these fills from runtime_case or filing, and runtime_case.firm_id has been NOT NULL since `20261126160000`. So every row the app writes carries its case's firm.
   - party_relationship is the one exception. It fills from its from-party (`case_cases_party_firm_fill`, ALWAYS), and `20261203063000` says a party with no firm keeps its links empty until the CS-W4 sweep. Such a link is now left out. The app never writes one: both `party.create` calls in `runtime.ts` (`:377`, `:533`) set firmId. Only suite seeds do. I accept this: an empty-firm link cannot be shown to be this firm's, and CS-W4 owns the gap.
3. **Breaker R2-1 (client per case and subject):**
   - `clientOf` is keyed `${caseId}:${subjectId}` (`:59-62`), so a stray change on case X naming case Y's spouse matches nobody.
   - Pinned by the new red/green line (`check_csx1_export.ts:155-163`).
   - This also corrects my round-2 "Several cases in one Set" note: `subject_id @unique` alone did not cover a change row that names another case's subject.
4. **Breaker R2-2 (order of swaps):**
   - The read now orders by `changedAt`, then `id` (`:56`), the same order as `runtime.ts:97`.
   - `clientPersonOf` sorts by the millisecond ISO string with a stable sort, so ties keep the database order. Fixed.

### Findings
#### R3-1. Nit: the R2-2 order has no test (missing regression test)
- **Where:** `tests/check_csx1_export.ts`. No line seeds two `make_principal` rows in the same millisecond. If the `orderBy` at `exporter.ts:56` were dropped, every line would still pass.
- **Fix:** seed two swaps with the same `changed_at`, where the lower id names the former principal, and check that the package holds the former principal. That is the breaker's G2b attempt.
- **Root cause or symptom:** root cause (the read's order). Optional for a Nit.

The firm-B line (`:144-154`) plants only a filing and a filing_change. The database's ALWAYS fill triggers refuse firm-B rows on the other tables, and composite `(…, firm_id)` keys back the filing children. I am not raising this as a finding.

**Verdict: Approve.** No open Important. Not a risky PR (no money, permissions, schema or CI change).

Reviewer: Approve 8f5e1c01527eaacfc6204f7d4ed9b4097f7714ed

## Round 4 (diff-only, merge of main)
Reviewed: merge commit `76df601189095239a72b9f03c676bf98c7776163` (parent 1 = branch head `963498604b`, parent 2 = main `d08be584ad`, merge base `a914b787be`). Only what the builder resolved, against the last approved head `8f5e1c015`.

**0 Important, 0 Nit, 0 Pre-existing.**

### What I checked
1. **Merge vs main** (`git diff 76df60118^2 76df60118`): 16 files under `prototype/` and 5 outside. I compared it line for line with the branch's own diff (`git diff a914b787be 76df60118^1`). They match except for the two census lines in `tests/check_csw3_firm_scope.ts`. Outside `prototype/` the two diffs are identical: `.mergify.yml`, the PR body and comments, `break-report.md` and this file. Nothing of main's shows as removed.
2. **Merge vs branch** (`git diff 76df60118^1 76df60118 --stat`): 173 files, +7462/-177. This is the same stat as main's own changes since the merge base (`git diff a914b787be 76df60118^2 --stat`). The full diffs differ only in the same two census lines, so all of main's changes are carried and none was dropped or edited.
3. **Census resolution** (`tests/check_csw3_firm_scope.ts:306-319`):
   - ALLOW holds both `case-export/exporter` (the branch's) and `documents/reupload-ask` (main's).
   - The branch's comment paragraph (`:306-311`) is kept.
   - The count reads "… 68 with CS-D1 part 3's re-upload ask, 69 with CS-X1)", with `ALLOW.length === 69`.
   - `bash tests/fixtures/csw3/csw3-spike.sh census` lists 69 files. ALLOW has 69 entries, all unique. The set compare is empty both ways: no census file is missing from ALLOW, and no ALLOW entry is missing from the census.
4. **Re-run:** `check_csx1_export.ts` passed 13/13 (exit 0) on its own scratch database `xr_studio_csx1_*` on PostgreSQL 127.0.0.1:54329. I did not touch :4400. The builder's other runs (CS-W3 firm scope 48/48 on :4499, the R1.34 walk 5/5, the PF-26 and FO-9b suites, typecheck) I did not repeat. Only the census line changed in the resolution, and my census set compare covers it.

### Note for the merge (not a finding)
After my round-3 Approve, commit `6f29e4f65e` added one `.mergify.yml` scope line: `studio/api/src/case-export/*.ts`, card api-cases. It follows the same pattern as the `documents/*.ts` line above it and covers the new folder. This makes the PR a merge-rules change. My round-3 line "not a risky PR (… no CI change)" therefore no longer holds for the PR as a whole. Under LR-133 (risky PRs) and CLAUDE.md, the founder merges it. The builder's hand-over (`963498604b`) already says so. The line is outside this round's resolved diff, and I raise nothing on it.

**Verdict: Approve.** No open Important.

Reviewer: Approve 76df601189095239a72b9f03c676bf98c7776163
