# CS-98d part 1: fresh review of the whole head (root REVIEW.md §6), submitting an LMIA file and recording its decision (API only)

Commit `02814a5a048873394834ff4e3675c4edfcefd71d`, branch `claude/runtime-cs98d-decision`.

I had no earlier round on this PR. I read the whole diff (`git diff origin/main...646d1aa`) and formed my own view before reading `review.md` and `break-report.md`.

While I was writing this review, the head moved one commit to `02814a5`. That commit changes one line of the test: `tests/check_cs98d_lmia_decision.ts:199` now casts `cc as unknown as { beforeCommit?: unknown }` to clear a type error. It does not change behaviour, and I reran the check at `02814a5` (41/41). The whole review below therefore stands for `02814a5`.

This is a **risky PR**: it touches permissions (`agent/case:submit` and `agent/case:record-decision`). I checked it against:
* the brief `night/briefs/2026-12-19-2.md`, PR 1 section, on `origin/lead/2026-12-18-l21b`;
* the CS-98d backlog row on that branch;
* AG-17-35, -36, -39, -85, -86 and -89, BR-9 (approved positions never more than requested), and AG-17 §6.A and §6.B;
* the reviewer's judgement rules (`product/rules/review-judgement-rules.md`).

**0 Important, 3 Nit, 1 Pre-existing**

## Runs (isolated copy on port 4431, database `xr_studio_rt_cs98d`; never :4400; US$0, no model call)
* `tests/check_cs98d_lmia_decision.ts 4431 xr_studio_rt_cs98d`: **41/41 passed** at both 646d1aa and 02814a5.
* `tests/check_csc1_close.ts` (its own scratch database): **55 passed, 0 failed**.
* A scratch probe on the same harness (not committed) held 6 of 6:
  * a decision dated before the submission gets 422 DECIDED_BEFORE_SUBMISSION;
  * the same idempotency key sent again with the position id in upper case is replayed, with one row;
  * the Case Officer can read the file (200) and is offered no decision;
  * firm B gets 404 on close;
  * closing after a 3-of-4 approval leaves three positions LAPSED and one NOT_APPROVED, with one `case.closed` DECISION.
* Journey test, reviewer role: `journey-test-fresh-reviewer-2026-12-19.md` scores **9.4 of 10** (7.5 of the 8 criteria that apply, no criterion at 0). This is the one journey score for this check.
* Not rerun here: `check_cs98b_lmia_setup.ts` and `check_cs98c_recruitment.ts` (round 1: 49/49 and 55/55; the diff does not touch their files), and `check_csw3_firm_scope.ts` (its census count moves 86 → 87, and PROVEN 72 → 73). CI runs all three.

## What the diff does, checked line by line
* **Keys.** `routes.ts:73-89` adds one controller:
  * Submit uses `agent/case:submit`, the decision uses `agent/case:record-decision`, and the read uses `agent/case:show`. No key is new.
  * Withdraw and close stay on case-close's routes, which already use `agent/case:record-decision`, as AG-17-89 asks.
* **The firm comes from the session.** `locked()` (`decision.ts:127-138`) takes `for update` on the case row by id and `ctx.firmId`. It then reads the case through `caseScopeWhere` plus `ctx.firmId`, and then calls `factsOf`. Another firm's file, a case the viewer may not see, and a non-LMIA case all answer 404, never 403. Firm B is tested on submit, on the decision and on the read.
* **Two requests at the same moment.** Every write in `decision.ts`, and every action in case-close, locks the same `runtime_case` row first. Status, submission and decision are read only after that lock (`:178`, `:216-219`).
  * Two decisions at once: one wins, and the other is refused in plain words (tested).
  * A withdraw racing a decision or a submit: exactly one wins (tested with a held lock).
* **BR-9 (approved positions never more than requested).**
  * `:234` refuses an approved count above the positions still waiting and above `positions_requested`.
  * `:238-241` makes staff choose exactly (requested − approved) positions as "Not approved", and only from this file's waiting positions.
  * Ids are lower-cased and de-duplicated as they are read (`:48`).
* **Position moves follow §6.B.** A Requested position with a worker becomes Worker assigned. A position marked Not approved loses its worker (AG-17-85).
* **Lapse on close (AG-17-86).** `caseCloseHooks.onClose` runs inside case-close's own transaction, after the case is set CLOSED, on both withdraw and close (`case-close.ts:187`, `:203`). On a case with no `corp_job` it does nothing.
* **`case.closed` is written once, by case-close only**, with reason WITHDRAWAL or DECISION. A second withdraw or close gets 409 (tested).
* **Other rules held:**
  * no immigration value is typed in: the outcomes are the Sample list `DECISION_OUTCOMES`, and the read answers `sample: true`;
  * no migration;
  * the audit lines leave out the application number (AG-7-95).

## Deviations from the brief, accepted
* **Files outside the brief's touch list.** The PR body must name all three (never deviate silently).
  * `case-close.ts` gains a hook registry. The lapse has to run inside the existing withdraw and close transactions, and the hooks keep corporate code out of `case-close.ts`. One shared check (`ownDecision`) drives both the general decision route and its view's `can.decide`, so the two cannot disagree.
  * `check_csw3_firm_scope.ts` gains the census entry that every new file reading a case table needs.
* **Sign-off.** `signOffOf` returns null until CS-98s3b builds the sign-off record, so every Submit asks its one confirmation. This meets AG-17-35 and AG17-D46: one confirmation, never a CRITICAL warning.
* **A decision does not close the file.** This follows AG-17 §6.A: Decision → After decision → Closed.

## Nit
**N1.** `prototype/studio/api/src/MODULE.cases.rows/CS-98d.md:1` says the hook is `beforeDecide`, but the code calls it `ownDecision` (`case-close.ts:48`); it was renamed in round 1 (I2).
* Bug class: stale doc.
* Fix: replace "beforeDecide before a decision row" with "ownDecision (the general decision route and its view leave an LMIA file to its own route)".

**N2.** `api/src/case-delivery/corporate/decision.ts:236-237` produces "1 positions approved, but only 0 of …" (seen in the check's own output).
* Bug class: plural wording.
* Fix: `${n} position${n === 1 ? "" : "s"} approved`.

**N3.** Two refusals have no test in the check: DECIDED_BEFORE_SUBMISSION (`decision.ts:222`), and the document check (`:145-150`), which refuses a letter or submitted document not belonging to this file's people with 422 NO_SUCH_DOCUMENT. Both were proved only by hand (my probe, and the breaker's "What held"). Neither is on the row's acceptance list, so this does not block.
* Bug class: untested refusal.
* Fix: add one fail line each to `tests/check_cs98d_lmia_decision.ts` (a decision before the submission date; a letter document from another case or another firm), each checking that no row is written.

## Pre-existing
**P1.** Case-close's general withdraw and close check the firm but not CS-K3 visibility (who may see a case): `api/src/case-close.ts:63-72` (`locked`) has no `caseScopeWhere`. A staff member of the same firm who cannot see a case can still withdraw or close it if they hold the key.
* This is the breaker's S1, and it was already on main. The diff only adds the lapse hook inside that path.
* Bug class: missing visibility check.
* For a later row; not fixed here.

## Earlier rounds, read after my own pass
* Round 1's I1 (status read before the lock) and I2 (the general panel offered a decision its route refused) are both fixed at the root. I found the same code correct on my own reading.
* The breaker's M1 (the same as I1), S4, C1, C2, C3, R2-C1 and R2-C2 are closed at this head. I confirmed R2-C2 (the idempotency fingerprint) with my probe.
* R2-C3 is left open, and I accept that. On an LMIA file that is not yet submitted, the general decision route answers 404 before it reaches USE_LMIA_DECISION. Nothing is written either way.

## Questions for the tech lead (left-out work, P-582; not findings, and none blocks this PR)
* **Q1.** A reopened LMIA file keeps its positions Not approved or Lapsed (terminal in §6.B). Its read then offers `can.decide: true`, and only a refusal can pass. Should reopen be refused for LMIA files, or should it restore the positions? Either way it needs a row.
* **Q2.** Close leaves CASE_LINKED and WORKING positions untouched. Are they "still-open" under AG-17-86, or does CS-98e's lapse own them?
* **Q3.** AG-17-88's decision correction (AG-7-58) is now refused on both routes; which row builds it? The signed-off Submit path also needs its test, in CS-98s3b.
* **Q4.** AG-17 line 1279: a refused file stays in Decision while its outcome-driven pack items are open, and then closes (AG17-D63). Nothing closes it yet. PR 2 (refusal and Re-apply) or a later row should own this.
* **Q5.** `MODULE.cases.md` is 41 lines on main (pre-existing).
* **Left to PR 2, as the brief splits the row:** the officer contact log, the warning when no channel is active, the validity clock and its reminder, the refusal cause and Re-apply, and the fee line.

## Judgement rules (REVIEW.md §9)
No breach of 12 (every file in the diff belongs to the row), 80 (no account, key or purchase) or 99 (plain words; the one slip is N2).

## Not checked
* CI on the PR: the PR is not open and is held until Sun 20 Dec 20:00 IST.
* The Lead's own full read of the diff, which the brief requires for permissions.

Fresh reviewer: Approve 02814a5a048873394834ff4e3675c4edfcefd71d
Verdict: Approve 02814a5a048873394834ff4e3675c4edfcefd71d
