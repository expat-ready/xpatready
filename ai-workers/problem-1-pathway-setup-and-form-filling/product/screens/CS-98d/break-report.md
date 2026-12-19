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

## Part 2, round 1 (87e4414c)

Diff attacked: `64319841..87e4414c8a` (officer contact, the "no channel posted" MAJOR, the validity clock and its reminders, Re-apply). API only. The harness is the same: an in-process app built as `tests/check_cs98d_lmia_decision.ts`, with the part 2 fixture stream, on `xr_studio_rt_cs98d` (copy :4431), with new fixtures per run, a FakeClock and fake jobs and notifications, and no model calls (US$0). The scratch script was not committed. It ran at 03:2x UTC, when the firm's day (America/Toronto) was 2026-12-18. Lines are at 87e4414c, under `prototype/studio/api/src/`. Grades: Must, Should, Could.

**Must:** none.

**Should**
- **P2-S1. A decision sent with an upper-case case id arms reminders that never fire.** The decide handler passes the raw path id to `afterDecision(id)` (`case-delivery/corporate/routes.ts:91`). `sync` builds the job key and payload from that id (`after.ts:80`, `:114`). The job's `run` then compares that key with the plan for the stored lower-case id (`:129`), so the keys never match and it returns 0. Reproduction: a submitted file on the cited stream, then `POST /runtime/cases/<ID IN UPPER CASE>/corporate/decision {"outcome":"APPROVED",…}` gives 201. Two jobs are queued with keys `corp-validity:8AF6AB6E-…`. `planOf(id)` gives `corp-validity:8af6ab6e-…`. `run(job)` gives **0 people told** for both jobs. The same decision sent with a lower-case id tells 4. Nothing re-arms it later, so the validity end passes with no reminder. Part 1 round 2 made upper-case ids a supported path. The fix is to use `out.decision`'s case id, or to lower-case the id.
- **P2-S2. Re-apply is offered and works on a file that is OPEN again.** `reapplyReason` reads only the newest `case_decision` row (`after.ts:218-222`) and never looks at `status` or at a reopen. Reproduction 1: withdraw a file (200), reopen it (200). `GET …/after` gives `reapply.can:true`, and `POST …/reapply {"copyFromPrevious":true}` gives **201**. The earlier file stays OPEN and can still be submitted and decided, so one employer now has two live LMIA files for the same job. Reproduction 2: refuse a file, close it, reopen it, then Re-apply gives **201** in the same way. AG-17-41 says "after refusal or withdrawal". A reopened file is no longer refused or withdrawn in any sense the user sees.
- **P2-S3. A second Re-apply from the same file silently drops the new job details.** The default key is `reapply:<earlier case id>` (`after.ts:245`). `openFile` replays by key alone, without comparing the body (`case-delivery/corporate/setup.ts:213`). Reproduction: Re-apply from a refused file (201, file N1). Then send `{"copyFromPrevious":true,"job":{"hourlyWageMinor":9999,"positionsRequested":7}}`. The answer is **201** with `created:false`: file N1 again, with the old wage and 2 positions. It also happens on a real path. A withdrawn file is reopened, submitted and refused again. A Re-apply with a different job (`copyFromPrevious:false`, a new wage, 1 position) answers the first re-application, still holding its old job. The caller gets a 201 that looks like a success. A body that differs should give 409 (as the `IDEMPOTENCY_KEY_REUSED` rule in part 1 does), or the key should include the decision id.

**Could**
- **P2-C1. Different keys open several files from one refusal.** Two concurrent Re-applies with `idempotencyKey` `key-…1` and `key-…2`, and then a third, open **3 files with 3 `REAPPLICATION_OF` links** to one refused file. The plain double click is safe (see What held). Nothing limits a refusal to one re-application.
- **P2-C2. A retired stream gives the wrong words.** `after.ts:235` finds the combination by key without `retiredAt`, so `STREAM_NOT_RELEASED` never fires for a retired stream. Reproduction: set `retired_at` on the stream, then Re-apply gives 400 `REASON_REQUIRED` ("say why you chose this stream"). The plain answer would be "no longer released".
- **P2-C3. Lead times that have already passed are dropped with no catch-up.** `validityRemindersOf` keeps only `on >= today` (`after.ts:85`), and `sync` skips a time already passed (`:113`). Reproduction: submitted 2026-03-01, approved with decision date 2026-03-25. The clock is RUNNING and ends 2026-12-25, with reminders on 11-25 and 12-18. **0 jobs** are queued, so nobody is ever reminded of an end date 7 days away. A decision recorded on a reminder day after 09:00 also loses that day's reminder. This is consistent with AG-13-14 ("a day passed tells nobody"), but a letter is often entered late. Product to decide.
- **P2-C4. The officer contact text has loose limits.** `respondBy: "9999-12-31"` gives 201, and "Answer the officer" is then due 9999-12-31. A `channel` of only zero-width spaces (U+200B) gives 201. `by: "Officer \u202Egnp.exe"` (a right-to-left override) gives 201. `badText` blocks control characters only (`after.ts:46-47`).
- **P2-C5. Two clocks.** `locked` takes today from `new Date()` (`after.ts:167`), which the view and officer contact use. The reminder plan uses the injected clock (`:101`, `:113`; the demo clock under `CLOCK_FIXTURE=on`). On a copy with the fixture clock, the clock state the view shows and the reminders armed are computed on different days.
- **P2-C6. Re-apply's field errors name the opening's fields.** `{"copyFromPrevious":false,"job":{}}` gives 400 with `fields: {locationId}` rather than `job.locationId`, so a form cannot map the error to the panel's `job` field.

**What held**
- **Keys and firm walls.**
  - user-S (sample-solo) gets **404** on `GET after`, `POST officer-contacts` and `POST reapply`. A bad body from user-S gives 400 before the firm lookup, the same as part 1's C2, and nothing leaks.
  - cs98b-ro (Read only) gets 403 on Re-apply.
  - user-O (Case Officer) gets 200 on `GET after` and 403 `MISSING_PERMISSION` on officer contact.
  - user-O **holds `agent/case:create`** (seed `prisma/migrations/20261114015002_pf3_platform_tables/migration.sql:576`), so Re-apply gives 201. This is correct: US-23 is the Case Officer's story ("When I choose 'Re-apply', Then a new file starts…", AG-17 v0.17 :1174). Not a finding.
- **Re-apply bodies.**
  - Both bodies are strict: an extra top-level key and `job.firmId` both give 400.
  - `job.clientActor` and `job.idempotencyKey` are overwritten: the new case has actor `user-P` and the given key.
  - These give 400: another firm's `locationId` (INVALID), a non-corporate `combinationId` (NOT_CORPORATE), 501 positions, and `duties` of 100,000 characters.
  - Another corporate stream of the workspace is accepted, as a new file on that stream.
- **Re-apply state and concurrency.**
  - These give 409 `NOT_REAPPLICABLE`: an unsubmitted file, an approved file, and the new open file itself.
  - 4 concurrent Re-applies with the default key give one new file and one link, and all 4 answers name the same file.
- **A crash between the opening and the link.** The file was opened with key `reapply:<id>` and no link, as if the link step had died. A Re-apply then answers that same file (`created:false`) and writes exactly one link and one audit line.
- **Reminders.**
  - A job given another firm's id tells 0. A firm id in upper case tells 2 (it is normalised). A payload that does not parse tells 0.
  - On a closed file the job tells 0. After a reopen, a job still in the future tells again, which is correct.
  - A second `sync` queues nothing.
  - There is no LMIA decision correction (the general route answers `USE_LMIA_DECISION`), so "a job after a correction" cannot happen yet.
- **Date edges.**
  - `addMonths` clamps correctly: 31 Jan + 1 gives 28 Feb (29 Feb in 2028), 31 May + 9 gives 28 Feb, 29 Feb + 12 gives 28 Feb.
  - 09:00 America/Toronto gives 14:00Z before the March and November changes and 13:00Z in between, both sides correct.
- **Officer contact.**
  - These give 422 with the field named: `on` before the submission (`CONTACT_BEFORE_SUBMISSION`), in the future (`CONTACT_IN_FUTURE`), and `respondBy` before `on`.
  - These give 400: 2026-02-30, year +275760, 2001 characters, a NUL, whitespace only, an extra `firmId`, and an array body.
  - 2000 Japanese characters and 1500 emoji give 201. An upper-case case id gives 201. 3 concurrent posts write 3 rows.
  - A decided file gives 409 `ALREADY_DECIDED`, and its "Answer the officer" item becomes DONE. A withdrawn file gives 409 `CASE_CLOSED`. A withdrawn and reopened file, submitted and undecided, accepts the contact, which agrees with its `can.logContact`.
- **NO_CHANNEL_ACTIVE.** These cases were checked:
  - A channel that ends today counts as posted.
  - A channel that starts tomorrow, or no channel at all, raises one MAJOR.
  - `warnings/NO_CHANNEL_ACTIVE/acknowledge` with its fingerprint gives 200, and the warning then shows as passed.

**The money questions (`questions-pr2.md`), judged:** all three are accurate and properly asked.
- Q1: `contracts/library-corporate-rules.ts:41` TABLES has no fee table. Option (c), a fee line saying "not known" until there is a table, keeps every value out of the code.
- Q2: `ports/client-money.ts:202-216` already sets the pattern: a new port interface beside `ClientMoneyPort`, because a required method would break every literal of that port. The proposed `ClientMoneyFeeOfferPort` follows it, and the lane's sign-off is correctly named.
- Q3: `REFUSAL_ROOT_CAUSE` exists only as an answer list (`prisma/schema/library-corporate-rules.prisma:38`), and no column stores the chosen code. Option (a) is right.
- Gap: none of the three mentions US-24's "Fee: awaiting request" item, or its MAJOR when a due date passes unpaid. That item needs no fee amount, so it could be built now.

**About the code tested:** every run used the committed `87e4414c` code; the new cases' keys were `reapply:<id>`. After the last run (03:24 UTC), an uncommitted edit appeared in this working tree: `after.ts`, with the default key `reapply:<id>:<links+1>` and the stream lookup done only on copy, and `after-checks.ts`, with lapse end dates in the fingerprint. I did not test it.
- From reading it: P2-S3's "later Re-apply answers the old file" would be fixed. A changed body sent under the same count would still be replayed silently.
- P2-S1, S2 and C1 to C6 are untouched by it.

## Part 2 round 3 at 447f3a6f

Diff attacked: `1cab9258..447f3a6f`: the refusal root cause (`PUT …/corporate/refusal-root-cause`), its migration, the fee line in `GET …/after`, and `ClientMoneyFeeOfferPort` with its fake and contract. API only. The copy was isolated: `bk_cs98d` on :4451, database `xr_studio_bk_cs98d`, stopped afterwards. The harness was the in-process app of `tests/check_cs98d_lmia_decision.ts` with its part 2 fixtures (stream K2/HI2, RULES2). Four rows were added to the scratch copy's REFUSAL_ROOT_CAUSE list:
- `rc.old`, which ended in 2021;
- `rc.future`, which starts in 2099;
- `rc.other`, whose `applies_to` names another combination;
- `rc.html`, whose label is markup.

The fake port was called directly. Scratch scripts are in the session scratchpad; nothing was committed. No model calls were made (US$0). Lines are at 447f3a6f, under `prototype/studio/`.

**Blocker:** none. **Major:** none.

**Minor**
- **R3-m1. A root cause scoped to another stream is accepted.** `refsOf` (`api/src/case-delivery/corporate/advertising-clock.ts:44`, used at `after.ts:230`) filters only by list and date and never reads `applies_to`. Reproduction: on refused file X, `PUT {"code":"rc.other"}` gives **200**, stores `rc.other`, and lists it in `choices`. CHANNEL_KIND reads the list the same way, so the gap only matters when one release holds rules for several streams.
- **R3-m2. A PUT that changes nothing still writes an audit line.** `after.ts:233-234` writes the row and the audit line unconditionally. Reproduction: `{"code":"rc.wage"}` sent twice gives 2 lines "Refusal root cause recorded (rc.wage)", the second with `from: rc.wage, to: rc.wage`. `{"code":null}` sent twice gives 2 lines "Refusal root cause cleared", the second with `from: null, to: null`. The trail shows decisions that never happened.
- **R3-m3. Two sessions overwrite each other silently.** There is no version or expected value. Reproduction: 6 concurrent PUTs with `rc.wage`, `rc.ads`, `rc.wage`, `rc.ads`, `null` and `rc.wage` all give 200. They run one after another under the row lock, and the stored value ends as whichever came last (here `null`, not the last one sent). No caller is told its choice was replaced. The audit's from/to keeps the history.
- **R3-m4. A stored code that the release later retires reads with label null.** After `rc.ads` was stored, its row was given `effective_to` 2021-06-01 in the pinned snapshot. `GET …/after` then gave `refusal.rootCause: {"code":"rc.ads","label":null}` (`after.ts:205`), and `rc.ads` was missing from `choices`. Sending the same code again gives 422 `UNKNOWN_ROOT_CAUSE`, so the screen can show the raw code but cannot let staff re-confirm it. Read the label regardless of date, or say "retired".
- **R3-m5. On a release with no REFUSAL_ROOT_CAUSE list, the read still offers the action.** On a refused file of the part 1 stream (RULES has no list), `GET …/after` gives `choices: []` with `can.recordRootCause: true` (`after.ts:208`). Every code then gives 422 "The release carries no refusal root-cause list." `can` should also require a non-empty list.
- **R3-m6. The `GovernmentFeeOffer` description check is looser than the invoice line check in the same file.** It refuses only code points below 32, 127, U+2028 and U+2029 (`ports/client-money.ts:240`). The invoice line description at `:53` also refuses a lone surrogate, which "was a 500 at the audit line's jsonb". Reproduction on `fakeFeeOffers`: these descriptions all give `offered:true`:
  - `"fee \ud800"` (a lone surrogate);
  - `"a\u0085b"` (NEL);
  - `"a\u009bb"` (a C1 CSI);
  - `"fee \u202Egnp.exe"` (a right-to-left override);
  - `"\u200B\u200B"` (zero-width spaces only).

  A real adapter that stores the line as the invoice lines are stored would throw on the lone surrogate, against the port's "refused, never thrown". The contract (`ports/contracts/client-money-fee-offer-port.contract.ts`) has no case for it, so an adapter can pass the contract and still fail this way.
- **R3-m7. The port neither checks nor pins `caseId`.** An offer with a random `caseId` that belongs to no file of the firm gives `offered:true`. The port's text only promises that "a company that is not the firm's" is refused, and the contract tests only the company. The FO-7b adapter is free to attach a fee line to any case id. State in the port and the contract whether `caseId` must be the firm's.

**What held**
- **Firm walls and keys.** Firm B gets 404 "No such LMIA file in your firm" (and a random UUID the same), with nothing stored. Firm A gets 404 for a random UUID, for `not-a-uuid`, and for an ordinary case with no `corp_job`. user-O gets 403 `MISSING_PERMISSION` naming `agent/case:record-decision`. With no token or a forged token the answer is 401. POST and PATCH on the path give 404 (route not found). A bad body from firm B gives 400 before the lookup, the same for any id, so nothing leaks (as part 1's C2).
- **Codes.** These give 422 `UNKNOWN_ROOT_CAUSE` with nothing stored: a REGION code (`sp…`), a CHANNEL_KIND code (`hw.bank`), the retired `rc.old`, `rc.future`, `RC.WAGE` (codes are exact) and an 80-character unknown code.
- **Bodies.** These give 400 `INVALID`:
  - 81 characters, 100,000 characters, a trailing space, `rç.wage`, `""` and `5`;
  - a missing `code`, an array body;
  - the extra keys `firmId`, `label` and `__proto__` (the body is strict).

  `PATCH …/job {"refusalRootCauseRef":…}` gives 400 (unrecognised key), so the column has no second way in.
- **File state.** These give 409 `NOT_REFUSED`, including for `null`: undecided (M3 and fresh X), unsubmitted, approved (M2), and withdrawn then reopened (its only row is WITHDRAWAL). These give 409 `CASE_CLOSED` for both set and clear: refused then closed, and withdrawn. Refused, closed and reopened accepts the cause (200); this agrees with `can.recordRootCause`, and Re-apply on that file gives 409 "live again". The decision cannot change after the cause is set: the LMIA decide route gives 409 `ALREADY_DECIDED`, and the general decide gives 404 before `USE_LMIA_DECISION` (part 1's R2-C3). Re-apply copies an explicit list of fields, so the new file never carries the cause (`after.ts:296`). An upper-case case id gives 200 on the right row. The step is unchanged (DECISION). Markup in a label is returned as JSON text only.
- **Fee line.** `GET …/after` always gives `unitMinor`, `amountMinor` and `currency` as null, with "Processing fee: not known…" and `onInvoice:false`. The words are "Not on an invoice…" when no port is bound and "Not offered…" when the fake is bound. No amount is typed in code (`feeOf`, `after.ts`). Firm B gets 404; user-O can read it (200).
- **Fake port amounts.** These give `INVALID`, never a throw:
  - quantity -1, 0, 100,001, 1.5, NaN, Infinity and `"2"`;
  - unit -1, 10.5, and `MINOR_MAX` × 2 (overflow);
  - `EUR`, `cad`;
  - NUL, newline, BOM-only and spaces-only descriptions, and 501 characters;
  - extra `firmId` or `amountMinor` fields, a short key, a key with spaces, and firm `"x"`.

  These give a line: 100,000 × 21,474 = 2,147,400,000 (within the limit), and a 0 unit (the same rule as the invoice line at `:55`). Lines are always GOVERNMENT_FEE with `ratePpm` 0 and `taxMinor` 0, and a `ratePpm` sent in is refused.
- **Fake port idempotency.** The same key and offer replay one line, even with surrounding spaces or upper-case company and case ids. The same key with a different description case or unit gives `KEY_REUSED`. The same key from firm B is a separate line. An upper-case firm id replays firm A's line. A key first sent with an invalid offer can later be used by a valid one. 3 concurrent sends of one key give one line. Changing `lines` or a returned line does not change the stored line.
- **Migration.** `refusal_root_cause_ref` is text and nullable, with no default, and is applied on a fresh copy (`_prisma_migrations` finished). It is purely additive, and `corp_job` keeps its 4 indexes.

**Builder's answers (part 2 round 3):** R3-m2, R3-m5, R3-m6 fixed with tests (the description check now matches LineIn and money_text_ok; one contract case). R3-m1: rows are frozen per combination at release (engine/snapshot.ts), so a pinned file never holds another stream's row; left as is. R3-m3, R3-m4: left as is (audited; a retired code is kept and shown). R3-m7: left to FO-7b's adapter, named in the PR Notes.
