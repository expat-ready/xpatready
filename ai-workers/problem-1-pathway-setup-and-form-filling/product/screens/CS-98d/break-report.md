# CS-98d part 1: break report (permissions and state)

The item: CS-98d part 1, R1.98 (the employer's LMIA file: submit and decision). The branch is `claude/runtime-cs98d-decision`, tested at commit `a072cfc1`. API only.
How I tested: an in-process app built the same way as `tests/check_cs98d_lmia_decision.ts`, on the isolated database `xr_studio_rt_cs98d` (copy :4431). Each fixture has its own unique name. No model calls, US$0. The scratch script was not committed.
Sample users: user-R (Owner + Case Manager), user-O (Case Officer, holds neither key), cs98b-ro (Read only), user-S (sample-solo, another firm), and user-T (Case Manager), used only for the view.own call at service level.
Paths are under `prototype/studio/api/src/`. Line numbers are at a072cfc1.

## Must

**M1. A withdrawal and a decision (or a submission) at the same moment: the second one writes on the file the first one closed.**
`CorporateDecisions.locked` reads the case row, `status` included, *before* it takes `for update` (`case-delivery/corporate/decision.ts:130` reads, `:132` locks). The checks then use that old `c.status`: `:174` (submit) and `:212` (decide).
While a withdrawal holds the lock, a second request reads OPEN and waits. When it gets the lock it does not read the status again, so it writes on a file that is now CLOSED. The header comment says the opposite (`:125-126`: "the lock comes before every read of the file's state").
Reproduction: file of 2 positions, submitted. The order is forced by making `CaseClose.beforeCommit` sleep 1.5 s, so the withdrawal holds the lock. Then 400 ms later:
1. `POST /api/runtime/cases/:id/withdraw {"reason":"race","withdrawnOn":"<today>"}` gives 200.
2. `POST /api/runtime/cases/:id/corporate/decision {"outcome":"REFUSED","decidedOn":"<today>"}` was waiting on the lock. Expected 409 `CASE_CLOSED`. Actual **201**.
   After this, the case is CLOSED/WITHDRAWN with one `WITHDRAWAL` row and one `DECISION` row (REFUSED), plus a `lmia_file.decision.recorded` audit line. A withdrawn file now holds a decision.
3. The same race with `POST …/corporate/submission {"submittedOn":"<yesterday>","applicationNumber":"S","confirmWithoutSignOff":true}`. Expected 409. Actual **201**: a filing, a submission group and a filing record are written on a CLOSED file.
   An APPROVED decision in the same race happens to fail with 422 `MORE_THAN_REQUESTED`, "requested 0". The withdrawal had already set the positions to NOT_APPROVED, so the request only fails by accident.
The other order is safe: with the decision holding the lock, the withdrawal waits and then gets 409 `HAS_DECISION`. The brief names this concurrent case. The fix is to re-read the status after the lock, or to lock before the `findFirst`.

## Should

**S1. A case the viewer may not see can still be withdrawn or closed through the case's own routes.**
CS-K3 (case visibility) is applied by the corporate routes: `decision.ts:129-131` uses `caseScope`. Withdraw and close go through `case-close.ts:60-63` instead, which checks the firm only. That route now also runs the hook that lapses the positions (`decision.ts:103`).
Reproduction at service level, with session keys `show, view.own, submit, record-decision`, as user-T, who is not the file owner and has no team row (the team rows are user-O and user-R):
- `CorporateDecisions.submit` and `.view` both give 404, as they should.
- `CaseClose.view` gives 200 with the file. `CaseClose.withdraw` gives 200: the file is CLOSED, both positions become NOT_APPROVED, and `case.closed` is written with reason WITHDRAWAL.
This is out of reach today, because every seeded role holds `view.all`. It becomes live once a firm takes `view.all` away from a role. The code is case-close's, from before this item, but CS-98d makes the general withdraw the LMIA file's own Withdraw (AG-17-89).

**S2. After a withdrawal and a reopen, the file breaks its own rules.**
Reproduction:
1. Withdraw a file (200) and reopen it (200). `GET …/corporate/decision` gives `can.withdraw:false, can.submit:true`.
2. Despite that, `POST …/withdraw` gives **200**. The file now has 2 `WITHDRAWAL` rows and 2 `case.closed` events with reason WITHDRAWAL (`case-close.ts:179` counts DECISION rows only).
3. Reopen again, then `POST …/corporate/submission` gives 201. Then `POST …/corporate/decision {"outcome":"REFUSED"}` gives **201**. The file now holds 2 withdrawals and 1 decision.
4. An approval on that file answers 422 "1 positions approved, but this file requested 0": all positions stayed NOT_APPROVED after the reopen.
The view and the routes disagree, and nothing defines what a reopened, withdrawn LMIA file is.

**S3. A reopen leaves the lapsed positions lapsed, with no way back.**
Reproduction: decide APPROVED 2 of 2, then close (positions become `LAPSED`, LAPSED), then reopen (200).
- The positions stay `LAPSED`. `can` is `{submit:false, decide:false, withdraw:false}`.
- A decision gives 409 `ALREADY_DECIDED`. A withdrawal gives 409 `HAS_DECISION`.
- A second close gives 200 and writes a second `case.closed` DECISION. That second event is acceptable as a new close cycle.
The reopened file shows approved work as lapsed, so a decided file that is reopened can hold no live position. AG-17-86 lapses positions on close, but nothing restores them on reopen.

**S4. A decision date in the future is accepted.**
Reproduction: `POST …/corporate/decision {"outcome":"REFUSED","decidedOn":"2099-01-01"}` on a submitted file gives **201**. Submit refuses a future date (422 `SUBMITTED_IN_FUTURE`, `decision.ts:177`), but decide has no such check (`:216` checks only "before submission").

## Could

**C1. An uppercase position id is refused.**
`notApprovedPositionIds` with a valid uppercase UUID of a real requested position gives 422 `NO_SUCH_POSITION` (`decision.ts:233` compares case-sensitively). `removePosition` lowercases ids (`setup.ts:309`).

**C2. Another firm's file with a bad body answers 400, not 404.**
`POST …/corporate/decision {"outcome":5,"extra":1}` as user-S on firm A's file gives 400 INVALID, because the body is parsed before the firm lookup (`decision.ts:202`). An unknown id does the same, so nothing about the file leaks. Still, it does not literally follow "another firm's file answers 404".

**C3. The approve branch is "not REFUSED", not "APPROVED".**
`decision.ts:222-235` treats every outcome other than REFUSED as an approval: the positions move to APPROVED, but `positionsApproved` is stored as 0 unless the outcome is `APPROVED` (`:245`). This is harmless with today's two outcomes, but it would go wrong when a third Sample outcome is added.

## What held
- **Keys.** user-O (Case Officer) and cs98b-ro (Read only) get 403 on submit, decide, withdraw, close, reopen and the general decision. Nothing is written. GET gets 200 with `agent/case:show`. No token gets 401 on everything.
- **Another firm.** user-S gets **404** on all 7 routes (submit, decide, view, withdraw, close, reopen, general decide), never 403 or 200.
- **Malformed ids.** `not-a-uuid`, a uuid with a trailing `%20`, and an SQL fragment all give 404 before the body is read. The all-zero uuid gives 404 on GET (400 with a bad body, the same as any id). A non-LMIA case of the firm gives 404 on submit and view.
- **Body checks.**
  - These give 400 with the field named: `positionsApproved` as a string, 3.5, -1, 0, or 1e300; an extra `firmId`; `__proto__`; an array body; 201 ids (At most 200); ids that are not an array; 2026-02-30; a lower-case outcome; WITHDRAWN; a NUL in the note; a note of 2001 characters; `confirmWithoutSignOff` as "true"; a numeric or 61-character application number; a blank application number; 1899-12-31.
  - A 2 MB body gives 413.
  - A random document id gives 422 `NO_SUCH_DOCUMENT`.
- **Duplicate position ids.** These are deduplicated: 3 of 4 approved with `[p0,p0]` gives 201 with exactly one NOT_APPROVED.
- **Positions of another file.** 422 `NO_SUCH_POSITION`, with nothing written.
- **Approving more than requested (BR-9), by every route.**
  - 3 of 2 gives 422 `MORE_THAN_REQUESTED`.
  - The general `POST /cases/:id/decisions` on an LMIA file gives 409 `USE_LMIA_DECISION`, with or without an idempotency key, and writes nothing. Replaying a corporate key on the general route is also refused.
  - Adding a position after submission gives 409 `SUBMITTED`. A PATCH of `positionsRequested` gives 400.
- **Withdraw after a decision.** 409 `HAS_DECISION`, also after a reopen.
- **Submit on a closed file.** 409 `CASE_CLOSED`.
- **Double close or withdraw.** 3 concurrent withdraws give one 200 and two 409 `CASE_CLOSED`, with exactly one `case.closed` WITHDRAWAL. 3 concurrent closes give one 200, with exactly one `case.closed` DECISION.
- **Decide while holding the lock, against a withdrawal.** The withdrawal gets 409 `HAS_DECISION`. A withdrawal holding the lock against a reopen runs in order.
- **Reopen, then decide again.** 409 `ALREADY_DECIDED`.
- **Documents.** A document of firm B gives 422 `NO_SUCH_DOCUMENT`. The database also refuses a firm-B document on a firm-A subject (`case_evidence_document_firm_fill`). A document of another case in the same firm gives 422. A document of a sibling LMIA file of the same client (a different principal subject), sent twice, gives 422.

## Round 2 (head `f7885bd6`)

Same harness (in-process app as the check, database `xr_studio_rt_cs98d`, copy :4431, new fixtures per run, US$0); scratch script not committed. Run at 02:40 UTC: the firm's day (America/Toronto) was 2026-12-18 while UTC was 2026-12-19, so the day boundary was live. Lines are at f7885bd6.

**M1: closed.** `locked` now takes `for update` (id and firm) before any read (`case-delivery/corporate/decision.ts:130`), and submit and decide test the status read after it (`:177`, `:215`). Results, each with a 1.5 s hold before commit:
- Withdraw holds the lock, then a REFUSED or APPROVED decision waits: 409 `CASE_CLOSED`, no decision row, one `case.closed` WITHDRAWAL, stored step CLOSED. Withdraw holds, submit waits: 409 `CASE_CLOSED`, no filing record.
- Decide holds, withdraw waits: 409 `HAS_DECISION`. Submit holds, withdraw waits: both pass (withdrawing before a decision is allowed), the file is CLOSED and its positions are marked.
- Close vs decide: decide (1 of 2 approved) holds, close waits: close 200 after the decision, one `case.closed` DECISION, positions LAPSED/NOT_APPROVED. Close holds on a decided file, a second decide waits: 409 `CASE_CLOSED`. Close on an undecided file while a decide waits: close 409 `NOT_DECIDED`, decide 201.
- Unforced (no hold), 12 files, both orders of a general withdraw with a corporate decide: always exactly one wins, with no 500, no deadlock and no `CHANGED`. Both routes lock `runtime_case` first and touch positions only after that, so their lock order is the same. Reopen, close and view at once ×8: no 500.

**Must:** none. **Should:** none. **Could:**
- **R2-C1. A document id in upper case is stored as sent.** `POST …/corporate/submission` with `documentIds: [<doc id in UPPER case>]` gives 201, and `filing_record.filed_facts.documentIds` keeps `"B33A4125-…"` while the document's id is lower case (`decision.ts:195`). Anything that later compares these as text will miss it. The same id sent in both cases (`[UPPER, lower]`) gives 422 `NO_SUCH_DOCUMENT` ("No such document on this file"), which is wrong words for a duplicate: `new Set(wanted).size` counts 2 and the database counts 1 (`:148`).
- **R2-C2. The idempotency fingerprint is not normalised.** Positions are lower-cased for the check (`:237`) but not for the fingerprint (`:206`). Replaying the same key and the same positions with the ids in a different case gives 409 `IDEMPOTENCY_KEY_REUSED`. A byte-identical replay is fine (201, `replayed: true`), also through a lower-case path.
- **R2-C3. The general route answers an LMIA file with other words first.** `POST /runtime/cases/:id/decisions` checks the filing (404 "filing on this case", `case-close.ts:165`) and its submission (`:166`) before it asks the hook (`:167`). An unsubmitted LMIA file therefore gets 404 rather than `USE_LMIA_DECISION`. Nothing is written either way.

**What held**
- **The ownDecision hook (`case-close.ts:141`, `:167`).** On an LMIA file the general view gives `can.decide: []`, before and after submission. General decide gives 409 `USE_LMIA_DECISION`, and with upper-case case and filing ids 404, with no row written. On a case without a `corp_job`, `owns` is false, so behaviour is unchanged. `tests/check_csc1_close.ts` passes 55/55 at this head. That check does not load the corporate module, and this database has no ordinary case with a submitted filing, so "an ordinary case still gets a decision" was proved from the code, not end to end.
- **DECIDED_IN_FUTURE.** It uses the firm's day: `decidedOn` 2026-12-19 (UTC today, the firm's tomorrow) gives 422 `DECIDED_IN_FUTURE`, 9999-12-31 the same, and 2026-12-18 gives 201. Submitting on the firm's tomorrow gives 422 `SUBMITTED_IN_FUTURE`. A decision before the submission gives 422 `DECIDED_BEFORE_SUBMISSION`.
- **Upper-case ids.** The case id in upper case works for submit, view, decide (with upper-case position ids: 201, the right positions marked) and the general withdraw.
- **Permissions.** user-O on submit, decide, withdraw, close, reopen and general decide: 403 `MISSING_PERMISSION`. On the corporate and general views: 200 (read). user-S on all 8 routes: 404 `NOT_FOUND`. Nothing was written.
