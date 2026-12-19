# CS-98d part 1 review, round 1: submitting an LMIA file and recording its decision (API only)

Commit `a072cfc129b0bf7eb83c3a550f572f6cc427ddf9`, branch `claude/runtime-cs98d-decision`. Read under root `REVIEW.md` as a **risky PR**: it touches permissions (agent/case:submit and agent/case:record-decision). I checked it against the brief (`night/briefs/2026-12-19-2.md`, PR 1), the CS-98d backlog row, AG-17-35/-36/-39/-85/-86/-89, BR-9 (approved positions never more than requested) and AG-17 §6.A and §6.B.

**2 Important, 2 Nit, 0 Pre-existing**

## Runs (isolated copy on port 4431, database `xr_studio_rt_cs98d`; never :4400; US$0)
* `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: **31/31 passed**.
* Regression suites from the brief's "Done when": `check_cs98b_lmia_setup.ts` 49/49, `check_cs98c_recruitment.ts` 55/55, `check_csc1_close.ts` 55 passed, 0 failed.
* Race and break-it probes (scratch scripts, not committed): see I1. Journey test: `journey-test-reviewer-2026-12-19.md`, which scores **7/8 applicable (8.8 of 10 scaled)**.

## Important
**I1. A decision or a submission at the same moment as a Withdraw: both succeed.** Bug class: **stale read before the lock (A622)**.
`api/src/case-delivery/corporate/decision.ts:130` reads the case row, including `status`, *before* the row lock at `:132`. `submit` (`:174`) and `decide` (`:212`) then check that stale `c.status`. The comment at `:125-126` ("The lock comes before every read of the file's state") is not true for `status`. While `case-close.ts`'s withdraw holds the lock, the decision request reads OPEN, waits, takes the lock after the withdraw commits, and still sees OPEN. The `ALREADY_DECIDED` check looks only at `kind = DECISION`, so a WITHDRAWAL row does not stop it.
Reproduced on the copy. I fired a Withdraw and a Refused decision at once on a freshly submitted file: **12 of 12 runs gave 200 and 201**. Each file ended `CLOSED`/`WITHDRAWN` with both a WITHDRAWAL row and a REFUSED DECISION row. I fired a Withdraw and a Submit at once on a fresh file: **6 of 6 runs both succeeded**, so a withdrawn, closed file got a submitted filing and filing record. This breaks AG-17-89 and AG-7-50 (withdraw only *before* the decision). The new check's "two decisions at the same moment" test passes only because the second request re-reads `case_decision` after the lock.
Fix: check the status read after the lock (`f.case.status` from `factsOf`, which runs after `:132`), or take the `for update` before the scoped `findFirst`. Then add a pass and a fail to the check: a Withdraw raced against a Refused decision, and against a Submit. Exactly one may succeed.

**I2. The case page's general Decision panel offers a decision on an LMIA file that its route always refuses.** Bug class: **view flag out of step with its route**.
Before this PR an LMIA file had no filing, so `GET /runtime/cases/:id/decisions` offered nothing. Now Submit writes a filing (`decision.ts:187-190`). The general view at `api/src/case-close.ts:138` lists it in `can.decide`, yet the same file's `POST …/decisions` is refused by the new `beforeDecide` hook (`case-close.ts:164`, 409 USE_LMIA_DECISION). The view's own contract (`case-close.ts:102`: "the same checks as decide/withdraw/close/reopen below, made here once so the screen holds no copy") is broken. `web/src/runtime/cases.tsx:648` mounts `CaseDecisionPanel` for every case, and `case-decision.tsx:158` shows a Decide control whenever `can.decide` includes the filing.
Reproduced: on a submitted LMIA file the view answered `{"decide":["<filingId>"],"withdraw":false,"close":true,…}`.
Fix: let the hook registry answer the view too. For example, add a `decidesElsewhere(tx, caseId)` hook that empties `can.decide`, or have the view run the same `beforeDecide` predicate. Add one assertion to the new check: the general view of a submitted LMIA file has `can.decide: []`.

## Nit
**N1.** `decision.ts:164`: `can.withdraw` adds `!withdrawn` (any WITHDRAWAL row ever). On a reopened, withdrawn file the read says false, but case-close's withdraw route counts only DECISION rows and would accept. Bug class: view flag out of step with its route. Fix: drop `!withdrawn`. `open && !d` is the route's rule.
**N2.** `decision.ts:229`: the refusal names the count of positions still waiting as "requested". After a withdraw and reopen it reads "this file requested 0" on a 4-position file. Fix: say "N positions are still waiting for a decision" when that count differs from `positionsRequested`.

## The builder's design choices
1. **One filing on the principal, in a one-filing FAMILY group, with its filing record, at Submit (no migration).** Accepted. It reuses the case side's records, as the row asks. `case-prepare.ts:180` writes nothing for a combination with no filing rule, so there is no clash with `submission_group_one_family` today (no real corporate combination exists on the copy to say more).
2. **`signOffOf` returns null, so every Submit asks the one confirmation.** Accepted. It meets AG-17-35 and AG17-D46 (one confirmation, never a CRITICAL), and the signed-off path is left to CS-98s3b, which waits on this PR. The signed-off path has no test yet (Q3).
3. **The decision does not close the file.** Accepted. It is right by AG-17 §6.A (Decision → After decision → Closed); `case.closed` is written once by withdraw (WITHDRAWAL) or close (DECISION), and this is tested.
4. **On close: REQUESTED* → NOT_APPROVED (worker unlinked), APPROVED/WORKER_ASSIGNED → LAPSED, CASE_LINKED/WORKING untouched.** Accepted for this PR. It matches AG-17-85 and AG-17-86 and keeps AG17-D63's dated reminders. Whether CASE_LINKED and WORKING count as "still-open" is Q2.
5. **Approving a REQUESTED_WITH_WORKER position gives WORKER_ASSIGNED.** Accepted. §6.B says exactly this (RequestedWithWorker → WorkerAssigned), and the requirements come before the row's shorter wording. The PR body should say so (never deviate silently).
6. **`caseCloseHooks` in `case-close.ts` (outside the brief's touch list).** Accepted. AG-17-86's lapse has to run inside the existing close and withdraw transactions, and the hook keeps `case-close.ts` free of corporate code. The PR body must name this deviation.

## Permissions (risky-PR reading)
No new key. Submit uses `agent/case:submit` and the decision uses `agent/case:record-decision`; both refuse a Case Officer with 403, as Withdraw does through case-close. The read uses `agent/case:show`. The firm comes from the session (`ctx.firmId` and `caseScopeWhere`), and firm B gets 404 on submit and on the read. No number is typed into the code: the outcomes are the Sample list and the response carries `sample: true`. The review judgement rules (12: every file in the diff belongs to the row; 80: no account, key or purchase): no breach.

## Questions for the tech lead (left-out work, P-582)
* **Q1. Reopening an LMIA file.** The existing reopen route reopens a withdrawn or closed LMIA file, but its positions stay Not approved or Lapsed (terminal in §6.B). Such a file can be submitted again and never approved. AG-17 §6.A has no reopen except AG-17-88's "a closed file is reopened first". Should reopen be refused for LMIA files, or restore positions? This needs a row.
* **Q2.** Should AG-17-86 "every still-open position" include CASE_LINKED and WORKING? The PR leaves them for CS-98e's lapse rules (AG-17-50, -51).
* **Q3.** AG-17-88's decision correction (AG-7-58) is now refused on both routes (ALREADY_DECIDED, USE_LMIA_DECISION). Which row builds it? The signed-off Submit path also needs its test in CS-98s3b.

**Not checked:** CI on the PR (the PR is not open; held until Sun 20 Dec 20:00 IST); the breaker's pass. No screen is in scope.

Verdict: Changes a072cfc129b0bf7eb83c3a550f572f6cc427ddf9
