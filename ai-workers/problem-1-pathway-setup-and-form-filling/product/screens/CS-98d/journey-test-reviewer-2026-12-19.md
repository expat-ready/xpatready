# CS-98d part 1: journey test, reviewer role, 19 Dec 2026

Commit `a072cfc129b0bf7eb83c3a550f572f6cc427ddf9` (branch `claude/runtime-cs98d-decision`). API only, no screen, so this test walks
the journeys through the API on the isolated copy (port 4431, database `xr_studio_rt_cs98d`), never :4400. No model call, US$0.
The probe scripts were scratch files outside the repository.

## Journeys (personas from AG-17 §10: Owner or RCIC holds agent/case:submit and agent/case:record-decision; a Case Officer does not)
1. **Main path, RCIC:** open an LMIA file with 4 positions → Submit without sign-off → the one confirmation → Submit confirmed → record Approved, 3 of 4, choosing the one "Not approved" → close the file with a reason. Held: 201 each time, positions `APPROVED, NOT_APPROVED, APPROVED, APPROVED`, then `LAPSED, NOT_APPROVED, LAPSED, LAPSED`; `case.closed` once with reason DECISION; the stored step is Submitted → Decision → Closed.
2. **Alternate, refusal:** submit, then record Refused. Held: every Requested position is Not approved and the named worker is unlinked; the file stays open (AG-17 §6.A).
3. **Alternate, worker named before filing:** approve all 4. Held: that position becomes Worker assigned (§6.B), and the others become Approved.
4. **Withdraw before submission:** Held: the file is Closed WITHDRAWN, positions are Not approved with the worker unlinked, and `case.closed` is written once with reason WITHDRAWAL.
5. **Error, bad input:** 5 of 4 (422 MORE_THAN_REQUESTED); 3 of 4 with no position chosen (422); a refusal naming positions (422); a submission date in the future (422); a 61-character application number, a count sent as a string, or an unknown field (400); an id that is not a UUID (404). Held.
6. **Wrong role:** a Case Officer submits, decides or withdraws → 403. Firm B → 404 on submit and on the read. Held.
7. **Recovery:** the same decision sent again with its idempotency key → replayed, with no second row; the same key with a different body → 409 IDEMPOTENCY_KEY_REUSED. Held.
8. **Two tabs (break it):** two decisions at the same moment → one 201 and one 409 ALREADY_DECIDED. Held. **A decision and a Withdraw at the same moment → both succeed, 12 of 12 runs.** The file ends CLOSED WITHDRAWN with a REFUSED decision row. **A Submit and a Withdraw at the same moment → both succeed, 6 of 6.** The withdrawn file gets a submitted filing. See review I1.
9. **Across the boundary:** the case page's general Decision panel (`GET /runtime/cases/:id/decisions`) on a submitted LMIA file offers `can.decide: [filingId]`, but its route always answers 409 USE_LMIA_DECISION. See review I2.
10. **Reopen (break it):** withdraw, reopen, submit, then approve 4 → 422 "this file requested 0". The new read says `can.withdraw: false` while the withdraw route would accept. See review N1, N2 and Q1.

## Data underneath
Checked by SQL after each step: one `filing_record`, one `case_decision` per decision, `corp_job.positions_approved`, position status and worker, one audit line per write (with no application number in it), and `module_event` `case.closed` written once. The suites for CS-98b (49/49), CS-98c (55/55) and case close (55/55) still pass.

## Score out of 10
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1–4 complete; 31/31 in `tests/check_cs98d_lmia_decision.ts` |
| Next step obvious | ½ | The new read's `can` flags are correct on the main path, but the general panel offers a decide action that always fails (journey 9), and `can.withdraw` is wrong after a reopen |
| Plain words | 1 | Every refusal is a plain sentence with its field; the one confirmation is a question |
| Feedback and state | 1 | Each answer carries the stored step and the positions |
| Correct data | ½ | Correct on every single request; the decision/withdraw and submit/withdraw races corrupt the file (journey 8) |
| Error recovery | 1 | Idempotent replay; 409s say what to do |
| Accessibility and screen sizes | N/A | API only (CS-98s2 owns the screen) |
| Speed | 1 | The whole 31-check run, five files, takes a few seconds |
| Visual quality | N/A | API only |
| Trust and sources | 1 | `sample: true`; the outcomes are case-close's Sample list; no immigration value is typed in |

**7 of the 8 applicable criteria (8.8 out of 10 when scaled), no criterion at 0: a pass on the score.** The review's verdict still rests on its Important findings. The quickest way to raise the score is to fix I1 (correct data) and then I2 (next step obvious).

## Not tested
No browser, axe or screen sizes (no screen in this PR). No intended user's unaided walk. The signed-off Submit path cannot be reached until CS-98s3b exists.
