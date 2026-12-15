# Review round 1: CS-98c part 1, the LMIA recruitment record (branch `claude/runtime-cs98c-recruitment`)

3 Important, 3 Nit, 0 Pre-existing

* Reviewed head: `c01953c8fbda611cb8e737f7453ea89be7cad442`, against `origin/main` 71280c0cf (`git diff origin/main..HEAD`, 11 files, +800/-12).
* Inputs read: root `REVIEW.md`, `product/rules/review-judgement-rules.md`, the task spec (`task-spec.py CS-98c`), the brief `design/briefs/CS-98c.md` (with Lead 4's amendment of 22 Nov), the PR body `qa/reviews/claude-runtime-cs98c-recruitment.pr-body.md`, the whole diff, and the code it calls (`summary.ts`, `step.ts`, `setup.ts` reads, `core.ts` guards, the `CaseDocument` model, `samples/lmia-rules.json`).
* This is a **risky PR** (REVIEW.md §5): it adds a schema migration. Every Important must be fixed, or resolved with a one-line reason, before Approve.
* Journey test: does not apply. The PR is API only, has no screen, and leaves :4400 unchanged. There is no journey score.

## What I ran

| Check | Result |
|---|---|
| `tsx tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c` (the isolated copy, never :4400) | **31/31 passed** |
| Scratch probe of `clockOf` (pure, no database): an ad run 1 Jan to 15 Feb 2027, then reposted on 1 Mar (still open), submitted on 10 Mar, Sample 28-day minimum in a 90-day window | `TOO_SHORT`; before submission it reads `day 9 of 28` |
| Same probe: a ONE_OF requirement over kinds a and b, with a posted 1 to 15 Jan and b posted 16 to 30 Jan | `minimum met` |

## What holds (checked, no finding)
* **Day counting and window arithmetic.** A day counts once it has passed (started 10 days ago reads day 10). An ended run's latest submission date is `end + window − min + 1`, and the submission-time `inWindow` count uses the same window (submission − window .. submission − 1). The test pins this at both edges: 2 Dec reads satisfied and 3 Dec reads expired. UTC calendar dates mean daylight saving cannot move a day.
* **Least advanced.** `PROGRESS` puts expired and too short first, then not started, running, window closing and minimum met. Ties break on the day/minimum ratio.
* **BR-8 (advertising never carries across streams).** The band comes from `bandOfCombination`, which reads the wage-threshold rows the way CS-98b's `proposal` does. A channel kind flagged for the other stream is refused with 400 `OTHER_STREAM` on add and on edit. Only `corp_recruitment_channel where caseId` is read, so a new file starts at "not started".
* **AG-17-30 (no candidate data outside the staff file).** No route is under `/api/portal`. Every route declares `PermissionKeys`, so the platform guard owns it, and `ConfigReadGuard` refuses a client Bearer token. `factsOf`, `summaryOf` and the warnings have no portal reader (grep). Audit lines name applicants by id and count only. `changed` lists keys, never values. The report prints only the file's fields, never the note.
* **Authorization and firm scope.** Every route uses `staffOf` plus `caseScope`/`caseScopeWhere` plus `firmId`. Channel and candidate ids are looked up only among this file's rows. Proof documents must belong to the same firm and to one of the case's participants (documents belong to the person in this model). The ad location must be the same client's and the same firm's.
* **Transactions.** Each write locks `runtime_case … for update` before it reads its facts, then writes exactly one audit line and calls `recomputeStep(tx, caseId)` in the same transaction. A closed file is refused. The same-name check runs under the lock, so two staff members cannot both add the same applicant. A render failure answers 502 and writes nothing.
* **Migration.** It adds four nullable columns. The composite foreign key `(firm_id, ad_location_id)` → `corp_employer_location(firm_id, id)` is backed by the existing `@@unique([firmId, id])`. The CHECK holds for every existing row, which is all nulls. Nothing is backfilled or rewritten. Prisma's default constraint name matches.
* **The Done-when tests would fail without the change.** Every test calls the new routes or the new pure functions, and the three mutations in the PR body each turn the suite red.

## Findings

1. **Important: logic error (an earlier qualifying run is dropped)**, `api/src/case-delivery/corporate/advertising-clock.ts:74-78` (`runOf` keeps only the latest run) and `:86-95` (`clockOf` judges only that run).
   **Problem.** A channel that already met its minimum inside the window and was later reposted after a gap gets a false CRITICAL `ADVERTISING_TOO_SHORT` at submission. Probe: a run from 1 Jan to 15 Feb (46 days, wholly inside the 90 days before 10 Mar), then a repost on 1 Mar, submitted on 10 Mar, reads `TOO_SHORT`. Before submission the file's clock goes back to "day 9 of 28", and if the repost ends early it reads "too short: ended at day 5". AG-17-23@616923e8 asks that the channel ran its minimum consecutive days *inside the window*, and the earlier run did. The brief's "a gap restarts the run" is about the count shown, not about discarding a run that already met the minimum.
   **Fix.** Make `runOf` return every run. At submission the requirement is satisfied if any run has at least `min` days inside the window. Before submission, judge the state on the best run (minimum met with the latest `latestSubmission`, or still open) and show "day X of Y" from the current run only while none has met the minimum. Add a pass and a fail for the repost case to DW1 or DW3.

2. **Important: logic error (ONE_OF merges different channels into one run)**, `api/src/case-delivery/corporate/advertising-clock.ts:59-65` with `:83` (`mine` = spans of any of the group's kinds, joined into one consecutive run).
   **Problem.** For a ONE_OF group, two different channels posted back to back (kind a for 15 days, then kind b for 15 days) count as one 30-day run and read "minimum met" (probe above). Neither channel ran the minimum. AG-17-23 is per channel: "each required channel SHALL run for at least … consecutive days". No row in the current Sample data is ONE_OF, so nothing is wrong today. But the contract allows ONE_OF (`contracts/library-corporate-rules.ts:35`), this PR adds the branch, and no test covers it.
   **Fix.** For a ONE_OF requirement, compute the run per kind, or per channel, and take the most advanced. Add a test with two kinds posted back to back that must read "too short" or "running".

3. **Important: silent deviation from the brief, and recruitment warnings shown under the wrong step**, `api/src/case-delivery/corporate/summary.ts:58` (recruitment warnings pushed into `f.warnings`) with `:81` (the `SET_UP` "Set-up warnings" item reads every warning) and `:86-87` (no new items).
   **Problem.** Lead 4's amendment to the brief says this row adds its file-summary items to `summary.ts`'s item table: channels, the clock's dates, candidates missing a reason, ads and offer. The PR adds none, and its Deviations section does not say so. The new warnings also land in the Set-up step's "Set-up warnings" item. As soon as a channel without proof is logged (`PROOF_MISSING`), the Set-up step turns back to In progress with "Open: PROOF_MISSING …", so the summary shows recruitment work as set-up work. `currentStep` is unaffected, because it takes the furthest started step.
   **Fix.** Either add the amendment's items under `ADVERTISING_RECRUITMENT`, with a recruitment-warnings item that reads `RECRUITMENT_CODES` and a Set-up item that leaves them out, and assert it in the test; or name the omission under Deviations and Questions so the Lead rules on it. In either case, keep recruitment codes out of the Set-up item.

4. **Nit: weak negative test**, `tests/check_cs98c_recruitment.ts:200-201`. The "case's client actor" call sends only `x-actor: user-P` with no session, and the "portal" call sends a made-up token. Both get 401 from any guarded route. The structural check (no `/api/portal` path) carries the claim. A real PF-4p client session token would prove the refusal itself.
5. **Nit: foreign key without an index**, `prisma/migrations/20261214120000_shared__cs98c_recruitment/migration.sql:11`. `(firm_id, ad_location_id)` has no index, so deleting or checking an employer location scans `corp_recruitment_channel`. Add `@@index([firmId, adLocationId])`. The table is small today.
6. **Nit: renaming skips the same-person check**, `api/src/case-delivery/corporate/recruitment.ts:215`. `PATCH …/candidates/:id` with `name` writes the new name without the same-name check, so renaming an entry to an existing applicant's name skips AG-17-26's "Same person?" offer. Run the same check for `name`, excluding the entry itself.

## Questions (left-out work, for the Lead's X-rows; P-582)
* Named in the PR and accepted as part 2: dated items and reminders for the two dates (AG-17-24, AG-17-73, CS-DL1's jobs), the job offer's check (AG17-OFFER), storing the report as a case document (AG-17-28, the PR's Question 3), the CSV import (X-20), and the after-submission "no channel active" MAJOR (CS-98d).
* The PR's Questions 1 to 3 (the four ad columns, DW6 standing in for Change stream, the report's document type) are for the tech lead. I have no objection to keeping the additive columns in this PR.

Verdict: Changes c01953c8fbda611cb8e737f7453ea89be7cad442
