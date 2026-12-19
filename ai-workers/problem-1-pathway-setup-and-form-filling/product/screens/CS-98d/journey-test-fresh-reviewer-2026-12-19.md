# CS-98d part 1: journey test, fresh reviewer, 19 Dec 2026

Commit `02814a5a048873394834ff4e3675c4edfcefd71d` (reviewed at 646d1aa; the one later commit changes one cast in the check, which still passes 41/41) (branch `claude/runtime-cs98d-decision`). The PR is API only and has no screen, so I walked the journeys through the API on the isolated copy (port 4431, database `xr_studio_rt_cs98d`), never on :4400. No model call, US$0. I wrote the journeys before I read the earlier reports. The probe script was a scratch file outside the repository.

## Journeys (personas from AG-17 §10: the RCIC or Owner holds agent/case:submit and agent/case:record-decision; the Case Officer does not)
1. **Main path, RCIC:** open a 4-position LMIA file, then Submit without sign-off. The file asks its one question (409 SIGN_OFF_MISSING). Submit again with the confirmation (201, step Submitted). Approve 3 of 4 and choose the one "Not approved" (201, step Decision). Close with a reason (200). The positions end as `LAPSED, NOT_APPROVED, LAPSED, LAPSED`, and `case.closed` is written once, with reason DECISION. **Held** (check, plus my probe on a fresh file).
2. **Alternate, refusal:** every Requested position becomes Not approved, the named worker is unlinked, `positions_approved` is 0 and the file stays open (AG-17-85, §6.A). **Held.**
3. **Alternate, worker named before filing:** approving all 4 makes that position Worker assigned (§6.B). **Held.**
4. **Withdraw before submission:** the file is Closed WITHDRAWN, its positions are Not approved with the worker unlinked, and `case.closed` is written once with reason WITHDRAWAL. **Held.**
5. **Error, bad input:**
   * 5 of 4 approved: 422 MORE_THAN_REQUESTED.
   * 3 of 4 with no position chosen: 422.
   * A refusal that names positions: 422.
   * A submission or decision dated in the future: 422.
   * A decision dated before the submission: 422 DECIDED_BEFORE_SUBMISSION (my probe; the check has no test for it, see review N3).
   * **Held.**
6. **Wrong role and wrong firm:**
   * The Case Officer gets 403 on submit, decide and withdraw, and 200 on the read, which shows `can.decide: false`.
   * Firm B gets 404 on submit, decide, the read and close (my probe), never 403.
   * **Held.**
7. **Recovery (retry after a lost answer):** I sent the same decision again with the same key and the position id in upper case. It was replayed (201, `replayed: true`) with one row. The breaker's R2-C2 is fixed: the fingerprint now reads the normalised ids. **Held.**
8. **Two tabs:** two decisions at once give one 201 and one 409 ALREADY_DECIDED. A withdraw that holds the lock makes a waiting decision, or a waiting submit, answer 409 CASE_CLOSED, and nothing is written. **Held.**
9. **Across the boundary:** the case page's general Decision panel shows `can.decide: []` on an LMIA file, and its route answers 409 USE_LMIA_DECISION. So staff are never offered an action that fails. **Held.**
10. **Reopen (break it):** I withdrew a file and then reopened it. Its positions stay Not approved, yet the read offers `can.decide: true`, and the only decision that can pass is a refusal. This is the known Q1 (open question 1 on reopening), not something this diff adds.

## Data underneath
After each step I read the database: one `filing_record`, one `case_decision` per decision, `corp_job.positions_approved`, each position's status and worker, one audit line per write with no application number in it, and `module_event` `case.closed` written once. Both suites passed: `check_cs98d_lmia_decision.ts` 41/41 and `check_csc1_close.ts` 55 passed, 0 failed.

## Score out of 10
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 4 complete end to end |
| Next step obvious | ½ | The `can` flags match the routes on every path except a reopened LMIA file (journey 10, Q1) |
| Plain words | 1 | Every refusal is a sentence that names its field, and the one confirmation is a question. One slip in grammar: "1 positions approved" (review N2) |
| Feedback and state | 1 | Each answer carries the stored step and the positions |
| Correct data | 1 | Every row is right after each journey, including under both race orders |
| Error recovery | 1 | Retries replay safely, and each 409 says what to do next |
| Accessibility and screen sizes | N/A | API only (CS-98s2 builds the screen) |
| Speed | 1 | The 41-check run takes seconds |
| Visual quality | N/A | API only |
| Trust and sources | 1 | The read answers `sample: true`. The outcomes come from case-close's Sample list, and no immigration value is typed into the code |

**7.5 of the 8 criteria that apply, which is 9.4 out of 10 scaled. No criterion scored 0, so this is a pass.** The quickest way to raise the score is a Lead decision on Q1 (reopening an LMIA file).

## Not tested
* No browser, axe accessibility scan or screen sizes, because the PR has no screen.
* No unaided walk by an intended user.
* The signed-off Submit path cannot be reached until CS-98s3b (the sign-off record) exists.
* My document probe did not run because my scratch insert did not match the table. Document scoping rests on the code (`decision.ts:145-150`) and the breaker's checks by hand.
