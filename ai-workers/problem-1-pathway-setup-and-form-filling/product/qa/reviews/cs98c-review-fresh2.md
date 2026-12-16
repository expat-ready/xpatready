# CS-98c part 1: second fresh review of PR #7083 (REVIEW.md §6)

1 Important, 0 Nit, 0 Pre-existing

* Head reviewed: `9211aefcb15bbe39cfcd13e311035410540a4c5a` (branch `claude/runtime-cs98c-recruitment`). I read the whole PR (`git diff origin/main...9211aefcb1`, 15 files, +1037/-17) as a reviewer with no earlier round on it. I read the earlier reports (r1, r2, fresh) only so that I would not repeat their findings.
* `git diff af522e383c..9211aefcb1 --stat` changes three files, all records: the PR body, the PR comments and `cs98c-review-fresh.md`. There is no code, schema or test change since the last fresh review.
* **Risky PR** (REVIEW.md §5): it adds a schema migration. Every Important must be fixed, or resolved with a one-line reason, before Approve.
* Journey test: does not apply. The PR is API only, has no screen (CS-98s1 is next) and does not change :4400, so there is no journey score.

## What I ran
| Check | Result |
|---|---|
| `tsx --tsconfig api/tsconfig.json tests/check_cs98c_recruitment.ts 4699 xr_studio_rt_cs98c` in a scratch worktree at 9211aefcb1 (isolated copy, never :4400 or the demo database) | **38/38 passed**, exit 0 |
| Scratch probe, pure (`recruitmentWarningsOf`): three flagged, rejected applicants with no reason (A, B, C), then a different set of three (A, B, D) | Both give `REJECTION_REASON_MISSING` fingerprint `56ef9cb7009f8d9e97250d46`, the same value |

## What holds (checked, no finding)
* **The clock's arithmetic** (`advertising-clock.ts:73-117`). I worked through these by hand: a day counts once it has passed; an ended run's latest submission date is `last + window − min + 1`; the submitted check counts `[max(start, S − window), last]`, which gives the same edge (2 Dec satisfied, 3 Dec expired); runs are counted per kind; the best valid run wins. A channel that starts today reads "day 0 of N". Round 1's I1 and I2 stay fixed.
* **BR-8 (advertising never carries across streams), AG-17-30 (no candidate data outside the staff file), firm scope.** Every route goes through `reach()` with `caseScopeWhere` and `firmId`, and has PF-4 keys. Nothing sits under `/api/portal`. Audit lines carry ids and counts only. The report leaves out the note.
* **Transactions.** Each write runs `select … for update` before `factsOf`, then the closed-file refusal, exactly one audit line and `recomputeStep`, all in one transaction. The report renders before it writes its audit line.
* **Migration** (`20261215040000_shared__cs98c_recruitment`). It is additive: four nullable columns, an index, a composite foreign key to `corp_employer_location(firm_id, id)` (unique there), and a CHECK that every existing row passes. `firm_id` comes from the existing `app.firm_id` default, so the composite key is scoped to the firm. No API code deletes or updates an employer location, so the new `ON DELETE RESTRICT` breaks no current path.

## Findings

1. **Important: logic error, a stale waiver (the fingerprint omits the facts it waives).** `api/src/case-delivery/corporate/advertising-clock.ts:154` (`REJECTION_REASON_MISSING` detail is `{ count }` only); `:139` (`RecruitmentFacts.candidates` carries no id).
   **Problem.** The house rule for passes (`prisma/schema/case-corporate.prisma:268`) says: "A pass holds for the warning as it was (its fingerprint): a changed fact raises it again." This CRITICAL's fingerprint hashes only the number of applicants missing a reason. Say staff waive it for applicants A, B and C. Later they record C's reason, and D (flagged, rejected, no reason) is logged. The count is still 3, so the fingerprint is the same and the old waiver covers D without anyone seeing it. The "Rejection reasons" and "Recruitment warnings" items read PASSED, and the report goes out with D's reason blank. This breaks AG-17-27 / BR-7 (a reason is mandatory for each flagged applicant) with no open warning. The probe above shows the identical fingerprint. `PROOF_MISSING` (`:151`) already does it right: it fingerprints the sorted channel ids. The same cause appears in a smaller form at `:157`: `AD_DIFFERS`'s detail holds the ad's value but not the job's. A waiver of "ad wage differs" therefore survives a change to the job's wage when the ad still differs.
   **Fix.** Add `id` to `RecruitmentFacts.candidates` (`summary.ts` already passes the full rows). Set the detail to `{ candidates: missing.map(c => c.id).sort() }` and keep `count` in the message. Add the job's value to `AD_DIFFERS`'s detail. Add a test: waive the combined CRITICAL, swap one flagged applicant for another, and expect the warning to be open again (the old code keeps it passed). DW4's `detail.count === 3` assertion moves to the id list's length.

## Questions (left-out work, for the Lead's X-rows; P-582)
* No new left-out work. The list from the PR body and the earlier rounds still stands: reminders on the two dates (AG-17-73, CS-DL1), the CSV import (X-20), the job offer's check (AG17-OFFER), and storing the report as a case document (AG-17-28, Question 3). The earlier Nits (r2 7 and 8; fresh N1 to N3) remain for part 2 and are not repeated here.

**Verdict: Changes.** One Important is open on a risky PR (a migration). It needs a fix with a failing test first, or a one-line reason the Lead accepts.

Reviewer: Changes 9211aefcb15bbe39cfcd13e311035410540a4c5a
